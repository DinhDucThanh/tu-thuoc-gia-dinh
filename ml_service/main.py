"""FastAPI Inference Server cho tầng Machine Learning (Tủ Thuốc Gia Đình V3)."""

from __future__ import annotations

import json
import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

APP_DIR = Path(__file__).resolve().parent
SCRIPTS_DIR = APP_DIR / "scripts"
DATASETS_DIR = APP_DIR / "datasets"
MODELS_DIR = APP_DIR / "models"
CHARTS_DIR = APP_DIR / "charts"

if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from drug_normalizer import check_duplicate_ingredients, extract_drugs_from_query, resolve_vn_drug  # noqa: E402
from local_rag_ocr import (  # noqa: E402
    EMBED_MODEL_NAME,
    embed_texts,
    scan_medicine_image_bytes,
    search_local_hybrid_rag,
)
from ml_utils import SymmetricDDIFeaturizer, canonicalize_ddi_drug  # noqa: E402

SEVERITY_VI_MAP = {
    "None": "Không",
    "Minor": "Nhẹ",
    "Moderate": "Trung bình",
    "Major": "Nghiêm trọng",
}
SEVERITY_ORDER = {"Không": 0, "Nhẹ": 1, "Trung bình": 2, "Nghiêm trọng": 3}

STATE: dict[str, Any] = {}


def _default_ddi_explanation(ing_a: str, ing_b: str, level: str) -> tuple[str, str]:
    if level == "Major":
        return (
            f"Cặp hoạt chất {ing_a} và {ing_b} có tương tác mức độ Nghiêm trọng trong dữ liệu tương tác thuốc lâm sàng, có thể làm tăng mạnh độc tính hoặc mất tác dụng điều trị.",
            "Không tự ý dùng đồng thời; cần liên hệ bác sĩ hoặc dược sĩ để đổi thuốc thay thế an toàn.",
        )
    if level == "Moderate":
        return (
            f"Cặp hoạt chất {ing_a} và {ing_b} có tương tác mức độ Trung bình (có thể ảnh hưởng hấp thu, chuyển hóa qua gan hoặc cộng hưởng tác dụng phụ).",
            "Thận trọng khi phối hợp, cân nhắc uống cách giờ và theo dõi triệu chứng bất thường.",
        )
    return (
        f"Cặp hoạt chất {ing_a} và {ing_b} có tương tác mức độ Nhẹ, ít gây biến cố nghiêm trọng ở liều điều trị chuẩn.",
        "Có thể dùng theo đúng liều chỉ định, theo dõi thêm nếu sử dụng kéo dài.",
    )


def _load_resources() -> None:
    STATE.clear()
    STATE["adherence"] = joblib.load(MODELS_DIR / "adherence_model.joblib")
    STATE["missed_dose"] = joblib.load(MODELS_DIR / "missed_dose_model.joblib")
    STATE["behavior_cluster"] = joblib.load(MODELS_DIR / "behavior_cluster.joblib")
    STATE["ddi"] = joblib.load(MODELS_DIR / "ddi_model.joblib")

    metrics_path = MODELS_DIR / "metrics_summary.json"
    STATE["metrics"] = json.loads(metrics_path.read_text(encoding="utf-8")) if metrics_path.exists() else {}

    # Làm nóng bộ chuẩn hóa thuốc VN
    resolve_vn_drug("Paracetamol")

    # Dựng bảng tra cứu DDI O(1) từ DDInter + Dược liệu VN
    ddi_lookup: dict[tuple[str, str], dict[str, str]] = {}
    known_drugs: set[str] = set()

    df_ddi = pd.read_csv(DATASETS_DIR / "ddi_clean.csv", dtype=str, keep_default_na=False)
    for da_raw, db_raw, lvl in zip(df_ddi["drug_a"], df_ddi["drug_b"], df_ddi["level"]):
        da = canonicalize_ddi_drug(da_raw)
        db = canonicalize_ddi_drug(db_raw)
        al, bl = da.lower(), db.lower()
        known_drugs.add(al)
        known_drugs.add(bl)
        key = (al, bl) if al <= bl else (bl, al)
        mech, rec = _default_ddi_explanation(da, db, lvl)
        ddi_lookup[key] = {
            "level": lvl,
            "source": "DDInter",
            "mechanism_vi": mech,
            "recommendation_vi": rec,
        }

    df_herb = pd.read_csv(DATASETS_DIR / "vn_herbal_ddi.csv", dtype=str, keep_default_na=False)
    for row in df_herb.itertuples(index=False):
        da = canonicalize_ddi_drug(row.drug_a)
        db = canonicalize_ddi_drug(row.drug_b)
        al, bl = da.lower(), db.lower()
        known_drugs.add(al)
        known_drugs.add(bl)
        key = (al, bl) if al <= bl else (bl, al)
        ddi_lookup[key] = {
            "level": row.level,
            "source": f"Dược liệu VN ({row.evidence_source})",
            "mechanism_vi": row.mechanism_vi,
            "recommendation_vi": row.recommendation_vi,
        }

    STATE["ddi_lookup"] = ddi_lookup
    STATE["known_ddi_drugs"] = known_drugs


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _load_resources()
    yield
    STATE.clear()


app = FastAPI(
    title="Tủ Thuốc Gia Đình — AI/ML Service",
    description="API dự đoán tuân thủ, nguy cơ quên liều, phân cụm hành vi và cảnh báo tương tác thuốc DDI.",
    version="3.0.0",
    lifespan=lifespan,
)

_default_origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
_extra_origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(_default_origins + _extra_origins)),
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class NormalizeDrugRequest(BaseModel):
    drug_name: str | None = None
    drugs: list[str] | None = None


class ExtractDrugsRequest(BaseModel):
    query: str


class AdherenceRequest(BaseModel):
    member_name: str = "Thành viên gia đình"
    age_midpoint: float | None = Field(default=None, alias="age")
    age_exact: float | None = Field(default=None, alias="age_midpoint")
    gender: str = "Female"
    time_in_hospital: float | None = None
    num_lab_procedures: float | None = None
    num_procedures: float | None = None
    num_medications: float | None = Field(default=None, alias="medications_count")
    num_medications_exact: float | None = Field(default=None, alias="num_medications")
    number_outpatient: float | None = None
    number_emergency: float | None = None
    number_inpatient: float | None = None
    prior_visits_total: float | None = None
    number_diagnoses: float | None = Field(default=None, alias="chronic_conditions_count")
    number_diagnoses_exact: float | None = Field(default=None, alias="number_diagnoses")
    num_active_diabetes_meds: float | None = None
    num_med_dose_changes: float | None = None
    med_changed: int | None = None
    on_diabetes_med: int | None = None
    on_insulin: int | None = None
    a1c_result_code: int | None = None
    max_glu_serum_code: int | None = None

    model_config = {"populate_by_name": True}


class NextDoseRequest(BaseModel):
    member_name: str = "Thành viên gia đình"
    time_slot: str = "evening"
    time_label: str | None = None
    is_weekend: int = 0
    day_of_week: int = 2
    age: int = 55
    num_daily_meds: int = 3
    doses_per_day: int = 2
    uses_herbal_tpcn: int = 0
    has_caregiver_reminder: int = 0
    chronic_condition: str = "Tăng huyết áp"
    prev_dose_missed: int = 0
    consecutive_missed_streak: int = 0
    rolling_miss_rate_3d: float = 0.1
    rolling_miss_rate_7d: float = 0.1
    rolling_miss_rate_14d: float = 0.1


class ClusterBehaviorRequest(BaseModel):
    member_name: str = "Thành viên gia đình"
    adherence_rate_30d: float = 0.85
    on_time_rate_30d: float | None = None
    delayed_rate_30d: float = 0.10
    morning_miss_rate: float = 0.08
    noon_miss_rate: float | None = None
    noon_excess_miss: float | None = None
    evening_miss_rate: float = 0.15
    weekday_miss_rate: float | None = None
    weekend_miss_rate: float = 0.22
    weekend_excess_miss: float | None = None
    max_missed_streak_30d: float = 1.0
    cascade_miss_rate: float = 0.20


class PredictDdiRequest(BaseModel):
    drugs: list[str]
    member_name: str | None = None


def _resolve_and_canonicalize(name: str) -> dict[str, Any]:
    res = resolve_vn_drug(name)
    raw_ings = res["canonical_ingredients"]
    if not raw_ings:
        fallback_ing = canonicalize_ddi_drug(name)
        raw_ings = [fallback_ing] if fallback_ing else []
    ddi_ings = list(dict.fromkeys(canonicalize_ddi_drug(x) for x in raw_ings if x))
    return {**res, "ddi_ingredients": ddi_ings}


@app.get("/health")
def health_check() -> dict[str, Any]:
    return {
        "status": "ok",
        "models_loaded": [k for k in ("adherence", "missed_dose", "behavior_cluster", "ddi") if k in STATE],
        "ddi_lookup_pairs": len(STATE.get("ddi_lookup", {})),
    }


@app.get("/api/ml/metrics")
def get_ml_metrics() -> dict[str, Any]:
    if not STATE.get("metrics"):
        raise HTTPException(status_code=404, detail="Chưa tìm thấy metrics_summary.json")
    return STATE["metrics"]


@app.post("/api/ml/normalize-drug")
def normalize_drug(req: NormalizeDrugRequest) -> dict[str, Any]:
    names = list(req.drugs or [])
    if req.drug_name:
        names.insert(0, req.drug_name)
    if not names:
        raise HTTPException(status_code=422, detail="Vui lòng cung cấp drug_name hoặc danh sách drugs.")

    resolved = [_resolve_and_canonicalize(n) for n in names]
    dup_res = check_duplicate_ingredients(names) if len(names) >= 2 else {"has_duplicate": False, "duplicates": []}

    top_factors = [
        f"Đã đối chiếu {len(resolved)} tên thuốc qua danh mục Cục QLD & seed tủ thuốc VN.",
        f"Tổng hoạt chất chuẩn hóa trích xuất được: {sum(len(r['ddi_ingredients']) for r in resolved)} hoạt chất.",
        (
            f"Cảnh báo phát hiện {len(dup_res['duplicates'])} hoạt chất trùng lặp ẩn."
            if dup_res["has_duplicate"]
            else "Không phát hiện trùng lặp hoạt chất giữa các thuốc đầu vào."
        ),
    ]
    return {
        "resolved": resolved,
        "has_duplicate": dup_res["has_duplicate"],
        "duplicates": dup_res["duplicates"],
        "top_factors_vi": top_factors[:3],
    }


@app.post("/api/ml/extract-drugs")
def extract_drugs(req: ExtractDrugsRequest) -> dict[str, Any]:
    if not req.query.strip():
        return {"query": req.query, "extracted": [], "drug_names": [], "canonical_ingredients": []}
    return extract_drugs_from_query(req.query)


@app.post("/api/ml/predict-adherence")
def predict_adherence(req: AdherenceRequest) -> dict[str, Any]:
    art = STATE["adherence"]
    medians = art["feature_medians"]
    feature_names = art["feature_names"]

    age_val = req.age_exact if req.age_exact is not None else (req.age_midpoint if req.age_midpoint is not None else medians["age_midpoint"])
    num_meds = req.num_medications_exact if req.num_medications_exact is not None else (
        req.num_medications if req.num_medications is not None else medians["num_medications"]
    )
    num_diag = req.number_diagnoses_exact if req.number_diagnoses_exact is not None else (
        req.number_diagnoses if req.number_diagnoses is not None else medians["number_diagnoses"]
    )
    n_out = req.number_outpatient if req.number_outpatient is not None else 0.0
    n_emg = req.number_emergency if req.number_emergency is not None else 0.0
    n_inp = req.number_inpatient if req.number_inpatient is not None else 0.0
    prior_total = req.prior_visits_total if req.prior_visits_total is not None else (n_out + n_emg + n_inp)

    vals: dict[str, float] = {
        "age_midpoint": float(age_val),
        "is_elderly": float(1 if age_val >= 65 else 0),
        "gender_male": float(1 if req.gender.strip().lower() in ("male", "nam", "m") else 0),
        "time_in_hospital": float(req.time_in_hospital if req.time_in_hospital is not None else medians["time_in_hospital"]),
        "num_lab_procedures": float(req.num_lab_procedures if req.num_lab_procedures is not None else medians["num_lab_procedures"]),
        "num_procedures": float(req.num_procedures if req.num_procedures is not None else medians["num_procedures"]),
        "num_medications": float(num_meds),
        "is_polypharmacy": float(1 if num_meds >= 10 else 0),
        "number_outpatient": float(n_out),
        "number_emergency": float(n_emg),
        "number_inpatient": float(n_inp),
        "prior_visits_total": float(prior_total),
        "number_diagnoses": float(max(num_diag, 1)),
        "num_active_diabetes_meds": float(req.num_active_diabetes_meds if req.num_active_diabetes_meds is not None else medians["num_active_diabetes_meds"]),
        "num_med_dose_changes": float(req.num_med_dose_changes if req.num_med_dose_changes is not None else medians["num_med_dose_changes"]),
        "med_changed": float(req.med_changed if req.med_changed is not None else medians["med_changed"]),
        "on_diabetes_med": float(req.on_diabetes_med if req.on_diabetes_med is not None else medians["on_diabetes_med"]),
        "on_insulin": float(req.on_insulin if req.on_insulin is not None else medians["on_insulin"]),
        "a1c_result_code": float(req.a1c_result_code if req.a1c_result_code is not None else medians["a1c_result_code"]),
        "max_glu_serum_code": float(req.max_glu_serum_code if req.max_glu_serum_code is not None else medians["max_glu_serum_code"]),
        "meds_per_diagnosis": float(num_meds / max(num_diag, 1.0)),
        "acute_visit_ratio": float((n_emg + n_inp) / (prior_total + 1.0)),
    }

    X_row = pd.DataFrame([[vals[c] for c in feature_names]], columns=feature_names, dtype=np.float32)
    prob = float(art["model"].predict_proba(X_row)[0, 1])
    risk_pct = round(prob * 100.0, 1)
    risk_level = "Cao" if prob >= 0.55 else ("Trung bình" if prob >= 0.35 else "Thấp")

    # Sinh Top 3 yếu tố ảnh hưởng cá nhân hóa dựa trên tầm quan trọng mô hình
    factors: list[str] = []
    if prior_total > 0 or n_inp > 0 or n_emg > 0:
        factors.append(f"Tiền sử có {int(prior_total)} lượt khám/nhập viện gần đây (nội trú: {int(n_inp)}, cấp cứu: {int(n_emg)}).")
    if num_meds >= 5:
        factors.append(f"Gánh nặng dùng thuốc cao ({int(num_meds)} loại thuốc), dễ gây nhầm lẫn liều.")
    if age_val >= 65:
        factors.append(f"Người cao tuổi ({int(age_val)} tuổi), cần theo dõi sát lịch uống thuốc.")
    if vals["med_changed"] > 0 or vals["num_med_dose_changes"] > 0:
        factors.append("Phác đồ vừa có điều chỉnh liều hoặc đổi thuốc trong thời gian gần đây.")

    for imp in art["feature_importances"]:
        if len(factors) >= 3:
            break
        col = imp["feature"]
        factors.append(f"{imp['label_vi']}: giá trị hiện tại = {vals[col]:.2g} (trọng số {imp['importance']*100:.1f}%).")

    return {
        "member_name": req.member_name,
        "non_adherent_risk_percent": risk_pct,
        "predicted_non_adherent": prob >= art["threshold"],
        "risk_level_vi": risk_level,
        "model_used": art["model_name"],
        "top_factors_vi": factors[:3],
    }


def _parse_time_slot(slot_raw: str, time_label: str | None) -> str:
    s = (slot_raw or "").strip().lower()
    if s in ("morning", "sang", "sáng"):
        return "morning"
    if s in ("noon", "trua", "trưa"):
        return "noon"
    if s in ("evening", "toi", "tối", "night"):
        return "evening"
    probe = time_label or s
    if ":" in probe:
        try:
            hour = int(probe.split(":")[0])
            if hour < 11:
                return "morning"
            if hour < 16:
                return "noon"
            return "evening"
        except ValueError:
            pass
    return "evening"


@app.post("/api/ml/predict-next-dose")
def predict_next_dose(req: NextDoseRequest) -> dict[str, Any]:
    art = STATE["missed_dose"]
    feature_names = art["feature_names"]
    cond_map = art["condition_map"]

    slot = _parse_time_slot(req.time_slot, req.time_label)
    doses_day = max(1, min(3, int(req.doses_per_day)))
    meds_in_slot = float(np.ceil(req.num_daily_meds / doses_day))

    vals: dict[str, float] = {
        "prev_dose_missed": float(req.prev_dose_missed),
        "consecutive_missed_streak": float(req.consecutive_missed_streak),
        "streak_capped": float(min(req.consecutive_missed_streak, 5)),
        "rolling_miss_rate_3d": float(req.rolling_miss_rate_3d),
        "rolling_miss_rate_7d": float(req.rolling_miss_rate_7d),
        "rolling_miss_rate_14d": float(req.rolling_miss_rate_14d),
        "slot_morning": 1.0 if slot == "morning" else 0.0,
        "slot_noon": 1.0 if slot == "noon" else 0.0,
        "slot_evening": 1.0 if slot == "evening" else 0.0,
        "day_of_week": float(req.day_of_week),
        "is_weekend": float(req.is_weekend),
        "noon_x_weekend": 1.0 if (slot == "noon" and req.is_weekend == 1) else 0.0,
        "num_daily_meds": float(req.num_daily_meds),
        "doses_per_day": float(doses_day),
        "meds_in_slot": meds_in_slot,
        "uses_herbal_tpcn": float(req.uses_herbal_tpcn),
        "has_caregiver_reminder": float(req.has_caregiver_reminder),
        "age": float(req.age),
        "is_elderly": 1.0 if req.age >= 65 else 0.0,
    }
    for cond_vi, col in cond_map.items():
        vals[col] = 1.0 if cond_vi.lower() in req.chronic_condition.lower() else 0.0

    X_arr = np.array([[vals.get(c, 0.0) for c in feature_names]], dtype=np.float32)
    prob = float(art["model"].predict_proba(X_arr)[0, 1])
    risk_pct = round(prob * 100.0, 1)
    risk_level = "Cao" if prob >= 0.45 else ("Trung bình" if prob >= 0.22 else "Thấp")

    slot_vi = {"morning": "buổi sáng", "noon": "buổi trưa", "evening": "buổi tối"}[slot]
    factors: list[str] = []
    if req.prev_dose_missed == 1 or req.consecutive_missed_streak > 0:
        factors.append(f"Hiệu ứng quên dây chuyền: cữ liền trước bị bỏ lỡ (chuỗi quên = {req.consecutive_missed_streak}).")
    if req.rolling_miss_rate_7d >= 0.20:
        factors.append(f"Tỷ lệ quên 7 ngày gần nhất đang ở mức {req.rolling_miss_rate_7d * 100:.0f}% (3 ngày: {req.rolling_miss_rate_3d * 100:.0f}%).")
    else:
        factors.append(f"Lịch sử 7 ngày gần đây tương đối ổn định (tỷ lệ quên {req.rolling_miss_rate_7d * 100:.0f}%).")
    if slot in ("noon", "evening") or req.is_weekend == 1:
        wk_txt = "vào dịp cuối tuần" if req.is_weekend == 1 else "trong ngày thường"
        factors.append(f"Khung giờ {slot_vi} {wk_txt} với {int(meds_in_slot)} thuốc uống cùng cữ.")
    if req.uses_herbal_tpcn == 1:
        factors.append("Đang dùng kèm đông y/TPCN làm tăng nhẹ nguy cơ bỏ cữ thuốc tây.")
    if req.has_caregiver_reminder == 1:
        factors.append("Có người thân/ứng dụng nhắc uống thuốc giúp giảm đáng kể xác suất quên cữ.")
    elif len(factors) < 3:
        factors.append("Chưa có người thân hoặc chuông nhắc tự động cho cữ thuốc này.")

    reminder = (
        f"Nguy cơ quên cữ {slot_vi} của {req.member_name} là {risk_pct}% ({risk_level}). "
        + ("Nên đặt báo thức trước 15 phút và nhờ người thân nhắc." if prob >= 0.30 else "Duy trì thói quen uống đúng giờ như hiện tại.")
    )

    return {
        "member_name": req.member_name,
        "time_slot": slot,
        "missed_risk_percent": risk_pct,
        "risk_level_vi": risk_level,
        "plain_reminder_vi": reminder,
        "model_used": f"{art['model_name']} (Isotonic Calibrated)",
        "top_factors_vi": factors[:3],
    }


@app.post("/api/ml/cluster-behavior")
def cluster_behavior(req: ClusterBehaviorRequest) -> dict[str, Any]:
    art = STATE["behavior_cluster"]
    feature_names = art["feature_names"]

    on_time = req.on_time_rate_30d if req.on_time_rate_30d is not None else max(0.0, req.adherence_rate_30d - req.delayed_rate_30d)
    noon_excess = (
        req.noon_excess_miss
        if req.noon_excess_miss is not None
        else (max(0.0, req.noon_miss_rate - req.morning_miss_rate) if req.noon_miss_rate is not None else 0.0)
    )
    wk_excess = (
        req.weekend_excess_miss
        if req.weekend_excess_miss is not None
        else (max(0.0, req.weekend_miss_rate - req.weekday_miss_rate) if req.weekday_miss_rate is not None else max(0.0, req.weekend_miss_rate - (1.0 - req.adherence_rate_30d)))
    )

    vals = {
        "adherence_rate_30d": float(req.adherence_rate_30d),
        "on_time_rate_30d": float(on_time),
        "delayed_rate_30d": float(req.delayed_rate_30d),
        "morning_miss_rate": float(req.morning_miss_rate),
        "noon_excess_miss": float(noon_excess),
        "evening_miss_rate": float(req.evening_miss_rate),
        "weekend_miss_rate": float(req.weekend_miss_rate),
        "weekend_excess_miss": float(wk_excess),
        "max_missed_streak_30d": float(req.max_missed_streak_30d),
        "cascade_miss_rate": float(req.cascade_miss_rate),
    }
    X_arr = np.array([[vals[c] for c in feature_names]], dtype=np.float64)
    X_scaled = art["scaler"].transform(X_arr)
    cid = int(art["kmeans"].predict(X_scaled)[0])
    pca_coords = [round(float(v), 4) for v in art["pca"].transform(X_scaled)[0]]
    info = art["cluster_info"][cid]

    top_factors = [
        f"Tỷ lệ tuân thủ 30 ngày đạt {req.adherence_rate_30d * 100:.1f}% (uống đúng giờ {on_time * 100:.1f}%).",
        f"Mức độ quên cuối tuần {req.weekend_miss_rate * 100:.1f}% và mức tăng quên buổi trưa {noon_excess * 100:.1f}%.",
        f"Chuỗi bỏ liều liên tiếp tối đa {int(req.max_missed_streak_30d)} cữ (quên dây chuyền {req.cascade_miss_rate * 100:.1f}%).",
    ]

    return {
        "member_name": req.member_name,
        "cluster_id": cid,
        "cluster_code": info["code"],
        "cluster_label_vi": info["label_vi"],
        "summary_vi": info["summary_vi"],
        "adherence_rate_pct": round(req.adherence_rate_30d * 100.0, 1),
        "pca_coords": pca_coords,
        "top_factors_vi": top_factors,
    }


@app.post("/api/ml/predict-ddi")
def predict_ddi(req: PredictDdiRequest) -> dict[str, Any]:
    if not req.drugs or len(req.drugs) < 2:
        raise HTTPException(status_code=422, detail="Cần ít nhất 2 tên thuốc để kiểm tra trùng hoạt chất và tương tác DDI.")

    ddi_art = STATE["ddi"]
    featurizer: SymmetricDDIFeaturizer = ddi_art["featurizer"]
    ddi_model = ddi_art["model"]
    id_to_label = ddi_art["id_to_label"]
    ddi_lookup: dict[tuple[str, str], dict[str, str]] = STATE["ddi_lookup"]
    known_drugs: set[str] = STATE["known_ddi_drugs"]

    resolved = [_resolve_and_canonicalize(d) for d in req.drugs]

    # Bước 1: Kiểm tra trùng hoạt chất ẩn giữa các thuốc khác nhau
    ing_sources: dict[str, list[str]] = {}
    for item in resolved:
        disp = item["matched_name"] or item["query"]
        for ing in item["ddi_ingredients"]:
            ing_sources.setdefault(ing, []).append(disp)

    duplicate_alerts: list[dict[str, Any]] = []
    for ing, src_drugs in ing_sources.items():
        if len(src_drugs) >= 2:
            extra = (
                "Nguy cơ quá liều Paracetamol (> 4g/ngày) gây tổn thương gan cấp!"
                if ing == "Paracetamol"
                else f"Dùng đồng thời nhiều thuốc cùng chứa {ing} dễ gây quá liều tích lũy."
            )
            duplicate_alerts.append({
                "ingredient": ing,
                "count": len(src_drugs),
                "drugs": src_drugs,
                "warning_vi": f"Cảnh báo trùng hoạt chất ẩn '{ing}' trong {', '.join(src_drugs)}. {extra}",
            })

    # Bước 2: Quét chéo toàn bộ cặp hoạt chất N x M giữa các thuốc i < j
    pair_candidates: list[tuple[str, str, str, str]] = []
    seen_ing_pairs: set[tuple[str, str]] = set()
    for i in range(len(resolved)):
        for j in range(i + 1, len(resolved)):
            drug_i = resolved[i]["matched_name"] or resolved[i]["query"]
            drug_j = resolved[j]["matched_name"] or resolved[j]["query"]
            for ing_a in resolved[i]["ddi_ingredients"]:
                for ing_b in resolved[j]["ddi_ingredients"]:
                    al, bl = ing_a.lower(), ing_b.lower()
                    if al == bl:
                        continue
                    k = (al, bl) if al <= bl else (bl, al)
                    if k in seen_ing_pairs:
                        continue
                    seen_ing_pairs.add(k)
                    pair_candidates.append((drug_i, drug_j, ing_a, ing_b))

    ddi_alerts: list[dict[str, Any]] = []
    pair_evaluations: list[dict[str, Any]] = []

    if pair_candidates:
        X_pairs = featurizer.transform_pairs([(p[2], p[3]) for p in pair_candidates])
        probs = ddi_model.predict_proba(X_pairs)
        major_threshold = float(ddi_art.get("major_threshold", 0.5))

        for idx, (drug_i, drug_j, ing_a, ing_b) in enumerate(pair_candidates):
            al, bl = ing_a.lower(), ing_b.lower()
            key = (al, bl) if al <= bl else (bl, al)
            prob_vec = probs[idx]
            ml_pred_id = 3 if float(prob_vec[3]) >= major_threshold else int(np.argmax(prob_vec[:3]))
            ml_level = id_to_label[ml_pred_id]
            ml_conf = round(float(prob_vec[ml_pred_id]) * 100.0, 1)

            lookup_hit = ddi_lookup.get(key)
            if lookup_hit is not None:
                final_level = lookup_hit["level"]
                source = lookup_hit["source"]
                mech_vi = lookup_hit["mechanism_vi"]
                rec_vi = lookup_hit["recommendation_vi"]
                conf_pct = max(ml_conf, 95.0)
            elif al in known_drugs and bl in known_drugs:
                # Đã nằm trong danh mục kiểm chứng DDInter/VN nhưng không có tương tác ghi nhận
                final_level = "None"
                source = "DDInter Verified Safe"
                mech_vi = f"Chưa ghi nhận tương tác bất lợi đáng kể giữa {ing_a} và {ing_b}."
                rec_vi = "Có thể sử dụng theo đúng liều và thời điểm bác sĩ/dược sĩ hướng dẫn."
                conf_pct = round(max(float(prob_vec[0]) * 100.0, 85.0), 1)
            else:
                is_major_hit = ml_level == "Major" and float(prob_vec[3]) >= major_threshold
                is_other_hit = ml_level != "None" and float(prob_vec[ml_pred_id]) >= 0.55
                final_level = ml_level if (is_major_hit or is_other_hit) else "None"
                source = f"ML #4 ({ddi_art['model_name']})"
                mech_vi, rec_vi = _default_ddi_explanation(ing_a, ing_b, final_level) if final_level != "None" else (
                    f"Hệ thống sàng lọc ghi nhận {ing_a} và {ing_b} ít có nguy cơ tương tác.",
                    "Theo dõi thêm nếu mới bắt đầu phối hợp.",
                )
                conf_pct = ml_conf

            severity_vi = SEVERITY_VI_MAP[final_level]
            eval_item = {
                "drug_a": drug_i,
                "drug_b": drug_j,
                "ingredient_a": ing_a,
                "ingredient_b": ing_b,
                "level": final_level,
                "severity_vi": severity_vi,
                "confidence_percent": conf_pct,
                "ml_predicted_level": ml_level,
                "ml_confidence_percent": ml_conf,
                "source": source,
                "mechanism_vi": mech_vi,
                "recommendation_vi": rec_vi,
            }
            pair_evaluations.append(eval_item)
            if final_level != "None":
                ddi_alerts.append(eval_item)

    ddi_alerts.sort(key=lambda x: SEVERITY_ORDER.get(x["severity_vi"], 0), reverse=True)
    highest_vi = "Không"
    if ddi_alerts:
        highest_vi = ddi_alerts[0]["severity_vi"]

    if duplicate_alerts or highest_vi == "Nghiêm trọng":
        overall_vi = "CẢNH BÁO ĐỎ: Phát hiện trùng hoạt chất quá liều hoặc tương tác nghiêm trọng; không tự ý uống chung!"
    elif highest_vi == "Trung bình":
        overall_vi = "CẢNH BÁO THẬN TRỌNG: Có tương tác mức Trung bình, cần uống cách giờ hoặc hỏi ý kiến dược sĩ."
    elif highest_vi == "Nhẹ":
        overall_vi = "LƯU Ý NHẸ: Có tương tác mức độ nhẹ, theo dõi khi sử dụng kéo dài."
    else:
        overall_vi = "AN TOÀN: Không phát hiện trùng hoạt chất hay tương tác thuốc đáng lo ngại giữa các thuốc đã kiểm tra."

    top_factors: list[str] = [
        f"Đã chuẩn hóa {len(resolved)} thuốc VN sang {sum(len(r['ddi_ingredients']) for r in resolved)} hoạt chất gốc và quét {len(pair_candidates)} cặp chéo.",
    ]
    if duplicate_alerts:
        top_factors.append(duplicate_alerts[0]["warning_vi"])
    if ddi_alerts:
        a0 = ddi_alerts[0]
        top_factors.append(f"Tương tác cao nhất [{a0['severity_vi']}]: {a0['ingredient_a']} + {a0['ingredient_b']} — {a0['mechanism_vi']}")
    if len(top_factors) < 3:
        if not duplicate_alerts:
            top_factors.append("Không có hiện tượng trùng hoạt chất ẩn giữa các thuốc trong đơn/tủ thuốc.")
        if not ddi_alerts and len(top_factors) < 3:
            top_factors.append("Tất cả cặp hoạt chất đều ở mức an toàn (Không tương tác) theo dữ liệu tương tác thuốc & dược liệu VN.")

    return {
        "member_name": req.member_name,
        "resolved_drugs": resolved,
        "has_duplicate": len(duplicate_alerts) > 0,
        "duplicate_alerts": duplicate_alerts,
        "ddi_alerts_count": len(ddi_alerts),
        "ddi_alerts": ddi_alerts,
        "pair_evaluations": pair_evaluations,
        "highest_severity_vi": highest_vi,
        "overall_safety_vi": overall_vi,
        "top_factors_vi": top_factors[:3],
    }


class EmbedRequest(BaseModel):
    texts: list[str]
    is_query: bool = False


class LocalRagSearchRequest(BaseModel):
    query: str
    top_k: int = 5
    mode: str = "hybrid"
    rrf_k: int = 60


@app.post("/api/rag/embed")
def rag_embed(req: EmbedRequest) -> dict[str, Any]:
    if not req.texts:
        raise HTTPException(status_code=422, detail="Danh sách texts không được rỗng.")
    vectors = embed_texts(req.texts, is_query=req.is_query)
    return {
        "model": EMBED_MODEL_NAME,
        "dimensions": len(vectors[0]) if vectors else 768,
        "embeddings": vectors,
    }


@app.post("/api/rag/search-local")
def rag_search_local(req: LocalRagSearchRequest) -> dict[str, Any]:
    if not req.query.strip():
        raise HTTPException(status_code=422, detail="Truy vấn tìm kiếm không được rỗng.")
    hits = search_local_hybrid_rag(
        query=req.query,
        top_k=max(1, min(20, req.top_k)),
        mode=req.mode,
        rrf_k=req.rrf_k,
    )
    return {
        "query": req.query,
        "mode": req.mode,
        "embedding_model": EMBED_MODEL_NAME,
        "results": hits,
    }


@app.post("/api/ml/scan-medicine")
async def scan_medicine(file: UploadFile = File(...)) -> dict[str, Any]:
    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(status_code=422, detail="Tệp ảnh tải lên đang rỗng.")
    if len(image_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Ảnh vượt quá giới hạn 10 MB.")
    try:
        return scan_medicine_image_bytes(image_bytes)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Không thể đọc ảnh thuốc: {exc}") from exc


@app.get("/api/ml/charts/{chart_name}")
def get_chart_image(chart_name: str):
    if not chart_name.endswith(".png") or "/" in chart_name or "\\" in chart_name or ".." in chart_name:
        raise HTTPException(status_code=400, detail="Tên biểu đồ không hợp lệ.")
    chart_path = CHARTS_DIR / chart_name
    if not chart_path.exists():
        raise HTTPException(status_code=404, detail="Không tìm thấy biểu đồ.")
    return FileResponse(chart_path, media_type="image/png")
