"""Kiểm thử thực tế FastAPI Server trên 3 kịch bản đặc thù Việt Nam và toàn bộ endpoint."""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import requests

BASE_URL = "http://127.0.0.1:8000"
REPORT_PATH = Path(__file__).resolve().parent.parent / "reports" / "api_test_report.json"


def _post(path: str, payload: dict[str, Any]) -> dict[str, Any]:
    resp = requests.post(f"{BASE_URL}{path}", json=payload, timeout=15)
    resp.raise_for_status()
    return resp.json()


def _get(path: str) -> dict[str, Any]:
    resp = requests.get(f"{BASE_URL}{path}", timeout=15)
    resp.raise_for_status()
    return resp.json()


def main() -> None:
    report: dict[str, Any] = {
        "tested_at_utc": datetime.now(timezone.utc).isoformat(),
        "base_url": BASE_URL,
        "cases": {},
    }

    # 0. Kiểm tra Health & Metrics
    health = _get("/health")
    assert health["status"] == "ok"
    assert set(health["models_loaded"]) == {"adherence", "missed_dose", "behavior_cluster", "ddi"}
    metrics = _get("/api/ml/metrics")
    assert set(["ml1_adherence", "ml2_missed_dose", "ml3_clustering", "ml4_ddi"]).issubset(metrics["models"].keys())
    report["cases"]["health_and_metrics"] = {"health": health, "benchmarks_count": len(metrics.get("benchmarks", []))}
    print(f"[PASS] /health & /api/ml/metrics -> Đã nạp 4/4 mô hình, {health['ddi_lookup_pairs']:,} cặp DDI trong bảng tra cứu.")

    # Kịch bản (a): ["Hapacol 500", "Tiffy Dey"] -> trùng Paracetamol
    case_a = _post("/api/ml/predict-ddi", {"drugs": ["Hapacol 500", "Tiffy Dey"], "member_name": "Bố Thành"})
    dup_ings = {d["ingredient"] for d in case_a["duplicate_alerts"]}
    assert case_a["has_duplicate"] is True, "Kịch bản (a) phải phát hiện trùng hoạt chất!"
    assert "Paracetamol" in dup_ings, f"Phải báo trùng Paracetamol, nhận được: {dup_ings}"
    assert len(case_a["top_factors_vi"]) == 3
    report["cases"]["case_a_duplicate_paracetamol"] = case_a
    print(f"[PASS] Kịch bản (a) Hapacol 500 + Tiffy Dey -> Trùng: {sorted(dup_ings)} | {case_a['overall_safety_vi']}")

    # Kịch bản (b): ["Aspirin 81mg", "Hoạt huyết dưỡng não Traphaco"] -> Ginkgo biloba + Aspirin tăng chảy máu
    case_b = _post("/api/ml/predict-ddi", {"drugs": ["Aspirin 81mg", "Hoạt huyết dưỡng não Traphaco"], "member_name": "Ông Minh"})
    assert case_b["ddi_alerts_count"] >= 1, "Kịch bản (b) phải phát hiện tương tác Ginkgo biloba + Aspirin!"
    ginkgo_aspirin = [
        a for a in case_b["ddi_alerts"]
        if {a["ingredient_a"], a["ingredient_b"]} == {"Aspirin", "Ginkgo biloba"}
    ]
    assert ginkgo_aspirin, f"Thiếu cảnh báo Aspirin + Ginkgo biloba: {case_b['ddi_alerts']}"
    assert ginkgo_aspirin[0]["level"] == "Major"
    mech_low = ginkgo_aspirin[0]["mechanism_vi"].lower()
    assert ("chảy máu" in mech_low or "xuất huyết" in mech_low), f"Cơ chế phải nêu nguy cơ chảy máu/xuất huyết: {mech_low}"
    report["cases"]["case_b_aspirin_ginkgo"] = case_b
    print(
        f"[PASS] Kịch bản (b) Aspirin 81mg + Hoạt huyết dưỡng não Traphaco -> "
        f"Mức: {ginkgo_aspirin[0]['severity_vi']} | {ginkgo_aspirin[0]['mechanism_vi']}"
    )

    # Kịch bản (c): Tủ thuốc Mẹ Hoa ["Amlodipine 5mg", "Omeprazole 20mg", "Paracetamol 500mg"] + dự báo quên cữ tối
    case_c_ddi = _post(
        "/api/ml/predict-ddi",
        {"drugs": ["Amlodipine 5mg", "Omeprazole 20mg", "Paracetamol 500mg"], "member_name": "Mẹ Hoa"},
    )
    resolved_ings = {ing for r in case_c_ddi["resolved_drugs"] for ing in r["ddi_ingredients"]}
    assert {"Amlodipine", "Omeprazole", "Paracetamol"}.issubset(resolved_ings), f"Giải mã thiếu hoạt chất: {resolved_ings}"
    assert case_c_ddi["has_duplicate"] is False
    assert case_c_ddi["ddi_alerts_count"] == 0, f"Phác đồ Mẹ Hoa không nên có cảnh báo giả: {case_c_ddi['ddi_alerts']}"
    assert case_c_ddi["highest_severity_vi"] == "Không"

    case_c_dose = _post(
        "/api/ml/predict-next-dose",
        {
            "member_name": "Mẹ Hoa",
            "time_slot": "evening",
            "time_label": "20:00",
            "is_weekend": 0,
            "day_of_week": 3,
            "age": 62,
            "num_daily_meds": 3,
            "doses_per_day": 2,
            "uses_herbal_tpcn": 0,
            "has_caregiver_reminder": 1,
            "chronic_condition": "Tăng huyết áp",
            "prev_dose_missed": 0,
            "consecutive_missed_streak": 0,
            "rolling_miss_rate_3d": 0.17,
            "rolling_miss_rate_7d": 0.14,
            "rolling_miss_rate_14d": 0.12,
        },
    )
    assert 0.0 <= case_c_dose["missed_risk_percent"] <= 100.0
    assert len(case_c_dose["top_factors_vi"]) == 3
    report["cases"]["case_c_me_hoa"] = {"ddi": case_c_ddi, "next_dose_evening": case_c_dose}
    print(
        f"[PASS] Kịch bản (c) Tủ thuốc Mẹ Hoa -> DDI: {case_c_ddi['highest_severity_vi']} | "
        f"Nguy cơ quên cữ tối: {case_c_dose['missed_risk_percent']}% ({case_c_dose['risk_level_vi']})"
    )

    # Kiểm tra các endpoint còn lại: normalize-drug, predict-adherence, cluster-behavior
    norm_res = _post("/api/ml/normalize-drug", {"drug_name": "hoat huyet duong nao"})
    assert "Ginkgo biloba" in norm_res["resolved"][0]["ddi_ingredients"]

    adh_res = _post(
        "/api/ml/predict-adherence",
        {"member_name": "Mẹ Hoa", "age": 62, "gender": "Female", "num_medications": 3, "number_diagnoses": 2, "number_inpatient": 0},
    )
    assert 0.0 <= adh_res["non_adherent_risk_percent"] <= 100.0 and len(adh_res["top_factors_vi"]) == 3

    cls_res = _post(
        "/api/ml/cluster-behavior",
        {"member_name": "Mẹ Hoa", "adherence_rate_30d": 0.90, "delayed_rate_30d": 0.06, "morning_miss_rate": 0.05, "noon_miss_rate": 0.08, "evening_miss_rate": 0.11, "weekday_miss_rate": 0.08, "weekend_miss_rate": 0.14, "max_missed_streak_30d": 1, "cascade_miss_rate": 0.10},
    )
    assert cls_res["cluster_label_vi"] in {"Tuân thủ đều", "Hay quên buổi trưa", "Hay bỏ cữ cuối tuần", "Nguy cơ bỏ liệu trình"}
    assert len(cls_res["top_factors_vi"]) == 3

    report["cases"]["additional_endpoints"] = {
        "normalize_drug": norm_res,
        "predict_adherence": adh_res,
        "cluster_behavior": cls_res,
    }
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[PASS] Đã kiểm tra toàn bộ endpoint & lưu biên bản -> {REPORT_PATH}")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"[FAIL] {exc}", file=sys.stderr)
        sys.exit(1)
