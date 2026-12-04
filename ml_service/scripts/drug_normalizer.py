"""Bộ chuẩn hóa tên thuốc Việt Nam, phát hiện trùng hoạt chất ẩn và kiểm toán toàn bộ dataset."""

from __future__ import annotations

import json
import re
import unicodedata
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from typing import Any

import pandas as pd
from rapidfuzz import fuzz, process

BASE_DIR = Path(__file__).resolve().parent.parent
DATASETS_DIR = BASE_DIR / "datasets"
REPORTS_DIR = BASE_DIR / "reports"

CATALOG_PATH = DATASETS_DIR / "vn_drugs_catalog.csv"
SEED_PATH = DATASETS_DIR / "vn_otc_herbal_seed.csv"
AUDIT_PATH = REPORTS_DIR / "dataset_audit.json"

INGREDIENT_SYNONYMS: dict[str, str] = {
    "acetaminophen": "Paracetamol",
    "paracetamol": "Paracetamol",
    "acetylsalicylic acid": "Aspirin",
    "acetyl salicylic acid": "Aspirin",
    "acid acetylsalicylic": "Aspirin",
    "aspirin": "Aspirin",
    "berberin": "Berberine",
    "berberine": "Berberine",
    "clavulanate": "Clavulanic acid",
    "clavulanic acid": "Clavulanic acid",
    "acid clavulanic": "Clavulanic acid",
    "amoxicilin": "Amoxicillin",
    "amoxicillin": "Amoxicillin",
    "ginkgo biloba": "Ginkgo biloba",
    "cao kho la bach qua": "Ginkgo biloba",
    "cao bach qua": "Ginkgo biloba",
    "ginkgo": "Ginkgo biloba",
    "polyscias fruticosa": "Polyscias fruticosa",
    "cao dinh lang": "Polyscias fruticosa",
    "artichoke extract": "Artichoke extract",
    "cao atiso": "Artichoke extract",
    "glycyrrhiza": "Glycyrrhiza",
    "cam thao": "Glycyrrhiza",
    "panax ginseng": "Panax ginseng",
    "nhan sam": "Panax ginseng",
    "curcumin": "Curcumin",
    "nano curcumin": "Curcumin",
    "green tea extract": "Green tea extract",
    "garlic extract": "Garlic extract",
    "ginger extract": "Ginger extract",
    "silymarin": "Silymarin",
    "ascorbic acid": "Ascorbic acid",
    "acid ascorbic": "Ascorbic acid",
    "vitamin c": "Ascorbic acid",
    "chlorpheniramine": "Chlorpheniramine",
    "clorpheniramin": "Chlorpheniramine",
    "phenylephrine": "Phenylephrine",
    "phenylephrin": "Phenylephrine",
    "ibuprofen": "Ibuprofen",
    "diclofenac": "Diclofenac",
    "caffeine": "Caffeine",
    "cafein": "Caffeine",
    "metformin": "Metformin",
    "gliclazide": "Gliclazide",
    "gliclazid": "Gliclazide",
    "amlodipine": "Amlodipine",
    "amlodipin": "Amlodipine",
    "perindopril": "Perindopril",
    "bisoprolol": "Bisoprolol",
    "omeprazole": "Omeprazole",
    "omeprazol": "Omeprazole",
    "esomeprazole": "Esomeprazole",
    "esomeprazol": "Esomeprazole",
    "pantoprazole": "Pantoprazole",
    "pantoprazol": "Pantoprazole",
    "aluminum phosphate": "Aluminum phosphate",
    "almagate": "Almagate",
    "diosmectite": "Diosmectite",
    "sodium alginate": "Sodium alginate",
    "sodium bicarbonate": "Sodium bicarbonate",
    "calcium carbonate": "Calcium carbonate",
    "telmisartan": "Telmisartan",
    "valsartan": "Valsartan",
    "enalapril": "Enalapril",
    "nifedipine": "Nifedipine",
    "indapamide": "Indapamide",
    "spironolactone": "Spironolactone",
    "hydrochlorothiazide": "Hydrochlorothiazide",
    "hydroclorothiazid": "Hydrochlorothiazide",
    "digoxin": "Digoxin",
    "acenocoumarol": "Acenocoumarol",
    "rivaroxaban": "Rivaroxaban",
    "ticagrelor": "Ticagrelor",
    "fenofibrate": "Fenofibrate",
    "glimepiride": "Glimepiride",
    "sitagliptin": "Sitagliptin",
    "empagliflozin": "Empagliflozin",
    "dapagliflozin": "Dapagliflozin",
    "acarbose": "Acarbose",
    "colchicine": "Colchicine",
    "febuxostat": "Febuxostat",
    "etoricoxib": "Etoricoxib",
    "tramadol": "Tramadol",
    "eperisone": "Eperisone",
    "glucosamine": "Glucosamine",
    "betahistine": "Betahistine",
    "cinnarizine": "Cinnarizine",
    "flunarizine": "Flunarizine",
    "gabapentin": "Gabapentin",
    "pregabalin": "Pregabalin",
    "montelukast": "Montelukast",
    "budesonide": "Budesonide",
    "formoterol": "Formoterol",
    "bromhexine": "Bromhexine",
    "dextromethorphan": "Dextromethorphan",
    "desloratadine": "Desloratadine",
    "levocetirizine": "Levocetirizine",
    "rabeprazole": "Rabeprazole",
    "famotidine": "Famotidine",
    "sucralfate": "Sucralfate",
    "itopride": "Itopride",
    "lactulose": "Lactulose",
    "bisacodyl": "Bisacodyl",
    "simethicone": "Simethicone",
    "doxycycline": "Doxycycline",
    "sulfamethoxazole": "Sulfamethoxazole",
    "trimethoprim": "Trimethoprim",
    "fluconazole": "Fluconazole",
    "albendazole": "Albendazole",
    "mebendazole": "Mebendazole",
    "orlistat": "Orlistat",
    "acyclovir": "Acyclovir",
    "ketoconazole": "Ketoconazole",
    "mupirocin": "Mupirocin",
    "fusidic acid": "Fusidic acid",
    "tobramycin": "Tobramycin",
    "cefuroxime": "Cefuroxime",
    "cefuroxim": "Cefuroxime",
    "cefixime": "Cefixime",
    "cefixim": "Cefixime",
    "cephalexin": "Cephalexin",
    "cefalexin": "Cephalexin",
    "azithromycin": "Azithromycin",
    "clarithromycin": "Clarithromycin",
    "ciprofloxacin": "Ciprofloxacin",
    "levofloxacin": "Levofloxacin",
    "metronidazole": "Metronidazole",
    "metronidazol": "Metronidazole",
    "losartan": "Losartan",
    "atorvastatin": "Atorvastatin",
    "rosuvastatin": "Rosuvastatin",
    "warfarin": "Warfarin",
    "clopidogrel": "Clopidogrel",
    "allopurinol": "Allopurinol",
    "levothyroxine": "Levothyroxine",
    "methylprednisolone": "Methylprednisolone",
    "meloxicam": "Meloxicam",
    "celecoxib": "Celecoxib",
    "fexofenadine": "Fexofenadine",
    "loratadine": "Loratadine",
    "cetirizine": "Cetirizine",
    "domperidone": "Domperidone",
    "furosemide": "Furosemide",
    "salbutamol": "Salbutamol",
    "loperamide": "Loperamide",
    "acetylcysteine": "Acetylcysteine",
    "ambroxol": "Ambroxol",
}

HIGH_RISK_OVERDOSE_WARNINGS: dict[str, str] = {
    "Paracetamol": "Nguy cơ quá liều Paracetamol (> 4g/ngày) gây ngộ độc gan cấp!",
    "Ibuprofen": "Trùng nhóm NSAID làm tăng nguy cơ xuất huyết tiêu hóa và suy thận cấp.",
    "Diclofenac": "Trùng nhóm NSAID làm tăng nguy cơ loét/xuất huyết dạ dày và biến cố tim mạch.",
    "Aspirin": "Trùng Aspirin/NSAID làm tăng mạnh nguy cơ chảy máu dạ dày.",
    "Phenylephrine": "Trùng chất co mạch Phenylephrine gây tăng huyết áp, tim đập nhanh, mất ngủ.",
    "Chlorpheniramine": "Trùng kháng histamin thế hệ 1 gây buồn ngủ quá mức, khô miệng, bí tiểu.",
    "Amoxicillin": "Trùng kháng sinh nhóm Beta-lactam làm tăng nguy cơ quá liều và rối loạn tiêu hóa.",
    "Clavulanic acid": "Trùng Acid clavulanic làm tăng nguy cơ tiêu chảy và tăng men gan.",
    "Ginkgo biloba": "Trùng chiết xuất Bạch quả liều cao làm tăng nguy cơ bầm tím và xuất huyết.",
    "Glycyrrhiza": "Trùng Cam thảo tích lũy gây giữ muối nước, tăng huyết áp và hạ kali máu.",
}


def normalize_vn_text(text: str) -> str:
    """Chuẩn hóa chuỗi tiếng Việt: chữ thường, bỏ dấu, bỏ ký tự thừa."""
    if not text:
        return ""
    s = unicodedata.normalize("NFD", str(text).strip())
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    s = s.replace("đ", "d").replace("Đ", "D").lower()
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def compact_vn_text(text: str) -> str:
    return normalize_vn_text(text).replace(" ", "")


def canonicalize_ingredient(ing: str) -> str:
    norm = normalize_vn_text(ing)
    if norm in INGREDIENT_SYNONYMS:
        return INGREDIENT_SYNONYMS[norm]
    for k, v in INGREDIENT_SYNONYMS.items():
        if k == norm:
            return v
    return ing.strip()


def _parse_json_list(val: Any) -> list[str]:
    if isinstance(val, list):
        return [str(x).strip() for x in val if str(x).strip()]
    if not val or str(val).strip() in ("", "nan", "None"):
        return []
    try:
        parsed = json.loads(str(val))
        if isinstance(parsed, list):
            return [str(x).strip() for x in parsed if str(x).strip()]
    except Exception:
        pass
    return [x.strip() for x in re.split(r"[;,+]", str(val)) if x.strip()]


_DOSAGE_TAIL_RE = re.compile(r"\b\d+(?:[.,]\d+)?\s*(?:mg|mcg|g|ml|ui|iu|%)(?:\s*/\s*\d*\s*(?:mg|ml|h|gio))?\b", re.I)

GENERIC_VN_STOPWORDS = frozenset({
    "thuoc", "uong", "dung", "benh", "ngay", "sang", "trua", "chieu", "toi", "vien", "goi",
    "chai", "truoc", "khong", "duoc", "giam", "khang", "sinh", "viem", "nuoc", "muoi",
    "duong", "huyet", "than", "mach", "nguoi", "lieu", "tranh", "chung", "cung", "chua",
    "hoat", "chat", "tinh", "trang", "thoi", "tiet", "nhiet", "vang", "nhieu", "tuan",
    "thang", "phut", "trong", "ngoai", "khac", "tinh", "tri", "chay", "bon", "gout", "axit",
    "uric", "chong", "tien", "dinh", "canxi", "vitamin", "cao", "bach", "cam", "thao",
    "nghe", "gung", "extra", "forte", "plus", "tabs", "tablets", "capsule", "cream",
    "syrup", "elixir", "injection", "suspension", "oral", "solution", "powder", "drop",
    "drops", "soft", "hard", "film", "coated", "extended", "release", "sodium", "natri",
    "kali", "acid", "clorid", "sulfate", "phosphate", "maleate", "tartrate", "succinate",
    "hydrochloride", "hydrate", "monohydrate", "anhydrous", "stada", "pharma", "python",
    "quicksort", "laptop", "gaming", "eiffel", "index", "phim", "cuoi", "thanh", "minh",
    "hung", "hoa", "hanoi", "viet", "phap", "anh", "chao", "ban", "nha", "cua", "cho",
    "nhung", "loai", "nao", "bao", "giong", "phai", "theo", "huong", "dan", "bac", "moi",
    "chong", "mat", "ngu", "dau", "bung", "nguc", "tim", "phoi", "da", "day", "gan",
})


def _strip_dosage_suffix(norm_text: str) -> str:
    cleaned = _DOSAGE_TAIL_RE.sub(" ", norm_text)
    cleaned = re.sub(r"\b\d+\b", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def _is_valid_ing(raw: str) -> bool:
    n = normalize_vn_text(raw)
    if len(n) < 4 or n in GENERIC_VN_STOPWORDS:
        return False
    return not n.startswith("moi ") and n != "moi"


def _add_phrase_entry(
    phrase_index: dict[str, dict[str, Any]],
    key: str,
    matched_name: str,
    canonical_ings: list[str],
    source: str,
    priority: int,
) -> None:
    k = re.sub(r"\s+", " ", key).strip()
    if len(k) < 4 or k in GENERIC_VN_STOPWORDS or k.isdigit():
        return
    if not canonical_ings:
        return
    prev = phrase_index.get(k)
    if prev is not None and prev["priority"] >= priority:
        return
    phrase_index[k] = {
        "matched_name": matched_name,
        "canonical_ingredients": canonical_ings,
        "source": source,
        "priority": priority,
    }


_POPULAR_BRAND_PHRASES: dict[str, tuple[str, list[str]]] = {
    "curam": ("Curam 625mg", ["Amoxicillin", "Clavulanic acid"]),
    "clamoxyl": ("Clamoxyl 500mg", ["Amoxicillin"]),
    "advil": ("Advil 200mg", ["Ibuprofen"]),
    "penicillin": ("Penicillin", ["Penicillin"]),
    "motilium": ("Motilium-M", ["Domperidone"]),
    "tavanic": ("Tavanic 500mg", ["Levofloxacin"]),
    "glucobay": ("Glucobay 50mg", ["Acarbose"]),
    "januvia": ("Januvia 100mg", ["Sitagliptin"]),
    "jardiance": ("Jardiance 10mg", ["Empagliflozin"]),
    "forxiga": ("Forxiga 10mg", ["Dapagliflozin"]),
    "amaryl": ("Amaryl 2mg", ["Glimepiride"]),
    "xarelto": ("Xarelto 15mg", ["Rivaroxaban"]),
    "brilinta": ("Brilinta 90mg", ["Ticagrelor"]),
    "lipanthyl": ("Lipanthyl 160mg", ["Fenofibrate"]),
    "betaserc": ("Betaserc 16mg", ["Betahistine"]),
    "stugeron": ("Stugeron 25mg", ["Cinnarizine"]),
    "sibelium": ("Sibelium 5mg", ["Flunarizine"]),
    "duphalac": ("Duphalac", ["Lactulose"]),
    "dulcolax": ("Dulcolax 5mg", ["Bisacodyl"]),
    "otrivin": ("Otrivin", ["Oxymetazoline"]),
    "singulair": ("Singulair 10mg", ["Montelukast"]),
    "symbicort": ("Symbicort", ["Budesonide", "Formoterol"]),
    "fugacar": ("Fugacar", ["Mebendazole"]),
    "xenical": ("Xenical 120mg", ["Orlistat"]),
    "ultracet": ("Ultracet", ["Tramadol", "Paracetamol"]),
    "arcoxia": ("Arcoxia 60mg", ["Etoricoxib"]),
    "uloric": ("Uloric 40mg", ["Febuxostat"]),
    "thyrozol": ("Thyrozol 5mg", ["Thiamazole"]),
    "myonal": ("Myonal 50mg", ["Eperisone"]),
    "nizoral": ("Nizoral", ["Ketoconazole"]),
    "fucidin": ("Fucidin", ["Fusidic acid"]),
    "tobrex": ("Tobrex", ["Tobramycin"]),
    "betadine": ("Betadine", ["Povidone-iodine"]),
    "lyrica": ("Lyrica 75mg", ["Pregabalin"]),
    "neurontin": ("Neurontin 300mg", ["Gabapentin"]),
    "sintrom": ("Sintrom 4mg", ["Acenocoumarol"]),
    "adalat": ("Adalat LA 30mg", ["Nifedipine"]),
    "natrilix": ("Natrilix SR", ["Indapamide"]),
    "pariet": ("Pariet 20mg", ["Rabeprazole"]),
    "ganaton": ("Ganaton 50mg", ["Itopride"]),
    "legalon": ("Legalon", ["Silymarin"]),
    "micardis": ("Micardis 40mg", ["Telmisartan"]),
    "diovan": ("Diovan 80mg", ["Valsartan"]),
    "diflucan": ("Diflucan 150mg", ["Fluconazole"]),
}


@lru_cache(maxsize=1)
def _load_lookup_tables() -> dict[str, Any]:
    seed_rows: list[dict[str, Any]] = []
    seed_exact_norm: dict[str, int] = {}
    seed_exact_compact: dict[str, int] = {}
    phrase_index: dict[str, dict[str, Any]] = {}

    for brand_k, (disp_name, brand_ings) in _POPULAR_BRAND_PHRASES.items():
        _add_phrase_entry(phrase_index, brand_k, disp_name, brand_ings, "vn_popular_brand", 3)

    if SEED_PATH.exists():
        df_seed = pd.read_csv(SEED_PATH, dtype=str, keep_default_na=False)
        for row in df_seed.itertuples(index=False):
            ings = _parse_json_list(row.active_ingredients)
            aliases = _parse_json_list(getattr(row, "aliases", "[]"))
            canon_ings = list(dict.fromkeys(canonicalize_ingredient(x) for x in ings if _is_valid_ing(x)))
            rec = {
                "ten_thuoc": row.ten_thuoc,
                "active_ingredients": ings,
                "canonical_ingredients": canon_ings,
                "nhom_thuoc": getattr(row, "nhom_thuoc", ""),
                "dang_bao_che": getattr(row, "dang_bao_che", ""),
                "ham_luong": getattr(row, "ham_luong", ""),
                "dong_goi": getattr(row, "dong_goi", ""),
                "is_herbal": str(getattr(row, "is_herbal", "False")).lower() == "true",
                "so_dang_ky": "",
                "source": "vn_otc_herbal_seed",
            }
            seed_rows.append(rec)
            row_idx = len(seed_rows) - 1
            candidates = [row.ten_thuoc, *aliases]
            for cand in candidates:
                nk = normalize_vn_text(cand)
                ck = nk.replace(" ", "")
                if nk:
                    seed_exact_norm.setdefault(nk, row_idx)
                    seed_exact_compact.setdefault(ck, row_idx)
                    _add_phrase_entry(phrase_index, nk, row.ten_thuoc, canon_ings, "vn_otc_herbal_seed", 3)
                    base_k = _strip_dosage_suffix(nk)
                    if base_k and base_k != nk:
                        _add_phrase_entry(phrase_index, base_k, row.ten_thuoc, canon_ings, "vn_otc_herbal_seed", 3)
                    first_tok = (base_k or nk).split()[0]
                    if len(first_tok) >= 5 and first_tok.isalpha():
                        _add_phrase_entry(phrase_index, first_tok, row.ten_thuoc, canon_ings, "vn_otc_herbal_seed", 2)

    for raw_k, canon in INGREDIENT_SYNONYMS.items():
        nk = normalize_vn_text(raw_k)
        _add_phrase_entry(phrase_index, nk, canon, [canon], "ingredient_synonym", 3)

    seed_key_to_row: list[int] = []
    seed_norm_keys_aligned: list[str] = []
    seed_compact_keys_aligned: list[str] = []
    if SEED_PATH.exists():
        df_seed = pd.read_csv(SEED_PATH, dtype=str, keep_default_na=False)
        for row_i, row in df_seed.iterrows():
            aliases = _parse_json_list(row.get("aliases", "[]"))
            for cand in [row["ten_thuoc"], *aliases]:
                nk = normalize_vn_text(cand)
                if nk:
                    seed_norm_keys_aligned.append(nk)
                    seed_compact_keys_aligned.append(nk.replace(" ", ""))
                    seed_key_to_row.append(row_i)

    cat_rows: list[dict[str, Any]] = []
    cat_norm_keys: list[str] = []
    cat_compact_keys: list[str] = []
    cat_exact_norm: dict[str, int] = {}
    cat_exact_compact: dict[str, int] = {}

    if CATALOG_PATH.exists():
        df_cat = pd.read_csv(CATALOG_PATH, dtype=str, keep_default_na=False)
        for row_i, row in df_cat.iterrows():
            ings = _parse_json_list(row.get("active_ingredients", "[]"))
            canon_ings = list(dict.fromkeys(canonicalize_ingredient(x) for x in ings if _is_valid_ing(x)))
            rec = {
                "ten_thuoc": row["ten_thuoc"],
                "active_ingredients": ings,
                "canonical_ingredients": canon_ings,
                "nhom_thuoc": row.get("nhom_thuoc", ""),
                "dang_bao_che": row.get("dang_bao_che", ""),
                "ham_luong": row.get("ham_luong", ""),
                "dong_goi": row.get("dong_goi", ""),
                "is_herbal": "đông y" in row.get("nhom_thuoc", "").lower() or "dược liệu" in row.get("nhom_thuoc", "").lower(),
                "so_dang_ky": row.get("so_dang_ky", ""),
                "source": "vn_drugs_catalog",
            }
            cat_rows.append(rec)
            nk = normalize_vn_text(row["ten_thuoc"])
            ck = nk.replace(" ", "")
            cat_norm_keys.append(nk)
            cat_compact_keys.append(ck)
            cat_exact_norm.setdefault(nk, row_i)
            cat_exact_compact.setdefault(ck, row_i)
            if canon_ings:
                _add_phrase_entry(phrase_index, nk, row["ten_thuoc"], canon_ings, "vn_drugs_catalog", 1)
                base_k = _strip_dosage_suffix(nk)
                if base_k and base_k != nk and len(base_k) >= 5:
                    _add_phrase_entry(phrase_index, base_k, row["ten_thuoc"], canon_ings, "vn_drugs_catalog", 1)
                first_tok = (base_k or nk).split()[0]
                if len(first_tok) >= 5 and first_tok.isalpha():
                    _add_phrase_entry(phrase_index, first_tok, row["ten_thuoc"], canon_ings, "vn_drugs_catalog", 1)

    return {
        "seed_rows": seed_rows,
        "seed_norm_keys": seed_norm_keys_aligned,
        "seed_compact_keys": seed_compact_keys_aligned,
        "seed_key_to_row": seed_key_to_row,
        "seed_exact_norm": seed_exact_norm,
        "seed_exact_compact": seed_exact_compact,
        "cat_rows": cat_rows,
        "cat_norm_keys": cat_norm_keys,
        "cat_compact_keys": cat_compact_keys,
        "cat_exact_norm": cat_exact_norm,
        "cat_exact_compact": cat_exact_compact,
        "phrase_index": phrase_index,
    }


def _best_seed_match(q_norm: str, q_compact: str, tables: dict[str, Any]) -> tuple[dict[str, Any] | None, float]:
    if q_norm in tables["seed_exact_norm"]:
        return tables["seed_rows"][tables["seed_exact_norm"][q_norm]], 100.0
    if q_compact in tables["seed_exact_compact"]:
        return tables["seed_rows"][tables["seed_exact_compact"][q_compact]], 99.5

    if not tables["seed_norm_keys"]:
        return None, 0.0

    m1 = process.extractOne(q_norm, tables["seed_norm_keys"], scorer=fuzz.WRatio)
    m2 = process.extractOne(q_compact, tables["seed_compact_keys"], scorer=fuzz.ratio)

    best_idx = -1
    best_score = 0.0
    if m1 and m1[1] > best_score:
        best_score = float(m1[1])
        best_idx = tables["seed_key_to_row"][m1[2]]
    if m2 and m2[1] > best_score:
        best_score = float(m2[1])
        best_idx = tables["seed_key_to_row"][m2[2]]

    if best_idx >= 0:
        return tables["seed_rows"][best_idx], round(best_score, 2)
    return None, 0.0


def _best_catalog_match(q_norm: str, q_compact: str, tables: dict[str, Any]) -> tuple[dict[str, Any] | None, float]:
    if q_norm in tables["cat_exact_norm"]:
        return tables["cat_rows"][tables["cat_exact_norm"][q_norm]], 100.0
    if q_compact in tables["cat_exact_compact"]:
        return tables["cat_rows"][tables["cat_exact_compact"][q_compact]], 99.5

    if not tables["cat_norm_keys"]:
        return None, 0.0

    m1 = process.extractOne(q_norm, tables["cat_norm_keys"], scorer=fuzz.WRatio)
    m2 = process.extractOne(q_compact, tables["cat_compact_keys"], scorer=fuzz.ratio)

    best_idx = -1
    best_score = 0.0
    if m1 and m1[1] > best_score:
        best_score = float(m1[1])
        best_idx = int(m1[2])
    if m2 and m2[1] > best_score:
        best_score = float(m2[1])
        best_idx = int(m2[2])

    if best_idx >= 0:
        return tables["cat_rows"][best_idx], round(best_score, 2)
    return None, 0.0


def resolve_vn_drug(name: str) -> dict[str, Any]:
    """Chuẩn hóa tên thuốc Việt Nam (gõ sai/không dấu/viết tách) và bung đủ mọi hoạt chất."""
    tables = _load_lookup_tables()
    q_norm = normalize_vn_text(name)
    q_compact = q_norm.replace(" ", "")

    if not q_norm:
        return {
            "query": name,
            "matched_name": None,
            "source": None,
            "match_score": 0.0,
            "active_ingredients": [],
            "canonical_ingredients": [],
            "nhom_thuoc": "",
            "dang_bao_che": "",
            "ham_luong": "",
            "dong_goi": "",
            "is_herbal": False,
            "so_dang_ky": "",
        }

    seed_rec, seed_score = _best_seed_match(q_norm, q_compact, tables)
    if seed_rec is not None and seed_score >= 86.0:
        return {
            "query": name,
            "matched_name": seed_rec["ten_thuoc"],
            "source": seed_rec["source"],
            "match_score": seed_score,
            "active_ingredients": seed_rec["active_ingredients"],
            "canonical_ingredients": seed_rec["canonical_ingredients"],
            "nhom_thuoc": seed_rec["nhom_thuoc"],
            "dang_bao_che": seed_rec["dang_bao_che"],
            "ham_luong": seed_rec["ham_luong"],
            "dong_goi": seed_rec["dong_goi"],
            "is_herbal": seed_rec["is_herbal"],
            "so_dang_ky": seed_rec["so_dang_ky"],
        }

    cat_rec, cat_score = _best_catalog_match(q_norm, q_compact, tables)
    if seed_rec is not None and seed_score >= max(72.0, cat_score - 5.0):
        chosen_rec, chosen_score = seed_rec, seed_score
    elif cat_rec is not None and cat_score >= 65.0:
        chosen_rec, chosen_score = cat_rec, cat_score
    elif seed_rec is not None and seed_score >= 65.0:
        chosen_rec, chosen_score = seed_rec, seed_score
    else:
        return {
            "query": name,
            "matched_name": None,
            "source": None,
            "match_score": max(seed_score, cat_score),
            "active_ingredients": [],
            "canonical_ingredients": [],
            "nhom_thuoc": "",
            "dang_bao_che": "",
            "ham_luong": "",
            "dong_goi": "",
            "is_herbal": False,
            "so_dang_ky": "",
        }

    return {
        "query": name,
        "matched_name": chosen_rec["ten_thuoc"],
        "source": chosen_rec["source"],
        "match_score": chosen_score,
        "active_ingredients": chosen_rec["active_ingredients"],
        "canonical_ingredients": chosen_rec["canonical_ingredients"],
        "nhom_thuoc": chosen_rec["nhom_thuoc"],
        "dang_bao_che": chosen_rec["dang_bao_che"],
        "ham_luong": chosen_rec["ham_luong"],
        "dong_goi": chosen_rec["dong_goi"],
        "is_herbal": chosen_rec["is_herbal"],
        "so_dang_ky": chosen_rec["so_dang_ky"],
    }


def check_duplicate_ingredients(drug_list: list[str]) -> dict[str, Any]:
    """Phát hiện trùng hoạt chất ẩn giữa các thuốc (VD: Hapacol + Tiffy cùng chứa Paracetamol)."""
    resolved = [resolve_vn_drug(d) for d in drug_list]
    ing_sources: dict[str, list[str]] = {}

    for item in resolved:
        label = item["matched_name"] or item["query"]
        for ing in item["canonical_ingredients"]:
            ing_sources.setdefault(ing, []).append(label)

    duplicates: list[dict[str, Any]] = []
    for ing, drugs in ing_sources.items():
        if len(drugs) >= 2:
            base_warn = HIGH_RISK_OVERDOSE_WARNINGS.get(
                ing,
                f"Cảnh báo trùng hoạt chất {ing} giữa nhiều thuốc dùng đồng thời.",
            )
            duplicates.append({
                "ingredient": ing,
                "count": len(drugs),
                "drugs": drugs,
                "warning_vi": f"Phát hiện trùng hoạt chất ẩn '{ing}' trong {len(drugs)} thuốc ({', '.join(drugs)}). {base_warn}",
            })

    return {
        "input_drugs": drug_list,
        "resolved_drugs": resolved,
        "has_duplicate": len(duplicates) > 0,
        "duplicates": duplicates,
    }


def extract_drugs_from_query(text: str) -> dict[str, Any]:
    """Trích xuất tự động tên thuốc/biệt dược từ câu hỏi tiếng Việt qua kho 7.875 thuốc VN + seed OTC."""
    tables = _load_lookup_tables()
    phrase_index: dict[str, dict[str, Any]] = tables["phrase_index"]
    norm = normalize_vn_text(text)
    if not norm:
        return {"query": text, "extracted": [], "drug_names": [], "canonical_ingredients": []}

    tokens = norm.split()
    n_tok = len(tokens)
    used = [False] * n_tok
    hits: list[tuple[int, dict[str, Any]]] = []

    for window in range(4, 0, -1):
        for i in range(0, max(0, n_tok - window + 1)):
            if any(used[i : i + window]):
                continue
            cand = " ".join(tokens[i : i + window])
            if len(cand) < 4 or cand in GENERIC_VN_STOPWORDS:
                continue
            entry = phrase_index.get(cand)
            if entry is not None:
                for k in range(i, i + window):
                    used[k] = True
                hits.append((i, {
                    "span": cand,
                    "matched_name": entry["matched_name"],
                    "canonical_ingredients": entry["canonical_ingredients"],
                    "source": entry["source"],
                    "match_score": 100.0,
                }))

    seed_norm_keys: list[str] = tables["seed_norm_keys"]
    for i, tok in enumerate(tokens):
        if used[i] or len(tok) < 6 or tok in GENERIC_VN_STOPWORDS or tok.isdigit() or not tok.isalpha():
            continue
        m = process.extractOne(tok, seed_norm_keys, scorer=fuzz.ratio)
        if m and float(m[1]) >= 91.0:
            row_idx = tables["seed_key_to_row"][int(m[2])]
            rec = tables["seed_rows"][row_idx]
            if rec["canonical_ingredients"]:
                used[i] = True
                hits.append((i, {
                    "span": tok,
                    "matched_name": rec["ten_thuoc"],
                    "canonical_ingredients": rec["canonical_ingredients"],
                    "source": rec["source"],
                    "match_score": round(float(m[1]), 1),
                }))

    hits.sort(key=lambda item: item[0])
    extracted: list[dict[str, Any]] = []
    seen_names: set[str] = set()
    drug_names: list[str] = []
    canonical_ingredients: list[str] = []

    for _, item in hits:
        name = item["matched_name"]
        if name not in seen_names:
            seen_names.add(name)
            extracted.append(item)
            drug_names.append(name)
        for ing in item["canonical_ingredients"]:
            if ing not in canonical_ingredients:
                canonical_ingredients.append(ing)

    return {
        "query": text,
        "extracted": extracted,
        "drug_names": drug_names,
        "canonical_ingredients": canonical_ingredients,
    }


def _audit_single_csv(path: Path, label_col: str | None = None) -> dict[str, Any]:
    size_mb = round(path.stat().st_size / (1024 * 1024), 3)
    df = pd.read_csv(path, low_memory=False)
    total_cells = int(df.shape[0] * df.shape[1]) if df.shape[0] > 0 else 1
    missing_cells = int(df.isna().sum().sum())
    per_col_missing = {
        col: round(float(df[col].isna().mean() * 100), 3)
        for col in df.columns
        if df[col].isna().any()
    }
    info: dict[str, Any] = {
        "file": str(path.relative_to(BASE_DIR.parent)).replace("\\", "/"),
        "size_mb": size_mb,
        "rows": int(len(df)),
        "columns": int(len(df.columns)),
        "column_names": list(df.columns),
        "missing_rate_pct": round(missing_cells / total_cells * 100, 4),
        "columns_with_missing_pct": per_col_missing,
    }
    if label_col and label_col in df.columns:
        vc = df[label_col].value_counts(dropna=False)
        info["label_column"] = label_col
        info["label_distribution"] = {str(k): int(v) for k, v in vc.items()}
    return info


def run_tests_and_audit() -> dict[str, Any]:
    # 1. Kiểm thử 15 tên thuốc VN thực tế (gồm sai chính tả, tách chữ, không dấu, thuốc phối hợp, đông dược)
    test_cases = [
        ("decolgen forte", ["Paracetamol", "Phenylephrine", "Chlorpheniramine"]),
        ("hapa col 500", ["Paracetamol"]),
        ("hoat huyet duong nao", ["Ginkgo biloba"]),
        ("panadol extra", ["Paracetamol", "Caffeine"]),
        ("tiffy", ["Paracetamol", "Chlorpheniramine", "Phenylephrine"]),
        ("alaxan", ["Paracetamol", "Ibuprofen"]),
        ("augmentin 1g", ["Amoxicillin", "Clavulanic acid"]),
        ("klamentin 625", ["Amoxicillin", "Clavulanic acid"]),
        ("gaviscon", ["Sodium alginate", "Sodium bicarbonate", "Calcium carbonate"]),
        ("phosphalugel", ["Aluminum phosphate"]),
        ("berberin", ["Berberine"]),
        ("boganic", ["Artichoke extract"]),
        ("bao thanh", ["Glycyrrhiza"]),
        ("glucophage 500", ["Metformin"]),
        ("aspirin 81mg", ["Aspirin"]),
    ]

    drug_test_results: list[dict[str, Any]] = []
    passed_15 = 0
    for query, expected_subset in test_cases:
        res = resolve_vn_drug(query)
        found = set(res["canonical_ingredients"])
        ok = res["matched_name"] is not None and all(e in found for e in expected_subset)
        if ok:
            passed_15 += 1
        drug_test_results.append({
            "query": query,
            "matched_name": res["matched_name"],
            "source": res["source"],
            "match_score": res["match_score"],
            "canonical_ingredients": res["canonical_ingredients"],
            "expected_required": expected_subset,
            "passed": ok,
        })

    # 2. Kiểm thử phát hiện trùng hoạt chất ẩn trên 4 kịch bản thực tế
    dup_scenarios = [
        (["hapa col 500", "tiffy", "decolgen forte"], "Paracetamol"),
        (["panadol extra", "alaxan"], "Paracetamol"),
        (["augmentin 1g", "klamentin 625"], "Amoxicillin"),
        (["hoat huyet duong nao", "Tanakan 40mg"], "Ginkgo biloba"),
    ]
    dup_test_results: list[dict[str, Any]] = []
    passed_dup = 0
    for drugs, expected_ing in dup_scenarios:
        chk = check_duplicate_ingredients(drugs)
        dup_ings = {d["ingredient"] for d in chk["duplicates"]}
        ok = chk["has_duplicate"] and expected_ing in dup_ings
        if ok:
            passed_dup += 1
        dup_test_results.append({
            "drugs": drugs,
            "expected_duplicate_ingredient": expected_ing,
            "detected_duplicates": chk["duplicates"],
            "passed": ok,
        })

    # 3. Kiểm toán toàn bộ 6 dataset CSV + thư mục ddinter/ + metadata nguồn
    meta_data: dict[str, Any] = {}
    for meta_file in ("vn_drugs_meta.json", "ddinter_meta.json", "vn_herbal_ddi_meta.json", "adherence_meta.json"):
        p = REPORTS_DIR / meta_file
        if p.exists():
            meta_data[meta_file.replace(".json", "")] = json.loads(p.read_text(encoding="utf-8"))

    ddinter_raw_files = sorted((DATASETS_DIR / "ddinter").glob("*.csv"))
    ddinter_raw_mb = round(sum(f.stat().st_size for f in ddinter_raw_files) / (1024 * 1024), 3)

    datasets_audit = {
        "vn_drugs_catalog": _audit_single_csv(DATASETS_DIR / "vn_drugs_catalog.csv", label_col="nhom_thuoc"),
        "vn_otc_herbal_seed": _audit_single_csv(DATASETS_DIR / "vn_otc_herbal_seed.csv", label_col="nhom_thuoc"),
        "ddi_clean": _audit_single_csv(DATASETS_DIR / "ddi_clean.csv", label_col="level"),
        "vn_herbal_ddi": _audit_single_csv(DATASETS_DIR / "vn_herbal_ddi.csv", label_col="level"),
        "adherence_real": _audit_single_csv(DATASETS_DIR / "adherence_real.csv", label_col="non_adherent_risk"),
        "longitudinal_90d": _audit_single_csv(DATASETS_DIR / "longitudinal_90d.csv", label_col="adherence_status"),
        "ddinter_raw_folder": {
            "files_count": len(ddinter_raw_files),
            "files": [f.name for f in ddinter_raw_files],
            "total_size_mb": ddinter_raw_mb,
        },
    }

    # Ghi nhận thêm phân bố nhãn nhị phân missed ở longitudinal_90d và readmitted_30d ở adherence_real
    df_long = pd.read_csv(DATASETS_DIR / "longitudinal_90d.csv", usecols=["time_slot", "is_weekend", "prev_dose_missed", "uses_herbal_tpcn", "missed"])
    datasets_audit["longitudinal_90d"]["missed_binary_distribution"] = {
        str(k): int(v) for k, v in df_long["missed"].value_counts().items()
    }
    datasets_audit["longitudinal_90d"]["behavioral_verification"] = {
        "miss_rate_by_time_slot": df_long.groupby("time_slot")["missed"].mean().round(4).to_dict(),
        "miss_rate_weekday_vs_weekend": {
            "weekday": round(float(df_long[df_long["is_weekend"] == 0]["missed"].mean()), 4),
            "weekend": round(float(df_long[df_long["is_weekend"] == 1]["missed"].mean()), 4),
        },
        "miss_rate_prev_taken_vs_prev_missed": {
            "prev_taken": round(float(df_long[df_long["prev_dose_missed"] == 0]["missed"].mean()), 4),
            "prev_missed": round(float(df_long[df_long["prev_dose_missed"] == 1]["missed"].mean()), 4),
        },
        "miss_rate_no_herbal_vs_uses_herbal": {
            "no_herbal": round(float(df_long[df_long["uses_herbal_tpcn"] == 0]["missed"].mean()), 4),
            "uses_herbal": round(float(df_long[df_long["uses_herbal_tpcn"] == 1]["missed"].mean()), 4),
        },
    }

    audit_report = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "datasets": datasets_audit,
        "source_metadata": meta_data,
        "normalizer_verification": {
            "vn_drug_15_tests_passed": f"{passed_15}/{len(test_cases)}",
            "vn_drug_15_details": drug_test_results,
            "duplicate_ingredient_4_tests_passed": f"{passed_dup}/{len(dup_scenarios)}",
            "duplicate_ingredient_details": dup_test_results,
        },
    }

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    AUDIT_PATH.write_text(json.dumps(audit_report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n=== KẾT QUẢ KIỂM THỬ CHUẨN HÓA THUỐC VN: {passed_15}/{len(test_cases)} PASS ===")
    for r in drug_test_results:
        status = "PASS" if r["passed"] else "FAIL"
        print(f"  [{status}] '{r['query']}' -> '{r['matched_name']}' ({r['match_score']}%, {r['source']}) => {r['canonical_ingredients']}")

    print(f"\n=== KẾT QUẢ PHÁT HIỆN TRÙNG HOẠT CHẤT ẨN: {passed_dup}/{len(dup_scenarios)} PASS ===")
    for d in dup_test_results:
        status = "PASS" if d["passed"] else "FAIL"
        print(f"  [{status}] {d['drugs']} -> phát hiện {[x['ingredient'] for x in d['detected_duplicates']]}")

    print(f"\nĐã xuất báo cáo kiểm toán toàn diện: {AUDIT_PATH}")
    assert passed_15 == len(test_cases), f"Có ca kiểm thử thuốc VN chưa đạt ({passed_15}/{len(test_cases)})!"
    assert passed_dup == len(dup_scenarios), f"Có ca kiểm thử trùng hoạt chất chưa đạt ({passed_dup}/{len(dup_scenarios)})!"
    return audit_report


if __name__ == "__main__":
    run_tests_and_audit()
