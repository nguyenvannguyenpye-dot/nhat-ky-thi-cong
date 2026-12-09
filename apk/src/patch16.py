# patch16 (09/12/2026 tối): trình xem Excel đặt ảnh/biểu đồ đúng kích thước, hiện số % đúng định dạng;
# chọn file nhật ký ngay trong chat để xuất báo cáo tuần; lưu lịch sử % thực tế khi nhập file tiến độ.
import re as _re

# ---- trình xem: định dạng số
main = rep(main, '''  if (typeof v === "number" && cell.numFmt) { const q = cell.numFmt.match(/^0+"([^"]*)"$/); if (q) return String(v).padStart(cell.numFmt.match(/^0+/)[0].length, "0") + q[1]; }
  return v == null ? "" : String(v);''', '''  if (typeof v === "number" && cell.numFmt) { const q = cell.numFmt.match(/^0+"([^"]*)"$/); if (q) return String(v).padStart(cell.numFmt.match(/^0+/)[0].length, "0") + q[1]; }
  if (typeof v === "number" && cell.numFmt && cell.numFmt.includes("%")) {
    const f0 = cell.numFmt.split(";")[0], dp = ((f0.match(/\\.(0+)/) || [, ""])[1]).length;
    return (f0.startsWith("+") && v > 0 ? "+" : "") + (v * 100).toFixed(dp).replace(".", ",") + "%";
  }
  if (typeof v === "number" && !Number.isInteger(v)) return String(Math.round(v * 100) / 100).replace(".", ",");
  return v == null ? "" : String(v);''')

# ---- trình xem: ảnh nổi theo vị trí + kích thước thật (không nhét vào một ô)
i0 = main.index('function sheetHTML(ws, wb) {'); i1 = main.index('let pvFit = true')
SHEET = r'''function sheetHTML(ws, wb) {
  const span = {}, cover = new Set();
  for (const r of (ws.model.merges || [])) {
    const [a, b] = r.split(":"), A = ws.getCell(a), B = ws.getCell(b);
    span[A.address] = [B.row - A.row + 1, B.col - A.col + 1];
    for (let y = A.row; y <= B.row; y++) for (let x = A.col; x <= B.col; x++) if (y !== A.row || x !== A.col) cover.add(y + ":" + x);
  }
  const nc = ws.columnCount, widths = [];
  for (let c = 1; c <= nc; c++) widths.push(Math.round((ws.getColumn(c).width || 9) * 7.2));
  const floats = []; let maxRow = ws.rowCount;
  for (const im of (ws.getImages ? ws.getImages() : [])) {
    const md = wb.getImage(+im.imageId); if (!md) continue;
    let src = md.base64 ? (md.base64.startsWith("data:") ? md.base64 : "data:image/" + (md.extension || "jpeg") + ";base64," + md.base64) : null;
    if (!src && md.buffer) src = URL.createObjectURL(new Blob([md.buffer], { type: "image/" + (md.extension || "jpeg") }));
    if (!src) continue;
    const tl = im.range.tl, pos = a => ({ c: a.nativeCol != null ? a.nativeCol : Math.floor(a.col), co: a.nativeCol != null ? (a.nativeColOff || 0) / 9525 : (a.col % 1) * 64, r: a.nativeRow != null ? a.nativeRow : Math.floor(a.row), ro: a.nativeRow != null ? (a.nativeRowOff || 0) / 9525 : (a.row % 1) * 20 });
    const f = { src, tl: pos(tl), ext: im.range.ext, br: im.range.br ? pos(im.range.br) : null };
    floats.push(f); maxRow = Math.max(maxRow, f.tl.r + 1, f.br ? f.br.r + 1 : 0);
  }
  const t = el("table"); const cg = el("colgroup"); widths.forEach(w => { const c = el("col"); c.style.width = w + "px"; cg.append(c); }); t.append(cg);
  t.style.width = widths.reduce((a, b) => a + b, 0) + "px";
  for (let r = 1; r <= maxRow; r++) {
    const row = ws.getRow(r), tr = el("tr"); tr.style.height = Math.round((row.height || 15) * 1.33) + "px";
    for (let c = 1; c <= nc; c++) {
      if (cover.has(r + ":" + c)) continue;
      const cell = ws.getCell(r, c), td = el("td"), sp = span[cell.address];
      if (sp) { td.rowSpan = sp[0]; td.colSpan = sp[1]; }
      const st = cell.style || {}, f = st.font || {}, al = st.alignment || {}, fl = st.fill;
      if (fl && fl.type === "pattern" && fl.fgColor) td.style.background = argb(fl.fgColor);
      if (f.bold) td.style.fontWeight = "700"; if (f.italic) td.style.fontStyle = "italic";
      if (f.color) td.style.color = argb(f.color); if (f.size) td.style.fontSize = Math.round(f.size * 1.2) + "px";
      if (al.horizontal) td.style.textAlign = al.horizontal === "centerContinuous" ? "center" : al.horizontal;
      if (al.vertical) td.style.verticalAlign = al.vertical === "middle" ? "middle" : al.vertical;
      td.textContent = cellText(ws, wb, cell);
      tr.append(td);
    }
    t.append(tr);
  }
  const wrap = el("div", "pvw"); wrap.append(t);
  wrap._place = () => {
    wrap.querySelectorAll("img.pvi").forEach(x => x.remove());
    const xs = [0]; widths.forEach(w => xs.push(xs[xs.length - 1] + w));
    const rows = [...t.rows], X = p => (xs[Math.min(p.c, nc)] || 0) + p.co, Y = p => (rows[p.r] ? rows[p.r].offsetTop : t.offsetHeight) + p.ro;
    for (const f of floats) {
      const i = el("img", "pvi"); i.src = f.src; i.alt = "Hình ảnh";
      const x = X(f.tl), y = Y(f.tl); let w, h;
      if (f.ext && f.ext.width) { w = f.ext.width; h = f.ext.height; } else if (f.br) { w = X(f.br) - x; h = Y(f.br) - y; } else { w = 200; h = 150; }
      Object.assign(i.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
      wrap.append(i);
    }
  };
  return wrap;
}
'''
main = main[:i0] + SHEET + main[i1:]
main = rep(main, '''      $("pvBody").textContent = ""; const s = el("div", "pvs"); s.append(sheetHTML(ws, wb)); $("pvBody").append(s);''',
  '''      $("pvBody").textContent = ""; const s = el("div", "pvs"), w = sheetHTML(ws, wb); s.append(w); $("pvBody").append(s); w._place();''')
head = rep(head, '</style>', '''.pvw{position:relative}.pvw img.pvi{position:absolute;object-fit:contain;pointer-events:none}
.pvt{overflow-x:auto;flex-wrap:nowrap}.pvt button{white-space:nowrap;flex:none}
.fwrap .ck{width:24px;height:24px;border-radius:50%;border:2px solid var(--mute);flex:none;align-self:center;margin-right:8px;cursor:pointer;display:grid;place-items:center;background:var(--bg)}
.fwrap .ck.on{background:var(--blue);border-color:var(--blue)}.fwrap .ck.on::after{content:"";width:6px;height:11px;border:solid #fff;border-width:0 2.5px 2.5px 0;transform:rotate(45deg) translate(-1px,-1px)}
.fwrap.sel .b.file{outline:2px solid transparent}.fwrap.sel.on .b.file{outline-color:var(--blue)}
.selbar{display:flex;align-items:center;gap:8px;padding:10px 12px calc(env(safe-area-inset-bottom) + 10px);background:var(--bar);border-top:1px solid var(--line);flex:none}
.selbar[hidden]{display:none}.selbar span{flex:1;font-size:14px;line-height:1.3}.selbar .btn{flex:none;min-height:40px;padding:0 14px;font-size:14px}
.app.selmode footer,.app.selmode #tray,.app.selmode #queue{display:none!important}
.ff time{white-space:nowrap}.fwrap.sel .ff .lk{display:none}
</style>''')
body = rep(body, '<footer>', '''<div class="selbar" id="selBar" hidden><span id="selTxt">Chọn nhật ký</span><button class="btn o" id="selCancel" type="button">Hủy</button><button class="btn" id="selGo" type="button">Xuất báo cáo tuần</button></div>
<footer>''')

# ---- chọn file nhật ký trong chat
main = rep(main, '''  top.onclick = () => openWithApp(m);
  b.append(top);''', '''  top.onclick = () => openWithApp(m);
  if (has && isDiaryMsg(m)) {
    top.oncontextmenu = e => { e.preventDefault(); selStart(m); };
    if (window.selMode) { const on = selIds.has(m.id); wrap.classList.add("sel"); wrap.classList.toggle("on", on); const ck = el("span", "ck" + (on ? " on" : "")); ck.setAttribute("role", "checkbox"); ck.setAttribute("aria-checked", String(on)); ck.onclick = () => selToggle(m); wrap.append(ck); top.onclick = () => selToggle(m); }
  }
  b.append(top);''')
main = rep(main, '''  if (has) { const q = el("button", "lk", "Xem nhanh"); q.onclick = () => previewFile(m); foot.append(q); }''',
  '''  if (has) { const q = el("button", "lk", "Xem nhanh"); q.onclick = () => previewFile(m); foot.append(q); }
  if (has && isDiaryMsg(m) && !window.selMode) { const q = el("button", "lk", "Chọn"); q.title = "Chọn để lập báo cáo tuần"; q.onclick = () => selStart(m); foot.append(q); }''')
main = rep(main, 'window.nkBack = () => {', 'window.nkBack = () => {\n  if (window.selMode && $("pv").hidden && !document.querySelector(".sheet.on")) { selEnd(); return true; }')

SEL = r'''
// ---- chọn file nhật ký trong chat để lập báo cáo tuần
var selIds = new Set();
function isDiaryMsg(m) { return m && m.kind === "file" && /^Nhat-ky-thi-cong_\d{2}-\d{2}-\d{4}/.test(m.name || ""); }
const msgISO = m => { const g = /(\d{2})-(\d{2})-(\d{4})/.exec(m.name); return `${g[3]}-${g[2]}-${g[1]}`; };
function selPaint() {
  const ms = S.msgs.filter(m => selIds.has(m.id));
  const ds = [...new Set(ms.map(msgISO))].sort();
  let t = ds.length ? `Đã chọn ${ds.length} ngày` : "Chạm vào file nhật ký để chọn";
  if (ds.length) { const [y, w] = isoWeek(mondayOf(ds[ds.length - 1])); t += ` · Tuần ${w}/${y}`; const other = ds.filter(d => mondayOf(d) !== mondayOf(ds[ds.length - 1])); if (other.length) t += ` (${other.length} ngày khác tuần sẽ bỏ qua)`; }
  $("selTxt").textContent = t; $("selGo").disabled = !ds.length;
}
function selStart(m) { window.selMode = true; selIds = new Set(m ? [m.id] : []); $("selBar").hidden = false; document.querySelector(".app").classList.add("selmode"); render(); selPaint(); }
function selEnd() { window.selMode = false; selIds = new Set(); $("selBar").hidden = true; document.querySelector(".app").classList.remove("selmode"); render(); }
function selToggle(m) {
  // một ngày chỉ giữ một file (file mới nhất bạn chọn)
  if (selIds.has(m.id)) selIds.delete(m.id); else { for (const x of S.msgs) if (selIds.has(x.id) && msgISO(x) === msgISO(m)) selIds.delete(x.id); selIds.add(m.id); }
  render(); selPaint();
}
async function wkExport(mon, keys) {
  const r = await makeWeekly(mon, keys, await LIB.kvGet("tiendo"));
  const id = "f" + Date.now() + Math.random().toString(36).slice(2, 6);
  files[id] = r.blob; await idbPut(id, { file: r.blob });
  push({ id, role: "bot", kind: "file", name: r.name, size: r.blob.size, photos: 0, weekly: true });
  return r;
}
$("selCancel").onclick = selEnd;
$("selGo").onclick = async () => {
  const ms = S.msgs.filter(m => selIds.has(m.id)); if (!ms.length) return;
  const b = $("selGo"); b.disabled = true; b.textContent = "Đang lập…";
  try {
    for (const m of ms) { const iso = msgISO(m); let d = null; try { d = await parseDiaryBlob(files[m.id], m.name); } catch (e) {} d = d || { ngay: iso }; d.ngay = iso; await libSaveDiary(d, m.name, files[m.id], "app"); }
    const ds = [...new Set(ms.map(msgISO))].sort(), mon = mondayOf(ds[ds.length - 1]);
    const keys = ds.filter(d => mondayOf(d) === mon);
    selEnd(); await wkExport(mon, keys);
    if (!(await LIB.kvGet("tiendo"))) toast("Đã lập báo cáo tuần. Chưa có file tiến độ: nhập ở tab Báo cáo tuần để có phần tiến độ.", 4500);
  } catch (e) { toast("Không lập được báo cáo tuần: " + (e && e.message || "lỗi"), 5000); }
  finally { b.disabled = false; b.textContent = "Xuất báo cáo tuần"; }
};
'''
main = rep(main, '// đưa các file nhật ký đã có trong chat vào thư viện', SEL + '// đưa các file nhật ký đã có trong chat vào thư viện')
# tab Báo cáo tuần dùng chung hàm xuất
main = rep(main, '''    const r = await makeWeekly(wkMon, keys, await tdLoad());
    const id = "f" + Date.now() + Math.random().toString(36).slice(2, 6);
    files[id] = r.blob; await idbPut(id, { file: r.blob });
    setTab("log");
    push({ id, role: "bot", kind: "file", name: r.name, size: r.blob.size, photos: 0, weekly: true });''', '''    setTab("log"); await wkExport(wkMon, keys);''')
# lịch sử % thực tế khi nhập file tiến độ
main = rep(main, 'P.at = `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; await LIB.kvPut("tiendo", P);',
  'P.at = `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; await tdSaveHist(P); await LIB.kvPut("tiendo", P);')
main = rep(main, 'window.NKW = { fixXlsx, LIB,', 'window.NKW = { selStart, selEnd, fixXlsx, LIB,')
# hướng dẫn
body = rep(body, '<li>Dùng ‹ › chọn tuần,', '<li>Hoặc ở tab Nhật ký: bấm <b>Chọn</b> dưới file nhật ký (hoặc giữ lâu vào file), chạm thêm các file khác rồi bấm <b>Xuất báo cáo tuần</b>.</li>\n  <li>Dùng ‹ › chọn tuần,')
