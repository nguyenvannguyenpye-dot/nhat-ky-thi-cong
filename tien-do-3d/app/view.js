// Khung nhìn 3D: dựng khối từ model.json, tô màu theo trạng thái, vẽ 1 hoặc 2 khung (thực tế | kế hoạch) chung camera.
(function () {
  const T = window.T3, V3 = T.Vector3, PAL = { done: 0x4fa372, doing: 0x3d8bd9, risk: 0xe8a823, late: 0xd84a3a, todo: 0x8fa0b1, plan: 0x8295a9 };
  function View(cv, model, opt) {
    opt = opt || {}; const nhe = !!opt.nhe;   // nhe: điện thoại, bớt chi tiết cho nhẹ máy
    const R = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: false }), scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, .5, opt.troi ? 2000 : 900), root = new T.Group(), xemG = new T.Group();
    R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.localClippingEnabled = true; scene.background = new T.Color(0xe9eef3); scene.add(root, xemG);
    scene.add(new T.HemisphereLight(0xffffff, 0x9aa8b5, 2.1)); const sun = new T.DirectionalLight(0xffffff, 2); sun.position.set(-40, 90, 60); scene.add(sun);
    // ---------- vật liệu: vân bê tông, gạch, vữa trát, tôn vẽ sẵn bằng canvas; bóng đổ chỉ có ở bản máy tính ----------
    let vl = !!opt.vatLieu, bong = true;
    if (opt.troi) { R.shadowMap.enabled = true; R.shadowMap.autoUpdate = false; sun.position.set(-70, 95, 75); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 330 }); scene.add(sun.target); }
    let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, tv = (w, h, rx, ry, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = 1000; t.anisotropy = 8; t.repeat.set(1 / rx, 1 / ry); return t; }, dom = (x, w, h, n, a, b, r) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${rnd() < .5 ? a : b})`; const X = rnd() * w, Y = rnd() * h, q = rnd() * r + .4; for (const i of X < q ? [0, w] : X > w - q ? [0, -w] : [0]) for (const j of Y < q ? [0, h] : Y > h - q ? [0, -h] : [0]) { x.beginPath(); x.arc(X + i, Y + j, q, 0, 7); x.fill(); } } };
    const TX = { bt: tv(512, 512, 2.44, 2.44, (x, w, h) => { x.fillStyle = "#b9b6ae"; x.fillRect(0, 0, w, h); dom(x, w, h, 260, "120,116,108,.05", "235,233,226,.06", 60); dom(x, w, h, 2600, "80,78,72,.13", "240,238,232,.13", 1.3); x.strokeStyle = "rgba(95,92,86,.42)"; x.lineWidth = 1.6; x.strokeRect(0, 0, w, h); x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke(); }),
      gach: tv(512, 612, 1.76, 1.53, (x, w, h) => {   // gạch ống xây dọc, cứ 5 hàng có 1 hàng câu ngang
        x.fillStyle = "#b9b1a3"; x.fillRect(0, 0, w, h); const H = h / 18, B = w / 8;
        for (let j = 0; j < 18; j++) { const cau = j % 6 === 5, b = cau ? B / 2 : B, o = !cau && j % 2 ? B / 2 : 0;
          for (let i = -1; i < w / b; i++) { const k = rnd(), c = [178 + k * 28, 92 + k * 24, 66 + k * 18].map(Math.round); x.fillStyle = `rgb(${c})`; const p = cau ? 8 : 2; x.fillRect(i * b + o + p, j * H + (cau ? 5 : 2), b - 2 * p, H - (cau ? 10 : 4)); if (!cau) { x.fillStyle = "rgba(90,40,25,.28)"; for (let q = 1; q < 5; q++) x.fillRect(i * b + o + 3, j * H + q * H / 5, b - 6, 1); } } } }),
      trat: tv(256, 256, 3, 3, (x, w, h) => { x.fillStyle = "#e9e2d2"; x.fillRect(0, 0, w, h); dom(x, w, h, 900, "190,180,160,.1", "255,255,255,.14", 3); }),
      to: tv(256, 256, 3, 3, (x, w, h) => { x.fillStyle = "#c9c5ba"; x.fillRect(0, 0, w, h); dom(x, w, h, 700, "120,118,110,.12", "205,202,192,.14", 5); }),
      son: tv(64, 64, 3, 3, (x, w, h) => { x.fillStyle = "#f7f5ee"; x.fillRect(0, 0, w, h); }), gio: tv(64, 64, 3, 3, (x, w, h) => { x.fillStyle = "#c98a63"; x.fillRect(0, 0, w, h); }),
      bac: tv(256, 256, 1.2, 1.2, (x, w, h) => { x.fillStyle = "#a9a7a2"; x.fillRect(0, 0, w, h); dom(x, w, h, 2600, "70,70,72,.25", "230,230,226,.25", 1.2); }), cua: tv(64, 64, 1, 1, (x, w, h) => { x.fillStyle = "#6a4a30"; x.fillRect(0, 0, w, h); }), kinh: tv(64, 64, 1, 1, (x, w, h) => { x.fillStyle = "#8db4c4"; x.fillRect(0, 0, w, h); }), san: tv(256, 256, 4, 4, (x, w, h) => { x.fillStyle = "#8a9f63"; x.fillRect(0, 0, w, h); dom(x, w, h, 1500, "84,108,50,.2", "188,198,132,.2", 2); }),
      da: tv(512, 512, 1.7, 1.7, (x, w, h) => {   // đá hộc xây: ô đa giác quanh các điểm gieo, mạch vữa sáng
        const n = 6, P = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) P.push([(i + .15 + rnd() * .7) * w / n, (j + .15 + rnd() * .7) * h / n, 105 + rnd() * 60]);
        const I = x.createImageData(w, h); for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { let m = 1e9, k = 1e9, c = 0; for (const p of P) { let u = Math.abs(a - p[0]), v = Math.abs(b - p[1]); u = Math.min(u, w - u); v = Math.min(v, h - v); const d = Math.hypot(u, v); if (d < m) { k = m; m = d; c = p[2]; } else if (d < k) k = d; } const q = 4 * (b * w + a), z = k - m < 7 ? 205 : c + (k - m < 14 ? -18 : 0) + rnd() * 14; I.data[q] = z; I.data[q + 1] = z * .97; I.data[q + 2] = z * .9; I.data[q + 3] = 255; } x.putImageData(I, 0, 0); }),
      ton: tv(128, 8, 1, 1, (x, w, h) => { const g = x.createLinearGradient(0, 0, 32, 0); g.addColorStop(0, "#5f7f97"); g.addColorStop(.45, "#a9c1d2"); g.addColorStop(1, "#5f7f97"); for (let i = 0; i < 4; i++) { x.save(); x.translate(i * 32, 0); x.fillStyle = g; x.fillRect(0, 0, 32, h); x.restore(); } }) };
    const vatOf = e => e.vat ? e.vat : e.kc && e.kc.t === "tuong" ? "gach" : e.id === "kho_ton" ? "ton" : /^kho_(khung|xago)$/.test(e.id) ? "thep" : "bt";
    const uv = g => { const P = g.attributes.position, N = g.attributes.normal, U = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { const a = Math.abs(N.getX(i)), b = Math.abs(N.getY(i)), c = Math.abs(N.getZ(i)); if (b > a && b > c) { U[2 * i] = P.getX(i); U[2 * i + 1] = P.getZ(i); } else { U[2 * i] = a > c ? P.getZ(i) : P.getX(i); U[2 * i + 1] = P.getY(i); } } g.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); };
    const ctl = new T.OrbitControls(cam, cv); ctl.maxPolarAngle = Math.PI * .56; ctl.minDistance = 8; ctl.maxDistance = 300; ctl.zoomToCursor = true;
    const W = (x, y, z) => new V3(x, z, -y), els = [], lvIdx = new Map(); let sel = null, hot = null, levels = null, two = false, boom = 0, dirty = false, ghost = false;
    const LV = [...new Set(model.elements.map(e => e.level))];
    const order = ["Móng", ...model.levels.map(l => l[0])]; for (const l of LV) lvIdx.set(l, Math.max(0, order.indexOf(l)));

    const strip = g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal") n.deleteAttribute(k); return n; };
    function ex(o) { const s = new T.Shape(o.o.map(p => new T.Vector2(p[0], p[1]))); for (const h of o.h || []) s.holes.push(new T.Path(h.map(p => new T.Vector2(p[0], p[1])))); const g = new T.ExtrudeGeometry(s, { depth: o.z1 - o.z0, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, o.z0, 0); return g; }
    function bar(o) { const a = W(...o.a), b = W(...o.b), d = b.clone().sub(a), g = new T.BoxGeometry(o.w, o.h, d.length()), up = Math.abs(d.y) > .98 * d.length() ? new V3(1, 0, 0) : new V3(0, 1, 0), m = new T.Matrix4().lookAt(b, a, up); g.applyMatrix4(m); const c = a.add(b).multiplyScalar(.5); g.translate(c.x, c.y, c.z); return g; }
    function quad(o) { const p = o.p.map(q => W(...q)), g = new T.BufferGeometry(), v = []; for (const i of [0, 1, 2, 0, 2, 3]) v.push(p[i].x, p[i].y, p[i].z); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; }
    const Hh = window.Hinh(T, strip), mk = { ex, bar, quad, dung: Hh.dung, hoagio: Hh.hoagio };
    // Phần đã làm của một khối: cấu kiện đứng mọc từ dưới lên, cấu kiện nằm trải dọc theo cạnh dài. Điểm cắt lấy theo diện tích bề mặt cộng dồn.
    const UP = new Set(["cot", "tuong", "be", "thang"]);
    function cutter(e, g, b) {
      const s = b.getSize(new V3()), a = UP.has(e.type) ? "y" : s.x >= s.z ? "x" : "z", sg = a === "z" ? -1 : 1, P = g.attributes.position, L = [], A = new V3(), B = new V3(), C = new V3(); let sum = 0;
      for (let i = 0; i < P.count; i += 3) { A.fromBufferAttribute(P, i); B.fromBufferAttribute(P, i + 1); C.fromBufferAttribute(P, i + 2); const lo = Math.min(sg * A[a], sg * B[a], sg * C[a]), hi = Math.max(sg * A[a], sg * B[a], sg * C[a]), w = B.clone().sub(A).cross(C.clone().sub(A)).length(); L.push([lo, hi, w]); sum += w; }
      const min = Math.min(...[b.min, b.max].map(v => sg * v[a])), max = Math.max(...[b.min, b.max].map(v => sg * v[a])), N = 60, T2 = new Float64Array(N + 1);
      for (const [lo, hi, w] of L) for (let i = 0; i <= N; i++) { const v = min + (max - min) * i / N; T2[i] += w * (hi - lo < 1e-6 ? (v >= lo ? 1 : 0) : Math.max(0, Math.min(1, (v - lo) / (hi - lo)))); }
      const pl = new T.Plane(new V3(a === "x" ? -1 : 0, a === "y" ? -1 : 0, a === "z" ? 1 : 0), 0);
      return { pl, a, phan(v) { const t = Math.max(0, Math.min(N, (v - min) / ((max - min) || 1) * N)), i = Math.min(N - 1, Math.floor(t)); return (T2[i] + (T2[i + 1] - T2[i]) * (t - i)) / (sum || 1); }, at(p) { if (p >= .9995) return max + 1; let i = 0; while (i < N && T2[i + 1] < p * sum) i++; const d = (T2[i + 1] - T2[i]) || 1; return min + (max - min) * (i + Math.max(0, Math.min(1, (p * sum - T2[i]) / d))) / N; } };
    }
    // khối có nhiều cấu kiện (móng, cột): bê tông hiện trọn từng cấu kiện. Nhớ số đỉnh cộng dồn của mặt và nét theo từng cấu kiện.
    function nhomCua(e, parts) {
      const N = e.kc && e.kc.nhom; if (!N) return null; const nm = [0], nl = [0], L = [], moc = []; let i = 0;
      for (const h of N) { const from = nm.length - 1; for (const n of h.n) { let a = 0, b = 0; for (let j = 0; j < n; j++, i++) { const E = new T.EdgesGeometry(parts[i], 28); L.push(E); a += parts[i].attributes.position.count; b += E.attributes.position.count; } nm.push(nm[nm.length - 1] + a); nl.push(nl[nl.length - 1] + b); } moc.push({ k: h.k, from, n: h.n.length }); }
      if (i !== parts.length) return null; return { nm, nl, moc, l: T.mergeGeometries(L, false) };
    }
    // dem: số đỉnh cộng dồn (hoặc số viên gạch) theo từng mảnh, để biết đang chỉ vào mảnh nào
    function nap(e) {
      const parts = e.geo.map(o => strip(mk[o.k](o))), g = T.mergeGeometries(parts, false), nhom = nhomCua(e, parts);
      const vatM = new T.MeshLambertMaterial({ side: T.DoubleSide, transparent: true, polygonOffset: true, polygonOffsetFactor: e.vat === "da" ? 0 : 1, polygonOffsetUnits: e.vat === "da" ? 0 : 1 }), hoa = !nhe && e.geo.length && e.geo.every(o => o.k === "hoagio"); let m;
      if (hoa) { const L = e.geo.flatMap(Hh.viTri); m = new T.InstancedMesh(Hh.vien(e.geo[0].t), vatM, L.length); L.forEach((q, i) => m.setMatrixAt(i, q)); } else m = new T.Mesh(g, vatM);
      const l = new T.LineSegments(new T.EdgesGeometry(g, 28), new T.LineBasicMaterial({ transparent: true })); if (opt.troi) { uv(m.geometry); m.castShadow = m.receiveShadow = true; m.material.clipShadows = true; } m.userData.e = e; const G = new T.Group(); G.add(m, l); root.add(G); const b = new T.Box3().setFromObject(m), cut = cutter(e, g, b); if (nhom) l.geometry = nhom.l; let dm = 0; const dem = hoa ? e.geo.map(o => dm += o.nx * o.nz) : parts.map(p => dm += p.attributes.position.count); els.push({ e, m, l, G, cut, nhom, uv, dem, hoa, nh: e.nhip ? {} : null, ct: {}, c: b.getCenter(new V3()) });
    }
    for (const e of model.elements) nap(e);
    // mặt đất + trục
    const gl = [], add = (a, b) => gl.push(a.x, a.y, a.z, b.x, b.y, b.z), gz = -.65, G = model.grid;
    const coTruc = (k => Math.max(.7, Math.min(1.9, k / 22)))(Math.max(...[G.x, G.y].map(a => a && a.length ? a[a.length - 1][1] - a[0][1] : 40)));   // nhà nhỏ thì vòng tên trục nhỏ theo
    const lab = (t, p) => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.strokeStyle = "#1d4971"; x.lineWidth = 3; x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.stroke(); x.fillStyle = "#1d4971"; x.font = "600 30px 'Segoe UI',sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, 32, 34); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: true })); s.scale.set(coTruc, coTruc, 1); s.position.copy(p); s.userData.truc = p.y; scene.add(s); };
    const ax = (X, Y) => { if (!X || !Y) return; const x0 = X[0][1], x1 = X[X.length - 1][1], y0 = Y[0][1], y1 = Y[Y.length - 1][1]; for (const [n, x] of X) { add(W(x, y0 - 4, gz), W(x, y1 + 1.5, gz)); lab(n, W(x, y0 - 5.2, gz + .3)); } for (const [n, y] of Y) { add(W(x0 - 6, y, gz), W(x1 + 1.5, y, gz)); lab(n, W(x0 - 7.2, y, gz + .3)); } };
    ax(G.x, G.y); if (G.x2) for (const [n, x] of G.x2) { const Y = G.y2; add(W(x, Y[0][1] - 3, gz), W(x, Y[Y.length - 1][1] + 1.5, gz)); lab(n, W(x, Y[0][1] - 4.2, gz + .3)); }
    const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.Float32BufferAttribute(gl, 3)); scene.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0xa9b7c6 })));

    // ngắm theo nhà, không tính sân và nền quanh nhà
    const box = els.filter(x => x.e.vat !== "san").reduce((b, x) => b.expandByObject(x.m), new T.Box3()), mid = box.getCenter(new V3()), size = box.getSize(new V3()).length();
    // khung dọc (điện thoại): lùi máy quay vừa đủ để hộp bao của nhà lấp gần hết bề ngang
    function snug(asp) {
      const dir = new V3(-.42, .62, .81).normalize(), P = []; for (const x of [box.min.x, box.max.x]) for (const y of [Math.max(box.min.y, -1), box.max.y]) for (const z of [box.min.z, box.max.z]) P.push(new V3(x, y, z));
      const c = new V3(mid.x, (box.max.y + Math.max(box.min.y, -1)) / 2, mid.z); cam.aspect = asp; cam.updateProjectionMatrix(); let lo = 5, hi = 290; for (let i = 0; i < 18; i++) { const d = (lo + hi) / 2; cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateMatrixWorld(); P.every(p => { const q = p.clone().project(cam); return Math.abs(q.x) < .97 && Math.abs(q.y) < .8 && q.z < 1; }) ? hi = d : lo = d; }
      ctl.target.copy(c); cam.position.copy(c).addScaledVector(dir, hi); ctl.update(); draw();
    }
    // khung ngang (máy tính): ngắm theo hộp bao từng khối rồi dời tâm để nhà nằm giữa, lấp gần hết khung
    function vua(asp) {
      const dir = new V3(-.5, .42, .85).normalize(), P = []; for (const x of els) { if (x.e.vat === "san") continue; const b = new T.Box3().setFromObject(x.m); for (const i of [b.min.x, b.max.x]) for (const j of [Math.max(b.min.y, -1), b.max.y]) for (const k of [b.min.z, b.max.z]) P.push(new V3(i, j, k)); }
      const c = new V3(mid.x, 0, mid.z), q = new V3(); let d = size; cam.aspect = asp; cam.updateProjectionMatrix();
      for (let n = 0; n < 12; n++) { cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateMatrixWorld(); let a = 9, b = -9, e = 9, f = -9; for (const p of P) { q.copy(p).project(cam); a = Math.min(a, q.x); b = Math.max(b, q.x); e = Math.min(e, q.y); f = Math.max(f, q.y); } const h = d * Math.tan(cam.fov * Math.PI / 360); c.addScaledVector(q.setFromMatrixColumn(cam.matrixWorld, 0), (a + b) / 2 * h * asp).addScaledVector(q.setFromMatrixColumn(cam.matrixWorld, 1), (e + f) / 2 * h); d = Math.max(9, Math.min(290, d * Math.max((b - a) / 2 / .86, (f - e) / 2 / .84))); }
      ctl.target.copy(c); cam.position.copy(c).addScaledVector(dir, d); ctl.update(); draw();
    }
    function home() { if (dib) return; cam.near = .5; ctl.minDistance = 8; if (opt.troi && cv.clientHeight && els.length) return vua(cv.clientWidth / (two ? 2 : 1) / cv.clientHeight); if (cv.clientWidth && (cv.clientWidth < cv.clientHeight || cv.clientWidth < 600)) return snug(cv.clientWidth / cv.clientHeight); const asp = cv.clientWidth / (two ? 2 : 1) / Math.max(1, cv.clientHeight), k = Math.max(1, 1.55 / asp); ctl.target.set(mid.x, 0, mid.z + size * .03); cam.position.set(mid.x - size * .42 * k, size * .5 * k, mid.z + size * .81 * k); ctl.update(); draw(); }
    // ---------- chi tiết thi công: mỗi lớp là các thanh vẽ gộp, sắp theo thứ tự lắp để hiện dần và tháo dần ----------
    const boxG = new T.BoxGeometry(1, 1, 1), rodG = new T.CylinderGeometry(.5, .5, 1, nhe ? 4 : 5, 1, true), Q0 = new T.Quaternion(), YY = new V3(0, 1, 0); let chiTiet = true, bq = null, xem = null, lopMem = new Map();
    const lops = e => { if (!lopMem.has(e.id)) lopMem.set(e.id, window.Khoi && e.kc && e.buoc ? window.Khoi.make(e) : []); return lopMem.get(e.id); };
    function mat(i, M) {
      if (i.t === 0) return M.compose(W(...i.p), Q0, new V3(i.d[0], i.d[2], i.d[1])); const a = W(...i.a), b = W(...i.b), d = b.clone().sub(a), n = d.length() || 1e-6;
      if (i.t === 2) { const q = new T.Quaternion().setFromUnitVectors(YY, d.divideScalar(n)); return M.compose(a.add(b).multiplyScalar(.5), q, new V3(i.w, n, i.h)); }
      const y = d.divideScalar(n), z = Math.abs(y.y) > .98 ? new V3(0, 0, 1) : new V3(0, 1, 0).addScaledVector(y, -y.y).normalize(), x = new V3().crossVectors(y, z).normalize(); z.crossVectors(x, y); return M.makeBasis(x.multiplyScalar(i.w), y.multiplyScalar(n), z.multiplyScalar(i.h)).setPosition(a.add(b).multiplyScalar(.5));
    }
    const vatLieu = (c, P) => new T.MeshLambertMaterial({ color: c, side: T.DoubleSide, clippingPlanes: P || null });
    // vị trí theo tim khối đổi sang phần diện tích đã đổ, để cốp pha và bê tông tiến cùng nhau
    function viTri(x, q) { if (x.cut.a === "y" || !x.e.kc || !/^(san|nen)$/.test(x.e.kc.t)) return q; const b = x.bb || (x.bb = new T.Box3().setFromObject(x.m)), a = x.cut.a, lo = a === "z" ? -b.max.z : b.min.x, hi = a === "z" ? -b.min.z : b.max.x; return Math.min(.9999, x.cut.phan(lo + (hi - lo) * q)); }
    function dungLop(x, l) {
      const by = new Map(), out = [], M = new T.Matrix4(); for (const i of l.I) { if (i.m) continue; const k = (i.t === 2 ? "r" : "b") + i.c; if (!by.has(k)) by.set(k, []); by.get(k).push(i); }
      for (const [k, L] of by) { const S = L.map(i => [viTri(x, i.q), i]).sort((a, b) => a[0] - b[0]), A = new Float32Array(S.length * 16), q = new Float32Array(S.length); S.forEach(([v, i], j) => { mat(i, M).toArray(A, j * 16); q[j] = v; }); const g = new T.InstancedMesh(k[0] === "r" ? rodG : boxG, vatLieu(L[0].c), 1); g.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(A.length), 16); g.frustumCulled = false; g.count = 0; out.push({ g, A, q, a: 0, b: 0 }); }
      if (l.F.length) { const F = l.F.map(f => [viTri(x, f.q), f]).sort((a, b) => a[0] - b[0]), P = [], K = [], q = new Float32Array(F.length); F.forEach(([v, f], j) => { q[j] = v; const p = f.P.map(z => W(...z)), c = new T.Color(f.c); for (const n of [0, 1, 2, 0, 2, 3]) { P.push(p[n].x, p[n].y, p[n].z); K.push(c.r, c.g, c.b); } }); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); out.push({ g: new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })), q, f: 1, a: 0, b: 0 }); }
      return out;
    }
    const lower = (q, v) => { if (v <= 0) return 0; if (v >= 1) return q.length; let a = 0, b = q.length; while (a < b) { const m = (a + b) >> 1; q[m] < v ? a = m + 1 : b = m; } return a; };
    function chi(x, m, q, mau) {   // vẽ các lớp của khối x theo tiến độ từng bước q
      const L = lops(x.e); let any = false; L.forEach((l, n) => {
        const key = m + n, on = q && !l.xem && q[l.k] > 0 && !(l.to && q[l.to] >= 1) && !(l.an && q[l.an] >= 1) && !(l.den && bq[m].f(l.den) >= .9995); let D = x.ct[key]; if (!on) { if (D) for (const o of D) o.g.visible = false; return; }
        any = true; if (!D) { D = x.ct[key] = dungLop(x, l); for (const o of D) x.G.add(o.g); }
        for (const o of D) { const a = l.to ? lower(o.q, q[l.to]) : 0, b = Math.max(a, lower(o.q, q[l.k])); o.g.visible = b > a; if (l.tt) o.g.material.color.setHex(mau).lerp(TRANG, vl ? .12 : .55); if (a === o.a && b === o.b) continue; o.a = a; o.b = b; if (o.f) o.g.geometry.setDrawRange(a * 6, (b - a) * 6); else { o.g.instanceMatrix.array.set(o.A.subarray(a * 16, b * 16)); o.g.instanceMatrix.needsUpdate = true; o.g.count = b - a; } }
      }); return any;
    }
    const TRANG = new T.Color(0xffffff);
    const tatChi = (x, m) => { for (const k in x.ct) if (!m || !k.startsWith(m)) for (const o of x.ct[k]) o.g.visible = false; };
    // bước hoàn thiện đã xong thì đổi vật liệu mặt ngoài: trát rồi tới sơn
    const vatNay = (x, q) => q && q.son >= .9995 ? "son" : q && q.trat >= .9995 ? "to" : vatOf(x.e), MTO = 0xc9c5ba, MSON = 0xf7f5ee;
    const coBuoc = x => chiTiet && bq && x.e.buoc && x.e.kc;
    const chinh = x => (x.e.buoc.find(b => b.k === "bt" || b.k === "xay") || x.e.buoc[0]).k;

    // ---------- tường chia nhịp: mỗi nhịp cắt ở cao độ riêng, nhịp chưa có ảnh vẽ mờ, nhịp đã kín có hàng gạch đinh khóa xiên ----------
    const nhD = { tt: new Map(), kh: new Map() };
    function nhGoc(x) {
      if (x.nh.g) return x.nh.g; let i = 0, a = 0, b = 0; const P = [], L = [], nP = [], nL = []; x.e.nhip.forEach(q => { for (let j = 0; j < q.n; j++, i++) { const g = strip(mk[x.e.geo[i].k](x.e.geo[i])), l = new T.EdgesGeometry(g, 28); P.push(g); L.push(l); a += g.attributes.position.count; b += l.attributes.position.count; nP.push([a, i]); nL.push([b, i]); } });
      const m = T.mergeGeometries(P, false), l = T.mergeGeometries(L, false), idx = (n, N) => { const r = new Uint32Array(n); let k = 0; for (const [e, j] of N) while (k < e) r[k++] = j; return r; }, nhipCua = []; x.e.nhip.forEach((q, n) => { for (let j = 0; j < q.n; j++) nhipCua.push(n); });
      return x.nh.g = { p: m.attributes.position.array, no: m.attributes.normal.array, l: l.attributes.position.array, ip: idx(a, nP), il: idx(b, nL), cua: nhipCua };
    }
    // cắt đỉnh theo cao độ từng nhịp, mảnh chưa tới thì bỏ hẳn; bay: nhịp của từng tam giác để biết đang chỉ vào nhịp nào
    function nhCat(e, g, H, chon) {
      const Z = window.Nhip.cat(e, H);
      const f = (S, I, N) => { const P = [], Q = [], B = [], b = N ? 9 : 6, k = N ? 3 : 2; for (let i = 0; i < I.length; i += k) { const j = I[i], n = g.cua[j], h = Z[j]; if (!chon(n) || h < -999) continue; for (let q = 0; q < b; q++) { const v = S[i * 3 + q]; P.push(q % 3 === 1 ? Math.min(v, h) : v); if (N) Q.push(N[i * 3 + q]); } B.push(n); } const o = new T.BufferGeometry(); o.setAttribute("position", new T.Float32BufferAttribute(P, 3)); if (N) { o.setAttribute("normal", new T.Float32BufferAttribute(Q, 3)); uv(o); } return { o, B }; };
      return { m: f(g.p, g.ip, g.no), l: f(g.l, g.il) };
    }
    function nhKhoa(e, K, P) {
      const I = []; e.nhip.forEach((b, i) => { if (K[i]) for (const r of b.kh || []) I.push(...window.Nhip.gachKhoa(r, b.z1)); }); if (!I.length) return null; const o = new T.InstancedMesh(boxG, new T.MeshLambertMaterial({ clippingPlanes: P || null }), I.length), M = new T.Matrix4(), C = new T.Color();
      I.forEach(([a, b, w, h, c], i) => { mat({ t: 1, a, b, w, h }, M); o.setMatrixAt(i, M); o.setColorAt(i, C.setHex(window.Nhip.MAU[c])); }); o.frustumCulled = false; o.castShadow = o.receiveShadow = !!opt.troi; return o;
    }
    function nhVe(x, m) {
      const D = nhD[m].get(x.e.id), o = x.nh[m]; if (o && o.D === D) return o; if (o) { for (const k of ["m", "l", "mo", "lm", "kh"]) if (o[k]) { x.G.remove(o[k]); if (k !== "kh") o[k].geometry.dispose(); o[k].material.dispose(); } } const r = x.nh[m] = { D }; if (!D) return r;
      const g = nhGoc(x), a = nhCat(x.e, g, D.H, n => !D.M[n]), b = D.M.some(v => v) ? nhCat(x.e, g, D.H, n => D.M[n]) : null, luoi = (q, tr) => { const o = new T.Mesh(q.o, new T.MeshLambertMaterial({ side: T.DoubleSide, transparent: !!tr, opacity: tr ? .38 : 1, depthWrite: !tr, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })); o.userData = { e: x.e, B: q.B }; o.castShadow = !tr && !!opt.troi; o.receiveShadow = !!opt.troi; x.G.add(o); return o; }, net = (q, c, op) => { const o = new T.LineSegments(q.o, new T.LineBasicMaterial({ color: c, transparent: true, opacity: op })); x.G.add(o); return o; };
      if (a.m.B.length) { r.m = luoi(a.m); r.l = net(a.l, 0x30465c, .3); } if (b && b.m.B.length) { r.mo = luoi(b.m, 1); r.lm = net(b.l, 0x8a5a12, .75); r.mo.renderOrder = 1; } r.kh = nhKhoa(x.e, D.K); if (r.kh) x.G.add(r.kh); return r;
    }
    function nhApply(x, s, m) {
      for (const k of ["tt", "kh"]) if (k !== m && x.nh[k]) for (const q of ["m", "l", "mo", "lm", "kh"]) if (x.nh[k][q]) x.nh[k][q].visible = false;
      const pl = m === "kh", r = nhVe(x, m), q = coBuoc(x) ? bq[m].state(x.e) : null, me = sel === x.e.id, far = sel && !me, daTrat = !!(q && (q.trat >= .9995 || q.son >= .9995)), mp = q && q.son >= .9995 ? MSON : MTO, dl = pl && vl && s.k !== "done", c = pl ? (s.k === "done" ? PAL.plan : PAL.doing) : PAL[s.k]; tatChi(x, m); chi(x, m, q, vl ? mp : pl ? PAL.plan : c);
      for (const k of ["m", "mo"]) if (r[k]) { const t = r[k].material, v = vl ? TX[vatNay(x, q)] : null; r[k].visible = true; if (t.map !== v) { t.map = v; t.needsUpdate = true; } t.color.setHex(v ? 0xffffff : c); t.emissive.setHex(me ? 0x222222 : hot === x.e.id ? 0x1a1a1a : 0); const op = (k === "mo" ? .38 : 1) * (far ? .42 : 1); if (t.transparent !== op < 1) { t.transparent = op < 1; t.needsUpdate = true; } t.opacity = op; t.depthWrite = op > .6; }
      if (r.l) { r.l.visible = true; r.l.material.color.setHex(me ? 0x10263b : s.k === "late" && !pl ? 0xc0301f : dl ? VDL : 0x30465c); r.l.material.opacity = me ? 1 : far ? .16 : s.k === "late" && !pl ? .8 : dl ? .75 : .3; } if (r.lm) r.lm.visible = !far; if (r.kh) r.kh.visible = vl && !far && !daTrat;
      x.m.visible = x.l.visible = ghost; if (ghost) { x.m.geometry.setDrawRange(0, 1e9); x.m.material.clippingPlanes = x.l.material.clippingPlanes = null; x.m.material.color.setHex(PAL.todo); x.m.material.opacity = .05; x.m.material.depthWrite = false; x.m.renderOrder = 2; x.m.castShadow = false; x.l.material.opacity = .13; } x.G.position.y = boom * (lvIdx.get(x.e.level) || 0) * 4;
    }
    const sty = { tt: new Map(), kh: new Map() }, VDL = 0x1f78d1;   // viền xanh: phần đang làm theo kế hoạch
    // trạng thái -> cách vẽ. st: {k, p}
    function apply(mode) {
      for (const x of els) {
        const s = sty[mode].get(x.e.id) || { k: "todo", p: 0 }, on = shown(x, s); x.G.visible = on; if (!on) continue; if (x.nh) { nhApply(x, s, mode); continue; }
        const pl = mode === "kh", q = coBuoc(x) ? bq[mode].state(x.e) : null, full = ghost || (sel === x.e.id && !q), P = full || (q && x.nhom) ? null : [x.cut.pl]; tatChi(x, mode); chi(x, mode, q, vl ? (q && q.son >= .9995 ? MSON : MTO) : pl ? PAL.plan : PAL[s.k]);
        if (x.nhom) { let a = 1e9, b = 1e9, c = 0; if (q && !full) { a = b = 0; for (const h of x.nhom.moc) { const n = Math.ceil(h.n * (q[h.k] || 0) - 1e-6), i = h.from + n; if (n > 0) { a = x.nhom.nm[i]; b = x.nhom.nl[i]; } if (n < h.n) break; } } x.m.geometry.setDrawRange(0, a); x.l.geometry.setDrawRange(0, b); }
        const bt = q ? q[chinh(x)] : s.p; x.m.visible = x.l.visible = full || bt > 0; x.m.material.clippingPlanes = P; x.l.material.clippingPlanes = P; x.cut.pl.constant = x.cut.at(bt) + (x.cut.a === "y" ? boom * (lvIdx.get(x.e.level) || 0) * 4 : 0); let col = pl ? (s.k === "done" ? PAL.plan : PAL.doing) : PAL[s.k], op = !full || s.k === "done" || (q && bt >= .9995) ? 1 : s.k === "todo" ? .05 : .22 + .7 * s.p;
        if (pl && s.k === "todo") col = PAL.todo;
        const me = sel === x.e.id, far = sel && !me; if (me) op = Math.max(op, .55); else if (far) op *= .42;
        x.m.material.color.setHex(col); x.m.material.opacity = op; x.m.material.depthWrite = op > .6; if (x.m.material.transparent !== op < 1) { x.m.material.transparent = op < 1; x.m.material.needsUpdate = true; } x.m.material.emissive.setHex(me ? 0x222222 : hot === x.e.id ? 0x1a1a1a : 0); x.m.renderOrder = op > .6 ? 0 : 1;
        if (q && !full && bt < .9995 && (s.k === "late" || s.k === "risk") && !pl) { x.l.visible = true; x.l.geometry.setDrawRange(0, 1e9); x.l.material.clippingPlanes = null; }   // khối đang trễ: viền đủ khối theo màu trạng thái
        x.l.material.color.setHex(me ? 0x10263b : s.k === "late" && !pl ? 0xc0301f : q && s.k === "risk" && !pl ? 0xb87800 : 0x30465c); x.l.material.opacity = me ? 1 : s.k === "todo" ? .13 : far ? .16 : q && !pl && bt < .9995 && s.k === "late" ? .95 : .42;
        const v = vl ? vatNay(x, q) : null, dl = vl && pl && s.k === "doing" && !me && !far, vm = x.m.material, vt = (v && TX[v]) || null; if (vm.map !== vt) { vm.map = vt; vm.needsUpdate = true; }
        if (v) { vm.color.setHex(v === "thep" ? 0x5b7f9c : 0xffffff); if (!far && op > .5) { vm.opacity = 1; vm.depthWrite = true; } if (!me) x.l.material.opacity = Math.min(x.l.material.opacity, s.k === "late" && bt < .9995 ? .95 : .3); if (dl) { x.l.material.color.setHex(VDL); x.l.material.opacity = .75; } }
        x.G.position.y = boom * (lvIdx.get(x.e.level) || 0) * 4;
      }
    }
    let mode = "tt";
    // ghim lỗi trên mô hình: luôn nổi trên khối, cỡ không đổi khi phóng to
    const pinT = new Map(), pinG = new T.Group(); scene.add(pinG);
    const tex = c => { if (!pinT.has(c)) { const k = document.createElement("canvas"); k.width = k.height = 64; const x = k.getContext("2d"); x.fillStyle = c; x.strokeStyle = "#fff"; x.lineWidth = 5; x.beginPath(); x.arc(32, 24, 19, Math.PI * .82, Math.PI * 2.18); x.lineTo(32, 61); x.closePath(); x.fill(); x.stroke(); x.fillStyle = "#fff"; x.beginPath(); x.arc(32, 24, 7, 0, 7); x.fill(); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; pinT.set(c, t); } return pinT.get(c); };
    // bóng ghi trục: khi đã hiện sân hoàn thiện thì đặt trên mặt sân cho khỏi bị đất che
    let nang = null; const trucLen = () => { const S = els.filter(x => x.e.vat === "san"); if (!S.length) return; const co = S.some(x => x.m.visible && x.G.visible), L = scene.children.filter(o => o.isSprite && o.userData.truc != null);
      if (co && !nang) { const q = new T.Raycaster(); root.updateMatrixWorld(true); nang = L.map(o => { q.set(new T.Vector3(o.position.x, 60, o.position.z), new T.Vector3(0, -1, 0)); const h = S.map(x => q.intersectObject(x.m, false)[0]).filter(Boolean).map(h => h.point.y); return h.length ? Math.max(o.userData.truc, Math.max(...h) + 1.05) : o.userData.truc; }); }
      L.forEach((o, i) => { o.position.y = co ? nang[i] : o.userData.truc; }); };
    function pins(L) { for (const s of pinG.children) s.material.dispose(); pinG.clear(); for (const q of L) { const x = els.find(o => o.e.id === q.el); if (!x) continue; const s = new T.Sprite(new T.SpriteMaterial({ map: tex(q.c), depthTest: false, sizeAttenuation: false, transparent: true })); s.center.set(.5, .05); s.scale.set(.034, .034, 1); s.renderOrder = 9; s.userData = { id: q.id, x, p: q.pt ? W(...q.pt) : x.c.clone() }; pinG.add(s); } draw(); }
    const putPins = m => { pinG.visible = m === "tt"; for (const s of pinG.children) { const x = s.userData.x; s.visible = !levels || levels.has(x.e.level); s.position.copy(s.userData.p); s.position.y += boom * (lvIdx.get(x.e.level) || 0) * 4; } };
    // Chỉ khối đã có khối lượng mới hiện, trừ khối đang chọn hoặc khi bật "Phần chưa làm"
    const shown = (x, s) => (!levels || levels.has(x.e.level)) && (ghost || sel === x.e.id || s.p > 0 || !!(coBuoc(x) && s.b) || s.nv > 0);
    function render() {
      dirty = false; const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const pr = R.getPixelRatio(); if (cv.width !== Math.floor(w * pr) || cv.height !== Math.floor(h * pr)) R.setSize(w, h, false);
      const pass = (m, x, ww) => { cam.aspect = ww / h; cam.updateProjectionMatrix(); R.setViewport(x, 0, ww, h); R.setScissor(x, 0, ww, h); R.setScissorTest(true); if (CD.k()) CD.ve(sel, ww * pr, h * pr, !!dib); else apply(m); datHo(m); trucLen(); putPins(m); suaG.visible = !xem; suaG.position.y = suaT ? boom * (lvIdx.get(suaT) || 0) * 4 : 0; if (xem) pinG.visible = false; for (const g of cdG.children) { g.visible = !xem && !dib && (!levels || levels.has(g.userData.ten)); g.position.y = boom * (lvIdx.get(g.userData.ten) || 0) * 4; } doG.visible = !xem; datTay(h); for (const s of pxS) { const q = 2 * Math.tan(cam.fov * Math.PI / 360) / h; s.scale.set(s.userData.px[0] * q, s.userData.px[1] * q, 1); } R.shadowMap.needsUpdate = bong || two; R.render(scene, cam); };
      if (two) { const a = Math.floor(w / 2); pass("tt", 0, a); pass("kh", a, w - a); } else pass(mode, 0, w); bong = false;
    }
    function draw(ev) { if (!ev || ev.type !== "change") bong = true; if (!dirty) { dirty = true; requestAnimationFrame(render); } }
    ctl.addEventListener("change", draw); new ResizeObserver(draw).observe(cv);
    // ---------- xem từng bước: cắt một ô quanh điểm pt của khối, vẽ đủ chi tiết với màu vật liệu ----------
    const BAN = { mong: 4.6, cot: 2.4, san: 4.4, nen: 4.2, day: 5, vach: 2.6, be: 3, thang: 4.2, tuong: 2.6, thep: 6 };
    function diem(e, pt) { const k = e.kc; if (k.t === "day" && !pt) { const O = e.geo.filter(g => g.o).flatMap(g => g.o), x0 = Math.min(...O.map(p => p[0])), y0 = Math.min(...O.map(p => p[1])); return [x0 + 3.4, y0 + 3.4]; } if (e.nhip && !pt) { const b = e.nhip.filter(b => b.kh).sort((a, b) => b.v - a.v)[0] || e.nhip[0]; return [(b.b[0] + b.b[2]) / 2, (b.b[1] + b.b[3]) / 2]; } if (/^(vach|tuong|thep)$/.test(k.t) && !pt) { const g = e.geo[Math.floor(e.geo.length / 3)]; return (g.o || g.p || [g.a])[0].slice(0, 2); } const L = k.t === "mong" ? k.m.map(i => [(i.o[0] + i.o[2]) / 2, (i.o[1] + i.o[3]) / 2]) : k.t === "cot" ? k.c.map(c => [c.x, c.y]) : k.o && k.o.length ? k.o.map(o => [(o[0] + o[2]) / 2, (o[1] + o[3]) / 2]) : (e.geo.map(g => g.o ? g.o.reduce((a, p) => [a[0] + p[0] / g.o.length, a[1] + p[1] / g.o.length], [0, 0]) : (g.p || [g.a])[0])), c = pt || L[Math.floor(L.length / 2)]; if (pt && !/^(mong|cot)$/.test(k.t)) return pt; return L.reduce((a, b) => Math.hypot(b[0] - c[0], b[1] - c[1]) < Math.hypot(a[0] - c[0], a[1] - c[1]) ? b : a); }
    const doXem = () => { xemG.traverse(o => { if (o.geometry && o.geometry !== boxG && o.geometry !== rodG) o.geometry.dispose(); if (o.material) o.material.dispose(); }); xemG.clear(); };
    function xemBuoc(id, i, pt) {
      const x = els.find(o => o.e.id === id); if (i == null || !x || !x.e.kc || !x.e.buoc) { if (xem) { doXem(); root.visible = true; nen(true); cam.near = .5; ctl.minDistance = 8; ctl.target.copy(xem.t); cam.position.copy(xem.p); xem = null; ctl.update(); draw(); } return null; }
      const moi = !xem || xem.id !== id || pt, e = x.e, c = moi ? diem(e, pt) : xem.c, r = BAN[e.kc.t] || 4, giu = xem ? { t: xem.t, p: xem.p } : { t: ctl.target.clone(), p: cam.position.clone() }; xem = Object.assign(giu, { id, i, c }); doXem(); root.visible = false; nen(false);
      const PL = [new T.Plane(new V3(1, 0, 0), r - c[0]), new T.Plane(new V3(-1, 0, 0), r + c[0]), new T.Plane(new V3(0, 0, 1), r + c[1]), new T.Plane(new V3(0, 0, -1), r - c[1])], q = window.Buoc.den(e, i), sau = k => k && q[k] >= 1, DS = e.kc.t === "mong" ? e.kc.m.map(i => [(i.o[0] + i.o[2]) / 2, (i.o[1] + i.o[3]) / 2]) : e.kc.t === "cot" ? e.kc.c.map(o => [o.x, o.y]) : null, rieng = DS && (DS.findIndex(p => p[0] === c[0] && p[1] === c[1]) + .5) / DS.length, khac = o => rieng != null && Math.abs(o.q - rieng) > 1e-6, ln = [], E = new T.EdgesGeometry(boxG).attributes.position, v = new V3(), M = new T.Matrix4(), by = new Map();
      const gan = (a, b, w) => Math.min(a[0], b[0]) - w < c[0] + r && Math.max(a[0], b[0]) + w > c[0] - r && Math.min(a[1], b[1]) - w < c[1] + r && Math.max(a[1], b[1]) + w > c[1] - r;
      for (const l of lops(e)) { if (!q[l.k] || sau(l.to) || sau(l.an) || (l.xem && l.k === "dinhvi" && i > 1)) continue; for (const o of l.I) { if (khac(o) || !(o.p ? gan([o.p[0] - o.d[0] / 2, o.p[1] - o.d[1] / 2], [o.p[0] + o.d[0] / 2, o.p[1] + o.d[1] / 2], 0) : gan(o.a, o.b, .05))) continue; const k = (o.t === 2 ? "r" : "b") + o.c; if (!by.has(k)) by.set(k, []); by.get(k).push(o); }
        for (const f of l.F) if (!khac(f) && gan(f.P[0], f.P[2], 1)) { const p = f.P.map(z => W(...z)), g = new T.BufferGeometry(), a = []; for (const n of [0, 1, 2, 0, 2, 3]) a.push(p[n].x, p[n].y, p[n].z); g.setAttribute("position", new T.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); xemG.add(new T.Mesh(g, vatLieu(f.c, PL))); } }
      for (const [k, L] of by) { const g = new T.InstancedMesh(k[0] === "r" ? rodG : boxG, vatLieu(L[0].c, PL), L.length); L.forEach((o, j) => { mat(o, M); g.setMatrixAt(j, M); if (k[0] === "b" && ln.length < 9e5) for (let n = 0; n < E.count; n++) { v.fromBufferAttribute(E, n).applyMatrix4(M); ln.push(v.x, v.y, v.z); } }); g.frustumCulled = false; xemG.add(g); }
      if (ln.length) { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(ln, 3)); xemG.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: 0x2b3a46, transparent: true, opacity: .4, clippingPlanes: PL }))); }
      // bê tông, tường của khối này và phần đỡ bên dưới
      const khoi = (o, k, col) => { const m = o.m.isInstancedMesh ? new T.InstancedMesh(o.m.geometry.clone(), vatLieu(col, PL), o.m.count) : new T.Mesh(o.m.geometry.clone(), vatLieu(col, PL)); if (o.m.isInstancedMesh) m.instanceMatrix.copy(o.m.instanceMatrix); const l = new T.LineSegments(o.l.geometry.clone(), new T.LineBasicMaterial({ color: 0x2b3a46, transparent: true, opacity: .45, clippingPlanes: PL })); m.material.polygonOffset = true; m.material.polygonOffsetFactor = m.material.polygonOffsetUnits = 1; let a = 1e9, b = 1e9; if (o.nhom && k) { a = b = 0; for (const h of o.nhom.moc) if (k[h.k] >= 1) { a = o.nhom.nm[h.from + h.n]; b = o.nhom.nl[h.from + h.n]; } } m.geometry.setDrawRange(0, a); l.geometry.setDrawRange(0, b); if (a) xemG.add(m, l); };
      const mc = chinh(x), mau = { tuong: 0xb5654a, thep: 0x6d8aa3 }[e.kc.t] || ({ to: q.son ? MSON : MTO, son: MSON, gio: q.son ? MSON : 0xc98a63, da: 0x7c786f, cua: 0x6a4a30, kinh: 0x8db4c4, thep: 0x5b7f9c, san: 0x8a9f63 }[e.vat] || 0xb9bfc4); if (x.nh && q[mc]) { const H = Float64Array.from(e.nhip, b => b.kh && e.buoc.some(s => s.k === "khoa") ? b.z1 - window.Nhip.CHUA : b.z1), g = nhCat(e, nhGoc(x), H, () => true); xemG.add(new T.Mesh(g.m.o, vatLieu(mau, PL)), new T.LineSegments(g.l.o, new T.LineBasicMaterial({ color: 0x2b3a46, transparent: true, opacity: .45, clippingPlanes: PL }))); } else if (q[mc] || (x.nhom && x.nhom.moc.some(h => q[h.k]))) khoi(x, q, mau); for (const n of e.nen || []) { const o = els.find(z => z.e.id === n); if (o) khoi(o, null, 0xc6cbd0); }
      cam.near = .1; ctl.minDistance = 1.5; if (moi) { const zz = lops(e).flatMap(l => l.I.flatMap(o => o.p ? [o.p[2]] : [o.a[2], o.b[2]])), z0 = zz.length ? zz.reduce((a, b) => Math.min(a, b)) : x.cut.a === "y" ? x.c.y : 0, z1 = zz.length ? zz.reduce((a, b) => Math.max(a, b)) : x.c.y, mt = W(c[0], c[1], (z0 + z1) / 2), asp = cv.clientWidth / Math.max(1, cv.clientHeight), s = Math.max(r * 2.9, (z1 - z0) * 1.9) * Math.max(1, 1.25 / asp), cao = /^(mong|nen|day)$/.test(e.kc.t) ? .85 : /^(san)$/.test(e.kc.t) ? .3 : .42; ctl.target.copy(mt); cam.position.copy(mt).addScaledVector(new V3(-.55, cao, .85).normalize(), s); ctl.update(); }
      draw(); return { c, n: xemG.children.length };
    }
    // lòng hồ hở (khối có e.ho = [x0, y0, x1, y1]): khoét nền cỏ tại đó
    const HO = { so: { value: 0 }, o: { value: Array.from({ length: 8 }, () => new T.Vector4()) } }, khoet = m => { m.onBeforeCompile = s => { s.uniforms.hoSo = HO.so; s.uniforms.hoO = HO.o; s.vertexShader = "varying vec3 hoP;\n" + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n hoP = (modelMatrix * vec4(transformed, 1.)).xyz;"); s.fragmentShader = "varying vec3 hoP; uniform int hoSo; uniform vec4 hoO[8];\n" + s.fragmentShader.replace("void main() {", "void main() {\n for (int i = 0; i < 8; i++) if (i < hoSo && hoP.x > hoO[i].x && hoP.x < hoO[i].z && -hoP.z > hoO[i].y && -hoP.z < hoO[i].w) discard;"); }; m.customProgramCacheKey = () => "khoet"; return m; };
    const moHo = (e, m) => { if (CD.k() || !bq || !e.buoc) return !e.hoDong; const q = bq[m].state(e); return q[e.hoMo || "dao"] >= .3 && !(q[e.hoDong] >= .5); };   // hoMo: bước mở hố, hoDong: bước lấp lại
    const datHo = m => { let n = 0; for (const x of els) if (x.e.ho && n < 8 && moHo(x.e, m)) HO.o.value[n++].set(...x.e.ho); HO.so.value = n; };
    // bầu trời và nền cỏ cho bản máy tính: cỏ trong mờ để vẫn thấy móng, bể ngầm
    let dat = null, hat = null; if (opt.troi) {
      const ve = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.fillStyle = f(x); x.fillRect(0, 0, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
      scene.background = ve(4, 512, x => { const g = x.createLinearGradient(0, 0, 0, 512); [[0, "#6fa9d6"], [.3, "#b9d8ea"], [.47, "#eef1e2"], [.55, "#b9c4a0"], [1, "#93a86a"]].forEach(([a, b]) => g.addColorStop(a, b)); return g; });
      const lop = (r, m) => { const o = new T.Mesh(new T.CircleGeometry(r, 64), khoet(new T.MeshLambertMaterial({ map: m, transparent: true, depthWrite: false }))); o.rotation.x = -Math.PI / 2; o.position.set(mid.x, gz - .04, mid.z); o.renderOrder = -1; scene.add(o); return o; };
      dat = lop(size * 3, ve(512, 512, x => { const g = x.createRadialGradient(256, 256, 30, 256, 256, 255); [[0, "rgba(138,159,99,.94)"], [.4, "rgba(144,165,106,.92)"], [1, "rgba(160,178,124,0)"]].forEach(([a, b]) => g.addColorStop(a, b)); return g; })); dat.receiveShadow = true;
      const n = 9 / (size * 3); hat = lop(size * 1.5, tv(512, 512, n, n, (x, w, h) => { dom(x, w, h, 260, "84,108,50,.05", "188,198,132,.05", 42); dom(x, w, h, 9000, "74,98,42,.2", "196,208,140,.2", 1.1); })); hat.position.y += .01; sun.target.position.copy(mid); sun.position.add(mid);
    }
    const nenO = scene.children.filter(o => o.isSprite || o.isLineSegments || (o && (o === dat || o === hat))), nen = b => { for (const o of nenO) o.visible = b; };
    const rc = new T.Raycaster();
    function bat(ev, ghim) {
      if (xem) return null; const r = cv.getBoundingClientRect(); let x = ev.clientX - r.left, w = r.width, m = mode; if (two) { w = r.width / 2; m = x < w ? "tt" : "kh"; if (x >= w) x -= w; }
      cam.aspect = w / r.height; cam.updateProjectionMatrix(); rc.setFromCamera(new T.Vector2(x / w * 2 - 1, 1 - (ev.clientY - r.top) / r.height * 2), cam);
      if (m === "tt" && ghim) { putPins(m); const s = rc.intersectObjects(pinG.children.filter(q => q.visible), false)[0]; if (s) return { pin: s.object.userData.id, e: s.object.userData.x.e, m }; }
      if (CD.k()) return CD.ban(rc);
      const hit = rc.intersectObjects(els.filter(q => shown(q, sty[m].get(q.e.id) || { p: 0 })).flatMap(q => q.nh ? [q.nh[m] && q.nh[m].m, q.nh[m] && q.nh[m].mo, ghost && q.m].filter(Boolean) : [q.m]), false).filter(q => { const x = els.find(o => o.e === q.object.userData.e), s = sty[m].get(x.e.id) || { p: 0 }; if (ghost || x.nh || sel === x.e.id) return true; if (coBuoc(x)) return true; const v = q.point[x.cut.a] - (x.cut.a === "y" ? x.G.position.y : 0); return (x.cut.a === "z" ? -v : v) <= x.cut.at(s.p); }); if (!hit.length) return null;
      const solid = hit.find(q => { const s = sty[m].get(q.object.userData.e.id); return s && s.k !== "todo"; }), g = solid || hit[0], X = els.find(o => o.e === g.object.userData.e); return { X, g, m };
    }
    function pick(ev) {
      const b = bat(ev, true); if (!b || b.pin) return b; const { X, g, m } = b, mh = b.manh !== undefined ? b.manh : manhO(X, g), nb = g.object.userData.B, r2 = v => Math.round(v * 100) / 100, k = g.face ? g.face.normal.clone().transformDirection(g.object.matrixWorld) : null; return { tren: !!k && Math.abs(k.y) > .8, e: X.e, m, nhip: nb ? X.e.nhip[nb[g.faceIndex]].id : null, manh: mh, pt: [r2(g.point.x), r2(-g.point.z), r2(g.point.y - X.G.position.y)] };
    }
    // mảnh hình dưới con trỏ của một khối
    const manhO = (X, g) => { if (g.object !== X.m) return null; if (X.hoa) return X.dem.findIndex(n => g.instanceId < n); const v = g.faceIndex * 3, i = X.dem.findIndex(n => v < n); return i < 0 ? null : i; };
    // ---------- chỉnh sửa: thay khối đã đổi, viền phần đang chọn, khung xem trước vị trí mới ----------
    const suaG = new T.Group(); scene.add(suaG); let suaT = null, suaK = null;
    const boSua = () => { suaG.traverse(o => { if (o.geometry && o.geometry !== boxG) o.geometry.dispose(); if (o.material) o.material.dispose(); }); suaG.clear(); suaT = suaK = null; };
    function capNhat(doi, xoa) {
      if (xem) xemBuoc(null); boSua(); const D = new Set([...doi.map(e => e.id), ...xoa]); for (let i = els.length - 1; i >= 0; i--) { const x = els[i]; if (!D.has(x.e.id)) continue; CD.bo(x); x.G.traverse(o => { if (o.geometry && o.geometry !== boxG && o.geometry !== rodG) o.geometry.dispose(); if (o.material) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); }); root.remove(x.G); els.splice(i, 1); for (const m of ["tt", "kh"]) { sty[m].delete(x.e.id); nhD[m].delete(x.e.id); } lopMem.delete(x.e.id); }
      for (const e of doi) nap(e); nang = null; draw();
    }
    // I: các mảnh được chọn (null là cả khối); hop: hộp mới [x0, y0, z0, x1, y1, z1] đang nhập, vẽ khung xanh
    function phan(id, I, hop) {
      const x = id && els.find(q => q.e.id === id), K = x ? id + "|" + (I ? I.join() : "") : null, giu = K && K === suaK ? suaG.children[0] : null; if (giu) { for (const o of suaG.children.slice(1)) { o.geometry.dispose(); o.material.dispose(); suaG.remove(o); } } else boSua(); if (!x && !hop) return draw(); const L = x && !giu ? (I || x.e.geo.map((g, i) => i)).slice(0, 1500) : [], P = []; for (const i of L) { const g = strip(mk[x.e.geo[i].k](x.e.geo[i])), E = new T.EdgesGeometry(g, 28); P.push(...E.attributes.position.array); g.dispose(); E.dispose(); }
      const net = (A, c, o) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(A, 3)); const l = new T.LineSegments(g, new T.LineBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: o })); l.renderOrder = 8; suaG.add(l); }; if (x && !giu) net(P, 0xff7a00, .95); suaK = K;
      if (hop) { const a = W(hop[0], hop[1], hop[2]), b = W(hop[3], hop[4], hop[5]), g = new T.BoxGeometry(Math.max(.004, Math.abs(b.x - a.x)), Math.max(.004, Math.abs(b.y - a.y)), Math.max(.004, Math.abs(b.z - a.z))); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); const E = new T.EdgesGeometry(g); net(E.attributes.position.array, 0x0a7bff, 1); E.dispose(); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x0a7bff, transparent: true, opacity: .22, depthWrite: false, depthTest: false })); m.renderOrder = 7; suaG.add(m); }
      suaT = x ? x.e.level : null; draw();
    }
    // ---------- chữ nổi, cỡ không đổi trên màn hình ----------
    const pxS = new Set(), pxTo = (p, h) => 2 * cam.position.distanceTo(p) * Math.tan(cam.fov * Math.PI / 360) / Math.max(1, h);
    function chu(t, p, o) {
      o = o || {}; if (o.tron) return chuTran(t, p, o); const c = document.createElement("canvas"), x = c.getContext("2d"), F = `${o.dam === false ? 500 : 700} 30px 'Segoe UI',sans-serif`; x.font = F; const w = Math.ceil(x.measureText(t).width) + 26; c.width = w; c.height = 46; x.font = F; x.fillStyle = o.nen || "#fffffff0"; x.beginPath(); x.roundRect(1, 1, w - 2, 44, 9); x.fill(); x.strokeStyle = o.vien || "#1d4971"; x.lineWidth = 2; x.stroke(); x.fillStyle = o.mau || "#0f2f57"; x.textBaseline = "middle"; x.fillText(t, 13, 25);
      const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: !!o.khuat, transparent: true, sizeAttenuation: false })); s.position.copy(p); s.center.set(o.x == null ? .5 : o.x, o.y == null ? .5 : o.y); s.renderOrder = 12; s.userData.px = [w / 46 * (o.cao || 22), o.cao || 22]; pxS.add(s); return s;
    }
    // chữ trần viền trắng, dùng ghi tên trục ở các chế độ xem
    function chuTran(t, p, o) { const c = document.createElement("canvas"), x = c.getContext("2d"), F = "700 38px 'Segoe UI',sans-serif"; x.font = F; const w = Math.ceil(x.measureText(t).width) + 16; c.width = w; c.height = 50; x.font = F; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 7; x.strokeStyle = "#ffffffd0"; x.strokeText(t, 8, 26); x.fillStyle = "#14181d"; x.fillText(t, 8, 26); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: false, transparent: true, sizeAttenuation: false })); s.position.copy(p); s.renderOrder = 12; s.userData.px = [w / 50 * o.cao, o.cao]; pxS.add(s); return s; }
    const boNhom = g => { g.traverse(o => { pxS.delete(o); if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); g.clear(); };
    const net2 = (A, c, op, sau) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(A, 3)); const l = new T.LineSegments(g, new T.LineBasicMaterial({ color: c, depthTest: !!sau, transparent: true, opacity: op || 1 })); l.renderOrder = 11; return l; };
    // ---------- mốc cao độ từng tầng ở góc nhà. L: [{ t: chữ, z, x, y, ten }] ----------
    const cdG = new T.Group(); scene.add(cdG); let cdL = [];
    function caoDo(L) { boNhom(cdG); cdL = L || []; cdL.forEach(q => { const g = new T.Group(), s = q.ben ? -1 : 1, a = W(q.x, q.y, q.z), b = W(q.x - 2.6 * s, q.y, q.z), k = .28; g.add(net2([a.x, a.y, a.z, b.x, b.y, b.z, b.x, b.y, b.z, b.x - k, b.y + k * 1.4, b.z, b.x - k, b.y + k * 1.4, b.z, b.x + k, b.y + k * 1.4, b.z, b.x + k, b.y + k * 1.4, b.z, b.x, b.y, b.z], 0x0f2f57, .9, 1)); g.add(chu(q.t, W(q.x - 3 * s, q.y, q.z), { x: q.ben ? 0 : 1, y: .1, khuat: 1 })); g.userData.ten = q.ten; cdG.add(g); }); draw(); }
    // ---------- đo: bắt dính góc, cạnh của khối dưới con trỏ, vẽ đường đo ----------
    function diem2(ev) {
      const b = bat(ev); if (!b) return null; const { X, g, m } = b, h = cv.clientHeight, dy = X.G.position.y, p = g.point.clone(), tol = pxTo(p, h) * 13, L = CD.k() ? X.cd.L.slice(0, 1) : X.nh ? ["l", "lm"].map(k => X.nh[m] && X.nh[m][k]).filter(o => o && o.visible) : X.l.visible ? [X.l] : [], q = new V3(p.x, p.y - dy, p.z), A = new V3(), B = new V3(), C = new V3(), D = new V3(); let goc = null, dg = tol * 1.25, canh = null, dc = tol;
      for (const l of L) { const P = l.geometry.attributes.position, n = Math.min(P.count, l.geometry.drawRange.start + l.geometry.drawRange.count), K = l.material.clippingPlanes || [], hien = v => K.every(k => k.normal.x * v.x + k.normal.y * (v.y + dy) + k.normal.z * v.z + k.constant > -.002); for (let i = l.geometry.drawRange.start; i + 1 < n; i += 2) { A.fromBufferAttribute(P, i); B.fromBufferAttribute(P, i + 1); if (Math.min(A.x, B.x) - q.x > dg || q.x - Math.max(A.x, B.x) > dg || Math.min(A.y, B.y) - q.y > dg || q.y - Math.max(A.y, B.y) > dg || Math.min(A.z, B.z) - q.z > dg || q.z - Math.max(A.z, B.z) > dg) continue; for (const v of [A, B]) { const d = v.distanceTo(q); if (d < dg && hien(v)) { dg = d; goc = v.clone(); } } C.subVectors(B, A); const t = Math.max(0, Math.min(1, D.subVectors(q, A).dot(C) / (C.lengthSq() || 1))); D.copy(A).addScaledVector(C, t); const d = D.distanceTo(q); if (d < dc && hien(D)) { dc = d; canh = D.clone(); } } }
      const v = goc || canh || q; return { p: [v.x, -v.z, v.y], dinh: goc ? "goc" : canh ? "canh" : "mat", el: X.e.id };
    }
    // o: { doan: [[a, b]], cham: [[p, kiểu]], nhan: [[p, chữ]], mat: [[p...]] }, điểm là [x, y, z]
    const doG = new T.Group(); scene.add(doG);
    function veDo(o) {
      boNhom(doG); if (o) { const A = []; for (const [a, b, k] of o.doan || []) { const u = W(...a), v = W(...b); if (k) { doG.add(net2([u.x, u.y, u.z, v.x, v.y, v.z], 0x1f78d1, .9)); continue; } A.push(u.x, u.y, u.z, v.x, v.y, v.z); } if (A.length) doG.add(net2(A, 0xd8262f)); for (const P of o.mat || []) { const v = [], Q = P.map(p => W(...p)); for (let i = 1; i + 1 < Q.length; i++) for (const q of [Q[0], Q[i], Q[i + 1]]) v.push(q.x, q.y, q.z); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); const n = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xd8262f, transparent: true, opacity: .2, side: T.DoubleSide, depthTest: false, depthWrite: false })); n.renderOrder = 10; doG.add(n); }
        for (const [p, k] of o.cham || []) { const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d"); x.lineWidth = 5; x.strokeStyle = "#fff"; x.fillStyle = k === "mat" ? "#6b7785" : k === "canh" ? "#e8a823" : "#d8262f"; x.beginPath(); k === "goc" ? x.rect(6, 6, 20, 20) : x.arc(16, 16, 10, 0, 7); x.stroke(); x.fill(); const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true, sizeAttenuation: false })); s.position.copy(W(...p)); s.renderOrder = 13; s.userData.px = [14, 14]; pxS.add(s); doG.add(s); } for (const [p, t] of o.nhan || []) doG.add(chu(t, W(...p), { y: -.35, vien: "#d8262f", mau: "#9c1219" })); } draw();
    }
    // ---------- tay kéo khi chỉnh sửa: ba mũi tên để dời, sáu ô vuông trên các mặt để đổi kích thước ----------
    const tayG = new T.Group(), MTR = [0xd8262f, 0x1f9d55, 0x1f6fd6], HU = [new V3(1, 0, 0), new V3(0, 0, -1), new V3(0, 1, 0)]; scene.add(tayG); let tayO = null;
    function tay(o) {
      if (!o) { if (tayO) { boNhom(tayG); tayO = null; draw(); } return; } if (!tayO || tayO.doi.join() !== o.doi.join()) { boNhom(tayG); for (let i = 0; i < 3; i++) { const mt = () => new T.MeshBasicMaterial({ color: MTR[i], depthTest: false, transparent: true }), g = T.mergeGeometries([new T.CylinderGeometry(.045, .045, .62, 10).translate(0, .31, 0), new T.CylinderGeometry(0, .15, .38, 14).translate(0, .81, 0)].map(strip), false), n = new T.Mesh(g, mt()); n.quaternion.setFromUnitVectors(new V3(0, 1, 0), HU[i]); n.userData = { k: "dich", i }; n.renderOrder = 15; tayG.add(n); if (o.doi[i]) for (const s of [-1, 1]) { const b = new T.Group(), v = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true })), t = new T.Mesh(new T.BoxGeometry(.72, .72, .72), mt()); v.renderOrder = 14; t.renderOrder = 15; b.add(v, t); b.userData = { k: "mat", i, s }; tayG.add(b); } } }
      tayO = o; draw();
    }
    function datTay(h) {
      if (!tayO) return; const b = tayO.hop, c = W((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2), px = pxTo(c.clone().setY(c.y + suaG.position.y), h); tayG.position.y = suaG.position.y; tayG.visible = !xem; for (const o of tayG.children) { const { k, i, s } = o.userData, n = Math.abs(b[i + 3] - b[i]) / 2; if (k === "dich") { o.position.copy(c).addScaledVector(HU[i], Math.max(n + 16 * px, 36 * px)); o.scale.setScalar(60 * px); } else { o.position.copy(c).addScaledVector(HU[i], s * Math.max(n, 15 * px)); o.scale.setScalar(12 * px); } }
    }
    const nham = ev => { const r = cv.getBoundingClientRect(); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); rc.setFromCamera(new T.Vector2((ev.clientX - r.left) / r.width * 2 - 1, 1 - (ev.clientY - r.top) / r.height * 2), cam); };
    function tayBat(ev) { if (!tayO || xem || two) return null; nham(ev); datTay(cv.clientHeight); tayG.updateMatrixWorld(true); const h = rc.intersectObjects(tayG.children, true)[0]; if (!h) return null; let o = h.object; while (!o.userData.k) o = o.parent; return { k: o.userData.k, i: o.userData.i, s: o.userData.s, c: tayG.position.clone().add(W(...[0, 1, 2].map(i => (tayO.hop[i] + tayO.hop[i + 3]) / 2))) }; }
    // chỗ con trỏ đang chỉ, tính theo mét dọc phương đang kéo
    function tayT(ev, h) { nham(ev); const d = rc.ray.direction, u = HU[h.i], w = rc.ray.origin.clone().sub(h.c), b = d.dot(u), m = 1 - b * b; if (m < .004) return null; return (u.dot(w) - b * d.dot(w)) / m; }
    const pxM = p => pxTo(W(...p), cv.clientHeight);
    // ---------- đi bộ: máy quay đặt ở tầm mắt, không xoay quanh nhà ----------
    let dib = null;
    function diBo(o) {   // o: { x, y, z: cao độ mắt, h: hướng nhìn (0 là theo X), n: ngẩng }
      if (!o) { if (dib) { cam.fov = dib.fov; cam.near = .5; cam.position.copy(dib.p); ctl.target.copy(dib.t); ctl.enabled = true; dib = null; cam.updateProjectionMatrix(); ctl.update(); cam.updateMatrixWorld(); draw(); } return; }
      if (!dib) { if (xem) xemBuoc(null); dib = { p: cam.position.clone(), t: ctl.target.clone(), fov: cam.fov }; ctl.enabled = false; cam.fov = 66; cam.near = .08; cam.up.set(0, 1, 0); }
      cam.position.copy(W(o.x, o.y, o.z)); const c = Math.cos(o.n); cam.lookAt(W(o.x + Math.cos(o.h) * c, o.y + Math.sin(o.h) * c, o.z + Math.sin(o.n))); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); draw({ type: "change" });
    }
    // các khối đang hiện, phần nào của khối đang có: để biết đứng được ở đâu, chỗ nào chặn
    function dangCo() {
      const R = []; if (CD.k()) { for (const x of els) if (CD.thay(x)) R.push({ e: x.e }); return R; } for (const x of els) { const e = x.e, s = sty[mode].get(e.id) || { p: 0 }; if (!shown(x, s)) continue; if (x.nh) { const D = nhD[mode].get(e.id); if (D) R.push({ e, Z: window.Nhip.cat(e, D.H) }); continue; } const q = coBuoc(x) ? bq[mode].state(e) : null, bt = q ? q[chinh(x)] : s.p;
        if (q && x.nhom) { let n = 0; for (const h of e.kc.nhom) { const c = Math.ceil(h.n.length * (q[h.k] || 0) - 1e-6); n += h.n.slice(0, c).reduce((a, b) => a + b, 0); if (c < h.n.length) break; } if (n) R.push({ e, n }); continue; } if (!(bt > 0)) continue; const a = x.cut.a, t = x.cut.at(bt); R.push({ e, cat: bt >= .9995 ? null : (u, v, z) => (a === "x" ? u : a === "y" ? z : v) <= t }); } return R;
    }
    const CD = window.CheDo3D.make({ T, els, scene, W, mk, strip, TX, vatOf, mid, size, gz, grid: G || {}, chu, levelOk: e => !levels || levels.has(e.level), doi: b => { nen(!b); if (!b) for (const x of els) for (const o of x.G.children) o.visible = true; }, draw, R, cam, khoet });
    // ngắm vào các mảnh I của khối
    function ganManh(id, I, kc) { const x = els.find(q => q.e.id === id); if (!x || dib) return; const b = new T.Box3(); for (const i of I && I.length ? I : x.e.geo.map((g, i) => i)) { const g = mk[x.e.geo[i].k](x.e.geo[i]); g.computeBoundingBox(); b.union(g.boundingBox); g.dispose(); } const c = b.getCenter(new V3()), s = b.getSize(new V3()), d = Math.max(3.2, s.length() * (kc || 1.7)), n = s.x < s.z ? new V3(c.x < mid.x ? -1 : 1, .35, .45) : new V3(-.45, .35, c.z < mid.z ? -1 : 1); ctl.minDistance = 1; cam.near = .1; ctl.target.copy(c); cam.position.copy(c).addScaledVector(n.normalize(), d); ctl.update(); draw(); }
    // nhìn từ trên xuống một tầng
    function nhinTang(z) { if (dib) return; const c = new V3(mid.x, z, mid.z); ctl.target.copy(c); cam.position.copy(c).add(new V3(-.25, 1, .55).normalize().multiplyScalar(size * .95)); ctl.update(); draw(); }
    function chup() { bong = true; render(); const c = document.createElement("canvas"); c.width = cv.width; c.height = cv.height; c.getContext("2d").drawImage(cv, 0, 0); return c; }
    const zoom = f => { if (dib) return; const d = cam.position.clone().sub(ctl.target), n = Math.max(ctl.minDistance, Math.min(ctl.maxDistance, d.length() * f)); cam.position.copy(ctl.target).add(d.setLength(n)); ctl.update(); draw(); };
    return { cheDo: CD, ganManh, nhinTang, hopNha: () => [box.min.x, -box.max.z, box.min.y, box.max.x, -box.min.z, box.max.y], caoDo, caoDoHien(b) { cdG.visible = b; draw(); }, diem: diem2, veDo, tay, tayBat, tayT, pxM, diBo, dangDi: () => !!dib, dangCo, chup, capNhat, phan, zoom, vatLieu(b) { vl = b; draw(); }, keo(b) { ctl.mouseButtons.LEFT = b ? 2 : 0; }, xemBuoc, dangXem: () => xem && { id: xem.id, i: xem.i }, chiTiet(b) { chiTiet = b; draw(); }, buoc(o) { bq = o; draw(); }, pins, draw, render, home, pick, set(m, id, s) { sty[m].set(id, s); }, nhip(m, id, D) { const o = nhD[m].get(id), eq = k => o[k].every((v, i) => v === D[k][i]); if (!o || !eq("H") || !eq("K") || !eq("M")) nhD[m].set(id, D); }, mode(m) { two = m === "ss"; if (!two) mode = m; draw(); }, levels(s) { levels = s; draw(); }, ghost(b) { ghost = b; draw(); }, shownCount: () => els.filter(x => shown(x, sty[mode].get(x.e.id) || { p: 0 })).length, boom(b) { boom = b ? 1 : 0; draw(); }, select(id) { sel = id; draw(); }, hot(id) { if (hot !== id) { hot = id; draw(); } },
      focus(id) { const x = els.find(q => q.e.id === id); if (!x || dib) return; const d = cam.position.clone().sub(ctl.target), c = x.c.clone(); c.y += x.G.position.y; ctl.target.copy(c); cam.position.copy(c.add(d)); ctl.update(); draw(); }, PAL };
  }
  window.View3D = View;
})();
