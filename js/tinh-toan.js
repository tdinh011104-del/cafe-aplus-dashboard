(function(){
  const loc = d3.formatLocale({decimal: ",", thousands: ".", grouping: [3], currency: ["", "đ"]});
  const f0 = loc.format(",.0f"), f1 = loc.format(",.1f"), f2 = loc.format(",.2f"), p1 = loc.format(".1%");
  window.CA = {
    colors: ["var(--ca-gold)", "var(--ca-terracotta)", "var(--ca-sage)", "var(--ca-rose)"],
    num: (v) => (v == null || v === "" || isNaN(+v)) ? 0 : +v,
    short: (v) => {
      if (v == null || isNaN(v)) return "—";
      const a = Math.abs(v);
      if (a >= 1e9) return f2(v / 1e9) + " tỷ";
      if (a >= 1e6) return f1(v / 1e6) + " tr";
      return f0(v);
    },
    full: (v) => (v == null || isNaN(v)) ? "—" : f0(v),
    pct: (v) => (v == null || isNaN(v)) ? "—" : p1(v),
    monthLabel: (m) => m ? ("T" + (+m.slice(5, 7)) + "/" + m.slice(0, 4)) : "—",
    months: (rows) => Array.from(new Set(rows.map((r) => r.thang))).sort(),
    sums: (cp, dt, m, b) => {
      const n = CA.num;
      let xb = 0, hy = 0, hh = 0, dc = 0, td = 0, tc = 0, d = 0, hasD = false;
      for (const r of cp) {
        if (r.thang !== m || (b && r.chi_nhanh !== b)) continue;
        if (r.nhom === "nvl") { xb += n(r.xuat_ban); hy += n(r.huy_hang); hh += n(r.hao_hut); td += n(r.ton_dau); tc += n(r.ton_cuoi); }
        else { dc += n(r.nhap_cn) + n(r.xuat_kho); }
      }
      for (const r of dt) { if (r.thang === m && (!b || r.chi_nhanh === b)) { d += n(r.doanh_thu); hasD = true; } }
      const cpn = xb + hy - hh, tong = cpn + dc;
      return {xuat_ban: xb, huy_hang: hy, hao_hut: -hh, cp_nvl: cpn, dung_cu: dc, tong_chi_phi: tong,
        doanh_thu: hasD ? d : null, pct_cp: hasD && d ? tong / d : null, ty_le_huy: xb ? hy / xb : null, ton_dau: td, ton_cuoi: tc,
        pct_xb_dt: hasD && d ? xb / d : null, pct_nvl_dt: hasD && d ? cpn / d : null, pct_hh_xb: xb ? -hh / xb : null};
    },
    pickMonth: (cp) => { const ms = CA.months(cp); const p = dash.params().thang; return ms.includes(p) ? p : ms[ms.length - 1]; }
  };
})();

const PP = (o, c, k) => (o && o[k] != null && c[k] != null) ? c[k] - o[k] : null;

dash.calc("kpi", {
  inputs: ["cp", "dt"],
  fn: (cp, dt) => {
    if (!cp.length) return [];
    const ms = CA.months(cp), m = CA.pickMonth(cp), b = dash.params().chi_nhanh || "";
    const prev = ms[ms.indexOf(m) - 1];
    const cur = CA.sums(cp, dt, m, b), old = prev ? CA.sums(cp, dt, prev, b) : null;
    const chg = (k) => (old && old[k]) ? (cur[k] - old[k]) / Math.abs(old[k]) : null;
    return [{
      thang: CA.monthLabel(m), ...cur,
      d_doanh_thu: chg("doanh_thu"), d_tong_chi_phi: chg("tong_chi_phi"), d_cp_nvl: chg("cp_nvl"), d_dung_cu: chg("dung_cu"),
      d_xuat_ban: chg("xuat_ban"), d_huy_hang: chg("huy_hang"), d_hao_hut: chg("hao_hut"),
      d_pct_cp: PP(old, cur, "pct_cp"), d_pct_xb_dt: PP(old, cur, "pct_xb_dt"), d_pct_nvl_dt: PP(old, cur, "pct_nvl_dt"),
      d_ty_le_huy: PP(old, cur, "ty_le_huy"), d_pct_hh_xb: PP(old, cur, "pct_hh_xb")
    }];
  }
});

dash.calc("so_sanh_cn", {
  inputs: ["cp", "dt"],
  fn: (cp, dt) => {
    if (!cp.length) return [];
    const ms = CA.months(cp), m = CA.pickMonth(cp), prev = ms[ms.indexOf(m) - 1];
    const R = ["pct_cp", "pct_nvl_dt", "ty_le_huy", "pct_hh_xb"];
    return ["TVD", "HHT", "KADO", ""].map((b) => {
      const s = CA.sums(cp, dt, m, b), o = prev ? CA.sums(cp, dt, prev, b) : null;
      const row = {chi_nhanh: b || "Toàn hệ thống", doanh_thu: s.doanh_thu, tong_chi_phi: s.tong_chi_phi};
      for (const k of R) { row[k] = s[k]; row["d_" + k] = PP(o, s, k); }
      return row;
    });
  }
});

dash.calc("xu_huong", {
  inputs: ["cp", "dt"],
  fn: (cp, dt) => {
    const out = [];
    for (const m of CA.months(cp)) {
      for (const b of ["", "TVD", "HHT", "KADO"]) {
        const s = CA.sums(cp, dt, m, b);
        out.push({thang: m, chi_nhanh: b || "Toàn hệ thống", pct_cp: s.pct_cp, pct_nvl_dt: s.pct_nvl_dt, pct_xb_dt: s.pct_xb_dt, ty_le_huy: s.ty_le_huy, pct_hh_xb: s.pct_hh_xb});
      }
    }
    return out;
  }
});

window.CA.metric = (r, k) => {
  const n = CA.num;
  if (k === "xuat_ban") return n(r.xuat_ban);
  if (k === "huy_hang") return n(r.huy_hang);
  if (k === "hao_hut") return -n(r.hao_hut);
  return n(r.xuat_ban) + n(r.huy_hang) - n(r.hao_hut);
};

dash.calc("theo_loai", {
  inputs: ["cp", "nvl"],
  fn: (cp, nvl) => {
    if (!cp.length) return [];
    const m = CA.pickMonth(cp), p = dash.params(), b = p.chi_nhanh || "", k = p.xem || "cp_nvl", item = p.nhom === "mat_hang", L = p.loai || "", acc = new Map();
    for (const r of (item ? nvl : cp)) {
      if (r.thang !== m || (b && r.chi_nhanh !== b) || (!item && r.nhom !== "nvl") || (item && L && r.phan_loai !== L)) continue;
      const key = item ? r.ten : r.phan_loai;
      acc.set(key, (acc.get(key) || 0) + CA.metric(r, k));
    }
    return Array.from(acc, ([phan_loai, chi_phi]) => ({phan_loai, chi_phi: Math.round(chi_phi)})).filter((r) => r.chi_phi > 0).sort((a, b) => b.chi_phi - a.chi_phi);
  }
});

dash.calc("theo_thang", {
  inputs: ["cp", "nvl"],
  fn: (cp, nvl) => {
    const p = dash.params(), b = p.chi_nhanh || "", L = p.loai || "", N = p.nvl || "", k = p.xem || "cp_nvl", acc = new Map();
    for (const r of (N ? nvl : cp)) {
      if ((!N && r.nhom !== "nvl") || (b && r.chi_nhanh !== b) || (N ? r.ten !== N : (L && r.phan_loai !== L))) continue;
      acc.set(r.thang, (acc.get(r.thang) || 0) + CA.metric(r, k));
    }
    return Array.from(acc, ([thang, gia_tri]) => ({thang, gia_tri: Math.round(gia_tri)})).sort((a, b) => a.thang < b.thang ? -1 : 1);
  }
});

dash.calc("top_nvl", {
  inputs: ["nvl", "cp"],
  fn: (nvl, cp) => {
    if (!nvl.length || !cp.length) return [];
    const m = CA.pickMonth(cp), p = dash.params(), b = p.chi_nhanh || "", k = p.xem || "cp_nvl", L = p.loai || "", acc = new Map();
    for (const r of nvl) {
      if (r.thang !== m || (b && r.chi_nhanh !== b) || (L && r.phan_loai !== L) || (p.nvl && r.ten !== p.nvl)) continue;
      const o = acc.get(r.ten) || {ten: r.ten, phan_loai: r.phan_loai, gia_tri: 0};
      o.gia_tri += CA.metric(r, k); acc.set(r.ten, o);
    }
    return Array.from(acc.values()).map((o) => ({...o, gia_tri: Math.round(o.gia_tri)})).filter((o) => o.gia_tri > 0).sort((a, b) => b.gia_tri - a.gia_tri);
  }
});

window.CA.NXT_F = ["ton_dau", "nhap", "xuat_ban", "huy", "hao_hut", "dau_ra", "ton_cuoi"];
window.CA.nxtSum = (rows, m, b, pre) => {
  const o = {}; for (const f of CA.NXT_F) o[f] = 0;
  for (const r of rows) { if (r.thang !== m || (b && r.chi_nhanh !== b)) continue; for (const f of CA.NXT_F) o[f] += CA.num(r[pre + f]); }
  return o;
};

dash.calc("nxt_tong", {
  inputs: ["nxt_src"],
  fn: (rows) => {
    if (!rows.length) return [];
    const m = CA.pickMonth(rows), o = CA.nxtSum(rows, m, dash.params().chi_nhanh || "", "gt_");
    for (const f of CA.NXT_F) o[f] = Math.round(o[f]);
    return [{thang: CA.monthLabel(m), ...o}];
  }
});

dash.calc("nxt", {
  inputs: ["nxt_src"],
  fn: (rows) => {
    if (!rows.length) return [];
    const p = dash.params(), m = CA.pickMonth(rows), b = p.chi_nhanh || "", pre = p.nxt_kieu === "gt" ? "gt_" : "sl_", acc = new Map();
    for (const r of rows) {
      if (r.thang !== m || (b && r.chi_nhanh !== b) || (p.nvl && r.ten !== p.nvl)) continue;
      let o = acc.get(r.ten);
      if (!o) { o = {ten: r.ten, phan_loai: r.phan_loai, dvt: pre === "gt_" ? "đ" : (r.dvt || "")}; for (const f of CA.NXT_F) o[f] = 0; acc.set(r.ten, o); }
      for (const f of CA.NXT_F) o[f] += CA.num(r[pre + f]);
    }
    return Array.from(acc.values()).map((o) => { for (const f of CA.NXT_F) o[f] = Math.round(o[f] * 100) / 100; return o; });
  }
});

window.CA.khoSums = (kho, m) => {
  const n = CA.num, s = {nhap_kho: 0, xuat_TVD: 0, xuat_HHT: 0, xuat_KADO: 0, xuat_Khac: 0, ton_dau: 0, ton_cuoi: 0, cl_duong: 0, cl_am: 0};
  for (const r of kho) {
    if (r.thang !== m) continue;
    s.nhap_kho += n(r.nhap_kho); s.xuat_TVD += n(r.xuat_TVD); s.xuat_HHT += n(r.xuat_HHT); s.xuat_KADO += n(r.xuat_KADO); s.xuat_Khac += n(r.xuat_Khac);
    s.ton_dau += n(r.ton_dau); s.ton_cuoi += n(r.ton_cuoi); s.cl_duong += n(r.chenh_lech_duong); s.cl_am += n(r.chenh_lech_am);
  }
  s.xuat_kho = s.xuat_TVD + s.xuat_HHT + s.xuat_KADO + s.xuat_Khac;
  return s;
};

dash.calc("kho_kpi", {
  inputs: ["kho"],
  fn: (kho) => {
    if (!kho.length) return [];
    const ms = CA.months(kho), m = CA.pickMonth(kho), prev = ms[ms.indexOf(m) - 1];
    const cur = CA.khoSums(kho, m), old = prev ? CA.khoSums(kho, prev) : null;
    const chg = (k) => (old && old[k]) ? (cur[k] - old[k]) / Math.abs(old[k]) : null;
    return [{thang: CA.monthLabel(m), ...cur, d_nhap_kho: chg("nhap_kho"), d_xuat_kho: chg("xuat_kho"),
      d_ton_cuoi: cur.ton_dau ? (cur.ton_cuoi - cur.ton_dau) / cur.ton_dau : null}];
  }
});

dash.calc("kho_xu_huong", {
  inputs: ["kho"],
  fn: (kho) => CA.months(kho).map((m) => { const s = CA.khoSums(kho, m); return {thang: m, nhap_kho: s.nhap_kho, xuat_kho: s.xuat_kho}; })
});

window.CA.khoKey = () => ({xuat: ["sl_xuat", "gt_xuat"], nhap: ["sl_nhap", "gt_nhap"], ton: ["sl_ton_cuoi", "gt_ton_cuoi"], chenh_lech: ["sl_chenh_lech", "gt_chenh_lech"]})[dash.params().kho_xem || "xuat"] || ["sl_xuat", "gt_xuat"];

dash.calc("kho_loai", {
  inputs: ["kho_nvl"],
  fn: (khoNvl) => {
    if (!khoNvl.length) return [];
    const p = dash.params(), m = CA.pickMonth(khoNvl), [, gk] = CA.khoKey(), item = p.kho_nhom === "mat_hang", L = p.kho_loai || "", acc = new Map();
    for (const r of khoNvl) {
      if (r.thang !== m || (item && L && r.phan_loai !== L)) continue;
      const key = item ? r.ten : r.phan_loai;
      acc.set(key, (acc.get(key) || 0) + Math.abs(CA.num(r[gk])));
    }
    return Array.from(acc, ([phan_loai, chi_phi]) => ({phan_loai, chi_phi: Math.round(chi_phi)})).filter((r) => r.chi_phi).sort((a, b) => b.chi_phi - a.chi_phi);
  }
});

dash.calc("kho_bang", {
  inputs: ["kho_nvl"],
  fn: (khoNvl) => {
    if (!khoNvl.length) return [];
    const p = dash.params(), m = CA.pickMonth(khoNvl), [sk, gk] = CA.khoKey(), L = p.kho_loai || "", acc = new Map();
    for (const r of khoNvl) {
      if (r.thang !== m || (L && r.phan_loai !== L) || (p.nvl && r.ten !== p.nvl)) continue;
      const o = acc.get(r.ten) || {ten: r.ten, phan_loai: r.phan_loai, don_vi: r.don_vi || "", so_luong: 0, gia_tri: 0};
      o.so_luong += CA.num(r[sk]); o.gia_tri += CA.num(r[gk]); acc.set(r.ten, o);
    }
    return Array.from(acc.values()).filter((o) => o.gia_tri).map((o) => ({...o, so_luong: Math.round(o.so_luong * 100) / 100, gia_tri: Math.round(o.gia_tri)}))
      .sort((a, b) => Math.abs(b.gia_tri) - Math.abs(a.gia_tri));
  }
});
