// Phần riêng của bản APK, làm theo app Chụp lỗi nhanh: mở app là bật máy ảnh, gửi ảnh qua app AI trong máy
// (hoặc gọi thẳng Gemini nếu có khóa), bong bóng quay lại, lưu và gửi file.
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
const CFG = Object.assign({ ai: 'claude', auto: true, bub: true }, JSON.parse(localStorage.getItem('hseCfg') || '{}'));
const saveCfg = () => localStorage.setItem('hseCfg', JSON.stringify(CFG));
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
// AI trả khung theo [ymin,xmin,ymax,xmax] thang 0-1000; trang chính cần [x1,y1,x2,y2] theo pixel
const toNorm = p => p
  .replace(/"box":\[x1,y1,x2,y2\]/, '"box_2d":[ymin,xmin,ymax,xmax]')
  .replace(/^- box: .*$/m, '- box_2d: [ymin, xmin, ymax, xmax], số nguyên từ 0 đến 1000 theo chiều cao và chiều rộng ảnh, khung bao sát đối tượng.');
const fromNorm = (o, w, h) => ({ note: o?.note || '', items: (Array.isArray(o?.items) ? o.items : []).map(({ box_2d: b, ...i }) => ({ ...i, box: Array.isArray(b) && b.length === 4 ? [b[1] * w / 1000, b[0] * h / 1000, b[3] * w / 1000, b[2] * h / 1000] : [] })) });
async function ask(prompt, { images, signal }) {
  if (!key()) return viaApp(prompt, images, signal);
  const [, w, h] = /rộng (\d+) px, cao (\d+) px/.exec(prompt).map(Number);
  const body = JSON.stringify({ contents: [{ role: 'user', parts: [{ inline_data: { mime_type: images.type || 'image/jpeg', data: await b64(images) } }, { text: toNorm(prompt) }] }], generationConfig: { responseMimeType: 'application/json' } });
  let err;
  for (const m of MODELS) {
    let j;
    try { j = await call(`models/${m}:generateContent`, { method: 'POST', body, signal }); }
    catch (e) { err = err?.code === 'quota' ? err : e; if (['quota', 'busy', 'no_model'].includes(e.code)) continue; throw e; }
    const t = (j?.candidates?.[0]?.content?.parts || []).filter(x => !x.thought).map(x => x.text || '').join('').replace(/^\s*```(?:json)?|```\s*$/g, '');
    if (!t) throw { code: j?.promptFeedback?.blockReason || j?.candidates?.[0]?.finishReason === 'SAFETY' ? 'refused' : 'api' };
    try { return fromNorm(JSON.parse(t), w, h); } catch { throw { code: 'api' }; }
  }
  throw err;
}

/* ---------- gửi ảnh qua app AI trong máy ---------- */
const Ai = () => plug('Ai'), Bubble = () => plug('Bubble');
const AIS = { claude: ['Claude', 'com.anthropic.claude', 'https://claude.ai/new'], gemini: ['Gemini', 'com.google.android.apps.bard', 'https://gemini.google.com/app'], chatgpt: ['ChatGPT', 'com.openai.chatgpt', 'https://chatgpt.com/'] };
window.__ais = AIS; // cho bài thử trên máy giả lập: đổi sang app nhận ảnh có sẵn ở đó
const HEAD = 'MÃ ẢNH HSE';
// việc đang chờ được ghi lại, để Android có tắt app trong lúc ở app AI thì mở lại vẫn nhận được kết quả
const pend = { get: () => JSON.parse(localStorage.getItem('hsePend') || 'null'), set: v => v ? localStorage.setItem('hsePend', JSON.stringify(v)) : localStorage.removeItem('hsePend') };
let job = null;
const note = (t, err) => { $('aNote').textContent = t; $('aNote').className = err ? 'err' : ''; };
// tìm khối JSON trong câu trả lời; ma là mã ảnh, có ma thì phải khớp để không gắn nhầm lỗi sang ảnh khác
function findAnswer(t, ma) {
  t = String(t || ''); if (t.includes(HEAD)) return null;
  let x = t.match(/\{[\s\S]*"items"[\s\S]*\}/)?.[0]; if (!x) return null;
  for (let k = 0; k < 2; k++) {
    try { const o = JSON.parse(x); return Array.isArray(o.items) && (!ma || String(o.ma) === ma) ? o : null; } catch {}
    x = x.replace(/[“”„]/g, '"').replace(/,\s*([}\]])/g, '$1').replace(/\u00a0/g, ' ');
  }
  return null;
}
function viaApp(prompt, blob, signal) {
  const [, w, h] = /rộng (\d+) px, cao (\d+) px/.exec(prompt).map(Number), id = window.__app.R.id, ma = String(id % 1e6);
  return new Promise((res, rej) => {
    const end = (f, v) => { if (!job) return; job = null; pend.set(null); $('dAi').close(); f(v); };
    job = {
      id, ma, blob, sent: pend.get()?.id === id,
      text: `${HEAD} ${ma}\nXem ảnh đính kèm. CHỈ trả lời bằng MỘT khối mã JSON theo mẫu bên dưới, không giải thích, không tạo file, không dùng công cụ.\n\n` + toNorm(prompt).replace('{"note":""', `{"ma":"${ma}","note":""`),
      ok: o => end(res, fromNorm(o, w, h)), stop: () => end(rej, { code: 'cancelled' }),
    };
    signal.addEventListener('abort', job.stop);
    drawAi();
    if (job.sent) backFromAi(); else note('Ảnh và lời nhắc được gửi sẵn sang app AI. Ở đó bạn bấm gửi, chờ trả lời, bấm Sao chép, rồi quay lại đây.');
    $('aTa').hidden = true; $('aTa').value = '';
    $('dAi').showModal();
  });
}
function drawAi() {
  $('aSeg').innerHTML = Object.entries(AIS).map(([k, v]) => `<button data-ai="${k}" aria-pressed="${k === CFG.ai}">${v[0]}</button>`).join('');
  $('aGo').textContent = (job?.sent ? 'Gửi lại ' : 'Gửi ảnh cho ') + AIS[CFG.ai][0];
}
$('aSeg').onclick = e => { const b = e.target.closest('[data-ai]'); if (b) { CFG.ai = b.dataset.ai; saveCfg(); drawAi(); } };
$('dAi').addEventListener('close', () => job?.stop());
async function bubReady() {
  if (!CFG.bub) return true;
  const g = await Bubble().status().then(r => r.granted, () => false);
  if (g) { await Bubble().setEnabled({ enabled: true }); await Bubble().setWanted({ wanted: true }); return true; }
  if (CFG.bubAsked) return true;
  CFG.bubAsked = true; saveCfg();
  note('Bật "Cho phép hiển thị trên ứng dụng khác" cho HSE để có bong bóng quay lại, rồi về đây bấm gửi lần nữa. Không cần thì cứ quay lại và bấm gửi.');
  await Bubble().requestPermission();
  return false;
}
$('aGo').onclick = async () => {
  const b = $('aGo'), a = AIS[CFG.ai]; b.disabled = true;
  try {
    if (!await bubReady()) return;
    const { uri } = await plug('Filesystem').writeFile({ path: 'hse-ai.jpg', data: await b64(job.blob), directory: 'CACHE' });
    await Ai().writeClip({ text: job.text }).catch(() => {});
    pend.set({ id: job.id, t: Date.now() });
    const r = await Ai().sendPhoto({ package: a[1], text: job.text, file: uri, url: a[2] });
    job.sent = true; drawAi();
    note(r.result === 'shared' ? `Đang chờ ${a[0]} trả lời. Nếu ô chat chỉ có ảnh thì dán lời nhắc vào (đã chép sẵn). Có trả lời thì bấm Sao chép rồi quay lại.` : `Máy chưa có app ${a[0]} nên đã mở trang web. Bạn đính ảnh, dán lời nhắc (đã chép sẵn), rồi sao chép câu trả lời.`);
  } catch { note('Chưa gửi được ảnh sang app AI. Hãy bấm gửi lại hoặc chọn app khác.', true); }
  finally { b.disabled = false; }
};
$('aPaste').onclick = async () => {
  const typed = $('aTa').value.trim(), o = findAnswer(typed || (await Ai().readClip().catch(() => ({}))).value);
  if (o && (!o.ma || String(o.ma) === job.ma)) { job.ok(o); return; }
  if (o) { note('Câu trả lời này là của ảnh khác. Hãy sao chép câu trả lời cho ảnh đang mở.', true); return; }
  $('aTa').hidden = false; $('aTa').focus();
  note(typed ? 'Không thấy kết quả của AI trong đoạn vừa dán. Hãy sao chép cả câu trả lời.' : 'Bộ nhớ tạm chưa có câu trả lời của AI. Bạn dán vào ô dưới rồi bấm Dán kết quả.', true);
};
$('aKey').onclick = async () => { if (await askKey()) { job?.stop(); setTimeout(() => $('bGo').click(), 150); } };
async function backFromAi() {
  if (!job?.sent || document.hidden) return;
  // Android chỉ cho đọc bộ nhớ tạm khi app đã thật sự ở trên cùng
  for (let i = 0; i < 6 && job; i++) {
    await new Promise(r => setTimeout(r, 400));
    const o = findAnswer((await Ai().readClip().catch(() => ({}))).value, job?.ma);
    if (o) { job.ok(o); return; }
  }
  if (job) note('Chưa thấy câu trả lời của AI. Ở app AI, bấm Sao chép dưới câu trả lời rồi quay lại, hoặc bấm Dán kết quả.');
}

/* ---------- khóa Gemini ---------- */
let keyDone = null;
function askKey() {
  $('kI').value = key(); $('kErr').hidden = true; $('kDel').hidden = !key();
  return new Promise(r => { keyDone = r; $('dKey').showModal(); });
}
$('dKey').addEventListener('close', () => { keyDone?.(!!key()); keyDone = null; drawSet(); });
$('kDel').onclick = () => { localStorage.removeItem('hseKey'); $('dKey').close(); toast('Đã bỏ khóa Gemini'); };
$('kF').onsubmit = async e => {
  e.preventDefault();
  const k = $('kI').value.trim(), b = $('kOk'), bad = t => { $('kErr').textContent = t; $('kErr').hidden = false; };
  if (!k) return bad('Bạn chưa dán khóa.');
  b.disabled = true; b.textContent = 'Đang kiểm tra…'; $('kErr').hidden = true;
  try { await call('models?pageSize=1', {}, k); localStorage.setItem('hseKey', k); $('dKey').close(); toast('Đã lưu khóa Gemini'); }
  catch (x) { bad({ bad_key: 'Khóa không đúng. Hãy chép lại cả dòng khóa.', key_blocked: 'Khóa này không được phép dùng Gemini.', offline: 'Không có mạng nên chưa kiểm tra được khóa.' }[x.code] || 'Chưa kiểm tra được khóa. Hãy thử lại.'); }
  finally { b.disabled = false; b.textContent = 'Kiểm tra và lưu'; }
};

/* ---------- cài đặt ---------- */
function drawSet() { $('sAuto').checked = CFG.auto; $('sBub').checked = CFG.bub; $('sKey').textContent = key() ? 'Khóa Gemini: đã có, tự phân tích' : 'Nhập khóa Gemini để tự phân tích'; $('sVer').textContent = 'HSE ' + window.HSE_VER; }
$('bSet').onclick = () => { drawSet(); $('dSet').showModal(); };
$('sAuto').onchange = () => { CFG.auto = $('sAuto').checked; saveCfg(); };
$('sBub').onchange = () => { CFG.bub = $('sBub').checked; CFG.bubAsked = false; saveCfg(); };
$('sKey').onclick = askKey;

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

/* ---------- máy ảnh của điện thoại ---------- */
const ready = async () => { for (let i = 0; i < 60 && $('stat').hidden && !$('eImg').src; i++) await new Promise(r => setTimeout(r, 100)); };
let shooting = false;
async function shoot() {
  if (shooting) return;
  if (!$('scan').hidden) { toast('AI đang xem ảnh, chờ xong hoặc bấm Dừng.'); return; }
  shooting = true; $('camCov').hidden = false;
  try {
    const r = await plug('Camera').getPhoto({ quality: 88, width: 2000, height: 2000, resultType: 'uri', source: 'CAMERA', correctOrientation: true, saveToGallery: false });
    const b = await (await fetch(r.webPath)).blob();
    // chờ màn tổng quan dựng xong, tránh hai việc cùng đổi ảnh đang mở
    await ready();
    const t = new DataTransfer; t.items.add(new File([b], 'anh.jpg', { type: 'image/jpeg' }));
    $('inCam').files = t.files; $('inCam').dispatchEvent(new Event('change'));
  } catch (e) { if (!/cancel/i.test(e?.message || '')) toast('Không mở được máy ảnh. Hãy bấm nút chụp lần nữa.'); }
  finally { shooting = false; $('camCov').hidden = true; }
}
$('shut').onclick = shoot;
$('camCov').onclick = () => { $('camCov').hidden = true; };
$('nBB').onclick = () => { if ($('recs').hidden) toast('Chụp ảnh trước rồi mới lập biên bản.'); else $('bNew').click(); };
// biểu tượng máy ảnh ở màn ảnh cũng mở máy ảnh này
document.addEventListener('click', e => { const l = e.target.closest('label'); if (l?.htmlFor === 'inCam') { e.preventDefault(); shoot(); } }, true);

let away = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { away = Date.now(); return; }
  setTimeout(() => Bubble()?.setWanted({ wanted: false }), 300);
  if (job) backFromAi();
  // để lâu rồi mở lại từ màn tổng quan thì cũng bật máy ảnh ngay như lúc mới mở
  else if (CFG.auto && !shooting && Date.now() - away > 60000 && !$('home').hidden && !document.querySelector('dialog[open]')) shoot();
});
// nút quay lại của máy: trả 1 nếu app tự xử lý, 0 thì đưa app xuống nền
window.nkBack = () => {
  const d = [...document.querySelectorAll('dialog[open]')].pop();
  if (d) { d.close(); return 1; }
  if (!$('rep').hidden) { $('bRBack').click(); return 1; }
  if (!$('work').hidden) { $('bBack').click(); return 1; }
  return 0;
};
addEventListener('load', async () => {
  const p = pend.get();
  if (p && Date.now() - p.t < 36e5) {
    await ready();
    const b = document.querySelector(`#rows [data-id="${p.id}"]`);
    if (b) { b.click(); await new Promise(r => setTimeout(r, 600)); $('bGo').click(); return; }
  }
  pend.set(null);
  if (CFG.auto) shoot();
});
}
