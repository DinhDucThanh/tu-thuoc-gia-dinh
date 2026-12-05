"""Hợp nhất LoRA adapter vào Qwen2.5-3B-Instruct, xuất GGUF và nạp vào Ollama (tu-thuoc-pharmacist)."""

from __future__ import annotations

import gc
import json
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = APP_DIR / "models"
HF_CACHE_DIR = MODELS_DIR / "hf_cache"
BASE_DIR = HF_CACHE_DIR / "qwen25_3b_local"
LORA_DIR = MODELS_DIR / "llm_pharmacist_lora"
MERGED_DIR = MODELS_DIR / "llm_pharmacist_merged"
GGUF_PATH = MODELS_DIR / "tu-thuoc-pharmacist-q8_0.gguf"
CONVERT_SCRIPT = HF_CACHE_DIR / "convert_hf_to_gguf.py"
REPORT_PATH = APP_DIR / "reports" / "llm_finetune_report.json"
OLLAMA_MODEL_NAME = "tu-thuoc-pharmacist"

os.environ["HF_HOME"] = str(HF_CACHE_DIR)
os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"
os.environ["TOKENIZERS_PARALLELISM"] = "false"

import torch  # noqa: E402
from peft import PeftModel  # noqa: E402
from transformers import AutoModelForCausalLM, AutoTokenizer  # noqa: E402

QWEN_TEMPLATE = '''TEMPLATE """{{- if .Messages }}
{{- if or .System .Tools }}<|im_start|>system
{{- if .System }}
{{ .System }}
{{- end }}
{{- if .Tools }}

# Tools

You may call one or more functions to assist with the user query.

You are provided with function signatures within <tools></tools> XML tags:
<tools>
{{- range .Tools }}
{"type": "function", "function": {{ .Function }}}
{{- end }}
</tools>

For each function call, return a json object with function name and arguments within <tool_call></tool_call> XML tags:
<tool_call>
{"name": <function-name>, "arguments": <args-json-object>}
</tool_call>
{{- end }}<|im_end|>
{{ end }}
{{- range $i, $_ := .Messages }}
{{- $last := eq (len (slice $.Messages $i)) 1 -}}
{{- if eq .Role "user" }}<|im_start|>user
{{ .Content }}<|im_end|>
{{ else if eq .Role "assistant" }}<|im_start|>assistant
{{ if .Content }}{{ .Content }}
{{- else if .ToolCalls }}<tool_call>
{{ range .ToolCalls }}{"name": "{{ .Function.Name }}", "arguments": {{ .Function.Arguments }}}
{{ end }}</tool_call>
{{- end }}{{ if not $last }}<|im_end|>
{{ end }}
{{- else if eq .Role "tool" }}<|im_start|>user
<tool_response>
{{ .Content }}
</tool_response><|im_end|>
{{ end }}
{{- if and (ne .Role "assistant") $last }}<|im_start|>assistant
{{ end }}
{{- end }}
{{- else }}
{{- if .System }}<|im_start|>system
{{ .System }}<|im_end|>
{{ end }}{{ if .Prompt }}<|im_start|>user
{{ .Prompt }}<|im_end|>
{{ end }}<|im_start|>assistant
{{ end }}{{ .Response }}{{ if .Response }}<|im_end|>{{ end }}"""'''

MODEL_FOOTER = """SYSTEM "Bạn là Dược sĩ gia đình tận tâm tại Việt Nam. CHỈ trả lời bằng tiếng Việt có dấu chuẩn xác, ngắn gọn, rõ ràng dựa trên tài liệu đối chiếu."
PARAMETER stop "<|im_end|>"
PARAMETER stop "<|im_start|>"
PARAMETER temperature 0.1
PARAMETER top_p 0.85
PARAMETER repeat_penalty 1.15
PARAMETER num_ctx 4096
"""


def merge_lora_on_cpu() -> None:
    if (MERGED_DIR / "model.safetensors.index.json").exists() or (MERGED_DIR / "model.safetensors").exists():
        print(f"Da co thu muc merged model: {MERGED_DIR}")
        return

    print(f"Dang nap base model CPU de gop LoRA: {BASE_DIR}")
    base_model = AutoModelForCausalLM.from_pretrained(
        str(BASE_DIR),
        local_files_only=True,
        dtype=torch.float16,
        device_map="cpu",
        low_cpu_mem_usage=True,
        use_kernels=False,
        trust_remote_code=False,
    )
    print(f"Dang nap LoRA adapter: {LORA_DIR}")
    peft_model = PeftModel.from_pretrained(base_model, str(LORA_DIR))
    merged_model = peft_model.merge_and_unload()

    MERGED_DIR.mkdir(parents=True, exist_ok=True)
    merged_model.save_pretrained(str(MERGED_DIR), safe_serialization=True)
    tokenizer = AutoTokenizer.from_pretrained(str(BASE_DIR), local_files_only=True)
    tokenizer.save_pretrained(str(MERGED_DIR))
    print(f"Da luu merged safetensors tai: {MERGED_DIR}")

    del merged_model, peft_model, base_model
    gc.collect()


def write_modelfile(path: Path, source_ref: str) -> None:
    content = f"FROM {source_ref}\n{QWEN_TEMPLATE}\n{MODEL_FOOTER}"
    path.write_text(content, encoding="utf-8")


def smoke_test_ollama(model_name: str) -> dict:
    url = "http://127.0.0.1:11434/api/chat"
    question = "Tài liệu đối chiếu:\nParacetamol (Acetaminophen): Liều người lớn 500mg mỗi 4-6 giờ khi đau hoặc sốt, tối đa 4g/ngày. Không uống chung nhiều thuốc chứa Paracetamol.\n\nCâu hỏi: Uống Paracetamol bao nhiêu mỗi lần và tối đa một ngày là mấy gam?"
    payload = json.dumps(
        {
            "model": model_name,
            "stream": False,
            "options": {"temperature": 0.1, "top_p": 0.85, "repeat_penalty": 1.15, "num_predict": 200},
            "messages": [
                {
                    "role": "system",
                    "content": "Bạn là Dược sĩ gia đình tận tâm tại Việt Nam. CHỈ trả lời bằng tiếng Việt có dấu chuẩn xác, ngắn gọn, rõ ràng dựa trên tài liệu đối chiếu.",
                },
                {"role": "user", "content": question},
            ],
        },
        ensure_ascii=False,
    ).encode("utf-8")

    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
    t0 = time.perf_counter()
    with urllib.request.urlopen(req, timeout=90) as resp:
        raw = json.loads(resp.read().decode("utf-8"))
    latency_ms = round((time.perf_counter() - t0) * 1000.0, 1)
    answer = (raw.get("message") or {}).get("content", "").strip()
    return {"question": question, "answer": answer, "latency_ms": latency_ms}


def run_cmd(cmd: list[str], cwd: Path) -> subprocess.CompletedProcess[str]:
    print("Running:", " ".join(cmd))
    return subprocess.run(cmd, cwd=str(cwd), capture_output=True, text=True, encoding="utf-8", errors="replace")


def export_to_ollama() -> tuple[str, dict]:
    # Path A: Thu import safetensors + quantize int4 truc tiep bang Ollama CLI 0.40+
    mf_safe = MODELS_DIR / "Modelfile.safetensors"
    write_modelfile(mf_safe, "./llm_pharmacist_merged")
    res_a = run_cmd(["ollama", "create", OLLAMA_MODEL_NAME, "-f", mf_safe.name, "-q", "int4"], cwd=MODELS_DIR)
    print("Path A stdout/stderr:", res_a.stdout.strip(), res_a.stderr.strip())
    if res_a.returncode == 0:
        try:
            smoke = smoke_test_ollama(OLLAMA_MODEL_NAME)
            if len(smoke["answer"]) >= 20 and ("500" in smoke["answer"] or "4" in smoke["answer"]):
                return "ollama_native_int4", smoke
            print("Path A smoke test chua dat, chuyen sang Path B...")
        except Exception as err:
            print(f"Path A smoke test loi ({err}), chuyen sang Path B...")

    # Path B: Clone nhe llama.cpp (--depth 1) de chay convert_hf_to_gguf.py -> GGUF q8_0
    llama_cpp_dir = HF_CACHE_DIR / "llama_cpp"
    conv_script = llama_cpp_dir / "convert_hf_to_gguf.py"
    if not conv_script.exists():
        git_exe = r"C:\Users\dinhd\AppData\Local\Programs\@codebufffreebuff-desktop\resources\git\cmd\git.exe"
        git_bin = git_exe if Path(git_exe).exists() else "git"
        dl = run_cmd(
            [git_bin, "clone", "--depth", "1", "https://github.com/ggml-org/llama.cpp.git", str(llama_cpp_dir)],
            cwd=MODELS_DIR,
        )
        if dl.returncode != 0:
            raise RuntimeError(f"Khong clone duoc llama.cpp: {dl.stderr}")

    if not GGUF_PATH.exists():
        conv = run_cmd(
            [sys.executable, str(conv_script), str(MERGED_DIR), "--outfile", str(GGUF_PATH), "--outtype", "q8_0"],
            cwd=MODELS_DIR,
        )
        print(conv.stdout[-1200:] if conv.stdout else "")
        if conv.returncode != 0:
            raise RuntimeError(f"Chuyen GGUF that bai: {conv.stderr}")

    mf_gguf = MODELS_DIR / "Modelfile.tu-thuoc-pharmacist"
    write_modelfile(mf_gguf, f"./{GGUF_PATH.name}")
    res_b = run_cmd(["ollama", "create", OLLAMA_MODEL_NAME, "-f", mf_gguf.name], cwd=MODELS_DIR)
    print("Path B stdout/stderr:", res_b.stdout.strip(), res_b.stderr.strip())
    if res_b.returncode != 0:
        raise RuntimeError(f"ollama create tu GGUF that bai: {res_b.stderr}")

    smoke = smoke_test_ollama(OLLAMA_MODEL_NAME)
    if len(smoke["answer"]) < 15:
        raise RuntimeError(f"Smoke test Ollama khong dat: {smoke}")
    return "gguf_q8_0", smoke


def main() -> None:
    if not LORA_DIR.exists():
        raise FileNotFoundError(f"Chua thay LoRA adapter tai: {LORA_DIR}")

    merge_lora_on_cpu()
    export_method, smoke = export_to_ollama()
    print(f"Da nap Ollama thanh cong ({export_method}): {OLLAMA_MODEL_NAME}")
    print("Smoke test response:", smoke["answer"])

    if REPORT_PATH.exists():
        report = json.loads(REPORT_PATH.read_text(encoding="utf-8"))
        report["ollama_model"] = OLLAMA_MODEL_NAME
        report["export_method"] = export_method
        report["ollama_smoke_test"] = smoke
        REPORT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Da cap nhat report: {REPORT_PATH}")


if __name__ == "__main__":
    main()
