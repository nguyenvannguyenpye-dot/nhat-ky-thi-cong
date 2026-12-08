# APK: chọn AI một lần (Gemini / Groq / OpenRouter, khóa miễn phí), sau đó app tự gọi AI ngầm.
body=rep(body,'  <button class="hb" id="newBtn"','  <button class="aib" id="aiBtn" title="Chọn AI" aria-label="Chọn AI">AI</button>\n  <button class="hb" id="newBtn"')
body=rep(body,'<div class="sheet" id="confirmNew"','''<div class="sheet" id="aiSheet" role="dialog" aria-modal="true" aria-labelledby="ah"><div>
  <h3 id="ah">Chọn AI đọc báo cáo</h3>
  <p class="aim">Mặc định dùng app AI có sẵn trên điện thoại, không cần khóa. Muốn app tự đọc ngầm thì chọn Gemini (khóa miễn phí), ChatGPT, Claude hoặc máy chủ riêng và dán khóa/địa chỉ một lần.</p>
  <div id="aiList" class="ail"></div>
  <label class="aik">Khóa API <input id="aiKey" type="password" autocomplete="off" spellcheck="false" placeholder="Dán khóa vào đây"></label>
  <a id="aiGet" class="lk" target="_blank" rel="noopener">Lấy khóa miễn phí</a>
  <div id="aiNote" class="ain"></div>
  <button class="btn" id="aiSave">Lưu và thử</button>
  <button class="btn o" id="aiClose">Đóng</button>
</div></div>
<div class="sheet" id="confirmNew"''')
head=rep(head,'</style>','''.aib{border:1px solid rgba(255,255,255,.6);background:rgba(255,255,255,.12);color:#fff;border-radius:16px;height:32px;padding:0 12px;font:500 13.5px Roboto,sans-serif;cursor:pointer;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ail{display:flex;flex-direction:column;gap:8px;margin:10px 0}
.ail label{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--line);border-radius:12px;padding:10px 12px;cursor:pointer}
.ail label.on{border-color:var(--blue);background:light-dark(#eef5ff,#13233a)}
.ail input{margin-top:3px;accent-color:var(--blue)}.ail b{display:block;font-weight:500}.ail small{color:var(--mute);font-size:13px}
.aik{display:flex;flex-direction:column;gap:6px;font-size:14px;color:var(--mute);margin-top:6px}
.aik input{font:15px Roboto,sans-serif;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink)}
.ain{min-height:20px;font-size:14px;margin:8px 0}.ain.ok{color:#1a8f4a}.ain.err{color:#d93025}
.aim{color:var(--mute)}
</style>''')

main=rep(main,'function send() {\n  const t = msg.value.trim(); if (!t || busy) return;\n  msg.value = ""; grow(); updSend(); try { localStorage.removeItem("nk-draft"); } catch (e) {}\n  if (looksJSON(t)) { push({ role: "me", kind: "text", text: t.length > 400 ? "📋 Kết quả AI (" + t.length + " ký tự)" : t }); handleResult(t); return; }\n  push({ role: "me", kind: "text", text: t });\n  push({ role: "bot", kind: "prompt", prompt: buildPrompt([t]) });\n}',r'''// ---------- AI chạy ngầm ----------
const AIS = {
  gemini: { name: "Gemini", sub: "Google · nhanh, đọc tiếng Việt tốt (khuyên dùng)", get: "https://aistudio.google.com/apikey" },
  groq: { name: "Groq", sub: "Rất nhanh · mô hình Llama / GPT-OSS", get: "https://console.groq.com/keys" },
  openrouter: { name: "OpenRouter", sub: "Nhiều mô hình miễn phí, có lúc chậm", get: "https://openrouter.ai/keys" }
};
let AI = { p: "", keys: {}, models: {} };
try { AI = Object.assign(AI, JSON.parse(localStorage.getItem("nk-ai") || "{}")); } catch (e) {}
const saveAI = () => { try { localStorage.setItem("nk-ai", JSON.stringify(AI)); } catch (e) {} };
const cleanKey = k => String(k || "").replace(/["'`\s]/g, "");
const HttpN = P("CapacitorHttp");
async function http(method, url, headers, body) {
  if (HttpN) {
    const r = await HttpN.request({ method, url, headers: Object.assign({ "Content-Type": "application/json" }, headers), data: body, connectTimeout: 30000, readTimeout: 120000 });
    return { status: r.status, data: typeof r.data === "string" ? (() => { try { return JSON.parse(r.data); } catch (e) { return { raw: r.data }; } })() : r.data };
  }
  const r = await fetch(url, { method, headers: Object.assign({ "Content-Type": "application/json" }, headers), body: body ? JSON.stringify(body) : undefined });
  let data = null; try { data = await r.json(); } catch (e) {}
  return { status: r.status, data };
}
const errMsg = r => (r.data && ((r.data.error && (r.data.error.message || r.data.error)) || r.data.message)) || ("mã " + r.status);
async function models(p, key) {
  if (p === "gemini") {
    const r = await http("GET", "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=" + encodeURIComponent(key));
    if (r.status !== 200) throw new Error(errMsg(r));
    const all = (r.data.models || []).filter(m => (m.supportedGenerationMethods || []).includes("generateContent")).map(m => m.name.replace(/^models\//, ""));
    const score = n => (/flash-latest$/.test(n) ? 0 : /flash/.test(n) && !/lite|image|tts|live|audio|exp|preview/.test(n) ? 1 : /flash/.test(n) && !/image|tts|live|audio/.test(n) ? 2 : 9);
    const list = all.filter(n => score(n) < 9).sort((a, b) => score(a) - score(b) || b.localeCompare(a, "en", { numeric: true }));
    if (!list.length) throw new Error("Khóa đúng nhưng không thấy mô hình Flash miễn phí.");
    return list.slice(0, 4);
  }
  if (p === "groq") {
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
  return ["openrouter/free", "openai/gpt-oss-20b:free"];
}
async function callModel(p, key, model, prompt) {
  if (p === "gemini") {
    const r = await http("POST", `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {}, { contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, responseMimeType: "application/json" } });
    if (r.status !== 200) { const e = new Error(errMsg(r)); e.status = r.status; throw e; }
    const parts = (((r.data.candidates || [])[0] || {}).content || {}).parts || [];
    return parts.filter(x => !x.thought).map(x => x.text || "").join("");
  }
  const url = p === "groq" ? "https://api.groq.com/openai/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions";
  const body = { model, temperature: 0.2, messages: [{ role: "user", content: prompt }] };
  if (p === "groq") body.response_format = { type: "json_object" };
  const r = await http("POST", url, { Authorization: "Bearer " + key, "X-Title": "Nhat ky thi cong" }, body);
  if (r.status !== 200) { const e = new Error(errMsg(r)); e.status = r.status; throw e; }
  const m = ((r.data.choices || [])[0] || {}).message || {};
  return m.content || m.reasoning || "";
}
async function runAI(prompt) {
  const p = AI.p, key = AI.keys[p];
  let list = AI.models[p];
  if (!list || !list.length) { list = AI.models[p] = await models(p, key); saveAI(); }
  let last = null;
  for (const model of list) {
    try { const t = await callModel(p, key, model, prompt); if (findJSON(t)) return t; last = new Error("AI trả về sai định dạng"); }
    catch (e) { last = e; if (e.status === 400 || e.status === 401 || e.status === 403) break; }
  }
  if (last && last.status === 404) { AI.models[p] = null; saveAI(); }
  throw last || new Error("Không gọi được AI");
}
function aiLabel() { $("aiBtn").textContent = AI.p && AI.keys[AI.p] ? AIS[AI.p].name : "Chọn AI"; }
let aiPick = "";
function openAI(note) {
  aiPick = AI.p || "gemini";
  const list = $("aiList"); list.textContent = "";
  for (const [id, a] of Object.entries(AIS)) {
    const l = el("label", id === aiPick ? "on" : null), r = el("input"); r.type = "radio"; r.name = "aip"; r.checked = id === aiPick;
    r.onchange = () => { aiPick = id; openAI(); };
    const t = el("div"); t.append(el("b", null, a.name + (AI.keys[id] ? " · đã có khóa" : "")), el("small", null, a.sub));
    l.append(r, t); list.append(l);
  }
  $("aiKey").value = AI.keys[aiPick] || ""; $("aiGet").href = AIS[aiPick].get; $("aiGet").textContent = "Lấy khóa miễn phí của " + AIS[aiPick].name + " ↗";
  const n = $("aiNote"); n.className = "ain"; n.textContent = note || "";
  $("aiSheet").classList.add("on");
}
$("aiBtn").onclick = () => openAI();
$("aiClose").onclick = () => $("aiSheet").classList.remove("on");
$("aiSave").onclick = async () => {
  const key = cleanKey($("aiKey").value), n = $("aiNote"), b = $("aiSave");
  if (!key) { n.className = "ain err"; n.textContent = "Bạn chưa dán khóa."; return; }
  b.disabled = true; n.className = "ain"; n.textContent = "Đang thử khóa…";
  try {
    const list = await models(aiPick, key);
    AI.p = aiPick; AI.keys[aiPick] = key; AI.models[aiPick] = list; saveAI(); aiLabel();
    n.className = "ain ok"; n.textContent = "Đã kết nối " + AIS[aiPick].name + ". Giờ chỉ cần dán báo cáo và gửi.";
    setTimeout(() => $("aiSheet").classList.remove("on"), 1200);
  } catch (e) {
    n.className = "ain err"; n.textContent = "Khóa chưa dùng được: " + (e && e.message || "lỗi") + (navigator.onLine === false ? " (máy đang mất mạng)" : "");
  } finally { b.disabled = false; }
};
aiLabel();
async function send() {
  const t = msg.value.trim(); if (!t || busy) return;
  msg.value = ""; grow(); updSend(); try { localStorage.removeItem("nk-draft"); } catch (e) {}
  if (looksJSON(t)) { push({ role: "me", kind: "text", text: t.length > 400 ? "📋 Kết quả AI (" + t.length + " ký tự)" : t }); handleResult(t); return; }
  push({ role: "me", kind: "text", text: t });
  const prompt = buildPrompt([t]);
  if (!AI.p || !AI.keys[AI.p]) { push({ role: "bot", kind: "text", text: "Bạn chưa chọn AI. Bấm nút “Chọn AI” ở trên để app tự đọc báo cáo. Tạm thời có thể gửi lệnh dưới đây sang AI bằng tay." }); push({ role: "bot", kind: "prompt", prompt }); openAI(); return; }
  busy = true; updSend();
  const tm = push({ role: "bot", kind: "typing", text: AIS[AI.p].name + " đang đọc báo cáo…" });
  try {
    const out = await runAI(prompt);
    S.msgs = S.msgs.filter(m => m !== tm);
    handleResult(out);
  } catch (e) {
    S.msgs = S.msgs.filter(m => m !== tm);
    const s = e && e.status, m = e && e.message || "lỗi";
    const why = navigator.onLine === false ? "Máy đang mất mạng." : s === 429 ? "AI đang quá giới hạn miễn phí, thử lại sau ít phút hoặc chọn AI khác." : s === 400 || s === 401 || s === 403 ? "Khóa AI không dùng được (" + m + "). Bấm “Chọn AI” để kiểm tra khóa." : "Lỗi: " + m;
    push({ role: "bot", kind: "text", text: "Chưa đọc được báo cáo. " + why + " Bấm gửi lại tin, hoặc dùng lệnh dưới đây với AI khác." });
    push({ role: "bot", kind: "prompt", prompt });
  } finally { busy = false; save(); render(); updSend(); }
}''')
main=rep(main,'  b.append(el("b", null, "Đã soạn lệnh cho AI"));','  b.append(el("b", null, "Lệnh cho AI (làm bằng tay)"));')
body=rep(body,'<li>Sao chép báo cáo nhà thầu trong Zalo, dán vào ô <b>Tin nhắn</b> rồi bấm gửi. App soạn sẵn một lệnh cho AI.</li>\n    <li>Bấm <b>Gửi sang AI</b>, chọn ChatGPT, Gemini hoặc Claude (bản miễn phí). Hoặc bấm <b>Sao chép</b> rồi dán vào AI.</li>\n    <li>AI trả về một khối mã. Bấm nút sao chép của khối mã, quay lại app bấm <b>Dán kết quả</b> (hoặc dán vào ô nhập rồi gửi). App tự điền vào mẫu và xuất file Excel.</li>','<li>Lần đầu: bấm nút <b>Chọn AI</b> ở trên, chọn Gemini (khuyên dùng), Groq hoặc OpenRouter, bấm <b>Lấy khóa miễn phí</b>, sao chép khóa rồi dán vào, bấm <b>Lưu và thử</b>.</li>\n    <li>Hằng ngày: dán báo cáo nhà thầu vào ô <b>Tin nhắn</b>, thêm ảnh, bấm gửi. App tự nhờ AI đọc và gửi lại file Excel.</li>\n    <li>Nếu AI lỗi hoặc hết lượt miễn phí, app hiện lệnh để bạn gửi tay sang AI khác rồi bấm <b>Dán kết quả</b>.</li>')
main=rep(main,'Dán tin nhắn của nhà thầu vào đây và gửi. App soạn lệnh để bạn gửi sang AI miễn phí (ChatGPT, Gemini, Claude), dán kết quả về là app tự điền mẫu, gán ảnh và xuất file Excel.','Dán tin nhắn của nhà thầu vào đây, thêm ảnh hiện trường rồi gửi. App tự nhờ AI bạn đã chọn (nút “Chọn AI” ở trên) đọc báo cáo, điền mẫu, gán ảnh và gửi lại file Excel.')
