"""Tải dữ liệu tương tác thuốc DDInter theo 8 nhóm ATC và làm sạch thành ddi_clean.csv."""

from __future__ import annotations

import json
import re
import time
import urllib3
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urljoin

import pandas as pd
import requests
from bs4 import BeautifulSoup

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

BASE_DIR = Path(__file__).resolve().parent.parent
DDINTER_DIR = BASE_DIR / "datasets" / "ddinter"
CLEAN_PATH = BASE_DIR / "datasets" / "ddi_clean.csv"
META_PATH = BASE_DIR / "reports" / "ddinter_meta.json"

DOWNLOAD_PAGE_URL = "https://ddinter.scbdd.com/download/"
EXPECTED_ATC_CODES = ["A", "B", "D", "H", "L", "P", "R", "V"]
SEVERITY_RANK = {"Major": 3, "Moderate": 2, "Minor": 1}

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) TuThuocGiaDinh-AI/1.0",
}


def discover_csv_links() -> dict[str, str]:
    """Truy cập trang download của DDInter để tự trích xuất link CSV theo mã ATC."""
    resp = requests.get(DOWNLOAD_PAGE_URL, headers=HEADERS, timeout=(20, 60), verify=False)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "html.parser")

    atc_links: dict[str, str] = {}
    for a_tag in soup.find_all("a", href=True):
        href = a_tag["href"].strip()
        if ".csv" not in href.lower():
            continue
        full_url = urljoin(DOWNLOAD_PAGE_URL, href)
        match = re.search(r"code_([A-Z])\.csv", full_url, flags=re.IGNORECASE)
        if not match:
            continue
        code = match.group(1).upper()
        if code in EXPECTED_ATC_CODES:
            atc_links[code] = full_url

    missing = [c for c in EXPECTED_ATC_CODES if c not in atc_links]
    if missing:
        raise RuntimeError(f"Không tìm thấy đủ link CSV trên DDInter. Thiếu mã ATC: {missing}")
    return dict(sorted(atc_links.items()))


def _is_valid_ddinter_csv(path: Path) -> bool:
    if not path.exists() or path.stat().st_size < 1024:
        return False
    try:
        with path.open("r", encoding="utf-8", errors="ignore") as f:
            header = f.readline()
        return "DDInterID_A" in header and "Drug_A" in header and "Level" in header
    except OSError:
        return False


def download_single_csv(code: str, url: str) -> dict[str, Any]:
    filename = Path(url).name or f"ddinter_downloads_code_{code}.csv"
    dest = DDINTER_DIR / filename

    if _is_valid_ddinter_csv(dest):
        print(f"  [ATC {code}] Bỏ qua (đã tồn tại hợp lệ): {dest.name} ({dest.stat().st_size:,} bytes)")
        return {"atc_code": code, "url": url, "file": dest.name, "bytes": dest.stat().st_size, "cached": True}

    part_path = dest.with_suffix(".csv.part")
    session = requests.Session()
    session.headers.update(HEADERS)

    last_err: Exception | None = None
    for attempt in range(4):
        try:
            with session.get(url, stream=True, timeout=(20, 180), verify=False) as resp:
                resp.raise_for_status()
                with part_path.open("wb") as f:
                    for chunk in resp.iter_content(chunk_size=65536):
                        if chunk:
                            f.write(chunk)
            if not _is_valid_ddinter_csv(part_path):
                raise ValueError(f"File tải về không đúng định dạng header DDInter: {part_path.name}")
            part_path.replace(dest)
            size = dest.stat().st_size
            print(f"  [ATC {code}] Tải xong {dest.name} ({size:,} bytes)")
            return {"atc_code": code, "url": url, "file": dest.name, "bytes": size, "cached": False}
        except Exception as exc:
            last_err = exc
            if part_path.exists():
                part_path.unlink(missing_ok=True)
            wait_s = 2 ** (attempt + 1)
            print(f"  [ATC {code}] Lỗi lần {attempt + 1}/4: {exc} (retry sau {wait_s}s)")
            time.sleep(wait_s)

    raise RuntimeError(f"Tải thất bại ATC {code} ({url}): {last_err}")


def merge_and_clean_ddinter(file_records: list[dict[str, Any]]) -> tuple[pd.DataFrame, dict[str, Any]]:
    frames: list[pd.DataFrame] = []
    per_file_stats: list[dict[str, Any]] = []

    for rec in file_records:
        path = DDINTER_DIR / rec["file"]
        df_part = pd.read_csv(path, dtype=str, keep_default_na=False)
        raw_rows = len(df_part)
        per_file_stats.append({
            **rec,
            "raw_rows": raw_rows,
        })
        frames.append(df_part[["Drug_A", "Drug_B", "Level"]])

    df_all = pd.concat(frames, ignore_index=True)
    raw_total = len(df_all)

    df_all = df_all.rename(columns={"Drug_A": "drug_a", "Drug_B": "drug_b", "Level": "level"})
    for col in ("drug_a", "drug_b", "level"):
        df_all[col] = df_all[col].astype(str).str.strip()

    # Loại bỏ dòng thiếu giá trị hoặc tự tương tác
    valid_mask = (
        (df_all["drug_a"].str.len() > 0)
        & (df_all["drug_b"].str.len() > 0)
        & (df_all["drug_a"].str.lower() != df_all["drug_b"].str.lower())
    )
    dropped_invalid = int((~valid_mask).sum())
    df_all = df_all[valid_mask].copy()

    # Đếm và lọc nhãn Unknown
    unknown_count = int((df_all["level"].str.lower() == "unknown").sum())
    df_all = df_all[df_all["level"].isin(SEVERITY_RANK.keys())].copy()
    after_level_filter = len(df_all)

    # Khử trùng lặp đối xứng (A-B và B-A), giữ mức độ lâm sàng nặng nhất
    df_all["a_low"] = df_all["drug_a"].str.lower()
    df_all["b_low"] = df_all["drug_b"].str.lower()
    swap_mask = df_all["a_low"] > df_all["b_low"]

    canon_a = df_all["drug_a"].where(~swap_mask, df_all["drug_b"])
    canon_b = df_all["drug_b"].where(~swap_mask, df_all["drug_a"])
    key_a = df_all["a_low"].where(~swap_mask, df_all["b_low"])
    key_b = df_all["b_low"].where(~swap_mask, df_all["a_low"])

    df_norm = pd.DataFrame({
        "drug_a": canon_a,
        "drug_b": canon_b,
        "level": df_all["level"],
        "key_a": key_a,
        "key_b": key_b,
        "rank": df_all["level"].map(SEVERITY_RANK),
    })

    df_norm = df_norm.sort_values("rank", ascending=False)
    df_clean = df_norm.drop_duplicates(subset=["key_a", "key_b"], keep="first")[["drug_a", "drug_b", "level"]]
    df_clean = df_clean.sort_values(["drug_a", "drug_b"]).reset_index(drop=True)

    symmetric_dups_removed = after_level_filter - len(df_clean)
    level_dist = df_clean["level"].value_counts().to_dict()

    meta = {
        "source_page": DOWNLOAD_PAGE_URL,
        "atc_files": per_file_stats,
        "raw_total_rows": raw_total,
        "dropped_invalid_or_self_rows": dropped_invalid,
        "dropped_unknown_level_rows": unknown_count,
        "rows_after_level_filter": after_level_filter,
        "symmetric_duplicates_removed": symmetric_dups_removed,
        "clean_unique_pairs": len(df_clean),
        "level_distribution": level_dist,
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
    }
    return df_clean, meta


def main() -> None:
    DDINTER_DIR.mkdir(parents=True, exist_ok=True)
    META_PATH.parent.mkdir(parents=True, exist_ok=True)

    print("1) Đang lấy danh sách link CSV ATC từ DDInter...")
    atc_links = discover_csv_links()
    print(f"   -> Tìm thấy {len(atc_links)} file ATC: {list(atc_links.keys())}")

    print("2) Đang tải các file CSV về datasets/ddinter/...")
    file_records: list[dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=3) as pool:
        futures = {pool.submit(download_single_csv, code, url): code for code, url in atc_links.items()}
        for fut in as_completed(futures):
            file_records.append(fut.result())

    file_records.sort(key=lambda x: x["atc_code"])

    print("3) Đang gộp, lọc Unknown và khử trùng lặp đối xứng...")
    df_clean, meta = merge_and_clean_ddinter(file_records)
    df_clean.to_csv(CLEAN_PATH, index=False, encoding="utf-8")
    META_PATH.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Hoàn tất DDInter: {len(df_clean):,} cặp duy nhất -> {CLEAN_PATH}")
    print(f"Phân bố nhãn: {meta['level_distribution']}")


if __name__ == "__main__":
    main()
