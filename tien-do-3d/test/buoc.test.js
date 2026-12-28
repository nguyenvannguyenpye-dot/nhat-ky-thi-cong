// Các bước thi công và hình chi tiết, dùng mô hình giả.
const test = require("node:test"), A = require("node:assert"), B = require("../app/buoc.js"), K = require("../app/khoi.js"), m = require("./HM99.model.json"), san = m.elements[1], cot = m.elements[0];
const f = (c, d) => Math.max(0, Math.min(1, (d - (c === "HM99-001" ? 0 : 20)) / 10));
test("đổi % của mã sang % từng bước theo trình tự", () => { const b = B.make(f, -5, 100), q = b.state(cot, 5); A.equal(q.thep, 1); A.ok(Math.abs(q.vk - .25) < 1e-9); A.equal(q.bt, 0); A.equal(q.thao, 0); A.equal(B.dang(cot, q), 1); });
test("tháo cốp pha tính theo ngày sau khi đổ xong", () => { const b = B.make(f, -5, 100), t = cot.buoc[3]; A.equal(b.xong("HM99-001"), 10); A.deepEqual(b.ngay(t), [13, 13]); A.equal(b.state(cot, 12).thao, 0); A.equal(b.state(cot, 13).thao, 1); });
test("mã chưa xong thì chưa tháo, chưa có ngày", () => { const b = B.make(() => .5, 0, 50); A.equal(b.state(cot, 50).thao, 0); A.deepEqual(b.ngay(cot.buoc[3]), [null, null]); });
test("giáo dầm sàn chờ cột đổ xong 24 giờ, tháo cốp pha rồi mới hiện", () => {
  const p = (c, d) => c === "cot" ? (d >= 10 ? 1 : .5) : c === "do" ? (d >= 40 ? 1 : 0) : Math.max(0, Math.min(1, (d - 5) / 10)), g = { k: "giao", c: "vk", a: 0, b: .5, doi: "cot", qua: "do" }, tc = { k: "thao", sau: "cot", ngay: 0, dai: 1 }, e = { buoc: [g] }, c = { buoc: [tc] }, b = B.make(p, 0, 60);
  A.equal(b.state(e, 10).giao, 0); A.equal(b.state(c, 10).thao, 0); A.equal(b.state(c, 11).thao, 1); A.equal(b.state(e, 11).giao, 1); A.deepEqual(b.ngay(g), [11, 11]);
  A.equal(B.make((x, d) => x === "cot" ? .9 : p(x, d), 0, 30).state(e, 30).giao, 0); // cột chưa xong, sàn chưa đổ thì chưa có giáo
  A.equal(B.make((x, d) => x === "cot" ? .9 : p(x, d), 0, 60).state(e, 30).giao, 1); // sàn đã đổ thì cột ghi thiếu % cũng không giấu giáo
});
test("bước đang làm và bước chưa đến có ngày đúng", () => { const b = B.make(f, -5, 100); A.deepEqual(b.ngay(san.buoc[0]), [21, 23]); A.deepEqual(b.ngay(san.buoc[4]), [30, 30]); });
test("hình chi tiết: số đo hợp lệ, đủ lớp, thép nằm trong bê tông", () => {
  for (const e of m.elements) { const L = K.make(e); A.ok(L.length); for (const l of L) for (const i of l.I) { A.ok([...(i.p || i.a), ...(i.d || i.b), i.q].every(Number.isFinite)); A.ok(i.q >= 0 && i.q < 1); if (i.t === 0) A.ok(i.d.every(x => x > 0)); } }
  const L = K.make(san), g = k => L.find(l => l.k === k); A.deepEqual(L.map(l => l.k), ["giao", "da", "van", "thep", "thao"]); A.equal(g("van").to, "thao"); A.equal(g("thao").to, "thaoch");
  for (const i of g("thep").I) for (const p of [i.a, i.b]) A.ok(p[0] > 0 && p[0] < 6 && p[1] > 0 && p[1] < 5 && p[2] > 3.2 && p[2] < 3.6, p.join()); for (const i of g("giao").I) if (i.t === 2) A.ok(Math.max(i.a[2], i.b[2]) < 3.48);
});
test("mô hình không có thông số cấu kiện thì không vẽ chi tiết", () => A.deepEqual(K.make({ geo: [], buoc: [] }), []));
test("cạnh và đường quét của khối có lỗ", () => { const g = { o: [[0, 0], [4, 0], [4, 4], [0, 4]], h: [[[1, 1], [3, 1], [3, 3], [1, 3]]] }; for (const s of K.canh(g)) { const x = (s.a[0] + s.b[0]) / 2 + s.n[0] * .1, y = (s.a[1] + s.b[1]) / 2 + s.n[1] * .1; A.ok(!K.trong([x, y], g.o, g.h)); } A.deepEqual(K.quet(g, 0, 2), [[0, 1], [3, 4]]); });
test("sàn có thép riêng từng ô, thép gia cường, gờ biên, mái xiên, dầm hạ cao độ", () => {
  const box = (x0, y0, x1, y1, z0, z1, x) => ({ k: "ex", o: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, ...(x ? { x } : {}) }), e = { geo: [box(0, 0, 5, 4, 2.88, 3), box(0, 0, 5, .3, 2.5, 2.88), box(-.2, 0, 0, 4, 2.93, 3, 1)], buoc: ["giao", "da", "van", "thep", "bt", "thao", "thaoch"].map(k => ({ k })),
    kc: { t: "san", z: 3, s: .12, zd: 2.5, zf: 0, gx: [1, 2], gy: [1, 2], o: [[0, .3, 5, 4]], ot: [[8, .2, 12, .1, 0]], om: [[[12, .1, .8], null, null, null]], phu: [{ r: [-.2, 0, 0, 4], z0: 2.93, z1: 3 }], xien: [[[0, 6, 2.1], [5, 6, 2.1], [5, 5, 3], [0, 5, 3]]],
      dam: [{ a: 0, r: [0, 0, 5, .3], g: [], t: [2, 16, 2, 16], tc: [[1, 2, 1, 2, 20]] }, { a: 0, r: [0, 6, 5, 6.25], g: [], t: [2, 14, 2, 14], tc: [], z: 2.1, h: .5 }] } };
  const L = K.make(e), T = L.find(l => l.k === "thep").I, V = L.find(l => l.k === "van"); for (const l of L) for (const i of l.I) A.ok([...(i.p || i.a), ...(i.d || i.b)].every(Number.isFinite));
  const tc = T.filter(i => Math.abs(i.w - .02) < 1e-9); A.equal(tc.length, 2); A.ok(tc.every(i => i.a[0] === 1 && i.b[0] === 2 && i.a[2] > 2.8));            // 2Þ20 đúng đoạn 1 đến 2 m, lớp trên
  A.ok(T.some(i => i.w === .008 && i.a[1] === i.b[1] && i.b[0] - i.a[0] > 4)); A.ok(!T.some(i => i.w === .01 && i.a[0] !== i.b[0] && i.a[1] < 4 && i.a[2] > 2.95)); // Þ8 theo x, cạnh không có mũ thì không vẽ
  A.ok(T.some(i => i.a[1] > 6 && i.a[2] < 2.1 && i.a[2] > 1.6)); A.ok(V.F.length >= 4);                                                                               // dầm hạ theo cao độ riêng, ván mái xiên
  A.ok(V.I.some(i => i.t === 0 && Math.abs(i.p[0] + .1) < 1e-9 && Math.abs(i.p[2] - (2.93 - .009)) < 1e-9));                                                        // ván đáy gờ biên
});
test("cột có cao độ đỉnh riêng", () => { const e = { geo: [{ k: "ex", o: [[0, 0], [.3, 0], [.3, .3], [0, .3]], z0: 0, z1: 2 }], buoc: [{ k: "thep" }, { k: "vk" }, { k: "bt" }], kc: { t: "cot", z0: 0, z1: 3, zs: 3.5, cho: 1, c: [{ x: .15, y: .15, hx: .15, hy: .15, r: [2, 0, 16, 16], z1: 2, zs: 2.5 }] } }; for (const l of K.make(e)) for (const i of l.I) A.ok(Math.max(i.a ? Math.max(i.a[2], i.b[2]) : i.p[2]) <= 2.5); });
test("bể ngầm nhỏ, vách có trụ, đáy bể có dầm: đủ lớp, thép nằm trong khối", () => {
  const o = [[0, 0], [2, 0], [2, 2], [0, 2]], h = [[[.25, .25], [1.75, .25], [1.75, 1.75], [.25, 1.75]]], ok = (e, z0, z1) => { const L = K.make(e); for (const l of L) for (const i of l.I) A.ok([...(i.p || i.a), ...(i.d || i.b), i.q].every(Number.isFinite)); const T = L.filter(l => l.k === "thep").flatMap(l => l.I); A.ok(T.length); for (const i of T) for (const p of [i.a, i.b]) A.ok(p[0] > 0 && p[0] < 2 && p[1] > 0 && p[1] < 2 && p[2] >= z0 && p[2] <= z1, p.join()); return L; };
  const L = ok({ geo: [{ k: "ex", o, z0: -2, z1: -1.7 }, { k: "ex", o, h, z0: -1.7, z1: -.1 }, { k: "ex", o, z0: -.1, z1: 0 }], buoc: ["dao", "lot", "thep", "vk", "bt", "btv", "thao", "nap", "lap"].map(k => ({ k })), kc: { t: "be", gl: -.8, l: [12, .15], b: [{ r: [0, 0, 2, 2], z0: -2, z1: -1.7 }] } }, -2, -.1);
  A.deepEqual(L.map(l => l.k), ["dao", "lot", "thep", "vk", "lap"]); A.equal(L[2].an, "btv"); A.equal(L[3].to, "thao");
  const V = b => ok({ geo: [{ k: "ex", o, h, z0: 0, z1: 2 }], buoc: [{ k: "thep" }, { k: "bt" }], kc: Object.assign({ t: "vach" }, b) }, 0, 2)[0].I.length; A.ok(V({ c: [{ x: .4, y: 1, hx: .15, hy: .4, r: [7, 1, 16, 16], z0: 0, z1: 2 }] }) > V({}) + 16);
  const D = ok({ geo: [{ k: "ex", o, z0: -1, z1: -.5 }, { k: "ex", o: [[0, 0], [2, 0], [2, .6], [0, .6]], z0: -1.5, z1: -1 }], buoc: [{ k: "thep" }, { k: "bt" }], kc: { t: "day", gl: 0, l: [12, .15], dam: [{ a: 0, r: [0, 0, 2, .6], z: -.5, h: 1, g: [], t: [7, 20, 7, 18], tc: [] }] } }, -1.5, -.5); A.equal(D[0].I.filter(i => i.w === .018).length, 7);
});
test("dầm sàn trên bể: giáo chỉ nằm trong ngăn rỗng, không xuyên vách", () => {
  const e = JSON.parse(JSON.stringify(san)), R = [[.3, .3, 2.3, 4.7], [2.6, .3, 5.7, 4.7]]; e.kc.trong = R; e.kc.o = R; delete e.kc.ot; delete e.kc.om;
  const L = K.make(e), n = p => R.findIndex(r => p[0] >= r[0] && p[0] <= r[2] && p[1] >= r[1] && p[1] <= r[3]); let c = 0;
  for (const l of L.filter(l => ["giao", "da", "thao"].includes(l.k))) for (const i of l.I) if (i.t === 2 || (i.t && l.k !== "thao")) { c++; A.ok(n(i.a) >= 0 && n(i.a) === n(i.b), l.k + " " + i.a + " | " + i.b); }
  A.ok(c > 20);
});
test("giáo 50% mới ván khuôn, ván khuôn 50% mới thép, thép đủ mới đổ bê tông", () => {
  const P = { g: 0, v: 0, t: 0, b: 0 }, e = { buoc: [{ k: "giao", c: "g", a: 0, b: 1 }, { k: "van", c: "v", a: 0, b: 1 }, { k: "thep", c: "t", a: 0, b: 1 }, { k: "bt", c: "b", a: 0, b: 1 }] }, s = o => B.make(c => Object.assign({}, P, o)[c], 0, 9).state(e, 5);
  A.equal(s({ g: .4, v: .8 }).van, 0); let q = s({ g: .6, v: .9 }); A.ok(q.van > 0 && q.van <= .6); q = s({ g: 1, v: .3, t: .8 }); A.equal(q.thep, 0); q = s({ g: 1, v: .6, t: .9 }); A.ok(q.thep > 0 && q.thep <= .6); A.equal(s({ g: 1, v: 1, t: .9, b: .5 }).bt, 0);
  q = s({ b: 1 }); A.deepEqual([q.giao, q.van, q.thep, q.bt], [1, 1, 1, 1]);   // đã đổ bê tông thì các bước trước coi như xong
  A.equal(B.make(c => ({ g: 1, v: .3, t: .8, b: 0 })[c], 0, 9).vuot(e, 5).length, 1);
});
test("cây chống, ván khuôn không nằm trong bê tông, chân tựa trên sàn thật", () => {
  const e = JSON.parse(JSON.stringify(san)), nen = [[[-9, -9], [20, -9], [20, 20], [-9, 20]], [], 0]; e.kc.can = [[[[2.6, 2], [3, 2], [3, 2.4], [2.6, 2.4]], 0, 3.6]]; e.kc.mat = [nen];
  const V = [...e.geo.filter(g => g.k === "ex"), { o: e.kc.can[0][0], z0: 0, z1: 3.6 }], TAM = ["giao", "da", "van", "thao"]; let n = 0;
  for (const l of K.make(e)) if (TAM.includes(l.k)) for (const i of l.I) { if (i.c === 0x333a40) continue; n++; const P = i.t === 0 ? [i.p] : [.05, .3, .5, .7, .95].map(f => [0, 1, 2].map(j => i.a[j] + (i.b[j] - i.a[j]) * f)); for (const p of P) A.ok(!V.some(g => p[2] > g.z0 + .02 && p[2] < g.z1 - .02 && K.trong(p, g.o, g.h)), l.k + " " + p.map(x => x.toFixed(2))); if (l.k === "giao" && i.t === 2) A.ok(Math.min(i.a[2], i.b[2]) > -.01); }
  A.ok(n > 50);
});
test("bước chưa có mã: kế hoạch xếp tạm sau mốc, thực tế để là chưa làm; có mã thì theo mã", () => {
  const f = (c, d) => c === "moc" ? (d >= 10 ? 1 : 0) : c === "son" ? (d >= 30 ? 1 : 0) : 0, s = { k: "son", c: "", tim: "sơn", kh: { sau: "moc", ngay: 4, dai: 5 } }, e = { buoc: [s] };
  const kh = B.make(f, 0, 60), tt = B.make(f, 0, 60, { xn: () => null, now: 50 }); A.equal(tt.state(e, 50).son, 0);
  A.equal(kh.state(e, 12).son, 0); A.equal(kh.state(e, 25).son, 1); const g = { buoc: [Object.assign({}, s, { c: "son" })] }; A.equal(kh.state(g, 25).son, 0); A.equal(tt.state(g, 31).son, 1);
});
