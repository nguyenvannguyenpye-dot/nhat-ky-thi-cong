// Duyệt phần trăm từ ảnh hiện trường và xác nhận tháo giáo.
const test = require("node:test"), A = require("node:assert"), N = require("../app/anh.js"), B = require("../app/buoc.js");
const T = (p = .3) => [{ code: "a", p }, { code: "b", p: .5 }], H = () => [{ d: 10, pct: { a: .1, b: .5 } }, { d: 20, pct: { a: .3, b: .5 } }];
const F = (ngay, x) => Object.assign({ loai: "anh-tien-do", hm: "HM99", ngay, muc: [{ ma: "a", deNghi: .4 }], anh: [] }, x);
test("số đã duyệt thay số trong file khi ô % của file chưa đổi", () => {
  const t = T(), h = H(), r = N.ap(t, h, { duyet: [{ ma: "a", d: 21, p: .4, file: .3 }] }); A.equal(t[0].p, .4); A.equal(t[0].pf, .3); A.equal(t[1].p, .5); A.deepEqual(r.map(x => [x.d, x.pct.a]), [[10, .1], [20, .3], [21, .4]]); A.equal(h.length, 2);
  N.ap(t, h, { duyet: [] }); A.equal(t[0].p, .3); A.equal(t[0].anh, undefined);
});
test("file lưu lại mà chưa đổi số thì vẫn theo số đã duyệt, file ghi số mới thì theo file", () => {
  const h = [...H(), { d: 22, pct: { a: .3 } }], db = { duyet: [{ ma: "a", d: 21, p: .4, file: .3 }, { ma: "a", d: 23, p: .5, file: .3 }] }; let t = T(); A.deepEqual(N.ap(t, h, db).map(x => x.pct.a), [.1, .3, .4, .4, .5]); A.equal(t[0].p, .5);
  t = T(.6); A.deepEqual(N.ap(t, [...h, { d: 24, pct: { a: .6 } }], db).map(x => x.pct.a), [.1, .3, .4, .4, .5, .6]); A.equal(t[0].p, .6); A.equal(t[0].anh, undefined);
  t = T(.2); N.ap(t, H(), db); A.equal(t[0].p, .2);
});
test("mục chờ duyệt: lấy đề nghị mới nhất, bỏ mục đã xử lý hoặc file đã ghi đủ", () => {
  const f = [F("2026-12-01"), F("2026-12-02", { muc: [{ ma: "a", deNghi: .45 }, { ma: "khac", deNghi: .5 }], xn: [{ el: "s", k: "thao" }] })], d = N.day("2026-12-02"), c = db => N.cho(f, T(), db, N.xacNhan([], db));
  A.equal(c({}).muc.length, 1); A.equal(c({}).muc[0].m.deNghi, .45); A.equal(c({}).thao.length, 1); A.equal(c({ duyet: [{ ma: "a", d, bo: 1 }] }).muc.length, 0); A.equal(c({ duyet: [{ ma: "a", d: d - 1, bo: 1 }] }).muc.length, 1); A.equal(N.cho(f, T(.45), {}).muc.length, 0);
  A.equal(c({ xn: [{ el: "s", k: "thao", d }] }).thao.length, 0); A.equal(c({ duyet: [{ xn: "s|thao", d, bo: 1 }] }).thao.length, 0);
});
test("file ảnh sai cấu trúc thì không nhận", () => { A.ok(N.ok(F("2026-12-01"))); for (const x of [null, {}, F("1/12"), F("2026-12-01", { hm: "../x" }), F("2026-12-01", { muc: [{ ma: "a", deNghi: 40 }] }), F("2026-12-01", { anh: [{ data: "javascript:1" }] })]) A.ok(!N.ok(x)); });
const e = { id: "s", buoc: [{ k: "bt", c: "do", a: 0, b: 1 }, { k: "thao", sau: "do", ngay: 10, dai: 2 }, { k: "thaoch", sau: "do", ngay: 28, dai: 1 }] }, f = (c, d) => d >= 10 ? 1 : 0, mk = L => B.make(f, 0, 100, { xn: N.xacNhan([], { xn: L }), now: 50 });
test("ván khuôn, giáo dầm sàn chỉ tháo khi có xác nhận; kế hoạch vẫn tính theo số ngày", () => {
  A.equal(B.make(f, 0, 100).state(e, 25).thao, 1); const b = mk([]); A.equal(b.state(e, 50).thao, 0); A.ok(b.chuaXn(e, e.buoc[1])); A.ok(b.state(e, 60).thao === 1);
  const c = mk([{ el: "s", k: "thao", d: 40 }]); A.equal(c.state(e, 37).thao, 0); A.equal(c.state(e, 40).thao, 1); A.equal(c.state(e, 50).thaoch, 0); A.equal(mk([{ el: "s", k: "thao", d: 45, uoc: 1 }]).state(e, 22).thao, 1); A.equal(mk([{ el: "s", k: "thaoch", d: 45, uoc: 1 }]).state(e, 45).thao, 1);
  A.equal(mk([{ el: "s", k: "thao", d: 40 }, { el: "s", k: "thao", huy: 1 }]).state(e, 50).thao, 0);
});
test("sàn trên đã đổ thì cột đỡ sàn coi như đã đổ, đã tháo; bước tháo có ngưỡng riêng", () => {
  const g = (c, d) => c === "cot" ? (d >= 10 ? .9 : 0) : d >= 20 ? 1 : 0, bc = den => ({ id: "c", buoc: [{ k: "bt", c: "cot", a: 0, b: 1 }, { k: "thao", sau: "cot", ngay: 0, dai: 1, ...(den ? { den } : {}) }] }), b = B.make(g, 0, 30, { xn: () => null, now: 30 });
  A.equal(b.state(bc(), 30).thao, 0); A.equal(b.state({ ...bc(), xk: "san" }, 19).thao, 0); A.deepEqual(b.state({ ...bc(), xk: "san" }, 20), { bt: 1, thao: 1 }); A.equal(b.state(bc(.9), 11).thao, 1); A.equal(b.state(bc(.9), 10).thao, 0);
});
