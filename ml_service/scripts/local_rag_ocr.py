"""Mô-đun AI tự chủ 100% (Local 768d Embedding + RapidOCR + Hybrid Search RRF trên dữ liệu Dược thư VN)."""

from __future__ import annotations

import io
import os
import re

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

from drug_normalizer import normalize_vn_text, resolve_vn_drug

APP_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = APP_DIR.parent
DRUGS_DATA_DIR = (
    PROJECT_ROOT / "data" / "drugs"
    if (PROJECT_ROOT / "data" / "drugs").exists()
    else APP_DIR / "data" / "drugs"
)

EMBED_MODEL_NAME = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"  # Đa ngôn ngữ (~50 ngôn ngữ gồm tiếng Việt), đệm đẳng cự lên 768 chiều


@lru_cache(maxsize=1)
def _get_embedder():
    from fastembed import TextEmbedding

    cache_dir = APP_DIR / "models" / "fastembed_cache"
    cache_dir.mkdir(parents=True, exist_ok=True)
    return TextEmbedding(model_name=EMBED_MODEL_NAME, cache_dir=str(cache_dir))


@lru_cache(maxsize=1)
def _get_ocr_engine():
    from rapidocr_onnxruntime import RapidOCR

    return RapidOCR()


def embed_texts(texts: list[str], is_query: bool = False) -> list[list[float]]:
    """Tạo vector embedding 768 chiều cục bộ (đệm đẳng cự 384d -> 768d giữ nguyên cosine)."""
    _ = is_query
    embedder = _get_embedder()
    prepared = [t.strip() for t in texts]
    vectors = list(embedder.embed(prepared))
    out: list[list[float]] = []
    for v in vectors:
        arr = np.asarray(v, dtype=np.float32)
        norm = float(np.linalg.norm(arr))
        if norm > 0:
            arr = arr / norm
        if len(arr) < 768:
            arr = np.pad(arr, (0, 768 - len(arr)), mode="constant")
        out.append(arr[:768].tolist())
    return out


def _chunk_markdown_doc(path: Path) -> list[dict[str, Any]]:
    raw = path.read_text(encoding="utf-8")
    title = path.stem.replace("-", " ").title()
    source = "Dược thư Quốc gia Việt Nam"
    generic_name = ""
    category = "Thuốc gia đình"

    lines = raw.splitlines()
    for line in lines[:12]:
        if line.startswith("# "):
            title = line[2:].strip()
        elif line.startswith("- Hoạt chất:"):
            generic_name = line.split(":", 1)[1].strip()
        elif line.startswith("- Nhóm thuốc:"):
            category = line.split(":", 1)[1].strip()
        elif line.startswith("- Nguồn:"):
            source = line.split(":", 1)[1].strip()

    sections = re.split(r"\n(?=##\s+)", raw)
    chunks: list[dict[str, Any]] = []
    for idx, sec in enumerate(sections):
        sec_clean = sec.strip()
        if not sec_clean:
            continue
        sec_lines = sec_clean.splitlines()
        heading = sec_lines[0].lstrip("#").strip() if sec_lines else title
        body = "\n".join(sec_lines[1:]).strip() if len(sec_lines) > 1 else sec_clean
        if len(body) < 20 and idx == 0:
            continue
        content = f"{title} — {heading}\n{body}" if idx > 0 else sec_clean
        chunks.append({
            "id": f"{path.stem}::chunk-{idx}",
            "doc_slug": path.stem,
            "title": f"{title} ({heading})" if idx > 0 else title,
            "drug_title": title,
            "generic_name": generic_name,
            "category": category,
            "section": heading,
            "source": source,
            "content": content,
        })
    return chunks


@lru_cache(maxsize=1)
def _load_local_drug_index() -> dict[str, Any]:
    if not DRUGS_DATA_DIR.exists():
        return {"chunks": [], "embeddings": np.zeros((0, 768), dtype=np.float32)}

    chunks: list[dict[str, Any]] = []
    for md_file in sorted(DRUGS_DATA_DIR.glob("*.md")):
        chunks.extend(_chunk_markdown_doc(md_file))

    if not chunks:
        return {"chunks": [], "embeddings": np.zeros((0, 768), dtype=np.float32)}

    vecs = np.asarray(embed_texts([c["content"] for c in chunks], is_query=False), dtype=np.float32)
    norms = np.linalg.norm(vecs, axis=1, keepdims=True)
    vecs = vecs / np.maximum(norms, 1e-8)

    tokenized = [set(normalize_vn_text(f"{c['title']} {c['generic_name']} {c['content']}").split()) for c in chunks]
    return {"chunks": chunks, "embeddings": vecs, "tokenized": tokenized}


def search_local_hybrid_rag(
    query: str,
    top_k: int = 5,
    mode: str = "hybrid",
    rrf_k: int = 60,
) -> list[dict[str, Any]]:
    """Tìm kiếm Hybrid (Vector E5 768d + Keyword BM25-like + RRF) trên data/drugs/*.md."""
    index = _load_local_drug_index()
    chunks = index["chunks"]
    if not chunks:
        return []

    q_vec = np.asarray(embed_texts([query], is_query=True)[0], dtype=np.float32)
    q_vec = q_vec / max(float(np.linalg.norm(q_vec)), 1e-8)
    vec_scores = index["embeddings"] @ q_vec

    q_tokens = [t for t in normalize_vn_text(query).split() if len(t) >= 2]
    kw_scores = np.zeros(len(chunks), dtype=np.float32)
    if q_tokens:
        for i, doc_toks in enumerate(index["tokenized"]):
            hits = sum(1 for t in q_tokens if t in doc_toks)
            title_norm = normalize_vn_text(chunks[i]["title"])
            title_bonus = sum(0.35 for t in q_tokens if t in title_norm)
            kw_scores[i] = (hits / len(q_tokens)) + title_bonus

    vec_order = np.argsort(-vec_scores)
    kw_order = np.argsort(-kw_scores)
    vec_rank = np.empty(len(chunks), dtype=int)
    kw_rank = np.empty(len(chunks), dtype=int)
    vec_rank[vec_order] = np.arange(1, len(chunks) + 1)
    kw_rank[kw_order] = np.arange(1, len(chunks) + 1)

    results: list[dict[str, Any]] = []
    for i, ch in enumerate(chunks):
        v_score = float(max(0.0, vec_scores[i]))
        k_score = float(kw_scores[i])
        if mode == "vector":
            combined = v_score
        elif mode == "keyword":
            combined = k_score
        else:
            combined = (1.0 / (rrf_k + int(vec_rank[i]))) + (1.0 / (rrf_k + int(kw_rank[i])))

        results.append({
            **ch,
            "vector_score": round(v_score, 4),
            "keyword_score": round(k_score, 4),
            "rrf_score": round(combined, 5),
        })

    results.sort(key=lambda r: r["rrf_score"], reverse=True)
    return results[:top_k]


def _extract_volume_ml(text: str) -> int | None:
    if not text:
        return None
    for m in re.finditer(r"\b(\d{2,3})\s*ml\b", text, flags=re.IGNORECASE):
        prefix = text[: m.start()].rstrip()
        if prefix.endswith("/"):
            continue
        val = int(m.group(1))
        if 20 <= val <= 500:
            return val
    return None


def _extract_count(text: str, pattern: str) -> int | None:
    if not text:
        return None
    m = re.search(pattern, text, flags=re.IGNORECASE)
    if not m:
        return None
    val = int(m.group(1))
    return val if 1 <= val <= 500 else None


def _extract_pill_count(text: str) -> int | None:
    if not text:
        return None
    blister = re.search(r"(\d+)\s*(?:vỉ|vi)\s*[x×*]\s*(\d+)\s*(?:viên|vien)\b", text, flags=re.IGNORECASE)
    if blister:
        total = int(blister.group(1)) * int(blister.group(2))
        if 1 <= total <= 500:
            return total
    return _extract_count(text, r"(\d+)\s*(?:viên|vien|tablets?|capsules?)\b")


def _classify_dosage_form(form_norm: str, text_norm: str) -> str:
    for probe in (form_norm, text_norm):
        if not probe:
            continue
        if re.search(r"\b(?:siro|syrup)\b", probe):
            return "syrup"
        if "bot pha tiem" not in probe and re.search(
            r"\b(?:goi|bot pha|bot uong|com pha|tra hoa tan|tra tui loc)\b", probe
        ):
            return "sachet"
        if re.search(r"\b(?:vien nang|nang cung|nang mem|capsule)\b", probe) or re.search(r"\bnang\b", probe):
            return "capsule"
        if re.search(r"\b(?:vien nen|vien bao|vien ngam|vien sui|vien hoan|tablet)\b", probe):
            return "tablet"
        if "bot pha tiem" not in probe and re.search(r"\b(?:bot|com|tra)\b", probe):
            return "sachet"
        if re.search(r"\b(?:dung dich|hon dich|cao long|dich chiet)\b", probe):
            if re.search(r"\bgoi\b", form_norm) or re.search(r"\bgoi\b", text_norm):
                return "sachet"
            return "syrup"
        if re.search(r"\bvien\b", probe):
            return "tablet"
        if re.search(r"\b(?:chai|lo|ong)\b", probe):
            return "syrup"
    if _extract_volume_ml(text_norm) is not None:
        return "syrup"
    return "tablet"


def _infer_dosage_and_stock(full_text: str, best: dict[str, Any] | None) -> dict[str, Any]:
    """Suy dạng bào chế, đơn vị tính, số lượng tồn gợi ý và ngưỡng nhắc sắp hết từ danh mục & OCR."""
    raw_form = best.get("dang_bao_che", "") if best else ""
    matched_name = best.get("matched_name", "") if best else ""
    ham_luong = best.get("ham_luong", "") if best else ""
    dong_goi = best.get("dong_goi", "") if best else ""

    form_norm = normalize_vn_text(f"{raw_form} {matched_name}")
    text_norm = normalize_vn_text(full_text)
    dosage_form = _classify_dosage_form(form_norm, text_norm)

    if dosage_form == "syrup":
        qty = _extract_volume_ml(full_text) or _extract_volume_ml(ham_luong) or _extract_volume_ml(dong_goi) or 125
        min_stock = max(15, round(qty * 0.2 / 5) * 5)
        return {
            "dosageForm": "syrup",
            "quantity": qty,
            "unit": "ml",
            "minStockAlert": min_stock,
            "usageInstructions": "Lắc đều chai trước khi dùng, đong đúng lượng ml theo chỉ dẫn trên vỏ hoặc bác sĩ.",
        }

    if dosage_form == "sachet":
        qty = (
            _extract_count(full_text, r"(\d+)\s*(?:gói|goi|sachets?|packets?)\b")
            or _extract_count(dong_goi, r"(\d+)\s*(?:gói|goi)\b")
            or 10
        )
        return {
            "dosageForm": "sachet",
            "quantity": qty,
            "unit": "gói",
            "minStockAlert": 4,
            "usageInstructions": "Hòa tan gói thuốc với nước ấm theo hướng dẫn trên vỏ hộp hoặc chỉ định bác sĩ.",
        }

    qty = _extract_pill_count(full_text) or _extract_pill_count(dong_goi) or 20
    usage = (
        "Nuốt nguyên viên với nước, không bẻ vỏ nang; kiểm tra lại liều dùng theo chỉ định bác sĩ."
        if dosage_form == "capsule"
        else "Kiểm tra lại liều dùng in trên vỏ hộp hoặc theo chỉ định bác sĩ."
    )
    return {
        "dosageForm": dosage_form,
        "quantity": qty,
        "unit": "viên",
        "minStockAlert": 5,
        "usageInstructions": usage,
    }


def scan_medicine_image_bytes(image_bytes: bytes) -> dict[str, Any]:
    """Đọc ảnh vỏ hộp/toa thuốc bằng RapidOCR và chuẩn hóa sang danh mục thuốc VN."""
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    # Giới hạn cạnh lớn nhất 1600px để OCR nhanh và nét
    max_dim = max(img.size)
    if max_dim > 1600:
        scale = 1600.0 / max_dim
        img = img.resize((int(img.width * scale), int(img.height * scale)))

    ocr = _get_ocr_engine()
    ocr_res, _ = ocr(np.array(img))

    raw_lines: list[str] = []
    if ocr_res:
        for item in ocr_res:
            txt = str(item[1]).strip()
            conf = float(item[2]) if len(item) > 2 else 0.0
            if txt and conf >= 0.35:
                raw_lines.append(txt)

    full_text = "\n".join(raw_lines)

    # Đối chiếu từng dòng và tổ hợp 2 dòng liền kề qua bộ chuẩn hóa thuốc VN
    candidates: list[dict[str, Any]] = []
    probe_strings = list(raw_lines)
    for i in range(len(raw_lines) - 1):
        probe_strings.append(f"{raw_lines[i]} {raw_lines[i + 1]}")

    seen_names: set[str] = set()
    for probe in probe_strings:
        if len(normalize_vn_text(probe)) < 3:
            continue
        res = resolve_vn_drug(probe)
        matched = res.get("matched_name")
        if matched and float(res.get("match_score", 0.0)) >= 78.0 and matched not in seen_names:
            seen_names.add(matched)
            candidates.append(res)

    candidates.sort(key=lambda x: float(x.get("match_score", 0.0)), reverse=True)
    best = candidates[0] if candidates else None

    # Trích hàm lượng, số lượng, hạn dùng từ văn bản OCR
    strength_m = re.search(r"\b(\d+(?:[.,]\d+)?\s*(?:mg|mcg|g|ml|iu|ui|%))\b", full_text, flags=re.IGNORECASE)
    expiry_m = re.search(
        r"(?:HSD|EXP|HD|Hạn\s*dùng)[:\s\-]*([0-3]?\d[\/.\-][01]?\d[\/.\-](?:20)?\d{2}|[01]?\d[\/.\-](?:20)?\d{2})",
        full_text,
        flags=re.IGNORECASE,
    )

    expiry_iso = ""
    if expiry_m:
        raw_exp = expiry_m.group(1).replace(".", "/").replace("-", "/")
        parts = raw_exp.split("/")
        if len(parts) == 3:
            dd, mm, yy = parts
            yyyy = f"20{yy}" if len(yy) == 2 else yy
            expiry_iso = f"{yyyy}-{mm.zfill(2)}-{dd.zfill(2)}"
        elif len(parts) == 2:
            mm, yy = parts
            yyyy = f"20{yy}" if len(yy) == 2 else yy
            expiry_iso = f"{yyyy}-{mm.zfill(2)}-28"

    detected_name = best["matched_name"] if best else (raw_lines[0] if raw_lines else "")
    generic = ", ".join(best["canonical_ingredients"]) if best else ""
    category = best["nhom_thuoc"] if best and best.get("nhom_thuoc") else "Thuốc gia đình"
    best_strength = best.get("ham_luong", "") if best and re.search(r"\d", best.get("ham_luong", "")) else ""
    stock_info = _infer_dosage_and_stock(full_text, best)

    return {
        "ocr_lines": raw_lines,
        "raw_text": full_text,
        "matched_candidates": candidates[:5],
        "extracted": {
            "name": detected_name,
            "genericName": generic,
            "category": category,
            "mainPurpose": f"Nhóm {category} ({generic})" if generic else category,
            "dosageForm": stock_info["dosageForm"],
            "strength": strength_m.group(1) if strength_m else best_strength,
            "quantity": stock_info["quantity"],
            "unit": stock_info["unit"],
            "minStockAlert": stock_info["minStockAlert"],
            "expiryDate": expiry_iso,
            "usageInstructions": stock_info["usageInstructions"],
        },
        "confidence": float(best.get("match_score", 0.0)) if best else 0.0,
    }
