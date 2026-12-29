// Đo, định danh, đi bộ. Số liệu trong bài thử là giả.
const test = require("node:test"), A = require("node:assert"), Do = require("../app/do.js"), DD = require("../app/dinh-danh.js"), DB = require("../app/di-bo.js");
const h = (x0, y0, x1, y1, z0, z1, L) => ({ k: "ex", o: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], h: L || [], z0, z1 }), gan = (a, b, e) => A.ok(Math.abs(a - b) < (e || 1e-6), a + " khác " + b);
test("đo: khoảng cách, nhiều đoạn, diện tích", () => {
  const r = Do.hai([0, 0, 0], [3, 4, 12]); A.deepEqual([r.thang, r.ngang, r.dung, r.x, r.y], [13, 5, 12, 3, 4]); A.equal(Do.dai([[0, 0, 0], [3, 0, 0], [3, 4, 0]]), 7); A.equal(Do.so(-2.21), "−2,210"); A.equal(Do.so(-.0001), "0,000");
  let d = Do.dienTich([[0, 0, 1], [4, 0, 1], [4, 3, 1], [0, 3, 1]]); gan(d.dt, 12); gan(d.cv, 14); gan(d.lech, 0); d = Do.dienTich([[0, 0, 0], [0, 4, 0], [0, 4, 3], [0, 0, 3]]); gan(d.dt, 12); A.ok(Do.dienTich([[0, 0, 0], [4, 0, 0], [4, 3, .4], [0, 3, 0]]).lech > .05); A.equal(Do.dienTich([[0, 0, 0], [1, 0, 0], [2, 0, 0]]).dt, 0);
});
test("định danh: đúng cột vừa bấm, cao độ, mốc tầng", () => {
  const G = { x: [["1", 0], ["2", 6]], y: [["A", 0], ["B", 5]] }, d = DD.make({ nguon: "Thử", caoDo: [{ viTri: "Tầng 1", tang: "Tầng 1", hoanThien: 0, ketCau: -.1 }, { viTri: "Đỉnh tường", hoanThien: 3, ketCau: "" }], cauKien: [{ ma: "C-1", ten: "C1", loai: "Cột", tx: "1", ty: "A", kt: "300x300", el: "cot" }, { ma: "C-2", ten: "C2", loai: "Cột", tx: "2", ty: "A", kt: "300x300", el: "cot" }, { ma: "K-1", loai: "Bệ", el: "be" }] }, G), e = { id: "cot", kc: { t: "cot", c: [{ n: "C1", x: 0, y: 0, hx: .15, hy: .15 }, { n: "C2", x: 6, y: 0, hx: .15, hy: .15 }] } };
  A.equal(d.tim(e, [6.1, .15, 1]).c.ma, "C-2"); A.ok(d.tim(e, [0, .15, 1]).chac); A.equal(d.tim(e, null), null); A.equal(d.tim({ id: "be" }, null).c.ma, "K-1"); A.equal(d.tim({ id: "khac" }, [0, 0, 0]), null); A.deepEqual([DD.cao(3.6), DD.cao(0), DD.cao(-.1), DD.cao("")], ["+3,600", "±0,000", "−0,100", ""]);
  A.deepEqual(DD.moc(d, [["Tầng 1", -.1], ["Mái", 3.6]]), [{ ten: "Tầng 1", ht: 0, kc: -.1 }, { ten: "Mái", ht: null, kc: 3.6 }]); A.equal(DD.make(null, G).co, false);
});
test("đi bộ: tường, cột chặn, cửa đi qua, leo bậc, không bước xuống lỗ", () => {
  const e = (id, type, geo) => ({ id, name: id, type, geo }), S = [e("nen", "nen", [h(0, 0, 10, 6, -.2, 0)]), e("tuong", "tuong", [h(5, 0, 5.2, 2, 0, 3), h(5, 3, 5.2, 6, 0, 3), h(5, 2, 5.2, 3, 2.2, 3)]), e("bac", "san", [h(8, 0, 8.3, 2, 0, .17), h(8.3, 0, 8.6, 2, 0, .34), h(8.6, 0, 10, 2, 0, .51)])], B = DB.make(S.map(e => ({ e })), -5);
  gan(B.san(1, 1, 0), 0); let r = B.di([4, 1, 0], 3, 0, true); A.equal(r.vi, "tuong"); A.ok(r.p[0] < 5); r = B.di([4, 1, 0], 3, 0, false); gan(r.p[0], 7); r = B.di([4, 2.5, 0], 3, 0, true); gan(r.p[0], 7); r = B.di([7.5, 1, 0], 1.7, 0, true); gan(r.p[2], .51); A.equal(B.di([9.5, 1, .51], 2, 0, true).vi, "hut"); const c = B.choDung(0, 2, 3); A.ok(c && B.dungDuoc(...c) != null); A.equal(DB.tang(3.7, [{ ten: "a", kc: 0 }, { ten: "b", kc: 3.6 }]).ten, "b");
});
