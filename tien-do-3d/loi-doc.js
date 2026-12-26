// Đọc file lỗi của app Defect list (sao lưu) và Chụp lỗi nhanh (file chuyển): mỗi dòng một JSON, dòng đầu là thông tin file, dòng cuối là số lượng để kiểm tra đủ.
const fs = require("fs"), readline = require("readline");
const MUC = { cao: "Nghiêm trọng", tb: "Trung bình", thap: "Nhẹ" }, ST = { mo: "lap", dasua: "cho", nghiemthu: "dat" };
const iso = ms => { const d = new Date(ms), p = x => String(x).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
async function lines(f, fn) { const st = fs.createReadStream(f, "utf8"), rl = readline.createInterface({ input: st, crlfDelay: Infinity }); let i = 0; try { for await (const l of rl) if (l) await fn(JSON.parse(l.replace(/^\uFEFF/, "")), i++); } finally { rl.close(); st.destroy(); } }
// lỗi ghi rõ hạng mục khác thì không nhận; không ghi mã HM thì vẫn nhận
const other = (s, hm) => { const L = String(s || "").match(/HM\s*\d+[A-Z]?/gi); return !!L && !L.some(x => +x.match(/\d+/)[0] === +hm.match(/\d+/)[0]); };
async function readLoi(f, hm, have, save) {
  let head = null, end = null, n = 0; const items = [], plans = {}, bad = m => { throw new Error(m); };
  try { await lines(f, (o, i) => { if (!i) { head = o; return; } if (o.k === "end") end = o; else if (o.k === "plan") plans[(o.d || o).id] = (o.d || o).name; else if (o.k === "item") { n++; items.push(o.d ? o.d : { ...o, photo: undefined, has: !!o.photo }); } }); } catch (e) { bad(head ? "File bị thiếu hoặc hỏng, chưa nhận lỗi nào" : "Không phải file của Defect list hoặc Chụp lỗi nhanh"); }
  const pl = head && head.app === "punch-list" && head.v === 3, cl = head && head.app === "chup-loi" && head.kind === "defect-transfer"; if (!pl && !cl) bad("Không phải file của Defect list hoặc Chụp lỗi nhanh. File sao lưu cũ thì sao lưu lại bằng bản app mới."); if (!end || end.items !== n) bad("File bị thiếu hoặc hỏng, chưa nhận lỗi nào");
  const skip = items.filter(x => pl && other(x.hm, hm)).length, use = items.filter(x => !(pl && other(x.hm, hm))), out = [], want = new Map(); let same = 0;
  for (const x of use) {
    const src = String(x.src || x.id), upd = +(x.updated || x.upd || x.created) || 0; if (have[src] >= upd) { same++; continue; } const h = (x.hist || []).filter(q => q.st === x.status).pop();
    const o = { src, upd, no: pl ? x.code || "" : x.no ? "L" + x.no : "", title: x.moTa || "Chưa có mô tả", vt: [cl && x.plan ? plans[x.plan] : "", x.viTri].filter(s => s && s !== "—").join(" – "), date: iso(x.created || Date.now()), st: pl ? ST[x.status] || "lap" : "lap", muc: MUC[x.mucDo] || x.mucDo || "", dv: x.dv || "", han: /^\d{4}-\d\d-\d\d$/.test(x.han || "") ? x.han : "", note: [x.yeuCau, h && x.status !== "mo" ? `${h.a || ""} ${iso(h.t)}` : ""].filter(Boolean).join("\n"), files: [] };
    out.push(o); if (cl) { if (x.has) want.set(x.id, [[o, "Anh loi"]]); } else for (const [k, w] of [["before", "Truoc"], ["after", "Sau"], ["ko", "Chua dat"]]) (x[k] || []).forEach(id => { want.set(id, [...(want.get(id) || []), [o, w]]); });
  }
  const put = (id, b64) => { const data = Buffer.from(String(b64).replace(/^data:[^,]*,/, ""), "base64"); for (const [o, w] of want.get(id) || []) o.files.push(save(`${o.no || "Loi"} ${w} ${o.date}`, data)); };
  if (want.size) await lines(f, o => { if (o.k === "photo" && want.has(o.id)) put(o.id, o.d); else if (cl && o.k === "item" && o.photo && want.has(o.id)) put(o.id, o.photo); });
  return { items: out, skip, same, total: n };
}
module.exports = { readLoi };
