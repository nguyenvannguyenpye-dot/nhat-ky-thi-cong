// Phần riêng của bản APK: máy ảnh mở sẵn, gọi Gemini, lưu và gửi file.
// Trang chính (index.html) gọi AI và lưu file qua window.claude.use(...), ở đây thay bằng bản chạy trong máy.
{
const $ = i => document.getElementById(i);
const Cap = window.Capacitor, plug = n => Cap?.Plugins?.[n];
const toast = t => { $('toast').textContent = t; $('toast').hidden = false; setTimeout(() => { if ($('toast').textContent === t) $('toast').hidden = true; }, 3200); };
const b64 = b => new Promise((r, j) => { const f = new FileReader; f.onload = () => r(f.result.slice(f.result.indexOf(',') + 1)); f.onerror = () => j(f.error); f.readAsDataURL(b); });

/* ---------- Gemini ---------- */
const API = 'https://generativelanguage.googleapis.com/v1beta/';
// thử lần lượt: tên bí danh trước, model cụ thể sau, khi model trước hết lượt, quá tải hoặc đã ngừng
const MODELS = ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];
const key = () => localStorage.getItem('hseKey') || '';
const failCode = (st, body) => {
  const t = JSON.stringify(body || '');
  if (st === 400 && /API_KEY_INVALID|API key/i.test(t) || st === 401) return 'bad_key';
  if (st === 403) return 'key_blocked';
  if (st === 429) return 'quota';
  if (st === 404) return 'no_model';
  if (st >= 500) return 'busy';
  return 'api';
};
async function call(path, opt = {}, k = key()) {
  let r;
  try { r = await fetch(API + path, { ...opt, headers: { 'x-goog-api-key': k, ...(opt.body ? { 'Content-Type': 'application/json' } : {}) } }); }
  catch (e) { throw { code: e?.name === 'AbortError' ? 'cancelled' : 'offline' }; }
  const j = await r.json().catch(() => null);
  if (!r.ok) throw { code: failCode(r.status, j) };
  return j;
}
// Gemini trả khung theo [ymin,xmin,ymax,xmax] thang 0-1000; trang chính cần [x1,y1,x2,y2] theo pixel
const toGemini = p => p
  .replace(/"box":\[x1,y1,x2,y2\]/, '"box_2d":[ymin,xmin,ymax,xmax]')
  .replace(/^- box: .*$/m, '- box_2d: [ymin, xmin, ymax, xmax], số nguyên từ 0 đến 1000 theo chiều cao và chiều rộng ảnh.');
const fromGemini = (o, w, h) => ({ note: o?.note || '', items: (Array.isArray(o?.items) ? o.items : []).map(({ box_2d: b, ...i }) => ({ ...i, box: Array.isArray(b) && b.length === 4 ? [b[1] * w / 1000, b[0] * h / 1000, b[3] * w / 1000, b[2] * h / 1000] : [] })) });
async function ask(prompt, { images, signal }) {
  if (!key() && !await askKey()) throw { code: 'no_key' };
  const [, w, h] = /rộng (\d+) px, cao (\d+) px/.exec(prompt).map(Number);
  const body = JSON.stringify({ contents: [{ role: 'user', parts: [{ inline_data: { mime_type: images.type || 'image/jpeg', data: await b64(images) } }, { text: toGemini(prompt) }] }], generationConfig: { responseMimeType: 'application/json' } });
  let err;
  for (const m of MODELS) {
    let j;
    try { j = await call(`models/${m}:generateContent`, { method: 'POST', body, signal }); }
    catch (e) { err = err?.code === 'quota' ? err : e; if (['quota', 'busy', 'no_model'].includes(e.code)) continue; throw e; }
    const t = (j?.candidates?.[0]?.content?.parts || []).filter(x => !x.thought).map(x => x.text || '').join('').replace(/^\s*```(?:json)?|```\s*$/g, '');
    if (!t) throw { code: j?.promptFeedback?.blockReason || j?.candidates?.[0]?.finishReason === 'SAFETY' ? 'refused' : 'api' };
    try { return fromGemini(JSON.parse(t), w, h); } catch { throw { code: 'api' }; }
  }
  throw err;
}

/* ---------- khóa AI ---------- */
let keyDone = null;
function askKey() {
  $('kI').value = key(); $('kErr').hidden = true;
  return new Promise(r => { keyDone = r; $('dKey').showModal(); });
}
$('dKey').addEventListener('close', () => { keyDone?.(!!key()); keyDone = null; });
$('kF').onsubmit = async e => {
  e.preventDefault();
  const k = $('kI').value.trim(), b = $('kOk'), bad = t => { $('kErr').textContent = t; $('kErr').hidden = false; };
  if (!k) return bad('Bạn chưa dán khóa.');
  b.disabled = true; b.textContent = 'Đang kiểm tra…'; $('kErr').hidden = true;
  try { await call('models?pageSize=1', {}, k); localStorage.setItem('hseKey', k); $('dKey').close(); toast('Đã lưu khóa AI'); }
  catch (x) { bad({ bad_key: 'Khóa không đúng. Hãy chép lại cả dòng khóa.', key_blocked: 'Khóa này không được phép dùng Gemini.', offline: 'Không có mạng nên chưa kiểm tra được khóa.' }[x.code] || 'Chưa kiểm tra được khóa. Hãy thử lại.'); }
  finally { b.disabled = false; b.textContent = 'Kiểm tra và lưu'; }
};

/* ---------- lưu file ---------- */
async function save({ filename, data }) {
  const FS = plug('Filesystem'), Share = plug('Share'), d = await b64(data);
  let kept = false;
  try { await FS.writeFile({ path: 'HSE/' + filename, data: d, directory: 'DOCUMENTS', recursive: true }); kept = true; } catch {}
  const { uri } = await FS.writeFile({ path: filename, data: d, directory: 'CACHE' });
  // đóng bảng gửi không phải là lỗi, file đã nằm trong Documents/HSE
  const shared = Share.share({ title: filename, files: [uri], dialogTitle: 'Gửi hoặc mở file' });
  if (kept) shared.catch(() => {}); else await shared.catch(() => { throw { code: 'declined' }; });
}

window.claude = { use: async n => n === 'sample' ? { json: ask } : n === 'downloads' ? { save } : null };

/* ---------- máy ảnh ---------- */
let stream = null, turn = 0;
const camMsg = (t, retry) => {
  $('cMsg').hidden = !t; $('cMsg').textContent = t || '';
  if (retry) { const b = document.createElement('button'); b.textContent = 'Thử lại'; b.style.color = '#12201d'; b.style.background = '#fff'; b.onclick = startCam; $('cMsg').append(b); }
};
function stopCam() { turn++; stream?.getTracks().forEach(t => t.stop()); stream = null; $('cVid').srcObject = null; $('shut').disabled = true; $('cTor').hidden = true; $('cTor').setAttribute('aria-pressed', 'false'); }
async function startCam() {
  stopCam(); const my = turn; camMsg('Đang mở máy ảnh…');
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } } });
    if (my !== turn) { s.getTracks().forEach(t => t.stop()); return; }
    stream = s; $('cVid').srcObject = s; await $('cVid').play();
    if (my !== turn) return;
    // chờ màn tổng quan dựng xong rồi mới cho chụp, tránh hai việc cùng đổi ảnh đang mở
    for (let i = 0; i < 40 && $('stat').hidden && !$('eImg').src; i++) await new Promise(r => setTimeout(r, 100));
    if (my !== turn) return;
    camMsg(''); $('shut').disabled = false;
    const tr = s.getVideoTracks()[0]; $('cTor').hidden = !tr.getCapabilities?.().torch;
    tr.onended = () => { if (my === turn && !$('camv').hidden) camMsg('Máy ảnh đã dừng.', true); };
  } catch (e) {
    if (my !== turn) return;
    camMsg(e?.name === 'NotAllowedError' ? 'App chưa được phép dùng máy ảnh. Mở Cài đặt máy, chọn Ứng dụng, HSE, Quyền, rồi cho phép Máy ảnh.' : 'Không mở được máy ảnh. Có thể app khác đang dùng.', true);
  }
}
function openCam() {
  if (!$('scan').hidden) { toast('AI đang xem ảnh, chờ xong hoặc bấm Dừng.'); return; }
  $('camv').hidden = false; startCam();
}
function closeCam() { $('camv').hidden = true; stopCam(); }
function give(file, input) { const t = new DataTransfer; t.items.add(file); $(input).files = t.files; $(input).dispatchEvent(new Event('change')); }
$('shut').onclick = async () => {
  const v = $('cVid'); if (!v.videoWidth) return;
  $('shut').disabled = true; $('camv').classList.add('fl');
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .93));
  $('camv').classList.remove('fl');
  if (!b) { $('shut').disabled = false; toast('Chưa chụp được, hãy bấm lại.'); return; }
  closeCam(); give(new File([b], 'anh.jpg', { type: 'image/jpeg' }), 'inCam');
};
$('cTor').onclick = async () => { const on = $('cTor').getAttribute('aria-pressed') !== 'true'; try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] }); $('cTor').setAttribute('aria-pressed', on); } catch { toast('Máy không bật được đèn.'); } };
$('cPick').onclick = () => $('inPick').click();
$('inPick').addEventListener('change', () => { if (!$('camv').hidden) closeCam(); });
$('cHome').onclick = () => { closeCam(); $('home').hidden ? $('bBack').click() : window.__app.home(); };
$('cSet').onclick = $('bKey').onclick = askKey;
// mọi nút "Chụp ảnh" trong app mở máy ảnh này thay cho máy ảnh của điện thoại
document.addEventListener('click', e => { const l = e.target.closest('label'); if (l && (l.htmlFor === 'inCam' || l.contains($('inCam')))) { e.preventDefault(); openCam(); } }, true);
document.addEventListener('visibilitychange', () => { if ($('camv').hidden) return; document.hidden ? stopCam() : startCam(); });
// nút quay lại của máy: trả 1 nếu app tự xử lý, 0 thì đưa app xuống nền
window.nkBack = () => {
  const d = [...document.querySelectorAll('dialog[open]')].pop();
  if (d) { d.close(); return 1; }
  if (!$('camv').hidden) return 0;
  if (!$('rep').hidden) $('bRBack').click(); else if (!$('work').hidden) $('bBack').click(); else openCam();
  return 1;
};
openCam();
}
