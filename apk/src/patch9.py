# APK 08/12: nút sổ xuống chọn AI trên header; màn hình chat chỉ hiện tin của người dùng và file kết quả;
# trạng thái/thông báo đi vào thanh trạng thái phía trên ô nhập hoặc toast. Bong bóng nổi chỉ bật khi đang chờ câu trả lời AI.
import re as _re
# --- welcome text (sửa câu bị lặp)
main=_re.sub(r'w\.append\(document\.createTextNode\("Dán tin nhắn của nhà thầu[^"]*"\)\);','w.append(document.createTextNode("Chọn AI ở nút phía trên, dán báo cáo của nhà thầu vào đây rồi gửi. App mở app AI với lệnh soạn sẵn; AI trả lời xong bấm Sao chép và chạm bong bóng nổi để quay lại. Gửi ảnh hiện trường là có file nhật ký Excel."));',main,count=1)
assert 'Chọn AI ở nút phía trên' in main
# --- chat chỉ hiện tin người dùng + file
main=rep(main,'  for (const m of S.msgs) {\n    const day = dayISO(m.t);','  for (const m of S.msgs) {\n    if (m.role === "bot" && m.kind !== "file") continue;\n    const day = dayISO(m.t);')
# bot text -> toast, không lưu vào chat
main=rep(main,'function push(m) { m.id','function push(m) { if (m.role === "bot" && m.kind === "text") { toast(m.text); return m; } m.id')
main=rep(main,'function bubble(role, node) {','''let toastT = null;
function toast(text, ms) {
  let t = document.getElementById("toast");
  if (!t) { t = el("div", "toast"); t.id = "toast"; t.setAttribute("role", "status"); document.body.append(t); t.onclick = () => t.classList.remove("on"); }
  t.textContent = text; t.classList.add("on");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), ms || Math.min(9000, 3500 + text.length * 40));
}
function bubble(role, node) {''')
# --- thanh trạng thái + chờ ảnh (nằm trong khung phía trên ô nhập)
main=rep(main,'function renderTray() {\n  tray.textContent = "";','''function renderTray() {
  tray.textContent = "";
  const busyM = S.msgs.filter(m => m.kind === "typing").pop();
  if (busyM) { const s = el("div", "stbar"); const d = el("div", "typing"); d.append(el("i"), el("i"), el("i")); s.append(d, el("span", null, busyM.text || "Đang xử lý…")); tray.append(s); }
  else if (S.awaitClip && Date.now() - S.awaitClip < 3600e3) {
    const s = el("div", "stbar wait"); s.append(el("span", null, "Đang chờ câu trả lời từ " + AIAPPS[AI.app || "gemini"].name + " · sao chép câu trả lời rồi quay lại"));
    const v = el("button", "trb", "Dán"); v.onclick = pasteResult; const x = el("button", "trb o", "Hủy"); x.onclick = () => { S.awaitClip = 0; save(); setWanted(false); render(); };
    s.append(v, x); tray.append(s);
  }
  if (S.waitPhotos && S.cur) {
    const s = el("div", "stbar ok"); s.append(el("span", null, "✓ Đã có kết quả AI ngày " + vnDate(S.cur.ngay) + ". Gửi ảnh để xuất file."));
    const a = el("button", "trb", "Gửi ảnh"); a.onclick = () => $("file").click();
    const x = el("button", "trb o", "Không ảnh"); x.onclick = () => { const c = S.msgs.find(k => k.id === S.waitPhotos); S.waitPhotos = null; save(); if (c) exportFile(c); else render(); };
    s.append(a, x); tray.append(s);
  }''')
# --- dán thủ công
main=rep(main,'let clipBusy = false;','''async function pasteResult() {
  try { const t = await readClip(); if (!t || !looksJSON(t)) { toast("Bộ nhớ tạm chưa có câu trả lời của AI. Trong app AI hãy bấm Sao chép ở cuối câu trả lời."); return; }
    S.lastClip = t; S.awaitClip = 0; save(); setWanted(false); handleResult(t);
  } catch (e) { toast("Không đọc được bộ nhớ tạm. Hãy dán câu trả lời vào ô tin nhắn rồi gửi."); msg.focus(); }
}
async function setWanted(w) { if (Bubble && Bubble.setWanted) { try { await Bubble.setWanted({ wanted: !!w }); } catch (e) {} } }
let clipBusy = false;''')
main=rep(main,'''      S.lastClip = t; S.awaitClip = 0; save();
      push({ role: "me", kind: "text", text: "📋 Câu trả lời của AI (" + t.length + " ký tự)" });
      handleResult(t);''','''      S.lastClip = t; S.awaitClip = 0; save(); setWanted(false);
      handleResult(t);''')
main=rep(main,'document.addEventListener("visibilitychange", () => setTimeout(checkClip, 400));\nwindow.addEventListener("focus", () => setTimeout(checkClip, 400));','''const clipSoon = () => { for (const ms of [350, 900, 1800, 3500]) setTimeout(checkClip, ms); };
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { clipSoon(); render(); } });
window.addEventListener("focus", clipSoon);
if (Cap && Cap.Plugins && Cap.Plugins.App) { try { Cap.Plugins.App.addListener("resume", clipSoon); } catch (e) {} }''')
# kết quả dán vào ô tin nhắn: không hiện JSON trong chat
main=rep(main,'  if (looksJSON(t)) { push({ role: "me", kind: "text", text: t.length > 400 ? "📋 Kết quả AI (" + t.length + " ký tự)" : t }); handleResult(t); return; }','  if (looksJSON(t)) { S.awaitClip = 0; save(); setWanted(false); handleResult(t); return; }')
# handleResult: thông báo bằng toast
main=rep(main,'  else { S.waitPhotos = cm.id; save(); render(); }\n}','  else { S.waitPhotos = cm.id; save(); render(); toast("Đã nhận kết quả AI ngày " + vnDate(data.ngay) + ". Gửi ảnh hiện trường để xuất file."); }\n  if (q) setTimeout(() => toast("AI ghi chú: " + q, 9000), 2500);\n}')
# --- gửi báo cáo: mở thẳng app AI đã chọn, không hiện gì trong chat
main=rep(main,'    push({ role: "bot", kind: "prompt", prompt, dev: true }); return;','    openAIApp({ prompt }, AI.app || "gemini", t => toast(t)); return;')
main=rep(main,'''  S.awaitClip = Date.now(); try { await copyText(m.prompt); } catch (e) {}
  S.clipBefore = m.prompt; save();
  await ensureBubble();''','''  S.awaitClip = Date.now(); S.waitPhotos = null; try { await copyText(m.prompt); } catch (e) {}
  S.clipBefore = m.prompt; save(); render();
  await ensureBubble(); await setWanted(true);''')
main=rep(main,'''      if (r.result === "missing") { set("Máy chưa cài app " + a.name + ", đang mở bản web"); window.open(a.web, "_blank"); return; }
      set(r.result === "shared" ? "Đã đưa lệnh sang " + a.name + " · bấm gửi trong app AI" : "Đã mở " + a.name + " · nhấn giữ ô nhập → Dán");
    } else { window.open(a.web, "_blank"); set("Đã chép lệnh và mở " + a.name); }''','''      if (r.result === "missing") { set("Máy chưa cài app " + a.name + ". Đang mở " + a.name + " trên trình duyệt, lệnh đã chép sẵn: dán vào rồi gửi."); await Bubble.openUrl({ url: a.web }); return; }
      set(r.result === "shared" ? "Đã đưa lệnh sang " + a.name + ". Bấm gửi trong " + a.name + ", xong bấm Sao chép rồi chạm bong bóng để quay lại." : "Đã mở " + a.name + ". Nhấn giữ ô nhập → Dán → gửi. Xong bấm Sao chép rồi chạm bong bóng để quay lại.");
    } else { window.open(a.web, "_blank"); set("Đã chép lệnh và mở " + a.name); }''')
main=rep(main,'''    if (st.granted) { if (AI.bubble !== false) await Bubble.setEnabled({ enabled: true }); return; }''','''    if (st.granted) { await Bubble.setEnabled({ enabled: AI.bubble !== false }); return; }''')
# --- nút sổ xuống chọn AI
main=rep(main,'$("aiBtn").onclick = () => openAI();','''function aiMenu() {
  let mnu = $("aiMenu");
  if (mnu) { mnu.remove(); return; }
  mnu = el("div", "aimenu"); mnu.id = "aiMenu"; mnu.setAttribute("role", "menu");
  const keyMode = useKeyAI();
  for (const [id, a] of Object.entries(AIAPPS)) {
    const it = el("button", "aimi" + (!keyMode && (AI.app || "gemini") === id ? " on" : "")); it.setAttribute("role", "menuitemradio");
    const ic = el("span", "aic " + id); ic.innerHTML = a.svg;
    it.append(ic, el("span", "aimt", a.name), el("span", "aimc", !keyMode && (AI.app || "gemini") === id ? "✓" : ""));
    it.onclick = () => { AI.p = "device"; AI.app = id; saveAI(); aiLabel(); mnu.remove(); toast("Đã chọn " + a.name + ". Dán báo cáo rồi gửi."); };
    mnu.append(it);
  }
  mnu.append(el("div", "aimd"));
  const k = el("button", "aimi" + (keyMode ? " on" : "")); k.append(el("span", "aic key", "🔑"), el("span", "aimt", keyMode ? AIS[AI.p].name + " (tự đọc bằng khóa)" : "Tự đọc bằng khóa API…"), el("span", "aimc", keyMode ? "✓" : ""));
  k.onclick = () => { mnu.remove(); aiPick = ""; openAI(); }; mnu.append(k);
  if (Bubble) {
    const b = el("label", "aimi"); const cb = el("input"); cb.type = "checkbox"; cb.checked = AI.bubble !== false;
    cb.onchange = async () => { AI.bubble = cb.checked; saveAI(); if (cb.checked) { const st = await Bubble.status(); if (!st.granted) await Bubble.requestPermission(); } await Bubble.setEnabled({ enabled: cb.checked }); };
    b.append(cb, el("span", "aimt", "Bong bóng chat nổi"));
    mnu.append(b);
  }
  document.body.append(mnu);
  setTimeout(() => document.addEventListener("click", function off(e) { if (!mnu.contains(e.target) && e.target !== $("aiBtn")) { mnu.remove(); document.removeEventListener("click", off); } }), 0);
}
$("aiBtn").onclick = aiMenu;''')
main=rep(main,'function aiLabel() { $("aiBtn").textContent = AI.p && AI.p !== "device" && AI.keys[AI.p] ? AIS[AI.p].name : "AI máy"; }','function aiLabel() { $("aiBtn").textContent = (AI.p && AI.p !== "device" && AI.keys[AI.p] ? AIS[AI.p].name : (AIAPPS[AI.app || "gemini"] || AIAPPS.gemini).name) + " ▾"; }')
# bỏ ô bong bóng trùng trong bảng khóa API; bảng chỉ còn chế độ khóa
body=rep(body,'  <label class="bubt"><input type="checkbox" id="bubOn"> Bong bóng chat nổi (chạm để quay lại app từ app AI)</label>','  <label class="bubt" hidden><input type="checkbox" id="bubOn"></label>')
main=rep(main,'$("bubOn").parentElement.hidden = !Bubble;','')
main=rep(main,'  if (aiPick === "device") { AI.p = "device"; saveAI(); aiLabel(); aiPick = ""; $("aiSheet").classList.remove("on"); return; }','  if (aiPick === "device") { AI.p = "device"; saveAI(); aiLabel(); aiPick = ""; $("aiSheet").classList.remove("on"); toast("Đã chuyển về dùng app AI trên máy."); return; }')
head=rep(head,'</style>','''.toast{position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top) + 66px);z-index:60;background:rgba(28,32,38,.94);color:#fff;border-radius:12px;padding:11px 14px;font-size:14px;line-height:1.45;box-shadow:0 6px 20px rgba(0,0,0,.25);opacity:0;transform:translateY(-8px);transition:.2s;pointer-events:none}
.toast.on{opacity:1;transform:none;pointer-events:auto}
.stbar{display:flex;align-items:center;gap:8px;padding:8px 12px;font-size:13.5px;color:var(--ink);border-bottom:1px solid var(--line)}
.stbar span{flex:1;min-width:0}.stbar.ok{background:light-dark(#eaf7ef,#132a1c)}.stbar.wait{background:light-dark(#eef5ff,#13233a)}
.stbar .typing{flex:none}.trb.o{background:none;color:var(--blue);border:1px solid var(--blue)}
.aib{max-width:130px}
.aimenu{position:fixed;top:calc(env(safe-area-inset-top) + 56px);right:10px;z-index:40;background:var(--bar);color:var(--ink);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.25);padding:6px;min-width:250px;border:1px solid var(--line)}
.aimi{display:flex;align-items:center;gap:12px;width:100%;border:0;background:none;color:inherit;font:15px Roboto,sans-serif;padding:9px 10px;border-radius:10px;cursor:pointer;text-align:left}
.aimi:active,.aimi.on{background:light-dark(#eef5ff,#13233a)}.aimi .aic{width:32px;height:32px;border-radius:9px}.aimi .aic svg{width:20px;height:20px}
.aimt{flex:1}.aimc{color:var(--blue);font-weight:700}.aimd{height:1px;background:var(--line);margin:4px 6px}
.aic.key{background:light-dark(#eef1f5,#2a2f36);font-size:16px}.aimi input{width:18px;height:18px;margin:0 7px;accent-color:var(--blue)}
</style>''')
body=rep(body,'<li>Hằng ngày: dán báo cáo nhà thầu vào ô <b>Tin nhắn</b> rồi bấm gửi. Chọn biểu tượng <b>Gemini</b>, <b>Claude</b> hoặc <b>ChatGPT</b>: app chép sẵn lệnh và mở app AI trên máy. Bấm gửi trong app AI, AI trả lời xong bấm <b>Sao chép</b>, chạm <b>bong bóng nổi</b> để quay lại. App tự nhận kết quả JSON.</li>','<li>Chọn AI ở nút sổ xuống trên cùng (Gemini, Claude, ChatGPT). Dán báo cáo nhà thầu vào ô <b>Tin nhắn</b> rồi gửi: app mở app AI với lệnh soạn sẵn. Bấm gửi trong app AI, trả lời xong bấm <b>Sao chép</b>, chạm <b>bong bóng nổi</b> để quay lại. App tự nhận kết quả.</li>')
main=rep(main,'    push({ id, role: "bot", kind: "file",','    { const tt = document.getElementById("toast"); if (tt) tt.classList.remove("on"); }\n    push({ id, role: "bot", kind: "file",')
