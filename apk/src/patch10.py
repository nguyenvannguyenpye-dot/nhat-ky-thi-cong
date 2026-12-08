# APK 08/12 chiều: chọn AI ở nút sổ là mở luôn app AI; quy trình bật bong bóng nổi trọn vẹn (chờ cấp quyền xong mới mở app AI,
# hướng dẫn "Cho phép cài đặt bị hạn chế" khi Android 15+ chặn quyền hiển thị nổi với app cài từ file APK).
body=rep(body,'''  <h3 id="bh">Bật bong bóng chat nổi?</h3>
  <p>Giống bong bóng Zalo: khi bạn đang ở app AI, chạm bong bóng là quay lại app nhật ký ngay, app tự nhận câu trả lời đã sao chép.</p>
  <p class="aim">Bấm <b>Bật</b>, tìm <b>Nhật ký thi công</b> trong danh sách rồi bật <b>Cho phép hiển thị trên ứng dụng khác</b>, sau đó quay lại.</p>
  <button class="btn" id="bubYes">Bật</button>
  <button class="btn o" id="bubNo">Để sau</button>''','''  <div id="bub1">
  <h3 id="bh">Bật bong bóng chat nổi?</h3>
  <p>Giống bong bóng Zalo: khi đang ở app AI, chạm bong bóng là quay lại app nhật ký, app tự nhận câu trả lời đã sao chép.</p>
  <p class="aim">Bấm <b>Bật</b>, bật công tắc <b>Cho phép hiển thị trên ứng dụng khác</b> cho <b>Nhật ký thi công</b>, rồi bấm nút quay lại của điện thoại.</p>
  <button class="btn" id="bubYes">Bật</button>
  <button class="btn o" id="bubNo">Để sau</button>
  </div>
  <div id="bub2" hidden>
  <h3>Android đang chặn quyền này</h3>
  <p>Với app cài từ file APK, Android 13 trở lên khóa công tắc "hiển thị trên ứng dụng khác" (công tắc bị mờ). Mở khóa một lần như sau:</p>
  <ol class="aim bubol"><li>Bấm <b>Mở thông tin ứng dụng</b> bên dưới.</li><li>Chạm dấu <b>⋮</b> ở góc trên bên phải, chọn <b>Cho phép cài đặt bị hạn chế</b> (Allow restricted settings), xác nhận bằng vân tay hoặc mã PIN.</li><li>Quay lại đây, bấm <b>Bật quyền</b> rồi bật công tắc.</li></ol>
  <button class="btn" id="bubInfo">Mở thông tin ứng dụng</button>
  <button class="btn" id="bubAgain">Bật quyền</button>
  <button class="btn o" id="bubSkip">Bỏ qua lần này</button>
  </div>''')
head=rep(head,'</style>','.bubol{padding-left:20px;margin:8px 0 12px}.bubol li{margin:4px 0}\n#bubSheet .btn+.btn{margin-top:8px}\n</style>')
# ensureBubble: chờ người dùng xong bước cấp quyền rồi mới mở app AI
main=rep(main,'''async function ensureBubble() {
  if (!Bubble) return;
  try {
    const st = await Bubble.status();
    if (st.granted) { await Bubble.setEnabled({ enabled: AI.bubble !== false }); return; }
    if (AI.bubbleAsked || AI.bubble === false) return;
    AI.bubbleAsked = true; saveAI();
    $("bubSheet").classList.add("on");
  } catch (e) {}
}''','''let bubResolve = null, bubWaiting = false;
function bubStep(n) { $("bub1").hidden = n !== 1; $("bub2").hidden = n !== 2; }
function bubDone() { $("bubSheet").classList.remove("on"); bubWaiting = false; const r = bubResolve; bubResolve = null; if (r) r(); }
async function bubCheck() {
  if (!bubWaiting || !Bubble) return;
  let st; try { st = await Bubble.status(); } catch (e) { return; }
  if (st.granted) { AI.bubble = true; AI.bubbleLater = 0; saveAI(); try { await Bubble.setEnabled({ enabled: true }); } catch (e) {} toast("Đã bật bong bóng chat nổi."); bubDone(); }
  else { bubWaiting = false; bubStep(2); }
}
function bubAsk(force) {
  return new Promise(async res => {
    if (!Bubble) return res();
    let st; try { st = await Bubble.status(); } catch (e) { return res(); }
    if (st.granted) { if (AI.bubble !== false) { try { await Bubble.setEnabled({ enabled: true }); } catch (e) {} } return res(); }
    if (!force && (AI.bubble === false || (AI.bubbleLater && Date.now() - AI.bubbleLater < 864e5))) return res();
    if (bubResolve) bubResolve();
    bubResolve = res; bubStep(1); $("bubSheet").classList.add("on");
  });
}
async function ensureBubble() { await bubAsk(false); }''')
main=rep(main,'''$("bubYes").onclick = async () => { $("bubSheet").classList.remove("on"); AI.bubble = true; saveAI(); try { await Bubble.requestPermission(); } catch (e) {} };
$("bubNo").onclick = () => { $("bubSheet").classList.remove("on"); };''','''$("bubYes").onclick = $("bubAgain").onclick = async () => { AI.bubble = true; saveAI(); bubWaiting = true; try { await Bubble.requestPermission(); } catch (e) {} setTimeout(bubCheck, 1200); };
$("bubInfo").onclick = async () => { try { await Bubble.openAppInfo(); } catch (e) {} };
$("bubNo").onclick = $("bubSkip").onclick = () => { AI.bubbleLater = Date.now(); saveAI(); bubDone(); };
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && $("bubSheet").classList.contains("on")) { bubWaiting = true; setTimeout(bubCheck, 500); } });''')
# openAIApp: lệnh rỗng = chỉ mở app AI; nhớ lệnh gần nhất
main=rep(main,'''  S.awaitClip = Date.now(); S.waitPhotos = null; try { await copyText(m.prompt); } catch (e) {}
  S.clipBefore = m.prompt; save(); render();
  await ensureBubble(); await setWanted(true);''','''  if (m.prompt) { S.awaitClip = Date.now(); S.waitPhotos = null; S.lastPrompt = m.prompt; try { await copyText(m.prompt); } catch (e) {} S.clipBefore = m.prompt; save(); render(); }
  await ensureBubble(); await setWanted(true);''')
main=rep(main,'''      set(r.result === "shared" ? ''','''      if (!m.prompt) { set(r.result === "missing" ? "" : "Đã mở " + a.name + ". Chạm bong bóng để quay lại app nhật ký."); return; }
      set(r.result === "shared" ? ''')
# chọn AI trong nút sổ: mở luôn app AI (có báo cáo trong ô nhập thì gửi luôn; đang chờ thì gửi lại lệnh cũ)
main=rep(main,'''    it.onclick = () => { AI.p = "device"; AI.app = id; saveAI(); aiLabel(); mnu.remove(); toast("Đã chọn " + a.name + ". Dán báo cáo rồi gửi."); };''','''    it.onclick = () => {
      AI.p = "device"; AI.app = id; saveAI(); aiLabel(); mnu.remove();
      if (msg.value.trim() && !looksJSON(msg.value)) { send(); return; }
      if (S.awaitClip && S.lastPrompt && Date.now() - S.awaitClip < 3600e3) { openAIApp({ prompt: S.lastPrompt }, id, t => toast(t)); return; }
      openAIApp({ prompt: "" }, id, t => t && toast(t));
    };''')
main=rep(main,'''    cb.onchange = async () => { AI.bubble = cb.checked; saveAI(); if (cb.checked) { const st = await Bubble.status(); if (!st.granted) await Bubble.requestPermission(); } await Bubble.setEnabled({ enabled: cb.checked }); };''','''    cb.onchange = async () => { AI.bubble = cb.checked; AI.bubbleLater = 0; saveAI(); if (cb.checked) { mnu.remove(); await bubAsk(true); } else { try { await Bubble.setEnabled({ enabled: false }); } catch (e) {} } };''')

# đọc bộ nhớ tạm bằng plugin Bubble (không làm sập app khi bộ nhớ tạm rỗng)
main=rep(main,"""async function readClip() {
  if (Clip) { const r = await Clip.read(); return r && r.value || ""; }""","""async function readClip() {
  if (Bubble && Bubble.readClip) { const r = await Bubble.readClip(); return r && r.value || ""; }
  if (Clip) { const r = await Clip.read(); return r && r.value || ""; }""")
main=rep(main,'  if (clipBusy || !S.awaitClip || Date.now() - S.awaitClip > 3600e3 || document.visibilityState !== "visible") return;','  if (clipBusy || !S.awaitClip || Date.now() - S.awaitClip > 3600e3 || document.visibilityState !== "visible" || !document.hasFocus()) return;')
