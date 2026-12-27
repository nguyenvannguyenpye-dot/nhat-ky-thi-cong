// Khung nhìn 3D: dựng khối từ model.json, tô màu theo trạng thái, vẽ 1 hoặc 2 khung (thực tế | kế hoạch) chung camera.
(function () {
  const T = window.T3, V3 = T.Vector3, PAL = { done: 0x4fa372, doing: 0x3d8bd9, risk: 0xe8a823, late: 0xd84a3a, todo: 0x8fa0b1, plan: 0x8295a9 };
  function View(cv, model) {
    const R = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: false }), scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, .5, 900), root = new T.Group();
    R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.localClippingEnabled = true; scene.background = new T.Color(0xe9eef3); scene.add(root);
    scene.add(new T.HemisphereLight(0xffffff, 0x9aa8b5, 2.1)); const sun = new T.DirectionalLight(0xffffff, 2); sun.position.set(-40, 90, 60); scene.add(sun);
    const ctl = new T.OrbitControls(cam, cv); ctl.maxPolarAngle = Math.PI * .56; ctl.minDistance = 8; ctl.maxDistance = 300; ctl.zoomToCursor = true;
    const W = (x, y, z) => new V3(x, z, -y), els = [], lvIdx = new Map(); let sel = null, hot = null, levels = null, two = false, boom = 0, dirty = false, ghost = false;
    const LV = [...new Set(model.elements.map(e => e.level))];
    const order = ["Móng", ...model.levels.map(l => l[0])]; for (const l of LV) lvIdx.set(l, Math.max(0, order.indexOf(l)));

    const strip = g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal") n.deleteAttribute(k); return n; };
    function ex(o) { const s = new T.Shape(o.o.map(p => new T.Vector2(p[0], p[1]))); for (const h of o.h || []) s.holes.push(new T.Path(h.map(p => new T.Vector2(p[0], p[1])))); const g = new T.ExtrudeGeometry(s, { depth: o.z1 - o.z0, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, o.z0, 0); return g; }
    function bar(o) { const a = W(...o.a), b = W(...o.b), d = b.clone().sub(a), g = new T.BoxGeometry(o.w, o.h, d.length()), up = Math.abs(d.y) > .98 * d.length() ? new V3(1, 0, 0) : new V3(0, 1, 0), m = new T.Matrix4().lookAt(b, a, up); g.applyMatrix4(m); const c = a.add(b).multiplyScalar(.5); g.translate(c.x, c.y, c.z); return g; }
    function quad(o) { const p = o.p.map(q => W(...q)), g = new T.BufferGeometry(), v = []; for (const i of [0, 1, 2, 0, 2, 3]) v.push(p[i].x, p[i].y, p[i].z); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; }
    const mk = { ex, bar, quad };
    // Phần đã làm của một khối: cấu kiện đứng mọc từ dưới lên, cấu kiện nằm trải dọc theo cạnh dài. Điểm cắt lấy theo diện tích bề mặt cộng dồn.
    const UP = new Set(["cot", "tuong", "be", "thang"]);
    function cutter(e, g, b) {
      const s = b.getSize(new V3()), a = UP.has(e.type) ? "y" : s.x >= s.z ? "x" : "z", sg = a === "z" ? -1 : 1, P = g.attributes.position, L = [], A = new V3(), B = new V3(), C = new V3(); let sum = 0;
      for (let i = 0; i < P.count; i += 3) { A.fromBufferAttribute(P, i); B.fromBufferAttribute(P, i + 1); C.fromBufferAttribute(P, i + 2); const lo = Math.min(sg * A[a], sg * B[a], sg * C[a]), hi = Math.max(sg * A[a], sg * B[a], sg * C[a]), w = B.clone().sub(A).cross(C.clone().sub(A)).length(); L.push([lo, hi, w]); sum += w; }
      const min = Math.min(...[b.min, b.max].map(v => sg * v[a])), max = Math.max(...[b.min, b.max].map(v => sg * v[a])), N = 60, T2 = new Float64Array(N + 1);
      for (const [lo, hi, w] of L) for (let i = 0; i <= N; i++) { const v = min + (max - min) * i / N; T2[i] += w * (hi - lo < 1e-6 ? (v >= lo ? 1 : 0) : Math.max(0, Math.min(1, (v - lo) / (hi - lo)))); }
      const pl = new T.Plane(new V3(a === "x" ? -1 : 0, a === "y" ? -1 : 0, a === "z" ? 1 : 0), 0);
      return { pl, a, at(p) { if (p >= .9995) return max + 1; let i = 0; while (i < N && T2[i + 1] < p * sum) i++; const d = (T2[i + 1] - T2[i]) || 1; return min + (max - min) * (i + Math.max(0, Math.min(1, (p * sum - T2[i]) / d))) / N; } };
    }
    for (const e of model.elements) {
      const g = T.mergeGeometries(e.geo.map(o => strip(mk[o.k](o))), false);
      const m = new T.Mesh(g, new T.MeshLambertMaterial({ side: T.DoubleSide, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
      const l = new T.LineSegments(new T.EdgesGeometry(g, 28), new T.LineBasicMaterial({ transparent: true })); m.userData.e = e; const G = new T.Group(); G.add(m, l); root.add(G); const b = new T.Box3().setFromObject(m), cut = cutter(e, g, b); els.push({ e, m, l, G, cut, c: b.getCenter(new V3()) });
    }
    // mặt đất + trục
    const gl = [], add = (a, b) => gl.push(a.x, a.y, a.z, b.x, b.y, b.z), gz = -.65, G = model.grid;
    const lab = (t, p) => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.strokeStyle = "#1d4971"; x.lineWidth = 3; x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.stroke(); x.fillStyle = "#1d4971"; x.font = "600 30px 'Segoe UI',sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, 32, 34); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: true })); s.scale.set(1.9, 1.9, 1); s.position.copy(p); scene.add(s); };
    const ax = (X, Y) => { if (!X || !Y) return; const x0 = X[0][1], x1 = X[X.length - 1][1], y0 = Y[0][1], y1 = Y[Y.length - 1][1]; for (const [n, x] of X) { add(W(x, y0 - 4, gz), W(x, y1 + 1.5, gz)); lab(n, W(x, y0 - 5.2, gz + .3)); } for (const [n, y] of Y) { add(W(x0 - 6, y, gz), W(x1 + 1.5, y, gz)); lab(n, W(x0 - 7.2, y, gz + .3)); } };
    ax(G.x, G.y); if (G.x2) for (const [n, x] of G.x2) { const Y = G.y2; add(W(x, Y[0][1] - 3, gz), W(x, Y[Y.length - 1][1] + 1.5, gz)); lab(n, W(x, Y[0][1] - 4.2, gz + .3)); }
    const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.Float32BufferAttribute(gl, 3)); scene.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0xa9b7c6 })));

    const box = new T.Box3().setFromObject(root), mid = box.getCenter(new V3()), size = box.getSize(new V3()).length();
    // khung dọc (điện thoại): lùi máy quay vừa đủ để hộp bao của nhà lấp gần hết bề ngang
    function snug(asp) {
      const dir = new V3(-.42, .62, .81).normalize(), P = []; for (const x of [box.min.x, box.max.x]) for (const y of [Math.max(box.min.y, -1), box.max.y]) for (const z of [box.min.z, box.max.z]) P.push(new V3(x, y, z));
      const c = new V3(mid.x, (box.max.y + Math.max(box.min.y, -1)) / 2, mid.z); cam.aspect = asp; cam.updateProjectionMatrix(); let lo = 5, hi = 290; for (let i = 0; i < 18; i++) { const d = (lo + hi) / 2; cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateMatrixWorld(); P.every(p => { const q = p.clone().project(cam); return Math.abs(q.x) < .97 && Math.abs(q.y) < .8 && q.z < 1; }) ? hi = d : lo = d; }
      ctl.target.copy(c); cam.position.copy(c).addScaledVector(dir, hi); ctl.update(); draw();
    }
    function home() { if (cv.clientWidth && cv.clientWidth < cv.clientHeight) return snug(cv.clientWidth / cv.clientHeight); const asp = cv.clientWidth / (two ? 2 : 1) / Math.max(1, cv.clientHeight), k = Math.max(1, 1.55 / asp); ctl.target.set(mid.x, 0, mid.z + size * .03); cam.position.set(mid.x - size * .42 * k, size * .5 * k, mid.z + size * .81 * k); ctl.update(); draw(); }
    const sty = { tt: new Map(), kh: new Map() };
    // trạng thái -> cách vẽ. st: {k, p}
    function apply(mode) {
      for (const x of els) {
        const s = sty[mode].get(x.e.id) || { k: "todo", p: 0 }, on = shown(x, s); x.G.visible = on; if (!on) continue;
        const pl = mode === "kh", full = ghost || sel === x.e.id, P = full ? null : [x.cut.pl]; x.m.material.clippingPlanes = P; x.l.material.clippingPlanes = P; x.cut.pl.constant = x.cut.at(s.p) + (x.cut.a === "y" ? boom * lvIdx.get(x.e.level) * 4 : 0); let col = pl ? (s.k === "done" ? PAL.plan : PAL.doing) : PAL[s.k], op = !full || s.k === "done" ? 1 : s.k === "todo" ? .05 : .22 + .7 * s.p;
        if (pl && s.k === "todo") col = PAL.todo;
        const me = sel === x.e.id, far = sel && !me; if (me) op = Math.max(op, .55); else if (far) op *= .42;
        x.m.material.color.setHex(col); x.m.material.opacity = op; x.m.material.depthWrite = op > .6; x.m.material.emissive.setHex(me ? 0x222222 : hot === x.e.id ? 0x1a1a1a : 0); x.m.renderOrder = op > .6 ? 0 : 1;
        x.l.material.color.setHex(me ? 0x10263b : s.k === "late" && !pl ? 0x9c2b1f : 0x30465c); x.l.material.opacity = me ? 1 : s.k === "todo" ? .13 : far ? .16 : .42;
        x.G.position.y = boom * lvIdx.get(x.e.level) * 4;
      }
    }
    let mode = "tt";
    // ghim lỗi trên mô hình: luôn nổi trên khối, cỡ không đổi khi phóng to
    const pinT = new Map(), pinG = new T.Group(); scene.add(pinG);
    const tex = c => { if (!pinT.has(c)) { const k = document.createElement("canvas"); k.width = k.height = 64; const x = k.getContext("2d"); x.fillStyle = c; x.strokeStyle = "#fff"; x.lineWidth = 5; x.beginPath(); x.arc(32, 24, 19, Math.PI * .82, Math.PI * 2.18); x.lineTo(32, 61); x.closePath(); x.fill(); x.stroke(); x.fillStyle = "#fff"; x.beginPath(); x.arc(32, 24, 7, 0, 7); x.fill(); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; pinT.set(c, t); } return pinT.get(c); };
    function pins(L) { for (const s of pinG.children) s.material.dispose(); pinG.clear(); for (const q of L) { const x = els.find(o => o.e.id === q.el); if (!x) continue; const s = new T.Sprite(new T.SpriteMaterial({ map: tex(q.c), depthTest: false, sizeAttenuation: false, transparent: true })); s.center.set(.5, .05); s.scale.set(.034, .034, 1); s.renderOrder = 9; s.userData = { id: q.id, x, p: q.pt ? W(...q.pt) : x.c.clone() }; pinG.add(s); } draw(); }
    const putPins = m => { pinG.visible = m === "tt"; for (const s of pinG.children) { const x = s.userData.x; s.visible = !levels || levels.has(x.e.level); s.position.copy(s.userData.p); s.position.y += boom * lvIdx.get(x.e.level) * 4; } };
    // Chỉ khối đã có khối lượng mới hiện, trừ khối đang chọn hoặc khi bật "Phần chưa làm"
    const shown = (x, s) => (!levels || levels.has(x.e.level)) && (ghost || sel === x.e.id || s.p > 0);
    function render() {
      dirty = false; const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const pr = R.getPixelRatio(); if (cv.width !== Math.floor(w * pr) || cv.height !== Math.floor(h * pr)) R.setSize(w, h, false);
      const pass = (m, x, ww) => { cam.aspect = ww / h; cam.updateProjectionMatrix(); R.setViewport(x, 0, ww, h); R.setScissor(x, 0, ww, h); R.setScissorTest(true); apply(m); putPins(m); R.render(scene, cam); };
      if (two) { const a = Math.floor(w / 2); pass("tt", 0, a); pass("kh", a, w - a); } else pass(mode, 0, w);
    }
    function draw() { if (!dirty) { dirty = true; requestAnimationFrame(render); } }
    ctl.addEventListener("change", draw); new ResizeObserver(draw).observe(cv);
    const rc = new T.Raycaster();
    function pick(ev) {
      const r = cv.getBoundingClientRect(); let x = ev.clientX - r.left, w = r.width, m = mode; if (two) { w = r.width / 2; m = x < w ? "tt" : "kh"; if (x >= w) x -= w; }
      cam.aspect = w / r.height; cam.updateProjectionMatrix(); rc.setFromCamera(new T.Vector2(x / w * 2 - 1, 1 - (ev.clientY - r.top) / r.height * 2), cam);
      if (m === "tt") { putPins(m); const s = rc.intersectObjects(pinG.children.filter(q => q.visible), false)[0]; if (s) return { pin: s.object.userData.id, e: s.object.userData.x.e, m }; }
      const hit = rc.intersectObjects(els.filter(q => shown(q, sty[m].get(q.e.id) || { p: 0 })).map(q => q.m), false).filter(q => { const x = els.find(o => o.m === q.object), s = sty[m].get(x.e.id) || { p: 0 }; if (ghost || sel === x.e.id) return true; const v = q.point[x.cut.a] - (x.cut.a === "y" ? x.G.position.y : 0); return (x.cut.a === "z" ? -v : v) <= x.cut.at(s.p); }); if (!hit.length) return null;
      const solid = hit.find(q => { const s = sty[m].get(q.object.userData.e.id); return s && s.k !== "todo"; }), g = solid || hit[0], X = els.find(o => o.m === g.object), r2 = v => Math.round(v * 100) / 100; return { e: X.e, m, pt: [r2(g.point.x), r2(-g.point.z), r2(g.point.y - X.G.position.y)] };
    }
    return { pins, draw, render, home, pick, set(m, id, s) { sty[m].set(id, s); }, mode(m) { two = m === "ss"; if (!two) mode = m; draw(); }, levels(s) { levels = s; draw(); }, ghost(b) { ghost = b; draw(); }, shownCount: () => els.filter(x => shown(x, sty[mode].get(x.e.id) || { p: 0 })).length, boom(b) { boom = b ? 1 : 0; draw(); }, select(id) { sel = id; draw(); }, hot(id) { if (hot !== id) { hot = id; draw(); } },
      focus(id) { const x = els.find(q => q.e.id === id); if (!x) return; const d = cam.position.clone().sub(ctl.target), c = x.c.clone(); c.y += x.G.position.y; ctl.target.copy(c); cam.position.copy(c.add(d)); ctl.update(); draw(); }, PAL };
  }
  window.View3D = View;
})();
