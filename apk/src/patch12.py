# APK 09/12: chạm ảnh đại diện để đổi ảnh; chạm tiêu đề để sửa tên/dòng phụ; chạm thẻ file Excel để xem ngay trong app
# (trình xem đọc lại file bằng ExcelJS: ô gộp, màu nền, chữ đậm, ảnh sheet 'Hình ảnh'), có nút "Mở bằng app khác".
body=rep(body,'''  <div class="av">NK</div>
  <div class="who"><b>Nhật ký thi công</b><small id="sub">Ban QLDA Bãi Xép</small></div>''','''  <button class="av" id="hdAv" type="button" aria-label="Đổi ảnh đại diện">NK</button>
  <button class="who" id="hdWho" type="button" aria-label="Sửa tiêu đề"><b id="hdTitle">Nhật ký thi công</b><small id="sub">Ban QLDA Bãi Xép</small></button>''')
body=rep(body,'<div class="sheet" id="confirmNew"','''<input type="file" id="avFile" accept="image/*" hidden>
<div class="sheet" id="avSheet" role="dialog" aria-modal="true" aria-labelledby="avh"><div>
  <h3 id="avh">Ảnh đại diện</h3>
  <div class="avprev"><span class="av big" id="avBig">NK</span></div>
  <button class="btn" id="avPick">Chọn ảnh từ máy</button>
  <button class="btn o" id="avDel">Dùng chữ viết tắt</button>
  <button class="btn o" id="avClose">Đóng</button>
</div></div>
<div class="sheet" id="tiSheet" role="dialog" aria-modal="true" aria-labelledby="tih"><div>
  <h3 id="tih">Sửa tiêu đề</h3>
  <label class="aik">Tên hiển thị <input id="tiName" maxlength="60" autocomplete="off"></label>
  <label class="aik">Dòng phụ <input id="tiSub" maxlength="80" autocomplete="off"></label>
  <button class="btn" id="tiSave">Lưu</button>
  <button class="btn o" id="tiReset">Khôi phục mặc định</button>
  <button class="btn o" id="tiClose">Đóng</button>
</div></div>
<div class="pv" id="pv" role="dialog" aria-modal="true" aria-label="Xem file" hidden>
  <div class="pvh"><button class="pvb" id="pvBack" aria-label="Đóng">←</button><b id="pvName"></b><button class="pvb" id="pvZoom" aria-label="Phóng to">⤢</button></div>
  <div class="pvt" id="pvTabs"></div>
  <div class="pvc" id="pvBody"></div>
  <div class="pvf"><button class="trb o" id="pvOpen">Mở bằng app khác</button><button class="trb" id="pvFwd">Chuyển tiếp</button></div>
</div>
<div class="sheet" id="confirmNew"''')
head=rep(head,'</style>','''button.av,button.who{border:0;font:inherit;color:inherit;cursor:pointer;padding:0;text-align:left}
button.who{background:none;min-width:0}button.av{font-weight:700}
.av.img{background-size:cover!important;background-position:center!important;color:transparent!important}
.avprev{display:grid;place-items:center;margin:6px 0 10px}.av.big{width:96px;height:96px;font-size:32px;background:var(--navy);color:#fff}
.pv{position:fixed;inset:0;z-index:70;background:light-dark(#f3f5f8,#101418);display:flex;flex-direction:column}
.pv[hidden]{display:none}
.pvh{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top) + 8px) 8px 8px;background:linear-gradient(90deg,#0068ff,#0a84ff);color:#fff}
.pvh b{flex:1;font-weight:500;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pvb{width:40px;height:40px;border:0;border-radius:50%;background:none;color:#fff;font-size:22px;cursor:pointer}
.pvt{display:flex;gap:6px;padding:8px 10px;background:var(--bar);border-bottom:1px solid var(--line)}
.pvt button{border:1px solid var(--line);background:none;color:var(--ink);border-radius:16px;padding:6px 14px;font:14px Roboto,sans-serif}
.pvt button.on{background:#107c41;border-color:#107c41;color:#fff}
.pvc{flex:1;overflow:auto;padding:10px;-webkit-overflow-scrolling:touch}
.pvc .pvs{transform-origin:0 0;background:#fff;display:inline-block;box-shadow:0 2px 10px rgba(0,0,0,.15)}
.pvc table{border-collapse:collapse;table-layout:fixed;color:#1b2533;font:12px Arial,sans-serif}
.pvc td{border:1px solid #d5dbe3;padding:2px 4px;vertical-align:middle;white-space:pre-wrap;word-break:break-word;overflow:hidden}
.pvc td img{max-width:100%;max-height:100%;display:block;margin:auto}
.pvf{display:flex;gap:8px;padding:10px 12px calc(env(safe-area-inset-bottom) + 10px);background:var(--bar);border-top:1px solid var(--line)}
.pvf .trb{flex:1;min-height:40px}
</style>''')
main=rep(main,'function fileBubble(m) {','''// ---- hồ sơ: ảnh đại diện + tiêu đề
const PROF_DEF = { name: "Nhật ký thi công", sub: "Ban QLDA Bãi Xép" };
let PROF = {}; try { PROF = JSON.parse(localStorage.getItem("nk-prof") || "{}"); } catch (e) {}
const profName = () => PROF.name || PROF_DEF.name, profSub = () => PROF.sub != null ? PROF.sub : PROF_DEF.sub;
function initials() { const w = profName().trim().split(/\\s+/).filter(Boolean); return ((w[0] || "N")[0] + (w[1] ? w[1][0] : "")).toUpperCase(); }
function paintAv(e) { if (!e) return e; if (PROF.img) { e.classList.add("img"); e.style.background = `url(${PROF.img})`; } else { e.classList.remove("img"); e.style.background = ""; } e.textContent = initials(); return e; }
function applyProf() {
  $("hdTitle").textContent = profName(); $("sub").textContent = profSub(); document.title = profName();
  document.querySelectorAll(".av").forEach(paintAv);
}
function saveProf() { try { localStorage.setItem("nk-prof", JSON.stringify(PROF)); } catch (e) { toast("Ảnh quá lớn, không lưu được."); } applyProf(); }
async function squareImg(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const s = Math.min(bmp.width, bmp.height), c = document.createElement("canvas"); c.width = c.height = 256;
  c.getContext("2d").drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 256, 256);
  return c.toDataURL("image/jpeg", 0.85);
}
// ---- xem file Excel ngay trong app
const XL_DIM = (c, k) => Math.round((c && c[k]) || 0);
function argb(c) { return c && c.argb && c.argb.length >= 6 ? "#" + c.argb.slice(-6) : ""; }
function cellText(ws, wb, cell) {
  let v = cell.value;
  if (v && typeof v === "object" && v.formula) {
    if (v.result != null) v = v.result;
    else { const mm = String(v.formula).match(/^'?([^'!]+)'?!\\$?([A-Z]+)\\$?(\\d+)$/); const w2 = mm && wb.getWorksheet(mm[1]); v = w2 ? w2.getCell(mm[2] + mm[3]).value : ""; }
  }
  if (v instanceof Date) return pad(v.getUTCDate()) + "/" + pad(v.getUTCMonth() + 1) + "/" + v.getUTCFullYear();
  if (v && typeof v === "object" && v.richText) return v.richText.map(r => r.text).join("");
  if (typeof v === "number" && cell.numFmt) { const q = cell.numFmt.match(/^0+"([^"]*)"$/); if (q) return String(v).padStart(cell.numFmt.match(/^0+/)[0].length, "0") + q[1]; }
  return v == null ? "" : String(v);
}
function sheetHTML(ws, wb) {
  const span = {}, cover = new Set();
  for (const r of (ws.model.merges || [])) {
    const [a, b] = r.split(":"), A = ws.getCell(a), B = ws.getCell(b);
    span[A.address] = [B.row - A.row + 1, B.col - A.col + 1];
    for (let y = A.row; y <= B.row; y++) for (let x = A.col; x <= B.col; x++) if (y !== A.row || x !== A.col) cover.add(y + ":" + x);
  }
  const nc = ws.columnCount, nr = ws.rowCount, widths = [];
  for (let c = 1; c <= nc; c++) widths.push(Math.round((ws.getColumn(c).width || 9) * 7.2));
  const imgs = {};
  for (const im of (ws.getImages ? ws.getImages() : [])) {
    const md = wb.getImage(+im.imageId); if (!md) continue;
    const tl = im.range.tl, key = (Math.floor(tl.nativeRow != null ? tl.nativeRow : tl.row) + 1) + ":" + (Math.floor(tl.nativeCol != null ? tl.nativeCol : tl.col) + 1);
    let src = md.base64 ? (md.base64.startsWith("data:") ? md.base64 : "data:image/" + (md.extension || "jpeg") + ";base64," + md.base64) : null;
    if (!src && md.buffer) { src = URL.createObjectURL(new Blob([md.buffer], { type: "image/" + (md.extension || "jpeg") })); }
    if (src) (imgs[key] = imgs[key] || []).push(src);
  }
  const t = el("table"); const cg = el("colgroup"); widths.forEach(w => { const c = el("col"); c.style.width = w + "px"; cg.append(c); }); t.append(cg);
  t.style.width = widths.reduce((a, b) => a + b, 0) + "px";
  for (let r = 1; r <= nr; r++) {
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
      for (const src of (imgs[r + ":" + c] || [])) { const i = el("img"); i.src = src; i.alt = "Ảnh hiện trường"; td.textContent = ""; td.append(i); }
      tr.append(td);
    }
    t.append(tr);
  }
  return t;
}
let pvFit = true, pvFile = null;
function pvScale() {
  const s = $("pvBody").querySelector(".pvs"); if (!s) return;
  const t = s.querySelector("table"), W = $("pvBody").clientWidth - 20, w = t.offsetWidth;
  const k = pvFit ? Math.min(1, W / w) : 1;
  s.style.transform = "scale(" + k + ")"; s.style.width = w + "px"; s.style.height = t.offsetHeight + "px";
  s.parentElement.style.height = "";
  s.style.marginBottom = (t.offsetHeight * (k - 1)) + "px"; s.style.marginRight = (w * (k - 1)) + "px";
}
async function previewFile(m) {
  const blob = files[m.id]; if (!blob) { toast("File đã hết hạn trên máy. Bấm Cập nhật file để tạo lại."); return; }
  pvFile = m; $("pvName").textContent = m.name; $("pvBody").textContent = "Đang mở file…"; $("pvTabs").textContent = ""; $("pv").hidden = false;
  try {
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await blob.arrayBuffer());
    const show = ws => {
      $("pvBody").textContent = ""; const s = el("div", "pvs"); s.append(sheetHTML(ws, wb)); $("pvBody").append(s);
      $("pvTabs").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.textContent === ws.name));
      requestAnimationFrame(pvScale); $("pvBody").scrollTop = 0;
    };
    wb.worksheets.forEach(ws => { const b = el("button", null, ws.name); b.onclick = () => show(ws); $("pvTabs").append(b); });
    show(wb.worksheets[0]);
  } catch (e) { $("pvBody").textContent = "Không đọc được file: " + (e && e.message || "lỗi"); }
}
function closePreview() { $("pv").hidden = true; $("pvBody").textContent = ""; pvFile = null; }
async function openWithApp(m) {
  const blob = files[m.id]; if (!blob) return;
  if (!Cap) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.target = "_blank"; a.download = m.name; a.click(); return; }
  try {
    const uri = await writeNative(m, blob, "CACHE");
    const r = await Bubble.openFile({ path: uri, mime: XLSX });
    if (r && r.result === "none") { toast("Máy chưa có app đọc Excel. Đang mở bảng chia sẻ để chọn app khác."); await Share.share({ title: m.name, files: [uri], dialogTitle: "Mở nhật ký bằng" }); }
  } catch (e) { toast("Không mở được: " + (e && e.message || "lỗi")); }
}
function fileBubble(m) {''')
main=rep(main,'''  top.setAttribute("aria-label", "Tải về " + m.name);''','''  top.setAttribute("aria-label", "Xem " + m.name);''')
main=rep(main,'''  top.onclick = () => saveFile(m, top, "Tải về");''','''  top.onclick = () => previewFile(m);''')
main=rep(main,'$("aiBtn").onclick = aiMenu;','''$("aiBtn").onclick = aiMenu;
applyProf();
$("hdAv").onclick = () => { paintAv($("avBig")); $("avDel").hidden = !PROF.img; $("avSheet").classList.add("on"); };
$("avPick").onclick = () => $("avFile").click();
$("avFile").onchange = async () => { const f = $("avFile").files[0]; $("avFile").value = ""; if (!f) return;
  try { PROF.img = await squareImg(f); saveProf(); $("avSheet").classList.remove("on"); toast("Đã đổi ảnh đại diện."); } catch (e) { toast("Không đọc được ảnh này."); } };
$("avDel").onclick = () => { delete PROF.img; saveProf(); $("avSheet").classList.remove("on"); };
$("avClose").onclick = () => $("avSheet").classList.remove("on");
$("hdWho").onclick = () => { $("tiName").value = profName(); $("tiSub").value = profSub(); $("tiSheet").classList.add("on"); setTimeout(() => $("tiName").focus(), 50); };
$("tiSave").onclick = () => { const n = $("tiName").value.trim(); PROF.name = n || PROF_DEF.name; PROF.sub = $("tiSub").value.trim(); saveProf(); $("tiSheet").classList.remove("on"); };
$("tiReset").onclick = () => { delete PROF.name; delete PROF.sub; saveProf(); $("tiSheet").classList.remove("on"); };
$("tiClose").onclick = () => $("tiSheet").classList.remove("on");
$("pvBack").onclick = closePreview;
$("pvZoom").onclick = () => { pvFit = !pvFit; pvScale(); };
$("pvOpen").onclick = () => pvFile && openWithApp(pvFile);
$("pvFwd").onclick = () => pvFile && saveFile(pvFile, $("pvFwd"), "Chuyển tiếp");
window.addEventListener("resize", () => { if (!$("pv").hidden) pvScale(); });
window.nkBack = () => {
  if (!$("pv").hidden) { closePreview(); return true; }
  const sh = [...document.querySelectorAll(".sheet.on")].pop(); if (sh) { sh.classList.remove("on"); if (sh.id === "bubSheet" && typeof bubDone === "function") bubDone(); return true; }
  const mn = $("aiMenu"); if (mn) { mn.remove(); return true; }
  return false;
};
''')
main=rep(main,'if (role === "bot") row.append(el("div", "av", "NK"));','if (role === "bot") row.append(paintAv(el("div", "av", "NK")));')
main=rep(main,'w.append(el("div", "av", "NK"), el("b", null, "Dán báo cáo thi công từ Zalo"));','w.append(paintAv(el("div", "av", "NK")), el("b", null, "Dán báo cáo thi công từ Zalo"));')
