// Tường chia từng nhịp: chiều cao theo ảnh, phần chưa có ảnh, khóa đỉnh, đối chiếu với file.
const test = require("node:test"), A = require("node:assert"), N = require("../app/nhip.js");
const box = (x0, x1, z0, z1) => ({ k: "ex", o: [[x0, 0], [x1, 0], [x1, .2], [x0, .2]], z0, z1 }), nhip = (id, x0, x1, n = 1) => ({ id, ten: id, n, z0: 0, z1: 3, v: 0, b: [x0, 0, x1, .2], kh: [[x0, 0, x1, .2]] });
const mk = () => ({ id: "t", geo: [box(0, 5, 0, 3), box(5, 10, 0, 3), box(10, 13, 0, 3), box(13, 15, 2.4, 3)], nhip: [nhip("a", 0, 5), nhip("b", 5, 10), nhip("c", 10, 15, 2)] }), gan = (a, b) => A.ok(Math.abs(a - b) < .01, a + " ≠ " + b);
const o = L => ({ now: 100, do: N.gop([], { nhip: L.map(x => Object.assign({ el: "t" }, x)) }) });
test("kế hoạch xây lần lượt từng nhịp, không dâng đều; kín 3 ngày mới khóa đỉnh", () => {
  const e = mk(), T = N.so(e).T; gan(T, 3 + 3 + 1.8 + .24); const r = N.tinh(e, () => 4.5 / T, 50); gan(r.F[0], 3); gan(r.H[1], 1.5); A.equal(r.H[2], -1e3); A.equal(r.K[0], 1);
  const p = d => d >= 50 ? 1 : 0, x = N.tinh(e, p, 50); A.deepEqual([...x.K], [0, 0, 0]); gan(x.H[0], 3 - N.CHUA); A.deepEqual([...N.tinh(e, p, 53).K], [1, 1, 1]);
});
test("thực tế theo chiều cao trong ảnh, phần file ghi thêm đặt ở nhịp chưa có ảnh và đánh dấu", () => {
  const e = mk(), T = N.so(e).T, q = o([{ id: "a", d: 90, cao: 3, khoa: 1 }, { id: "b", d: 90, cao: 1 }]); let r = N.tinh(e, () => 5 / T, 100, q); gan(r.H[1], 1); gan(r.F[2], 1); A.deepEqual([...r.M], [0, 0, 1]); A.equal(r.K[0], 1); gan(r.v, 5);
  r = N.tinh(e, () => 1 / T, 100, q); gan(r.v, 4); A.equal(r.F[2], 0);                                        // file ghi thấp hơn ảnh: vẫn hiện theo ảnh
  gan(N.tinh(e, d => d < 90 ? 1 / T : 4 / T, 80, q).v, 1); gan(N.tinh(e, d => d > 100 ? 1 : 4 / T, 130, q).v, T); A.equal(N.tinh(e, () => 0, 100, o([{ id: "a", d: 90, cao: 0 }])).v, 0);
});
test("số nhập sau thay số trước, bỏ được", () => { const g = N.gop([{ el: "t", id: "a", d: "2026-12-28", cao: 1 }], { nhip: [{ el: "t", id: "a", d: 20815, cao: 2 }] }); A.deepEqual(g("t", "a").map(x => x.cao), [2]); A.deepEqual(N.gop([{ el: "t", id: "a", d: 5, cao: 1 }], { nhip: [{ el: "t", id: "a", d: 5, huy: 1 }] })("t", "a"), []); });
test("đối chiếu ảnh với file: cao hơn, thấp hơn, thiếu ảnh, khớp", () => { const e = mk(), g = o([{ id: "a", d: 90, cao: 3 }, { id: "b", d: 90, cao: 0 }]).do, k = p => N.lech([e], p, 100, g).k; A.equal(k(.38), "khop"); A.equal(k(.2), "thap"); A.equal(k(.5), "thieu"); A.equal(k(.9), "cao"); A.equal(N.lech([e], .5, 100, () => []), null); });
test("mảng trên cửa chỉ hiện khi nhịp gần kín", () => { const e = mk(); A.equal(N.cat(e, [0, 0, 2.5])[3], -1e3); A.equal(N.cat(e, [0, 0, 2.5])[2], 2.5); A.equal(N.cat(e, [0, 0, 3])[3], 3); });
test("tường chưa có mã tự gắn khi file có công tác cùng tên", () => {
  const m = { elements: [{ id: "x", maTim: "lan can", buoc: [{ k: "xay", c: "?" }, { k: "khoa", sau: "?" }] }] }, f = s => s.normalize("NFC"); N.gan(m, [{ code: "1", name: "Đổ bê tông cột tum" }], f); A.deepEqual(m.elements[0].stages, []);
  N.gan(m, [{ code: "HM99-009", name: "Xây lan can" }, { code: "HM99-010", name: "Trát lan can" }], f); A.deepEqual(m.elements[0].stages, ["HM99-009"]); A.equal(m.elements[0].buoc[1].sau, "HM99-009"); A.deepEqual(m.elements[0].finish, ["HM99-010"]);
});
test("gạch khóa nghiêng 45 độ, nằm trong bề rộng nhịp và dưới đáy dầm", () => { for (const r of [[0, 0, 5, .2], [0, 0, .2, 5]]) { const L = N.gachKhoa(r, 3); let n = 0; for (const [a, b] of L) { for (const p of [a, b]) A.ok(p.every(Number.isFinite) && p[2] <= 3 && p[0] >= -.01 && p[1] >= -.01 && p[0] <= r[2] + .01 && p[1] <= r[3] + .01, p.join()); const h = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Math.abs(Math.abs(b[2] - a[2]) - h) < 1e-9) n++; } A.ok(n > 60); } });
test("bước ghi tên cần tìm: gắn mã khi file có công tác cùng tên, bỏ mã khi file không còn, không gắn nhầm bê tông", () => {
  const nfc = s => s.normalize("NFC"), m = { elements: [{ id: "x", stages: [], finish: ["HM99-001"], buoc: [{ k: "xay", c: "", tim: "lan can" }, { k: "khoa", sau: "", tim: "lan can" }, { k: "trat", c: "HM99-001" }, { k: "son", c: "", tim: "sơn nước" }] }] }, e = m.elements[0];
  N.gan(m, [{ code: "HM99-008", name: "Đổ bê tông giằng lan can" }], nfc); A.deepEqual([e.stages, e.finish, e.buoc[0].c], [[], ["HM99-001"], ""]);
  N.gan(m, [{ code: "HM99-009", name: "Xây lan can" }, { code: "HM99-010", name: "Sơn nước mặt ngoài" }], nfc); A.deepEqual([e.stages, e.finish, e.buoc[1].sau], [["HM99-009"], ["HM99-001", "HM99-010"], "HM99-009"]);
  N.gan(m, [], nfc); A.deepEqual([e.stages, e.finish, e.buoc[3].c], [[], ["HM99-001"], ""]);
});
test("khối đứng (vòm): thể tích theo diện tích mặt nhân bề dày", () => { const e = { geo: [{ k: "dung", a: [0, 0], u: [1, 0], t: .2, z0: 0, z1: 3, o: [[0, 0], [5, 0], [5, 3], [0, 3]], h: [[[1, 0], [2, 0], [2, 2], [1, 2]]] }], nhip: [nhip("a", 0, 5)] }; gan(N.so(e).T, 13 * .2); });
