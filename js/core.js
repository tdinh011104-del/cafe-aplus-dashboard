// Bộ chạy nhỏ thay cho nền tảng dashboard: giữ bộ lọc, tính toán và vẽ lại khi đổi lựa chọn.
(function () {
  const RAW = window.CA_RAW || {};
  const DATA = {};
  for (const [k, v] of Object.entries(RAW)) DATA[k] = v.r.map((row) => Object.fromEntries(v.c.map((col, i) => [col, row[i]])));
  const calcs = {}, draws = {}, onDatas = [];
  let params = {thang: "", chi_nhanh: "", nvl: "", xem: "cp_nvl", nhom: "loai", loai: "", kho_nhom: "loai", kho_loai: "", kho_xem: "xuat", nxt_kieu: "sl", ty_le: "pct_cp"};
  let cache = {};
  function data(id) {
    if (DATA[id]) return {status: "ok", data: DATA[id]};
    const c = calcs[id];
    if (!c) return {status: "missing", data: []};
    if (!(id in cache)) {
      try { cache[id] = c.fn(...c.inputs.map((i) => data(i).data)); }
      catch (e) { console.error(id, e); cache[id] = []; }
    }
    return {status: "ok", data: cache[id]};
  }
  function runDraw(name) {
    const fn = draws[name];
    if (!fn) return;
    document.querySelectorAll(`[data-draw="${name}"]`).forEach((el) => {
      if (el.closest("[hidden]")) return;
      try { fn(el); } catch (e) { console.error(name, e); }
    });
  }
  function render() {
    cache = {};
    onDatas.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    Object.keys(draws).forEach(runDraw);
  }
  window.dash = {
    data,
    calc: (id, o) => { calcs[id] = o; },
    params: () => params,
    setParams: (o) => { params = {...params, ...o}; render(); },
    resetParams: () => {},
    draw: (name, fn) => { if (fn === undefined) runDraw(name); else draws[name] = fn; },
    onData: (fn) => { onDatas.push(fn); },
    setLink: (id) => { try { history.replaceState(null, "", "#" + id); } catch (e) {} render(); },
    _render: render,
    colors: []
  };
  let t;
  window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(render, 150); });
})();
