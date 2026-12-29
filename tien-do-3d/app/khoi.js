// Dựng chi tiết từng bước thi công từ thông số cấu kiện (kc) trong file mô hình: đào đất, lót, cốt thép, cốp pha gông chống, giáo nêm...
// Chỉ tính hình học (m, z hướng lên), không phụ thuộc three.js. Cốp pha, giáo chống vẽ theo cấu tạo thông dụng để minh họa, không dùng để thi công.
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.Khoi = f(); })(typeof self !== "undefined" ? self : this, function () {
  const C = { lot: 0xd8d5cc, thep: 0x80462f, dai: 0x6f4030, cho: 0x8a4a2c, moi: 0x7a432e, van: 0xd9b27a, go: 0xb98545, hop: 0x7d8a94, ong: 0xe0a312, gong: 0x2d5f8a, ty: 0x333a40, ke: 0x6b7780, dat: 0xb08d63, doc: 0xa58056, lap: 0x9a7a52, gach: 0xb5654a, nem: 0x9fa9b1, giang: 0xb4bcc2, cheo: 0xa7b0b7, kich: 0x9aa4ad, da: 0x7a2f2f, trat: 0xe9e4d8, vua: 0xd9cdbf };
  const VAN = .018, TAM = new Set(["vklot", "vk", "vkco", "giao", "da", "van", "thao"]);
  const range = (a, b, st) => { if (b < a) return []; const n = Math.max(1, Math.round((b - a) / st)), r = []; for (let i = 0; i <= n; i++) r.push(a + (b - a) * i / n); return r; };
  const area = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
  function trong(p, o, h) { const f = R => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if (R[i][1] > p[1] !== R[j][1] > p[1] && p[0] < (R[j][0] - R[i][0]) * (p[1] - R[i][1]) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; return c; }; return f(o) && !(h || []).some(f); }
  // các cạnh của khối: a, b và pháp tuyến n hướng ra ngoài khối (cạnh lỗ thì hướng vào lỗ)
  function canh(g, min) {
    const L = []; [g.o, ...(g.h || [])].forEach((R, k) => { const s = (area(R) > 0 ? 1 : -1) * (k ? -1 : 1); R.forEach((a, i) => { const b = R[(i + 1) % R.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < (min || .05)) return; const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; L.push({ a, b, l, u, n: [u[1] * s, -u[0] * s], lo: k }); }); }); return L;
  }
  // các đoạn của đường thẳng song song trục x (ax 0) hoặc y (ax 1) nằm trong khối
  function quet(g, ax, c) { const X = []; for (const R of [g.o, ...(g.h || [])]) R.forEach((a, i) => { const b = R[(i + 1) % R.length], p = a[1 - ax], q = b[1 - ax]; if (p > c !== q > c) X.push(a[ax] + (b[ax] - a[ax]) * (c - p) / (q - p)); }); X.sort((a, b) => a - b); const r = []; for (let i = 0; i + 1 < X.length; i += 2) r.push([X[i], X[i + 1]]); return r; }

  function make(e) {
    const k = e.kc, L = []; if (!k || !e.buoc || k.t === "lop") return L; const has = new Set(e.buoc.map(b => b.k)); let cur = null, key = null;
    const bb = [1e9, 1e9, -1e9, -1e9]; for (const g of e.geo) for (const p of g.o || g.p || [g.a, g.b]) { bb[0] = Math.min(bb[0], p[0]); bb[1] = Math.min(bb[1], p[1]); bb[2] = Math.max(bb[2], p[0]); bb[3] = Math.max(bb[3], p[1]); }
    const ax0 = bb[2] - bb[0] >= bb[3] - bb[1] ? 0 : 1, tim = (x, y) => Math.max(0, Math.min(.9999, ((ax0 ? y : x) - bb[ax0]) / ((bb[ax0 + 2] - bb[ax0]) || 1))), K = (x, y) => key == null ? tim(x, y) : key;
    // Vật tạm (cốp pha, gông, chống, giáo) không được nằm trong bê tông: bê tông của chính khối này và của các khối đã có trước (k.can: [đa giác, z0, z1, 1 = chỉ tính với cây chống giữ lại]).
    // Thanh đứng, thanh xiên, chi tiết ngắn vướng thì bỏ; thanh ngang và tấm ván dài thì cắt tại chỗ vướng. Ty xuyên qua bê tông là đúng cấu tạo nên không xét.
    const vat = [...e.geo.filter(g => g.k === "ex" && g.o).map(g => ({ o: g.o, h: g.h, z0: g.z0, z1: g.z1 })), ...(k.can || []).map(c => ({ o: c[0], z0: c[1], z1: c[2], sau: c[3] }))], o2 = new Map(), HO = .012;
    for (const g of vat) { const X = g.o.map(p => p[0]), Y = g.o.map(p => p[1]); for (let x = Math.floor(Math.min(...X) / 2); x <= Math.floor(Math.max(...X) / 2); x++) for (let y = Math.floor(Math.min(...Y) / 2); y <= Math.floor(Math.max(...Y) / 2); y++) { const n = x + "," + y; if (!o2.has(n)) o2.set(n, []); o2.get(n).push(g); } }
    const vuong = (p, giu) => (o2.get(Math.floor(p[0] / 2) + "," + Math.floor(p[1] / 2)) || []).some(g => p[2] > g.z0 + HO && p[2] < g.z1 - HO && (!g.sau || giu) && trong(p, g.o, g.h));
    function loc(I, lp) {
      const R = [], giu = lp === "thao"; for (const i of I) {
        if (i.c === C.ty) { R.push(i); continue; } if (i.t === 0) { if (!vuong(i.p, giu)) R.push(i); continue; }
        const d = [0, 1, 2].map(j => i.b[j] - i.a[j]), l = Math.hypot(...d), n = Math.max(2, Math.ceil(l / .02)), P = t => i.a.map((v, j) => v + d[j] * t), D = []; let a = null; for (let j = 0; j < n; j++) { const ok = !vuong(P((j + .5) / n), giu); if (ok && a == null) a = j; if (!ok && a != null) { D.push([a / n, j / n]); a = null; } } if (a != null) D.push([a / n, 1]);
        if (D.length === 1 && D[0][0] === 0 && D[0][1] === 1) { R.push(i); continue; } if (Math.abs(d[2]) > .02 || l < (i.c === C.van ? .05 : 1.3)) continue; for (const [u, v] of D) if ((v - u) * l > (i.c === C.van ? .05 : .3)) R.push(Object.assign({}, i, { a: P(u), b: P(v) }));
      } return R;
    }
    // lớp: hiện từ bước k, mất ở bước to. st: cốt thép; an: bị bê tông che khi đổ xong; xem: chỉ vẽ khi xem từng bước; den: mất khi công tác khác xong
    const lop = (b, to, o, f) => { if (!has.has(b)) return; cur = Object.assign({ k: b, to: to && has.has(to) ? to : null, I: [], F: [] }, o); f(); if (TAM.has(b)) cur.I = loc(cur.I, b); if (cur.I.length || cur.F.length) L.push(cur); cur = null; };
    let nho = 0; const min = f => { nho = 1; f(); nho = 0; };          // chi tiết nhỏ, chỉ vẽ khi xem từng bước
    const box = (x0, y0, z0, x1, y1, z1, c) => cur.I.push({ t: 0, p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], d: [x1 - x0, y1 - y0, z1 - z0], c, q: K((x0 + x1) / 2, (y0 + y1) / 2), m: nho });
    const beam = (a, b, w, h, c) => cur.I.push({ t: 1, a, b, w, h, c, q: K((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), m: nho });
    const rod = (P, d, c) => { for (let i = 1; i < P.length; i++) cur.I.push({ t: 2, a: P[i - 1], b: P[i], w: d, h: d, c, q: K((P[0][0] + P[P.length - 1][0]) / 2, (P[0][1] + P[P.length - 1][1]) / 2), m: nho }); };
    const ring = (P, d, c) => rod([...P, P[0]], d, c), face = (P, c) => cur.F.push({ P, c, q: K((P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2) });
    const rect = (r, z, c) => face([[r[0], r[1], z], [r[2], r[1], z], [r[2], r[3], z], [r[0], r[3], z]], c), gR = r => ({ o: [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]] });
    const at = (s, t, v, z) => [s.a[0] + s.u[0] * t + s.n[0] * v, s.a[1] + s.u[1] * t + s.n[1] * v, z];       // điểm cách đầu cạnh t, cách mặt khối v
    // thanh hộp chạy dọc cạnh, từ t0 đến t1, tim cách mặt v, cao z0..z1
    const doc = (s, t0, t1, v, w, z0, z1, c) => beam(at(s, t0, v, (z0 + z1) / 2), at(s, t1, v, (z0 + z1) / 2), w, z1 - z0, c), dung = (s, t, v, w, z0, z1, c) => beam(at(s, t, v, z0), at(s, t, v, z1), w, w, c);

    // hố đào mái dốc 1:0,5 quanh đáy r
    function ho(r, zd, gl, rong, gh) { const m = .6, s = Math.max(0, gl - zd) * .5, kep = q => gh ? [Math.max(q[0], gh[0]), Math.max(q[1], gh[1]), Math.min(q[2], gh[2]), Math.min(q[3], gh[3])] : q, a = kep([r[0] - m, r[1] - m, r[2] + m, r[3] + m]), t = kep([a[0] - s, a[1] - s, a[2] + s, a[3] + s]); if (!rong) rect(a, zd, C.dat); const A = gR(a).o, B = gR(t).o; for (let i = 0; i < 4; i++) face([[...A[i], zd], [...A[(i + 1) % 4], zd], [...B[(i + 1) % 4], gl], [...B[i], gl]], C.doc); return t; }
    // cốp pha thành: ván, sườn đứng, hai thanh ngang, chống xiên xuống cọc
    function thanh(s, z0, z1, zd, chong) {
      doc(s, -VAN, s.l + VAN, VAN / 2, VAN, z0, z1, C.van); for (const t of range(.05, s.l - .05, .5)) dung(s, t, VAN + .025, .05, z0, z1, C.go);
      for (const z of z1 - z0 > .3 ? [z0 + .08, z1 - .07] : [z1 - .07]) doc(s, -.12, s.l + .12, VAN + .075, .05, z - .04, z + .04, C.go);
      if (chong) for (const t of range(.3, s.l - .3, .9)) { beam(at(s, t, .12, z1 - .07), at(s, t, .55, zd + .04), .05, .05, C.go); beam(at(s, t, .12, z0 + .06), at(s, t, .55, zd + .03), .05, .05, C.go); dung(s, t, .57, .05, zd - .1, zd + .25, C.go); }
    }
    const noR = (r, d) => [r[0] - d, r[1] - d, r[2] + d, r[3] + d];
    // vị trí thép dọc của cột: r = [số thanh mỗi mặt trên cạnh dài, số cặp thanh giữa, d, d giữa]; phần tử thứ ba = 0/1 để nối so le 50%
    function thanhCot(c) { const [n, mid, d, dm] = c.r, w = .04, dai = c.hy >= c.hx, a = (dai ? c.hy : c.hx) - w, b = (dai ? c.hx : c.hy) - w, P = []; for (const s of [-1, 1]) for (let i = 0; i < n; i++) P.push([s * b, -a + 2 * a * i / (n - 1), (i + (s > 0 ? 1 : 0)) % 2, d]); for (let i = 1; i <= mid; i++) for (const s of [-1, 1]) P.push([-b + 2 * b * i / (mid + 1), s * a, (i + (s > 0 ? 1 : 0)) % 2, dm]); return P.map(p => dai ? p : [p[1], p[0], p[2], p[3]]); }
    const dai1 = (x, y, hx, hy, z, d) => ring([[x - hx, y - hy, z], [x + hx, y - hy, z], [x + hx, y + hy, z], [x - hx, y + hy, z]], d, C.dai), dai2 = (c, z, d) => { const hx = c.hx - .027, hy = c.hy - .027; for (const s of [-1, 1]) if (c.hy >= c.hx) rod([[c.x - hx, c.y + s * hy / 3, z], [c.x + hx, c.y + s * hy / 3, z]], d, C.dai); else rod([[c.x + s * hx / 3, c.y - hy, z], [c.x + s * hx / 3, c.y + hy, z]], d, C.dai); };
    // cốp pha cột: ván, sườn thép hộp, gông đôi khóa bằng ty
    function hopCot(c, z0, z1, G) {
      const s0 = .04, { x, y, hx, hy } = c; for (const s of canh(gR([x - hx, y - hy, x + hx, y + hy]))) { doc(s, 0, s.l + VAN, VAN / 2, VAN, z0, z1, C.van); for (const t of [.1, .5, .9]) dung(s, s.l * t, VAN + s0 / 2, s0, z0 + .02, z1, C.hop); }
      for (const z of G) for (const s of canh(gR([x - hx, y - hy, x + hx, y + hy]))) { const zz = z + (Math.abs(s.u[1]) > .5 ? .1 : 0); for (const d of [-.035, .035]) doc(s, -.2, s.l + .2, VAN + s0 + .025, .05, zz + d - .025, zz + d + .025, C.gong); min(() => { for (const t of [-.13, s.l + .13]) rod([at(s, t, .17, zz), at(s, t, -.1, zz)], .016, C.ty); }); }
    }
    // cốt thép dầm: hộp r, phương a, thép suốt t = [số thanh trên, d, số thanh dưới, d], thanh gia cường tc = [đầu, cuối, 1 trên / 0 dưới, số thanh, d], gối g
    // dầm có cao độ riêng thì ghi z (mặt trên) và h (chiều cao)
    function thepDam(D, z0, z1) {
      if (D.z != null) { z1 = D.z; z0 = D.z - D.h; }
      const r = D.r, a = D.a, u0 = r[a], u1 = r[a + 2], c = (r[1 - a] + r[3 - a]) / 2, e0 = (r[3 - a] - r[1 - a]) / 2 - .035, P = (u, v, z) => a ? [c + v, u, z] : [u, c + v, z], A = z0 + .035, B = z1 - .035, [n1, d1, n2, d2] = D.t, d = a ? .02 : 0;
      for (const [n, z, dd] of [[n1, B - .012 - d, d1], [n2, A + .012 + d, d2]]) for (let i = 0; i < n; i++) { const v = -e0 + .015 + (2 * e0 - .03) * i / Math.max(1, n - 1); for (let u = u0 + .03; u < u1 - .03; u += 6) { const v2 = Math.min(u1 - .03, u + 6); rod([P(u, v, z), P(v2, v, z)], dd / 1000, C.thep); } }
      // thanh gia cường: còn chỗ trong lớp ngoài thì đặt xen giữa, hết chỗ thì xuống lớp hai
      for (const [p, q, tren, n, dd] of D.tc || []) { const ng = tren ? n1 : n2, d0 = tren ? d1 : d2, lop2 = (2 * e0) / (ng + n) < .05 || n > ng - 1, z = tren ? B - .012 - d - (lop2 ? d0 / 1000 + .025 : 0) : A + .012 + d + (lop2 ? d0 / 1000 + .025 : 0); for (let i = 0; i < n; i++) { const v = lop2 ? -e0 + .015 + (2 * e0 - .03) * (n > 1 ? i / (n - 1) : .5) : -e0 + .015 + (2 * e0 - .03) * (i + .5 + Math.floor((ng - 1 - n) / 2)) / (ng - 1); rod([P(Math.max(u0 + .03, p), v, z), P(Math.min(u1 - .03, q), v, z)], dd / 1000, C.moi); } }
      const goi = D.g && D.g.length ? D.g : [u0, u1]; let u = u0 + .06; while (u < u1 - .04) { const x = Math.min(...goi.map(q => Math.abs(q - u))); if (x > .22) ring([P(u, -e0, A), P(u, e0, A), P(u, e0, B), P(u, -e0, B)], .008, C.dai); u += x < 1.6 ? .1 : .15; }
    }
    // lưới thép trong khối nằm g, cao độ z
    function luoi(g, z, d1, s1, d2, s2, c) { const X = g.o.map(p => p[0]), Y = g.o.map(p => p[1]), m = .04; for (const y of range(Math.min(...Y) + m, Math.max(...Y) - m, s1)) for (const [a, b] of quet(g, 0, y)) if (b - a > .3) rod([[a + m, y, z], [b - m, y, z]], d1 / 1000, c); for (const x of range(Math.min(...X) + m, Math.max(...X) - m, s2)) for (const [a, b] of quet(g, 1, x)) if (b - a > .3) rod([[x, a + m, z + d1 / 1000], [x, b - m, z + d1 / 1000]], d2 / 1000, c); }

    // cốp pha vách: ván, sườn đứng, gông đôi, ty, chống xiên phía ngoài
    function vanVach(g, s, xa) {
      for (let t = 0; t < s.l; t += 1.22) doc(s, t, Math.min(s.l, t + 1.216), VAN / 2, VAN, g.z0, g.z1, C.van); if (s.l < .35) return; for (const t of range(.08, s.l - .08, .35)) dung(s, t, VAN + .025, .05, g.z0, g.z1, C.hop); for (const z of range(g.z0 + .25, g.z1 - .25, .6)) { for (const d of [-.035, .035]) doc(s, .02, s.l - .02, VAN + .075, .05, z + d - .025, z + d + .025, C.gong); min(() => { for (const t of range(.3, s.l - .3, .7)) { rod([at(s, t, -.08, z), at(s, t, .2, z)], .016, C.ty); box(...at(s, t, .13, z - .045).map((v, i) => i < 2 ? v - .045 : v), ...at(s, t, .13, z + .045).map((v, i) => i < 2 ? v + .045 : v), C.ty); } }); }
      if (!s.lo && s.l > 1.5) for (const t of range(.6, s.l - .6, 1.5)) rod([at(s, t, .13, g.z0 + (g.z1 - g.z0) * .7), at(s, t, .13 + Math.min((g.z1 - g.z0) * .5, xa || 9), g.z0 + .05)], .05, C.ong);
    }
    // thép vách sát mặt s: d1a s1 đứng, d2a s2 ngang
    function thepVach(g, s, d1, s1, d2, s2) { for (const t of range(.05, s.l - .05, s1)) rod([at(s, t, -.04, g.z0), at(s, t, -.04, g.z1)], d1 / 1000, C.thep); for (const z of range(g.z0 + .08, g.z1 - .05, s2)) rod([at(s, .03, -.055, z), at(s, s.l - .03, -.055, z)], d2 / 1000, C.dai); }
    // ---------------- móng đơn, cổ móng ----------------
    if (k.t === "mong") {
      const N = k.m.length, moi = f => k.m.forEach((i, j) => { key = (j + .5) / N; f(i); key = null; }), zd = i => i.z - .1;
      lop("dao", "lap", {}, () => { if (!k.ho) return moi(i => ho(i.o, zd(i), k.gl));
        // hố đào chung: k.ho = [[đáy, cao độ đáy, cao độ miệng, ô chừa cho hố sâu hơn]]
        k.ho.forEach(([r, z, gl, o]) => { key = .5; ho(r, z, gl, !!o); if (o) { const m = .6, a = [r[0] - m, r[1] - m, r[2] + m, r[3] + m]; for (const q of [[a[0], a[1], o[0], a[3]], [o[2], a[1], a[2], a[3]], [o[0], a[1], o[2], o[1]], [o[0], o[3], o[2], a[3]]]) if (q[2] - q[0] > .01 && q[3] - q[1] > .01) rect(q, z, C.dat); } key = null; }); });
      lop("vklot", "thep", {}, () => moi(i => { for (const s of canh(gR(noR(i.o, .1)))) { doc(s, -.03, s.l + .03, .015, .03, zd(i), i.z + .02, C.van); for (const t of range(0, s.l, .8)) dung(s, t, .05, .04, zd(i) - .05, zd(i) + .22, C.go); } }));
      lop("lot", null, {}, () => moi(i => { const r = noR(i.o, .1); box(r[0], r[1], zd(i), r[2], r[3], i.z, C.lot); }));
      lop("thep", null, { st: 1, an: "bt" }, () => moi(i => {
        const o = i.o, c = .05, [d1, s1, d2, s2] = i.l, zb = i.z + i.h, zt = zb + i.v, D = i.d; luoi(gR(o), i.z + c, d1, s1, d2, s2, C.thep); if (!i.tr) return;
        const top = (x, y) => zt - Math.max((D[0] - x) / (D[0] - o[0] || 1), (x - D[2]) / (o[2] - D[2] || 1), (D[1] - y) / (D[1] - o[1] || 1), (y - D[3]) / (o[3] - D[3] || 1), 0) * i.v - c, [d, s] = i.tr;
        for (const a of [0, 1]) for (const u of range(o[a] + c, o[a + 2] - c, s)) { const P = range(o[1 - a] + c, o[3 - a] - c, .4).map(v => a ? [v, u, top(v, u)] : [u, v, top(u, v)]), p = P[0], q = P[P.length - 1]; rod([[p[0], p[1], i.z + c], ...P, [q[0], q[1], i.z + c]], d / 1000, C.dai); }
      }));
      lop("thep", null, { st: 1, den: k.den }, () => moi(i => { for (const c of i.c) thepCho(Object.assign({}, c, { hx: c.hx - .05, hy: c.hy - .05 }), i.z + .08, k.zs, true); }));
      lop("vk", "thao", {}, () => moi(i => { for (const s of canh(gR(i.o))) thanh(s, i.z, i.z + i.h + .03, zd(i), true); }));
      lop("vkco", "thao", {}, () => moi(i => { const zt = i.z + i.h + i.v; for (const c of i.c) if (k.zc - zt > .15) { hopCot(c, zt, k.zc, range(zt + .12, k.zc - .15, .4)); for (const s of canh(gR([c.x - c.hx, c.y - c.hy, c.x + c.hx, c.y + c.hy]))) beam(at(s, s.l / 2, .11, k.zc - .1), at(s, s.l / 2, .9, i.z + i.h + .15), .05, .05, C.ong); } }));
      lop("lap", null, { xem: 1 }, () => moi(i => { const s = .6 + Math.max(0, k.gl - zd(i)) * .5; rect(noR(i.o, s), k.gl + .002, C.lap); }));
    }
    // thép chờ: bẻ chân ở móng, nhô khỏi sàn 750 và 1500 so le
    function thepCho(c, z0, san, chan) { for (const [x, y, m, d] of thanhCot(c)) { const P = [[c.x + x, c.y + y, z0 + .03 * m], [c.x + x, c.y + y, san + (m ? 1.5 : .75)]]; if (chan) P.unshift(Math.abs(x) > Math.abs(y) ? [c.x + x + Math.sign(x) * .22, c.y + y, z0 + .03 * m] : [c.x + x, c.y + y + Math.sign(y) * .22, z0 + .03 * m]); rod(P, d / 1000, C.cho); } for (const z of range(z0 + .15, san - .05, .15)) dai1(c.x, c.y, c.hx - .027, c.hy - .027, z, .006); for (const z of [san + .15, san + .6]) dai1(c.x, c.y, c.hx - .027, c.hy - .027, z, .006); }

    // ---------------- cột ----------------
    if (k.t === "cot") {
      const N = k.c.length, moi = f => k.c.forEach((c, j) => { key = (j + .5) / N; f(c); key = null; }), Z1 = c => c.z1 != null ? c.z1 : k.z1, ZS = c => c.zs != null ? c.zs : k.zs;
      lop("dinhvi", "bt", { xem: 1 }, () => moi(c => { for (const s of canh(gR([c.x - c.hx, c.y - c.hy, c.x + c.hx, c.y + c.hy]))) rod([at(s, -.25, 0, k.z0 + .005), at(s, s.l + .25, 0, k.z0 + .005)], .008, 0xc0392b); }));
      const nha = (c, a, b) => { const t = c.tr, tren = t && k.cho; for (const [x, y, m, d] of thanhCot(c)) { const z0 = k.z0 + (m ? .75 : .01), P = [], sx = Math.sign(x), sy = Math.sign(y); if (a) P.push([c.x + x - sx * .02, c.y + y, z0], [c.x + x - sx * .02, c.y + y, tren ? Z1(c) : ZS(c) - .05]); if (b && tren) { const X = Math.max(t.x - t.hx + .04, Math.min(t.x + t.hx - .04, c.x + x)), Y = Math.max(t.y - t.hy + .04, Math.min(t.y + t.hy - .04, c.y + y)); P.push([c.x + x - sx * .02, c.y + y, k.z1], [X, Y, k.zs - .05], [X, Y, c.chu ? c.chu - .05 : k.zs + (m ? 1.5 : .75)]); } if (P.length) rod(P, d / 1000, a ? C.moi : C.cho); } };
      lop("thep", null, { st: 1, an: "bt" }, () => moi(c => { nha(c, true, false); const zg = k.z0 + Math.min(1.5, (Z1(c) - k.z0) / 2); for (const z of [...range(k.z0 + .05, zg, .1), ...range(zg + .15, Z1(c) - .03, .15)]) dai1(c.x, c.y, c.hx - .027, c.hy - .027, z, .006); if (c.r[0] > 3) for (const z of range(k.z0 + .12, Z1(c) - .1, .3)) dai2(c, z, .006); }));
      lop("thep", null, { st: 1, den: k.den }, () => moi(c => nha(c, false, true)));
      const G = H => [.12, .5, .95, 1.45, 2, 2.6, 3.2, 3.8].filter(z => z < H - .2).map(z => k.z0 + z);
      lop("vk", "thao", {}, () => moi(c => { const H = Z1(c) - k.z0; hopCot(c, k.z0, Z1(c), G(H)); for (const s of canh(gR([c.x - c.hx, c.y - c.hy, c.x + c.hx, c.y + c.hy]))) for (const [z, r] of [[.72 * H, .5 * H], [.37 * H, .34 * H]]) { const a = at(s, s.l / 2, .13, k.z0 + z), q = at(s, s.l / 2, r, k.z0 + .06), m = a.map((v, i) => v + (q[i] - v) * .45); rod([a, m], .05, C.ong); rod([m, q], .062, C.ong); min(() => box(q[0] - .08, q[1] - .08, k.z0, q[0] + .08, q[1] + .08, k.z0 + .015, C.gong)); } }));
    }

    // ---------------- dầm sàn: chung phần thép ----------------
    // khối phụ (gờ biên, sàn hạ, mái xiên) đánh dấu x, mô tả riêng trong k.phu, k.xien
    const san = e.geo.filter(g => g.k === "ex" && !g.x && g.z1 > k.z - .01), dam = e.geo.filter(g => g.k === "ex" && !g.x && g.z1 <= k.z - .01), zs = k.z - k.s;
    const phu = k.phu || [], oPhu = (x, y) => phu.filter(p => x > p.r[0] && x < p.r[2] && y > p.r[1] && y < p.r[3]);
    // các cạnh ngoài của khối phụ: f(cạnh, khối)
    const bienPhu = f => { for (const p of phu) for (const s of canh(gR(p.r), .15)) { const m = at(s, s.l / 2, .03, 0); if (!oPhu(m[0], m[1]).length && ![...san, ...dam].some(g => trong(m, g.o, g.h))) f(s, p); } };
    // điểm trên bản xiên q = [thấp, thấp, cao, cao]: u dọc cạnh, v từ thấp lên cao
    const xien = k.xien || [], diem = (q, u, v, h) => [0, 1, 2].map(i => (q[0][i] * (1 - u) + q[1][i] * u) * (1 - v) + (q[3][i] * (1 - u) + q[2][i] * u) * v + (i === 2 ? h || 0 : 0));
    const zXien = (x, y) => { for (const q of xien) if (trong([x, y], q)) { const d = [q[1][0] - q[0][0], q[1][1] - q[0][1]], l = Math.hypot(...d), n = p => Math.abs((p[0] - q[0][0]) * d[1] - (p[1] - q[0][1]) * d[0]) / l; return q[0][2] + (q[2][2] - q[0][2]) * n([x, y]) / n(q[2]); } return null; };
    function thepO() {   // lưới dưới từng ô, thép mũ quanh ô
      // ot: thép dưới từng ô [d, bước theo x, d, bước theo y]; om: thép mũ bốn cạnh dưới, phải, trên, trái [d, bước, đoạn vươn], không có thì bỏ qua
      const z = zs + .02, zt = k.z - .02; k.o.forEach((o, i) => { const t4 = k.ot && k.ot[i] || [10, .15, 10, .2], M = k.om && k.om[i]; luoi(gR(noR(o, .1)), z, t4[0], t4[1], t4[2], t4[3], C.thep);
        canh(gR(o)).forEach((s, j) => { const u = M ? M[j] : [10, .15, null], nua = (Math.abs(s.u[0]) > .5 ? o[3] - o[1] : o[2] - o[0]) - .03; if (!u) return; const m = Math.min(u[2] || .95, u[2] ? nua : nua / 2); if (m > .15 && s.l > .25) for (const t of range(.1, s.l - .1, u[1])) rod([at(s, t, .12, zt), at(s, t, -m, zt), at(s, t, -m, z + .02)], u[0] / 1000, C.moi); }); });
      for (const p of phu) { const r = p.r, day = p.z1 - p.z0 > .1; luoi(gR(noR(r, day ? .1 : 0)), p.z0 + .025, 8, .15, 8, .2, C.thep); }
      for (const q of xien) { const l = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), w = Math.abs(q[2][2] - q[0][2]) * 1.5; for (const u of range(.01, .99, .15 / l)) rod([diem(q, u, .02, -.11), diem(q, u, .98, -.11)], .01, C.thep); for (const v of range(.05, .95, .2 / w)) rod([diem(q, .01, v, -.1), diem(q, .99, v, -.1)], .006, C.dai); }
    }
    if (k.t === "nen") {  // sàn tầng 1 đổ trên nền đất, đà kiềng xây gạch thế
      lop("lap", null, { xem: 1 }, () => { for (const o of k.o) rect(o, k.zd + .25, C.lap); });
      lop("lot", null, {}, () => { for (const D of k.dam) { const r = noR(D.r, .1); box(r[0], r[1], k.zd - .1, r[2], r[3], k.zd, C.lot); } });
      lop("gach", null, { an: "bt" }, () => { for (const g of dam) for (const s of canh(g, .2)) for (let t = 0; t < s.l; t += 1.5) doc(s, t, Math.min(s.l, t + 1.48), .05, .1, k.zd, s.lo ? zs : zs - .02, C.gach); });
      lop("thep", null, { st: 1, an: "bt" }, () => { for (const D of k.dam) thepDam(D, k.zd, k.z); });
      lop("van", "thao", {}, () => { for (const g of san) for (const s of canh(g, .4)) { const m = at(s, s.l / 2, .03, 0); if (!oPhu(m[0], m[1]).length) thanh(s, zs - .1, k.z, k.zd + .15, true); } bienPhu((s, p) => thanh(s, p.z0 - .05, p.z1, k.zd + .15, true)); });
      lop("thepsan", null, { st: 1, an: "bt" }, thepO);
    }
    if (k.t === "san") {
      const day = k.zd - VAN, vs = zs - VAN, Z0 = k.zf + .17, zS = vs - .15, zD = day - .15, tr = (x, y) => (san.some(g => trong([x, y], g.o, g.h)) || zXien(x, y) != null || k.dam.some(D => D.z != null && x > D.r[0] && x < D.r[2] && y > D.r[1] && y < D.r[3]) || oPhu(x, y).some(p => p.z1 < k.z - .01)), duoiDam = (x, y) => k.dam.find(D => x > D.r[0] - .08 && x < D.r[2] + .08 && y > D.r[1] - .08 && y < D.r[3] + .08);
      // k.trong: các ngăn rỗng bên dưới (bể nước). Ngoài các ngăn này dầm sàn nằm trên vách hoặc trên đất nên không dựng giáo
      const khoang = (x, y) => k.trong ? k.trong.findIndex(r => x > r[0] + .1 && x < r[2] - .1 && y > r[1] + .1 && y < r[3] - .1) : 0;
      const doan = (r, a) => k.trong ? k.trong.map(q => [Math.max(r[0], q[0] + .03), Math.max(r[1], q[1] + .03), Math.min(r[2], q[2] - .03), Math.min(r[3], q[3] - .03)]).filter(q => q[a + 2] - q[a] > .4 && q[3 - a] > q[1 - a]) : [r];
      // k.mat: các mặt sàn, đáy bể bên dưới [đa giác, lỗ, cao độ], xếp từ cao xuống thấp; k.dat: cao độ đất. Chân giáo đứng đúng trên mặt có thật, không có mặt đỡ thì không dựng
      const nen = (x, y) => { if (!k.mat) return k.zf; const m = k.mat.find(m => m[2] < k.zf + .05 && trong([x, y], m[0], m[1])); return m ? m[2] : k.dat != null ? k.dat : null; }, cotO = (x, y, z) => { for (const [a, b] of [[0, 0], [.1, .1], [-.1, .1], [.1, -.1], [-.1, -.1]]) if (vuong([x + a, y + b, z])) return true; return false; };
      const dung1 = (x, y) => { const z = nen(x, y); return z != null && !cotO(x, y, z + .5) && !cotO(x, y, Math.min(zD, z + 2)) && [[.09, 0], [-.09, 0], [0, .09], [0, -.09]].every(([a, b]) => nen(x + a, y + b) === z) ? z : null; };
      const T0 = Z0 + .3, tangO = z => { const L = []; for (let t = T0 + Math.ceil((z + .3 - T0) / 1 - .01); t < zD - .25; t += 1) L.push(t); return L; }, chanO = new Map(), chung = (a, b) => { const A = tangO(chanO.get(a)), B = tangO(chanO.get(b)); return A.length < B.length ? A : B; };
      const cot = new Map(), id = (i, j) => i * 1000 + j; k.gx.forEach((x, i) => k.gy.forEach((y, j) => { const z0 = tr(x, y) && khoang(x, y) >= 0 ? dung1(x, y) : null; if (z0 != null) { chanO.set(id(i, j), z0); const D = duoiDam(x, y), zx = D ? null : zXien(x, y); cot.set(id(i, j), D && D.z != null ? D.z - D.h - VAN - .15 : D ? zD : zx != null ? zx - .3 : zS); } }));
      const kichChan = (x, y, z) => min(() => { const f = z - .17; box(x - .12, y - .12, f, x + .12, y + .12, f + .03, C.go); box(x - .075, y - .075, f + .03, x + .075, y + .075, f + .038, C.kich); rod([[x, y, f + .03], [x, y, z + .03]], .036, C.kich); });
      const kichU = (x, y, z0, z) => { rod([[x, y, z0 - .03], [x, y, z]], .036, C.kich); min(() => { box(x - .065, y - .065, z - .008, x + .065, y + .065, z, C.kich); for (const s of [-1, 1]) box(x + s * .035 - .004, y - .05, z, x + s * .035 + .004, y + .05, z + .07, C.kich); }); };
      const tai = (x, y, z) => min(() => { for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) box(x + a * .038 - .018, y + b * .038 - .018, z - .03, x + a * .038 + .018, y + b * .038 + .018, z + .03, C.nem); });
      const dinhCay = z => z - .22, coDuoi = (p, m) => phu.some(q => q.z1 < p.z0 && m[0] > q.r[0] - .02 && m[0] < q.r[2] + .02 && m[1] > q.r[1] - .02 && m[1] < q.r[3] + .02);
      // cây chống dưới tim dầm. Có giằng chạy ngang dưới tim dầm thì đứng trên giằng; không có (dầm biên, dầm cạnh ô trống) thì là cây giáo nguyên từ mặt nền, neo vào hàng giáo bên trong
      const giua = []; for (const D of k.dam) { const r = D.r, a = D.a, c = (r[1 - a] + r[3 - a]) / 2, G = a ? k.gx : k.gy, zd = (D.z != null ? D.z - D.h : k.zd) - VAN - .15;
        (a ? k.gy : k.gx).forEach((u, n) => { if (u < r[a] - .05 || u > r[a + 2] + .05) return; const [x, y] = a ? [c, u] : [u, c]; if (!tr(x, y) || khoang(x, y) < 0 || cotO(x, y, zd - .3)) return;
          const m = G.findIndex(v => v > c), ke = m > 0 ? (a ? [id(m - 1, n), id(m, n)] : [id(n, m - 1), id(n, m)]) : [], gan = Math.min(...G.map(v => Math.abs(v - c))), q = G.findIndex(v => Math.abs(Math.abs(v - c) - gan) < 1e-9), t = ke.length && G[m] - G[m - 1] < 1.6 && ke.every(z => cot.has(z) && khoang(k.gx[Math.floor(z / 1000)], k.gy[z % 1000]) === khoang(x, y)) ? chung(...ke).filter(z => z < zd - .5) : [];
          if (gan < .03 && cot.has(a ? id(q, n) : id(n, q))) return;                       // đã có cây giáo ngay dưới tim dầm
          if (t.length) { giua.push({ x, y, a, zd, z0: t[t.length - 1] + .02 }); return; }
          let x1 = x, y1 = y, z = dung1(x, y); for (const w of [.2, -.2, .4, -.4]) if (z == null) { const X = a ? x : x + w, Y = a ? y + w : y; if (a ? Y > r[1] && Y < r[3] : X > r[0] && X < r[2]) { z = dung1(X, Y); if (z != null) { x1 = X; y1 = Y; } } } if (z == null) return; const tua = [m - 1, m].filter(z => z >= 0 && z < G.length && Math.abs(G[z] - c) < 1.6).map(z => a ? [id(z, n), G[z], y] : [id(n, z), x, G[z]]).filter(z => cot.has(z[0]) && khoang(z[1], z[2]) === khoang(x, y)); giua.push({ x: x1, y: y1, a, zd, z0: z, nguyen: 1, tua: x1 === x && y1 === y ? tua : tua.map(q => a ? [q[0], q[1], y] : [q[0], x, q[2]]) }); }); }
      // thanh giằng nối hai cây giáo, không nối xuyên qua tường, cột
      const noiO = (x, y, u, v, L) => { for (const t of L) rod([[x, y, t], [u, v, t]], .042, C.giang); };
      lop("giao", "thao", {}, () => {
        k.gx.forEach((x, i) => k.gy.forEach((y, j) => { if (!cot.has(id(i, j))) return; const noi = (u, v) => khoang(u, v) === khoang(x, y), zt = dinhCay(cot.get(id(i, j))), zc = chanO.get(id(i, j)) + .17; if (zt < zc + .3) return; kichChan(x, y, zc); rod([[x, y, zc], [x, y, zt]], .049, C.nem); for (const t of tangO(zc - .17)) if (t < zt) tai(x, y, t);
          for (const [a, b, u, v] of [[i + 1, j, k.gx[i + 1], y], [i, j + 1, x, k.gy[j + 1]]]) if (cot.has(id(a, b)) && noi(u, v) && Math.hypot(u - x, v - y) < 1.6) noiO(x, y, u, v, chung(id(i, j), id(a, b)).filter(t => t < Math.min(zt, dinhCay(cot.get(id(a, b))))));
          // giằng chéo cho ô biên
          for (const [a, b, p, q] of [[i + 1, j, 0, 1], [i, j + 1, 1, 0]]) if (cot.has(id(a, b)) && (i + j) % 3 === 0 && (!cot.has(id(i - q, j - p)) || !cot.has(id(i + q, j + p)) || i - q < 0 || j - p < 0)) { const u = k.gx[a], v = k.gy[b], L = chung(id(i, j), id(a, b)); if (noi(u, v) && Math.hypot(u - x, v - y) < 1.6) for (let t = 0; t + 1 < L.length; t++) rod(t % 2 ? [[u, v, L[t]], [x, y, L[t + 1]]] : [[x, y, L[t]], [u, v, L[t + 1]]], .042, C.cheo); }
        }));
        for (const g of giua) if (g.nguyen) { const zt = dinhCay(g.zd), L = tangO(g.z0).filter(t => t < zt); kichChan(g.x, g.y, g.z0 + .17); rod([[g.x, g.y, g.z0 + .17], [g.x, g.y, zt]], .049, C.nem); for (const t of L) tai(g.x, g.y, t); for (const [n, u, v] of g.tua) noiO(g.x, g.y, u, v, L.filter(t => t > chanO.get(n) + .25)); }
      });
      lop("da", "thao", {}, () => {
        for (const g of giua) { const P = v => g.a ? [g.x + v, g.y] : [g.x, g.y + v];
          if (g.nguyen) kichU(g.x, g.y, dinhCay(g.zd), g.zd); else { rod([[g.x, g.y, g.z0], [g.x, g.y, g.zd - .2]], .049, C.da); min(() => { for (const s of [-1, 1]) rod([[...P(s * .3), g.z0], [g.x, g.y, g.z0 + .4]], .03, C.da); }); kichU(g.x, g.y, g.zd - .2, g.zd); }
          // chống xiên hai bên đỡ đầu đà ngang, giữ được phần vươn ra mép sàn
          for (const s of [-1, 1]) rod([[g.x, g.y, g.zd - .45], [...P(s * .36), g.zd + .08]], .03, C.da); }
        for (const D of k.dam) { const zD = (D.z != null ? D.z - D.h : k.zd) - VAN - .15, r = D.r, a = D.a, c = (r[1 - a] + r[3 - a]) / 2, w = (r[3 - a] - r[1 - a]) / 2, P = (u, v) => a ? [c + v, u] : [u, c + v];
          for (const q of doan(r, a)) { const v0 = k.trong ? q[1 - a] - c : -w - .3, v1 = k.trong ? q[3 - a] - c : w + .3; beam([...P(q[a], (v0 + v1) / 2), zD + .05], [...P(q[a + 2], (v0 + v1) / 2), zD + .05], .05, .1, C.hop); for (const u of range(q[a] + .06, q[a + 2] - .06, .3)) beam([...P(u, v0), zD + .125], [...P(u, v1), zD + .125], .05, .05, C.hop); } }
        for (const [n, D] of cot) { const x = k.gx[Math.floor(n / 1000)], y = k.gy[n % 1000]; kichU(x, y, dinhCay(D), D); }
        for (const o of k.o) { if (khoang((o[0] + o[2]) / 2, (o[1] + o[3]) / 2) < 0) continue; for (const x of k.gx) if (x > o[0] + .05 && x < o[2] - .05) beam([x, o[1] + .1, zS + .05], [x, o[3] - .1, zS + .05], .05, .1, C.hop); for (const y of range(o[1] + .15, o[3] - .15, .3)) beam([o[0] + .09, y, zS + .125], [o[2] - .09, y, zS + .125], .05, .05, C.hop); }
      });
      // ván đáy và ván thành: có bước tháo thành riêng thì thành dầm, mép sàn mất trước, ván đáy ở lại với giáo
      const van = (day0, thanh0) => {
        if (day0) for (const D of k.dam) { const r = D.r, a = D.a, zd = D.z != null ? D.z - D.h : k.zd, day = zd - VAN; for (let u = r[a]; u < r[a + 2]; u += 2.44) { const v = Math.min(r[a + 2], u + 2.44); a ? box(r[0], u, day, r[2], v, zd, C.van) : box(u, r[1], day, v, r[3], zd, C.van); } }
        if (thanh0) for (const D of k.dam) if (D.z != null) for (const s of canh(gR(D.r), .5)) doc(s, 0, s.l, VAN / 2, VAN, D.z - D.h - VAN, D.z, C.van);
        if (thanh0) for (const g of dam) for (const s of canh(g, .1)) { const m = at(s, s.l / 2, .15, 0), P = oPhu(m[0], m[1]), go = P.filter(p => p.z1 > k.z - .01)[0], ha = P.filter(p => p.z1 < k.z - .01)[0], bien = !tr(m[0], m[1]) || !!ha, top = go ? go.z0 - VAN : bien ? k.z : zs, day = ha ? ha.z1 : (e.kcDoi ? g.z0 : k.zd) - VAN; doc(s, 0, s.l, VAN / 2, VAN, day, top, C.van); if (s.l > .6 && !ha) { doc(s, 0, s.l, VAN + .075, .05, day + .01, day + .06, C.go); for (const t of range(.1, s.l - .1, .5)) { dung(s, t, VAN + .025, .04, day, Math.min(top, vs) - (bien ? 0 : .05), C.go); min(() => beam(at(s, t, .09, day + .25), at(s, t, .33, day + .03), .04, .04, C.go)); } } }
        if (thanh0) for (const g of san) for (const s of canh(g, .3)) { const m = at(s, s.l / 2, -.1, 0); if (!duoiDam(m[0], m[1])) doc(s, 0, s.l, VAN / 2, VAN, vs, k.z, C.van); }
        // gờ biên, sàn hạ: ván đáy, ván mép, thanh đỡ dưới gờ
        if (!day0) return;
        for (const p of phu) box(p.r[0], p.r[1], p.z0 - VAN, p.r[2], p.r[3], p.z0, C.van); bienPhu((s, p) => { doc(s, 0, s.l, VAN / 2, VAN, p.z0 - VAN, p.z1, C.van); if (p.z1 > k.z - .01) for (const t of range(.15, s.l - .15, .6)) {
          // môi trên: thanh đứng nằm ngoài ván thành, tay ngang đỡ ván đáy. Có môi dưới thì khoảng giữa hai môi để trống, không chống lên bê tông môi dưới
          dung(s, t, VAN + .03, .05, day, p.z1, C.go); beam(at(s, t, VAN + .03, p.z0 - VAN - .03), at(s, t, -.16, p.z0 - VAN - .03), .04, .06, C.go); if (!coDuoi(p, at(s, t, -.05, 0))) dung(s, t, -.04, .05, day - .05, p.z0 - VAN - .06, C.go); } });
        for (const q of xien) { const n = 4; for (let i = 0; i < n; i++) face([diem(q, i / n, 0, -.142), diem(q, (i + 1) / n, 0, -.142), diem(q, (i + 1) / n, 1, -.142), diem(q, i / n, 1, -.142)], C.van); for (const v of [.15, .5, .85]) beam(diem(q, .02, v, -.2), diem(q, .98, v, -.2), .05, .1, C.hop); }
        for (const o of k.o) { const nx = Math.max(1, Math.round((o[2] - o[0]) / 1.22)), ny = Math.max(1, Math.round((o[3] - o[1]) / 1.22)), w = (o[2] - o[0]) / nx, h = (o[3] - o[1]) / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) box(o[0] + i * w + .002, o[1] + j * h + .002, vs, o[0] + (i + 1) * w - .002, o[1] + (j + 1) * h - .002, zs, C.van); }
      };
      if (has.has("thanh")) { lop("van", "thanh", {}, () => van(false, true)); lop("van", "thao", {}, () => van(true, false)); } else lop("van", "thao", {}, () => van(true, true));
      lop("thep", null, { st: 1, an: "bt" }, () => { for (const D of k.dam) thepDam(D, k.zd, k.z - .015); thepO(); });
      // cây chống giữ lại dưới dầm và giữa ô sàn lớn
      lop("thao", "thaoch", {}, () => {
        const chong = (x, y, z) => { if (khoang(x, y) < 0) return; const f = dung1(x, y); if (f == null || vuong([x, y, z - .3], true)) return; kichChan(x, y, f + .17); rod([[x, y, f + .17], [x, y, z - .2]], .049, C.nem); for (const t of [.5, 1.5]) tai(x, y, f + t); kichU(x, y, z - .2, z); };
        for (const D of k.dam) { const r = D.r, a = D.a, c = (r[1 - a] + r[3 - a]) / 2, G = [r[a], ...(D.g || []).filter(q => q > r[a] + .6 && q < r[a + 2] - .6), r[a + 2]]; for (let i = 0; i + 1 < G.length; i++) { const l = G[i + 1] - G[i]; if (l < 2) continue; for (const f of l > 4 ? [.27, .73] : [.5]) { const u = G[i] + l * f, p = a ? [c, u] : [u, c], q = a ? [0, .3] : [.3, 0]; if (!tr(p[0], p[1])) continue; chong(p[0], p[1], k.zd - .11); beam([p[0] - q[0], p[1] - q[1], k.zd - .05], [p[0] + q[0], p[1] + q[1], k.zd - .05], .1, .1, C.hop); } } }
        for (const o of k.o) if ((o[2] - o[0]) * (o[3] - o[1]) > 9) { const x = (o[0] + o[2]) / 2, y = (o[1] + o[3]) / 2; if (!tr(x, y) || khoang(x, y) < 0) continue; chong(x, y, zs - .11); beam([x, y - .3, zs - .05], [x, y + .3, zs - .05], .1, .1, C.hop); }
      });
    }

    // ---------------- đáy bể ----------------
    if (k.t === "day") {
      const G = e.geo.filter(g => g.k === "ex"), lon = G.reduce((a, g) => Math.abs(area(g.o)) - (g.h || []).reduce((s, h) => s + Math.abs(area(h)), 0) > a[0] ? [Math.abs(area(g.o)) - (g.h || []).reduce((s, h) => s + Math.abs(area(h)), 0), g] : a, [0, G[0]])[1], z1 = lon.z1, zb = lon.z0, z0 = Math.min(...G.map(g => g.z0)), ban = G.filter(g => Math.abs(g.z1 - z1) < .01), duoi = G.filter(g => g.z0 < zb - .01), X = ban.flatMap(g => g.o.map(p => p[0])), Y = ban.flatMap(g => g.o.map(p => p[1])), R = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
      const chu = g => [Math.min(...g.o.map(p => p[0])), Math.min(...g.o.map(p => p[1])), Math.max(...g.o.map(p => p[0])), Math.max(...g.o.map(p => p[1]))];
      lop("dao", "lap", {}, () => { key = .5; ho(R, z0 - .1, k.gl); key = null; });
      const lot = (g, z) => { for (const y of range(chu(g)[1] + .125, chu(g)[3] - .125, .25)) for (const [a, b] of quet(g, 0, y)) for (let x = a - .1; x < b + .1; x += 3) box(x, y - .13, z - .1, Math.min(b + .1, x + 3), y + .13, z, C.lot); };
      lop("lot", null, { an: "bt" }, () => { for (const g of duoi) lot(g, g.z0); });
      lop("gach", null, { an: "bt" }, () => { for (const g of duoi) for (const s of canh(g, .2)) for (let t = 0; t < s.l; t += 1.5) doc(s, t, Math.min(s.l, t + 1.48), .05, .1, g.z0, zb, C.gach); for (const g of ban) for (const s of canh(g, .2)) doc(s, 0, s.l, .05, .1, zb, z1, C.gach); });
      lop("lot2", null, { an: "bt" }, () => { for (const g of ban) lot(g, zb); });
      lop("thep", null, { st: 1, an: "bt" }, () => { for (const D of k.dam || []) thepDam(D); for (const g of duoi) if (!k.dam && (g.h && g.h.length || duoi.length > 1)) luoi(g, g.z0 + .05, 16, .15, 16, .15, C.thep); const [d, s] = k.l || [14, .15]; for (const g of ban) { luoi(g, zb + .05, d, s, d, s, C.thep); luoi(g, z1 - .07, d, s, d, s, C.moi); } });
      lop("lap", null, { xem: 1 }, () => { for (const s of canh(gR(R))) face([[...at(s, -.6, .15, 0).slice(0, 2), k.gl], [...at(s, s.l + .6, .15, 0).slice(0, 2), k.gl], [...at(s, s.l + 1.4, 1.4, 0).slice(0, 2), k.gl], [...at(s, -1.4, 1.4, 0).slice(0, 2), k.gl]], C.lap); });
    }
    // ---------------- bể ngầm nhỏ (bể bơm, bể tự hoại): b = [{ r, z0 đáy, z1 mặt đáy }], khối xếp theo k.nhom: đáy, thành, nắp đan ----------------
    if (k.t === "be") {
      const N = k.b.length, moi = f => k.b.forEach((b, j) => { key = (j + .5) / N; f(b, e.geo[N + j]); key = null; }), [d, a] = k.l;
      lop("dao", "lap", {}, () => moi(b => ho(b.r, b.z0 - .1, k.gl, false, k.gh)));
      lop("lot", null, {}, () => moi(b => { const r = noR(b.r, .1); box(r[0], r[1], b.z0 - .1, r[2], r[3], b.z0, C.lot); }));
      lop("thep", null, { st: 1, an: "btv" }, () => moi((b, g) => { luoi(gR(b.r), b.z0 + .05, d, a, d, a, C.thep); luoi(gR(b.r), b.z1 - .05, d, a, d, a, C.moi); for (const s of canh(g, .1)) thepVach(Object.assign({}, g, { z0: b.z0 + .05 }), s, d, a, d, a); }));
      lop("vk", "thao", {}, () => moi((b, g) => { for (const s of canh(gR(b.r))) thanh(s, b.z0, b.z1, b.z0 - .1, true); for (const s of canh(g, .1)) vanVach(g, s, .5); }));
      lop("lap", null, { xem: 1 }, () => moi(b => { const s = .6 + Math.max(0, k.gl - b.z0 + .1) * .5; rect(noR(b.r, s), k.gl + .002, C.lap); }));
    }
    // ---------------- vách ----------------
    if (k.t === "vach") {
      const S = e.geo.flatMap(g => canh(g, .05).map(s => [g, s])), N = S.length, moi = f => S.forEach(([g, s], j) => { key = (j + .5) / N; f(g, s); key = null; });
      // k.l: thép [đứng d, bước, ngang d, bước] của vách bao ngoài và vách ngăn trong. Vách thấp dưới 1,5 m tính như vách ngăn
      const VL = k.l || [[14, .15, 12, .15], [14, .15, 12, .15]], th = (g, s) => { const m = at(s, s.l / 2, 0, 0); return VL[g.z1 - g.z0 >= 1.5 && Math.min(m[0] - bb[0], m[1] - bb[1], bb[2] - m[0], bb[3] - m[1]) < .45 ? 0 : 1]; };
      lop("thep", null, { st: 1, an: "bt" }, () => { moi((g, s) => thepVach(g, s, ...th(g, s))); for (const c of k.c || []) { for (const [x, y, , d] of thanhCot(c)) rod([[c.x + x, c.y + y, c.z0 + .03], [c.x + x, c.y + y, c.z1 - .03]], d / 1000, C.thep); for (const z of range(c.z0 + .05, c.z1 - .05, .15)) { dai1(c.x, c.y, c.hx - .027, c.hy - .027, z, .008); dai2(c, z, .008); } } });
      if (k.cho) lop("thep", "bt2", { st: 1, den: k.den }, () => moi((g, s) => { const [d1, s1] = th(g, s); for (const t of range(.05, s.l - .05, s1)) rod([at(s, t, -.04, g.z1), at(s, t, -.04, g.z1 + k.cho)], d1 / 1000, C.cho); }));
      lop("vk", "thao", {}, () => moi((g, s) => vanVach(g, s)));
    }
    // ---------------- cầu thang ----------------
    if (k.t === "thang") {
      const G = e.geo.map(g => [Math.min(...g.o.map(p => p[0])), Math.min(...g.o.map(p => p[1])), Math.max(...g.o.map(p => p[0])), Math.max(...g.o.map(p => p[1])), g.z0, g.z1]), N = G.length, moi = f => G.forEach((g, j) => { key = (j + .5) / N; f(g, j); key = null; });
      lop("van", "thao", {}, () => moi((g, j) => { const san = g[2] - g[0] > .9 && g[3] - g[1] > .9; box(g[0], g[1], g[4] - VAN, g[2], g[3], g[4], C.van); for (const s of canh(gR(g))) if (san ? !G.some((q, i) => i !== j && Math.abs(q[4] - g[4]) < .5 && trong(at(s, s.l / 2, .1, 0), gR(q).o)) : s.l > .5) doc(s, 0, s.l, san ? VAN / 2 : -VAN / 2, VAN, san ? g[4] : g[5] - .17, g[5], C.van);
        const x = (g[0] + g[2]) / 2, y = (g[1] + g[3]) / 2, ngang = g[2] - g[0] > g[3] - g[1]; if (!san && j % 3) return; for (const s of [-1, 1]) for (const v of san ? [-1, 1] : [0]) { const px = ngang ? x + s * (g[2] - g[0]) * .35 : x + v * (g[2] - g[0]) * .35, py = ngang ? y + v * (g[3] - g[1]) * .35 : y + s * (g[3] - g[1]) * .35; if (g[4] - k.zf > .3) { rod([[px, py, k.zf], [px, py, g[4] - .12]], .049, C.nem); } } if (g[4] - k.zf > .3) ngang ? beam([g[0], y, g[4] - .07], [g[2], y, g[4] - .07], .05, .1, C.hop) : beam([x, g[1], g[4] - .07], [x, g[3], g[4] - .07], .05, .1, C.hop); }));
      lop("thep", null, { st: 1, an: "bt" }, () => moi((g, j) => { const n = G[j + 1], san = g[2] - g[0] > .9 && g[3] - g[1] > .9; const [d1, s1, d2] = k.th || [12, .15, 10]; if (san) { luoi(gR(g), g[4] + .03, d1, s1, d1, s1, C.thep); return; } const x = (g[0] + g[2]) / 2, y = (g[1] + g[3]) / 2, ngang = g[2] - g[0] > g[3] - g[1]; rod(ngang ? [[g[0] + .03, y, g[4] + .045], [g[2] - .03, y, g[4] + .045]] : [[x, g[1] + .03, g[4] + .045], [x, g[3] - .03, g[4] + .045]], d2 / 1000, C.dai); if (!n || n[4] < g[4]) return; const w = ngang ? g[2] - g[0] : g[3] - g[1]; for (const t of range(-w / 2 + .05, w / 2 - .05, s1)) { const nx = (n[0] + n[2]) / 2, ny = (n[1] + n[3]) / 2; if (Math.hypot(nx - x, ny - y) > .6) return; rod(ngang ? [[x + t, y, g[4] + .03], [x + t, ny, n[4] + .03]] : [[x, y + t, g[4] + .03], [nx, y + t, n[4] + .03]], d1 / 1000, C.thep); } }));
    }
    // ---------------- tường: mạch vữa khi xem từng bước, lớp trát ----------------
    if (k.t === "tuong") {
      const S = e.geo.filter(g => g.k === "ex").flatMap(g => canh(g, .05).map(s => [g, s])), N = S.length, moi = f => S.forEach(([g, s], j) => { key = (j + .5) / N; f(g, s); key = null; });
      const chua = new Set(); if (e.nhip && has.has("khoa")) { let i = 0; for (const b of e.nhip) for (let j = 0; j < b.n; j++, i++) if (b.kh && e.geo[i].z1 > b.z1 - .03) chua.add(e.geo[i]); } const dinh = g => chua.has(g) ? g.z1 - .22 : g.z1;
      lop("xay", null, { xem: 1 }, () => { for (const [g, s] of S) { let r = 0; for (let z = g.z0 + .1; z < dinh(g) - .02; z += .1, r++) { key = (z - g.z0) / (g.z1 - g.z0) * .999; doc(s, 0, s.l, .001, .006, z - .006, z + .006, C.vua); for (let t = r % 2 ? .1 : .2; t < s.l; t += .2) beam(at(s, t, .001, z - .1), at(s, t, .001, z), .01, .01, C.vua); } } key = null; });
      if (e.nhip && has.has("khoa")) { const Q = (typeof window !== "undefined" ? window.Nhip : require("./nhip.js")); lop("khoa", "trat", { xem: 1 }, () => { for (const b of e.nhip) for (const r of b.kh || []) for (const [a, c, w, h, m] of Q.gachKhoa(r, b.z1)) beam(a, c, w, h, Q.MAU[m]); }); }
      lop("trat", null, { tt: 1 }, () => moi((g, s) => { for (let t = 0; t < s.l; t += 1.5) doc(s, t - .008, Math.min(s.l + .008, t + 1.5), .0085, .015, g.z0, g.z1, C.trat); }));
    }
    return L;
  }
  return { make, canh, quet, trong, C };
});
