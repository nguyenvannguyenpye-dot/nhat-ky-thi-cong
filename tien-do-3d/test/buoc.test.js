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
