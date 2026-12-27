// Chuyển dữ liệu giữa máy tính và điện thoại bằng file. Dùng chung cho cả hai bên, không đụng giao diện.
// Máy tính gửi "goi" (toàn bộ số liệu để xem). Điện thoại gửi "ve" (danh sách việc đã ghi). Mỗi việc có mã riêng, máy tính nhớ mã đã nhận nên gửi lại nhiều lần không bị nhân đôi.
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(require("./hoso.js")); else root.DongBo = f(root.HoSo); })(this, function (H) {
  const APP = "tien-do-3d", V = 1, ID = /^[a-z0-9]{6,40}$/i, HM = /^HM\d+[A-Z]?$/, CODE = /^HM\d+[A-Z]?-\d+$/, DAY = /^\d{4}-\d\d-\d\d$/, TYPES = ["HT-LOI", "HT-AN"];
  const clone = x => JSON.parse(JSON.stringify(x)), str = (s, n) => typeof s === "string" ? s.slice(0, n) : "", uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9), time = s => typeof s === "string" && !isNaN(Date.parse(s));

  // Gói gửi sang điện thoại. Bỏ giá trị tiền vì điện thoại không cần và file có thể đi qua ứng dụng nhắn tin.
  function pack({ model, tasks, hist, diaries, holidays, date, db, img }) {
    const m = Object.assign({}, model); delete m.seed;
    return { app: APP, kind: "goi", v: V, at: new Date().toISOString(), hm: model.hm || model.code, name: model.name, date, model: m, tasks, hist, holidays: holidays || [], diaries: (diaries || []).slice(0, 40).map(x => ({ d: x.d, workers: x.workers, weather: x.weather, lines: x.lines.map(l => ({ hm: l.hm, text: l.text, codes: l.codes })) })),
      db: { recs: db.recs.map(r => { const o = Object.assign({}, r); delete o.val; return o; }), skip: db.skip || {}, vol: db.vol || {}, nk: db.nk || {}, dt: db.dt || [] }, img: img || {} };
  }
  // Ảnh cần kèm theo gói: lỗi đang mở trước, rồi tới ảnh hiện trường gần đây
  function images(recs, max) {
    const ok = f => /\.(jpe?g|png|webp)$/i.test(f.rel || ""), L = [...recs.filter(r => r.type === "HT-LOI" && H.open(r)), ...recs.filter(r => r.type === "HT-AN").sort((a, b) => H.day(b) - H.day(a)).slice(0, 20)];
    return [...new Set(L.flatMap(r => r.files.filter(ok).slice(0, 3).map(f => f.rel)))].slice(0, max || 80);
  }
  function read(text, kind) {
    let x; try { x = JSON.parse(text); } catch (e) { throw new Error("File không đọc được, có thể tải về chưa đủ."); }
    if (!x || x.app !== APP || !["goi", "ve"].includes(x.kind)) throw new Error("Đây không phải file chuyển dữ liệu của Tiến độ 3D.");
    if (x.kind !== kind) throw new Error(kind === "goi" ? "Đây là file điện thoại gửi về máy tính. Điện thoại cần file do máy tính xuất." : "Đây là file máy tính gửi sang điện thoại. Máy tính cần file do điện thoại gửi về.");
    if (x.v > V) throw new Error("File được tạo từ bản mới hơn, anh cập nhật ứng dụng rồi mở lại."); if (!HM.test(x.hm)) throw new Error("File thiếu mã hạng mục.");
    if (kind === "goi" ? !(x.model && Array.isArray(x.model.elements) && Array.isArray(x.tasks) && x.db && Array.isArray(x.db.recs)) : !Array.isArray(x.ops)) throw new Error("File thiếu dữ liệu, anh xuất lại giúp."); return x;
  }

  // Chỉ nhận đúng các trường đã biết: file đi qua nhiều tay nên không tin nguyên xi
  function cleanRec(r) {
    if (!r || !ID.test(r.id) || !TYPES.includes(r.type) || !DAY.test(r.date) || !H.STATUS[r.st]) return null; const list = (a, f) => Array.isArray(a) ? a.filter(f).slice(0, 60) : [];
    const o = { id: r.id, type: r.type, no: str(r.no, 60), title: str(r.title, 500), date: r.date, st: r.st, codes: list(r.codes, c => CODE.test(c)), els: list(r.els, e => typeof e === "string" && /^[\w.@-]{1,60}$/.test(e)), files: [], who: str(r.who, 100), note: str(r.note, 2000), log: list(r.log, l => l && time(l.at) && H.STATUS[l.st]).map(l => ({ at: l.at, st: l.st })), src: "dt" };
    if (r.type === "HT-LOI") Object.assign(o, { dv: str(r.dv, 100), han: DAY.test(r.han) ? r.han : "", muc: str(r.muc, 30) }); if (r.vt) o.vt = str(r.vt, 200); if (Array.isArray(r.pt) && r.pt.length === 3 && r.pt.every(Number.isFinite)) o.pt = r.pt.slice(); return o;
  }
  // files(op): danh sách file ảnh đã lưu của việc đó. Trả về db mới, không sửa db cũ.
  function apply(db0, ops, files) {
    const db = clone(db0), out = { db, add: 0, st: 0, vol: 0, old: 0, skip: [] }; db.dt = db.dt || []; db.vol = db.vol || {}; const seen = new Set(db.dt), F = op => (files ? files(op) : []) || [];
    for (const op of ops) {
      if (!op || !ID.test(op.id) || !time(op.at)) { out.skip.push({ op, why: "dữ liệu hỏng" }); continue; } if (seen.has(op.id)) { out.old++; continue; } seen.add(op.id); db.dt.push(op.id); const no = why => out.skip.push({ op, why });
      if (op.t === "add") { const r = cleanRec(op.rec); if (!r) { no("dữ liệu hỏng"); continue; } if (db.recs.some(x => x.id === r.id)) { out.old++; continue; } r.files = F(op); db.recs.push(r); out.add++; }
      else if (op.t === "st") {
        const r = db.recs.find(x => x.id === op.rec), last = r && (r.log || []).slice(-1)[0]; if (!r) { no("hồ sơ đã xóa trên máy tính"); continue; } if (!H.STATUS[op.st]) { no("dữ liệu hỏng"); continue; }
        r.files = [...(r.files || []), ...F(op)]; if (op.note) r.note = [r.note, str(op.note, 1000)].filter(Boolean).join("\n");
        if (last && last.at > op.at && r.st !== op.st) { no("máy tính đã đổi tình trạng sau đó, giữ theo máy tính"); continue; } if (r.st !== op.st) { r.st = op.st; r.log = [...(r.log || []), { at: op.at, st: op.st }]; } out.st++;
      } else if (op.t === "vol") {
        const v = db.vol[op.code] || {}; if (!CODE.test(op.code) || !Number.isInteger(op.d) || !Number.isFinite(op.q) || !op.q) { no("dữ liệu hỏng"); continue; } if (!v.u) v.u = str(op.u, 20); if (!v.u) { no("chưa có đơn vị"); continue; } if (op.u && op.u !== v.u) { no(`đơn vị trên máy tính là ${v.u}, điện thoại ghi ${op.u}`); continue; }
        v.th = [...(v.th || []), { d: op.d, q: op.q }]; db.vol[op.code] = v; out.vol++;
      } else no("loại việc chưa hỗ trợ");
    }
    return out;
  }
  const pending = (ops, goi) => { const s = new Set((goi && goi.db.dt) || []); return ops.filter(o => !s.has(o.id)); };
  // bỏ một việc chưa gửi thì bỏ luôn các lần đổi tình trạng của chính hồ sơ đó
  const drop = (ops, id) => { const o = ops.find(x => x.id === id); return ops.filter(x => x.id !== id && !(o && o.t === "add" && x.t === "st" && x.rec === o.rec.id)); };
  const back = (hm, ops, photos) => ({ app: APP, kind: "ve", v: V, at: new Date().toISOString(), hm, ops: ops.map(o => { const q = Object.assign({}, o); delete q.sent; return q; }), photos });
  return { pack, images, read, apply, pending, drop, back, uid, clone };
});
