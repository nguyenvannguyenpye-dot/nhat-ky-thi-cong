// Mặt bằng tổng thể 3D: các hạng mục đứng trên ảnh mặt bằng, khối lượng hiện tới đúng phần đã làm; khung bên cạnh là hình khi hoàn thành.
// Hạng mục có mô hình riêng (HM08) dùng đúng khối của mô hình; hạng mục khác là khối minh họa dựng từ đường bao trên mặt bằng.
(function (root, f) { const o = f(root); if (typeof module === "object" && module.exports) module.exports = o; else Object.assign(root, o); })(typeof self !== "undefined" ? self : this, function (root) {
  // ---------- xếp công tác vào phần nhà: cb chuẩn bị, mong, than (kèm tầng), mai, ht (xây trát, hoàn thiện) ----------
  function phanViec(t) {
    const s = String((t.name || "") + " | " + (t.group || "")).normalize("NFC").toLowerCase(), n = String(t.name || "").normalize("NFC").toLowerCase(), m = n.match(/tầng\s*(\d+|trệt)/) || s.match(/tầng\s*(\d+|trệt)/), f = m ? (m[1] === "trệt" ? 1 : +m[1]) : null;
    const mong = /móng|đào|bê tông lót|c[ổỗ] cột|lấp|cọc(?! mốc)|thế ván khuôn|đáy bể|tự hoại|đà kiềng/;
    if (/bàn giao|định vị|chuẩn bị|thí nghiệm|cột mốc|lán trại|huy động/.test(n)) return { k: "cb" }; if (mong.test(n)) return { k: "mong" };
    if (/xây|trát|\btô\b|sơn|ốp|lát |hoàn thiện|cửa|trần|chống thấm|mep|điện|nước|lan can/.test(n) && !/ván khuôn|bê tông|cốt thép/.test(n)) return { k: "ht" };
    if (/\bmái\b|tầng mái|tum|kèo|xà gồ|lợp|tôn(?!g)/.test(n) && !/^(thi công |lắp đặt |đổ bê tông )*cột /.test(n)) return { k: "mai" }; if (/cột|dầm|sàn|cầu thang|vách|bê tông|cốt thép|ván khuôn|cốp pha|coppha/.test(n)) return { k: "than", f };
    if (mong.test(s)) return { k: "mong" }; if (/hoàn thiện/.test(s)) return { k: "ht" }; if (/mái/.test(s)) return { k: "mai" }; if (/thân|kết cấu/.test(s)) return { k: "than", f }; return { k: "ht" };
  }
  // % từng phần nhà từ % các công tác; phần sau đã làm mà phần trước không có trong bảng thì coi phần trước đã xong
  function phanNha(L, p, tang) {
    const W = {}, add = (k, w, v) => { const x = W[k] || (W[k] = [0, 0]); x[0] += w; x[1] += w * v; };
    for (const t of L) { const q = phanViec(t), v = p(t), w = t.w || 1; if (q.k === "than") { if (q.f) add("t" + Math.min(tang, q.f), w, v); else for (let i = 1; i <= tang; i++) add("t" + i, w / tang, v); } else if (q.k !== "cb") add(q.k, w, v); }
    const O = ["mong", ...Array.from({ length: tang }, (_, i) => "t" + (i + 1)), "mai"], R = {}; for (const k of [...O, "ht"]) R[k] = W[k] ? W[k][1] / W[k][0] : 0;
    for (let i = O.length - 2; i >= 0; i--) if (!W[O[i]] && O.slice(i + 1).some(k => R[k] > 0)) R[O[i]] = 1; return R;
  }

  function SiteView3D(o) {   // o: cv, site, mau (mô hình riêng theo mã), COL
    const T = root.T3, V3 = T.Vector3, { cv, site } = o, tl = site.tl || .41; let dirty = false, hien = false; const  R = new T.WebGLRenderer({ canvas: cv, antialias: true }), scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, 2, 6000), ctl = new T.OrbitControls(cam, cv);
    R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.localClippingEnabled = true; scene.background = new T.Color(0xcfe0ee); scene.add(new T.HemisphereLight(0xffffff, 0x8f9a86, 2.2)); const sun = new T.DirectionalLight(0xffffff, 2.1); sun.position.set(-300, 500, 260); scene.add(sun);
    ctl.maxPolarAngle = Math.PI * .47; ctl.minDistance = 25; ctl.maxDistance = 1900; ctl.zoomToCursor = true;
    const W = site.w * tl, H = site.h * tl, tex = new T.Texture(); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; const im = new Image(); im.onload = () => { tex.image = im; tex.needsUpdate = true; draw(); }; im.src = site.img;
    const dat = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshBasicMaterial({ map: tex })); dat.rotation.x = -Math.PI / 2; dat.position.set(W / 2, 0, H / 2); scene.add(dat);
    const items = new Map(), lam = (c, P) => new T.MeshLambertMaterial({ color: c, side: T.DoubleSide, clippingPlanes: P, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), strip = g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal") n.deleteAttribute(k); return n; };
    const TU = { khung: 0xcfcac0, mong: 0xa9a69e, tuong: 0xf1e8d6, ngoi: 0xb4552f, nuoc: 0x3a9fd6, san: 0x4fae90, thep: 0x8fa3b5, da: 0x7c786f, cua: 0x6a4a30, kinh: 0x7fa6b8, bac: 0xa9a7a2 };   // màu vật liệu ở khung Hoàn thành
    // một mảnh khối: g hình, k phần nhà, c màu vật liệu, ax "y" mọc lên hoặc véc tơ ngang trải dần, [a, b] đoạn % của phần nhà mà mảnh này chiếm
    function manh(it, g, k, c, ax, a, b, ext) {
      const pl = new T.Plane(ax === "y" ? new V3(0, -1, 0) : new V3(-ax[0], 0, -ax[1]), 0), P = g.attributes.position; let lo = Infinity, hi = -Infinity; for (let i = 0; i < P.count; i++) { const v = ax === "y" ? P.getY(i) : P.getX(i) * ax[0] + P.getZ(i) * ax[1]; if (v < lo) lo = v; if (v > hi) hi = v; }
      const m = new T.Mesh(g, lam(c, [pl])), l = new T.LineSegments(new T.EdgesGeometry(g, 28), new T.LineBasicMaterial({ color: 0x33475a, transparent: true, opacity: .45, clippingPlanes: [pl] })); m.userData.c = it.code; it.G.add(m, l); it.M.push(Object.assign({ m, l, k, c, pl, lo, hi, a, b }, ext));
    }
    const dai = P => { let L = 0, d = [1, 0]; P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > L) { L = l; d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; } }); return d; };
    const duc = (P, y0, y1) => { const s = new T.Shape(P.map(p => new T.Vector2(p[0], -p[1]))), g = new T.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); return strip(g); };
    const hop = (x, y, z, a, b, c, goc) => { const g = new T.BoxGeometry(a, b, c); if (goc) g.applyMatrix4(new T.Matrix4().makeRotationY(goc)); g.translate(x, y, z); return strip(g); };
    // hình chữ nhật bao theo cạnh dài, trả về bốn góc
    function bao(P) { const u = dai(P), v = [-u[1], u[0]], A = P.map(p => p[0] * u[0] + p[1] * u[1]), B = P.map(p => p[0] * v[0] + p[1] * v[1]), a0 = Math.min(...A), a1 = Math.max(...A), b0 = Math.min(...B), b1 = Math.max(...B), q = (a, b) => [u[0] * a + v[0] * b, u[1] * a + v[1] * b]; return a1 - a0 >= b1 - b0 ? [q(a0, b0), q(a1, b0), q(a1, b1), q(a0, b1)] : [q(a0, b1), q(a0, b0), q(a1, b0), q(a1, b1)]; }
    function maiDoc(P, y, h) { // mái bốn mái theo hình chữ nhật bao, vươn 0,6 m
      const Q = bao(P), c = [0, 1].map(i => (Q[0][i] + Q[1][i] + Q[2][i] + Q[3][i]) / 4), N = Q.map(p => { const l = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1; return [p[0] + (p[0] - c[0]) / l * .8, p[1] + (p[1] - c[1]) / l * .8]; }), d = (a, b) => Math.hypot(N[a][0] - N[b][0], N[a][1] - N[b][1]), t = Math.min(.5, d(1, 2) / 2 / d(0, 1)), g1 = [0, 1].map(i => (N[0][i] + N[3][i]) / 2), g2 = [0, 1].map(i => (N[1][i] + N[2][i]) / 2), r1 = [0, 1].map(i => g1[i] + (g2[i] - g1[i]) * t), r2 = [0, 1].map(i => g2[i] + (g1[i] - g2[i]) * t);
      const v = [], tri = (...L) => { for (const [p, z] of L) v.push(p[0], z, p[1]); }, a = N.map(p => [p, y]), e = [r1, y + h], f = [r2, y + h]; tri(a[0], a[1], f, a[0], f, e); tri(a[1], a[2], f); tri(a[2], a[3], e, a[2], e, f); tri(a[3], a[0], e); tri(a[0], a[2], a[1], a[0], a[3], a[2]); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
    }
    function khoi(it) {
      const S = it.it; for (const [i, poly] of (S.polys || []).entries()) {
        const n = (S.tangs || [])[i] || it.tang;
        const P = poly.map(p => [p[0] * tl, p[1] * tl]), u = dai(P); if (it.loai === "nuoc") { manh(it, duc(P, 0, .5), "mong", TU.nuoc, u, 0, 1, { mot: 1 }); continue; } if (it.loai === "san") { manh(it, duc(P, 0, .3), "mong", TU.san, u, 0, 1, { mot: 1 }); continue; }
        const y0 = .6, hT = 3.6; manh(it, duc(P, 0, y0), "mong", TU.mong, u, 0, 1);
        for (let f = 1; f <= n; f++) {
          const y = y0 + (f - 1) * hT, C = [], K = [], B = [], cuoi = f === n; P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), N = Math.max(1, Math.round(l / 5.5)), d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], g = -Math.atan2(d[1], d[0]); if (l < .6) return;
            for (let j = 0; j < N; j++) { const t = (j + .02) / N * l, w = l / N; C.push(hop(p[0] + d[0] * t, y + (hT - .3) / 2, p[1] + d[1] * t, .4, hT - .3, .4, g)); if (w > 2) B.push(hop(p[0] + d[0] * (t + w / 2), y + 1.65, p[1] + d[1] * (t + w / 2), Math.min(2.4, w * .55), 1.5, .3, g)); }
            K.push(hop((p[0] + q[0]) / 2, y + (hT - .3) / 2, (p[1] + q[1]) / 2, l, hT - .3, .2, g)); });
          manh(it, T.mergeGeometries(C, false), "t" + f, TU.khung, "y", 0, .45); manh(it, duc(P, y + hT - .3, y + hT), cuoi ? "mai" : "t" + f, TU.khung, u, cuoi ? 0 : .45, cuoi ? .7 : 1); const a = (f - 1) / n; manh(it, T.mergeGeometries(K, false), "ht", TU.tuong, "y", a * .8, (a + 1 / n) * .8); if (B.length) manh(it, T.mergeGeometries(B, false), "ht", 0x5d7f99, "y", .8, 1);
        }
        const yt = y0 + n * hT; const Q = bao(P), dt = L => Math.abs(L.reduce((s, p, i) => { const q = L[(i + 1) % L.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2; if (P.length < 13 && dt(P) > .7 * dt(Q) && !it.bang) { manh(it, maiDoc(P, yt, Math.min(4.5, Math.hypot(Q[1][0] - Q[2][0], Q[1][1] - Q[2][1]) * .22)), "mai", TU.ngoi, "y", .7, 1); }
      }
    }
    // mô hình riêng: đặt vào mặt bằng bằng góc quay, vị trí ghi trong file mặt bằng
    function rieng(it, m) {
      const [goc, x0, y0] = it.it.dat, a = goc * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), X = p => [x0 * tl + p[0] * ca - p[1] * sa, y0 * tl - (p[0] * sa + p[1] * ca)], UP = /^(cot|tuong|be|thang)$/, z0 = m.nen == null ? -.1 : m.nen;
      const v3 = p => { const q = X(p); return new V3(q[0], p[2] - z0 + .15, q[1]); }, bar = g => { const p = v3(g.a), q = v3(g.b), d = q.clone().sub(p), b = new T.BoxGeometry(g.w, g.h, d.length()), up = Math.abs(d.y) > .98 * d.length() ? new V3(1, 0, 0) : new V3(0, 1, 0); b.applyMatrix4(new T.Matrix4().lookAt(q, p, up)); p.add(q).multiplyScalar(.5); b.translate(p.x, p.y, p.z); return strip(b); }, quad = g => { const p = g.p.map(v3), b = new T.BufferGeometry(), v = []; for (const i of [0, 1, 2, 0, 2, 3]) v.push(p[i].x, p[i].y, p[i].z); b.setAttribute("position", new T.Float32BufferAttribute(v, 3)); b.computeVertexNormals(); return b; };
      const ex = g => { const s = new T.Shape(g.o.map(p => { const q = X(p); return new T.Vector2(q[0], -q[1]); })); for (const h of g.h || []) s.holes.push(new T.Path(h.map(p => { const q = X(p); return new T.Vector2(q[0], -q[1]); }))); const b = new T.ExtrudeGeometry(s, { depth: g.z1 - g.z0, bevelEnabled: false }); b.rotateX(-Math.PI / 2); b.translate(0, g.z0 - z0 + .15, 0); return strip(b); };
      const HI = root.Hinh(T, strip), dt = new T.Matrix4().makeRotationY(a).setPosition(x0 * tl, .15 - z0, y0 * tl), khoiG = g => g.k === "ex" ? ex(g) : g.k === "bar" ? bar(g) : g.k === "quad" ? quad(g) : HI[g.k](g).applyMatrix4(dt);
      for (const e of m.elements) { if (e.vat === "san") continue;   // sân, nền quanh nhà đã có trên ảnh mặt bằng
        if (e.nhip && window.Nhip) { nhipTuong(it, e, khoiG, z0); continue; } const L = e.geo.map(khoiG); if (!L.length) continue; const bx = new T.Box3(), P = e.geo.flatMap(g => g.k === "dung" || g.k === "hoagio" ? [g.a] : g.o || g.p || [g.a, g.b]), w = Math.max(...P.map(p => p[0])) - Math.min(...P.map(p => p[0])), d = Math.max(...P.map(p => p[1])) - Math.min(...P.map(p => p[1])); void bx; manh(it, T.mergeGeometries(L, false), "#" + e.id, /ngói/i.test(e.name) && e.vat === "gio" ? TU.ngoi : TU[e.vat] ? TU[e.vat] : e.vat === "bt" ? TU.khung : e.type === "tuong" ? TU.tuong : e.type === "thep" || e.level === "Mái tôn" ? TU.thep : TU.khung, UP.test(e.type) ? "y" : w >= d ? [ca, -sa] : [-sa, -ca], 0, 1); if (NHO.test(e.vat) || e.geo.some(g => g.k === "dung")) boNet(it); }
    }
    // chi tiết nhỏ (phào, gờ, cửa, lan can): nhìn từ xa nét viền dày thành mảng đen nên bỏ nét, chỉ giữ khối
    const NHO = /^(to|gio|cua|kinh|bac)$/, boNet = it => { it.M[it.M.length - 1].l.geometry = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute([], 3)); };
    // tường chia nhịp: đỉnh từng mảnh theo cao độ của nhịp, giống màn hạng mục
    function nhipTuong(it, e, ex, z0) {
      const L = e.geo.map(ex), K = L.map(g => new T.EdgesGeometry(g, e.geo.some(x => x.k === "dung") ? 180 : 28)), noi = D => ({ g: T.mergeGeometries(D, false), n: D.map(g => g.attributes.position.count) }), a = noi(L), b = noi(K), P = () => new T.Plane(new V3(0, -1, 0), 1e6); for (const x of [a, b]) x.p = x.g.attributes.position.array.slice();
      const m = new T.Mesh(a.g, lam(TU.tuong, [P()])), l = new T.LineSegments(b.g, new T.LineBasicMaterial({ color: 0x33475a, transparent: true, opacity: .45 })); m.frustumCulled = l.frustumCulled = false; m.userData.c = it.code; it.G.add(m, l); let cu = 0;
      it.M.push({ m, l, k: "#" + e.id, c: TU.tuong, cat(H) { if (cu === H) return; cu = H; const Z = H ? window.Nhip.cat(e, H) : null; for (const x of [a, b]) { const A = x.g.attributes.position; let i = 0; x.n.forEach((n, j) => { const an = Z && Z[j] < -999, h = Z ? Z[j] - z0 + .15 : 1e9; for (let q = 0; q < n; q++, i += 3) { A.array[i] = an ? 0 : x.p[i]; A.array[i + 1] = an ? -50 : Math.min(x.p[i + 1], h); A.array[i + 2] = an ? 0 : x.p[i + 2]; } }); A.needsUpdate = true; } } });
    }
    for (const S of site.items) {
      const G = new T.Group(), it = { it: S, code: S.code, G, M: [], tang: S.tang || 1, bang: !!S.maiBang, loai: /hồ bơi/i.test(S.name) && !/phụ trợ/i.test(S.name) ? "nuoc" : /sân tennis|đường/i.test(S.name) ? "san" : "nha" }; scene.add(G); items.set(S.code, it);
      const m = (o.mau || {})[S.code]; if (m && S.dat) { it.rieng = 1; rieng(it, m); } else khoi(it); const P = (S.polys || []).flat(), b = new T.Box3().setFromObject(G); it.neo = P.length ? new V3(S.at[0] * tl, b.max.y + 2, S.at[1] * tl) : new V3(S.at[0] * tl, 2, S.at[1] * tl); it.box = P.length ? b : null;
    }
    // đường bao trên mặt đất: hạng mục chưa làm vẫn thấy vị trí
    const vien = new Map(); for (const it of items.values()) { const v = []; for (const p of it.it.polys || []) p.forEach((a, i) => { const b = p[(i + 1) % p.length]; v.push(a[0] * tl, .25, a[1] * tl, b[0] * tl, .25, b[1] * tl); }); if (!v.length) continue; const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); const l = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xffffff })); scene.add(l); vien.set(it.code, l); }

    // ---------- vẽ ----------
    let st = new Map(), sel = null, mode = "hai"; const C = new T.Color();
    function apply(xong) {
      for (const it of items.values()) { const s = st.get(it.code) || { k: "na", ph: {} };
        for (const x of it.M) { if (x.cat) { const D = xong ? null : s.ph[x.k], on = xong || !!(D && D.v > 0); x.m.visible = x.l.visible = on; if (!on) continue; x.cat(xong ? null : D.H); x.m.material.color.copy(C.set(xong ? x.c : D.v >= D.T * .9995 && s.k !== "thieu" ? o.COL.done : o.COL[s.k])); if (!xong) x.m.material.color.lerp(TR, .18); x.m.material.emissive.setHex(sel === it.code ? 0x262626 : 0); x.l.material.opacity = sel === it.code ? .95 : .45; continue; } const v = xong ? 1 : it.rieng ? s.ph[x.k] || 0 : x.mot ? s.p || 0 : s.ph[x.k] || 0, p = Math.max(0, Math.min(1, (v - x.a) / (x.b - x.a))), on = xong || p > .0005; x.m.visible = x.l.visible = on; if (!on) continue; x.pl.constant = p >= .9995 ? x.hi + 1e3 : x.lo + (x.hi - x.lo) * p; x.m.material.color.copy(C.set(xong ? x.c : v >= .9995 && s.k !== "thieu" ? o.COL.done : o.COL[s.k])); if (!xong) x.m.material.color.lerp(TR, .18); x.m.material.emissive.setHex(sel === it.code ? 0x262626 : 0); x.l.material.opacity = sel === it.code ? .95 : .45; }
        const l = vien.get(it.code); if (l) { l.visible = true; l.material.color.set(sel === it.code ? "#ffe14d" : xong || s.k === "na" ? "#ffffff" : o.COL[s.k]); } }
    }
    const TR = new T.Color(0xffffff), kh = () => mode === "hai" ? [["tt", 0, .5], ["ht", .5, .5]] : [[mode, 0, 1]];
    function render() {
      dirty = false; const w = cv.clientWidth, h = cv.clientHeight; if (!hien || !w || !h) return; const r = R.getPixelRatio(); if (cv.width !== Math.floor(w * r) || cv.height !== Math.floor(h * r)) R.setSize(w, h, false); R.setScissorTest(true);
      const N = []; for (const [k, a, b] of kh()) { const x = Math.floor(a * w), ww = Math.floor(b * w); cam.aspect = ww / h; cam.updateProjectionMatrix(); R.setViewport(x, 0, ww, h); R.setScissor(x, 0, ww, h); apply(k === "ht"); R.render(scene, cam); const q = new V3(), L = []; for (const it of items.values()) { q.copy(it.neo).project(cam); L.push([it.code, x + (q.x + 1) / 2 * ww, (1 - q.y) / 2 * h, q.z < 1 && Math.abs(q.x) < .97 && Math.abs(q.y) < .97]); } N.push([k, L]); } o.nhan(N, cam.position.distanceTo(ctl.target));
    }
    function draw() { if (!dirty) { dirty = true; requestAnimationFrame(render); } } ctl.addEventListener("change", draw); new ResizeObserver(draw).observe(cv);
    function toi(b, k) { const c = b.getCenter(new V3()), s = b.getSize(new V3()), asp = cv.clientWidth * (mode === "hai" ? .5 : 1) / Math.max(1, cv.clientHeight), t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(45, Math.max(s.x * .5 / (t * asp), (s.z * .42 + s.y * .4) / t) * (k || 1.15)); c.y = Math.min(6, s.y / 3); ctl.target.copy(c); cam.position.copy(c).addScaledVector(new V3(-.28, .78, .72).normalize(), d); ctl.update(); draw(); }
    const gop = L => { const b = new T.Box3(); for (const c of L) { const x = items.get(c); if (x && x.box) b.union(x.box); } return b.isEmpty() ? new T.Box3(new V3(0, 0, 0), new V3(W, 1, H)) : b; }, ray = new T.Raycaster();
    function pick(e) { const r = cv.getBoundingClientRect(); let x = e.clientX - r.left, w = r.width, k = mode; if (mode === "hai") { w /= 2; k = x < w ? "tt" : "ht"; if (x >= w) x -= w; } cam.aspect = w / r.height; cam.updateProjectionMatrix(); ray.setFromCamera(new T.Vector2(x / w * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); apply(k === "ht");
      const h = ray.intersectObjects([...items.values()].flatMap(i => i.M.filter(q => q.m.visible).map(q => q.m)), false).find(q => { const m = q.object.material.clippingPlanes[0]; return m.distanceToPoint(q.point) >= 0; }); if (h) return h.object.userData.c;
      const g = ray.intersectObject(dat)[0]; if (!g) return null; const P = [g.point.x / tl, g.point.z / tl]; for (const it of site.items) for (const p of it.polys || []) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > P[1] !== p[j][1] > P[1] && P[0] < (p[j][0] - p[i][0]) * (P[1] - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; if (c) return it.code; } return null; }
    const zoom = f => { const d = cam.position.clone().sub(ctl.target), n = Math.max(ctl.minDistance, Math.min(ctl.maxDistance, d.length() / f)); cam.position.copy(ctl.target).add(d.setLength(n)); ctl.update(); draw(); };
    return { set(m) { st = m; draw(); }, select(c) { sel = c; draw(); }, mode(m) { mode = m; draw(); }, hien(b) { hien = b; draw(); }, toi: (L, k) => toi(gop(L), k), het: () => toi(gop([]), 1), pick, zoom, draw, items, tang: c => (items.get(c) || {}).tang || 1, rieng: c => !!(items.get(c) || {}).rieng };
  }
  return { phanViec, phanNha, SiteView3D };
});
