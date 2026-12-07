# APK: lựa chọn "Máy chủ riêng (Ollama)": dán địa chỉ máy chủ, app gọi /api/chat với format json.
main=rep(main,'  device: { name: "AI trên máy",','  ollama: { name: "Máy chủ riêng", sub: "Ollama trên máy tính của bạn · miễn phí, không cần khóa (cần máy bật suốt)", get: "" },\n  device: { name: "AI trên máy",')
main=rep(main,'  const num = s =>','''  if (p === "ollama") {
    const base = key.replace(/\\/+$/, "");
    const r = await http("GET", base + "/api/tags");
    if (r.status !== 200) throw new Error("Không kết nối được máy chủ (" + errMsg(r) + ")");
    const names = (r.data.models || []).map(m => m.name).filter(n => !/embed|vision|llava/i.test(n));
    const score = n => /qwen/i.test(n) ? 0 : /gemma/i.test(n) ? 1 : /llama/i.test(n) ? 2 : 3;
    const list = names.sort((a, b) => score(a) - score(b));
    if (!list.length) throw new Error("Máy chủ chưa có mô hình nào. Chạy lệnh: ollama pull qwen2.5:7b");
    return list.slice(0, 3);
  }
  const num = s =>''')
main=rep(main,'  if (p === "claude") {\n    const r = await http("POST", "https://api.anthropic.com/v1/messages"','''  if (p === "ollama") {
    const r = await http("POST", key.replace(/\\/+$/, "") + "/api/chat", {}, { model, messages: [{ role: "user", content: prompt }], format: "json", stream: false, options: { temperature: 0.2, num_ctx: 8192 } });
    if (r.status !== 200) { const e = new Error(errMsg(r)); e.status = r.status >= 500 ? r.status : 0; throw e; }
    return ((r.data || {}).message || {}).content || "";
  }
  if (p === "claude") {
    const r = await http("POST", "https://api.anthropic.com/v1/messages"''')
main=rep(main,'const cleanKey = k => String(k || "").replace(/["\'`\\s]/g, "");','const cleanKey = k => { let s = String(k || "").replace(/["\'`\\s]/g, ""); if (aiPick === "ollama" && s && !/^https?:\\/\\//i.test(s)) s = "https://" + s; return s; };')
main=rep(main,'  const dev = aiPick === "device"; $("aiKey").parentElement.hidden = dev; $("aiGet").hidden = dev;','  const dev = aiPick === "device", srv = aiPick === "ollama"; $("aiKey").parentElement.hidden = dev; $("aiGet").hidden = dev || srv;\n  $("aiKey").parentElement.firstChild.textContent = srv ? "Địa chỉ máy chủ " : "Khóa API "; $("aiKey").type = srv ? "url" : "password"; $("aiKey").placeholder = srv ? "https://….trycloudflare.com" : "Dán khóa vào đây";')
main=rep(main,'n.textContent = "Khóa chưa dùng được: "','n.textContent = (aiPick === "ollama" ? "Chưa dùng được máy chủ: " : "Khóa chưa dùng được: ")')
main=rep(main,'"Bạn chưa dán khóa.";','(aiPick === "ollama" ? "Bạn chưa dán địa chỉ máy chủ." : "Bạn chưa dán khóa.");')
main=rep(main,"connectTimeout: 30000, readTimeout: 120000","connectTimeout: 30000, readTimeout: 300000")
