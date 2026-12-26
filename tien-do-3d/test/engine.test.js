// Thử lõi tính toán bằng số liệu giả (không dùng số liệu dự án).
const test = require("node:test"), A = require("node:assert"), E = require("../app/engine.js");
const D = E.toDay("2026-01-01"), T = (code, s, dur, p, pre) => ({ id: code, code, name: code, label: code, hm: "HM08", group: "G", start: D + s, end: D + s + dur - 1, dur, w: dur, p, pre: (pre || []).map(([c, type, lag]) => ({ code: c, type: type || "FS", lag: lag || 0, src: "file" })) });
const chain = (pa, pb) => [T("HM08-001", 0, 10, pa), T("HM08-002", 10, 5, pb, [["HM08-001"]]), T("HM08-003", 15, 5, 0, [["HM08-002"]]), T("HM08-004", 10, 2, 0, [["HM08-001"]])];

test("ngày: đổi qua lại", () => { A.equal(E.iso(E.toDay("2026-12-26")), "2026-12-26"); A.equal(E.vn(E.toDay("2026-12-26")), "26/12/2026"); });
test("% kế hoạch chia đều theo ngày", () => { const t = T("a", 0, 10, 0); A.equal(E.planAt(t, D - 1), 0); A.ok(Math.abs(E.planAt(t, D + 4) - .5) < 1e-9); A.equal(E.planAt(t, D + 30), 1); });
test("quy tắc hạn xử lý", () => {
  const t = T("a", 0, 10, 0); A.match(E.status(t, 0, D + 3).text, /Trễ hạn 3 ngày/); A.match(E.status(t, .5, D + 12).text, /Quá hạn 3 ngày/); A.equal(E.status(t, 1, D + 12).k, "done"); A.equal(E.status(t, 0, D - 2).k, "todo");
});
test("trễ thêm N ngày trên đường găng thì ngày xong lùi N ngày", () => { const ts = chain(0, 0), r = E.impact(ts, D, "HM08-001", 6); A.equal(r.after - r.before, 6); A.ok(r.list.some(x => x.t.code === "HM08-003" && x.shift === 6)); });
test("công tác có dự trữ không làm lùi ngày xong", () => { const ts = chain(0, 0), fl = E.floats(ts, D); A.equal(fl.get("HM08-001"), 0); A.equal(fl.get("HM08-004"), 8); const r = E.impact(ts, D, "HM08-004", 5); A.equal(r.after, r.before); });
test("làm sau khi việc trước chưa xong thì báo sai trình tự", () => {
  const ts = chain(.2, .5), now = D + 11, F = E.forecast(ts, now), r = E.detect({ tasks: ts, now, F, fl: E.floats(ts, now), diaries: [], space: [], holidays: [] }); A.ok(r.alerts.some(a => a.kind === "trinhtu" && a.code === "HM08-002"));
});
test("đủ 100% đúng hạn thì không có cảnh báo chậm", () => { const ts = [T("HM08-001", 0, 5, 1)], now = D + 9, r = E.detect({ tasks: ts, now, F: E.forecast(ts, now), fl: E.floats(ts, now), diaries: [], space: [], holidays: [] }); A.equal(r.alerts.filter(a => a.kind === "tre").length, 0); });
test("bảng giám sát chung: bỏ dòng nhóm, % trống theo trạng thái", () => {
  const H = ["Mã WBS", "Hạng mục", "Bắt đầu KH", "Kết thúc KH", "%Thực tế", "Trạng thái"], ts = E.parseOS([H, ["BX-HM10", "Nhà A"], ["HM10-01", "Bàn giao", "2026-01-01", "2026-01-02", null, "ĐÃ HOÀN THÀNH"], ["HM10-02", "KẾT CẤU"], ["HM10-03", "Đào móng", "2026-01-03", "2026-01-12", 0.4, "ĐANG THỰC HIỆN"], ["HM11-01", "Sàn (dòng tổng)", "2026-01-03", "2026-01-20"], ["HM11-02", "Đào móng", "2026-01-03", "2026-01-12", "", "CHƯA BẮT ĐẦU"], ["HM11-03", "Lót", "2026-01-13", "2026-01-20", 0]]);
  A.deepEqual(ts.map(t => [t.code, t.p, t.group]), [["HM10-01", 1, ""], ["HM10-03", .4, "KẾT CẤU"], ["HM11-02", 0, "Sàn (dòng tổng)"], ["HM11-03", 0, "Sàn (dòng tổng)"]]); A.equal(ts[1].dur, 10);
});
test("xếp loại hạng mục theo mức kém kế hoạch", () => { A.deepEqual([[1, 1], [.5, .52], [.5, .6], [.5, .7], [0, 0]].map(x => E.rate(...x)), ["done", "doing", "risk", "late", "todo"]); });
test("dòng nhật ký gắn tay được ưu tiên hơn tự đối chiếu", () => { const ts = [T("HM08-001", 0, 5, 0)]; A.deepEqual(E.codesOf({ text: "Vệ sinh bể", codes: ["HM08-001"] }, ts), ["HM08-001"]); A.deepEqual(E.codesOf({ text: "Vệ sinh bể" }, ts), []); });
