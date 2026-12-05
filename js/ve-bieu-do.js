const PCT_FIELDS = ["pct_cp", "ty_le_huy", "pct_xb_dt", "pct_nvl_dt", "pct_hh_xb"];
const FP1 = d3.formatLocale({decimal: ",", thousands: ".", grouping: [3], currency: ["", ""]});
const msgRow = (tb, cols, t) => { const tr = document.createElement("tr"); const td = document.createElement("td"); td.colSpan = cols; td.textContent = t; tr.append(td); tb.append(tr); };

dash.draw("kpi", (el) => {
  const k = dash.data(el.dataset.source || "kpi"), f = el.dataset.field;
  const row = k.data && k.data[0];
  if (!row) { el.textContent = "—"; return; }
  const v = row[f];
  el.textContent = f === "thang" ? v : PCT_FIELDS.includes(f) ? CA.pct(v) : CA.short(v);
});

dash.draw("delta", (el) => {
  const k = dash.data(el.dataset.source || "kpi"), f = el.dataset.field;
  el.classList.remove("ca-good", "ca-bad");
  const row = k.data && k.data[0];
  const v = row ? row[f] : null;
  if (v == null || isNaN(v)) { el.textContent = "—"; return; }
  const pts = f.startsWith("d_pct") || f === "d_ty_le_huy";
  el.textContent = pts ? (v >= 0 ? "+" : "−") + FP1.format(".1f")(Math.abs(v) * 100) + " điểm %"
                       : (v >= 0 ? "▲ +" : "▼ −") + CA.pct(Math.abs(v)).replace("%", "") + "%";
  const g = el.dataset.good;
  if ((g === "up" || g === "down") && Math.abs(v) > 1e-9) el.classList.add(((g === "up") ? v > 0 : v < 0) ? "ca-good" : "ca-bad");
});

dash.draw("thang", (sel) => {
  const c = dash.data("cp"), ms = CA.months(c.data);
  sel.replaceChildren(...ms.slice().reverse().map((m) => new Option("Tháng " + (+m.slice(5, 7)) + "/" + m.slice(0, 4), m)));
  if (ms.length) sel.value = CA.pickMonth(c.data);
  sel.onchange = () => dash.setParams({thang: sel.value});
});

document.querySelectorAll("#sel-cn").forEach((s) => s.addEventListener("change", () => dash.setParams({chi_nhanh: s.value || ""})));
document.querySelectorAll("[data-xem]").forEach((b) => b.addEventListener("click", () => dash.setParams({xem: b.dataset.xem})));
document.querySelectorAll("[data-nhom]").forEach((b) => b.addEventListener("click", () => dash.setParams({[b.dataset.nhomparam]: b.dataset.nhom})));
document.querySelectorAll("[data-tyle]").forEach((b) => b.addEventListener("click", () => dash.setParams({ty_le: b.dataset.tyle})));
document.querySelectorAll("[data-nxt]").forEach((b) => b.addEventListener("click", () => dash.setParams({nxt_kieu: b.dataset.nxt})));
document.querySelectorAll("[data-khoxem]").forEach((b) => b.addEventListener("click", () => dash.setParams({kho_xem: b.dataset.khoxem})));
dash.onData(() => {
  const p = dash.params();
  const press = (sel, fn) => document.querySelectorAll(sel).forEach((b) => b.setAttribute("aria-pressed", String(fn(b))));
  document.querySelectorAll("#sel-cn").forEach((s) => { if (document.activeElement !== s) s.value = p.chi_nhanh || ""; });
  press("[data-xem]", (b) => (p.xem || "cp_nvl") === b.dataset.xem);
  press("[data-nhom]", (b) => (p[b.dataset.nhomparam] || "loai") === b.dataset.nhom);
  press("[data-tyle]", (b) => (p.ty_le || "pct_cp") === b.dataset.tyle);
  press("[data-nxt]", (b) => (p.nxt_kieu === "gt" ? "gt" : "sl") === b.dataset.nxt);
  press("[data-khoxem]", (b) => (p.kho_xem || "xuat") === b.dataset.khoxem);
});

const LP = (el) => {
  const kho = el.dataset.draw === "kholoai", item = (dash.params()[kho ? "kho_nhom" : "nhom"] || "loai") === "mat_hang";
  return item ? "nvl" : (kho ? "kho_loai" : "loai");
};
const selL = (el) => dash.params()[LP(el)] || "";
const pickL = (el, v) => dash.setParams({[LP(el)]: selL(el) === v ? "" : v});

window.CA.sortState = {top: {k: "gia_tri", dir: -1}, khobang: {k: "gia_tri", dir: -1}, nxtbang: {k: "ten", dir: 1}};
window.CA.view = (name, rows) => {
  const norm = (t) => String(t == null ? "" : t).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
  const q = norm(Array.from(document.querySelectorAll(`[data-search="${name}"]`)).map((i) => i.value.trim()).find(Boolean) || "");
  const s = CA.sortState[name];
  const out = q ? rows.filter((r) => norm(r.ten).includes(q) || norm(r.phan_loai).includes(q)) : rows.slice();
  out.sort((a, b) => { const va = a[s.k], vb = b[s.k]; return (typeof va === "number" && typeof vb === "number") ? (va - vb) * s.dir : String(va || "").localeCompare(String(vb || ""), "vi") * s.dir; });
  return out;
};
document.querySelectorAll("[data-search]").forEach((i) => i.addEventListener("input", () => dash.draw(i.dataset.search)));
document.querySelectorAll("table[data-sortfor] th[data-field]").forEach((th) => th.addEventListener("click", () => {
  const t = th.closest("table"), name = t.dataset.sortfor, s = CA.sortState[name], k = th.dataset.field;
  s.dir = s.k === k ? -s.dir : (["ten", "phan_loai", "don_vi", "dvt"].includes(k) ? 1 : -1); s.k = k;
  t.querySelectorAll("th").forEach((h) => h.setAttribute("aria-sort", h === th ? (s.dir > 0 ? "ascending" : "descending") : "none"));
  dash.draw(name);
}));

dash.draw("chiploai", (el) => {
  const P = el.dataset.param, v = dash.params()[P] || "";
  el.replaceChildren();
  if (!v) return;
  const lab = el.dataset.label || "Loại";
  const b = document.createElement("button"); b.type = "button"; b.className = "ca-chipbtn";
  b.textContent = lab + ": " + v + "  ✕";
  b.setAttribute("aria-label", "Bỏ lọc " + lab.toLowerCase() + " " + v);
  b.onclick = () => dash.setParams({[P]: ""}); el.append(b);
});

dash.draw("nvlsel", (sel) => {
  const d = dash.data("nvl"), p = dash.params(), L = p.loai || "";
  const names = Array.from(new Set(d.data.filter((r) => !L || r.phan_loai === L).map((r) => r.ten))).sort((a, b) => a.localeCompare(b, "vi"));
  if (p.nvl && !names.includes(p.nvl)) names.unshift(p.nvl);
  sel.replaceChildren(new Option("Tất cả nguyên liệu", ""), ...names.map((n) => new Option(n, n)));
  sel.value = p.nvl || "";
  sel.onchange = () => dash.setParams({nvl: sel.value || ""});
});

const TYLE_TEN = {pct_cp: "Tổng chi phí / Doanh thu", pct_nvl_dt: "Chi phí NVL / Doanh thu", pct_xb_dt: "Xuất bán / Doanh thu", ty_le_huy: "Hủy hàng / Xuất bán", pct_hh_xb: "Hao hụt / Xuất bán"};
const XEM_TEN = {cp_nvl: "Chi phí NVL", xuat_ban: "Xuất bán", huy_hang: "Hủy hàng", hao_hut: "Hao hụt (thiếu)"};
dash.draw("tyleten", (el) => { el.textContent = TYLE_TEN[dash.params().ty_le || "pct_cp"] || TYLE_TEN.pct_cp; });
dash.draw("xemten", (el) => { el.textContent = XEM_TEN[dash.params().xem || "cp_nvl"] || "Chi phí NVL"; });
dash.draw("nvlten", (el) => { const n = dash.params().nvl || ""; el.textContent = n ? " – " + n : ""; });

dash.draw("sosanh", (tb) => {
  const d = dash.data("so_sanh_cn");
  tb.replaceChildren();
  if (!d.data.length) { msgRow(tb, 7, "Không có dữ liệu."); return; }
  const R = ["pct_cp", "pct_nvl_dt", "ty_le_huy", "pct_hh_xb"], br = d.data.filter((r) => r.chi_nhanh !== "Toàn hệ thống");
  const hi = {}, lo = {};
  for (const k of R) { const v = br.map((r) => r[k]).filter((x) => x != null); if (v.length > 1) { hi[k] = Math.max(...v); lo[k] = Math.min(...v); } }
  const selB = dash.params().chi_nhanh || "";
  for (const r of d.data) {
    const total = r.chi_nhanh === "Toàn hệ thống";
    const tr = document.createElement("tr");
    if (total) { tr.style.fontWeight = "600"; }
    else {
      tr.style.cursor = "pointer"; tr.title = "Bấm để xem riêng chi nhánh này";
      if (selB === r.chi_nhanh) tr.style.outline = "1px solid var(--ca-gold)";
      tr.onclick = () => dash.setParams({chi_nhanh: selB === r.chi_nhanh ? "" : r.chi_nhanh});
    }
    const name = document.createElement("td"); name.textContent = r.chi_nhanh; tr.append(name);
    for (const k of ["doanh_thu", "tong_chi_phi"]) { const td = document.createElement("td"); td.className = "r"; td.textContent = CA.short(r[k]); tr.append(td); }
    for (const k of R) {
      const td = document.createElement("td"); td.className = "r";
      const v = document.createElement("div"); v.textContent = CA.pct(r[k]);
      if (!total && hi[k] != null && hi[k] !== lo[k]) {
        if (r[k] === hi[k]) { v.classList.add("ca-bad"); v.textContent = "⚠ " + v.textContent; v.style.fontWeight = "600"; }
        else if (r[k] === lo[k]) v.classList.add("ca-good");
      }
      const dd = document.createElement("div"); dd.style.fontSize = "11px"; dd.style.color = "var(--ca-cream-2)";
      const x = r["d_" + k]; dd.textContent = x == null ? "" : (x >= 0 ? "+" : "−") + FP1.format(".1f")(Math.abs(x) * 100) + " điểm";
      td.append(v, dd); tr.append(td);
    }
    tb.append(tr);
  }
});

const SERIES = ["Toàn hệ thống", "TVD", "HHT", "KADO"];
dash.draw("trendlegend", (el) => {
  el.replaceChildren(...SERIES.map((s, i) => {
    const span = document.createElement("span"); const dot = document.createElement("i");
    dot.style.background = CA.colors[i]; span.append(dot, document.createTextNode(s)); return span;
  }));
});

const nearest = (months, x, px) => { let best = months[0], bd = Infinity; for (const mo of months) { const dd = Math.abs(x(mo) - px); if (dd < bd) { bd = dd; best = mo; } } return best; };

dash.draw("trend", (el) => {
  const d = dash.data("xu_huong");
  el.replaceChildren();
  if (!d.data.length) { el.textContent = "—"; return; }
  const sel = CA.pickMonth(dash.data("cp").data);
  const curB = dash.params().chi_nhanh || "Toàn hệ thống";
  const W = el.clientWidth || 600, H = 280, m = {t: 16, r: 16, b: 28, l: 48};
  const months = Array.from(new Set(d.data.map((r) => r.thang))).sort();
  const x = d3.scalePoint().domain(months).range([m.l, W - m.r]).padding(0.3);
  const TF = dash.params().ty_le || "pct_cp";
  const ok = d.data.filter((r) => r[TF] != null && !isNaN(r[TF]));
  if (!ok.length) { el.textContent = "Không có dữ liệu cho tỷ lệ này."; return; }
  const ext = d3.extent(ok, (r) => r[TF]), pad = Math.max((ext[1] - ext[0]) * 0.2, 0.005);
  const y = d3.scaleLinear().domain([Math.max(0, ext[0] - pad), ext[1] + pad]).nice().range([H - m.b, m.t]);
  const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H).attr("role", "img").attr("aria-label", "Biểu đồ đường tỷ lệ theo tháng của từng chi nhánh");
  svg.append("g").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickFormat((v) => "T" + (+v.slice(5, 7))).tickSizeOuter(0)).call((g) => g.select(".domain").style("stroke", "var(--cds-chart-axis)")).call((g) => g.selectAll("line").style("stroke", "var(--cds-chart-axis)"));
  svg.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => String(Math.round(v * 1000) / 10).replace(".", ",") + "%").tickSize(-(W - m.l - m.r))).call((g) => g.select(".domain").remove()).call((g) => g.selectAll("line").style("stroke", "var(--cds-chart-grid)"));
  if (sel && months.includes(sel)) svg.append("line").attr("x1", x(sel)).attr("x2", x(sel)).attr("y1", m.t).attr("y2", H - m.b).style("stroke", "var(--cds-chart-reference)").style("stroke-dasharray", "3 3");
  SERIES.forEach((s, i) => {
    const rows = ok.filter((r) => r.chi_nhanh === s).sort((a, b) => a.thang < b.thang ? -1 : 1);
    const on = s === curB;
    svg.append("path").datum(rows).attr("fill", "none").style("stroke", CA.colors[i]).attr("stroke-width", on ? 3 : 1.5).attr("opacity", on ? 1 : 0.55)
      .attr("d", d3.line().x((r) => x(r.thang)).y((r) => y(r[TF])));
    svg.append("g").selectAll("circle").data(rows).join("circle").attr("cx", (r) => x(r.thang)).attr("cy", (r) => y(r[TF])).attr("r", on ? 3.5 : 2.5).style("fill", CA.colors[i]).attr("opacity", on ? 1 : 0.6);
  });
  const tip = d3.select(el).append("div").attr("class", "ca-tip").style("display", "none");
  svg.append("rect").attr("x", m.l).attr("y", m.t).attr("width", W - m.l - m.r).attr("height", H - m.t - m.b).attr("fill", "transparent").style("cursor", "pointer")
    .on("pointermove", (ev) => {
      const best = nearest(months, x, d3.pointer(ev)[0]);
      const rows = SERIES.map((s) => ok.find((r) => r.thang === best && r.chi_nhanh === s)).filter(Boolean);
      tip.style("display", null).html("");
      tip.append("div").style("font-weight", "600").text("Tháng " + (+best.slice(5, 7)) + "/" + best.slice(0, 4));
      rows.forEach((r) => tip.append("div").text(r.chi_nhanh + ": " + CA.pct(r[TF])));
      const tw = tip.node().offsetWidth; let left = x(best) + 12; if (left + tw > W) left = x(best) - tw - 12;
      tip.style("left", Math.max(0, left) + "px").style("top", m.t + "px");
    })
    .on("pointerleave", () => tip.style("display", "none"))
    .on("click", (ev) => dash.setParams({thang: nearest(months, x, d3.pointer(ev)[0])}));
});

dash.draw("metrictrend", (el) => {
  const d = dash.data("theo_thang");
  el.replaceChildren();
  if (!d.data.length) { el.textContent = "Không có dữ liệu cho lựa chọn này."; return; }
  const sel = CA.pickMonth(dash.data("cp").data);
  const rows = d.data, W = el.clientWidth || 600, H = 260, m = {t: 20, r: 12, b: 28, l: 52};
  const x = d3.scaleBand().domain(rows.map((r) => r.thang)).range([m.l, W - m.r]).padding(0.25);
  const y = d3.scaleLinear().domain([Math.min(0, d3.min(rows, (r) => r.gia_tri)), d3.max(rows, (r) => r.gia_tri) || 1]).nice().range([H - m.b, m.t]);
  const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H).attr("role", "img").attr("aria-label", "Biểu đồ cột chỉ số đang chọn theo tháng");
  svg.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => Math.round(v / 1e6) + " tr").tickSize(-(W - m.l - m.r))).call((g) => g.select(".domain").remove()).call((g) => g.selectAll("line").style("stroke", "var(--cds-chart-grid)"));
  svg.append("g").attr("transform", `translate(0,${y(0)})`).call(d3.axisBottom(x).tickFormat((v) => "T" + (+v.slice(5, 7))).tickSizeOuter(0)).call((g) => g.select(".domain").style("stroke", "var(--cds-chart-axis)")).call((g) => g.selectAll("line").remove());
  const tip = d3.select(el).append("div").attr("class", "ca-tip").style("display", "none");
  const ten = XEM_TEN[dash.params().xem || "cp_nvl"] || "Chi phí NVL";
  svg.append("g").selectAll("rect").data(rows).join("rect")
    .attr("x", (r) => x(r.thang)).attr("width", x.bandwidth()).attr("y", (r) => y(Math.max(0, r.gia_tri))).attr("height", (r) => Math.abs(y(r.gia_tri) - y(0))).attr("rx", 2)
    .style("fill", CA.colors[0]).style("cursor", "pointer").attr("opacity", (r) => !sel || r.thang === sel ? 1 : 0.45)
    .on("click", (ev, r) => dash.setParams({thang: r.thang}))
    .on("pointermove", (ev, r) => {
      const [px, py] = d3.pointer(ev, el);
      tip.style("display", null).html("");
      tip.append("div").style("font-weight", "600").text("Tháng " + (+r.thang.slice(5, 7)) + "/" + r.thang.slice(0, 4));
      tip.append("div").text(ten + ": " + CA.full(r.gia_tri) + " đ");
      const tw = tip.node().offsetWidth; tip.style("left", Math.max(0, Math.min(px + 12, W - tw)) + "px").style("top", (py + 12) + "px");
    })
    .on("pointerleave", () => tip.style("display", "none"));
  if (W > 420) svg.append("g").attr("class", "ca-axis").selectAll("text").data(rows).join("text").attr("x", (r) => x(r.thang) + x.bandwidth() / 2).attr("y", (r) => y(Math.max(0, r.gia_tri)) - 4).attr("text-anchor", "middle").text((r) => CA.short(r.gia_tri).replace(" tr", ""));
});

function hbar(el, source, label) {
  const d = dash.data(source);
  el.replaceChildren();
  if (!d.data.length) { el.textContent = "Không có dữ liệu cho lựa chọn này."; el.style.maxHeight = ""; return; }
  const rows = d.data, W = el.clientWidth || 400, bh = 24, lbl = (s) => String(s).length > 30 ? String(s).slice(0, 29) + "…" : String(s);
  const m = {t: 4, r: 70, b: 4, l: Math.min(Math.max(96, d3.max(rows, (r) => lbl(r.phan_loai).length) * 7 + 14), Math.max(96, W * 0.45))};
  el.style.maxHeight = rows.length > 20 ? "560px" : ""; el.style.overflowY = rows.length > 20 ? "auto" : "";
  const H = m.t + m.b + rows.length * bh, total = d3.sum(rows, (r) => r.chi_phi);
  const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.chi_phi)]).range([m.l, Math.max(m.l + 40, W - m.r)]);
  const y = d3.scaleBand().domain(rows.map((r) => r.phan_loai)).range([m.t, H - m.b]).padding(0.25);
  const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H).attr("role", "img").attr("aria-label", label);
  svg.append("g").attr("class", "ca-axis").selectAll("text").data(rows).join("text").attr("x", m.l - 8).attr("y", (r) => y(r.phan_loai) + y.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end").text((r) => lbl(r.phan_loai));
  const tip = d3.select(el).append("div").attr("class", "ca-tip").style("display", "none");
  svg.append("g").selectAll("rect").data(rows).join("rect").attr("x", m.l).attr("y", (r) => y(r.phan_loai)).attr("height", y.bandwidth()).attr("width", (r) => Math.max(1, x(r.chi_phi) - m.l)).attr("rx", 2).style("fill", CA.colors[0]).style("cursor", "pointer")
    .attr("opacity", (r) => !selL(el) || selL(el) === r.phan_loai ? 1 : 0.35)
    .on("click", (ev, r) => pickL(el, r.phan_loai))
    .on("pointermove", (ev, r) => {
      const [px, py] = d3.pointer(ev, el);
      tip.style("display", null).html("");
      tip.append("div").style("font-weight", "600").text(r.phan_loai);
      tip.append("div").text(CA.full(r.chi_phi) + " đ (" + CA.pct(r.chi_phi / total) + ")");
      const tw = tip.node().offsetWidth; tip.style("left", Math.max(0, Math.min(px + 12, W - tw)) + "px").style("top", (py + 12 + el.scrollTop) + "px");
    })
    .on("pointerleave", () => tip.style("display", "none"));
  svg.append("g").attr("class", "ca-axis").selectAll("text").data(rows).join("text").attr("x", (r) => x(r.chi_phi) + 6).attr("y", (r) => y(r.phan_loai) + y.bandwidth() / 2).attr("dy", "0.35em").text((r) => CA.short(r.chi_phi));
}
dash.draw("loai", (el) => hbar(el, "theo_loai", "Biểu đồ cột ngang theo loại hoặc mặt hàng"));
dash.draw("kholoai", (el) => hbar(el, "kho_loai", "Biểu đồ cột ngang giá trị kho tổng theo loại hoặc mặt hàng"));

dash.draw("top", (tb) => {
  const d = dash.data("top_nvl");
  tb.replaceChildren();
  const rows = CA.view("top", d.data);
  if (!rows.length) { msgRow(tb, 3, "Không có dữ liệu cho lựa chọn này."); return; }
  const selN = dash.params().nvl || "";
  for (const r of rows) {
    const tr = document.createElement("tr");
    tr.style.cursor = "pointer"; tr.title = "Bấm để xem riêng nguyên liệu này";
    if (selN === r.ten) tr.style.outline = "1px solid var(--ca-gold)";
    tr.onclick = () => dash.setParams({nvl: selN === r.ten ? "" : r.ten});
    const a = document.createElement("td"); a.textContent = r.ten;
    const b = document.createElement("td"); b.textContent = r.phan_loai;
    const c = document.createElement("td"); c.className = "r"; c.textContent = CA.full(r.gia_tri);
    tr.append(a, b, c); tb.append(tr);
  }
});

dash.draw("nxtbang", (tb) => {
  const d = dash.data("nxt");
  tb.replaceChildren();
  const rows = CA.view("nxtbang", d.data);
  if (!rows.length) { msgRow(tb, 10, "Không có dữ liệu cho lựa chọn này."); return; }
  const gt = dash.params().nxt_kieu === "gt", fq = FP1.format(",~f");
  for (const r of rows) {
    const tr = document.createElement("tr");
    for (const t of [r.ten, r.phan_loai, r.dvt]) { const td = document.createElement("td"); td.textContent = t; tr.append(td); }
    for (const f of CA.NXT_F) {
      const td = document.createElement("td"); td.className = "r"; td.textContent = gt ? CA.full(r[f]) : fq(r[f]);
      if (f === "dau_ra" || f === "ton_cuoi") td.style.fontWeight = "600";
      tr.append(td);
    }
    tb.append(tr);
  }
});

dash.draw("khoswatch", (el) => { el.style.background = CA.colors[0]; });

dash.draw("khotrend", (el) => {
  const d = dash.data("kho_xu_huong");
  el.replaceChildren();
  if (!d.data.length) { el.textContent = "—"; return; }
  const sel = CA.pickMonth(dash.data("kho").data);
  const rows = d.data, W = el.clientWidth || 600, H = 280, m = {t: 16, r: 12, b: 28, l: 52};
  const x0 = d3.scaleBand().domain(rows.map((r) => r.thang)).range([m.l, W - m.r]).padding(0.25);
  const x1 = d3.scaleBand().domain(["nhap_kho", "xuat_kho"]).range([0, x0.bandwidth()]).padding(0.08);
  const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(r.nhap_kho, r.xuat_kho))]).nice().range([H - m.b, m.t]);
  const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H).attr("role", "img").attr("aria-label", "Biểu đồ cột nhập kho và xuất kho cho chi nhánh theo tháng");
  svg.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => Math.round(v / 1e6) + " tr").tickSize(-(W - m.l - m.r))).call((g) => g.select(".domain").remove()).call((g) => g.selectAll("line").style("stroke", "var(--cds-chart-grid)"));
  svg.append("g").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x0).tickFormat((v) => "T" + (+v.slice(5, 7))).tickSizeOuter(0)).call((g) => g.select(".domain").style("stroke", "var(--cds-chart-axis)")).call((g) => g.selectAll("line").remove());
  const fill = {nhap_kho: "var(--cds-chart-muted)", xuat_kho: CA.colors[0]};
  const tip = d3.select(el).append("div").attr("class", "ca-tip").style("display", "none");
  svg.append("g").selectAll("g").data(rows).join("g").attr("transform", (r) => `translate(${x0(r.thang)},0)`).attr("opacity", (r) => !sel || r.thang === sel ? 1 : 0.55)
    .selectAll("rect").data((r) => ["nhap_kho", "xuat_kho"].map((k) => ({k, v: r[k]}))).join("rect")
    .attr("x", (o) => x1(o.k)).attr("width", x1.bandwidth()).attr("y", (o) => y(o.v)).attr("height", (o) => y(0) - y(o.v)).attr("rx", 2).style("fill", (o) => fill[o.k]);
  const pick = (px) => rows.find((q) => px >= x0(q.thang) - x0.step() * x0.paddingInner() / 2 && px <= x0(q.thang) + x0.bandwidth() + x0.step() * x0.paddingInner() / 2);
  svg.append("rect").attr("x", m.l).attr("y", m.t).attr("width", W - m.l - m.r).attr("height", H - m.t - m.b).attr("fill", "transparent").style("cursor", "pointer")
    .on("pointermove", (ev) => {
      const r = pick(d3.pointer(ev)[0]) || rows[rows.length - 1];
      tip.style("display", null).html("");
      tip.append("div").style("font-weight", "600").text("Tháng " + (+r.thang.slice(5, 7)) + "/" + r.thang.slice(0, 4));
      tip.append("div").text("Nhập kho: " + CA.full(r.nhap_kho) + " đ");
      tip.append("div").text("Xuất cho chi nhánh: " + CA.full(r.xuat_kho) + " đ");
      const tw = tip.node().offsetWidth; let left = x0(r.thang) + x0.bandwidth() + 8; if (left + tw > W) left = x0(r.thang) - tw - 8;
      tip.style("left", Math.max(0, left) + "px").style("top", m.t + "px");
    })
    .on("pointerleave", () => tip.style("display", "none"))
    .on("click", (ev) => { const r = pick(d3.pointer(ev)[0]); if (r) dash.setParams({thang: r.thang}); });
});

dash.draw("khobang", (tb) => {
  const d = dash.data("kho_bang");
  tb.replaceChildren();
  const rows = CA.view("khobang", d.data);
  if (!rows.length) { msgRow(tb, 5, "Không có dữ liệu cho lựa chọn này."); return; }
  const fq = FP1.format(",~f");
  for (const r of rows) {
    const tr = document.createElement("tr");
    const cells = [[r.ten], [r.phan_loai], [fq(r.so_luong), "r"], [r.don_vi], [CA.full(r.gia_tri), "r"]];
    for (const [t, c] of cells) { const td = document.createElement("td"); td.textContent = t == null ? "" : t; if (c) td.className = c; tr.append(td); }
    if (r.gia_tri < 0) tr.lastChild.classList.add("ca-bad");
    tb.append(tr);
  }
});

function showPage(id) {
  document.querySelectorAll(".ca-page").forEach((s) => { s.hidden = s.id !== id; });
  document.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tab === id)));
  document.querySelectorAll("#loc-cn").forEach((l) => { l.hidden = id === "trang-kho"; });
  document.querySelectorAll("#lead-cn").forEach((l) => { l.hidden = id !== "trang-chi-nhanh"; });
  dash.setLink(id);
}
document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => showPage(b.dataset.tab)));
if (location.hash === "#trang-kho" || location.hash === "#trang-nxt") showPage(location.hash.slice(1));
document.querySelectorAll("#ngay-cap-nhat").forEach((e) => { e.textContent = window.CA_UPDATED || "—"; });
dash._render();
