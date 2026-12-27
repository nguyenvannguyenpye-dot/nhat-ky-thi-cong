// Hạng mục không ghi mã trong bảng giám sát, và % từng phần nhà trên mặt bằng 3D. Số liệu giả.
const test = require("node:test"), A = require("node:assert"), E = require("../app/engine.js"), M = require("../app/mat-bang-3d.js");
const H = ["Mã WBS", "Hạng mục", "Tổng thời gian", "Bắt đầu KH", "Kết thúc KH", "%Thực tế", "Trạng thái"], R = (...x) => [null, ...x];
const B = extra => [H, ["BX-HM10", "Nhà A"], ["HM10-01", "Đào móng", 4, "2026-01-01", "2026-01-04", 1], R("Việc chen không mã", 2, "2026-01-01", "2026-01-02", .3), ["BX-HM98-01", "Nhà B"], ...(extra ? [R("Bàn giao mặt bằng", 1, "2025-12-30", "2025-12-30", 1)] : []),
  R("Thi công móng trục 1", 10, "2026-01-01", "2026-01-10"), R("Đào móng", 3, "2026-01-01", "2026-01-03"), R("- Đợt 1", null, null, null, 1), R("- Đợt 2", null, null, null, .5), R("Đổ bê tông móng", 2, "2026-01-04", "2026-01-05", .4), R("- Con", null, null, null, 1), R("KHỐI SẢNH"), R("Đào móng", 3, "2026-01-06", "2026-01-08"), R("Lấp đất", 3, "2026-01-09", "2026-01-10", null, "ĐÃ HOÀN THÀNH"), ["GÓI THẦU 2", "x"], R("Việc ngoài", 1, "2026-01-01", "2026-01-02", 1)];
test("đọc công tác không ghi mã theo tiêu đề hạng mục", () => {
  const L = E.parseOS(B()), b = L.filter(t => t.hm === "HM98"); A.equal(L.filter(t => t.hm === "HM10").length, 1);   // hạng mục đã có mã thì không đọc thêm dòng không mã
  A.deepEqual(b.map(t => [t.name, t.group, +t.p.toFixed(2), t.trong]), [["Đào móng", "Thi công móng trục 1", .75, 0], ["Đổ bê tông móng", "Thi công móng trục 1", .4, 0], ["Đào móng", "KHỐI SẢNH", 0, 1], ["Lấp đất", "KHỐI SẢNH", 1, 0]]);
  A.equal(new Set(b.map(t => t.code)).size, 4); const c = E.parseOS(B(true)).filter(t => t.hm === "HM98"); A.equal(c.length, 5); for (const t of b) A.ok(c.some(x => x.code === t.code && x.name === t.name && x.group === t.group));   // chèn thêm dòng thì mã cũ giữ nguyên
});
test("xếp công tác vào phần nhà và tính % từng phần", () => {
  const k = n => M.phanViec({ name: n }); A.equal(k("Lắp đặt cốt thép móng").k, "mong"); A.deepEqual(k("Đổ bê tông dầm sàn tầng 2"), { k: "than", f: 2 }); A.equal(k("Xây tường, lanh tô").k, "ht"); A.equal(k("Bàn giao cột mốc").k, "cb"); A.equal(k("Lợp ngói").k, "mai");
  const L = [{ name: "Cột tầng 1", w: 1, p: 1 }, { name: "Dầm sàn tầng 2", w: 3, p: .5 }, { name: "Xây tường", w: 2, p: 0 }], q = M.phanNha(L, t => t.p, 2); A.equal(q.mong, 1); A.equal(q.t1, 1); A.equal(q.t2, .5); A.equal(q.mai, 0); A.equal(q.ht, 0);   // không có mã móng mà cột đã lên thì móng đã xong
  A.equal(M.phanNha([{ name: "Đào móng", w: 1 }], () => .45, 3).t1, 0);
});
