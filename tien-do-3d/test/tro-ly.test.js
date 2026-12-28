// Phần dùng chung khi trả lời Claude: đọc ngày, tìm chữ không dấu, danh sách công cụ chỉ đọc.
const test = require("node:test"), A = require("node:assert"), T = require("../app/tro-ly.js"), E = require("../app/engine.js"), { CONG_CU, MO } = require("../ket-noi/cong-cu.js");
test("ngày: nhận hai kiểu ghi, ngày không có thật thì báo, bỏ trống thì lấy mặc định", () => {
  const d = E.toDay("2026-12-28"); for (const s of ["28/12/2026", "28-12-2026", "2026-12-28"]) A.equal(T.ngay(s, 0), d); A.equal(T.ngay("", 7), 7); A.equal(T.ngay(undefined, 7), 7);
  for (const s of ["31/02/2027", "12/28/2026", "hôm nay"]) A.throws(() => T.ngay(s, 0), /không đúng/);
});
test("tìm: không phân biệt dấu, hoa thường, thứ tự chữ", () => { A.ok(T.khop("tuong tang 1", "Xây tường Tầng 1")); A.ok(T.khop("ĐỔ bê", "Đổ bê tông")); A.ok(!T.khop("tuong tang 2", "Xây tường tầng 1")); });
// Đúng các công cụ này được sửa, và chỉ sửa mô hình 3D. Thêm công cụ ghi mới thì phải xem lại danh sách này
const GHI = ["ghi_khoi_luong_thuc_te", "sua_cau_kien", "them_cau_kien", "sao_chep_cau_kien", "xoa_cau_kien", "quay_lai_sua", "xu_ly_dung_nhau", "luu_ban_rieng"];
test("công cụ hỏi khai báo chỉ đọc, công cụ sửa mô hình khai báo có ghi, không nhận đường dẫn file; đủ mô tả, không trùng tên", () => {
  for (const c of CONG_CU) { A.equal(c.annotations.readOnlyHint, !GHI.includes(c.name), c.name); A.ok(!Object.keys(c.inputSchema.properties).some(k => /file|duong_dan|path|thu_muc/.test(k)), c.name); A.ok(c.description.length > 20 && c.inputSchema.additionalProperties === false, c.name); for (const r of c.inputSchema.required || []) A.ok(c.inputSchema.properties[r], c.name + " " + r); }
  A.deepEqual(GHI.filter(n => !CONG_CU.some(c => c.name === n)), []); const t = [...CONG_CU, MO].map(c => c.name); A.equal(new Set(t).size, t.length); A.equal(MO.annotations.readOnlyHint, false);
});
