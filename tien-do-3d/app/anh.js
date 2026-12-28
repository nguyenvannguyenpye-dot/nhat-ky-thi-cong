// Ảnh hiện trường: file đề nghị ANH-*.json do Claude lập từ ảnh chụp hằng ngày. Chỉ số đã được người dùng duyệt mới đổi mô hình.
// File: { loai: "anh-tien-do", hm, ngay, luc, muc: [{ ma, deNghi, khoang, file, tin, ly, anh, el }], xn: [{ el, k, nd, uoc, anh }], nhip: [{ el, id, cao, khoa, anh }], ghi: [chữ], anh: [{ ten, gio, kv, el: [id khối], data }] }
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.Anh = f(); })(typeof self !== "undefined" ? self : this, function () {
  const NGAY = /^\d{4}-\d{2}-\d{2}$/, day = s => Math.round(Date.parse(s + "T00:00:00Z") / 864e5), so = x => typeof x === "number" && x >= 0 && x <= 1, eq = (a, b) => Math.abs(a - b) < 5e-4;
  const ok = f => !!(f && f.loai === "anh-tien-do" && /^HM\d+[A-Z]?$/.test(f.hm) && NGAY.test(f.ngay) && !isNaN(day(f.ngay)) && Array.isArray(f.muc) && f.muc.every(m => m && typeof m.ma === "string" && so(m.deNghi)) && (f.nhip == null || (Array.isArray(f.nhip) && f.nhip.every(x => x && typeof x.el === "string" && typeof x.id === "string" && typeof x.cao === "number" && x.cao >= 0 && x.cao < 20))) && (f.xn || []).every(x => x && typeof x.el === "string" && typeof x.k === "string") && Array.isArray(f.anh) && f.anh.every(a => a && (a.data == null || /^data:image\/(jpeg|png);base64,/.test(a.data))));
  // Đưa số đã duyệt vào danh sách công tác. t.pf: số trong file tiến độ. Số duyệt chỉ thay số trong file khi ô % của file vẫn như lúc duyệt; file ghi số mới thì theo file.
  function ap(tasks, hist, db) {
    const H = hist.map(x => ({ d: x.d, pct: Object.assign({}, x.pct) })), D = ((db && db.duyet) || []).filter(a => a.p != null).slice().sort((a, b) => a.d - b.d);
    for (const t of tasks) {
      if (t.pf == null) t.pf = t.p; t.p = t.pf; delete t.anh; const L = D.filter(a => a.ma === t.code && (eq(a.file, t.pf) || a.p <= t.pf + 5e-4)); if (!L.length) continue;
      const theo = (d, v) => { let r = v; for (const a of L) if (a.d <= d && eq(a.file, v)) r = a.p; return r; };
      for (const x of H) if (x.pct[t.code] != null) x.pct[t.code] = theo(x.d, x.pct[t.code]);
      for (const a of L) { let x = H.find(h => h.d === a.d); if (!x) H.push(x = { d: a.d, pct: {} }); if (x.pct[t.code] == null) x.pct[t.code] = a.p; if (eq(a.file, t.pf)) { t.p = a.p; t.anh = a; } }
    }
    return H.sort((a, b) => a.d - b.d);
  }
  // Việc tháo dỡ đã xác nhận: danh sách kèm mô hình rồi tới danh sách người dùng, mục sau thay mục trước
  function xacNhan(goc, db) {
    const L = [...(goc || []), ...((db && db.xn) || [])], M = new Map(); for (const x of L) M.set(x.el + "|" + x.k, x.huy ? null : { d: typeof x.d === "string" ? day(x.d) : x.d, uoc: !!x.uoc, nd: x.nd || "" });
    return (el, k) => M.get(el + "|" + k) || null;
  }
  // Mục còn chờ duyệt: mỗi mã lấy đề nghị mới nhất, bỏ mục đã duyệt, đã bỏ qua hoặc file tiến độ đã ghi bằng hay cao hơn
  function cho(files, tasks, db, xn, get) {
    const by = new Map(tasks.map(t => [t.code, t])), D = (db && db.duyet) || [], F = files.slice().sort((a, b) => a.ngay < b.ngay ? 1 : -1), thay = new Set(), muc = [], thao = [], nhip = [];
    for (const f of F) {
      const d = day(f.ngay);
      for (const m of f.muc) { const t = by.get(m.ma); if (!t || thay.has(m.ma)) continue; thay.add(m.ma); if (D.some(a => a.ma === m.ma && a.d >= d) || m.deNghi <= t.p + 5e-4) continue; muc.push({ f, m, t, d }); }
      for (const x of f.xn || []) { const k = x.el + "|" + x.k; if (thay.has(k)) continue; thay.add(k); if (D.some(a => a.xn === k && a.d >= d) || (xn && xn(x.el, x.k))) continue; thao.push({ f, x, d }); }
      // số đo từng nhịp tường: gom theo khối, bỏ nhịp đã duyệt từ ngày này trở đi hoặc không đổi
      const G = new Map(); for (const x of f.nhip || []) { const k = x.el + "/" + x.id; if (thay.has(k)) continue; thay.add(k); const c = get ? get(x.el, x.id).slice(-1)[0] : null; if (c && (c.d >= d || (Math.abs(c.cao - x.cao) < .05 && !c.khoa === !x.khoa))) continue; if (D.some(a => a.nhip === k && a.d >= d)) continue; (G.get(x.el) || G.set(x.el, []).get(x.el)).push(x); } for (const [el, L] of G) nhip.push({ f, d, el, L });
    }
    return { muc, thao, nhip };
  }
  return { ok, ap, xacNhan, cho, day };
});
