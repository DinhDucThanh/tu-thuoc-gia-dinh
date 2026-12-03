"""Thu thập danh mục thuốc lưu hành Việt Nam từ nguồn chính thống và tạo seed tủ thuốc gia đình + đông dược VN."""

from __future__ import annotations

import json
import re
import time
import urllib3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd
import requests

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

BASE_DIR = Path(__file__).resolve().parent.parent
DATASETS_DIR = BASE_DIR / "datasets"
REPORTS_DIR = BASE_DIR / "reports"

DRUGBANK_VN_URL = "https://drugbank.vn/services/drugbank/api/public/thuoc"
DAV_VN_URL = "https://dichvucong.dav.gov.vn/api/services/app/soDangKy/GetAllPublicServerPaging"

CATALOG_PATH = DATASETS_DIR / "vn_drugs_catalog.csv"
SEED_PATH = DATASETS_DIR / "vn_otc_herbal_seed.csv"
META_PATH = REPORTS_DIR / "vn_drugs_meta.json"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) TuThuocGiaDinh-AI/1.0",
    "Accept": "application/json",
}

VN_INGREDIENT_MAP: dict[str, str] = {
    "acetyl salicylic acid": "Aspirin",
    "acid acetylsalicylic": "Aspirin",
    "acetylsalicylic acid": "Aspirin",
    "acetaminophen": "Paracetamol",
    "natri diclofenac": "Diclofenac",
    "diclofenac natri": "Diclofenac",
    "diclofenac sodium": "Diclofenac",
    "diclofenac kali": "Diclofenac",
    "kali diclofenac": "Diclofenac",
    "amoxicilin": "Amoxicillin",
    "acid clavulanic": "Clavulanic acid",
    "clavulanate": "Clavulanic acid",
    "cao kho la bach qua": "Ginkgo biloba",
    "cao la bach qua": "Ginkgo biloba",
    "cao bach qua": "Ginkgo biloba",
    "ginkgo biloba": "Ginkgo biloba",
    "cao dinh lang": "Polyscias fruticosa",
    "cao atiso": "Artichoke extract",
    "cao kho la atiso": "Artichoke extract",
    "cao nhan sam": "Panax ginseng",
    "nhan sam": "Panax ginseng",
    "cam thao": "Glycyrrhiza",
    "cao cam thao": "Glycyrrhiza",
    "berberin": "Berberine",
    "berberin clorid": "Berberine",
    "berberin hydroclorid": "Berberine",
    "curcumin": "Curcumin",
    "nano curcumin": "Curcumin",
    "silymarin": "Silymarin",
    "cao ke sua": "Silymarin",
    "acid ascorbic": "Ascorbic acid",
    "vitamin c": "Ascorbic acid",
    "clorpheniramin": "Chlorpheniramine",
    "clorpheniramin maleat": "Chlorpheniramine",
    "chlorpheniramin": "Chlorpheniramine",
    "phenylephrin": "Phenylephrine",
    "phenylephrin hydroclorid": "Phenylephrine",
    "metformin hydroclorid": "Metformin",
    "metformin hcl": "Metformin",
    "amlodipin": "Amlodipine",
    "amlodipin besilat": "Amlodipine",
    "perindopril arginin": "Perindopril",
    "perindopril erbumin": "Perindopril",
    "bisoprolol fumarat": "Bisoprolol",
    "omeprazol": "Omeprazole",
    "esomeprazol": "Esomeprazole",
    "pantoprazol": "Pantoprazole",
    "lansoprazol": "Lansoprazole",
    "rabeprazol": "Rabeprazole",
    "cefixim": "Cefixime",
    "cefalexin": "Cephalexin",
    "cefuroxim": "Cefuroxime",
    "azithromycin": "Azithromycin",
    "clarithromycin": "Clarithromycin",
    "ciprofloxacin": "Ciprofloxacin",
    "levofloxacin": "Levofloxacin",
    "metronidazol": "Metronidazole",
    "diosmectit": "Diosmectite",
    "nhom phosphat": "Aluminum phosphate",
    "almagat": "Almagate",
    "cafein": "Caffeine",
    "natri alginat": "Sodium alginate",
    "natri bicarbonat": "Sodium bicarbonate",
    "calci carbonat": "Calcium carbonate",
    "cao gung": "Ginger extract",
    "gung": "Ginger extract",
    "toi": "Garlic extract",
    "tra xanh": "Green tea extract",
    "xuyen tam lien": "Andrographis paniculata",
    "dong trung ha thao": "Cordyceps sinensis",
    "linh chi": "Ganoderma lucidum",
    "dan sam": "Salvia miltiorrhiza",
    "duong quy": "Angelica sinensis",
}

CLINICAL_GROUP_RULES: list[tuple[str, tuple[str, ...]]] = [
    ("Kháng sinh", (
        "amoxicillin", "clavulan", "cefixim", "cefalexin", "cephalexin", "cefuroxim",
        "ceftriaxon", "cefotaxim", "cefpodoxim", "cephalothin", "cefazolin", "azithromycin",
        "clarithromycin", "erythromycin", "ciprofloxacin", "levofloxacin", "moxifloxacin",
        "ofloxacin", "metronidazol", "doxycyclin", "tetracyclin", "clindamycin", "vancomycin",
        "meropenem", "imipenem", "sulfamethoxazol", "trimethoprim", "penicillin", "ampicillin",
    )),
    ("Giảm đau - Hạ sốt - Kháng viêm", (
        "paracetamol", "acetaminophen", "ibuprofen", "diclofenac", "meloxicam", "celecoxib",
        "etoricoxib", "piroxicam", "naproxen", "ketoprofen", "tramadol", "codein", "morphin",
        "aspirin", "acetylsalicylic", "acetyl salicylic", "indomethacin", "tenoxicam", "nimesulid",
    )),
    ("Tim mạch - Huyết áp", (
        "amlodipin", "nifedipin", "felodipin", "perindopril", "enalapril", "captopril",
        "lisinopril", "ramipril", "losartan", "valsartan", "telmisartan", "irbesartan",
        "candesartan", "bisoprolol", "metoprolol", "atenolol", "carvedilol", "propranolol",
        "nebivolol", "furosemid", "hydrochlorothiazid", "indapamid", "spironolacton",
        "atorvastatin", "rosuvastatin", "simvastatin", "pravastatin", "fenofibrat",
        "clopidogrel", "warfarin", "acenocoumarol", "rivaroxaban", "apixaban", "dabigatran",
        "amiodaron", "digoxin", "isosorbid", "nitroglycerin", "trimetazidin",
    )),
    ("Đái tháo đường", (
        "metformin", "gliclazid", "glimepirid", "glibenclamid", "glipizid", "sitagliptin",
        "vildagliptin", "linagliptin", "saxagliptin", "empagliflozin", "dapagliflozin",
        "canagliflozin", "pioglitazon", "insulin", "liraglutid", "semaglutid", "acarbose",
    )),
    ("Tiêu hóa - Dạ dày", (
        "omeprazol", "esomeprazol", "pantoprazol", "lansoprazol", "rabeprazol", "famotidin",
        "ranitidin", "cimetidin", "sucralfat", "alginat", "almagat", "aluminum", "nhôm phosphat",
        "diosmectit", "loperamid", "berberin", "domperidon", "metoclopramid", "ondansetron",
        "drotaverin", "alverin", "mebeverin", "lactulose", "bacillus", "saccharomyces", "racecadotril",
    )),
    ("Hô hấp - Dị ứng", (
        "chlorpheniramin", "clorpheniramin", "cetirizin", "levocetirizin", "loratadin",
        "desloratadin", "fexofenadin", "diphenhydramin", "acetylcystein", "bromhexin",
        "ambroxol", "carbocistein", "dextromethorphan", "terpin", "salbutamol", "budesonid",
        "fluticason", "montelukast", "theophylin", "phenylephrin", "pseudoephedrin", "oxymetazolin",
        "xylometazolin", "eucalyptol",
    )),
    ("Thần kinh - Tuần hoàn não", (
        "piracetam", "cinnarizin", "flunarizin", "betahistin", "citicolin", "vinpocetin",
        "gabapentin", "pregabalin", "carbamazepin", "valproat", "levetiracetam", "lamotrigin",
        "sertralin", "fluoxetin", "escitalopram", "amitriptylin", "diazepam", "alprazolam",
        "olanzapin", "risperidon", "quetiapin", "donepezil", "memantin",
    )),
    ("Dược liệu - Đông y", (
        "cao khô", "cao đặc", "cao lỏng", "bạch quả", "ginkgo", "đinh lăng", "atiso", "nghệ",
        "curcumin", "nhân sâm", "cam thảo", "bồ công anh", "kim tiền thảo", "diếp cá", "cúc hoa",
        "tâm sen", "lạc tiên", "hoàng liên", "xuyên tâm liên", "ba kích", "hà thủ ô", "đương quy",
        "đan sâm", "xuyên khung", "thiên ma", "cát cánh", "tía tô", "gừng", "tỏi", "linh chi",
        "đông trùng", "dược liệu", "vị thuốc", "thảo dược",
    )),
    ("Nội tiết - Corticoid", (
        "methylprednisolon", "prednisolon", "prednison", "dexamethason", "betamethason",
        "hydrocortison", "triamcinolon", "levothyroxin", "thiamazol", "propylthiouracil",
        "ethinylestradiol", "levonorgestrel", "progesteron", "testosteron",
    )),
    ("Vitamin - Khoáng chất", (
        "vitamin", "ascorbic", "thiamin", "pyridoxin", "cyanocobalamin", "mecobalamin",
        "cholecalciferol", "calciferol", "ergocalciferol", "tocopherol", "retinol", "acid folic",
        "sắt ", "ferr", "calci", "magie", "magnesi", "kẽm", "zinc", "kali clorid", "natri clorid",
    )),
    ("Sinh phẩm - Miễn dịch", (
        "mab", "albumin", "immunoglobulin", "vaccine", "vắc xin", "interferon", "filgrastim",
        "erythropoietin", "epoetin", "antitoxin", "huyết thanh",
    )),
]

PHAN_LOAI_MAP = {
    1: "Thuốc sản xuất trong nước",
    2: "Thuốc nhập khẩu / Lưu hành chung",
    3: "Sinh phẩm / Kháng thể",
    4: "Sinh phẩm dẫn xuất máu",
}


def _strip_accents(text: str) -> str:
    import unicodedata
    s = unicodedata.normalize("NFD", text)
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return s.replace("đ", "d").replace("Đ", "D")


def _clean_text(val: Any) -> str:
    if val is None:
        return ""
    return re.sub(r"\s+", " ", str(val)).strip()


def _parse_active_ingredients(raw_hc: str) -> list[str]:
    if not raw_hc:
        return []
    text = _clean_text(raw_hc)
    # Loại bỏ giải thích muối/tương đương trong ngoặc đơn
    text_no_parens = re.sub(r"\([^)]*\)", " ", text)
    parts = re.split(r"[;+\n]|,\s*(?=[A-ZĐÁÀẢÃẠÂẤẦẨẪẬĂẮẰẲẴẶ])", text_no_parens)
    ingredients: list[str] = []
    seen: set[str] = set()
    for part in parts:
        p = _clean_text(part)
        # Bỏ tiền tố "Mỗi viên chứa:", "Hoạt chất:", hàm lượng ở cuối
        p = re.sub(r"^(mỗi\s+[^:]+:|hoạt\s*chất\s*:)\s*", "", p, flags=re.IGNORECASE)
        p = re.sub(
            r"\b\d+(?:[.,]\d+)?\s*(?:mg|mcg|g|kg|ml|l|iu|ui|%|mmol|meq|triệu\s*đv|đv|cfu)(?:/\d*\s*(?:ml|g|mg|viên|gói|ống|lọ))?\b.*$",
            "",
            p,
            flags=re.IGNORECASE,
        )
        p = re.sub(r"\b(?:USP|BP|EP|JP|DĐVN\s*[IVX]*|tương\s*đương.*)$", "", p, flags=re.IGNORECASE)
        p = re.sub(r"[-–:/,\s]+$", "", p).strip(" .,:;-")
        if len(p) < 2 or p.isdigit():
            continue
        norm_ascii = _strip_accents(p).lower()
        canonical = None
        for vn_key, en_val in VN_INGREDIENT_MAP.items():
            if vn_key == norm_ascii or (len(vn_key) >= 5 and vn_key in norm_ascii):
                canonical = en_val
                break
        if canonical is None:
            # Loại bỏ các từ muối tiếng Việt/Anh ở cuối nếu đứng sau tên chính
            cleaned_en = re.sub(
                r"\b(?:trihydrate|dihydrate|monohydrate|anhydrous|sodium|potassium|hydrochloride|hydroclorid|hcl|maleate|maleat|besylate|besilat|fumarate|fumarat|tartrate|tartrat|mesylate|sulfate|sulfat|acetate|acetat|natri|kali|calci)\b",
                "",
                p,
                flags=re.IGNORECASE,
            )
            cleaned_en = re.sub(r"\s+", " ", cleaned_en).strip(" .,-")
            canonical = cleaned_en if len(cleaned_en) >= 2 else p
        key = canonical.lower()
        if key not in seen:
            seen.add(key)
            ingredients.append(canonical)
    return ingredients


def _extract_strength(ten_thuoc: str, hoat_chat: str, ham_luong_raw: str) -> str:
    hl = _clean_text(ham_luong_raw)
    if hl and hl.lower() not in {"none", "null", "n/a", "-"}:
        return hl
    combined = f"{ten_thuoc} {hoat_chat}"
    matches = re.findall(r"\b\d+(?:[.,]\d+)?\s*(?:mg|mcg|g|ml|iu|ui|%)(?:/\d*(?:[.,]\d+)?\s*(?:ml|g|mg))?", combined, flags=re.IGNORECASE)
    if matches:
        # Khử trùng giữ thứ tự
        uniq = list(dict.fromkeys(m.strip() for m in matches[:4]))
        return " + ".join(uniq)
    return "Không ghi rõ"


def _classify_drug_group(ten_thuoc: str, hoat_chat: str, nhom_raw: str, phan_loai_enum: Any) -> str:
    nhom = _clean_text(nhom_raw)
    if nhom and nhom.lower() not in {"none", "null", "khác"}:
        return nhom
    haystack = f"{ten_thuoc} {hoat_chat}".lower()
    for group_name, keywords in CLINICAL_GROUP_RULES:
        if any(kw in haystack for kw in keywords):
            return group_name
    if phan_loai_enum in (3, 4):
        return "Sinh phẩm - Miễn dịch"
    return "Thuốc kê đơn khác"


def _try_drugbank_vn(session: requests.Session) -> tuple[bool, list[dict[str, Any]], str]:
    """Thử kết nối API công khai drugbank.vn trước khi fallback sang Cục Quản lý Dược."""
    try:
        for attempt in range(2):
            try:
                resp = session.get(
                    DRUGBANK_VN_URL,
                    params={"page": 0, "size": 50, "isHide": "ne(Yes)", "sort": "tenThuoc,asc"},
                    timeout=6,
                    verify=False,
                )
                if resp.status_code == 200:
                    data = resp.json()
                    if isinstance(data, list) and len(data) > 0:
                        rows = list(data)
                        for page in range(1, 130):
                            time.sleep(0.3)
                            r = session.get(
                                DRUGBANK_VN_URL,
                                params={"page": page, "size": 50, "isHide": "ne(Yes)", "sort": "tenThuoc,asc"},
                                timeout=10,
                                verify=False,
                            )
                            if r.status_code != 200:
                                break
                            batch = r.json()
                            if not batch:
                                break
                            rows.extend(batch)
                        return True, rows, ""
            except Exception as exc:
                err_msg = f"{type(exc).__name__}: {exc}"
                if attempt == 0:
                    time.sleep(1.0)
                else:
                    return False, [], err_msg
    except Exception as exc:
        return False, [], f"{type(exc).__name__}: {exc}"
    return False, [], "Empty or non-200 response from drugbank.vn"


def _fetch_dav_page(session: requests.Session, skip: int, page_size: int = 200) -> dict[str, Any]:
    payload = {
        "filterAll": "",
        "SoDangKyThuoc": {},
        "KichHoat": True,
        "skipCount": skip,
        "maxResultCount": page_size,
    }
    last_err: Exception | None = None
    for attempt in range(4):
        try:
            resp = session.post(DAV_VN_URL, json=payload, timeout=30, verify=False)
            resp.raise_for_status()
            data = resp.json()
            return data.get("result", data)
        except Exception as exc:
            last_err = exc
            wait_s = 2 ** attempt
            print(f"  [DAV retry {attempt + 1}/4] skip={skip}: {exc} (đợi {wait_s}s)")
            time.sleep(wait_s)
    raise RuntimeError(f"Không thể tải trang DAV skip={skip}: {last_err}")


def fetch_vn_catalog(min_target: int = 5500) -> tuple[pd.DataFrame, dict[str, Any]]:
    session = requests.Session()
    session.headers.update(HEADERS)

    print("1) Kiểm tra DrugBank Việt Nam public API...")
    ok_db, db_rows, db_err = _try_drugbank_vn(session)
    if ok_db and len(db_rows) >= 5000:
        print(f"   -> Thành công từ drugbank.vn: {len(db_rows)} bản ghi")
        source_used = DRUGBANK_VN_URL
        records = []
        for it in db_rows:
            ten = _clean_text(it.get("tenThuoc"))
            sdk = _clean_text(it.get("soDangKy"))
            hc = _clean_text(it.get("hoatChat"))
            if not ten or not hc:
                continue
            hl = _extract_strength(ten, hc, _clean_text(it.get("nongDo")))
            dbc = _clean_text(it.get("baoChe")) or "Không ghi rõ"
            nhom = _classify_drug_group(ten, hc, _clean_text(it.get("nhomThuoc")), None)
            ings = _parse_active_ingredients(hc)
            records.append({
                "ten_thuoc": ten,
                "so_dang_ky": sdk,
                "hoat_chat_goc": hc,
                "active_ingredients": json.dumps(ings, ensure_ascii=False),
                "ham_luong": hl,
                "dang_bao_che": dbc,
                "nhom_thuoc": nhom,
                "phan_loai_nguon": "DrugBank VN",
                "hang_san_xuat": _clean_text(it.get("congTySx")),
                "nuoc_san_xuat": _clean_text(it.get("nuocSx")),
                "dong_goi": _clean_text(it.get("quyCachDongGoi")),
                "source_api": "drugbank.vn",
            })
        df = pd.DataFrame(records)
        meta = {
            "primary_url_probed": DRUGBANK_VN_URL,
            "primary_status": "SUCCESS",
            "source_used": source_used,
            "raw_records_fetched": len(db_rows),
        }
        return df, meta

    print(f"   -> drugbank.vn không khả dụng ({db_err}). Chuyển sang API chính thức Cục Quản lý Dược - Bộ Y tế (DAV)...")
    # Tải đa tầng skipCount để lấy cả thuốc mới nhập khẩu lẫn thuốc nội địa VN (893.../VD-...)
    skip_ranges = list(range(0, 4000, 200)) + list(range(10000, 14000, 200))
    raw_items: list[dict[str, Any]] = []
    total_available = 0

    for idx, skip in enumerate(skip_ranges, 1):
        res = _fetch_dav_page(session, skip=skip, page_size=200)
        if total_available == 0:
            total_available = int(res.get("totalCount") or 0)
        items = res.get("items") or []
        raw_items.extend(items)
        if idx % 10 == 0 or idx == len(skip_ranges):
            print(f"   -> Đã tải {idx}/{len(skip_ranges)} trang DAV ({len(raw_items)} bản ghi thô)")
        time.sleep(0.25)

    # Nếu cần thêm để bảo đảm vượt xa ngưỡng 5.000 sau khử trùng
    extra_skip = 20000
    while len(raw_items) < min_target + 1500 and extra_skip < total_available:
        res = _fetch_dav_page(session, skip=extra_skip, page_size=200)
        items = res.get("items") or []
        if not items:
            break
        raw_items.extend(items)
        extra_skip += 200
        time.sleep(0.25)

    records = []
    for it in raw_items:
        cb = it.get("thongTinThuocCoBan") or {}
        sx = it.get("congTySanXuat") or {}
        ten = _clean_text(it.get("tenThuoc"))
        sdk = _clean_text(it.get("soDangKy"))
        hc = _clean_text(cb.get("hoatChatChinh") or it.get("hoatChatChinh") or it.get("tenHoatChatChinh"))
        if not ten or not hc:
            continue
        hl = _extract_strength(ten, hc, _clean_text(cb.get("hamLuong") or it.get("hamLuong")))
        dbc = _clean_text(cb.get("dangBaoChe") or it.get("dangBaoChe")) or "Không ghi rõ"
        enum_val = it.get("phanLoaiThuocEnum")
        nhom = _classify_drug_group(ten, hc, _clean_text(cb.get("nhomThuoc")), enum_val)
        ings = _parse_active_ingredients(hc)
        if not ings:
            continue
        records.append({
            "ten_thuoc": ten,
            "so_dang_ky": sdk,
            "hoat_chat_goc": hc,
            "active_ingredients": json.dumps(ings, ensure_ascii=False),
            "ham_luong": hl,
            "dang_bao_che": dbc,
            "nhom_thuoc": nhom,
            "phan_loai_nguon": PHAN_LOAI_MAP.get(enum_val, "Khác"),
            "hang_san_xuat": _clean_text(sx.get("tenCongTySanXuat") or it.get("tenCongTySanXuat")) or "Không ghi rõ",
            "nuoc_san_xuat": _clean_text(sx.get("nuocSanXuat") or it.get("nuocSanXuat")) or "Không ghi rõ",
            "dong_goi": _clean_text(cb.get("dongGoi") or it.get("dongGoi")) or "Không ghi rõ",
            "source_api": "dichvucong.dav.gov.vn",
        })

    df = pd.DataFrame(records)
    before_dedup = len(df)
    has_sdk = df["so_dang_ky"].str.len() > 0
    df_with_sdk = df[has_sdk].drop_duplicates(subset=["so_dang_ky"], keep="first")
    df_no_sdk = df[~has_sdk]
    df = pd.concat([df_with_sdk, df_no_sdk], ignore_index=True)
    df = df.drop_duplicates(subset=["ten_thuoc", "hoat_chat_goc"], keep="first").reset_index(drop=True)

    # Nếu sau dedup vẫn < min_target, tải bổ sung từ skipCount=20000+
    if len(df) < min_target:
        seen_sdk = set(df["so_dang_ky"].dropna())
        skip = 22000
        while len(df) < min_target and skip < total_available:
            res = _fetch_dav_page(session, skip=skip, page_size=200)
            items = res.get("items") or []
            if not items:
                break
            extra_rows = []
            for it in items:
                cb = it.get("thongTinThuocCoBan") or {}
                sx = it.get("congTySanXuat") or {}
                ten = _clean_text(it.get("tenThuoc"))
                sdk = _clean_text(it.get("soDangKy"))
                hc = _clean_text(cb.get("hoatChatChinh") or it.get("hoatChatChinh"))
                if not ten or not hc or (sdk and sdk in seen_sdk):
                    continue
                ings = _parse_active_ingredients(hc)
                if not ings:
                    continue
                if sdk:
                    seen_sdk.add(sdk)
                enum_val = it.get("phanLoaiThuocEnum")
                extra_rows.append({
                    "ten_thuoc": ten,
                    "so_dang_ky": sdk,
                    "hoat_chat_goc": hc,
                    "active_ingredients": json.dumps(ings, ensure_ascii=False),
                    "ham_luong": _extract_strength(ten, hc, _clean_text(cb.get("hamLuong"))),
                    "dang_bao_che": _clean_text(cb.get("dangBaoChe")) or "Không ghi rõ",
                    "nhom_thuoc": _classify_drug_group(ten, hc, _clean_text(cb.get("nhomThuoc")), enum_val),
                    "phan_loai_nguon": PHAN_LOAI_MAP.get(enum_val, "Khác"),
                    "hang_san_xuat": _clean_text(sx.get("tenCongTySanXuat")) or "Không ghi rõ",
                    "nuoc_san_xuat": _clean_text(sx.get("nuocSanXuat")) or "Không ghi rõ",
                    "dong_goi": _clean_text(cb.get("dongGoi")) or "Không ghi rõ",
                    "source_api": "dichvucong.dav.gov.vn",
                })
            if extra_rows:
                df = pd.concat([df, pd.DataFrame(extra_rows)], ignore_index=True)
            skip += 200
            time.sleep(0.25)

    meta = {
        "primary_url_probed": DRUGBANK_VN_URL,
        "primary_status": f"UNAVAILABLE ({db_err})",
        "fallback_source_used": DAV_VN_URL,
        "dav_total_registered_drugs": total_available,
        "raw_records_fetched": len(raw_items),
        "valid_before_dedup": before_dedup,
        "clean_records_saved": len(df),
    }
    return df, meta


def build_vn_otc_herbal_seed() -> pd.DataFrame:
    """Tạo bộ ~125 thuốc tủ gia đình, mạn tính và đông dược phổ biến nhất tại Việt Nam."""
    # Định dạng tuple: (ten_thuoc, aliases, active_ingredients, ham_luong, dang_bao_che, nhom_thuoc, is_herbal, is_otc)
    rows: list[tuple[str, list[str], list[str], str, str, str, bool, bool]] = [
        # --- Nhóm Giảm đau - Hạ sốt - Cảm cúm phổ biến ---
        ("Hapacol 500", ["hapacol500", "hapa col 500", "hapacol xanh"], ["Paracetamol"], "500mg", "Viên nén", "Giảm đau - Hạ sốt - Kháng viêm", False, True),
        ("Hapacol 650", ["hapacol650", "hapa col 650"], ["Paracetamol"], "650mg", "Viên nén", "Giảm đau - Hạ sốt - Kháng viêm", False, True),
        ("Hapacol Extra", ["hapacol do", "hapacol extra"], ["Paracetamol", "Caffeine"], "500mg/65mg", "Viên nén bao phim", "Giảm đau - Hạ sốt - Kháng viêm", False, True),
        ("Hapacol Flu", ["hapacol cam cum", "hapacol flu"], ["Paracetamol", "Chlorpheniramine", "Phenylephrine"], "500mg/2mg/10mg", "Viên nén bao phim", "Hô hấp - Dị ứng", False, True),
        ("Hapacol 250", ["hapacol goi tre em", "hapacol 250mg"], ["Paracetamol"], "250mg", "Thuốc bột pha hỗn dịch", "Giảm đau - Hạ sốt - Kháng viêm", False, True),
        ("Panadol 500", ["panadol xanh", "panadol thuong", "panadol 500mg"], ["Paracetamol"], "500mg", "Viên nén bao phim", "Giảm đau - Hạ sốt - Kháng viêm", False, True),
        ("Panadol Extra", ["panadol do", "panadol extra"], ["Paracetamol", "Caffeine"], "500mg/65mg", "Viên nén bao phim", "Giảm đau - Hạ sốt - Kháng viêm", False, True),
        ("Panadol Cảm Cúm", ["panadol cam cum", "panadol cold and flu", "panadol cam"], ["Paracetamol", "Caffeine", "Phenylephrine"], "500mg/25mg/5mg", "Viên nén bao phim", "Hô hấp - Dị ứng", False, True),
        ("Efferalgan 500", ["efferalgan sui", "efferagan 500", "efferalgan 500mg"], ["Paracetamol"], "500mg", "Viên nén sủi bọt", "Giảm đau - Hạ sốt - Kháng viêm", False, True),
        ("Efferalgan Codeine", ["efferalgan codein", "effer codeine"], ["Paracetamol", "Codeine"], "500mg/30mg", "Viên nén sủi bọt", "Giảm đau - Hạ sốt - Kháng viêm", False, False),
        ("Decolgen Forte", ["decolgen forte", "decolgen cam", "decolgen"], ["Paracetamol", "Phenylephrine", "Chlorpheniramine"], "500mg/10mg/2mg", "Viên nén", "Hô hấp - Dị ứng", False, True),
        ("Decolgen ND", ["decolgen khong buon ngu", "decolgen nd"], ["Paracetamol", "Phenylephrine"], "500mg/10mg", "Viên nén", "Hô hấp - Dị ứng", False, True),
        ("Tiffy Dey", ["tiffy", "tiffy dey", "thuoc cam tiffy"], ["Paracetamol", "Chlorpheniramine", "Phenylephrine"], "500mg/2mg/10mg", "Viên nén", "Hô hấp - Dị ứng", False, True),
        ("Alaxan", ["alaxan", "alaxan dau nhuc"], ["Paracetamol", "Ibuprofen"], "325mg/200mg", "Viên nén", "Giảm đau - Hạ sốt - Kháng viêm", False, True),
        ("Tylenol 500", ["tylenol 500mg", "tylenol"], ["Paracetamol"], "500mg", "Viên nén", "Giảm đau - Hạ sốt - Kháng viêm", False, True),
        ("Coldacmin Flu", ["coldacmin", "coldacmin flu"], ["Paracetamol", "Chlorpheniramine"], "500mg/2mg", "Viên nang cứng", "Hô hấp - Dị ứng", False, True),
        ("Rhumenol Flu 500", ["rhumenol", "rhumenol flu"], ["Paracetamol", "Loratadine", "Dextromethorphan"], "500mg/5mg/15mg", "Viên nén dài", "Hô hấp - Dị ứng", False, True),
        ("Ameflu Daytime", ["ameflu ban ngay", "ameflu daytime"], ["Paracetamol", "Dextromethorphan", "Pseudoephedrine"], "500mg/15mg/30mg", "Viên nén bao phim", "Hô hấp - Dị ứng", False, True),
        ("Ameflu Nighttime", ["ameflu ban dem", "ameflu nighttime"], ["Paracetamol", "Chlorpheniramine", "Dextromethorphan", "Pseudoephedrine"], "500mg/2mg/15mg/30mg", "Viên nén bao phim", "Hô hấp - Dị ứng", False, True),
        ("Paracetamol Stada 500", ["paracetamol 500 stada", "para stada"], ["Paracetamol"], "500mg", "Viên nén", "Giảm đau - Hạ sốt - Kháng viêm", False, True),
        ("Partamol Tab", ["partamol", "partamol 500"], ["Paracetamol"], "500mg", "Viên nén", "Giảm đau - Hạ sốt - Kháng viêm", False, True),
        ("Brufen 400", ["brufen 400mg", "ibuprofen 400"], ["Ibuprofen"], "400mg", "Viên nén bao phim", "Giảm đau - Hạ sốt - Kháng viêm", False, True),
        ("Mobic 7.5mg", ["mobic 7.5", "meloxicam 7.5"], ["Meloxicam"], "7.5mg", "Viên nén", "Giảm đau - Hạ sốt - Kháng viêm", False, False),
        ("Celebrex 200mg", ["celebrex 200", "celecoxib 200"], ["Celecoxib"], "200mg", "Viên nang cứng", "Giảm đau - Hạ sốt - Kháng viêm", False, False),
        ("Voltaren 50mg", ["voltaren 50", "diclofenac 50"], ["Diclofenac"], "50mg", "Viên nén bao tan trong ruột", "Giảm đau - Hạ sốt - Kháng viêm", False, False),
        ("Arcoxia 60mg", ["arcoxia 60", "etoricoxib 60"], ["Etoricoxib"], "60mg", "Viên nén bao phim", "Giảm đau - Hạ sốt - Kháng viêm", False, False),
        ("Aspirin 81mg", ["aspirin 81", "aspirin tim mach"], ["Aspirin"], "81mg", "Viên nén bao tan trong ruột", "Tim mạch - Huyết áp", False, True),
        ("Aspirin pH8 500mg", ["aspirin ph8", "aspirin 500"], ["Aspirin"], "500mg", "Viên nén bao tan trong ruột", "Giảm đau - Hạ sốt - Kháng viêm", False, True),

        # --- Nhóm Kháng sinh phổ biến ---
        ("Augmentin 1g", ["augmentin 1000", "augmentin 1g"], ["Amoxicillin", "Clavulanic acid"], "875mg/125mg", "Viên nén bao phim", "Kháng sinh", False, False),
        ("Augmentin 625mg", ["augmentin 625"], ["Amoxicillin", "Clavulanic acid"], "500mg/125mg", "Viên nén bao phim", "Kháng sinh", False, False),
        ("Klamentin 1g", ["klamentin 1g", "klamentin 1000"], ["Amoxicillin", "Clavulanic acid"], "875mg/125mg", "Viên nén bao phim", "Kháng sinh", False, False),
        ("Klamentin 625mg", ["klamentin 625"], ["Amoxicillin", "Clavulanic acid"], "500mg/125mg", "Viên nén bao phim", "Kháng sinh", False, False),
        ("Amoxicillin 500mg", ["amoxicillin 500", "amox 500"], ["Amoxicillin"], "500mg", "Viên nang cứng", "Kháng sinh", False, False),
        ("Cephalexin 500mg", ["cephalexin 500", "cefalexin 500"], ["Cephalexin"], "500mg", "Viên nang cứng", "Kháng sinh", False, False),
        ("Zinnat 500mg", ["zinnat 500", "cefuroxim 500"], ["Cefuroxime"], "500mg", "Viên nén bao phim", "Kháng sinh", False, False),
        ("Cefixim 200mg", ["cefixim 200", "cefixime 200"], ["Cefixime"], "200mg", "Viên nén bao phim", "Kháng sinh", False, False),
        ("Zithromax 500mg", ["zithromax 500", "azithromycin 500"], ["Azithromycin"], "500mg", "Viên nén bao phim", "Kháng sinh", False, False),
        ("Klacid 500mg", ["klacid 500", "clarithromycin 500"], ["Clarithromycin"], "500mg", "Viên nén bao phim", "Kháng sinh", False, False),
        ("Ciprofloxacin 500mg", ["cipro 500", "ciprofloxacin 500"], ["Ciprofloxacin"], "500mg", "Viên nén bao phim", "Kháng sinh", False, False),
        ("Levofloxacin 500mg", ["levofloxacin 500", "tavanic 500"], ["Levofloxacin"], "500mg", "Viên nén bao phim", "Kháng sinh", False, False),
        ("Flagyl 250mg", ["flagyl 250", "metronidazol 250"], ["Metronidazole"], "250mg", "Viên nén bao phim", "Kháng sinh", False, False),
        ("Biseptol 480mg", ["biseptol 480", "cotrimoxazol 480"], ["Sulfamethoxazole", "Trimethoprim"], "400mg/80mg", "Viên nén", "Kháng sinh", False, False),

        # --- Nhóm Tiêu hóa - Dạ dày ---
        ("Gaviscon", ["gaviscon goi", "gaviscon bac ha"], ["Sodium alginate", "Sodium bicarbonate", "Calcium carbonate"], "500mg/267mg/160mg", "Hỗn dịch uống", "Tiêu hóa - Dạ dày", False, True),
        ("Gaviscon Dual Action", ["gaviscon dual", "gaviscon hong"], ["Sodium alginate", "Sodium bicarbonate", "Calcium carbonate"], "500mg/213mg/325mg", "Hỗn dịch uống", "Tiêu hóa - Dạ dày", False, True),
        ("Phosphalugel", ["thuoc chu p", "phosphalugel", "photphalugel"], ["Aluminum phosphate"], "20%", "Hỗn dịch uống", "Tiêu hóa - Dạ dày", False, True),
        ("Yumangel", ["thuoc chu y", "yumangel", "thuoc da day y"], ["Almagate"], "1g/15ml", "Hỗn dịch uống", "Tiêu hóa - Dạ dày", False, True),
        ("Smecta", ["smecta goi", "smecta cam"], ["Diosmectite"], "3g", "Thuốc bột pha hỗn dịch", "Tiêu hóa - Dạ dày", False, True),
        ("Berberin", ["berberin moc hoa trang", "berberin 10mg", "berberin vien"], ["Berberine"], "10mg", "Viên nén bao phim", "Tiêu hóa - Dạ dày", True, True),
        ("Berberin Mộc Hoa Trắng", ["berberin mht", "moc hoa trang"], ["Berberine", "Holarrhena antidysenterica"], "50mg", "Viên nén bao đường", "Tiêu hóa - Dạ dày", True, True),
        ("Nexium Mups 40mg", ["nexium 40", "nexium mups"], ["Esomeprazole"], "40mg", "Viên nén kháng dịch vị", "Tiêu hóa - Dạ dày", False, False),
        ("Omeprazol 20mg", ["omeprazol 20", "omeprazole 20"], ["Omeprazole"], "20mg", "Viên nang cứng", "Tiêu hóa - Dạ dày", False, True),
        ("Pantoloc 40mg", ["pantoloc 40", "pantoprazol 40"], ["Pantoprazole"], "40mg", "Viên nén bao tan trong ruột", "Tiêu hóa - Dạ dày", False, False),
        ("Esomeprazol 40mg", ["esomeprazol 40", "esomeprazole 40"], ["Esomeprazole"], "40mg", "Viên nang cứng", "Tiêu hóa - Dạ dày", False, False),
        ("Famotidin 40mg", ["famotidin 40", "famotidine 40"], ["Famotidine"], "40mg", "Viên nén bao phim", "Tiêu hóa - Dạ dày", False, True),
        ("Motilium-M", ["motilium m", "domperidon 10mg"], ["Domperidone"], "10mg", "Viên nén bao phim", "Tiêu hóa - Dạ dày", False, False),
        ("Enterogermina", ["enterogermina ong", "men vi sinh enterogermina"], ["Bacillus clausii"], "2 tỷ bào tử/5ml", "Hỗn dịch uống", "Tiêu hóa - Dạ dày", False, True),
        ("Bio-acimin Gold", ["bio acimin", "men tieu hoa bio acimin"], ["Lactobacillus acidophilus", "Bacillus subtilis", "Zinc"], "10^8 CFU", "Cốm pha uống", "Tiêu hóa - Dạ dày", False, True),
        ("Oresol", ["oresol bu nuoc", "oresol cam"], ["Sodium chloride", "Potassium chloride", "Sodium citrate", "Glucose"], "27.9g", "Bột pha dung dịch uống", "Tiêu hóa - Dạ dày", False, True),
        ("Imodium 2mg", ["imodium", "loperamid 2mg"], ["Loperamide"], "2mg", "Viên nang cứng", "Tiêu hóa - Dạ dày", False, True),
        ("No-Spa 40mg", ["no spa 40", "nospa", "drotaverin 40"], ["Drotaverine"], "40mg", "Viên nén", "Tiêu hóa - Dạ dày", False, True),
        ("Spasmaverine 40mg", ["spasmaverine", "alverin 40"], ["Alverine"], "40mg", "Viên nang", "Tiêu hóa - Dạ dày", False, True),
        ("Duphalac", ["duphalac goi", "lactulose"], ["Lactulose"], "10g/15ml", "Dung dịch uống", "Tiêu hóa - Dạ dày", False, True),
        ("Duspatalin 135mg", ["duspatalin", "mebeverin 135"], ["Mebeverine"], "135mg", "Viên nén bao đường", "Tiêu hóa - Dạ dày", False, False),

        # --- Nhóm Hô hấp - Dị ứng ---
        ("Eugica", ["vien nang eugica", "eugica xanh", "eugica do"], ["Eucalyptol", "Menthol", "Ginger extract", "Coleus aromaticus"], "100mg/0.5mg/0.75mg", "Viên nang mềm", "Hô hấp - Dị ứng", True, True),
        ("Bảo Thanh (Siro ho)", ["bao thanh", "siro ho bao thanh", "siro bao thanh"], ["Glycyrrhiza", "Fritillaria cirrhosa", "Platycodon grandiflorus", "Menthol"], "125ml", "Siro thuốc", "Hô hấp - Dị ứng", True, True),
        ("Bảo Thanh (Viên ngậm)", ["vien ngam bao thanh", "keo ngam bao thanh"], ["Glycyrrhiza", "Fritillaria cirrhosa", "Platycodon grandiflorus", "Menthol"], "2.5g", "Viên ngậm", "Hô hấp - Dị ứng", True, True),
        ("Siro Prospan", ["prospan", "siro ho prospan"], ["Hedera helix extract"], "70mg/10ml", "Siro thuốc", "Hô hấp - Dị ứng", True, True),
        ("Bổ Phế Nam Hà", ["bo phe nam ha", "siro bo phe"], ["Glycyrrhiza", "Platycodon grandiflorus", "Ephedra sinica"], "125ml", "Siro thuốc", "Hô hấp - Dị ứng", True, True),
        ("Acemuc 200mg", ["acemuc 200", "acetylcystein 200"], ["Acetylcysteine"], "200mg", "Thuốc cốm pha uống", "Hô hấp - Dị ứng", False, True),
        ("Bisolvon 8mg", ["bisolvon 8", "bromhexin 8"], ["Bromhexine"], "8mg", "Viên nén", "Hô hấp - Dị ứng", False, True),
        ("Mucosolvan 30mg", ["mucosolvan 30", "ambroxol 30"], ["Ambroxol"], "30mg", "Viên nén", "Hô hấp - Dị ứng", False, True),
        ("Telfast HD 180mg", ["telfast 180", "telfast hd", "fexofenadin 180"], ["Fexofenadine"], "180mg", "Viên nén bao phim", "Hô hấp - Dị ứng", False, True),
        ("Clarityne 10mg", ["clarityne 10", "loratadin 10"], ["Loratadine"], "10mg", "Viên nén", "Hô hấp - Dị ứng", False, True),
        ("Cetirizin 10mg", ["cetirizin 10", "zyrtec 10"], ["Cetirizine"], "10mg", "Viên nén bao phim", "Hô hấp - Dị ứng", False, True),
        ("Aerius 5mg", ["aerius 5", "desloratadin 5"], ["Desloratadine"], "5mg", "Viên nén bao phim", "Hô hấp - Dị ứng", False, True),
        ("Chlorpheniramin 4mg", ["clorpheniramin 4mg", "chlorpheniramin 4"], ["Chlorpheniramine"], "4mg", "Viên nén", "Hô hấp - Dị ứng", False, True),
        ("Otrivin 0.1%", ["otrivin", "nho mui otrivin"], ["Xylometazoline"], "0.1%", "Dung dịch nhỏ mũi", "Hô hấp - Dị ứng", False, True),
        ("Ventolin Inhaler", ["ventolin xit", "salbutamol xit"], ["Salbutamol"], "100mcg/liều", "Hỗn dịch xịt định liều", "Hô hấp - Dị ứng", False, False),
        ("Singulair 10mg", ["singulair 10", "montelukast 10"], ["Montelukast"], "10mg", "Viên nén bao phim", "Hô hấp - Dị ứng", False, False),
        ("Alpha Choay", ["alpha choay", "alphachymotrypsin"], ["Chymotrypsin"], "21 microkatal", "Viên nén", "Hô hấp - Dị ứng", False, True),
        ("Strepsils", ["keo ngam strepsils", "strepsils"], ["Dichlorobenzyl alcohol", "Amylmetacresol"], "1.2mg/0.6mg", "Viên ngậm", "Hô hấp - Dị ứng", False, True),

        # --- Nhóm Tim mạch - Huyết áp - Chống đông - Mỡ máu ---
        ("Amlor 5mg", ["amlor 5", "amlodipin 5"], ["Amlodipine"], "5mg", "Viên nang cứng", "Tim mạch - Huyết áp", False, False),
        ("Coversyl 5mg", ["coversyl 5", "perindopril 5"], ["Perindopril"], "5mg", "Viên nén bao phim", "Tim mạch - Huyết áp", False, False),
        ("Coversyl Plus", ["coversyl plus 5/1.25", "coversyl plus"], ["Perindopril", "Indapamide"], "5mg/1.25mg", "Viên nén bao phim", "Tim mạch - Huyết áp", False, False),
        ("Concor 5mg", ["concor 5", "bisoprolol 5"], ["Bisoprolol"], "5mg", "Viên nén bao phim", "Tim mạch - Huyết áp", False, False),
        ("Concor Cor 2.5mg", ["concor 2.5", "bisoprolol 2.5"], ["Bisoprolol"], "2.5mg", "Viên nén bao phim", "Tim mạch - Huyết áp", False, False),
        ("Losartan 50mg", ["losartan 50", "cozaar 50"], ["Losartan"], "50mg", "Viên nén bao phim", "Tim mạch - Huyết áp", False, False),
        ("Micardis 40mg", ["micardis 40", "telmisartan 40"], ["Telmisartan"], "40mg", "Viên nén", "Tim mạch - Huyết áp", False, False),
        ("Diovan 80mg", ["diovan 80", "valsartan 80"], ["Valsartan"], "80mg", "Viên nén bao phim", "Tim mạch - Huyết áp", False, False),
        ("Exforge 5/80mg", ["exforge 5/80", "exforge"], ["Amlodipine", "Valsartan"], "5mg/80mg", "Viên nén bao phim", "Tim mạch - Huyết áp", False, False),
        ("Nifedipin T20", ["nifedipin t20", "adalat 20"], ["Nifedipine"], "20mg", "Viên nén phóng thích kéo dài", "Tim mạch - Huyết áp", False, False),
        ("Captopril 25mg", ["captopril 25", "captopril ha huyet ap"], ["Captopril"], "25mg", "Viên nén", "Tim mạch - Huyết áp", False, False),
        ("Lasix 40mg", ["lasix 40", "furosemid 40"], ["Furosemide"], "40mg", "Viên nén", "Tim mạch - Huyết áp", False, False),
        ("Plavix 75mg", ["plavix 75", "clopidogrel 75"], ["Clopidogrel"], "75mg", "Viên nén bao phim", "Tim mạch - Huyết áp", False, False),
        ("Sintrom 4mg", ["sintrom 4", "acenocoumarol 4"], ["Acenocoumarol"], "4mg", "Viên nén", "Tim mạch - Huyết áp", False, False),
        ("Warfarin 5mg", ["warfarin 5", "coumadin 5"], ["Warfarin"], "5mg", "Viên nén", "Tim mạch - Huyết áp", False, False),
        ("Xarelto 15mg", ["xarelto 15", "rivaroxaban 15"], ["Rivaroxaban"], "15mg", "Viên nén bao phim", "Tim mạch - Huyết áp", False, False),
        ("Lipitor 20mg", ["lipitor 20", "atorvastatin 20"], ["Atorvastatin"], "20mg", "Viên nén bao phim", "Tim mạch - Huyết áp", False, False),
        ("Crestor 10mg", ["crestor 10", "rosuvastatin 10"], ["Rosuvastatin"], "10mg", "Viên nén bao phim", "Tim mạch - Huyết áp", False, False),
        ("Vastarel MR 35mg", ["vastarel mr", "trimetazidin 35"], ["Trimetazidine"], "35mg", "Viên nén phóng thích kéo dài", "Tim mạch - Huyết áp", False, False),
        ("Cordarone 200mg", ["cordarone 200", "amiodaron 200"], ["Amiodarone"], "200mg", "Viên nén", "Tim mạch - Huyết áp", False, False),
        ("Digoxin 0.25mg", ["digoxin 0.25"], ["Digoxin"], "0.25mg", "Viên nén", "Tim mạch - Huyết áp", False, False),

        # --- Nhóm Tiểu đường - Nội tiết - Gout ---
        ("Glucophage 500mg", ["glucophage 500", "metformin 500"], ["Metformin"], "500mg", "Viên nén bao phim", "Đái tháo đường", False, False),
        ("Glucophage XR 1000mg", ["glucophage xr 1000", "glucophage 1000"], ["Metformin"], "1000mg", "Viên nén phóng thích kéo dài", "Đái tháo đường", False, False),
        ("Diamicron MR 30mg", ["diamicron 30", "diamicron mr 30", "gliclazid 30"], ["Gliclazide"], "30mg", "Viên nén phóng thích kéo dài", "Đái tháo đường", False, False),
        ("Diamicron MR 60mg", ["diamicron 60", "diamicron mr 60", "gliclazid 60"], ["Gliclazide"], "60mg", "Viên nén phóng thích kéo dài", "Đái tháo đường", False, False),
        ("Amaryl 2mg", ["amaryl 2", "glimepirid 2"], ["Glimepiride"], "2mg", "Viên nén", "Đái tháo đường", False, False),
        ("Januvia 100mg", ["januvia 100", "sitagliptin 100"], ["Sitagliptin"], "100mg", "Viên nén bao phim", "Đái tháo đường", False, False),
        ("Jardiance 10mg", ["jardiance 10", "empagliflozin 10"], ["Empagliflozin"], "10mg", "Viên nén bao phim", "Đái tháo đường", False, False),
        ("Forxiga 10mg", ["forxiga 10", "dapagliflozin 10"], ["Dapagliflozin"], "10mg", "Viên nén bao phim", "Đái tháo đường", False, False),
        ("Mixtard 30", ["insulin mixtard", "but tiem mixtard"], ["Insulin human"], "100 IU/ml", "Hỗn dịch tiêm", "Đái tháo đường", False, False),
        ("Levothyrox 50mcg", ["levothyrox 50", "levothyroxin 50"], ["Levothyroxine"], "50mcg", "Viên nén", "Nội tiết - Corticoid", False, False),
        ("Medrol 16mg", ["medrol 16", "methylprednisolon 16"], ["Methylprednisolone"], "16mg", "Viên nén", "Nội tiết - Corticoid", False, False),
        ("Medrol 4mg", ["medrol 4", "methylprednisolon 4"], ["Methylprednisolone"], "4mg", "Viên nén", "Nội tiết - Corticoid", False, False),
        ("Prednisolon 5mg", ["prednisolon 5", "prednisolone 5"], ["Prednisolone"], "5mg", "Viên nén", "Nội tiết - Corticoid", False, False),
        ("Allopurinol 300mg", ["allopurinol 300", "thuoc gout allopurinol"], ["Allopurinol"], "300mg", "Viên nén", "Giảm đau - Hạ sốt - Kháng viêm", False, False),
        ("Colchicin 1mg", ["colchicin 1", "colchicine 1"], ["Colchicine"], "1mg", "Viên nén", "Giảm đau - Hạ sốt - Kháng viêm", False, False),

        # --- Nhóm Đông dược, Dược liệu & Vitamin tủ thuốc gia đình VN ---
        ("Hoạt huyết dưỡng não Traphaco", ["hoat huyet duong nao", "hoat huyet traphaco", "hoat huyet duong nao traphaco"], ["Ginkgo biloba", "Polyscias fruticosa"], "5mg/150mg", "Viên bao phim", "Dược liệu - Đông y", True, True),
        ("Cebraton", ["cebraton traphaco", "cebraton"], ["Ginkgo biloba", "Polyscias fruticosa"], "100mg/300mg", "Viên nang mềm", "Dược liệu - Đông y", True, True),
        ("Tanakan 40mg", ["tanakan 40", "tanakan"], ["Ginkgo biloba"], "40mg", "Viên nén bao phim", "Thần kinh - Tuần hoàn não", True, True),
        ("Ginkgo Biloba 120mg", ["ginkgo biloba 120", "vien uong bach qua"], ["Ginkgo biloba"], "120mg", "Viên nang mềm", "Dược liệu - Đông y", True, True),
        ("Hoạt huyết nhất nhất", ["hoat huyet nhat nhat", "nhat nhat"], ["Ginkgo biloba", "Angelica sinensis", "Salvia miltiorrhiza"], "Viên nén", "Viên nén bao phim", "Dược liệu - Đông y", True, True),
        ("Boganic", ["boganic traphaco", "bo gan boganic", "boganic"], ["Artichoke extract", "Pharbitis nil", "Bitter groundwort"], "100mg/7.5mg/75mg", "Viên nang mềm", "Dược liệu - Đông y", True, True),
        ("Giải độc gan Tuệ Linh", ["giai doc gan tue linh", "tue linh"], ["Solanum procumbens", "Artichoke extract", "Silymarin"], "250mg/150mg", "Viên nén", "Dược liệu - Đông y", True, True),
        ("Legalon 140mg", ["legalon 140", "silymarin 140"], ["Silymarin"], "140mg", "Viên nang cứng", "Tiêu hóa - Dạ dày", True, True),
        ("Cao Atiso", ["tra atiso", "cao atiso da lat", "atiso"], ["Artichoke extract"], "100g", "Cao mềm / Trà túi lọc", "Dược liệu - Đông y", True, True),
        ("CumarGold", ["cumargold", "nano curcumin", "tinh nghe nano"], ["Curcumin"], "150mg", "Viên nang mềm", "Dược liệu - Đông y", True, True),
        ("Viên tinh bột nghệ mật ong", ["tinh bot nghe", "nghe mat ong"], ["Curcumin"], "500mg", "Viên hoàn", "Dược liệu - Đông y", True, True),
        ("Hồng sâm Hàn Quốc", ["nhan sam", "hong sam", "cao sam han quoc"], ["Panax ginseng"], "500mg", "Viên nang / Cao lỏng", "Dược liệu - Đông y", True, True),
        ("Sâm Ngọc Linh", ["sam ngoc linh", "sam viet nam"], ["Panax ginseng", "Panax vietnamensis"], "250mg", "Viên nang / Dịch chiết", "Dược liệu - Đông y", True, True),
        ("Viên ngậm Cam thảo", ["cam thao", "tra cam thao", "vien cam thao"], ["Glycyrrhiza"], "250mg", "Viên ngậm / Trà", "Dược liệu - Đông y", True, True),
        ("Chiết xuất trà xanh (EGCG)", ["tra xanh egcg", "green tea extract"], ["Green tea extract"], "400mg", "Viên nang", "Dược liệu - Đông y", True, True),
        ("Dầu cá Omega-3", ["omega 3", "dau ca omega 3", "fish oil"], ["Omega-3 fatty acids"], "1000mg", "Viên nang mềm", "Vitamin - Khoáng chất", False, True),
        ("Viên dầu tỏi Tuệ Linh", ["dau toi tue linh", "toi den", "vien toi"], ["Garlic extract"], "500mg", "Viên nang mềm", "Dược liệu - Đông y", True, True),
        ("Trà gừng", ["tra gung", "vien gung", "gung am bung"], ["Ginger extract"], "2g", "Trà hòa tan", "Dược liệu - Đông y", True, True),
        ("Đông trùng hạ thảo", ["dong trung ha thao", "cordyceps"], ["Cordyceps sinensis"], "500mg", "Viên nang", "Dược liệu - Đông y", True, True),
        ("Nấm linh chi", ["nam linh chi", "cao linh chi"], ["Ganoderma lucidum"], "500mg", "Viên nang / Trà", "Dược liệu - Đông y", True, True),
        ("Glucosamine 1500mg", ["glucosamine 1500", "vien khop glucosamine"], ["Glucosamine"], "1500mg", "Viên nén bao phim", "Vitamin - Khoáng chất", False, True),
        ("Cảm xuyên hương", ["cam xuyen huong", "cam xuyen huong yen bai"], ["Ligusticum striatum", "Angelica dahurica", "Ginger extract"], "500mg", "Viên nang cứng", "Dược liệu - Đông y", True, True),
        ("Đại Tràng Tâm Bình", ["dai trang tam binh", "tam binh"], ["Berberine", "Glycyrrhiza", "Atractylodes macrocephala"], "500mg", "Viên nang cứng", "Dược liệu - Đông y", True, True),
        ("Viên Khớp Tâm Bình", ["khop tam binh", "vien khop tam binh"], ["Angelica sinensis", "Achyranthes bidentata", "Glycyrrhiza"], "500mg", "Viên nang cứng", "Dược liệu - Đông y", True, True),
        ("An Cung Ngưu Hoàng Hoàn", ["an cung nguu hoang", "an cung"], ["Scutellaria baicalensis", "Coptis chinensis", "Borneol"], "3g", "Viên hoàn", "Dược liệu - Đông y", True, False),
        ("Xuyên tâm liên", ["xuyen tam lien", "vien xuyen tam lien"], ["Andrographis paniculata"], "500mg", "Viên nang cứng", "Dược liệu - Đông y", True, True),
        ("Kim tiền thảo OPC", ["kim tien thao", "soi than kim tien thao"], ["Desmodium styracifolium"], "120mg", "Viên bao phim", "Dược liệu - Đông y", True, True),
        ("Berocca", ["berocca performance", "sui berocca"], ["Ascorbic acid", "Thiamine", "Riboflavin", "Pyridoxine", "Cyanocobalamin", "Magnesium", "Zinc"], "500mg", "Viên nén sủi bọt", "Vitamin - Khoáng chất", False, True),
        ("Vitamin C 500mg", ["vitamin c 500", "ceelin", "acid ascorbic 500"], ["Ascorbic acid"], "500mg", "Viên nén", "Vitamin - Khoáng chất", False, True),
        ("Vitamin 3B", ["3b", "vitamin 3b", "bo than kinh 3b"], ["Thiamine", "Pyridoxine", "Cyanocobalamin"], "125mg/125mg/125mcg", "Viên nén bao phim", "Vitamin - Khoáng chất", False, True),
        ("Magne B6 Corbiere", ["magne b6", "magnesi b6"], ["Magnesium", "Pyridoxine"], "470mg/5mg", "Viên nén bao phim", "Vitamin - Khoáng chất", False, True),
        ("Canxi Corbiere", ["canxi corbiere", "ong canxi corbiere", "calcium corbiere"], ["Calcium", "Ascorbic acid", "Nicotinamide"], "1100mg/100mg", "Dung dịch uống", "Vitamin - Khoáng chất", False, True),
        ("Betadine 10%", ["betadine sat trung", "povidon iod 10%"], ["Povidone-iodine"], "10%", "Dung dịch dùng ngoài", "Thuốc sát khuẩn ngoài da", False, True),
    ]

    seed_records = []
    for ten, aliases, ings, hl, dbc, nhom, is_herbal, is_otc in rows:
        seed_records.append({
            "ten_thuoc": ten,
            "aliases": json.dumps(aliases, ensure_ascii=False),
            "active_ingredients": json.dumps(ings, ensure_ascii=False),
            "ham_luong": hl,
            "dang_bao_che": dbc,
            "nhom_thuoc": nhom,
            "is_herbal": is_herbal,
            "is_otc": is_otc,
        })
    return pd.DataFrame(seed_records)


def main() -> None:
    DATASETS_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    df_catalog, meta = fetch_vn_catalog(min_target=5500)
    assert len(df_catalog) >= 5000, f"Số thuốc VN thu được ({len(df_catalog)}) chưa đạt ngưỡng tối thiểu 5.000!"

    df_catalog.to_csv(CATALOG_PATH, index=False, encoding="utf-8")
    print(f"Đã lưu danh mục thuốc VN thật: {CATALOG_PATH} ({len(df_catalog):,} dòng)")

    df_seed = build_vn_otc_herbal_seed()
    df_seed.to_csv(SEED_PATH, index=False, encoding="utf-8")
    print(f"Đã lưu seed tủ thuốc & đông dược VN: {SEED_PATH} ({len(df_seed):,} dòng)")

    meta["seed_records_saved"] = len(df_seed)
    meta["generated_at_utc"] = datetime.now(timezone.utc).isoformat()
    META_PATH.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Đã ghi metadata nguồn: {META_PATH}")


if __name__ == "__main__":
    main()
