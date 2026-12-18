import re, shutil, os
import os.path as _p
A=_p.dirname(_p.abspath(__file__))+'/'
OUT=_p.join(A,'..','www')
main=open(A+'main.js',encoding='utf-8').read()
head=open(A+'head.html',encoding='utf-8').read()
body=open(A+'body.html',encoding='utf-8').read()
builder=''.join(l for l in open(A+'builder.js',encoding='utf-8') if not l.startswith('if (typeof module'))
def rep(s,a,b,cnt=1):
    assert a in s, a[:60]; return s.replace(a,b,cnt)

# --- RULES: ask for one json code block
main=rep(main,'CHỈ TRẢ VỀ MỘT ĐỐI TƯỢNG JSON, không kèm chữ khác:','CHỈ TRẢ VỀ MỘT KHỐI MÃ \\`\\`\\`json CHỨA ĐÚNG MỘT ĐỐI TƯỢNG JSON, không kèm chữ khác:')

# --- replace ask() with prompt flow + result parsing
i=main.index('let ctl = null, busy = false;'); j=main.index('// ---------- Excel ----------')
main=main[:i]+r'''let ctl = null, busy = false;
function buildPrompt(texts) {
  const now = new Date();
  let p = RULES + `\n\nHôm nay là ${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}.`;
  if (S.cur) p += `\n\nNHẬT KÝ HIỆN TẠI (JSON):\n${JSON.stringify(S.cur)}`;
  p += `\n\nTIN NHẮN MỚI CỦA NGƯỜI DÙNG (theo thứ tự):\n` + texts.map((t, i) => `--- tin ${i + 1} ---\n${t}`).join("\n");
  return p;
}
function findJSON(t) {
  t = String(t).replace(/<think>[\s\S]*?<\/think>/g, "").replace(/[“”]/g, '"');
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i); if (fence) t = fence[1];
  const s = t.indexOf("{"); if (s < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let k = s; k < t.length; k++) {
    const c = t[k];
    if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true; else if (c === "{") depth++; else if (c === "}" && --depth === 0) {
      const raw = t.slice(s, k + 1);
      for (const v of [raw, raw.replace(/,\s*([}\]])/g, "$1")]) { try { return JSON.parse(v); } catch (e) {} }
      return null;
    }
  }
  return null;
}
const looksJSON = t => /\{[\s\S]*"(ngay|data|loai)"\s*:/.test(t);
function handleResult(text) {
  const res0 = findJSON(text);
  if (!res0) { push({ role: "bot", kind: "text", text: "Mình chưa đọc được kết quả AI. Hãy sao chép nguyên khối mã AI trả về (bấm nút Sao chép ở khối mã) rồi dán lại." }); return; }
  const res = res0.data || res0.loai ? res0 : { loai: "moi", data: res0 };
  const data = norm(res.data);
  const q = res.cau_hoi ? String(res.cau_hoi) : null;
  if (!data) { push({ role: "bot", kind: "text", text: q ? "AI hỏi: " + q : "Kết quả AI chưa có ngày báo cáo. Hãy bổ sung ngày vào báo cáo rồi gửi lại." }); return; }
  const isNew = !S.cur || S.cur.ngay !== data.ngay;
  if (isNew && S.cur) S.photoIds = S.photoIds.filter(id => !photos[id] || !photos[id].exif || dayISO(photos[id].time) === data.ngay);
  S.cur = data;
  const cm = push({ role: "bot", kind: "card", data, notes: res.tom_tat || {}, question: q, edit: !isNew });
  exportFile(cm).then(() => { if (q) push({ role: "bot", kind: "text", text: "AI ghi chú: " + q }); });
}
const C0 = window.Capacitor;
const Cap = C0 && ((C0.isNativePlatform && C0.isNativePlatform()) || (C0.getPlatform && C0.getPlatform() !== "web")) ? C0 : null;
const P = name => !Cap ? null : (Cap.Plugins && Cap.Plugins[name]) || (Cap.registerPlugin ? Cap.registerPlugin(name) : null);
const Share = P("Share"), FS = P("Filesystem"), Clip = P("Clipboard");
async function copyText(t) {
  if (Clip) { await Clip.write({ string: t }); return; }
  await navigator.clipboard.writeText(t);
}
async function readClip() {
  if (Clip) { const r = await Clip.read(); return r && r.value || ""; }
  return navigator.clipboard.readText();
}
function promptBubble(m) {
  const b = el("div", "b pr");
  b.append(el("b", null, "Đã soạn lệnh cho AI"));
  b.append(el("p", null, "1. Bấm “Gửi sang AI” và chọn ChatGPT, Gemini hoặc Claude (hoặc Sao chép rồi dán vào AI)."));
  b.append(el("p", null, "2. Sao chép khối mã AI trả về, quay lại đây bấm “Dán kết quả”."));
  const row = el("div", "pra");
  const s = el("button", "btn", "Gửi sang AI"), c = el("button", "btn o", "Sao chép"), v = el("button", "btn o", "Dán kết quả");
  const st = el("time", null, (m.status ? m.status + " · " : "") + hhmm(m.t));
  const set = t => { m.status = t; save(); st.textContent = t + " · " + hhmm(m.t); };
  s.onclick = async () => {
    try {
      if (Share) await Share.share({ text: m.prompt, dialogTitle: "Gửi lệnh sang AI" });
      else if (navigator.share) await navigator.share({ text: m.prompt });
      else { await copyText(m.prompt); set("Đã sao chép"); return; }
      set("Đã gửi sang AI");
    } catch (e) { if (!/cancel|abort/i.test(String(e && (e.message || e.name)))) { try { await copyText(m.prompt); set("Đã sao chép, hãy dán vào AI"); } catch (x) { set("Không gửi được"); } } }
  };
  c.onclick = async () => { try { await copyText(m.prompt); set("Đã sao chép"); } catch (e) { set("Không sao chép được"); } };
  v.onclick = async () => {
    try { const t = await readClip(); if (!t.trim()) { set("Bộ nhớ tạm đang trống"); return; } push({ role: "me", kind: "text", text: t.length > 400 ? "📋 Kết quả AI (" + t.length + " ký tự)" : t }); handleResult(t); }
    catch (e) { set("Không đọc được bộ nhớ tạm, hãy dán vào ô nhập"); msg.focus(); }
  };
  row.append(s, c, v); b.append(row, st);
  return b;
}

'''+main[j:]

# --- render prompt kind
main=rep(main,'    else if (m.kind === "file") log.append(bubble("bot", fileBubble(m)));','    else if (m.kind === "file") log.append(bubble("bot", fileBubble(m)));\n    else if (m.kind === "prompt") log.append(bubble("bot", promptBubble(m)));')

# --- send()
i=main.index('function send() {'); j=main.index('sendBtn.onclick = send;')
main=main[:i]+r'''function send() {
  const t = msg.value.trim(); if (!t || busy) return;
  msg.value = ""; grow(); updSend(); try { localStorage.removeItem("nk-draft"); } catch (e) {}
  if (looksJSON(t)) { push({ role: "me", kind: "text", text: t.length > 400 ? "📋 Kết quả AI (" + t.length + " ký tự)" : t }); handleResult(t); return; }
  push({ role: "me", kind: "text", text: t });
  push({ role: "bot", kind: "prompt", prompt: buildPrompt([t]) });
}
'''+main[j:]

# --- renderQueue: no network needed
i=main.index('function renderQueue() {'); j=main.index('function list(items)')
main=main[:i]+'function renderQueue() { $("queue").textContent = ""; }\n'+main[j:]
main=rep(main,'window.addEventListener("online", renderQueue); window.addEventListener("offline", renderQueue);','')
main=rep(main,'if (!window.ExcelJS) throw new Error(navigator.onLine === false ? "Thư viện Excel chưa tải được vì mất mạng lúc mở app. Có mạng lại hãy mở lại app." : "Thư viện Excel chưa tải xong, thử lại sau vài giây.");','if (!window.ExcelJS) throw new Error("Thư viện Excel chưa tải xong, thử lại sau vài giây.");')

# --- saveFile native
i=main.index('function showTip() {'); j=main.index('// ---------- input ----------')
main=main[:i]+r'''async function writeNative(m, blob, dir) {
  const data = await b64(blob);
  await FS.writeFile({ path: m.name, data, directory: dir, recursive: true });
  return (await FS.getUri({ path: m.name, directory: dir })).uri;
}
async function saveFile(m, btn, label) {
  const blob = files[m.id]; if (!blob) return;
  btn.disabled = true;
  const set = t => { m.status = t; save(); render(); };
  try {
    if (Cap) {
      if (label === "Chuyển tiếp") {
        const uri = await writeNative(m, blob, "CACHE");
        try { await Share.share({ title: m.name, files: [uri], dialogTitle: "Chuyển tiếp nhật ký" }); set("Đã chuyển tiếp"); }
        catch (e) { set(/cancel/i.test(String(e && e.message)) ? "Đã hủy" : "Không chia sẻ được: " + (e && e.message || "lỗi")); }
      } else {
        try { await writeNative(m, blob, "DOCUMENTS"); set("Đã lưu vào thư mục Documents"); }
        catch (e) { const uri = await writeNative(m, blob, "CACHE"); await Share.share({ title: m.name, files: [uri], dialogTitle: "Lưu file nhật ký" }); set("Đã mở bảng lưu / chia sẻ"); }
      }
      return;
    }
    const file = new File([blob], m.name, { type: XLSX });
    if (label === "Chuyển tiếp" && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: m.name }); set("Đã chuyển tiếp"); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = m.name; document.body.append(a); a.click(); a.remove();
    set("Đã tải về");
  } catch (e) {
    set(e && e.name === "AbortError" ? "Đã hủy" : "Không lưu được: " + (e && e.message || "lỗi"));
  } finally { btn.disabled = false; }
}

'''+main[j:]
assert 'claude.use' not in main

main=rep(main,'files = [...files].filter(f => /^image\\//.test(f.type) || /\\.(jpe?g|png|webp|heic)$/i.test(f.name));','files = [...files].filter(f => !/^(video|audio|text)\\//.test(f.type));')
# --- head: local exceljs, prompt bubble css
head=re.sub(r'<script defer src="https://cdnjs[^>]*></script>','<script src="exceljs.min.js"></script><script src="capacitor.js"></script>',head)
head=rep(head,'</style>','.b.pr{max-width:min(88%,520px)}.b.pr p{margin:6px 0 0;font-size:14px;color:var(--mute)}\n.pra{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 4px}.pra .btn{min-height:38px;padding:0 14px;font-size:14px}\n</style>')
# --- body: help text
body=re.sub(r'<ol>.*?</ol>','''<ol>
    <li>Sao chép báo cáo nhà thầu trong Zalo, dán vào ô <b>Tin nhắn</b> rồi bấm gửi. App soạn sẵn một lệnh cho AI.</li>
    <li>Bấm <b>Gửi sang AI</b>, chọn ChatGPT, Gemini hoặc Claude (bản miễn phí). Hoặc bấm <b>Sao chép</b> rồi dán vào AI.</li>
    <li>AI trả về một khối mã. Bấm nút sao chép của khối mã, quay lại app bấm <b>Dán kết quả</b> (hoặc dán vào ô nhập rồi gửi). App tự điền vào mẫu và xuất file Excel.</li>
    <li>Bấm biểu tượng ảnh để thêm ảnh hiện trường (tối đa 6 ảnh, xếp theo giờ chụp). Bấm × để bỏ ảnh sai, + để thêm. Đổi ảnh sau khi có file thì bấm <b>Cập nhật file</b>.</li>
    <li>Bấm nút <b>Chuyển tiếp</b> để gửi qua Zalo, Drive, Messenger… Nút <b>Tải về</b> lưu vào thư mục Documents.</li>
    <li>Muốn sửa nội dung thì nhắn tiếp như “HM09 là 18 người”, app soạn lệnh đính chính để gửi lại AI.</li>
    <li>Sang ngày khác bấm dấu <b>+</b> ở trên để bắt đầu báo cáo mới.</li>
  </ol>''',body,flags=re.S)
body=re.sub(r'<p><b>Thêm vào màn hình chính:.*?</p>\s*<p style="color:var\(--mute\);font-size:13px">.*?</p>','<p style="color:var(--mute);font-size:13px">App miễn phí: việc tạo file, gán ảnh và xuất Excel chạy ngay trên điện thoại, không cần mạng. Chỉ bước nhờ AI đọc báo cáo là dùng app AI bạn chọn.</p>',body,flags=re.S)
body=body.replace('File đã tải hoặc đã lưu Drive vẫn giữ nguyên.','File đã tải hoặc đã chuyển tiếp vẫn giữ nguyên.')
main=main.replace('Sao chép nguyên văn tin nhắn của nhà thầu và gửi vào đây, kèm ảnh hiện trường. Mình sẽ sửa chính tả, xếp đúng mẫu Ban QLDA và xuất file Excel.','Dán tin nhắn của nhà thầu vào đây và gửi. App soạn lệnh để bạn gửi sang AI miễn phí (ChatGPT, Gemini, Claude), dán kết quả về là app tự điền mẫu, gán ảnh và xuất file Excel.')
exec(open(A+'patch2.py',encoding='utf-8').read())
exec(open(A+'patch3.py',encoding='utf-8').read())
exec(open(A+'patch4.py',encoding='utf-8').read())
exec(open(A+'patch5.py',encoding='utf-8').read())
exec(open(A+'patch6.py',encoding='utf-8').read())
exec(open(A+'patch7.py',encoding='utf-8').read())
exec(open(A+'patch8.py',encoding='utf-8').read())
exec(open(A+'patch9.py',encoding='utf-8').read())
exec(open(A+'patch10.py',encoding='utf-8').read())
exec(open(A+'patch11.py',encoding='utf-8').read())
exec(open(A+'patch12.py',encoding='utf-8').read())
exec(open(A+'patch13.py',encoding='utf-8').read())
exec(open(A+'patch14.py',encoding='utf-8').read())
exec(open(A+'patch15.py',encoding='utf-8').read())
exec(open(A+'patch16.py',encoding='utf-8').read())
exec(open(A+'patch17.py',encoding='utf-8').read())
exec(open(A+'patch18.py',encoding='utf-8').read())
exec(open(A+'patch19.py',encoding='utf-8').read())
exec(open(A+'patch20.py',encoding='utf-8').read())
exec(open(A+'patch21.py',encoding='utf-8').read())
exec(open(A+'patch22.py',encoding='utf-8').read())
exec(open(A+'patch23.py',encoding='utf-8').read())
exec(open(A+'patch24.py',encoding='utf-8').read())
os.makedirs(OUT,exist_ok=True)
open(OUT+'/index.html','w',encoding='utf-8').write(head+body+'<script>\n'+builder+main+'</script>\n</body></html>')
print('exceljs.min.js giữ nguyên trong www/')
print('ok')
