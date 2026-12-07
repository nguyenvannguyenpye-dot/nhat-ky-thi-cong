# APK: chế độ "AI trên điện thoại" (mặc định, không cần khóa): gửi báo cáo -> tự mở bảng chia sẻ sang app Gemini/ChatGPT/Claude
# -> người dùng sao chép câu trả lời -> quay lại app, app tự đọc bộ nhớ tạm và xuất Excel.
main=rep(main,'const AIS = {\n  gemini:','const AIS = {\n  device: { name: "AI trên máy", sub: "Dùng app Gemini, ChatGPT hoặc Claude có sẵn trên điện thoại · không cần khóa", get: "" },\n  gemini:')
main=rep(main,'function aiLabel() { $("aiBtn").textContent = AI.p && AI.keys[AI.p] ? AIS[AI.p].name : "Chọn AI"; }','function aiLabel() { $("aiBtn").textContent = AI.p && AI.p !== "device" && AI.keys[AI.p] ? AIS[AI.p].name : "AI máy"; }\nconst useKeyAI = () => AI.p && AI.p !== "device" && AI.keys[AI.p];')
main=rep(main,'  aiPick = AI.p || "gemini";','  aiPick = aiPick || AI.p || "device";')
main=rep(main,'    r.onchange = () => { aiPick = id; openAI(); };','    r.onchange = () => { aiPick = id; openAI(); };\n    if (id === "device") l.classList.add("dev");')
main=rep(main,'  const n = $("aiNote"); n.className = "ain"; n.textContent = note || "";','  const dev = aiPick === "device"; $("aiKey").parentElement.hidden = dev; $("aiGet").hidden = dev; $("aiSave").textContent = dev ? "Dùng AI trên máy" : "Lưu và thử";\n  const n = $("aiNote"); n.className = "ain"; n.textContent = note || (dev ? "Gửi báo cáo xong, app mở bảng chia sẻ: chọn Gemini, ChatGPT hoặc Claude, bấm gửi trong app AI, bấm Sao chép câu trả lời rồi quay lại đây. App tự tạo file." : "");')
main=rep(main,'$("aiClose").onclick = () => $("aiSheet").classList.remove("on");','$("aiClose").onclick = () => { aiPick = ""; $("aiSheet").classList.remove("on"); };')
main=rep(main,'  const key = cleanKey($("aiKey").value), n = $("aiNote"), b = $("aiSave");','  if (aiPick === "device") { AI.p = "device"; saveAI(); aiLabel(); aiPick = ""; $("aiSheet").classList.remove("on"); return; }\n  const key = cleanKey($("aiKey").value), n = $("aiNote"), b = $("aiSave");')
main=rep(main,'    setTimeout(() => $("aiSheet").classList.remove("on"), 1200);','    setTimeout(() => { aiPick = ""; $("aiSheet").classList.remove("on"); }, 1200);')
main=rep(main,'  if (!AI.p || !AI.keys[AI.p]) { push({ role: "bot", kind: "text", text: "Bạn chưa chọn AI. Bấm nút “Chọn AI” ở trên để app tự đọc báo cáo. Tạm thời có thể gửi lệnh dưới đây sang AI bằng tay." }); push({ role: "bot", kind: "prompt", prompt }); openAI(); return; }','  if (!useKeyAI()) { const pm = push({ role: "bot", kind: "prompt", prompt, dev: true }); shareToAI(pm); return; }')
# prompt bubble: wording + share helper + auto paste on return
main=rep(main,'''  b.append(el("b", null, "Lệnh cho AI (làm bằng tay)"));
  b.append(el("p", null, "1. Bấm “Gửi sang AI” và chọn ChatGPT, Gemini hoặc Claude (hoặc Sao chép rồi dán vào AI)."));
  b.append(el("p", null, "2. Sao chép khối mã AI trả về, quay lại đây bấm “Dán kết quả”."));''','''  b.append(el("b", null, m.dev ? "Đang nhờ AI trên máy đọc báo cáo" : "Lệnh cho AI (làm bằng tay)"));
  b.append(el("p", null, "1. Chọn Gemini, ChatGPT hoặc Claude trong bảng chia sẻ rồi bấm gửi trong app AI."));
  b.append(el("p", null, "2. Bấm Sao chép câu trả lời của AI rồi quay lại đây. App tự tạo file Excel."));''')
main=rep(main,'''  s.onclick = async () => {
    try {
      if (Share) await Share.share({ text: m.prompt, dialogTitle: "Gửi lệnh sang AI" });
      else if (navigator.share) await navigator.share({ text: m.prompt });
      else { await copyText(m.prompt); set("Đã sao chép"); return; }
      set("Đã gửi sang AI");
    } catch (e) { if (!/cancel|abort/i.test(String(e && (e.message || e.name)))) { try { await copyText(m.prompt); set("Đã sao chép, hãy dán vào AI"); } catch (x) { set("Không gửi được"); } } }
  };''','''  s.onclick = () => shareToAI(m);''')
main=rep(main,'function promptBubble(m) {','''async function shareToAI(m) {
  const set = t => { m.status = t; save(); render(); };
  S.awaitClip = Date.now(); save();
  try { const cur = await readClip(); S.clipBefore = cur || ""; save(); } catch (e) {}
  try {
    if (Share) await Share.share({ text: m.prompt, dialogTitle: "Chọn app AI: Gemini, ChatGPT hoặc Claude" });
    else if (navigator.share) await navigator.share({ text: m.prompt });
    else { await copyText(m.prompt); set("Đã sao chép lệnh, hãy dán vào app AI"); return; }
    set("Đã gửi sang AI · chờ bạn sao chép câu trả lời");
  } catch (e) {
    if (/cancel|abort/i.test(String(e && (e.message || e.name)))) { set("Đã đóng bảng chia sẻ"); return; }
    try { await copyText(m.prompt); set("Đã sao chép lệnh, hãy dán vào app AI"); } catch (x) { set("Không gửi được"); }
  }
}
let clipBusy = false;
async function checkClip() {
  if (clipBusy || !S.awaitClip || Date.now() - S.awaitClip > 3600e3 || document.visibilityState !== "visible") return;
  clipBusy = true;
  try {
    const t = await readClip();
    if (t && t !== S.clipBefore && t !== S.lastClip && looksJSON(t)) {
      S.lastClip = t; S.awaitClip = 0; save();
      push({ role: "me", kind: "text", text: "📋 Câu trả lời của AI (" + t.length + " ký tự)" });
      handleResult(t);
    }
  } catch (e) {} finally { clipBusy = false; }
}
document.addEventListener("visibilitychange", () => setTimeout(checkClip, 400));
window.addEventListener("focus", () => setTimeout(checkClip, 400));
function promptBubble(m) {''')
body=rep(body,'<li>Lần đầu: bấm nút <b>Chọn AI</b> ở trên, chọn Gemini (khuyên dùng), Groq hoặc OpenRouter, bấm <b>Lấy khóa miễn phí</b>, sao chép khóa rồi dán vào, bấm <b>Lưu và thử</b>.</li>\n    <li>Hằng ngày: dán báo cáo nhà thầu vào ô <b>Tin nhắn</b>, thêm ảnh, bấm gửi. App tự nhờ AI đọc và gửi lại file Excel.</li>\n    <li>Nếu AI lỗi hoặc hết lượt miễn phí, app hiện lệnh để bạn gửi tay sang AI khác rồi bấm <b>Dán kết quả</b>.</li>','<li>Dán báo cáo nhà thầu vào ô <b>Tin nhắn</b>, thêm ảnh, bấm gửi.</li>\n    <li>App mở bảng chia sẻ: chọn <b>Gemini, ChatGPT hoặc Claude</b> (app có sẵn trên máy), bấm gửi trong app AI.</li>\n    <li>AI trả lời xong, bấm <b>Sao chép</b> câu trả lời rồi quay lại app. App tự tạo file Excel (không được thì bấm <b>Dán kết quả</b>).</li>\n    <li>Muốn bỏ luôn bước chuyển app: bấm nút <b>AI trên máy</b> ở trên, chọn Gemini/Groq/OpenRouter và dán khóa miễn phí một lần, sau đó app tự đọc ngầm.</li>')
main=rep(main,'App tự nhờ AI bạn đã chọn (nút “Chọn AI” ở trên) đọc báo cáo, điền mẫu, gán ảnh và gửi lại file Excel.','App chuyển báo cáo sang app AI trên máy (Gemini, ChatGPT, Claude), bạn sao chép câu trả lời rồi quay lại, app tự điền mẫu, gán ảnh và gửi file Excel.')
