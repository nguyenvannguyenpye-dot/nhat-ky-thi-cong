// Phần gắn với máy: bộ nhớ trong điện thoại, máy ảnh, giọng nói, nhận và gửi file. Chạy trong trình duyệt thường thì dùng cách thay thế để thử được.
window.May = (function () {
  const C = window.Capacitor, nat = !!(C && C.isNativePlatform && C.isNativePlatform()), P = nat ? C.Plugins : {}, $ = id => document.getElementById(id);
  const db = new Promise((ok, no) => { const r = indexedDB.open("tien-do-3d", 1); r.onupgradeneeded = () => { r.result.createObjectStore("kv"); r.result.createObjectStore("ph"); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (s, m, f) => { const d = await db; return new Promise((ok, no) => { const t = d.transaction(s, m), q = f(t.objectStore(s)); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error || new Error("Không ghi được bộ nhớ máy")); }); };
  const box = s => ({ get: k => tx(s, "readonly", o => o.get(k)), set: (k, v) => tx(s, "readwrite", o => o.put(v, k)), del: k => tx(s, "readwrite", o => o.delete(k)), keys: () => tx(s, "readonly", o => o.getAllKeys()) });
  // thu nhỏ ảnh còn cạnh dài 1600 điểm, đủ xem rõ mà file gửi không quá nặng
  async function shrink(src) { const i = new Image(); i.src = src; await i.decode(); const k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", .8); }
  const pickWeb = (id, capture) => new Promise(ok => { const f = $(id); f.value = ""; capture ? f.setAttribute("capture", "environment") : f.removeAttribute("capture"); f.onchange = () => ok([...f.files]); f.oncancel = () => ok([]); f.click(); });
  async function photo(camera) {
    if (nat && camera) { try { const r = await P.Camera.getPhoto({ quality: 85, width: 1600, height: 1600, resultType: "uri", source: "CAMERA", correctOrientation: true, saveToGallery: false }); return [await shrink(r.webPath)]; } catch (e) { if (/cancel/i.test(e.message || "")) return []; throw new Error("Không mở được máy ảnh: " + e.message); } }
    const L = []; for (const f of await pickWeb("fP", camera)) { const u = URL.createObjectURL(f); try { L.push(await shrink(u)); } finally { URL.revokeObjectURL(u); } } return L;
  }
  const open = async () => { const f = (await pickWeb("fJ"))[0]; return f || null; };
  async function shared() { if (!nat || !P.Ai) return null; const r = await P.Ai.takeImport(); return r && r.path ? (await fetch(C.convertFileSrc(r.path))).blob() : null; }
  // đọc file từng dòng một: bản sao lưu Defect list có thể vài trăm ảnh, không nạp cả file vào bộ nhớ
  async function lines(blob, fn) {
    const R = blob.stream().pipeThrough(new TextDecoderStream()).getReader(); let L = [], i = 0; const one = async () => { const t = L.join("").trim(); L = []; if (t) await fn(JSON.parse(t), i++); };
    for (;;) { const { value, done } = await R.read(); if (done) break; let a = 0, b; while ((b = value.indexOf("\n", a)) >= 0) { L.push(value.slice(a, b)); a = b + 1; await one(); } L.push(value.slice(a)); } await one();
  }
  // true: đã đưa file cho ứng dụng khác; false: người dùng đóng bảng chia sẻ
  async function send(name, text) {
    if (!nat) { const a = document.createElement("a"), u = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 9000); return true; }
    const o = { path: "gui/" + name, directory: "CACHE", encoding: "utf8", recursive: true }, N = 1 << 20; let r = await P.Filesystem.writeFile(Object.assign({ data: text.slice(0, N) }, o)); for (let i = N; i < text.length; i += N) await P.Filesystem.appendFile(Object.assign({ data: text.slice(i, i + N) }, o));
    try { await P.Share.share({ title: name, files: [r.uri], dialogTitle: "Gửi về máy tính" }); return true; } catch (e) { if (/cancel/i.test(e.message || "")) return false; throw e; }
  }
  async function speech() { if (!nat || !P.Ai) return null; const r = await P.Ai.speech({ lang: "vi-VN", prompt: "Nói mô tả" }); return r.result === "missing" ? null : r.text || ""; }
  if (nat && P.Ai && P.Ai.insets) P.Ai.insets().then(r => document.documentElement.style.setProperty("--sat", r.top + "px")).catch(() => {});
  return { nat, kv: box("kv"), ph: box("ph"), photo, open, shared, lines, send, speech, onBack: f => nat && P.App.addListener("backButton", () => { if (!f()) P.App.minimizeApp(); }) };
})();
