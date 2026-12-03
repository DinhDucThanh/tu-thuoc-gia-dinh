"""Tải dữ liệu lâm sàng thật (UCI Diabetes 130-US Hospitals) và sinh chuỗi thời gian 90 ngày tại Việt Nam."""

from __future__ import annotations

import io
import json
import time
import urllib3
import zipfile
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import requests

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

BASE_DIR = Path(__file__).resolve().parent.parent
DATASETS_DIR = BASE_DIR / "datasets"
REPORTS_DIR = BASE_DIR / "reports"

UCI_URL = "https://archive.ics.uci.edu/static/public/296/diabetes+130-us+hospitals+for+years+1999-2008.zip"
ADHERENCE_REAL_PATH = DATASETS_DIR / "adherence_real.csv"
LONGITUDINAL_PATH = DATASETS_DIR / "longitudinal_90d.csv"
META_PATH = REPORTS_DIR / "adherence_meta.json"

DIABETES_MED_COLS = [
    "metformin", "repaglinide", "nateglinide", "chlorpropamide", "glimepiride",
    "acetohexamide", "glipizide", "glyburide", "tolbutamide", "pioglitazone",
    "rosiglitazone", "acarbose", "miglitol", "troglitazone", "tolazamide",
    "examide", "citoglipton", "insulin", "glyburide-metformin",
    "glipizide-metformin", "glimepiride-pioglitazone",
    "metformin-rosiglitazone", "metformin-pioglitazone",
]

AGE_MIDPOINT_MAP = {
    "[0-10)": 5, "[10-20)": 15, "[20-30)": 25, "[30-40)": 35, "[40-50)": 45,
    "[50-60)": 55, "[60-70)": 65, "[70-80)": 75, "[80-90)": 85, "[90-100)": 95,
}
A1C_MAP = {"None": 0, "Norm": 1, ">7": 2, ">8": 3}
GLU_MAP = {"None": 0, "Norm": 1, ">200": 2, ">300": 3}


def fetch_and_clean_uci_adherence() -> tuple[pd.DataFrame, dict[str, Any]]:
    """Tải và trích xuất đặc trưng tuân thủ từ UCI Diabetes 130-US Hospitals."""
    print(f"1) Đang tải dataset lâm sàng thật từ UCI: {UCI_URL}")
    raw_bytes: bytes | None = None
    last_err: Exception | None = None
    for attempt in range(4):
        try:
            resp = requests.get(
                UCI_URL,
                headers={"User-Agent": "Mozilla/5.0 TuThuocGiaDinh-AI/1.0"},
                timeout=(20, 120),
                verify=False,
            )
            resp.raise_for_status()
            raw_bytes = resp.content
            break
        except Exception as exc:
            last_err = exc
            wait_s = 2 ** attempt
            print(f"   [UCI retry {attempt + 1}/4] {exc} (đợi {wait_s}s)")
            time.sleep(wait_s)

    if raw_bytes is None:
        raise RuntimeError(f"Không thể tải UCI Diabetes dataset: {last_err}")

    with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
        csv_name = next(n for n in zf.namelist() if n.endswith("diabetic_data.csv"))
        with zf.open(csv_name) as f:
            # Dùng keep_default_na=False để giữ nguyên chuỗi 'None' trong cột A1Cresult và max_glu_serum
            df_raw = pd.read_csv(f, dtype=str, keep_default_na=False)

    raw_rows = len(df_raw)
    print(f"   -> Số dòng thô trong diabetic_data.csv: {raw_rows:,}")

    # Thay '?' bằng NaN và ép kiểu các cột số
    df = df_raw.replace("?", np.nan)
    num_cols = [
        "encounter_id", "patient_nbr", "discharge_disposition_id",
        "time_in_hospital", "num_lab_procedures", "num_procedures",
        "num_medications", "number_outpatient", "number_emergency",
        "number_inpatient", "number_diagnoses",
    ]
    for col in num_cols:
        df[col] = pd.to_numeric(df[col], errors="coerce")

    # Loại bệnh nhân tử vong hoặc chuyển chăm sóc giảm nhẹ (11, 13, 14, 19, 20, 21)
    df = df[~df["discharge_disposition_id"].isin([11, 13, 14, 19, 20, 21])].copy()
    df = df[df["gender"].isin(["Male", "Female"])].copy()

    # Giữ lần nhập viện đầu tiên của mỗi bệnh nhân để tránh rò rỉ dữ liệu
    df = df.sort_values("encounter_id").drop_duplicates(subset=["patient_nbr"], keep="first").reset_index(drop=True)

    # Trích xuất đặc trưng tuân thủ & gánh nặng điều trị
    med_matrix = df[DIABETES_MED_COLS]
    num_active_diabetes_meds = (med_matrix != "No").sum(axis=1).astype(int)
    num_med_dose_changes = med_matrix.isin(["Up", "Down"]).sum(axis=1).astype(int)

    age_midpoint = df["age"].map(AGE_MIDPOINT_MAP).fillna(60).astype(int)
    prior_visits_total = (
        df["number_outpatient"].fillna(0)
        + df["number_emergency"].fillna(0)
        + df["number_inpatient"].fillna(0)
    ).astype(int)

    out = pd.DataFrame({
        "patient_nbr": df["patient_nbr"].astype(np.int64),
        "encounter_id": df["encounter_id"].astype(np.int64),
        "age_bracket": df["age"],
        "age_midpoint": age_midpoint,
        "is_elderly": (age_midpoint >= 65).astype(int),
        "gender": df["gender"],
        "time_in_hospital": df["time_in_hospital"].astype(int),
        "num_lab_procedures": df["num_lab_procedures"].astype(int),
        "num_procedures": df["num_procedures"].astype(int),
        "num_medications": df["num_medications"].astype(int),
        "is_polypharmacy": (df["num_medications"] >= 10).astype(int),
        "number_outpatient": df["number_outpatient"].astype(int),
        "number_emergency": df["number_emergency"].astype(int),
        "number_inpatient": df["number_inpatient"].astype(int),
        "prior_visits_total": prior_visits_total,
        "number_diagnoses": df["number_diagnoses"].astype(int),
        "num_active_diabetes_meds": num_active_diabetes_meds,
        "num_med_dose_changes": num_med_dose_changes,
        "med_changed": (df["change"] == "Ch").astype(int),
        "on_diabetes_med": (df["diabetesMed"] == "Yes").astype(int),
        "on_insulin": (df["insulin"] != "No").astype(int),
        "a1c_result_code": df["A1Cresult"].map(A1C_MAP).fillna(0).astype(int),
        "max_glu_serum_code": df["max_glu_serum"].map(GLU_MAP).fillna(0).astype(int),
        "readmitted_raw": df["readmitted"],
        "readmitted_30d": (df["readmitted"] == "<30").astype(int),
        "non_adherent_risk": (df["readmitted"] != "NO").astype(int),
    })

    out.to_csv(ADHERENCE_REAL_PATH, index=False, encoding="utf-8")
    meta = {
        "source_name": "UCI Machine Learning Repository - Diabetes 130-US Hospitals (1999-2008)",
        "source_url": UCI_URL,
        "raw_encounters": int(raw_rows),
        "clean_unique_patients": int(len(out)),
        "non_adherent_risk_distribution": out["non_adherent_risk"].value_counts().to_dict(),
        "readmitted_30d_distribution": out["readmitted_30d"].value_counts().to_dict(),
        "readmitted_raw_distribution": out["readmitted_raw"].value_counts().to_dict(),
        "elderly_pct": round(float(out["is_elderly"].mean() * 100), 2),
        "polypharmacy_pct": round(float(out["is_polypharmacy"].mean() * 100), 2),
    }
    print(f"   -> Đã lưu {ADHERENCE_REAL_PATH} ({len(out):,} bệnh nhân duy nhất)")
    return out, meta


def generate_vn_longitudinal_90d() -> tuple[pd.DataFrame, dict[str, Any]]:
    """Sinh bộ dữ liệu chuỗi thời gian 2.000 bệnh nhân x 90 ngày (360.000 bản ghi cữ uống tại VN)."""
    print("2) Đang sinh dữ liệu chuỗi thời gian 90 ngày (2.000 bệnh nhân x 90 ngày)...")
    rng = np.random.default_rng(42)

    n_patients = 2000
    n_days = 90
    start_date = date(2026, 1, 5)  # Thứ Hai

    # Phân bổ số cữ uống/ngày sao cho tổng đúng 2.000 * 90 * 2 = 360.000 bản ghi:
    # 400 x 1 cữ (morning) + 720 x 2 cữ (morning, evening) + 480 x 2 cữ (morning, noon) + 400 x 3 cữ (morning, noon, evening)
    regimen_specs = (
        [("morning",)] * 400
        + [("morning", "evening")] * 720
        + [("morning", "noon")] * 480
        + [("morning", "noon", "evening")] * 400
    )
    rng.shuffle(regimen_specs)

    # 4 nhóm hành vi tiềm ẩn (không ghi cột ground-truth vào CSV để K-Means tự phát hiện)
    archetypes = rng.choice(
        ["Consistent", "Midday_Weekend_Forgetter", "Polypharmacy_Herbal_Risk", "High_Risk_Erratic"],
        size=n_patients,
        p=[0.32, 0.28, 0.22, 0.18],
    )

    conditions = rng.choice(
        ["Tăng huyết áp", "Đái tháo đường type 2", "Rối loạn lipid máu", "Bệnh dạ dày trào ngược", "Đau khớp mạn tính"],
        size=n_patients,
        p=[0.34, 0.26, 0.16, 0.14, 0.10],
    )

    base_intercept = np.empty(n_patients, dtype=float)
    ages = np.empty(n_patients, dtype=int)
    num_daily_meds = np.empty(n_patients, dtype=int)
    uses_herbal_tpcn = np.empty(n_patients, dtype=int)
    has_caregiver_reminder = np.empty(n_patients, dtype=int)
    noon_sens = np.ones(n_patients, dtype=float)
    weekend_sens = np.ones(n_patients, dtype=float)

    for i, arch in enumerate(archetypes):
        if arch == "Consistent":
            base_intercept[i] = rng.normal(-3.35, 0.25)
            ages[i] = int(rng.integers(32, 74))
            num_daily_meds[i] = int(rng.integers(1, 4))
            uses_herbal_tpcn[i] = int(rng.random() < 0.25)
            has_caregiver_reminder[i] = int(rng.random() < 0.72)
            noon_sens[i] = 0.7
            weekend_sens[i] = 0.6
        elif arch == "Midday_Weekend_Forgetter":
            base_intercept[i] = rng.normal(-2.25, 0.25)
            ages[i] = int(rng.integers(28, 62))
            num_daily_meds[i] = int(rng.integers(2, 5))
            uses_herbal_tpcn[i] = int(rng.random() < 0.35)
            has_caregiver_reminder[i] = int(rng.random() < 0.45)
            noon_sens[i] = 1.45
            weekend_sens[i] = 1.50
        elif arch == "Polypharmacy_Herbal_Risk":
            base_intercept[i] = rng.normal(-1.75, 0.28)
            ages[i] = int(rng.integers(60, 86))
            num_daily_meds[i] = int(rng.integers(4, 9))
            uses_herbal_tpcn[i] = int(rng.random() < 0.78)
            has_caregiver_reminder[i] = int(rng.random() < 0.38)
            noon_sens[i] = 1.15
            weekend_sens[i] = 1.10
        else:  # High_Risk_Erratic
            base_intercept[i] = rng.normal(-1.05, 0.30)
            ages[i] = int(rng.integers(35, 82))
            num_daily_meds[i] = int(rng.integers(3, 8))
            uses_herbal_tpcn[i] = int(rng.random() < 0.50)
            has_caregiver_reminder[i] = int(rng.random() < 0.18)
            noon_sens[i] = 1.25
            weekend_sens[i] = 1.25

    is_elderly = (ages >= 65).astype(int)
    patient_ids = np.array([f"BN_{i + 1:04d}" for i in range(n_patients)])

    # Khởi tạo mảng trạng thái nhân quả theo từng bệnh nhân
    prev_missed = np.zeros(n_patients, dtype=int)
    streak = np.zeros(n_patients, dtype=int)
    # Lưu tổng missed và tổng scheduled theo từng ngày (n_patients, n_days) để tính rolling 7d/14d chuẩn xác
    daily_missed = np.zeros((n_patients, n_days), dtype=np.int16)
    daily_sched = np.zeros((n_patients, n_days), dtype=np.int16)
    today_missed = np.zeros(n_patients, dtype=np.int16)
    today_sched = np.zeros(n_patients, dtype=np.int16)

    slot_masks = {
        slot: np.array([slot in spec for spec in regimen_specs], dtype=bool)
        for slot in ("morning", "noon", "evening")
    }

    chunks: list[pd.DataFrame] = []
    dates_list = [start_date + timedelta(days=d) for d in range(n_days)]

    for d in range(n_days):
        cur_date = dates_list[d]
        dow = cur_date.weekday()  # 0=Mon .. 6=Sun
        is_wknd = 1 if dow >= 5 else 0
        date_str = cur_date.isoformat()

        today_missed.fill(0)
        today_sched.fill(0)

        # Tổng hợp cửa sổ quá khứ trước ngày hôm nay
        s7 = max(0, d - 7)
        s14 = max(0, d - 14)
        hist_m7 = daily_missed[:, s7:d].sum(axis=1) if d > 0 else np.zeros(n_patients)
        hist_n7 = daily_sched[:, s7:d].sum(axis=1) if d > 0 else np.zeros(n_patients)
        hist_m14 = daily_missed[:, s14:d].sum(axis=1) if d > 0 else np.zeros(n_patients)
        hist_n14 = daily_sched[:, s14:d].sum(axis=1) if d > 0 else np.zeros(n_patients)

        for slot in ("morning", "noon", "evening"):
            mask = slot_masks[slot]
            idx = np.flatnonzero(mask)
            if len(idx) == 0:
                continue

            # Rolling miss rate tính hoàn toàn từ các cữ trước cữ hiện tại
            num7 = hist_m7[idx] + today_missed[idx]
            den7 = hist_n7[idx] + today_sched[idx]
            roll7 = np.where(den7 > 0, num7 / np.maximum(den7, 1), 0.0)

            num14 = hist_m14[idx] + today_missed[idx]
            den14 = hist_n14[idx] + today_sched[idx]
            roll14 = np.where(den14 > 0, num14 / np.maximum(den14, 1), 0.0)

            slot_effect = 0.0
            if slot == "noon":
                slot_effect = 0.68 * noon_sens[idx]
            elif slot == "evening":
                slot_effect = 0.24

            wknd_effect = (0.48 * weekend_sens[idx]) if is_wknd else 0.0

            logit = (
                base_intercept[idx]
                + slot_effect
                + wknd_effect
                + 0.32 * uses_herbal_tpcn[idx]
                - 0.58 * has_caregiver_reminder[idx]
                + 0.08 * (num_daily_meds[idx] - 3)
                + 0.18 * is_elderly[idx]
                + 0.22 * (d / n_days)
                + 0.88 * prev_missed[idx]
                + 0.32 * np.minimum(streak[idx], 5)
            )
            prob_miss = 1.0 / (1.0 + np.exp(-np.clip(logit, -8.0, 5.0)))
            missed_now = (rng.random(len(idx)) < prob_miss).astype(int)

            # Trạng thái uống trễ cho những cữ không bỏ liều
            prob_delay = np.clip(0.10 + 0.14 * prob_miss + (0.06 if slot == "noon" else 0.0), 0.05, 0.45)
            delayed_now = (missed_now == 0) & (rng.random(len(idx)) < prob_delay)
            status = np.where(missed_now == 1, "missed", np.where(delayed_now, "delayed", "on_time"))

            chunks.append(pd.DataFrame({
                "patient_id": patient_ids[idx],
                "day_idx": np.full(len(idx), d + 1, dtype=np.int16),
                "date": np.full(len(idx), date_str),
                "day_of_week": np.full(len(idx), dow, dtype=np.int8),
                "is_weekend": np.full(len(idx), is_wknd, dtype=np.int8),
                "time_slot": np.full(len(idx), slot),
                "age": ages[idx],
                "is_elderly": is_elderly[idx],
                "num_daily_meds": num_daily_meds[idx],
                "uses_herbal_tpcn": uses_herbal_tpcn[idx],
                "has_caregiver_reminder": has_caregiver_reminder[idx],
                "chronic_condition": conditions[idx],
                "prev_dose_missed": prev_missed[idx].copy(),
                "consecutive_missed_streak": streak[idx].copy(),
                "rolling_miss_rate_7d": np.round(roll7, 4),
                "rolling_miss_rate_14d": np.round(roll14, 4),
                "adherence_status": status,
                "missed": missed_now,
            }))

            # Cập nhật lịch sử nhân quả sau khi cữ xảy ra
            prev_missed[idx] = missed_now
            streak[idx] = np.where(missed_now == 1, streak[idx] + 1, 0)
            today_missed[idx] += missed_now
            today_sched[idx] += 1

        daily_missed[:, d] = today_missed
        daily_sched[:, d] = today_sched

    df_long = pd.concat(chunks, ignore_index=True)
    df_long = df_long.sort_values(["patient_id", "day_idx"]).reset_index(drop=True)
    df_long.to_csv(LONGITUDINAL_PATH, index=False, encoding="utf-8")

    slot_rates = df_long.groupby("time_slot")["missed"].mean().round(4).to_dict()
    wknd_rates = df_long.groupby("is_weekend")["missed"].mean().round(4).to_dict()
    herbal_rates = df_long.groupby("uses_herbal_tpcn")["missed"].mean().round(4).to_dict()
    cascade_rates = df_long.groupby("prev_dose_missed")["missed"].mean().round(4).to_dict()

    meta = {
        "total_records": int(len(df_long)),
        "unique_patients": int(df_long["patient_id"].nunique()),
        "days_per_patient": n_days,
        "overall_miss_rate": round(float(df_long["missed"].mean()), 4),
        "status_distribution": df_long["adherence_status"].value_counts().to_dict(),
        "miss_rate_by_time_slot": slot_rates,
        "miss_rate_by_weekend": {"weekday": wknd_rates.get(0, 0), "weekend": wknd_rates.get(1, 0)},
        "miss_rate_by_herbal_use": {"no_herbal": herbal_rates.get(0, 0), "uses_herbal": herbal_rates.get(1, 0)},
        "miss_rate_cascade_prev_missed": {"prev_taken": cascade_rates.get(0, 0), "prev_missed": cascade_rates.get(1, 0)},
        "latent_archetype_distribution": pd.Series(archetypes).value_counts().to_dict(),
    }
    print(f"   -> Đã lưu {LONGITUDINAL_PATH} ({len(df_long):,} bản ghi)")
    print(f"   -> Tỷ lệ quên theo buổi: {slot_rates} | Cuối tuần: {meta['miss_rate_by_weekend']} | Quên dây chuyền: {meta['miss_rate_cascade_prev_missed']}")
    return df_long, meta


def main() -> None:
    DATASETS_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    _, real_meta = fetch_and_clean_uci_adherence()
    _, long_meta = generate_vn_longitudinal_90d()

    full_meta = {
        "adherence_real": real_meta,
        "longitudinal_90d": long_meta,
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
    }
    META_PATH.write_text(json.dumps(full_meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Đã ghi báo cáo metadata: {META_PATH}")


if __name__ == "__main__":
    main()
