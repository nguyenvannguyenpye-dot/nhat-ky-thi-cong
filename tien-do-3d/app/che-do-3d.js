// Bốn chế độ xem cả công trình: Kết cấu, Xây thô, Hoàn thiện, X-quang. Không phụ thuộc ngày, không đổi màn xem theo tiến độ.
// Phần phân nhóm và số đo dùng được trong Node; phần vẽ chỉ chạy khi có three.js.
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.CheDo3D = f(); })(typeof self !== "undefined" ? self : this, function () {
  const TEN = { kc: "Kết cấu", xt: "Xây thô", ht: "Hoàn thiện", xq: "X-quang" };
  // nhóm của khối: kc kết cấu, xt xây thô, ht hoàn thiện, null không vẽ (cốt thép, biện pháp thi công)
  function nhom(e) {
    const v = e.vat, n = (e.name || "").toLowerCase(), t = e.type; if (/cốt thép/.test(n)) return null; if (/tấm đan|chống thấm|cán nền|cán vữa/.test(n)) return "ht";
    if (t === "mai") return v ? "ht" : "xt"; if (t === "mong" && v === "da" && e.stages && e.stages.length) return "kc"; if (/^(to|son|cua|kinh|bac|gio|san|da|trat)$/.test(v)) return "ht";
    if (t === "tuong") return v === "thep" ? "ht" : "xt"; return "kc";
  }
  const hien = (k, n) => !!n && (k === "kc" ? n === "kc" : k === "xt" ? n !== "ht" : true);

  // ---------- số đo của các mảnh hình ----------
  const dt = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; }, dtl = g => dt(g.o) - (g.h || []).reduce((a, h) => a + dt(h), 0);
  // bề dày, chiều dài mặt bằng của một mảnh đứng: theo cạnh dài nhất của đáy
  function mat(o) { let L = 0, u = [1, 0]; for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > L) { L = d; u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; } } const f = v => { const S = o.map(p => p[0] * v[0] + p[1] * v[1]); return [Math.min(...S), Math.max(...S)]; }, a = f(u), b = f([-u[1], u[0]]); return { u, dai: a[1] - a[0], day: b[1] - b[0] }; }
  function theTich(L) { let v = 0; for (const g of L) { if (g.k === "ex") v += dtl(g) * (g.z1 - g.z0); else if (g.k === "dung") v += dtl(g) * g.t; else if (g.k === "bar") v += g.w * g.h * Math.hypot(...[0, 1, 2].map(i => g.b[i] - g.a[i])); else return null; } return v; }
  // tường: dày, dài, cao, diện tích đã trừ lỗ, khối xây
  function tuong(L) {
    const v = theTich(L); if (v == null || !L.length) return null; let lon = null, m = -1; for (const g of L) { const d = g.k === "ex" ? mat(g.o) : g.k === "dung" ? { u: g.u, day: g.t, dai: Math.max(...g.o.map(p => p[0])) - Math.min(...g.o.map(p => p[0])) } : null; if (!d) return null; const s = theTich([g]); if (s > m) { m = s; lon = d; } }
    const S = [], Z = []; for (const g of L) { if (g.k === "ex") { for (const p of g.o) S.push(p[0] * lon.u[0] + p[1] * lon.u[1]); Z.push(g.z0, g.z1); } else for (const p of g.o) { S.push((g.a[0] + g.u[0] * p[0]) * lon.u[0] + (g.a[1] + g.u[1] * p[0]) * lon.u[1]); Z.push(p[1]); } }
    return { day: lon.day, dai: Math.max(...S) - Math.min(...S), cao: Math.max(...Z) - Math.min(...Z), dt: v / lon.day, v };
  }
  // bộ cửa chứa mảnh g: khung bao (dày nhất), các cánh và phần nằm trong từng cánh
  function boCua(els, e, i) {
    const g = e.geo[i]; if (!g || g.k !== "dung") return null; const S = x => x.o.map(p => p[0]), H = x => { const s = S(x), z = x.o.map(p => p[1]); return [Math.min(...s), Math.min(...z), Math.max(...s), Math.max(...z)]; }, truc = x => Math.abs(x.u[0]) > .99 ? 0 : Math.abs(x.u[1]) > .99 ? 1 : null, d = truc(g); if (d == null) return null; const n = 1 - d;
    const cung = x => x.k === "dung" && truc(x) === d && Math.abs(x.a[n] - g.a[n]) < .16 && Math.abs(x.a[d] - g.a[d]) < .01, trong = (a, b, s) => a[0] >= b[0] - s && a[1] >= b[1] - s && a[2] <= b[2] + s && a[3] <= b[3] + s;
    const M = []; for (const q of els) if (q.level === e.level && /^(cua|kinh|thep)$/.test(q.vat || "") && q.type === "tuong") q.geo.forEach((x, j) => { if (cung(x)) M.push({ e: q, i: j, g: x, h: H(x) }); });
    const hg = H(g), K = M.filter(x => x.g.t > .09 && (x.g.h || []).length && trong(hg, x.h, .02)).sort((a, b) => dt(a.g.o) - dt(b.g.o))[0]; if (!K) return null;
    const T = M.filter(x => x !== K && trong(x.h, K.h, .02)), C = T.filter(x => x.g.t > .035 && x.g.t < .09 && x.h[3] - x.h[1] > .5 && x.h[2] - x.h[0] > .3).sort((a, b) => a.h[0] - b.h[0]), canh = C.filter(c => !C.some(o => o !== c && trong(c.h, o.h, .001) && dt(o.g.o) > dt(c.g.o))).map((c, j, A) => ({ h: c.h, M: T.filter(x => trong(x.h, c.h, .012)), trai: A.length === 1 ? true : c.h[0] + c.h[2] < K.h[0] + K.h[2] }));
    return { k: K, canh, M: [K, ...T], d, n, h: K.h, a: K.g.a, u: K.g.u };
  }

  // ---------- phần vẽ ----------
  function make({ T, els, scene, W, mk, strip, TX, vatOf, mid, size, gz, grid, chu, levelOk, day, doi, draw, R, cam }) {
    const V3 = T.Vector3; let k = null, an = new Map(), rieng = null, cua = new Map(), cat = null, PL = [], luu = null;
    const NET = [[0, 0], [1, 0], [0, 1]], res = { value: new T.Vector2(1, 1) };
    const matNet = (c, i, o) => { const m = new T.LineBasicMaterial({ color: c, transparent: true, opacity: o }); if (i) { const [x, y] = NET[i]; m.onBeforeCompile = s => { s.uniforms.res = res; s.vertexShader = "uniform vec2 res;\n" + s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>\n gl_Position.xy += vec2(${x.toFixed(1)}, ${y.toFixed(1)}) * 2. / res * gl_Position.w;`); }; m.customProgramCacheKey = () => "net" + i; } return m; };
    // mặt cắt: phần ruột lộ ra khi cắt tô màu đặc
    const RUOT = { value: 0 }, matMat = kin => { const m = new T.MeshLambertMaterial({ side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, clipShadows: true }); if (kin) { m.onBeforeCompile = s => { s.uniforms.ruot = RUOT; s.fragmentShader = "uniform float ruot;\n" + s.fragmentShader.replace("#include <opaque_fragment>", "#include <opaque_fragment>\n if (ruot > .5 && !gl_FrontFacing) gl_FragColor = vec4(.17, .2, .24, 1.);"); }; m.customProgramCacheKey = () => "ruot"; } return m; };
    const nh = new Map(), nhomE = e => { if (!nh.has(e)) nh.set(e, nhom(e)); return nh.get(e); }, khoa = x => { const A = an.get(x.e.id), C = cua.get(x.e.id), r = rieng && rieng.get(x.e.id); return (A ? "a" + [...A].join() : "") + (C ? "c" + [...C.keys()].join() : "") + (rieng ? "r" + (r ? r === true ? "*" : [...r].join() : "-") : ""); };
    const coRieng = x => !rieng || rieng.has(x.e.id), thay = x => !!k && levelOk(x.e) && hien(k, nhomE(x.e)) && coRieng(x) && !(an.get(x.e.id) === true);
    function bo(x) { if (!x.cd) return; for (const o of [x.cd.m, ...x.cd.L]) { x.G.remove(o); if (x.cd.own) o.geometry.dispose(); o.material.dispose(); } x.cd = null; }
    function lay(x) {
      const K = khoa(x); if (x.cd && x.cd.K === K && x.cd.goc === x.m) return x.cd; bo(x); const e = x.e, kin = e.geo.every(g => g.k !== "quad"); let m, gl, I = null, dem = null, own = false;
      if (!K || K === "r*") { if (x.hoa) { m = new T.InstancedMesh(x.m.geometry, matMat(false), x.m.count); m.instanceMatrix = x.m.instanceMatrix; m.frustumCulled = false; } else m = new T.Mesh(x.m.geometry, matMat(kin)); gl = x.l.geometry; dem = x.dem; }
      else { own = true; const A = an.get(e.id), C = cua.get(e.id), r = rieng && rieng.get(e.id); I = e.geo.map((g, i) => i).filter(i => !(A && A !== true && A.has(i)) && (!r || r === true || r.has(i))); if (!I.length) return x.cd = { K, goc: x.m, m: new T.Mesh(new T.BufferGeometry(), matMat(false)), L: [], I, dem: [], own };
        const P = I.map(i => { const g = strip(mk[e.geo[i].k](e.geo[i])), q = C && C.get(i); if (q) g.applyMatrix4(q); return g; }); let n = 0; dem = P.map(p => n += p.attributes.position.count); const g = P.length > 1 ? T.mergeGeometries(P, false) : P[0], E = P.map(p => new T.EdgesGeometry(p, 28)); gl = E.length > 1 ? T.mergeGeometries(E, false) : E[0]; x.uv(g); m = new T.Mesh(g, matMat(kin)); }
      m.castShadow = m.receiveShadow = true; m.userData.e = e; const L = NET.map((_, i) => { const l = new T.LineSegments(gl, matNet(0x1b242e, i, 1)); l.frustumCulled = !x.hoa; return l; }); x.G.add(m, ...L); return x.cd = { K, goc: x.m, m, L, I, dem, own };
    }
    const MAU = { bt: 0xb9b6ae, gach: 0xb5654a, thep: 0x51708a, ton: 0xa9c1d2 };
    function ve(sel, w, h, diBo) {
      if (N) N.tr.visible = !diBo;
      res.value.set(w, h); RUOT.value = PL.length ? 1 : 0; const xq = k === "xq";
      for (const x of els) {
        const on = thay(x); x.G.visible = on; if (!on) continue; for (const o of x.G.children) o.visible = false; const c = lay(x), n = nhomE(x.e), v0 = vatOf(x.e), b = x.e.buoc || [], v = k !== "ht" ? v0 : b.some(s => s.k === "son") ? "son" : b.some(s => s.k === "trat") ? "to" : v0, m = c.m.material; if (!c.own) { c.m.geometry.setDrawRange(0, Infinity); if (c.L[0]) c.L[0].geometry.setDrawRange(0, Infinity); }
        let op = 1, col = 0xffffff, map = null, net = .92, day = 3, nc = 0x1b242e;
        if (xq) { op = n === "kc" ? (/^(cot|thep|mong)$/.test(x.e.type) ? .92 : .42) : n === "xt" ? .2 : .07; col = n === "kc" ? (/^(cot|mong)$/.test(x.e.type) ? 0x9fb0bb : x.e.type === "thep" ? 0x4d6779 : 0xa9c6d4) : 0x8fb6d0; net = n === "kc" ? .85 : n === "xt" ? .4 : .13; day = n === "kc" ? 3 : 1; nc = 0x20323f; }
        else { if (v === "thep" || /^(thep|mai)$/.test(x.e.type)) day = 1; if (v === "thep") col = MAU.thep; else { map = TX[v] || null; if (!map) col = MAU[v] || 0xb9b6ae; } if (v === "kinh") { op = .5; net = .7; } else if (n === "ht" && k === "ht") { net = .55; day = 1; } if (k === "ht" && n !== "ht") { net = .6; day = 2; } if (v === "san") { net = .25; } if (x.hoa) { net = .3; day = 1; } }
        c.m.visible = true; if (m.map !== map) { m.map = map; m.needsUpdate = true; } m.color.setHex(col); if (m.transparent !== op < 1) { m.transparent = op < 1; m.needsUpdate = true; } m.opacity = op; m.depthWrite = op > .6; m.clippingPlanes = PL; c.m.castShadow = op > .3 && n !== "x"; c.m.renderOrder = op < 1 ? 2 : 0; m.emissive.setHex(0);
        c.L.forEach((l, i) => { l.visible = i < day; l.material.opacity = net; l.material.color.setHex(nc); l.material.clippingPlanes = PL; }); x.G.position.y = 0;
      }
    }
    // nền: ô lưới trắng, cỏ; trục nét đứt
    let N = null; function nen() {
      if (N) return N; N = { o: new T.Group(), co: new T.Group(), tr: new T.Group() }; const r = size * 3, dat = (m, z, ro) => { const o = new T.Mesh(new T.CircleGeometry(r, 72), m); o.rotation.x = -Math.PI / 2; o.position.set(mid.x, z, mid.z); o.renderOrder = ro; return o; };
      const luoi = dat(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { r: { value: size * 1.6 }, c: { value: new T.Vector2(mid.x, mid.z) } }, vertexShader: "varying vec3 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: "varying vec3 p; uniform float r; uniform vec2 c; float n(float s, float w){ vec2 q = p.xz / s, f = fwidth(q), g = abs(fract(q - .5) - .5) / f; return (1. - min(min(g.x, g.y) / w, 1.)) * clamp(1.4 - 2.6 * max(f.x, f.y), 0., 1.); } void main(){ float a = max(n(1., 1.) * .16, n(5., 1.6) * .5) * smoothstep(r, r * .35, distance(p.xz, c)); gl_FragColor = vec4(.42, .44, .47, a); }" }), gz - .03, -2), bong = dat(new T.ShadowMaterial({ opacity: .2, transparent: true, depthWrite: false }), gz - .04, -1); bong.receiveShadow = true; N.o.add(luoi, bong);
      const cv = document.createElement("canvas"); cv.width = cv.height = 1024; const x = cv.getContext("2d"); let s = 11; const rd = () => (s = s * 16807 % 2147483647) / 2147483647; x.fillStyle = "#8a9f63"; x.fillRect(0, 0, 1024, 1024); const cham = (n, q, f) => { for (let i = 0; i < n; i++) { const X = rd() * 1024, Y = rd() * 1024, u = q * (.4 + rd()); for (const a of [-1024, 0, 1024]) for (const b of [-1024, 0, 1024]) if (X + a > -u && X + a < 1024 + u && Y + b > -u && Y + b < 1024 + u) f(X + a, Y + b, u); } };
      cham(420, 60, (X, Y, u) => { const g = x.createRadialGradient(X, Y, 0, X, Y, u); g.addColorStop(0, rd() < .5 ? "rgba(98,122,62,.16)" : "rgba(176,186,120,.15)"); g.addColorStop(1, "rgba(130,150,90,0)"); x.fillStyle = g; x.fillRect(X - u, Y - u, 2 * u, 2 * u); }); cham(26000, 5, (X, Y, u) => { x.strokeStyle = rd() < .5 ? "rgba(84,108,50,.3)" : "rgba(188,198,132,.26)"; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + (rd() - .5) * u, Y - u); x.stroke(); });
      const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = 1000; t.repeat.set(r / 7, r / 7); t.anisotropy = 8; const co = dat(new T.MeshLambertMaterial({ map: t }), gz - .05, -2); co.receiveShadow = true; N.co.add(co);
      const A = [], add = (a, b) => A.push(a.x, a.y, a.z, b.x, b.y, b.z), chuTr = (n, p) => N.tr.add(chu(n, p, { tron: 1, cao: 24 })), z = gz + .02, ax = (X, Y, ca) => { if (!X || !Y || !X.length || !Y.length) return; const c = L => [Math.min(...L.map(a => a[1])), Math.max(...L.map(a => a[1]))], [x0, x1] = c(X), [y0, y1] = c(Y); for (const [n, v] of X) { add(W(v, y0 - 4, z), W(v, y1 + 3, z)); chuTr(n, W(v, y0 - 5.2, z)); } if (ca) for (const [n, v] of Y) { add(W(x0 - 4, v, z), W(x1 + 3, v, z)); chuTr(n, W(x0 - 5.2, v, z)); } }; ax(grid.x, grid.y, true); ax(grid.x2, grid.y2, false);
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(A, 3)); const l = new T.LineSegments(g, new T.LineDashedMaterial({ color: 0xd9553a, dashSize: .9, gapSize: .45, transparent: true, opacity: .85 })); l.computeLineDistances(); N.tr.add(l); scene.add(N.o, N.co, N.tr); return N;
    }
    function dat(kk) {
      if (kk === k) return; if (kk && !luu) luu = scene.background; k = kk; if (!k) { for (const x of els) bo(x); an.clear(); cua.clear(); rieng = null; cat = null; PL = []; if (N) N.o.visible = N.co.visible = N.tr.visible = false; if (luu) scene.background = luu; luu = null; doi(false); draw(); return; }
      const n = nen(), tr = k === "kc" || k === "xq"; n.o.visible = tr; n.co.visible = !tr; n.tr.visible = true; scene.background = new T.Color(tr ? 0xffffff : 0xb9c1a4); doi(true); draw();
    }
    // mặt phẳng cắt. o: { t: 0 X | 1 Y | 2 Z, v, dao }
    function datCat(o) { cat = o; if (!o) PL = []; else { const n = o.t === 0 ? new V3(-1, 0, 0) : o.t === 1 ? new V3(0, 0, 1) : new V3(0, -1, 0), d = o.t === 1 ? o.v : o.v; const p = new T.Plane(n, d); if (o.dao) p.negate(); PL = [p]; } draw(); }
    const giuLai = v => PL.every(p => p.distanceToPoint(v) > -.002);
    function ban(rc) { const M = els.filter(thay).map(x => (x.cd || lay(x)).m), h = rc.intersectObjects(M, false).filter(q => giuLai(q.point)), g = (k === "xq" ? h.find(q => { const n = nhomE(q.object.userData.e); return n === "kc"; }) : null) || h[0]; if (!g) return null; const X = els.find(x => x.e === g.object.userData.e); let i; if (g.instanceId != null) i = X.dem.findIndex(n => g.instanceId < n); else { i = X.cd.dem.findIndex(n => g.faceIndex * 3 < n); if (X.cd.I && i >= 0) i = X.cd.I[i]; } return { X, g, m: "tt", manh: i < 0 ? null : i }; }
    const dsAn = (id, I) => { if (!I) return an.set(id, true); const A = an.get(id); if (A === true) return; an.set(id, new Set([...(A || []), ...I])); };
    return { k: () => k, dat, ve, thay, ban, datCat, cat: () => cat, an(id, I) { dsAn(id, I); draw(); }, soAn: () => an.size, hienLai() { an.clear(); draw(); }, tach(L) { rieng = L ? new Map(L.map(([id, I]) => [id, I ? new Set(I) : true])) : null; draw(); }, dangTach: () => !!rieng,
      // mở, đóng cánh cửa: xoay từng cánh quanh cạnh sát khung (hướng mở chỉ minh họa)
      cua(b, mo) { for (const c of b.canh) { const s = c.trai ? c.h[0] : c.h[2], P = W(b.a[0] + b.u[0] * s, b.a[1] + b.u[1] * s, 0), g = (c.trai ? 1 : -1) * 1.35, M4 = new T.Matrix4().makeTranslation(P.x, 0, P.z).multiply(new T.Matrix4().makeRotationY(g)).multiply(new T.Matrix4().makeTranslation(-P.x, 0, -P.z)); for (const x of c.M) { let C = cua.get(x.e.id); if (!C) cua.set(x.e.id, C = new Map()); mo ? C.set(x.i, M4) : C.delete(x.i); if (!C.size) cua.delete(x.e.id); } } draw(); }, dangMo: b => !!(b.canh[0] && cua.get(b.canh[0].M[0].e.id) && cua.get(b.canh[0].M[0].e.id).has(b.canh[0].M[0].i)), bo };
  }
  return { TEN, nhom, hien, theTich, tuong, boCua, dt, make };
});
