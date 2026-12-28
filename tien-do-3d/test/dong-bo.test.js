const test = require("node:test"), A = require("node:assert"), D = require("../app/dong-bo.js");
const at = n => new Date(Date.UTC(2026, 11, 27, n)).toISOString(), base = () => ({ recs: [{ id: "cu0001", type: "HT-LOI", title: "Rỗ", date: "2026-12-20", st: "lap", codes: ["HM99-01"], els: [], files: [], val: 5, log: [{ at: at(1), st: "lap" }] }], skip: {}, vol: { "HM99-01": { u: "m³", tk: 10, th: [] } }, nk: {} });
const anh = (id, o) => ({ id, t: "add", at: at(3), rec: Object.assign({ id: id + "r", type: "HT-AN", title: "Nứt", date: "2026-12-27", st: "lap", codes: ["HM99-01"], els: ["san-2"], pt: [1, 2, 3], log: [{ at: at(3), st: "lap" }] }, o) });
const L = require("../app/loi.js"), model = { grid: {}, elements: [{ id: "san-2", name: "Sàn tầng 2", type: "san", level: "Tầng 2", stages: ["HM99-01"], geo: [{ k: "ex", o: [[0, 0]], z0: 3, z1: 4 }] }] }, task = c => ({ code: c, p: 1 });
const dl = (upd, o) => Object.assign({ src: "abc", upd, no: "KC-001", title: "Nứt sàn", vt: "Tầng 2 – Ô sàn", date: "2026-12-27", st: "lap", muc: "Nhẹ", dv: "A", han: "", note: "", files: [] }, o), loi = (id, upd, o) => ({ id, t: "loi", at: at(5), rec: D.loiRec(dl(upd, o), model, task, L.locate) });
test("nhận hai lần không nhân đôi", () => {
  const ops = [anh("aaaaaa1"), loi("bbbbbb1", 10), { id: "cccccc1", t: "vol", at: at(4), code: "HM99-01", d: 20814, q: 3.5 }], b = base(), x = D.apply(b, ops, o => o.t === "vol" ? [] : [{ name: "a.jpg", rel: o.id + ".jpg" }]);
  A.deepEqual([x.add, x.loi, x.vol, x.old, x.skip.length], [1, 1, 1, 0, 0]); A.equal(b.recs.length, 1); A.equal(x.db.recs[1].files.length, 1); A.deepEqual(x.db.recs[2].els, ["san-2"]); A.equal(x.db.vol["HM99-01"].th[0].q, 3.5);
  const y = D.apply(x.db, ops); A.equal(y.old, 3); A.deepEqual(y.db, x.db);
});
test("lỗi Defect list: bản sửa sau thay bản trước, giữ phần gắn tay, bản cũ bị bỏ qua", () => {
  const F = o => [{ name: "a", rel: o.id }], x = D.apply(base(), [loi("bbbbbb1", 10)], F), r = x.db.recs[1]; r.els = ["khac"]; r.files.push({ name: "tay", rel: "tay" }); const y = D.apply(x.db, [loi("bbbbbb2", 20, { st: "dat", title: "Nứt, đã sửa" })], F), q = y.db.recs[1];
  A.equal(y.db.recs.length, 2); A.equal(q.st, "dat"); A.equal(q.title, "Nứt, đã sửa"); A.deepEqual(q.els, ["khac"]); A.deepEqual(q.files.map(f => f.rel), ["bbbbbb2", "tay"]); A.deepEqual(y.drop, ["bbbbbb1"]); A.equal(q.log.length, 2);
  const z = D.apply(y.db, [loi("bbbbbb3", 15)], F); A.equal(z.old, 1); A.equal(z.db.recs[1].st, "dat");
});
test("lỗi không có mã nguồn bị loại", () => { const o = loi("bbbbbb1", 10); delete o.rec.src; A.equal(D.apply(base(), [o]).skip.length, 1); });
test("khác đơn vị thì không cộng", () => { const x = D.apply(base(), [{ id: "cccccc2", t: "vol", at: at(4), code: "HM99-01", d: 1, q: 2, u: "m²" }]); A.equal(x.db.vol["HM99-01"].th.length, 0); A.match(x.skip[0].why, /đơn vị/); });
test("dữ liệu lạ bị loại", () => { const x = D.apply(base(), [anh("aaaaaa4", { type: "PL-HD" }), anh("aaaaaa5", { id: '"><img' }), anh("aaaaaa6", { val: 9, x: 1 }), { id: "dddddd1", t: "xoa", at: at(1) }, null]); A.equal(x.add, 1); A.equal(x.skip.length, 4); A.equal(x.db.recs[1].x, undefined); A.equal(x.db.recs[1].val, undefined); });
test("gói không mang giá trị tiền và số liệu gốc, đọc lại được", () => { const p = D.pack({ model: { code: "HM99", name: "Thử", elements: [], seed: { a: 1 } }, tasks: [], hist: [], diaries: [], date: 1, db: base() }); A.equal(p.db.recs[0].val, undefined); A.equal(p.model.seed, undefined); const t = JSON.stringify(p); A.equal(D.read(t, "goi").hm, "HM99"); A.throws(() => D.read(t, "ve"), /máy tính/); A.throws(() => D.read(t.slice(0, 50), "goi"), /chưa đủ/); A.throws(() => D.read("{}", "goi"), /không phải/); });
test("điện thoại bỏ việc máy tính đã nhận", () => { A.equal(D.pending([anh("aaaaaa1"), loi("bbbbbb2", 1)], { db: { dt: ["aaaaaa1"] } }).length, 1); });
