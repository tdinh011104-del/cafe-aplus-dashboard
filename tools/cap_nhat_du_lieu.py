"""
Cập nhật số liệu cho dashboard Cafe A+ từ file Excel DATA_A.

Cách dùng (chạy trong Terminal của VS Code, đứng ở thư mục dự án):
    pip install pandas openpyxl
    python tools/cap_nhat_du_lieu.py "duong/dan/DATA_A_2026.xlsx"

Tuỳ chọn:
    --nam 2025          Năm cần lấy trong file (mặc định: năm mới nhất trong sheet "Kiểm hàng").
    --doi-nam 2026      Đổi nhãn năm khi hiển thị (dùng khi file ghi nhầm năm, ví dụ ghi 2025 nhưng thực tế là 2026).

Script ghi đè file js/data.js. Mở lại index.html (hoặc tải lên GitHub) là thấy số mới.
Cách tính giống file Power BI "CHI PHÍ NVL 2026":
  - Chi phí NVL = Xuất bán + Hủy hàng − Hao hụt (không tính Dụng cụ, Decor, Tiêu hao)
  - Dụng cụ/Decor/Tiêu hao = Nhập CN + Xuất kho tổng của 3 loại này
  - Tồn đầu/cuối tháng = sheet Kiểm hàng ở ngày kiểm đầu và cuối tháng
"""
import argparse
import json
import math
import os
from datetime import datetime

import pandas as pd

EX = {"Dụng cụ", "Decor", "Tiêu hao"}
CHI_NHANH = ["TVD", "HHT", "KADO"]


def thang(s):
    return pd.to_datetime(s, errors="coerce").dt.strftime("%Y-%m")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("excel")
    ap.add_argument("--nam", type=int)
    ap.add_argument("--doi-nam", type=int)
    a = ap.parse_args()

    x = pd.read_excel(a.excel, sheet_name=None)
    nv = x["Thông tin NVL"].set_index("Mã NVL")
    cat = nv["Phân loại"].astype(str).str.strip().to_dict()
    ten_nvl = nv["Tên NVL"].to_dict()

    kh = x["Kiểm hàng"].copy()
    kh["m"] = thang(kh["Ngày"])
    nam = a.nam or int(kh["m"].dropna().max()[:4])
    thang_cuoi = kh.loc[kh["m"].str.startswith(str(nam)), "m"].max()
    tu, den = f"{nam}-01", thang_cuoi

    def giu(df):
        return df[df["thang"].between(tu, den)]

    # ---------- 1. Chi phí theo tháng / chi nhánh / loại ----------
    parts = []

    def add(df, chi_so, cot_cn, cot_gt, loai, cot_ma=None, cot_ten=None, cot_ngay="Ngày"):
        d = pd.DataFrame({"thang": thang(df[cot_ngay]), "chi_nhanh": df[cot_cn].astype(str).str.strip(),
                          "phan_loai": loai, "chi_so": chi_so, "gia_tri": pd.to_numeric(df[cot_gt], errors="coerce")})
        d["ten"] = df[cot_ten] if cot_ten else None
        parts.append(d)

    xb, hy, hh = x["Xuất bán"], x["Hủy hàng"], x["Hao hụt"]
    add(xb, "xuat_ban", "Chi nhánh", "Thành tiền", xb["Loại"].astype(str).str.strip(), cot_ten="Tên NVL")
    add(hy, "huy_hang", "Chi nhánh", "Thành tiền", hy["Loại"].astype(str).str.strip(), cot_ten="Tên NVL")
    add(hh, "hao_hut", "Chi nhánh", "Thành tiền", hh["Loại"].astype(str).str.strip(), cot_ten="Tên NVL")
    ncn = x["Nhập CN"]; add(ncn, "nhap_cn", "Chi nhánh", "Thành tiền", ncn["Mã NVL"].map(cat), cot_ten="Tên NVL")
    xk = x["Xuất kho tổng"]; add(xk, "xuat_kho", "Chi nhánh xuất", "Tổng tiền", xk["Loại NVL"].astype(str).str.strip(), cot_ten="Tên hàng hóa")
    kh["phan_loai"] = kh["NVL"].map(cat)
    dmin = kh.groupby("m")["Ngày"].transform("min"); dmax = kh.groupby("m")["Ngày"].transform("max")
    for lab, mask in [("ton_dau", kh["Ngày"] == dmin), ("ton_cuoi", kh["Ngày"] == dmax)]:
        k = kh[mask]
        parts.append(pd.DataFrame({"thang": k["m"], "chi_nhanh": k["Chi nhánh"], "phan_loai": k["phan_loai"], "chi_so": lab,
                                   "gia_tri": pd.to_numeric(k["Thành tiền"], errors="coerce"), "ten": k["Tên NVL"]}))
    al = giu(pd.concat(parts))
    al["phan_loai"] = al["phan_loai"].fillna("Khác")
    al["nhom"] = al["phan_loai"].isin(EX).map({True: "dung_cu", False: "nvl"})
    cp = al.pivot_table(index=["thang", "chi_nhanh", "phan_loai", "nhom"], columns="chi_so", values="gia_tri", aggfunc="sum", fill_value=0).reset_index()
    for c in ["xuat_ban", "huy_hang", "hao_hut", "nhap_cn", "xuat_kho", "ton_dau", "ton_cuoi"]:
        if c not in cp: cp[c] = 0
    cp = cp[["thang", "chi_nhanh", "phan_loai", "nhom", "xuat_ban", "huy_hang", "hao_hut", "nhap_cn", "xuat_kho", "ton_dau", "ton_cuoi"]].round(0)

    it = al[al.chi_so.isin(["xuat_ban", "huy_hang", "hao_hut"]) & (al.nhom == "nvl")]
    nvl = it.pivot_table(index=["thang", "chi_nhanh", "phan_loai", "ten"], columns="chi_so", values="gia_tri", aggfunc="sum", fill_value=0).reset_index().round(0)
    for c in ["xuat_ban", "huy_hang", "hao_hut"]:
        if c not in nvl: nvl[c] = 0

    dt0 = x["Doanh thu"]
    dt = giu(pd.DataFrame({"thang": thang(dt0["Ngày"]), "chi_nhanh": dt0["Tên chi nhánh"], "doanh_thu": dt0["Doanh thu"]}))

    # ---------- 2. Kho tổng ----------
    def prep(df, ngay):
        df = df.copy(); df["thang"] = thang(df[ngay])
        df["phan_loai"] = df["Mã NVL"].map(cat).fillna("Khác")
        df["ten"] = df["Mã NVL"].map(ten_nvl).fillna(df.get("Tên hàng hóa"))
        return giu(df)
    nk, xk2 = prep(x["Nhập kho tổng"], "Ngày"), prep(x["Xuất kho tổng"], "Ngày")
    kk, cl = prep(x["Kiểm hàng kho"], "Ngày kiểm"), prep(x["Chênh lệch kho"], "Ngày kiểm")
    dmin = kk.groupby("thang")["Ngày kiểm"].transform("min"); dmax = kk.groupby("thang")["Ngày kiểm"].transform("max")
    kk["ton_dau"] = kk["Thành tiền"].where(kk["Ngày kiểm"] == dmin, 0)
    kk["ton_cuoi"] = kk["Thành tiền"].where(kk["Ngày kiểm"] == dmax, 0)
    kk["sl_ton_cuoi"] = kk["Tồn đầu"].where(kk["Ngày kiểm"] == dmax, 0)
    G = ["thang", "phan_loai"]
    kho = nk.groupby(G)["Thành tiền"].sum().rename("nhap_kho").to_frame()
    for b in CHI_NHANH + ["Khác"]:
        kho = kho.join(xk2[xk2["Chi nhánh xuất"] == b].groupby(G)["Tổng tiền"].sum().rename("xuat_" + ("Khac" if b == "Khác" else b)), how="outer")
    kho = kho.join(kk.groupby(G)[["ton_dau", "ton_cuoi"]].sum(), how="outer")
    kho = kho.join(cl[cl["Thành tiền"] > 0].groupby(G)["Thành tiền"].sum().rename("chenh_lech_duong"), how="outer")
    kho = kho.join(cl[cl["Thành tiền"] < 0].groupby(G)["Thành tiền"].sum().rename("chenh_lech_am"), how="outer")
    kho = kho.fillna(0).round(0).reset_index()
    G2 = ["thang", "ten", "phan_loai"]
    kn = nk.groupby(G2).agg(sl_nhap=("Số lượng", "sum"), gt_nhap=("Thành tiền", "sum"))
    kn = kn.join(xk2.groupby(G2).agg(sl_xuat=("Số lượng xuất", "sum"), gt_xuat=("Tổng tiền", "sum")), how="outer")
    kn = kn.join(kk.groupby(G2).agg(sl_ton_cuoi=("sl_ton_cuoi", "sum"), gt_ton_cuoi=("ton_cuoi", "sum")), how="outer")
    kn = kn.join(cl.groupby(G2).agg(sl_chenh_lech=("Tồn đầu", "sum"), gt_chenh_lech=("Thành tiền", "sum")), how="outer")
    kn = kn.fillna(0).reset_index()
    kn["don_vi"] = kn["ten"].map(dict(zip(nv["Tên NVL"], nv["Đơn vị chẵn"])))

    # ---------- 3. Nhập – xuất – tồn chi nhánh ----------
    pp = []
    def P(df, ma, cn, sl, gt, lab, ngay="Ngày"):
        pp.append(pd.DataFrame({"thang": thang(df[ngay]), "chi_nhanh": df[cn].astype(str).str.strip(), "ma": df[ma],
                                "sl_" + lab: pd.to_numeric(df[sl], errors="coerce"), "gt_" + lab: pd.to_numeric(df[gt], errors="coerce")}))
    P(kh[kh["Ngày"] == kh.groupby("m")["Ngày"].transform("min")], "NVL", "Chi nhánh", "Định lượng", "Thành tiền", "ton_dau")
    P(kh[kh["Ngày"] == kh.groupby("m")["Ngày"].transform("max")], "NVL", "Chi nhánh", "Định lượng", "Thành tiền", "ton_cuoi")
    P(x["Nhập CN"], "Mã NVL", "Chi nhánh", "Nhập vào", "Thành tiền", "nhap_cn")
    P(x["Xuất kho tổng"], "Mã NVL", "Chi nhánh xuất", "Đơn vị lẻ", "Tổng tiền", "nhap_kho")
    P(x["Xuất nhập nội bộ"], "Mã NVL", "Chi nhánh", "Số lượng", "Thành tiền", "noi_bo")
    P(x["Xuất bán"], "NVL", "Chi nhánh", "Định lượng", "Thành tiền", "xuat_ban")
    P(x["Hủy hàng"], "Mã NVL", "Chi nhánh", "Số lượng", "Thành tiền", "huy")
    P(x["Hao hụt"], "Mã NVL", "Chi nhánh", "Số lượng", "Thành tiền", "hh")
    n = giu(pd.concat(pp).groupby(["thang", "chi_nhanh", "ma"]).sum(min_count=1).fillna(0).reset_index())
    n = n[n.chi_nhanh.isin(CHI_NHANH)]
    n["phan_loai"] = n.ma.map(cat).fillna("Khác"); n = n[~n.phan_loai.isin(EX)]
    n["ten"] = n.ma.map(ten_nvl); n["dvt"] = n.ma.map(nv["Đơn vị lẻ"])
    cols = ["thang", "chi_nhanh", "ten", "phan_loai", "dvt"]
    for k in ["sl", "gt"]:
        n[k + "_nhap"] = n[k + "_nhap_cn"] + n[k + "_nhap_kho"] + n[k + "_noi_bo"]
        n[k + "_hao_hut"] = -n[k + "_hh"]
        n[k + "_dau_ra"] = n[k + "_xuat_ban"] + n[k + "_huy"] + n[k + "_hao_hut"]
        for f in ["ton_dau", "nhap", "xuat_ban", "huy", "hao_hut", "dau_ra", "ton_cuoi"]:
            n[k + "_" + f] = n[k + "_" + f].round(2 if k == "sl" else 0); cols.append(k + "_" + f)
    nxt = n[cols]

    # ---------- Ghi js/data.js ----------
    sets = {"cp": cp, "dt": dt, "nvl": nvl, "kho": kho, "kho_nvl": kn, "nxt_src": nxt}
    raw = {}
    for k, d in sets.items():
        d = d.copy()
        if a.doi_nam:
            d["thang"] = d["thang"].str.replace(str(nam), str(a.doi_nam), n=1)
        rows = []
        for row in d.itertuples(index=False):
            out = []
            for v in row:
                if isinstance(v, float):
                    v = None if math.isnan(v) else (int(v) if v.is_integer() else round(v, 2))
                out.append(v)
            rows.append(out)
        raw[k] = {"c": list(d.columns), "r": rows}
    out_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "js", "data.js")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write("// File này do tools/cap_nhat_du_lieu.py tạo ra. Đừng sửa tay.\n")
        f.write("window.CA_UPDATED = " + json.dumps(datetime.now().strftime("%d/%m/%Y")) + ";\n")
        f.write("window.CA_RAW = " + json.dumps(raw, ensure_ascii=False, separators=(",", ":")) + ";\n")
    hien = a.doi_nam or nam
    print(f"Đã cập nhật js/data.js: tháng 1 – {int(den[5:])}/{hien} (lấy từ năm {nam} trong file).")


if __name__ == "__main__":
    main()
