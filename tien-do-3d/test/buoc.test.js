// Các bước thi công và hình chi tiết, dùng mô hình giả.
const test = require("node:test"), A = require("node:assert"), B = require("../app/buoc.js"), K = require("../app/khoi.js"), m = require("./HM99.model.json"), san = m.elements[1], cot = m.elements[0];
const f = (c, d) => Math.max(0, Math.min(1, (d - (c === "HM99-001" ? 0 : 20)) / 10));
test("đổi % của mã sang % từng bước theo trình tự", () => { const b = B.make(f, -5, 100), q = b.state(cot, 5); A.equal(q.thep, 1); A.ok(Math.abs(q.vk - .25) < 1e-9); A.equal(q.bt, 0); A.equal(q.thao, 0); A.equal(B.dang(cot, q), 1); });
test("tháo cốp pha tính theo ngày sau khi đổ xong", () => { const b = B.make(f, -5, 100), t = cot.buoc[3]; A.equal(b.xong("HM99-001"), 10); A.deepEqual(b.ngay(t), [13, 13]); A.equal(b.state(cot, 12).thao, 0); A.equal(b.state(cot, 13).thao, 1); });
test("mã chưa xong thì chưa tháo, chưa có ngày", () => { const b = B.make(() => .5, 0, 50); A.equal(b.state(cot, 50).thao, 0); A.deepEqual(b.ngay(cot.buoc[3]), [null, null]); });
test("bước đang làm và bước chưa đến có ngày đúng", () => { const b = B.make(f, -5, 100); A.deepEqual(b.ngay(san.buoc[0]), [21, 23]); A.deepEqual(b.ngay(san.buoc[4]), [30, 30]); });
test("hình chi tiết: số đo hợp lệ, đủ lớp, thép nằm trong bê tông", () => {
  for (const e of m.elements) { const L = K.make(e); A.ok(L.length); for (const l of L) for (const i of l.I) { A.ok([...(i.p || i.a), ...(i.d || i.b), i.q].every(Number.isFinite)); A.ok(i.q >= 0 && i.q < 1); if (i.t === 0) A.ok(i.d.every(x => x > 0)); } }
  const L = K.make(san), g = k => L.find(l => l.k === k); A.deepEqual(L.map(l => l.k), ["giao", "da", "van", "thep", "thao"]); A.equal(g("van").to, "thao"); A.equal(g("thao").to, "thaoch");
  for (const i of g("thep").I) for (const p of [i.a, i.b]) A.ok(p[0] > 0 && p[0] < 6 && p[1] > 0 && p[1] < 5 && p[2] > 3.2 && p[2] < 3.6, p.join()); for (const i of g("giao").I) if (i.t === 2) A.ok(Math.max(i.a[2], i.b[2]) < 3.48);
});
test("mô hình không có thông số cấu kiện thì không vẽ chi tiết", () => A.deepEqual(K.make({ geo: [], buoc: [] }), []));
test("cạnh và đường quét của khối có lỗ", () => { const g = { o: [[0, 0], [4, 0], [4, 4], [0, 4]], h: [[[1, 1], [3, 1], [3, 3], [1, 3]]] }; for (const s of K.canh(g)) { const x = (s.a[0] + s.b[0]) / 2 + s.n[0] * .1, y = (s.a[1] + s.b[1]) / 2 + s.n[1] * .1; A.ok(!K.trong([x, y], g.o, g.h)); } A.deepEqual(K.quet(g, 0, 2), [[0, 1], [3, 4]]); });
test("sàn có thép riêng từng ô, thép gia cường, gờ biên, mái xiên, dầm hạ cao độ", () => {
  const box = (x0, y0, x1, y1, z0, z1, x) => ({ k: "ex", o: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, ...(x ? { x } : {}) }), e = { geo: [box(0, 0, 5, 4, 2.88, 3), box(0, 0, 5, .3, 2.5, 2.88), box(-.2, 0, 0, 4, 2.93, 3, 1)], buoc: ["giao", "da", "van", "thep", "bt", "thao", "thaoch"].map(k => ({ k })),
    kc: { t: "san", z: 3, s: .12, zd: 2.5, zf: 0, gx: [1, 2], gy: [1, 2], o: [[0, .3, 5, 4]], ot: [[8, .2, 12, .1, 0]], om: [[[12, .1, .8], null, null, null]], phu: [{ r: [-.2, 0, 0, 4], z0: 2.93, z1: 3 }], xien: [[[0, 6, 2.1], [5, 6, 2.1], [5, 5, 3], [0, 5, 3]]],
      dam: [{ a: 0, r: [0, 0, 5, .3], g: [], t: [2, 16, 2, 16], tc: [[1, 2, 1, 2, 20]] }, { a: 0, r: [0, 6, 5, 6.25], g: [], t: [2, 14, 2, 14], tc: [], z: 2.1, h: .5 }] } };
  const L = K.make(e), T = L.find(l => l.k === "thep").I, V = L.find(l => l.k === "van"); for (const l of L) for (const i of l.I) A.ok([...(i.p || i.a), ...(i.d || i.b)].every(Number.isFinite));
  const tc = T.filter(i => Math.abs(i.w - .02) < 1e-9); A.equal(tc.length, 2); A.ok(tc.every(i => i.a[0] === 1 && i.b[0] === 2 && i.a[2] > 2.8));            // 2Þ20 đúng đoạn 1 đến 2 m, lớp trên
  A.ok(T.some(i => i.w === .008 && i.a[1] === i.b[1] && i.b[0] - i.a[0] > 4)); A.ok(!T.some(i => i.w === .01 && i.a[0] !== i.b[0] && i.a[1] < 4 && i.a[2] > 2.95)); // Þ8 theo x, cạnh không có mũ thì không vẽ
  A.ok(T.some(i => i.a[1] > 6 && i.a[2] < 2.1 && i.a[2] > 1.6)); A.ok(V.F.length >= 4);                                                                               // dầm hạ theo cao độ riêng, ván mái xiên
  A.ok(V.I.some(i => i.t === 0 && Math.abs(i.p[0] + .1) < 1e-9 && Math.abs(i.p[2] - (2.93 - .009)) < 1e-9));                                                        // ván đáy gờ biên
});
test("cột có cao độ đỉnh riêng", () => { const e = { geo: [{ k: "ex", o: [[0, 0], [.3, 0], [.3, .3], [0, .3]], z0: 0, z1: 2 }], buoc: [{ k: "thep" }, { k: "vk" }, { k: "bt" }], kc: { t: "cot", z0: 0, z1: 3, zs: 3.5, cho: 1, c: [{ x: .15, y: .15, hx: .15, hy: .15, r: [2, 0, 16, 16], z1: 2, zs: 2.5 }] } }; for (const l of K.make(e)) for (const i of l.I) A.ok(Math.max(i.a ? Math.max(i.a[2], i.b[2]) : i.p[2]) <= 2.5); });
