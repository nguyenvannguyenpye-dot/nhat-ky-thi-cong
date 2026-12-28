// Tường chia theo từng nhịp. Bản hoàn thành có đủ mọi nhịp; thực tế là bản đó trừ đi phần ảnh cho thấy chưa xây, kế hoạch là phần tới ngày phải xong.
// Khối tường có nhip: [{ id, ten, n (số mảnh trong geo, xếp liền nhau), z0, z1, v (m³), b: [x0, y0, x1, y1], kh: [[x0, y0, x1, y1]] chỗ khóa đỉnh sát đáy dầm }].
// Số đo từ ảnh: { el, id, d (ngày), cao (m, tính từ chân tường), khoa: 1 nếu đã khóa đỉnh, nd }.
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.Nhip = f(); })(typeof self !== "undefined" ? self : this, function () {
  const OK = .9995, CHUA = .22, CHO = 3;   // chừa đỉnh 22 cm, sau 3 ngày mới khóa gạch xiên
  const day = s => typeof s === "number" ? s : Math.round(Date.parse(s + "T00:00:00Z") / 864e5), dt = P => Math.abs(P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  const mem = new WeakMap();
  // các mảnh của từng nhịp: [diện tích, z0, z1], và khối lượng cả tường
  function so(e) { if (mem.has(e)) return mem.get(e); let i = 0; const M = e.nhip.map(b => e.geo.slice(i, i += b.n).map(g => [(g.k === "dung" ? g.t / ((g.z1 - g.z0) || 1) : 1) * (dt(g.o) - (g.h || []).reduce((a, h) => a + dt(h), 0)), g.z0, g.z1])), V = M.map(L => L.reduce((a, [s, x, y]) => a + s * (y - x), 0)), r = { M, V, T: V.reduce((a, b) => a + b, 0) }; mem.set(e, r); return r; }
  const kl = (L, z) => L.reduce((a, [s, x, y]) => a + s * Math.max(0, Math.min(y, z) - x), 0);
  // cao độ đỉnh để nhịp i đạt khối lượng v
  function caoDo(e, i, v) { const { M, V } = so(e), b = e.nhip[i]; if (v >= V[i] - 1e-6) return b.z1; if (v <= 1e-6) return b.z0; let a = b.z0, c = b.z1; for (let n = 0; n < 22; n++) { const m = (a + c) / 2; kl(M[i], m) < v ? a = m : c = m; } return c; }
  // số đo đang có hiệu lực: danh sách kèm mô hình rồi tới số đã duyệt, cùng ngày thì mục sau thay mục trước
  function gop(goc, db) { const R = new Map(); for (const x of [...(goc || []), ...((db && db.nhip) || [])]) { const k = x.el + "|" + x.id, d = day(x.d), L = (R.get(k) || []).filter(y => y.d !== d); if (!x.huy) L.push({ d, cao: x.cao, khoa: x.khoa ? 1 : 0, nd: x.nd || "" }); L.sort((a, b) => a.d - b.d); R.set(k, L); } return (el, id) => R.get(el + "|" + id) || []; }
  // xếp thêm khối lượng v vào các nhịp theo thứ tự, trả về phần không còn chỗ
  function xep(v, F, V, chon) { for (const mo of [1, 0]) for (let i = 0; i < V.length && v > 1e-9; i++) if ((F[i] > 1e-6 ? 1 : 0) === mo && chon(i)) { const t = Math.min(v, V[i] - F[i]); F[i] += t; v -= t; } return v; }
  // p(ngày) → 0..1 theo file. do(id khối, id nhịp) → các số đo. now: hôm nay. Trả về { H: cao độ đỉnh, K: đã khóa, M: chưa có ảnh, F: khối lượng từng nhịp }
  function dien(e, p, d, o) {
    const { M, V, T } = so(e), n = V.length, F = new Float64Array(n), A = new Uint8Array(n), R = o && o.do ? e.nhip.map(b => o.do(e.id, b.id)) : null, now = o ? o.now : null; if (!R) { const q = p(d); if (q >= OK) V.forEach((v, i) => F[i] = v); else xep(q * T, F, V, () => true); return { F, A }; }
    const D = R.flat().map(x => x.d), dau = D.length ? Math.min(...D) : Infinity, tai = t => { let tong = 0; R.forEach((L, i) => { const x = L.filter(y => y.d <= t).pop(); if (!x) return; A[i] = 1; F[i] = kl(M[i], e.nhip[i].z0 + x.cao); if (x.khoa || e.nhip[i].z0 + x.cao >= e.nhip[i].z1 - .02) F[i] = V[i]; tong += F[i]; }); return tong; };
    if (d > now) { const g = dien(e, p, now, o), a = p(now), k = a >= OK ? 1 : Math.max(0, Math.min(1, (p(d) - a) / (1 - a))); g.F.forEach((v, i) => F[i] = v); let con = 0; V.forEach((v, i) => con += v - F[i]); if (k >= OK) V.forEach((v, i) => F[i] = v); else xep(k * con, F, V, () => true); return { F, A: g.A }; }
    const q = p(d); if (q >= OK) { tai(d); V.forEach((v, i) => F[i] = v); return { F, A }; }
    if (d < dau) { if (dau === Infinity || q <= 0) { xep(q * T, F, V, () => true); return { F, A }; } const g = dien(e, p, Math.min(dau, now), o), t = p(Math.min(dau, now)); let tong = 0; g.F.forEach(v => tong += v); const X = Array.from(g.F); xep(t > 0 ? Math.min(1, q / t) * tong : 0, F, X, () => true); return { F, A: g.A }; }
    xep(Math.max(0, q * T - tai(d)), F, V, i => !A[i]); return { F, A };
  }
  function tinh(e, p, d, o) {
    const { V } = so(e), a = dien(e, p, d, o), R = o && o.do, n = V.length, H = new Float64Array(n), K = new Uint8Array(n), M = new Uint8Array(n); let cu = null, v = 0; const mucCu = () => cu || (cu = dien(e, p, d - CHO, o).F);
    e.nhip.forEach((b, i) => { const day = a.F[i] >= V[i] - 1e-6 && V[i] > 0; H[i] = a.F[i] <= 1e-6 ? -1e3 : caoDo(e, i, a.F[i]); v += a.F[i]; if (R && !a.A[i] && a.F[i] > 1e-6 && d <= o.now) M[i] = 1; if (!b.kh || !day || M[i]) return; const x = R ? o.do(e.id, b.id).filter(y => y.d <= d).pop() : null; if (x && x.khoa) K[i] = 1; else if (x && d - x.d < CHO) K[i] = 0; else K[i] = mucCu()[i] >= V[i] - 1e-6 ? 1 : 0; if (!K[i]) H[i] = b.z1 - CHUA; });
    return { H, K, M, v, F: a.F, A: a.A };
  }
  // đối chiếu ảnh với % trong file: ít nhất là phần ảnh thấy, nhiều nhất là thêm mọi nhịp chưa có ảnh xây hết
  function lech(L, p, d, get) { let T = 0, a = 0, c = 0, n = 0, nc = 0; for (const e of L) { const { M, V, T: t } = so(e); T += t; e.nhip.forEach((b, i) => { const x = get(e.id, b.id).filter(y => y.d <= d).pop(); if (x) { n++; a += x.khoa ? V[i] : kl(M[i], b.z0 + x.cao); } else { nc++; c += V[i]; } }); } return n ? { p, lo: a / T, hi: (a + c) / T, n, nc, T, k: p > (a + c) / T + .05 ? "cao" : p < a / T - .05 ? "thap" : p > a / T + .05 && nc ? "thieu" : "khop" } : null; }
  // tường chưa có mã: tìm công tác xây, trát trong file theo từ khóa rồi gắn vào
  // Từ mô hình 2026-12-28.5: từng bước tự ghi tên cần tìm (b.tim). Tìm thấy công tác thì lấy mã đó, không thấy thì để trống mã.
  const HT = /^(trat|son)$/, BO = /cột|bê tông|cốt thép|ván khuôn/;
  function gan(model, tasks, nfc) { const T = tasks.map(t => [t.code, nfc(t.name + " " + (t.label || "")).toLowerCase()]); for (const e of model.elements) {
    if ((e.buoc || []).some(b => b.tim)) {
      if (!e.goc0) e.goc0 = { s: e.stages || [], f: e.finish || [] }; const s = new Set(e.goc0.s), f = new Set(e.goc0.f);
      for (const b of e.buoc) { if (!b.tim) continue; const re = new RegExp(b.tim), t = T.find(x => re.test(x[1]) && !BO.test(x[1])), c = t ? t[0] : ""; if ("sau" in b) { b.sau = c; continue; } b.c = c; if (c) (HT.test(b.k) ? f : s).add(c); }
      e.stages = [...s]; e.finish = [...f]; continue;
    }
    if (!e.maTim) continue; const g = e.goc || (e.goc = e.buoc), L = tasks.filter(t => { const s = nfc(t.name + " " + (t.label || "")).toLowerCase(); return s.includes(e.maTim) && !/cột|bê tông|cốt thép|ván khuôn/.test(s); }), x = L.find(t => /xây/.test(nfc(t.name).toLowerCase())), y = L.find(t => /trát/.test(nfc(t.name).toLowerCase())); e.stages = x ? [x.code] : []; e.finish = y ? [y.code] : []; e.buoc = [...g.map(b => Object.assign({}, b, x ? b.sau ? { sau: x.code } : { c: x.code } : {})), ...(y ? [{ k: "trat", n: "Trát", c: y.code, a: 0, b: 1 }] : [])]; } }
  // gạch đinh khóa đỉnh: nghiêng 45 độ từ hai cột vào giữa nhịp, dưới có một hàng ngang. Trả về hộp vữa và các viên [a, b, dày, rộng, màu 0..3]
  function gachKhoa(r, z) {
    const doc = r[3] - r[1] > r[2] - r[0], l = doc ? r[3] - r[1] : r[2] - r[0], t = doc ? r[2] - r[0] : r[3] - r[1], cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2, P = (u, h) => doc ? [cx, cy + u, z - h] : [cx + u, cy, z - h], O = [[P(-l / 2, .11), P(l / 2, .11), t - .006, .22, 3]]; let n = 0;
    for (let u = -l / 2 + .05; u < l / 2 - .03; u += .095) O.push([P(u - .037, .187), P(u + .037, .187), t + .004, .056, n++ % 3]);
    const k = .165 / 2 * Math.SQRT1_2; for (const s of [-1, 1]) for (let u = l / 2 - .075; u > .075; u -= .062) O.push([P(s * u - s * k, .078 + k), P(s * u + s * k, .078 - k), t + .004, .04, n++ % 3]); return O;
  }
  const ok = L => L == null || (Array.isArray(L) && L.every(x => x && typeof x.el === "string" && typeof x.id === "string" && typeof x.cao === "number" && x.cao >= 0 && x.cao < 20));
  // cao độ cắt của từng mảnh. Mảng tường trên cửa chỉ xây khi nhịp gần kín, không treo lơ lửng khi tường mới tới đầu cửa
  function cat(e, H) { const R = new Float64Array(e.geo.length); let i = 0; e.nhip.forEach((b, n) => { for (let j = 0; j < b.n; j++, i++) { const g = e.geo[i]; R[i] = H[n] <= g.z0 + .005 || (g.z0 - b.z0 > 1.5 && H[n] < b.z1 - .3) ? -1e3 : Math.min(g.z1, H[n]); } }); return R; }
  return { so, caoDo, gop, cat, tinh, lech, gan, gachKhoa, ok, CHUA, MAU: [0xb5654a, 0xc4785a, 0xa95a42, 0x9d9689] };
});
