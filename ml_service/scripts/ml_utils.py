"""Tiện ích dùng chung cho huấn luyện 4 mô hình ML và suy luận trên FastAPI Server."""

from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer

BASE_DIR = Path(__file__).resolve().parent.parent
DATASETS_DIR = BASE_DIR / "datasets"
DDINTER_DIR = DATASETS_DIR / "ddinter"
MODELS_DIR = BASE_DIR / "models"
CHARTS_DIR = BASE_DIR / "charts"
REPORTS_DIR = BASE_DIR / "reports"
METRICS_SUMMARY_PATH = MODELS_DIR / "metrics_summary.json"

ATC_CODES = ["A", "B", "D", "H", "L", "P", "R", "V"]

CLINICAL_PALETTE = {
    "forest": "#1B4332",
    "sage": "#2D6A4F",
    "mint": "#52B788",
    "terracotta": "#C85A32",
    "amber": "#D97706",
    "slate": "#457B9D",
    "ink": "#14281D",
    "muted": "#425449",
    "paper": "#FBF9F5",
    "border": "#E3DDD2",
}

DDI_CANONICAL_MAP: dict[str, str] = {
    "acetaminophen": "Paracetamol",
    "paracetamol": "Paracetamol",
    "acetylsalicylic acid": "Aspirin",
    "acetyl salicylic acid": "Aspirin",
    "acid acetylsalicylic": "Aspirin",
    "aspirin": "Aspirin",
    "insulin human": "Insulin",
    "human insulin": "Insulin",
    "clavulanate": "Clavulanic acid",
    "clavulanic acid": "Clavulanic acid",
    "berberin": "Berberine",
    "berberine": "Berberine",
}

PHARMA_GROUPS: list[tuple[str, tuple[str, ...]]] = [
    ("anticoag_antiplatelet", (
        "warfarin", "acenocoumarol", "rivaroxaban", "apixaban", "dabigatran",
        "edoxaban", "heparin", "enoxaparin", "clopidogrel", "ticagrelor",
        "prasugrel", "aspirin", "dipyridamole", "cilostazol",
    )),
    ("nsaid_analgesic", (
        "ibuprofen", "diclofenac", "naproxen", "meloxicam", "piroxicam",
        "celecoxib", "etoricoxib", "indomethacin", "ketorolac", "ketoprofen",
        "paracetamol", "tramadol", "codeine", "morphine", "fentanyl",
    )),
    ("acei_arb", (
        "pril", "sartan", "perindopril", "enalapril", "captopril", "lisinopril",
        "ramipril", "losartan", "valsartan", "telmisartan", "irbesartan", "candesartan",
    )),
    ("ccb", (
        "dipine", "amlodipine", "nifedipine", "felodipine", "nicardipine",
        "verapamil", "diltiazem",
    )),
    ("beta_blocker", (
        "olol", "bisoprolol", "metoprolol", "atenolol", "propranolol",
        "carvedilol", "nebivolol",
    )),
    ("diuretic", (
        "furosemide", "torsemide", "bumetanide", "hydrochlorothiazide",
        "indapamide", "spironolactone", "chlorthalidone", "thiazide",
    )),
    ("statin_lipid", (
        "statin", "atorvastatin", "rosuvastatin", "simvastatin", "pravastatin",
        "fluvastatin", "pitavastatin", "fenofibrate", "gemfibrozil", "ezetimibe",
    )),
    ("antidiabetic", (
        "metformin", "gliptin", "gliflozin", "gliclazide", "glimepiride",
        "glipizide", "glyburide", "pioglitazone", "insulin", "glutide", "acarbose",
    )),
    ("ppi_gi", (
        "prazole", "omeprazole", "esomeprazole", "pantoprazole", "lansoprazole",
        "rabeprazole", "famotidine", "ranitidine", "cimetidine", "aluminum",
        "alginate", "almagate", "diosmectite", "domperidone", "loperamide", "sucralfate",
    )),
    ("antibiotic_antifungal", (
        "cillin", "mycin", "floxacin", "cef", "ceph", "azole", "cycline",
        "clavulanic", "penem", "trimethoprim", "sulfamethoxazole", "metronidazole",
        "fluconazole", "itraconazole", "ketoconazole", "voriconazole", "rifampin",
    )),
    ("corticoid_immuno", (
        "prednis", "methasone", "cortisone", "triamcinolone", "budesonide",
        "thyroxine", "levothyroxine", "cyclosporine", "tacrolimus", "methotrexate",
    )),
    ("herbal_supplement", (
        "ginkgo", "berberine", "curcumin", "ginseng", "glycyrrhiza", "artichoke",
        "green tea", "garlic", "ginger", "salvia", "angelica", "silymarin",
        "omega-3", "andrographis", "cordyceps", "ganoderma", "glucosamine",
        "polyscias", "st. john", "scutellaria", "extract",
    )),
]


def setup_plot_style() -> None:
    """Thiết lập style Matplotlib hỗ trợ tiếng Việt sắc nét cho báo cáo 300 DPI."""
    plt.rcParams.update({
        "font.family": "sans-serif",
        "font.sans-serif": ["Segoe UI", "Arial", "DejaVu Sans"],
        "axes.unicode_minus": False,
        "figure.facecolor": "#FFFFFF",
        "axes.facecolor": "#FBF9F5",
        "axes.edgecolor": "#D5CFC4",
        "axes.labelcolor": "#14281D",
        "text.color": "#14281D",
        "xtick.color": "#425449",
        "ytick.color": "#425449",
        "grid.color": "#E6E1D8",
        "grid.linestyle": "--",
        "grid.linewidth": 0.7,
        "axes.titlesize": 12,
        "axes.titleweight": "bold",
        "axes.labelsize": 10.5,
        "legend.frameon": True,
        "legend.facecolor": "#FFFFFF",
        "legend.edgecolor": "#E3DDD2",
    })


def canonicalize_ddi_drug(name: str) -> str:
    """Chuẩn hóa đồng nghĩa tên hoạt chất giữa DDInter, dược liệu VN và tủ thuốc VN."""
    s = re.sub(r"\s+", " ", str(name or "")).strip()
    if not s:
        return ""
    low = s.lower()
    if low in DDI_CANONICAL_MAP:
        return DDI_CANONICAL_MAP[low]
    if s.islower():
        return s[0].upper() + s[1:]
    return s


def load_drug_atc_map() -> dict[str, list[str]]:
    """Trích bản đồ mã ATC nội tại của từng hoạt chất từ các file DDInter gốc (không dùng nhãn cặp)."""
    atc_sets: dict[str, set[str]] = {}
    for code in ATC_CODES:
        fpath = DDINTER_DIR / f"ddinter_downloads_code_{code}.csv"
        if not fpath.exists():
            continue
        df = pd.read_csv(fpath, usecols=["Drug_A", "Drug_B"], dtype=str, keep_default_na=False)
        for col in ("Drug_A", "Drug_B"):
            for raw_name in df[col].unique():
                canon = canonicalize_ddi_drug(raw_name).lower()
                if canon:
                    atc_sets.setdefault(canon, set()).add(code)
    return {k: sorted(v) for k, v in atc_sets.items()}


def extract_drug_pharma_vector(drug_name: str, drug_atc_map: dict[str, list[str]] | None = None) -> np.ndarray:
    """Trích vector 20 chiều (8 mã ATC + 12 nhóm dược lý) cho một hoạt chất đơn lẻ."""
    canon = canonicalize_ddi_drug(drug_name).lower()
    vec = np.zeros(len(ATC_CODES) + len(PHARMA_GROUPS), dtype=np.float32)

    if drug_atc_map and canon in drug_atc_map:
        codes = set(drug_atc_map[canon])
        for i, c in enumerate(ATC_CODES):
            if c in codes:
                vec[i] = 1.0

    offset = len(ATC_CODES)
    for j, (_, keywords) in enumerate(PHARMA_GROUPS):
        if any(kw in canon for kw in keywords):
            vec[offset + j] = 1.0
    return vec


def update_metrics_summary(
    section_key: str,
    section_data: dict[str, Any],
    benchmark_card: dict[str, Any],
) -> dict[str, Any]:
    """Cập nhật an toàn báo cáo chuẩn models/metrics_summary.json sau mỗi script huấn luyện."""
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    if METRICS_SUMMARY_PATH.exists():
        try:
            summary = json.loads(METRICS_SUMMARY_PATH.read_text(encoding="utf-8"))
        except Exception:
            summary = {}
    else:
        summary = {}

    models_dict = summary.get("models", {})
    models_dict[section_key] = section_data
    summary["models"] = models_dict

    cards: list[dict[str, Any]] = [c for c in summary.get("benchmarks", []) if c.get("id") != benchmark_card.get("id")]
    cards.append(benchmark_card)
    order = {"ml-1": 1, "ml-2": 2, "ml-3": 3, "ml-4": 4}
    cards.sort(key=lambda c: order.get(str(c.get("id")), 99))
    summary["benchmarks"] = cards
    summary["updated_at_utc"] = datetime.now(timezone.utc).isoformat()

    METRICS_SUMMARY_PATH.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    return summary


class SymmetricDDIFeaturizer:
    """Bộ trích xuất đặc trưng cặp hoạt chất bảo toàn tính đối xứng f(A, B) == f(B, A)."""

    def __init__(self, drug_atc_map: dict[str, list[str]]):
        self.drug_atc_map = drug_atc_map
        self.char_tfidf = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), max_features=2500, sublinear_tf=True)
        self.char_svd = TruncatedSVD(n_components=80, random_state=42)
        self.word_tfidf = TfidfVectorizer(analyzer="word", ngram_range=(1, 2), max_features=600)
        self.word_svd = TruncatedSVD(n_components=24, random_state=42)
        self._single_cache: dict[str, tuple[np.ndarray, np.ndarray, np.ndarray]] = {}

    def fit(self, unique_train_drugs: list[str]) -> "SymmetricDDIFeaturizer":
        cleaned = sorted({canonicalize_ddi_drug(d).lower() for d in unique_train_drugs if str(d).strip()})
        c_mat = self.char_tfidf.fit_transform(cleaned)
        self.char_svd.fit(c_mat)
        w_mat = self.word_tfidf.fit_transform(cleaned)
        self.word_svd.fit(w_mat)
        self._single_cache.clear()
        return self

    def encode_single(self, drug_name: str) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        canon_low = canonicalize_ddi_drug(drug_name).lower()
        cached = self._single_cache.get(canon_low)
        if cached is not None:
            return cached
        c_vec = self.char_svd.transform(self.char_tfidf.transform([canon_low]))[0].astype(np.float32)
        w_vec = self.word_svd.transform(self.word_tfidf.transform([canon_low]))[0].astype(np.float32)
        u_vec = np.concatenate([c_vec, w_vec]).astype(np.float32)
        g_vec = extract_drug_pharma_vector(canon_low, self.drug_atc_map).astype(np.float32)
        res = (u_vec, c_vec[:32], g_vec)
        self._single_cache[canon_low] = res
        return res

    def transform_pairs(self, pairs: list[tuple[str, str]]) -> np.ndarray:
        unique_names = sorted({canonicalize_ddi_drug(x).lower() for a, b in pairs for x in (a, b)})
        missing = [n for n in unique_names if n not in self._single_cache]
        if missing:
            c_batch = self.char_svd.transform(self.char_tfidf.transform(missing)).astype(np.float32)
            w_batch = self.word_svd.transform(self.word_tfidf.transform(missing)).astype(np.float32)
            for idx, name in enumerate(missing):
                u_vec = np.concatenate([c_batch[idx], w_batch[idx]]).astype(np.float32)
                g_vec = extract_drug_pharma_vector(name, self.drug_atc_map).astype(np.float32)
                self._single_cache[name] = (u_vec, c_batch[idx, :32], g_vec)

        n_pairs = len(pairs)
        out = np.empty((n_pairs, 104 + 104 + 32 + 20 + 20), dtype=np.float32)
        for i, (da, db) in enumerate(pairs):
            ua, ca32, ga = self._single_cache[canonicalize_ddi_drug(da).lower()]
            ub, cb32, gb = self._single_cache[canonicalize_ddi_drug(db).lower()]
            out[i, 0:104] = ua + ub
            out[i, 104:208] = np.abs(ua - ub)
            out[i, 208:240] = ca32 * cb32
            out[i, 240:260] = ga + gb
            out[i, 260:280] = ga * gb
        return out
