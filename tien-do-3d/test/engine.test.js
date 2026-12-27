// Thử lõi tính toán bằng số liệu giả (không dùng số liệu dự án).
const test = require("node:test"), A = require("node:assert"), E = require("../app/engine.js");
const D = E.toDay("2026-01-01"), T = (code, s, dur, p, pre) => ({ id: code, code, name: code, label: code, hm: "HM08", group: "G", start: D + s, end: D + s + dur - 1, dur, w: dur, p, pre: (pre || []).map(([c, type, lag]) => ({ code: c, type: type || "FS", lag: lag || 0, src: "file" })) });
const chain = (pa, pb) => [T("HM08-001", 0, 10, pa), T("HM08-002", 10, 5, pb, [["HM08-001"]]), T("HM08-003", 15, 5, 0, [["HM08-002"]]), T("HM08-004", 10, 2, 0, [["HM08-001"]])];

test("ngày: đổi qua lại", () => { A.equal(E.iso(E.toDay("2026-12-26")), "2026-12-26"); A.equal(E.vn(E.toDay("2026-12-26")), "26/12/2026"); });
test("% kế hoạch chia đều theo ngày làm việc, nghỉ Chủ nhật", () => { const t = T("a", 0, 10, 0); A.equal(E.planAt(t, D - 1), 0); A.equal(E.planAt(t, D + 30), 1); A.equal(E.planAt(t, t.end), 1); // 01/01/2026 là thứ Năm, 10 ngày có một Chủ nhật (04/01) nên còn 9 ngày làm
  A.ok(Math.abs(E.planAt(t, D + 2) - 3 / 9) < 1e-9); A.equal(E.planAt(t, D + 3), E.planAt(t, D + 2)); A.ok(Math.abs(E.planAt(t, D + 4) - 4 / 9) < 1e-9); A.equal(E.planAt(T("b", 3, 1, 0), D + 3), 1); });
test("số ngày làm việc", () => { for (let a = D; a < D + 9; a++) for (let b = a; b < a + 20; b++) { let n = 0; for (let d = a; d <= b; d++) n += new Date(d * 864e5).getUTCDay() !== 0; A.equal(E.wd(a, b), n); } A.equal(E.wd(D + 1, D), 0); });
test("tỷ trọng theo Tổng thời gian của bảng giám sát, thiếu một mã thì cả hạng mục theo ngày lịch", () => {
  const os = [{ code: "HM08-001", hm: "HM08", w: 3 }, { code: "HM08-002", hm: "HM08", w: 7 }], a = () => [T("HM08-001", 0, 10, 1), T("HM08-002", 10, 5, 0)]; A.deepEqual(E.setW(a(), os).map(t => t.w), [3, 7]); A.deepEqual(E.setW(a(), os.slice(1)).map(t => t.w), [10, 5]); A.deepEqual(E.setW(a(), null).map(t => t.w), [10, 5]);
  const H = ["Mã WBS", "Hạng mục", "Tổng thời gian", "Bắt đầu KH", "Kết thúc KH", "%Thực tế"], r = x => E.parseOS([H, ["HM10-01", "Đào", 4, "2026-01-01", "2026-01-10", 1], ["HM10-02", "Đổ", x, "2026-01-11", "2026-01-15", 0]]).map(t => t.w); A.deepEqual(r(2), [4, 2]); A.deepEqual(r(null), [10, 5]);
});
test("đọc đủ các mục của nhật ký", () => {
  const x = E.parseDiary([["BAN QLDA", null, null, null, null, "Ngày báo cáo:"], ["BÁO CÁO", null, null, null, null, 46381], ["1.  THỜI TIẾT"], ["Tình hình:", "Nắng, từ 23 - 28 °C"], ["2.  NHÂN LỰC, THIẾT BỊ"], ["•  BCH công trình:", 2, null, "•  Máy cắt thép:", null, 1], ["•  Tổng công nhân:", 9, null, "•  Xe cẩu:", null, 2], ["      ◦  HM08:", 6], ["3.  CÔNG VIỆC"], ["HM08", "•  Đổ cột"], ["4.  NGHIỆM THU"], ["Kế hoạch nghiệm thu:"], ["HM08", "•  Cốt thép sàn"],
    ["5.  ATLĐ"], [null, "Tốt", null, "Trung bình", null, "Kém"], ["An toàn lao động (ATLĐ):", "☐", null, "☒", null, "☐"], ["Vệ sinh môi trường (VSMT):", "☒", null, "☐", null, "☐"], ["6.  Ý KIẾN"], ["a.  Mô tả sự cố"], ["•  Thiếu nước"], ["Người báo cáo: A", null, null, null, null, "Trang 1/2"]]);
  A.deepEqual([x.d, x.weather, x.bch, x.tb, x.workers, x.lines, x.nt, x.at, x.yk], [E.toDay("2026-12-25"), "Nắng, từ 23 - 28 °C", 2, [["Máy cắt thép", 1], ["Xe cẩu", 2]], { all: 9, HM08: 6 }, [{ hm: "HM08", text: "Đổ cột" }], [["HM08", "Cốt thép sàn", "Kế hoạch nghiệm thu"]], { ATLĐ: "Trung bình", VSMT: "Tốt" }, ["Thiếu nước"]]);
});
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

test("giữa hai lần ghi %: lấy ngày bắt đầu, kết thúc kế hoạch làm mốc", () => {
  const t = T("a", 5, 4, 1), H = [{ d: D, pct: { a: 0 } }, { d: D + 20, pct: { a: 1 } }], v = d => E.actualAt(t, D + d, H, D + 30, null); A.equal(v(3), 0); A.equal(v(4), 0); A.ok(Math.abs(v(6) - .5) < 1e-9); A.equal(v(8), 1); A.equal(v(15), 1);
  const H2 = [{ d: D, pct: { a: .2 } }, { d: D + 20, pct: { a: .6 } }]; A.ok(Math.abs(E.actualAt(t, D + 10, H2, D + 30, null) - .4) < 1e-9);
});

test("% lấy theo bảng giám sát khi bảng này lưu sau file tiến độ", () => {
  const L = [T("a", 0, 4, .3), T("b", 5, 4, 0)], cu = JSON.parse(JSON.stringify(L)); A.equal(E.theoOs(L, [{ code: "a", p: .5 }, { code: "zz", p: 1 }]), 1); A.deepEqual(L.map(t => t.p), [.5, 0]); A.equal(E.doiPct(cu, L), 1); A.equal(E.doiPct(L, L), 0);
});
