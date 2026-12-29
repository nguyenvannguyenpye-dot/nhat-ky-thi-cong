const test = require("node:test"), A = require("node:assert"), C = require("../app/che-do-3d.js"), K = require("../app/khoi.js");
const h = (x0, y0, x1, y1, z0, z1) => ({ k: "ex", o: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], h: [], z0, z1 }), gan = (a, b) => A.ok(Math.abs(a - b) < 1e-6, a + " khác " + b);
test("chế độ xem: chia nhóm kết cấu, xây thô, hoàn thiện", () => {
  const n = (type, vat, name = "Khối") => C.nhom({ type, vat, name, stages: ["HM99-01"] });
  A.equal(n("cot"), "kc"); A.equal(n("mong"), "kc"); A.equal(n("tuong", "gach"), "xt"); A.equal(n("tuong", "cua"), "ht"); A.equal(n("mong", "bt", "Ống thoát nước"), "ht"); A.equal(n("thep", "thep", "Cốt thép dầm"), null);
  A.ok(C.hien("kc", "kc") && !C.hien("kc", "xt") && C.hien("xt", "xt") && !C.hien("xt", "ht") && C.hien("ht", "ht") && !C.hien("xq", null));
});
test("số đo tường trừ lỗ cửa, theo bề dày", () => {
  const r = C.tuong([h(0, 0, 2, .2, 0, 3), h(3, 0, 5, .2, 0, 3), h(2, 0, 3, .2, 2.2, 3)]); gan(r.day, .2); gan(r.dai, 5); gan(r.cao, 3); gan(r.dt, 12.8); gan(r.v, 2.56);
});
