// Hình cho mặt ngoài nhà: khối cắt đứng (vòm, phào, lan can, cửa) và viên gạch hoa gió.
//  dung:   { k: "dung", a: [x, y] gốc, u: [ux, uy] hướng dọc tường, o: [[dọc, cao độ]], h: [lỗ], t: bề dày }
//  hoagio: { k: "hoagio", a, u, z: cao độ chân, nx, nz: số viên 300 x 300, t }
(function () {
  window.Hinh = function (T, strip) {
    const V3 = T.Vector3, pt = L => L.map(p => new T.Vector2(p[0], p[1]));
    const khung = (o, t) => { const X = new V3(o.u[0], 0, -o.u[1]), Y = new V3(0, 1, 0), Z = X.clone().cross(Y); return new T.Matrix4().makeBasis(X, Y, Z).setPosition(o.a[0] - Z.x * t / 2, 0, -o.a[1] - Z.z * t / 2); };
    const hinh = (o, h) => { const s = new T.Shape(pt(o)); for (const q of h || []) s.holes.push(new T.Path(pt(q))); return s; }, dun = (s, t) => strip(new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }));
    const dung = o => dun(hinh(o.o, o.h), o.t).applyMatrix4(khung(o, o.t));
    // cả mảng gạch hoa gió như một tấm đặc: dùng để cắt theo tiến độ, vẽ nét bao và vẽ ở mặt bằng tổng thể
    const tam = o => dun(hinh([[0, o.z], [.3 * o.nx, o.z], [.3 * o.nx, o.z + .3 * o.nz], [0, o.z + .3 * o.nz]]), o.t).applyMatrix4(khung(o, o.t));
    // một viên: khung, vành hoa, bốn cánh chéo, bốn thanh thẳng, bốn góc, nhụy
    function vien(t) {
      const S = [], N = 24, tron = f => Array.from({ length: N }, (_, i) => { const a = i / N * 2 * Math.PI, r = f(a); return [.15 + r * Math.cos(a), .15 + r * Math.sin(a)]; }), R = a => .104 + .02 * Math.cos(4 * a) + .006 * Math.cos(8 * a), vuong = (a, b) => [[a, a], [b, a], [b, b], [a, b]];
      const xoay = (g, L) => { const c = Math.cos(g), s = Math.sin(g); return L.map(([x, y]) => [.15 + c * x - s * y, .15 + s * x + c * y]); };
      S.push(hinh(vuong(0, .3), [vuong(.013, .287)]), hinh(tron(R), [tron(a => R(a) - .016)]));
      for (let k = 0; k < 4; k++) S.push(hinh(xoay(Math.PI / 4 + k * Math.PI / 2, [[.018, 0], [.058, .017], [.098, 0], [.058, -.017]])), hinh(xoay(k * Math.PI / 2, [[.016, -.005], [.14, -.005], [.14, .005], [.016, .005]])), hinh(xoay(k * Math.PI / 2, [[.137, .137], [.092, .137], [.107, .107], [.137, .092]])));
      S.push(hinh(Array.from({ length: 8 }, (_, i) => [.15 + .02 * Math.cos(i * Math.PI / 4), .15 + .02 * Math.sin(i * Math.PI / 4)]))); return T.mergeGeometries(S.map(s => dun(s, t)), false);
    }
    // vị trí từng viên của một mảng
    const viTri = o => { const L = [], K = khung(o, o.t); for (let i = 0; i < o.nx; i++) for (let j = 0; j < o.nz; j++) L.push(K.clone().multiply(new T.Matrix4().makeTranslation(i * .3, o.z + j * .3, 0))); return L; };
    return { dung, hoagio: tam, vien, viTri };
  };
})();
