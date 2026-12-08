# APK: không dùng API làm mặc định. Bong bóng lệnh có 3 nút Gemini / Claude / ChatGPT mở thẳng app AI trên máy
# (đưa sẵn lệnh vào app AI, đồng thời chép vào bộ nhớ tạm). Bong bóng chat nổi (plugin Bubble) để quay lại app.
main=rep(main,'''    if (AI.p === "device") { const pm = push({ role: "bot", kind: "prompt", prompt, dev: true }); shareToAI(pm); return; }
    push({ role: "bot", kind: "text", text: "Bạn chưa dán khóa AI. Bấm nút “Chọn AI” ở trên, chọn Gemini (miễn phí), ChatGPT hoặc Claude và dán khóa một lần. Tạm thời bạn có thể dùng lệnh dưới đây với app AI trên máy." });
    push({ role: "bot", kind: "prompt", prompt }); openAI(); return;''','''    push({ role: "bot", kind: "prompt", prompt, dev: true }); return;''')
main=rep(main,'AI.p === "device" ? "AI máy" : "Chọn AI"; }','"AI máy"; }')
main=rep(main,'  aiPick = aiPick || AI.p || "gemini";','  aiPick = aiPick || AI.p || "device";')
main=rep(main,'''  b.append(el("b", null, m.dev ? "Đang nhờ AI trên máy đọc báo cáo" : "Lệnh cho AI (làm bằng tay)"));
  b.append(el("p", null, "1. Chọn Gemini, ChatGPT hoặc Claude trong bảng chia sẻ rồi bấm gửi trong app AI."));
  b.append(el("p", null, "2. Bấm Sao chép câu trả lời của AI rồi quay lại đây. App tự tạo file Excel."));
  const row = el("div", "pra");
  const s = el("button", "btn", "Gửi sang AI"), c = el("button", "btn o", "Sao chép"), v = el("button", "btn o", "Dán kết quả");''','''  b.append(el("b", null, "Chọn app AI để đọc báo cáo"));
  const apps = el("div", "aia");
  for (const [id, a] of Object.entries(AIAPPS)) {
    const k = el("button", "aiapp"); k.type = "button"; k.setAttribute("aria-label", "Mở " + a.name);
    const ic = el("span", "aic " + id); ic.innerHTML = a.svg; k.append(ic, el("span", null, a.name));
    k.onclick = () => openAIApp(m, id, set); apps.append(k);
  }
  b.append(apps);
  b.append(el("p", null, "Lệnh đã được chép sẵn. Trong app AI bấm gửi (chưa có chữ thì nhấn giữ ô nhập → Dán). AI trả lời xong bấm Sao chép rồi chạm bong bóng nổi để quay lại, app tự nhận kết quả."));
  const row = el("div", "pra");
  const s = el("button", "btn o", "App khác"), c = el("button", "btn o", "Sao chép"), v = el("button", "btn o", "Dán kết quả");''')
main=rep(main,'async function shareToAI(m) {','''const AIAPPS = {
  gemini: { name: "Gemini", pkg: "com.google.android.apps.bard", web: "https://gemini.google.com/app", svg: '<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 2c.6 5.3 4.7 9.4 10 10-5.3.6-9.4 4.7-10 10-.6-5.3-4.7-9.4-10-10 5.3-.6 9.4-4.7 10-10z"/></svg>' },
  claude: { name: "Claude", pkg: "com.anthropic.claude", web: "https://claude.ai/new", svg: '<svg viewBox="0 0 24 24"><g stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/></g></svg>' },
  chatgpt: { name: "ChatGPT", pkg: "com.openai.chatgpt", web: "https://chatgpt.com/", svg: '<svg viewBox="0 0 24 24"><g fill="none" stroke="#fff" stroke-width="2"><circle cx="12" cy="12" r="7.5"/><path d="M12 4.5v7.5l6.5 3.7M12 12l-6.5 3.7"/></g></svg>' }
};
const Bubble = P("Bubble");
async function ensureBubble() {
  if (!Bubble) return;
  try {
    const st = await Bubble.status();
    if (st.granted) { if (AI.bubble !== false) await Bubble.setEnabled({ enabled: true }); return; }
    if (AI.bubbleAsked || AI.bubble === false) return;
    AI.bubbleAsked = true; saveAI();
    $("bubSheet").classList.add("on");
  } catch (e) {}
}
async function openAIApp(m, id, set) {
  const a = AIAPPS[id];
  S.awaitClip = Date.now(); try { await copyText(m.prompt); } catch (e) {}
  S.clipBefore = m.prompt; save();
  await ensureBubble();
  try {
    if (Bubble) {
      const r = await Bubble.openApp({ package: a.pkg, text: m.prompt });
      if (r.result === "missing") { set("Máy chưa cài app " + a.name + ", đang mở bản web"); window.open(a.web, "_blank"); return; }
      set(r.result === "shared" ? "Đã đưa lệnh sang " + a.name + " · bấm gửi trong app AI" : "Đã mở " + a.name + " · nhấn giữ ô nhập → Dán");
    } else { window.open(a.web, "_blank"); set("Đã chép lệnh và mở " + a.name); }
  } catch (e) { set("Không mở được " + a.name + ": " + (e && e.message || "lỗi")); }
}
async function shareToAI(m) {''')
# bubble permission sheet + toggle in AI sheet
body=rep(body,'<div class="sheet" id="confirmNew"','''<div class="sheet" id="bubSheet" role="dialog" aria-modal="true" aria-labelledby="bh"><div>
  <h3 id="bh">Bật bong bóng chat nổi?</h3>
  <p>Giống bong bóng Zalo: khi bạn đang ở app AI, chạm bong bóng là quay lại app nhật ký ngay, app tự nhận câu trả lời đã sao chép.</p>
  <p class="aim">Bấm <b>Bật</b>, tìm <b>Nhật ký thi công</b> trong danh sách rồi bật <b>Cho phép hiển thị trên ứng dụng khác</b>, sau đó quay lại.</p>
  <button class="btn" id="bubYes">Bật</button>
  <button class="btn o" id="bubNo">Để sau</button>
</div></div>
<div class="sheet" id="confirmNew"''')
body=rep(body,'  <div id="aiNote" class="ain"></div>','  <div id="aiNote" class="ain"></div>\n  <label class="bubt"><input type="checkbox" id="bubOn"> Bong bóng chat nổi (chạm để quay lại app từ app AI)</label>')
main=rep(main,'aiLabel();\nasync function send() {','''aiLabel();
$("bubYes").onclick = async () => { $("bubSheet").classList.remove("on"); AI.bubble = true; saveAI(); try { await Bubble.requestPermission(); } catch (e) {} };
$("bubNo").onclick = () => { $("bubSheet").classList.remove("on"); };
$("bubOn").checked = AI.bubble !== false;
$("bubOn").parentElement.hidden = !Bubble;
$("bubOn").onchange = async () => {
  AI.bubble = $("bubOn").checked; saveAI();
  if (!Bubble) return;
  if (AI.bubble) { const st = await Bubble.status(); if (!st.granted) { try { await Bubble.requestPermission(); } catch (e) {} } }
  try { await Bubble.setEnabled({ enabled: AI.bubble }); } catch (e) {}
};
document.addEventListener("visibilitychange", async () => { if (document.visibilityState === "visible" && Bubble && AI.bubble) { try { const st = await Bubble.status(); if (st.granted) await Bubble.setEnabled({ enabled: true }); } catch (e) {} } });
async function send() {''')
head=rep(head,'</style>','''.aia{display:flex;gap:8px;margin:10px 0 2px}
.aiapp{flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;border:1px solid var(--line);background:var(--bot);color:var(--ink);border-radius:14px;padding:10px 4px;font:500 13.5px Roboto,sans-serif;cursor:pointer}
.aiapp:active{transform:scale(.96)}
.aic{width:40px;height:40px;border-radius:12px;display:grid;place-items:center}.aic svg{width:24px;height:24px}
.aic.gemini{background:linear-gradient(135deg,#4285f4,#9b72cb 60%,#d96570)}.aic.claude{background:#d97757}.aic.chatgpt{background:#10a37f}
.bubt{display:flex;gap:10px;align-items:center;font-size:14px;margin:6px 0 10px}.bubt input{width:18px;height:18px;accent-color:var(--blue)}
</style>''')
body=rep(body,'<li>Hằng ngày: dán báo cáo nhà thầu vào ô <b>Tin nhắn</b> rồi bấm gửi. AI đọc và trả kết quả JSON ngay trong chat.</li>','<li>Hằng ngày: dán báo cáo nhà thầu vào ô <b>Tin nhắn</b> rồi bấm gửi. Chọn biểu tượng <b>Gemini</b>, <b>Claude</b> hoặc <b>ChatGPT</b>: app chép sẵn lệnh và mở app AI trên máy. Bấm gửi trong app AI, AI trả lời xong bấm <b>Sao chép</b>, chạm <b>bong bóng nổi</b> để quay lại. App tự nhận kết quả JSON.</li>')
body=rep(body,'<li>Lần đầu: bấm nút <b>Chọn AI</b> ở trên, chọn <b>Gemini</b> (khóa miễn phí), <b>ChatGPT</b> hoặc <b>Claude</b> (trả phí theo lượt). Bấm <b>Lấy khóa</b>, sao chép khóa, dán vào rồi bấm <b>Lưu và thử</b>.</li>','<li>Không cần khóa API. Nếu muốn app tự đọc ngầm, bấm nút <b>AI máy</b> ở trên và dán khóa (Gemini miễn phí; ChatGPT, Claude trả phí; hoặc máy chủ riêng).</li>')
main=rep(main,'App tự nhờ AI bạn chọn (nút “Chọn AI” ở trên: Gemini, ChatGPT, Claude) đọc báo cáo, điền mẫu, gán ảnh và gửi lại file Excel.','Dán tin nhắn của nhà thầu vào đây và gửi, chọn app AI trên máy (Gemini, Claude, ChatGPT) để đọc. Có kết quả JSON thì gửi ảnh, app xuất file nhật ký Excel.')
head=rep(head,'</style>','[hidden]{display:none!important}\n</style>')
main=rep(main,'(dev ? "Gửi báo cáo xong, app mở bảng chia sẻ: chọn Gemini, ChatGPT hoặc Claude, bấm gửi trong app AI, bấm Sao chép câu trả lời rồi quay lại đây. App tự tạo file." : "")','(dev ? "Gửi báo cáo xong, chọn biểu tượng Gemini, Claude hoặc ChatGPT: app mở app AI trên máy với lệnh chép sẵn. AI trả lời xong bấm Sao chép rồi chạm bong bóng nổi để quay lại." : "")')
main=rep(main,'  device: { name: "AI trên máy", sub: "Không cần khóa: chuyển sang app Gemini/ChatGPT/Claude, sao chép câu trả lời rồi quay lại", get: "" }','  device: { name: "AI trên máy (mặc định)", sub: "Không cần khóa: mở app Gemini / Claude / ChatGPT trên điện thoại", get: "" }')
main=rep(main,'const AIS = {\n','const AIS = {\n  device: null,\n')
