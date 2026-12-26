// Thử phần hồ sơ bằng số liệu giả (không dùng số liệu dự án).
const test = require("node:test"), A = require("node:assert"), E = require("../app/engine.js"), H = require("../app/hoso.js"), { unzipSync } = require("fflate");
const D = E.toDay("2026-01-01"), T = (code, name, s, p, pre) => ({ code, name, label: name, hm: "HM99", start: D + s, end: D + s + 4, dur: 5, w: 5, p, pre: (pre || []).map(c => ({ code: c, type: "FS", lag: 0, src: "file" })) });
const model = { elements: [{ id: "a", stages: ["HM99-001", "HM99-002"] }, { id: "b", stages: ["HM99-002"] }] }, ts = [T("HM99-001", "Lắp đặt cốt thép cột", 0, 1), T("HM99-002", "Đổ bê tông cột", 5, 1, ["HM99-001"]), T("HM99-003", "Xây tường", 10, 0, ["HM99-002"])];
let n = 0; const R = (type, codes, o) => Object.assign({ id: "r" + n++, type, no: "", title: "", date: "2026-01-12", st: "dat", codes, els: [], files: [], who: "", note: "", log: [] }, o), db = (...recs) => ({ recs, skip: {} }), run = (d, now) => H.check(d, model, ts, t => t.p, D + (now || 12));

test("việc sau đã làm mà việc trước chưa nghiệm thu là mức nặng nhất", () => { const a = run(db()).filter(x => x.kind === "nt"); A.equal(a.length, 2); A.equal(a[0].code, "HM99-001"); A.equal(a[0].lv, 3); A.match(a[0].text, /che khuất/); });
test("biên bản đang chờ ký chưa tính là đã nghiệm thu", () => { A.equal(H.accepted(db(R("NT-CV", ["HM99-001"], { st: "cho" })), model, ts[0]), false); A.equal(H.accepted(db(R("NT-CV", ["HM99-001"])), model, ts[0]), true); });
test("nghiệm thu từng cấu kiện: đủ mọi cấu kiện thì công tác mới xong", () => {
  const one = db(R("NT-CV", ["HM99-002"], { els: ["a"] })); A.equal(H.accepted(one, model, ts[1]), false); A.equal(H.accepted(one, model, ts[1], "a"), true); A.equal(H.accepted(one, model, ts[1], "b"), false);
  one.recs.push(R("NT-CV", ["HM99-002"], { els: ["b"] })); A.equal(H.accepted(one, model, ts[1]), true); A.equal(H.inScope(one.recs, ["HM99-002"], "b").length, 1);
});
test("thiếu kết quả nén chỉ báo sau 28 ngày, đánh dấu không cần thì thôi", () => { A.equal(run(db(), 20).filter(x => x.kind === "tn").length, 0); A.equal(run(db(), 40).filter(x => x.kind === "tn").length, 1); const d = db(); d.skip["HM99-002"] = ["HT-TN"]; A.equal(run(d, 40).filter(x => x.kind === "tn").length, 0); });
test("thanh toán: báo khi chưa nghiệm thu hoặc phát sinh chưa duyệt", () => { const a = run(db(R("TC-TT", ["HM99-001"], { val: 100 }), R("HT-PS", ["HM99-001"], { st: "cho", val: 30 }))); A.equal(a.filter(x => x.kind === "tt").length, 2); A.ok(a.some(x => x.kind === "xl")); });
test("giá trị: chỉ cộng phát sinh đã duyệt", () => { const m = H.money([R("PL-HD", [], { val: 1000 }), R("HT-PS", [], { val: 200 }), R("HT-PS", [], { val: 50, st: "cho" }), R("TC-TT", [], { val: 300 })]); A.equal(m.con, 900); A.equal(m.psCho, 50); A.equal(H.num("1.234.567 đ"), 1234567); A.equal(H.vnd(1234567), "1.234.567 đ"); });
test("thay đổi thiết kế đã thi công thì đòi bản vẽ hoàn công", () => { const c = R("HT-TK", ["HM99-001"], { cu: "D16", moi: "D18" }); A.equal(run(db(c)).filter(x => x.kind === "hc").length, 1); A.equal(run(db(c, R("NT-HC", ["HM99-001"]))).filter(x => x.kind === "hc").length, 0); });
test("màu cấu kiện theo hồ sơ có đến ngày đang xem", () => { const d = db(R("NT-CV", ["HM99-001"]), R("NT-CV", ["HM99-002"])), L = [{ t: ts[0], p: 1 }, { t: ts[1], p: 1 }]; A.equal(H.color(d, model, "a", L, D + 5), "late"); A.equal(H.color(d, model, "a", L, D + 12), "done"); d.recs.push(R("HT-VM", ["HM99-001"], { st: "cho" })); A.equal(H.color(d, model, "a", L, D + 12), "risk"); });
test("lịch sử gồm tiến độ, nhật ký, hồ sơ; lý lịch thoát ký tự lạ", () => {
  const d = db(R("HT-TK", ["HM99-001"], { cu: "D16", moi: "<b>D18" })), X = H.timeline(d, [ts[0]], d.recs, [{ d: D + 1, pct: { "HM99-001": .4 } }, { d: D + 3, pct: { "HM99-001": 1 } }], []); A.deepEqual(X.map(x => x.k).sort(), ["hs", "kh", "kh", "tt", "tt"]);
  const s = H.report({ project: "P", title: "T", sub: "", info: [], rows: [], recs: d.recs, lines: X, missing: [], now: D }); A.ok(s.includes("&lt;b&gt;D18") && !s.includes("<b>D18"));
});
test("biên bản Word: đủ phần, điền sẵn công tác", () => { const z = unzipSync(H.draft(R("NT-CV", ["HM99-001"], { title: "A & B" }), { project: "Nhà thử", tasks: [ts[0]], places: "Cột" })), s = new TextDecoder().decode(z["word/document.xml"]); A.ok(s.includes("HM99-001") && s.includes("A &amp; B") && s.includes("NGHIỆM THU CÔNG VIỆC")); A.equal(H.draft(R("PL-HD", []), {}), null); });
test("mẫu Word của dự án: điền ô bị Word cắt nhiều đoạn, nối số biên bản liên quan, ô trống thành dòng chấm", () => {
  const { zipSync, strToU8, strFromU8 } = require("fflate"), xml = "<w:p><w:r><w:t>Số {</w:t></w:r><w:r><w:t>{SO}</w:t></w:r><w:r><w:t>}</w:t></w:r></w:p><w:t>{{BB_VAT_LIEU}}|{{HOP_DONG}}|{{NHA_THAU}}|{{LA}}</w:t>", vl = R("HT-VL", ["HM99-001"], { no: "VL-1" }), r = R("NT-CV", ["HM99-001"], { no: "A<1" }), d = db(vl, r);
  const F = H.fields(d, r, { hm: "HM99", project: "Nhà thử", tasks: [ts[0]], places: "", info: { nhaThau: "B & C" } }), s = strFromU8(unzipSync(H.fill(zipSync({ "word/document.xml": strToU8(xml) }), F))["word/document.xml"]);
  A.ok(s.includes("Số A&lt;1</w:t></w:r></w:p>"), s); A.ok(s.includes("VL-1 ngày 12/01/2026|Số ....") && s.includes("|B &amp; C|{{LA}}"), s); A.equal((s.match(/<w:r>/g) || []).length, (s.match(/<\/w:r>/g) || []).length);
});
test("bộ ví dụ gắn đúng công tác và có biên bản nghiệm thu", () => { const L = H.example(ts[0]); A.ok(L.some(r => r.type === "NT-CV") && L.filter(r => r.codes.length).every(r => r.codes[0] === "HM99-001")); });
