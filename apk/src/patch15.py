# patch15 (09/12/2026): logo mới (sổ "Nhật ký" + bút lông), tab "Báo cáo tuần":
# thư viện nhật ký (IndexedDB nk-lib), nhập file nhật ký từ máy, nhập file tiến độ, chọn ngày và xuất báo cáo tuần mẫu navy 4 sheet.
WEEKLY = open(A + 'weekly.js', encoding='utf-8').read()

head = rep(head, '<script src="exceljs.min.js"></script>', '<script src="exceljs.min.js"></script><script src="jszip.min.js"></script>')
head = rep(head, '</style>', '''.av.logo{background:url(logo.jpg) center/cover!important;color:transparent!important}
.tabs button{font-size:14px;padding:10px 4px}
.wkbar{display:flex;align-items:center;gap:8px;margin:10px 0 6px}
.wkbar button{width:40px;height:40px;border-radius:50%;border:1px solid var(--line);background:var(--bg);color:var(--ink);font-size:22px;cursor:pointer;flex:none}
.wkbar div{flex:1;text-align:center;display:flex;flex-direction:column}.wkbar b{font-size:17px;color:#1D4971}.wkbar small{color:var(--mute);font-size:13px}
.pjcard label.wkd{display:flex;flex-direction:row;align-items:center;gap:10px;padding:9px 2px;margin:0;border-top:1px solid var(--line);color:var(--ink);font-size:14px}
.wkd input{width:20px;height:20px;accent-color:var(--blue);flex:none}
.wkd .wl{flex:1;min-width:0;display:flex;flex-direction:column}.wkd .wl b{font-size:14.5px;font-weight:500}
.wkd .wl span{font-size:12.5px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wkd.no .wl b{color:var(--mute);font-weight:400}
.wkd .lk{border:0;background:none;color:var(--blue);font:500 13px Roboto,sans-serif;padding:6px 4px;cursor:pointer}
.wktag{display:inline-block;font-size:11px;border-radius:8px;padding:0 6px;margin-left:6px;background:light-dark(#e8f0fe,#1b2a44);color:var(--blue);vertical-align:1px}
.wkgo{width:100%;min-height:48px;font-size:16px;margin:4px 0 8px}
.tdinfo{font-size:14px;margin:8px 0 2px;line-height:1.45}.tdinfo small{color:var(--mute);font-size:12.5px}
.wkrow{display:flex;gap:8px}.wkrow .pjadd{flex:1}
.pjadd.del{border-color:var(--line);color:var(--mute);flex:0 0 auto!important;width:auto}
</style>''')

body = rep(body, '<button id="tabProj" role="tab" aria-selected="false">Thông tin dự án</button></nav>',
  '<button id="tabWeek" role="tab" aria-selected="false">Báo cáo tuần</button><button id="tabProj" role="tab" aria-selected="false">Dự án</button></nav>\n'
  '''<section id="week" class="proj" hidden>
  <div class="pjcard"><h4>Chọn tuần và nhật ký</h4>
    <div class="wkbar"><button id="wkPrev" type="button" aria-label="Tuần trước">‹</button><div><b id="wkTitle">Tuần</b><small id="wkRange"></small></div><button id="wkNext" type="button" aria-label="Tuần sau">›</button></div>
    <div id="wkDays"></div>
    <button class="pjadd" id="wkImport" type="button">+ Nhập file nhật ký từ máy (chọn được nhiều file)</button>
    <input type="file" id="wkFile" multiple hidden accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/octet-stream">
  </div>
  <div class="pjcard"><h4>File tiến độ</h4>
    <div class="tdinfo" id="tdInfo">Chưa nhập file tiến độ.</div>
    <div class="wkrow"><button class="pjadd" id="tdImport" type="button">Nhập file tiến độ (.xlsx)</button><button class="pjadd del" id="tdDel" type="button" hidden>Bỏ file</button></div>
    <input type="file" id="tdFile" hidden accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/octet-stream">
  </div>
  <button class="btn wkgo" id="wkGo" type="button">Xuất báo cáo tuần</button>
  <p class="pjnote">Nhật ký do app xuất được lưu sẵn ở đây (kể cả sau khi bấm "+ báo cáo mới"). File tiến độ dùng mẫu "Tiến độ thi công" (sheet Tiến độ) hoặc "BAI XEP PROJECT OS" (sheet 03_GIÁM SÁT HIỆN TRƯỜNG). Báo cáo tuần có 4 sheet: Tổng quan, Tiến độ, An toàn - Kế hoạch, Hình ảnh; file hiện trong tab Nhật ký để mở, tải về hoặc chuyển tiếp.</p>
</section>''')

# logo mặc định cho ảnh đại diện
main = rep(main, 'function paintAv(e) { if (!e) return e; if (PROF.img) { e.classList.add("img"); e.style.background = `url(${PROF.img})`; } else { e.classList.remove("img"); e.style.background = ""; } e.textContent = initials(); return e; }',
  'function paintAv(e) { if (!e) return e; if (PROF.img) { e.classList.add("img"); e.classList.remove("logo"); e.style.background = `url(${PROF.img})`; } else { e.classList.remove("img"); e.classList.add("logo"); e.style.background = ""; } e.textContent = initials(); return e; }')

# file nhật ký xuất ra cũng lưu vào thư viện
main = rep(main, '    files[id] = blob; await idbPut(id, { file: blob });\n    m.exported = true;',
  '    files[id] = blob; await idbPut(id, { file: blob });\n    try { await libSaveDiary(m.data, fileName(m.data), blob, "app"); } catch (e) {}\n    m.exported = true;')

# 3 tab
main = rep(main, '''function setTab(t) {
  const pj = t === "proj";
  $("tabLog").classList.toggle("on", !pj); $("tabProj").classList.toggle("on", pj);
  $("tabLog").setAttribute("aria-selected", String(!pj)); $("tabProj").setAttribute("aria-selected", String(pj));
  $("proj").hidden = !pj; document.querySelector(".app").classList.toggle("pjmode", pj);
  if (pj) { pjFill(); $("proj").scrollTop = 0; } else render();
}
$("tabLog").onclick = () => setTab("log"); $("tabProj").onclick = () => setTab("proj");''', '''function setTab(t) {
  for (const [k, b] of [["log", "tabLog"], ["week", "tabWeek"], ["proj", "tabProj"]]) { $(b).classList.toggle("on", t === k); $(b).setAttribute("aria-selected", String(t === k)); }
  $("proj").hidden = t !== "proj"; $("week").hidden = t !== "week"; document.querySelector(".app").classList.toggle("pjmode", t !== "log");
  if (t === "proj") { pjFill(); $("proj").scrollTop = 0; } else if (t === "week") { wkShow(); $("week").scrollTop = 0; } else render();
}
$("tabLog").onclick = () => setTab("log"); $("tabProj").onclick = () => setTab("proj"); $("tabWeek").onclick = () => setTab("week");''')
main = rep(main, '  if (!$("proj").hidden && $("pv").hidden && !document.querySelector(".sheet.on")) { setTab("log"); return true; }',
  '  if ((!$("proj").hidden || !$("week").hidden) && $("pv").hidden && !document.querySelector(".sheet.on")) { setTab("log"); return true; }')

WEEK_UI = r'''
// ---- tab Báo cáo tuần
let wkMon = null, wkSel = {}, wkBusy = false;
async function tdLoad() { const P = await LIB.kvGet("tiendo"); return P || null; }
async function tdPaint() {
  const P = await tdLoad(), box = $("tdInfo"); box.textContent = "";
  if (!P) { box.append("Chưa nhập file tiến độ. Không có file này, báo cáo tuần vẫn xuất được nhưng thiếu tiến độ lũy kế, công tác chậm và kế hoạch tuần tới."); $("tdDel").hidden = true; $("tdImport").textContent = "Nhập file tiến độ (.xlsx)"; return; }
  const hms = P.rows.filter(r => r.top).map(r => r.hm), n = P.rows.filter(r => !r.top && !r.nhom).length;
  box.append(el("b", null, "📊 " + P.name), el("br"), el("small", null, `${P.kind} · ${n} công tác · ${hms.join(", ")} · nhập lúc ${P.at}`));
  $("tdDel").hidden = false; $("tdImport").textContent = "Nhập file khác";
}
async function wkShow() {
  if (!wkMon) {
    const all = await LIB.all(); const cur = mondayOf(todayISO());
    wkMon = all.some(e => e.date >= cur) || !all.length ? cur : mondayOf(all.map(e => e.date).sort().pop());
  }
  const sun = addD(wkMon, 6), [y, w] = isoWeek(wkMon);
  $("wkTitle").textContent = `Tuần ${w}/${y}`; $("wkRange").textContent = `${dm(wkMon)} – ${vnDate(sun)} (T2 – CN)`;
  const box = $("wkDays"); box.textContent = "";
  const all = await LIB.all(); const by = {}; for (const e of all) by[e.date] = e;
  for (let i = 0; i < 7; i++) {
    const iso = addD(wkMon, i), e = by[iso], row = el("label", "wkd" + (e ? "" : " no"));
    const cb = el("input"); cb.type = "checkbox"; cb.disabled = !e; cb.checked = !!e && wkSel[iso] !== false; cb.dataset.d = iso;
    cb.onchange = () => { wkSel[iso] = cb.checked; };
    const lb = el("div", "wl"), t = el("b", null, WD[utc(iso).getUTCDay()] + " " + vnDate(iso));
    if (e) t.append(el("span", "wktag", e.src === "import" ? "nhập từ máy" : "app"));
    lb.append(t, el("span", null, e ? e.name : "Chưa có nhật ký"));
    row.append(cb, lb);
    if (e) { const v = el("button", "lk", "Xem"); v.type = "button"; v.onclick = ev => { ev.preventDefault(); const id = "lib-" + iso; files[id] = e.blob; previewFile({ id, name: e.name, size: e.blob.size }); }; row.append(v); }
    box.append(row);
  }
  tdPaint();
}
$("wkPrev").onclick = () => { wkMon = addD(wkMon, -7); wkShow(); };
$("wkNext").onclick = () => { wkMon = addD(wkMon, 7); wkShow(); };
$("wkImport").onclick = () => $("wkFile").click();
$("wkFile").onchange = async () => {
  const fs = [...$("wkFile").files]; $("wkFile").value = ""; if (!fs.length) return;
  let ok = 0, bad = [], last = null; toast("Đang đọc " + fs.length + " file…");
  for (const f of fs) {
    try { const fb = await fixXlsx(new Blob([await f.arrayBuffer()], { type: XLSX })); const d = await parseDiaryBlob(fb, f.name); if (!d.ngay) throw 0; await libSaveDiary(d, f.name, fb, "import"); ok++; if (!last || d.ngay > last) last = d.ngay; }
    catch (e) { bad.push(f.name); }
  }
  if (last) wkMon = mondayOf(last);
  await wkShow();
  toast((ok ? `Đã nhập ${ok} nhật ký.` : "") + (bad.length ? ` Không đọc được ngày trong: ${bad.join(", ")}.` : ""), 4000);
};
$("tdImport").onclick = () => $("tdFile").click();
$("tdFile").onchange = async () => {
  const f = $("tdFile").files[0]; $("tdFile").value = ""; if (!f) return;
  toast("Đang đọc file tiến độ…");
  try { const P = await parseProgress(await fixXlsx(f), f.name); const d = new Date(); P.at = `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; await LIB.kvPut("tiendo", P); await tdPaint(); toast(`Đã nhập file tiến độ: ${P.rows.filter(r => !r.top && !r.nhom).length} công tác.`); }
  catch (e) { toast((e && e.message) || "Không đọc được file tiến độ.", 5000); }
};
$("tdDel").onclick = async () => { await LIB.kvDel("tiendo"); tdPaint(); toast("Đã bỏ file tiến độ."); };
$("wkGo").onclick = async () => {
  if (wkBusy) return;
  const keys = [...document.querySelectorAll("#wkDays input:checked")].map(c => c.dataset.d);
  if (!keys.length) { toast("Tuần này chưa có nhật ký nào được chọn. Nhập file nhật ký hoặc chọn tuần khác."); return; }
  wkBusy = true; const b = $("wkGo"); b.disabled = true; b.textContent = "Đang lập báo cáo tuần…";
  try {
    const r = await makeWeekly(wkMon, keys, await tdLoad());
    const id = "f" + Date.now() + Math.random().toString(36).slice(2, 6);
    files[id] = r.blob; await idbPut(id, { file: r.blob });
    setTab("log");
    push({ id, role: "bot", kind: "file", name: r.name, size: r.blob.size, photos: 0, weekly: true });
  } catch (e) { toast("Không lập được báo cáo tuần: " + (e && e.message || "lỗi"), 5000); }
  finally { wkBusy = false; b.disabled = false; b.textContent = "Xuất báo cáo tuần"; }
};
// đưa các file nhật ký đã có trong chat vào thư viện (lần đầu sau khi cập nhật)
async function libMigrate() {
  for (const m of S.msgs) {
    if (m.kind !== "file" || !files[m.id]) continue;
    const g = /Nhat-ky-thi-cong_(\d{2})-(\d{2})-(\d{4})/.exec(m.name || ""); if (!g) continue;
    const iso = `${g[3]}-${g[2]}-${g[1]}`; if (await LIB.get(iso)) continue;
    try { const d = await parseDiaryBlob(files[m.id], m.name); d.ngay = d.ngay || iso; await libSaveDiary(d, m.name, files[m.id], "app"); } catch (e) {}
  }
}
window.NKW = { fixXlsx, LIB, parseDiaryBlob, parseProgress, makeWeekly, libSaveDiary, mondayOf, isoWeek, wkShow, setTab, get wkMon() { return wkMon; }, set wkMon(v) { wkMon = v; } };
'''
main = rep(main, 'window.PJtab = setTab;', 'window.PJtab = setTab;\n' + WEEKLY + WEEK_UI)
main = rep(main, '  S.photoIds = S.photoIds.filter(id => photos[id]); render();\n});',
  '  S.photoIds = S.photoIds.filter(id => photos[id]); render();\n  libMigrate();\n});')

# hướng dẫn: thêm phần báo cáo tuần
body = rep(body, '<h4>Mẹo</h4>', '''<h4>Báo cáo tuần</h4>
  <ol><li>Mở tab <b>Báo cáo tuần</b>. Nhật ký app đã xuất có sẵn theo ngày; nhật ký lập trên máy tính thì bấm <b>+ Nhập file nhật ký từ máy</b>.</li>
  <li>Bấm <b>Nhập file tiến độ</b> và chọn file Tiến độ thi công (hoặc BAI XEP PROJECT OS). Chỉ cần nhập lại khi file có số liệu mới.</li>
  <li>Dùng ‹ › chọn tuần, bỏ dấu tích ngày không muốn đưa vào, rồi bấm <b>Xuất báo cáo tuần</b>. File hiện trong tab Nhật ký.</li></ol>
  <h4>Mẹo</h4>''')
# tin file báo cáo tuần: không có nút "Thêm ảnh"
main = rep(main, '  if (m.photos !== undefined) { const e = el("button", "lk", m.photos ?', '  if (m.photos !== undefined && !m.weekly) { const e = el("button", "lk", m.photos ?')
