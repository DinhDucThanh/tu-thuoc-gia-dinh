"""Fine-tuning QLoRA (4-bit NF4) mô hình Dược sĩ AI tiếng Việt trên GPU cục bộ.

Pipeline tự động:
1. Tải Qwen/Qwen2.5-3B-Instruct (4-bit NF4) vào cache trên ổ E:
2. Đánh giá Baseline (TRƯỚC fine-tune) trên 100 mẫu ViMedAQA Test độc lập
3. Huấn luyện QLoRA (r=16, alpha=32) trên 2.440 mẫu hỏi-đáp Dược & An toàn thuốc
4. Đánh giá Post-Training (SAU fine-tune) trên cùng tập Test
5. Lưu LoRA adapter, xuất báo cáo JSON và vẽ biểu đồ 300 DPI (ml6_llm_qlora.png)
"""

from __future__ import annotations

import gc
import json
import math
import os
import random
import re
import time
from datetime import datetime, timezone
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent.parent
HF_CACHE_DIR = APP_DIR / "models" / "hf_cache"
HF_CACHE_DIR.mkdir(parents=True, exist_ok=True)

# Bắt buộc định hướng cache Hugging Face sang ổ E: trước khi import transformers/torch
os.environ["HF_HOME"] = str(HF_CACHE_DIR)
os.environ["HF_DATASETS_CACHE"] = str(HF_CACHE_DIR / "datasets")
os.environ["HF_HUB_DOWNLOAD_TIMEOUT"] = "120"
os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"
os.environ["PYTORCH_CUDA_ALLOC_CONF"] = "expandable_segments:True"
os.environ["TOKENIZERS_PARALLELISM"] = "false"

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import torch
from datasets import Dataset
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
from transformers.trainer_utils import get_last_checkpoint
from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    BitsAndBytesConfig,
    Trainer,
    TrainingArguments,
)

BASE_MODEL_ID = "Qwen/Qwen2.5-3B-Instruct"
LOCAL_BASE_DIR = HF_CACHE_DIR / "qwen25_3b_local"
DATA_DIR = APP_DIR / "datasets" / "llm_finetune"
LORA_OUT_DIR = APP_DIR / "models" / "llm_pharmacist_lora"
REPORT_PATH = APP_DIR / "reports" / "llm_finetune_report.json"
CHART_PATH = APP_DIR / "charts" / "ml6_llm_qlora.png"
DATASET_META_PATH = APP_DIR / "reports" / "llm_dataset_meta.json"

MAX_LENGTH = 512
MAX_STEPS = 120
SEED = 42

FOREIGN_LEAK_RE = re.compile(
    r"[\u3400-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]|"
    r"\b(bisa|tidak|dengan|untuk|atau|adalah|harus|karena|juga|dapat|obat|pasien|"
    r"silakan|sebaiknya|menggunakan|menurunkan|tersebut|dokter|penyakit|mengonsumsi|"
    r"however|therefore|currently|medication|consult|please)\b",
    re.IGNORECASE,
)


def load_jsonl(path: Path) -> list[dict]:
    with path.open("r", encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def encode_sft_example(row: dict, tokenizer, max_length: int = MAX_LENGTH) -> dict:
    """Mã hóa mẫu ChatML và đặt mask -100 cho phần prompt để chỉ tính loss câu trả lời."""
    messages = row["messages"]
    prompt_text = tokenizer.apply_chat_template(
        messages[:-1], tokenize=False, add_generation_prompt=True
    )
    full_text = tokenizer.apply_chat_template(
        messages, tokenize=False, add_generation_prompt=False
    )
    answer_text = full_text[len(prompt_text) :] if full_text.startswith(prompt_text) else (
        messages[-1]["content"] + (tokenizer.eos_token or "")
    )

    prompt_ids = tokenizer(prompt_text, add_special_tokens=False)["input_ids"]
    answer_ids = tokenizer(answer_text, add_special_tokens=False)["input_ids"]

    if not answer_ids:
        answer_ids = [tokenizer.eos_token_id]

    if len(prompt_ids) + len(answer_ids) > max_length:
        reserve_ans = min(len(answer_ids), max_length - 160)
        budget_prompt = max_length - reserve_ans
        if len(prompt_ids) > budget_prompt:
            head_len = int(budget_prompt * 0.45)
            tail_len = budget_prompt - head_len
            prompt_ids = prompt_ids[:head_len] + prompt_ids[-tail_len:]
        answer_ids = answer_ids[: max_length - len(prompt_ids)]

    input_ids = prompt_ids + answer_ids
    labels = ([-100] * len(prompt_ids)) + answer_ids
    attention_mask = [1] * len(input_ids)

    return {
        "input_ids": input_ids,
        "labels": labels,
        "attention_mask": attention_mask,
    }


class CausalSftCollator:
    """Đệm batch động theo độ dài thực tế, pad labels bằng -100."""

    def __init__(self, pad_token_id: int) -> None:
        self.pad_token_id = pad_token_id

    def __call__(self, features: list[dict]) -> dict[str, torch.Tensor]:
        max_len = max(len(f["input_ids"]) for f in features)
        batch_ids, batch_masks, batch_labels = [], [], []
        for f in features:
            pad_n = max_len - len(f["input_ids"])
            batch_ids.append(f["input_ids"] + [self.pad_token_id] * pad_n)
            batch_masks.append(f["attention_mask"] + [0] * pad_n)
            batch_labels.append(f["labels"] + [-100] * pad_n)
        return {
            "input_ids": torch.tensor(batch_ids, dtype=torch.long),
            "attention_mask": torch.tensor(batch_masks, dtype=torch.long),
            "labels": torch.tensor(batch_labels, dtype=torch.long),
        }


def word_tokens(text: str) -> list[str]:
    return re.findall(r"\w+", (text or "").lower())


def compute_token_f1(pred: str, ref: str) -> float:
    p_toks = word_tokens(pred)
    r_toks = word_tokens(ref)
    if not p_toks or not r_toks:
        return 0.0
    p_counts: dict[str, int] = {}
    for t in p_toks:
        p_counts[t] = p_counts.get(t, 0) + 1
    common = 0
    for t in r_toks:
        if p_counts.get(t, 0) > 0:
            common += 1
            p_counts[t] -= 1
    if common == 0:
        return 0.0
    prec = common / len(p_toks)
    rec = common / len(r_toks)
    return (2 * prec * rec) / (prec + rec)


def compute_rouge_l(pred: str, ref: str) -> float:
    p_toks = word_tokens(pred)[:220]
    r_toks = word_tokens(ref)[:220]
    m, n = len(p_toks), len(r_toks)
    if m == 0 or n == 0:
        return 0.0
    prev = [0] * (n + 1)
    for i in range(1, m + 1):
        curr = [0] * (n + 1)
        pi = p_toks[i - 1]
        for j in range(1, n + 1):
            if pi == r_toks[j - 1]:
                curr[j] = prev[j - 1] + 1
            else:
                curr[j] = prev[j] if prev[j] >= curr[j - 1] else curr[j - 1]
        prev = curr
    lcs = prev[n]
    if lcs == 0:
        return 0.0
    prec = lcs / m
    rec = lcs / n
    return (2 * prec * rec) / (prec + rec)


def is_pure_vietnamese(text: str) -> bool:
    s = (text or "").strip()
    if len(s) < 5:
        return False
    if FOREIGN_LEAK_RE.search(s):
        return False
    return bool(re.search(r"[a-zA-ZÀ-ỹ]", s))


@torch.no_grad()
def evaluate_loss_perplexity(model, tokenized_rows: list[dict]) -> tuple[float, float]:
    model.eval()
    total_loss = 0.0
    total_tokens = 0
    for row in tokenized_rows:
        input_ids = torch.tensor([row["input_ids"]], dtype=torch.long, device="cuda")
        attention_mask = torch.tensor([row["attention_mask"]], dtype=torch.long, device="cuda")
        labels = torch.tensor([row["labels"]], dtype=torch.long, device="cuda")
        valid_toks = int((labels[:, 1:] != -100).sum().item())
        if valid_toks <= 0:
            continue
        out = model(input_ids=input_ids, attention_mask=attention_mask, labels=labels)
        total_loss += float(out.loss.item()) * valid_toks
        total_tokens += valid_toks
    mean_loss = total_loss / max(total_tokens, 1)
    ppl = math.exp(min(mean_loss, 20.0))
    return round(mean_loss, 4), round(ppl, 4)


@torch.no_grad()
def evaluate_generation(model, tokenizer, test_rows: list[dict], sample_indices: list[int]) -> dict:
    model.eval()
    prev_cache = getattr(model.config, "use_cache", True)
    model.config.use_cache = True

    f1_scores: list[float] = []
    rouge_scores: list[float] = []
    pure_vn_hits = 0
    latencies_ms: list[float] = []
    generated_samples: list[dict] = []

    for idx in sample_indices:
        row = test_rows[idx]
        messages = row["messages"]
        prompt_text = tokenizer.apply_chat_template(
            messages[:-1], tokenize=False, add_generation_prompt=True
        )
        inputs = tokenizer(
            prompt_text,
            return_tensors="pt",
            truncation=True,
            max_length=420,
        ).to("cuda")

        t0 = time.perf_counter()
        out_ids = model.generate(
            **inputs,
            max_new_tokens=160,
            do_sample=False,
            temperature=None,
            top_p=None,
            top_k=None,
            pad_token_id=tokenizer.pad_token_id,
            eos_token_id=tokenizer.eos_token_id,
        )
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        gen_only = out_ids[0][inputs["input_ids"].shape[1] :]
        pred_text = tokenizer.decode(gen_only, skip_special_tokens=True).strip()
        ref_text = messages[-1]["content"].strip()

        f1_scores.append(compute_token_f1(pred_text, ref_text))
        rouge_scores.append(compute_rouge_l(pred_text, ref_text))
        if is_pure_vietnamese(pred_text):
            pure_vn_hits += 1
        latencies_ms.append(elapsed_ms)

        generated_samples.append(
            {
                "index": idx,
                "source": row.get("source", ""),
                "question": messages[1]["content"].split("Câu hỏi:")[-1].strip(),
                "reference": ref_text,
                "prediction": pred_text,
            }
        )

    model.config.use_cache = prev_cache
    n = max(len(sample_indices), 1)
    return {
        "eval_samples": len(sample_indices),
        "token_f1_pct": round((sum(f1_scores) / n) * 100.0, 2),
        "rouge_l_pct": round((sum(rouge_scores) / n) * 100.0, 2),
        "vietnamese_purity_pct": round((pure_vn_hits / n) * 100.0, 2),
        "avg_gen_latency_ms": round(sum(latencies_ms) / n, 1),
        "samples": generated_samples,
    }


def plot_qlora_chart(report: dict) -> None:
    CHART_PATH.parent.mkdir(parents=True, exist_ok=True)
    plt.rcParams["font.sans-serif"] = ["DejaVu Sans", "Arial"]
    plt.rcParams["axes.edgecolor"] = "#D6CFC2"

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(13.2, 5.4), dpi=300)
    fig.patch.set_facecolor("#FBF9F5")
    for ax in (ax1, ax2):
        ax.set_facecolor("#FFFDF9")
        ax.grid(axis="y", linestyle="--", alpha=0.4, color="#CFC7B8")
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)

    # Panel 1: Loss curve
    train_pts = report["training"]["train_loss_curve"]
    eval_pts = report["training"]["eval_loss_curve"]
    if train_pts:
        ax1.plot(
            [p["step"] for p in train_pts],
            [p["loss"] for p in train_pts],
            color="#457B9D",
            linewidth=2.0,
            alpha=0.85,
            label="Train Loss",
        )
    if eval_pts:
        ax1.plot(
            [p["step"] for p in eval_pts],
            [p["eval_loss"] for p in eval_pts],
            color="#C85A32",
            marker="o",
            linewidth=2.4,
            markersize=6,
            label="Validation Loss",
        )

    before = report["before_finetune"]
    after = report["after_finetune"]
    ax1.axhline(
        before["test_loss"],
        color="#8C857B",
        linestyle=":",
        linewidth=1.5,
        label=f"Baseline Test Loss ({before['test_loss']:.3f})",
    )
    ax1.axhline(
        after["test_loss"],
        color="#1B4332",
        linestyle="--",
        linewidth=1.7,
        label=f"Post-QLoRA Test Loss ({after['test_loss']:.3f})",
    )
    ax1.set_title(
        f"Đường cong huấn luyện QLoRA ({report['training']['max_steps']} steps)",
        fontsize=11.5,
        fontweight="bold",
        color="#14281D",
        pad=10,
    )
    ax1.set_xlabel("Optimizer Step (Effective Batch = 8)", fontsize=9.5, color="#425449")
    ax1.set_ylabel("Cross-Entropy Loss", fontsize=9.5, color="#425449")
    ax1.legend(loc="upper right", fontsize=8.3, frameon=True, facecolor="#FFFDF9")

    # Panel 2: Before vs After metrics
    labels = ["Token-F1 (%)", "ROUGE-L (%)", "Thuần Tiếng Việt (%)"]
    before_vals = [before["token_f1_pct"], before["rouge_l_pct"], before["vietnamese_purity_pct"]]
    after_vals = [after["token_f1_pct"], after["rouge_l_pct"], after["vietnamese_purity_pct"]]
    x = list(range(len(labels)))
    w = 0.34

    bars_b = ax2.bar([i - w / 2 for i in x], before_vals, width=w, color="#B8B1A5", label="Trước Fine-tune (Base Qwen2.5-3B)")
    bars_a = ax2.bar([i + w / 2 for i in x], after_vals, width=w, color="#1B4332", label="Sau QLoRA (tu-thuoc-pharmacist)")

    for bars, txt_color in [(bars_b, "#425449"), (bars_a, "#1B4332")]:
        for bar in bars:
            val = bar.get_height()
            ax2.text(
                bar.get_x() + bar.get_width() / 2,
                val + 1.5,
                f"{val:.1f}%",
                ha="center",
                va="bottom",
                fontsize=8.8,
                fontweight="bold",
                color=txt_color,
            )

    ax2.set_xticks(x)
    ax2.set_xticklabels(labels, fontsize=9.5, color="#14281D")
    ax2.set_ylim(0, 118)
    ax2.set_ylabel("Tỷ lệ (%)", fontsize=9.5, color="#425449")
    ax2.set_title(
        f"ViMedAQA Test: Perplexity {before['perplexity']:.2f} -> {after['perplexity']:.2f}",
        fontsize=11.5,
        fontweight="bold",
        color="#14281D",
        pad=10,
    )
    ax2.legend(loc="upper left", fontsize=8.3, frameon=True, facecolor="#FFFDF9")

    fig.suptitle(
        "ML #6 · QLoRA Fine-Tuning Dược Sĩ AI Tiếng Việt (RTX 3050 6GB)",
        fontsize=13,
        fontweight="bold",
        color="#14281D",
        y=0.98,
    )
    fig.tight_layout(rect=[0, 0, 1, 0.94])
    fig.savefig(CHART_PATH, dpi=300, facecolor=fig.get_facecolor())
    plt.close(fig)


def main() -> None:
    if not torch.cuda.is_available():
        raise RuntimeError("Không phát hiện GPU CUDA! Không thể chạy QLoRA.")

    random.seed(SEED)
    torch.manual_seed(SEED)

    gpu_name = torch.cuda.get_device_name(0)
    use_bf16 = torch.cuda.is_bf16_supported()
    compute_dtype = torch.bfloat16 if use_bf16 else torch.float16
    print(f"GPU: {gpu_name} | bf16={use_bf16} | HF_HOME={HF_CACHE_DIR}")

    train_rows = load_jsonl(DATA_DIR / "train.jsonl")
    val_rows = load_jsonl(DATA_DIR / "val.jsonl")
    test_rows = load_jsonl(DATA_DIR / "test.jsonl")
    print(f"Loaded JSONL: train={len(train_rows)}, val={len(val_rows)}, test={len(test_rows)}")

    model_source = str(LOCAL_BASE_DIR) if LOCAL_BASE_DIR.exists() else BASE_MODEL_ID
    local_only = LOCAL_BASE_DIR.exists()
    tokenizer = AutoTokenizer.from_pretrained(model_source, local_files_only=local_only, trust_remote_code=False)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    tokenizer.padding_side = "right"

    print("Dang token hoa train / val / test...")
    tok_train = [encode_sft_example(r, tokenizer) for r in train_rows]
    tok_val = [encode_sft_example(r, tokenizer) for r in val_rows]
    tok_test = [encode_sft_example(r, tokenizer) for r in test_rows]

    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
        bnb_4bit_compute_dtype=compute_dtype,
    )

    print(f"Dang tai base model 4-bit NF4 tu: {model_source}...")
    model = AutoModelForCausalLM.from_pretrained(
        model_source,
        local_files_only=local_only,
        quantization_config=bnb_config,
        device_map={"": 0},
        dtype=compute_dtype,
        use_kernels=False,
        trust_remote_code=False,
    )

    sample_rng = random.Random(SEED)
    gen_indices = sorted(sample_rng.sample(range(len(test_rows)), k=min(30, len(test_rows))))

    print("Danh gia Baseline (TRUOC fine-tune) tren 100 mau ViMedAQA Test...")
    base_loss, base_ppl = evaluate_loss_perplexity(model, tok_test)
    base_gen = evaluate_generation(model, tokenizer, test_rows, gen_indices)
    print(
        f"[BEFORE] test_loss={base_loss} | ppl={base_ppl} | "
        f"F1={base_gen['token_f1_pct']}% | ROUGE-L={base_gen['rouge_l_pct']}% | "
        f"VN_purity={base_gen['vietnamese_purity_pct']}%"
    )

    torch.cuda.empty_cache()
    gc.collect()

    model.config.use_cache = False
    model = prepare_model_for_kbit_training(
        model,
        use_gradient_checkpointing=True,
        gradient_checkpointing_kwargs={"use_reentrant": False},
    )
    lora_config = LoraConfig(
        r=16,
        lora_alpha=32,
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
    )
    model = get_peft_model(model, lora_config)
    trainable_params, total_params = model.get_nb_trainable_parameters()
    trainable_pct = round((trainable_params / max(total_params, 1)) * 100.0, 4)
    print(f"Trainable params: {trainable_params:,} / {total_params:,} ({trainable_pct}%)")

    train_ds = Dataset.from_list(tok_train)
    val_ds = Dataset.from_list(tok_val[:120])
    collator = CausalSftCollator(tokenizer.pad_token_id)

    tmp_ckpt_dir = APP_DIR / "models" / "hf_cache" / "trainer_tmp"
    training_args = TrainingArguments(
        output_dir=str(tmp_ckpt_dir),
        per_device_train_batch_size=1,
        per_device_eval_batch_size=1,
        gradient_accumulation_steps=8,
        num_train_epochs=1,
        max_steps=MAX_STEPS,
        learning_rate=2e-4,
        lr_scheduler_type="cosine",
        warmup_steps=10,
        weight_decay=0.01,
        max_grad_norm=0.3,
        optim="paged_adamw_8bit",
        bf16=use_bf16,
        fp16=not use_bf16,
        gradient_checkpointing=True,
        gradient_checkpointing_kwargs={"use_reentrant": False},
        use_liger_kernel=False,
        logging_steps=10,
        eval_strategy="steps",
        eval_steps=40,
        save_strategy="no",
        dataloader_num_workers=0,
        remove_unused_columns=False,
        report_to="none",
        seed=SEED,
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_ds,
        eval_dataset=val_ds,
        data_collator=collator,
        processing_class=tokenizer,
    )

    torch.cuda.reset_peak_memory_stats()
    t_train0 = time.perf_counter()
    print(f"Bat dau huan luyen QLoRA ({MAX_STEPS} steps)...")
    trainer.train()
    train_duration_sec = round(time.perf_counter() - t_train0, 1)
    peak_vram_mb = round(torch.cuda.max_memory_allocated() / (1024.0 * 1024.0), 1)
    print(f"Hoan tat QLoRA trong {train_duration_sec}s | Peak VRAM: {peak_vram_mb} MB")

    LORA_OUT_DIR.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(str(LORA_OUT_DIR))
    tokenizer.save_pretrained(str(LORA_OUT_DIR))
    print(f"Da luu LoRA adapter tai: {LORA_OUT_DIR}")

    print("Danh gia Post-Training (SAU fine-tune) tren cung 100 mau ViMedAQA Test...")
    after_loss, after_ppl = evaluate_loss_perplexity(model, tok_test)
    after_gen = evaluate_generation(model, tokenizer, test_rows, gen_indices)
    print(
        f"[AFTER] test_loss={after_loss} | ppl={after_ppl} | "
        f"F1={after_gen['token_f1_pct']}% | ROUGE-L={after_gen['rouge_l_pct']}% | "
        f"VN_purity={after_gen['vietnamese_purity_pct']}%"
    )

    train_curve = []
    eval_curve = []
    for entry in trainer.state.log_history:
        step = entry.get("step")
        if step is None:
            continue
        if "loss" in entry:
            train_curve.append({"step": int(step), "loss": round(float(entry["loss"]), 4)})
        if "eval_loss" in entry:
            eval_curve.append({"step": int(step), "eval_loss": round(float(entry["eval_loss"]), 4)})

    qualitative_examples = []
    for b_item, a_item in zip(base_gen["samples"][:4], after_gen["samples"][:4]):
        qualitative_examples.append(
            {
                "question": b_item["question"],
                "reference": b_item["reference"],
                "before_answer": b_item["prediction"],
                "after_answer": a_item["prediction"],
            }
        )

    dataset_meta = {}
    if DATASET_META_PATH.exists():
        dataset_meta = json.loads(DATASET_META_PATH.read_text(encoding="utf-8"))

    report = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "base_model": BASE_MODEL_ID,
        "ollama_model": "tu-thuoc-pharmacist",
        "method": "QLoRA (4-bit NF4 Double Quant + LoRA)",
        "hardware": {
            "gpu": gpu_name,
            "compute_dtype": "bfloat16" if use_bf16 else "float16",
            "peak_vram_mb": peak_vram_mb,
        },
        "lora_config": {
            "r": 16,
            "lora_alpha": 32,
            "lora_dropout": 0.05,
            "target_modules": ["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
            "trainable_params": int(trainable_params),
            "total_params": int(total_params),
            "trainable_pct": trainable_pct,
        },
        "dataset": {
            "counts": dataset_meta.get("counts", {"train": len(train_rows), "val": len(val_rows), "test": len(test_rows)}),
            "source_breakdown": dataset_meta.get("source_breakdown", {}),
            "sources": dataset_meta.get("sources_description", []),
        },
        "training": {
            "max_steps": MAX_STEPS,
            "effective_batch_size": 8,
            "max_length": MAX_LENGTH,
            "learning_rate": 2e-4,
            "duration_sec": train_duration_sec,
            "train_loss_curve": train_curve,
            "eval_loss_curve": eval_curve,
        },
        "before_finetune": {
            "test_samples": len(tok_test),
            "test_loss": base_loss,
            "perplexity": base_ppl,
            "gen_samples": base_gen["eval_samples"],
            "token_f1_pct": base_gen["token_f1_pct"],
            "rouge_l_pct": base_gen["rouge_l_pct"],
            "vietnamese_purity_pct": base_gen["vietnamese_purity_pct"],
            "avg_gen_latency_ms": base_gen["avg_gen_latency_ms"],
        },
        "after_finetune": {
            "test_samples": len(tok_test),
            "test_loss": after_loss,
            "perplexity": after_ppl,
            "gen_samples": after_gen["eval_samples"],
            "token_f1_pct": after_gen["token_f1_pct"],
            "rouge_l_pct": after_gen["rouge_l_pct"],
            "vietnamese_purity_pct": after_gen["vietnamese_purity_pct"],
            "avg_gen_latency_ms": after_gen["avg_gen_latency_ms"],
        },
        "qualitative_examples": qualitative_examples,
        "chart_file": "ml_service/charts/ml6_llm_qlora.png",
    }

    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    plot_qlora_chart(report)
    print(f"Da luu bao cao QLoRA tai: {REPORT_PATH}")
    print(f"Da luu bieu do 300 DPI tai: {CHART_PATH}")


if __name__ == "__main__":
    main()
