// Phần dùng chung khi trả lời Claude: đọc ngày, tìm chữ không dấu, danh sách công cụ chỉ đọc.
const test = require("node:test"), A = require("node:assert"), T = require("../app/tro-ly.js"), E = require("../app/engine.js"), { CONG_CU, MO } = require("../ket-noi/cong-cu.js");
test("ngày: nhận hai kiểu ghi, ngày không có thật thì báo, bỏ trống thì lấy mặc định", () => {
  const d = E.toDay("2026-12-28"); for (const s of ["28/12/2026", "28-12-2026", "2026-12-28"]) A.equal(T.ngay(s, 0), d); A.equal(T.ngay("", 7), 7); A.equal(T.ngay(undefined, 7), 7);
  for (const s of ["31/02/2027", "12/28/2026", "hôm nay"]) A.throws(() => T.ngay(s, 0), /không đúng/);
});
test("tìm: không phân biệt dấu, hoa thường, thứ tự chữ", () => { A.ok(T.khop("tuong tang 1", "Xây tường Tầng 1")); A.ok(T.khop("ĐỔ bê", "Đổ bê tông")); A.ok(!T.khop("tuong tang 2", "Xây tường tầng 1")); });
test("mọi công cụ hỏi số liệu đều khai báo chỉ đọc, đủ mô tả, không trùng tên", () => {
  for (const c of CONG_CU) { A.equal(c.annotations.readOnlyHint, true, c.name); A.ok(c.description.length > 20 && c.inputSchema.additionalProperties === false, c.name); for (const r of c.inputSchema.required || []) A.ok(c.inputSchema.properties[r], c.name + " " + r); }
  const t = [...CONG_CU, MO].map(c => c.name); A.equal(new Set(t).size, t.length); A.equal(MO.annotations.readOnlyHint, false);
});
