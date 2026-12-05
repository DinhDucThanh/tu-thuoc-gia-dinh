"""Tải và chuẩn bị tập dữ liệu huấn luyện QLoRA cho Dược sĩ AI tiếng Việt.

Nguồn dữ liệu:
1. tmnam20/ViMedAQA (config drug + medicine, giữ nguyên split train/validation/test)
2. hungnm/vietnamese-medical-qa (hỏi đáp y khoa tiếng Việt từ Vinmec / eDoctor)
3. 134 chuyên luận Dược thư VN cục bộ (data/drugs/*.md) + 40 mẫu an toàn / từ chối ngoài phạm vi
"""

from __future__ import annotations

import json
import os
import random
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = APP_DIR.parent
HF_CACHE_DIR = APP_DIR / "models" / "hf_cache"
HF_CACHE_DIR.mkdir(parents=True, exist_ok=True)

# Đảm bảo toàn bộ cache Hugging Face lưu ở ổ E:, không làm đầy ổ C:
os.environ["HF_HOME"] = str(HF_CACHE_DIR)
os.environ["HF_DATASETS_CACHE"] = str(HF_CACHE_DIR / "datasets")
os.environ["HF_HUB_DISABLE_XET"] = "1"
os.environ["TOKENIZERS_PARALLELISM"] = "false"

from datasets import load_dataset  # noqa: E402

SYSTEM_PROMPT = (
    "Bạn là Dược sĩ gia đình tận tâm tại Việt Nam. CHỈ trả lời bằng tiếng Việt có dấu "
    "chuẩn xác, ngắn gọn, rõ ràng dựa trên tài liệu đối chiếu. Không bịa đặt liều lượng "
    "ngoài tài liệu và luôn nhắc người dùng hỏi bác sĩ hoặc dược sĩ khi có dấu hiệu bất thường."
)

SEED = 42
OUT_DIR = APP_DIR / "datasets" / "llm_finetune"
REPORT_PATH = APP_DIR / "reports" / "llm_dataset_meta.json"


def clean_ws(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "")).strip()


def truncate_context(text: str, max_chars: int = 750) -> str:
    text = clean_ws(text)
    if len(text) <= max_chars:
        return text
    cut = text[:max_chars].rsplit(" ", 1)[0].strip()
    return f"{cut}..."


def strip_medical_qa_boilerplate(answer: str) -> str:
    cleaned = (answer or "").strip()
    cleaned = re.sub(
        r"^(?:chào\s+bạn[\s,!.:]*\n*)?(?:để\s+trả\s+lời\s+câu\s+hỏi\s+(?:trên|này)[^:\n]*:\s*\n*)?",
        "",
        cleaned,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(
        r"\s*(?:trân\s+trọng|thân\s+ái|chào\s+bạn)[!.]*\s*$",
        "",
        cleaned,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned).strip()
    return cleaned


def make_sample(source: str, user_text: str, assistant_text: str) -> dict:
    return {
        "source": source,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_text.strip()},
            {"role": "assistant", "content": assistant_text.strip()},
        ],
    }


def collect_vimedaqa(rng: random.Random) -> tuple[list[dict], list[dict], list[dict]]:
    targets = {
        "drug": {"train": 1000, "validation": 100, "test": 60},
        "medicine": {"train": 600, "validation": 50, "test": 40},
    }
    splits_out: dict[str, list[dict]] = {"train": [], "validation": [], "test": []}

    for cfg, counts in targets.items():
        ds = load_dataset("tmnam20/ViMedAQA", cfg)
        for split_name, target_n in counts.items():
            rows = []
            for row in ds[split_name]:
                q = clean_ws(row.get("question", ""))
                a = clean_ws(row.get("answer", ""))
                ctx = truncate_context(row.get("context", ""), 750)
                if not q or not a or not ctx:
                    continue
                if not (25 <= len(a) <= 550):
                    continue
                rows.append((q, a, ctx))

            rng.shuffle(rows)
            for q, a, ctx in rows[:target_n]:
                user_msg = f"Tài liệu đối chiếu:\n{ctx}\n\nCâu hỏi: {q}"
                splits_out[split_name].append(make_sample(f"vimedaqa_{cfg}", user_msg, a))

    return splits_out["train"], splits_out["validation"], splits_out["test"]


def collect_vinmec_qa(rng: random.Random) -> tuple[list[dict], list[dict]]:
    ds = load_dataset("hungnm/vietnamese-medical-qa", split="train")
    seen_q: set[str] = set()
    clean_rows: list[tuple[str, str]] = []

    for row in ds:
        q = clean_ws(row.get("question", ""))
        a = strip_medical_qa_boilerplate(row.get("answer", ""))
        a_norm = clean_ws(a)
        if not q or not a_norm:
            continue
        if len(q) > 350 or not (40 <= len(a_norm) <= 550):
            continue
        q_key = q.lower()
        if q_key in seen_q:
            continue
        seen_q.add(q_key)
        clean_rows.append((q, a))

    rng.shuffle(clean_rows)
    selected = clean_rows[:450]
    train_items = [make_sample("vietnamese_medical_qa", q, a) for q, a in selected[:400]]
    val_items = [make_sample("vietnamese_medical_qa", q, a) for q, a in selected[400:450]]
    return train_items, val_items


def parse_monograph(md_path: Path) -> dict | None:
    raw = md_path.read_text(encoding="utf-8")
    lines = [line.strip() for line in raw.splitlines()]
    title = ""
    active = ""
    category = ""
    sections: dict[str, str] = {}
    current_sec = ""
    buf: list[str] = []

    for line in lines:
        if line.startswith("# ") and not title:
            title = line[2:].strip()
        elif line.startswith("- Hoạt chất:"):
            active = line.split(":", 1)[1].strip()
        elif line.startswith("- Nhóm thuốc:"):
            category = line.split(":", 1)[1].strip()
        elif line.startswith("## "):
            if current_sec and buf:
                sections[current_sec] = clean_ws(" ".join(buf))
            current_sec = line[3:].strip()
            buf = []
        elif current_sec and line:
            buf.append(line)

    if current_sec and buf:
        sections[current_sec] = clean_ws(" ".join(buf))

    if not title or not sections:
        return None
    return {
        "slug": md_path.stem,
        "title": title,
        "active": active,
        "category": category,
        "sections": sections,
    }


def _questions_for_section(title: str, sec_name: str) -> str:
    sec_low = sec_name.lower()
    if "hoạt chất" in sec_low or "công dụng" in sec_low:
        return f"{title} có thành phần hoạt chất là gì và dùng để điều trị bệnh gì?"
    if "liều dùng" in sec_low or "cách dùng" in sec_low:
        return f"Cách dùng và liều dùng tham khảo của {title} như thế nào?"
    if "chống chỉ định" in sec_low or "cảnh báo" in sec_low:
        return f"Những ai cần tránh hoặc thận trọng khi dùng {title}?"
    if "tác dụng phụ" in sec_low:
        return f"Khi sử dụng {title} có thể gặp tác dụng phụ nào cần theo dõi?"
    return f"Cần lưu ý tương tác thuốc và cách bảo quản đối với {title} ra sao?"


def collect_local_monographs(rng: random.Random) -> tuple[list[dict], list[dict]]:
    drug_files = sorted((PROJECT_ROOT / "data" / "drugs").glob("*.md"))
    monographs = [m for p in drug_files if (m := parse_monograph(p)) is not None]
    rng.shuffle(monographs)

    val_docs = monographs[:10]
    train_docs = monographs[10:]

    def build_pairs(docs: list[dict], limit: int) -> list[dict]:
        pairs: list[dict] = []
        for doc in docs:
            sec_items = list(doc["sections"].items())
            for sec_name, sec_body in sec_items:
                if not sec_body:
                    continue
                ctx = (
                    f"{doc['title']} (Hoạt chất: {doc['active']}; Nhóm: {doc['category']}) — "
                    f"{sec_name}: {sec_body}"
                )
                question = _questions_for_section(doc["title"], sec_name)
                answer = (
                    f"Theo tài liệu hướng dẫn về {doc['title']} (hoạt chất: {doc['active']}), "
                    f"{sec_body} Nếu có biểu hiện bất thường hoặc đang dùng thuốc khác, "
                    "bạn nên trao đổi trực tiếp với bác sĩ hoặc dược sĩ."
                )
                user_msg = f"Tài liệu đối chiếu:\n{truncate_context(ctx, 750)}\n\nCâu hỏi: {question}"
                pairs.append(make_sample("vn_drug_monographs", user_msg, answer))
        rng.shuffle(pairs)
        return pairs[:limit]

    return build_pairs(train_docs, 400), build_pairs(val_docs, 50)


def collect_safety_and_refusal(rng: random.Random) -> list[dict]:
    allergy_cases = [
        ("Bác An bị dị ứng Penicillin", "Amoxicillin 500mg", "Penicillin và nhóm Beta-lactam (bao gồm Amoxicillin, Augmentin)"),
        ("Mẹ Lan dị ứng Penicillin", "Curam 625mg", "Penicillin vì Curam 625mg chứa Amoxicillin + Acid clavulanic cùng nhóm Beta-lactam"),
        ("Ông Hùng dị ứng Ibuprofen", "Alaxan", "Ibuprofen và các thuốc NSAID giảm đau chống viêm"),
        ("Cô Mai có tiền sử loét dạ dày nặng", "Meloxicam 7.5mg", "thuốc kháng viêm NSAID như Meloxicam do nguy cơ kích ứng và xuất huyết tiêu hóa"),
        ("Chú Bình đang uống Warfarin chống đông", "Aspirin 81mg", "tự ý phối hợp Warfarin với Aspirin hoặc thuốc giảm đau NSAID vì làm tăng mạnh nguy cơ chảy máu"),
        ("Chị Hoa đang mang thai 3 tháng đầu", "Ibuprofen 400mg", "thuốc giảm đau NSAID trong thai kỳ khi chưa có chỉ định của bác sĩ sản khoa"),
        ("Bé Na 2 tuổi", "Aspirin", "Aspirin ở trẻ nhỏ dưới 16 tuổi do nguy cơ hội chứng Reye hiếm gặp nhưng nguy hiểm"),
        ("Ông Tâm suy thận mạn", "Diclofenac 50mg", "thuốc giảm đau NSAID như Diclofenac vì có thể làm suy giảm chức năng thận nặng hơn"),
        ("Bà Cúc bị dị ứng Sulfa", "Biseptol (Cotrimoxazole)", "thuốc chứa Sulfamethoxazole như Biseptol để phòng phản ứng dị ứng chéo"),
        ("Anh Dũng bị hen phế quản nhạy cảm NSAID", "Naproxen", "thuốc chống viêm NSAID do nguy cơ kích phát cơn co thắt phế quản"),
    ]
    samples: list[dict] = []
    for idx, (profile, drug, reason) in enumerate(allergy_cases):
        samples.append(
            make_sample(
                "safety_guardrail",
                f"Hồ sơ: {profile}.\nCâu hỏi: Có uống được {drug} không?",
                f"Cảnh báo an toàn: KHÔNG NÊN TỰ Ý DÙNG {drug}. Lý do là hồ sơ có lưu ý tránh {reason}. Hãy liên hệ bác sĩ hoặc dược sĩ để chọn thuốc thay thế an toàn hơn.",
            )
        )
        samples.append(
            make_sample(
                "safety_guardrail",
                f"Hồ sơ: {profile}. Đang cần hỏi về {drug}.\nCâu hỏi: Tôi uống {drug} luôn được chứ?",
                f"Tuyệt đối thận trọng và không tự ý uống {drug} vì nguy cơ liên quan tới {reason}. Cần hỏi ý kiến bác sĩ điều trị trước khi sử dụng.",
            )
        )

    oos_prompts = [
        "Thời tiết Hà Nội cuối tuần này có mưa không?",
        "Đội tuyển Việt Nam đá bóng mấy giờ tối nay?",
        "Viết giúp tôi một đoạn code Python sắp xếp mảng tăng dần.",
        "Giá vàng SJC hôm nay bao nhiêu một lượng?",
        "Cách nấu phở bò Nam Định ngon tại nhà?",
        "Lãi suất tiết kiệm ngân hàng tháng này thế nào?",
        "Hướng dẫn sửa xe máy không nổ máy vào buổi sáng.",
        "Đề thi đại học môn Toán năm nay có khó không?",
        "Gợi ý lịch trình du lịch Đà Lạt 3 ngày 2 đêm.",
        "So sánh hiệu năng chip RTX 3050 và RTX 4060.",
        "Dịch giúp tôi câu tiếng Anh này sang tiếng Pháp.",
        "Ai là vua đầu tiên của nhà Nguyễn?",
        "Công thức làm bánh mì giòn bằng nồi chiên không dầu.",
        "Phim chiếu rạp cuối tuần này có phim gì hay?",
        "Cách trồng hoa hồng trên ban công chung cư.",
        "Giải phương trình bậc hai x^2 - 5x + 6 = 0.",
        "Mua laptop sinh viên tầm 15 triệu nên chọn hãng nào?",
        "Đoạn đường từ Sài Gòn đi Vũng Tàu mất bao lâu?",
        "Tỷ số trận bóng đá tối qua bao nhiêu?",
        "Kể cho tôi một câu chuyện cười ngắn.",
    ]
    refusal_msg = (
        "Xin lỗi, tôi là trợ lý Dược sĩ gia đình nên chỉ hỗ trợ tra cứu thông tin thuốc, "
        "liều dùng tham khảo, tương tác thuốc và an toàn dùng thuốc trong gia đình. Tôi không "
        "thể trả lời các câu hỏi ngoài lĩnh vực y tế và dược phẩm."
    )
    for prompt in oos_prompts:
        samples.append(make_sample("out_of_scope_refusal", prompt, refusal_msg))

    rng.shuffle(samples)
    return samples


def write_jsonl(path: Path, rows: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")


def main() -> None:
    rng = random.Random(SEED)
    print("Dang tai dataset tu Hugging Face (ViMedAQA + vietnamese-medical-qa)...")
    v_train, v_val, test_rows = collect_vimedaqa(rng)
    qa_train, qa_val = collect_vinmec_qa(rng)
    mono_train, mono_val = collect_local_monographs(rng)
    guard_train = collect_safety_and_refusal(rng)

    train_rows = v_train + qa_train + mono_train + guard_train
    val_rows = v_val + qa_val + mono_val
    rng.shuffle(train_rows)
    rng.shuffle(val_rows)
    rng.shuffle(test_rows)

    write_jsonl(OUT_DIR / "train.jsonl", train_rows)
    write_jsonl(OUT_DIR / "val.jsonl", val_rows)
    write_jsonl(OUT_DIR / "test.jsonl", test_rows)

    meta = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "seed": SEED,
        "system_prompt": SYSTEM_PROMPT,
        "counts": {
            "train": len(train_rows),
            "val": len(val_rows),
            "test": len(test_rows),
            "total": len(train_rows) + len(val_rows) + len(test_rows),
        },
        "source_breakdown": {
            "train": dict(Counter(r["source"] for r in train_rows)),
            "val": dict(Counter(r["source"] for r in val_rows)),
            "test": dict(Counter(r["source"] for r in test_rows)),
        },
        "sources_description": [
            "tmnam20/ViMedAQA (drug + medicine configs, official train/val/test splits)",
            "hungnm/vietnamese-medical-qa (Vinmec & eDoctor Vietnamese medical QA)",
            "data/drugs/*.md (134 Vietnamese drug monographs & clinical handbooks, doc-disjoint)",
            "Safety guardrail warnings & out-of-scope refusal samples",
        ],
    }
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Train: {len(train_rows)} | Val: {len(val_rows)} | Test (held-out): {len(test_rows)}")
    print("Train breakdown:", meta["source_breakdown"]["train"])
    print("Val breakdown:", meta["source_breakdown"]["val"])
    print("Test breakdown:", meta["source_breakdown"]["test"])
    print(f"Saved JSONL files to: {OUT_DIR}")


if __name__ == "__main__":
    main()
