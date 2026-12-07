# APK: quay lại chế độ dán khóa làm mặc định: Gemini (miễn phí), ChatGPT, Claude (trả phí theo lượt). "AI máy" giữ làm phương án dự phòng.
main=rep(main,'''const AIS = {
  device: { name: "AI trên máy", sub: "Dùng app Gemini, ChatGPT hoặc Claude có sẵn trên điện thoại · không cần khóa", get: "" },
  gemini: { name: "Gemini", sub: "Google · nhanh, đọc tiếng Việt tốt (khuyên dùng)", get: "https://aistudio.google.com/apikey" },
  groq: { name: "Groq", sub: "Rất nhanh · mô hình Llama / GPT-OSS", get: "https://console.groq.com/keys" },
  openrouter: { name: "OpenRouter", sub: "Nhiều mô hình miễn phí, có lúc chậm", get: "https://openrouter.ai/keys" }
};''','''const AIS = {
  gemini: { name: "Gemini", sub: "Google · khóa MIỄN PHÍ, không cần thẻ (khuyên dùng)", get: "https://aistudio.google.com/apikey" },
  openai: { name: "ChatGPT", sub: "OpenAI · trả phí theo lượt, phải nạp tiền trước", get: "https://platform.openai.com/api-keys" },
  claude: { name: "Claude", sub: "Anthropic · trả phí theo lượt, phải nạp tiền trước", get: "https://console.anthropic.com/settings/keys" },
  device: { name: "AI trên máy", sub: "Không cần khóa: chuyển sang app Gemini/ChatGPT/Claude, sao chép câu trả lời rồi quay lại", get: "" }
};''')
main=rep(main,'''  if (p === "groq") {
    const r = await http("GET", "https://api.groq.com/openai/v1/models", { Authorization: "Bearer " + key });
    if (r.status !== 200) throw new Error(errMsg(r));
    const ids = (r.data.data || []).map(m => m.id);
    const pref = ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "openai/gpt-oss-20b", "meta-llama/llama-4-maverick-17b-128e-instruct"];
    const list = pref.filter(x => ids.includes(x)).concat(ids.filter(x => /70b|120b|maverick|qwen|kimi/i.test(x) && !pref.includes(x) && !/whisper|guard|tts/i.test(x)));
    if (!list.length) throw new Error("Không thấy mô hình phù hợp trên Groq.");
    return list.slice(0, 4);
  }
  const r = await http("GET", "https://openrouter.ai/api/v1/key", { Authorization: "Bearer " + key });
  if (r.status !== 200) throw new Error(errMsg(r));
  return ["openrouter/free", "openai/gpt-oss-20b:free"];''','''  const num = s => (s.match(/\\d+(\\.\\d+)?/g) || []).map(Number);
  const newer = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (y[i] || 0) - (x[i] || 0); if (d) return d; } return 0; };
  if (p === "openai") {
    const r = await http("GET", "https://api.openai.com/v1/models", { Authorization: "Bearer " + key });
    if (r.status !== 200) throw new Error(errMsg(r));
    const ids = (r.data.data || []).map(m => m.id).filter(x => /^gpt-\\d/.test(x) && !/audio|realtime|image|search|transcribe|tts|codex|instruct|nano|pro|chat-latest|\\d{4}-\\d\\d-\\d\\d/.test(x));
    const score = x => /mini/.test(x) ? 0 : 1;
    let list = ids.sort((a, b) => score(a) - score(b) || newer(a, b));
    if (!list.length) list = (r.data.data || []).map(m => m.id).filter(x => /^(gpt|sol|terra|luna|o\\d)/i.test(x) && !/audio|realtime|image|search|transcribe|tts|embed|moderation|whisper|dall|\\d{4}-\\d\\d-\\d\\d/i.test(x)).sort((a, b) => (/mini|luna|terra/i.test(a) ? 0 : 1) - (/mini|luna|terra/i.test(b) ? 0 : 1) || newer(a, b));
    if (!list.length) throw new Error("Khóa đúng nhưng không thấy mô hình GPT dùng được.");
    return list.slice(0, 3);
  }
  const r = await http("GET", "https://api.anthropic.com/v1/models?limit=100", { "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" });
  if (r.status !== 200) throw new Error(errMsg(r));
  const ids = (r.data.data || []).map(m => m.id);
  const score = x => /sonnet/.test(x) ? 0 : /haiku/.test(x) ? 1 : 2;
  const list = ids.filter(x => /sonnet|haiku/.test(x)).sort((a, b) => score(a) - score(b) || newer(a, b));
  if (!list.length) throw new Error("Khóa đúng nhưng không thấy mô hình Claude.");
  return list.slice(0, 3);''')
main=rep(main,'''  const url = p === "groq" ? "https://api.groq.com/openai/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions";
  const body = { model, temperature: 0.2, messages: [{ role: "user", content: prompt }] };
  if (p === "groq") body.response_format = { type: "json_object" };
  const r = await http("POST", url, { Authorization: "Bearer " + key, "X-Title": "Nhat ky thi cong" }, body);
  if (r.status !== 200) { const e = new Error(errMsg(r)); e.status = r.status; throw e; }
  const m = ((r.data.choices || [])[0] || {}).message || {};
  return m.content || m.reasoning || "";''','''  if (p === "claude") {
    const r = await http("POST", "https://api.anthropic.com/v1/messages", { "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" }, { model, max_tokens: 8000, messages: [{ role: "user", content: prompt }] });
    if (r.status !== 200) { const e = new Error(errMsg(r)); e.status = r.status; throw e; }
    return (r.data.content || []).filter(x => x.type === "text").map(x => x.text).join("");
  }
  const r = await http("POST", "https://api.openai.com/v1/chat/completions", { Authorization: "Bearer " + key }, { model, messages: [{ role: "user", content: prompt }], response_format: { type: "json_object" } });
  if (r.status !== 200) { const e = new Error(errMsg(r)); e.status = r.status; throw e; }
  return (((r.data.choices || [])[0] || {}).message || {}).content || "";''')
# label + default
main=rep(main,'AIS[AI.p].name : "AI máy"; }','AIS[AI.p].name : AI.p === "device" ? "AI máy" : "Chọn AI"; }')
main=rep(main,'  aiPick = aiPick || AI.p || "device";','  aiPick = aiPick || AI.p || "gemini";')
main=rep(main,'  if (!useKeyAI()) { const pm = push({ role: "bot", kind: "prompt", prompt, dev: true }); shareToAI(pm); return; }','''  if (!useKeyAI()) {
    if (AI.p === "device") { const pm = push({ role: "bot", kind: "prompt", prompt, dev: true }); shareToAI(pm); return; }
    push({ role: "bot", kind: "text", text: "Bạn chưa dán khóa AI. Bấm nút “Chọn AI” ở trên, chọn Gemini (miễn phí), ChatGPT hoặc Claude và dán khóa một lần. Tạm thời bạn có thể dùng lệnh dưới đây với app AI trên máy." });
    push({ role: "bot", kind: "prompt", prompt }); openAI(); return;
  }''')
main=rep(main,'"AI đang quá giới hạn miễn phí, thử lại sau ít phút hoặc chọn AI khác."','"AI đang quá giới hạn (hết lượt miễn phí hoặc hết tiền nạp), thử lại sau ít phút hoặc chọn AI khác."')
body=rep(body,'<li>Dán báo cáo nhà thầu vào ô <b>Tin nhắn</b>, thêm ảnh, bấm gửi.</li>\n    <li>App mở bảng chia sẻ: chọn <b>Gemini, ChatGPT hoặc Claude</b> (app có sẵn trên máy), bấm gửi trong app AI.</li>\n    <li>AI trả lời xong, bấm <b>Sao chép</b> câu trả lời rồi quay lại app. App tự tạo file Excel (không được thì bấm <b>Dán kết quả</b>).</li>\n    <li>Muốn bỏ luôn bước chuyển app: bấm nút <b>AI trên máy</b> ở trên, chọn Gemini/Groq/OpenRouter và dán khóa miễn phí một lần, sau đó app tự đọc ngầm.</li>','<li>Lần đầu: bấm nút <b>Chọn AI</b> ở trên, chọn <b>Gemini</b> (khóa miễn phí), <b>ChatGPT</b> hoặc <b>Claude</b> (trả phí theo lượt). Bấm <b>Lấy khóa</b>, sao chép khóa, dán vào rồi bấm <b>Lưu và thử</b>.</li>\n    <li>Hằng ngày: dán báo cáo nhà thầu vào ô <b>Tin nhắn</b>, thêm ảnh, bấm gửi. App tự nhờ AI đọc và gửi lại file Excel.</li>\n    <li>AI lỗi hoặc hết lượt: app hiện lệnh để bạn gửi tay sang app AI trên máy, sao chép câu trả lời rồi quay lại (hoặc bấm <b>Dán kết quả</b>).</li>')
main=rep(main,'App chuyển báo cáo sang app AI trên máy (Gemini, ChatGPT, Claude), bạn sao chép câu trả lời rồi quay lại, app tự điền mẫu, gán ảnh và gửi file Excel.','App tự nhờ AI bạn chọn (nút “Chọn AI” ở trên: Gemini, ChatGPT, Claude) đọc báo cáo, điền mẫu, gán ảnh và gửi lại file Excel.')
main=rep(main,'$("aiGet").textContent = "Lấy khóa miễn phí của " + AIS[aiPick].name + " ↗";','$("aiGet").textContent = "Lấy khóa " + (aiPick === "gemini" ? "miễn phí " : "") + "của " + AIS[aiPick].name + " ↗";')
head=rep(head,'.ail input{margin-top:3px;','.ail input{flex:none;width:18px;height:18px;margin-top:3px;')
