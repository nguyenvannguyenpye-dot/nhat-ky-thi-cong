// Bảng định danh cấu kiện và cao độ từng tầng, đọc từ file <HM>_..._dinh-danh.json do Claude lập khi soát hồ sơ bản vẽ.
// caoDo: [{ viTri, tang, hoanThien, ketCau, to, ghiChu }]; cauKien: [{ ma, ten, loai, tang, tx, ty, kt, z0, z1, vl, ct, nguon, el, tt, gc, toa }]
// Tìm theo điểm vừa bấm: tên ghi trong thông số khối (cột, móng, dầm), rồi tới vị trí theo trục và cao độ.
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.DinhDanh = f(); })(typeof self !== "undefined" ? self : this, function () {
  const so = s => { const v = parseFloat(String(s).replace(",", ".").replace("−", "-")); return isFinite(v) ? v : null; }, laSo = v => typeof v === "number" && isFinite(v);
  const cao = v => !laSo(v) ? String(v == null ? "" : v) : (Math.abs(v) < .0005 ? "±0,000" : (v > 0 ? "+" : "−") + Math.abs(v).toFixed(3).replace(".", ",")), m = (v, n) => (Math.round(v * 10 ** n) / 10 ** n + 0).toFixed(n).replace(".", ",");
  // chữ vị trí theo trục ("B–C (cách B 5,28 m)", "1 đến 2", "ngoài 1 (5,78 m)", "A") đổi ra đoạn tọa độ
  function doan(s, L) {
    if (!s) return null; const t = String(s).trim(), v = n => { const a = L.find(x => x[0] === n); return a ? a[1] : null; }, N = n => { const V = L.map(x => x[1]); return Math.abs(n - Math.min(...V)) < Math.abs(n - Math.max(...V)) ? -1 : 1; }; let r;
    if ((r = /^ngoài (\S+) \(([\d,.]+) m\)$/.exec(t))) { const a = v(r[1]); if (a == null) return null; const b = a + N(a) * so(r[2]); return [b, b]; }
    if ((r = /\(cách (\S+) ([\d,.]+) m\)$/.exec(t))) { const a = v(r[1]); return a == null ? null : [a + so(r[2]), a + so(r[2])]; }
    if ((r = /^(\S+?)(?:–| đến )(\S+)$/.exec(t))) { const a = v(r[1]), b = v(r[2]); return a == null || b == null ? null : [Math.min(a, b), Math.max(a, b)]; } const a = v(t); return a == null ? null : [a, a];
  }
  const ngoai = (p, a, b) => Math.max(a - p, 0, p - b);
  // tên cấu kiện ghi sẵn trong thông số khối tại điểm bấm
  function tenTai(e, p, manh) {
    const k = e.kc; if (!k) return null; const gan = (L, f) => L.reduce((a, x) => { const d = f(x); return d < a[1] ? [x, d] : a; }, [null, 1.2])[0]; if (k.t === "cot" && k.c) { const c = gan(k.c, c => Math.hypot(ngoai(p[0], c.x - c.hx, c.x + c.hx), ngoai(p[1], c.y - c.hy, c.y + c.hy))); return c && { n: c.n, l: "Cột" }; }
    if (k.t === "mong" && k.m) { const c = gan(k.m, c => Math.hypot(ngoai(p[0], c.o[0], c.o[2]), ngoai(p[1], c.o[1], c.o[3]))); return c && { n: c.n, l: "Móng" }; }
    if (k.dam) { const D = k.dam.filter(d => p[0] > d.r[0] - .02 && p[0] < d.r[2] + .02 && p[1] > d.r[1] - .02 && p[1] < d.r[3] + .02); if (k.t === "day" ? D.length && p[2] < Math.max(...D.map(d => d.z)) - .02 : D.length && p[2] < k.z - k.s + .005) return { n: D[0].n, l: "Dầm" }; return { n: null, l: "Bản sàn" }; } return null;
  }
  function make(data, grid) {
    const G = grid || {}, X = [...(G.x || []), ...(G.x2 || [])], Y = [...(G.y || []), ...(G.y2 || [])], by = new Map(); for (const c of (data && data.cauKien) || []) { if (!c.el) continue; const t = c.toa ? c.toa.split(";").map(so) : null, b = /khối bao ([\d,.]+) x ([\d,.]+) m/.exec(c.kt || ""), w = !b && /^(\d{3,5})x\d+/.exec(c.kt || ""); const o = { c, t: t && t.length === 2 && t.every(v => v != null) ? t : null, b: b ? [so(b[1]) / 2, so(b[2]) / 2] : w ? [w[1] / 2000, w[1] / 2000] : [0, 0], x: doan(c.tx, X), y: doan(c.ty, Y) }; (by.get(c.el) || by.set(c.el, []).get(c.el)).push(o); }
    const cua = e => by.get(e.id) || by.get(e.tach) || [];
    // p: điểm bấm [x, y, z]; trả về { c: dòng định danh, chac: đúng chỗ hay chỉ là dòng gần nhất }
    function tim(e, p) {
      const L = cua(e); if (!L.length) return null; if (L.length === 1) return { c: L[0].c, chac: true }; if (!p) return null; const n = tenTai(e, p); let best = null, bd = 1e9;
      for (const o of L) {
        let d = o.t ? Math.hypot(Math.max(0, Math.abs(p[0] - o.t[0]) - o.b[0]), Math.max(0, Math.abs(p[1] - o.t[1]) - o.b[1])) + .02 * Math.hypot(p[0] - o.t[0], p[1] - o.t[1]) : o.x || o.y ? Math.hypot(o.x ? ngoai(p[0], ...o.x) : 0, o.y ? ngoai(p[1], ...o.y) : 0) : .3;
        if (laSo(o.c.z0)) d += Math.max(0, o.c.z0 - p[2] - .03); if (laSo(o.c.z1)) d += Math.max(0, p[2] - o.c.z1 - .03); if (n) { const cung = o.c.loai.startsWith(n.l); d += n.n ? (o.c.ten === n.n ? -1 : 6) : cung ? -1 : 6; } if (d < bd) { bd = d; best = o; }
      }
      return best && { c: best.c, chac: bd < 1 };
    }
    return { co: by.size > 0, nguon: (data && data.nguon) || "", caoDo: (data && data.caoDo) || [], cua: e => cua(e).map(o => o.c), tim };
  }
  // các mốc cao độ vẽ cạnh nhà: theo bảng nếu có, không thì theo cao độ tầng của mô hình
  function moc(dd, levels) {
    const L = ((dd && dd.caoDo) || []).filter(c => c.tang && laSo(c.ketCau)).map(c => ({ ten: c.tang, ht: laSo(c.hoanThien) ? c.hoanThien : null, kc: c.ketCau })); if (!L.length) return (levels || []).map(([n, z]) => ({ ten: n, ht: null, kc: z })); for (const [n, z] of levels || []) if (!L.some(x => x.ten === n)) L.push({ ten: n, ht: null, kc: z }); return L.sort((a, b) => a.kc - b.kc);
  }
  return { make, moc, doan, cao, m, tenTai };
});
