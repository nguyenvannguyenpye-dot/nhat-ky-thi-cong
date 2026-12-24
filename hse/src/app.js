// Phần riêng của bản APK, làm theo app Chụp lỗi nhanh: mở app là bật máy ảnh, nói để ghi mô tả, lưu và gửi file.
// Trang chính (index.html) lưu file qua window.claude.use('downloads'), ở đây thay bằng bản chạy trong máy.
{
const $ = i => document.getElementById(i);
const Cap = window.Capacitor, plug = n => Cap?.Plugins?.[n];
const toast = t => { $('toast').textContent = t; $('toast').hidden = false; setTimeout(() => { if ($('toast').textContent === t) $('toast').hidden = true; }, 3200); };
const b64 = b => new Promise((r, j) => { const f = new FileReader; f.onload = () => r(f.result.slice(f.result.indexOf(',') + 1)); f.onerror = () => j(f.error); f.readAsDataURL(b); });

const CFG = Object.assign({ auto: true }, JSON.parse(localStorage.getItem('hseCfg') || '{}'));
const saveCfg = () => localStorage.setItem('hseCfg', JSON.stringify(CFG));
// bản cũ có phân tích AI: xóa khóa và việc đang chờ còn lưu trên máy
for (const k of ['hseKey', 'hsePend', 'hseSent']) localStorage.removeItem(k);

/* ---------- cài đặt ---------- */
async function drawSet() {
  $('sAuto').checked = CFG.auto; $('sVer').textContent = 'HSE ' + window.HSE_VER;
  const h = window.__app.HD; $('sHDs').textContent = h ? `${h.name}, ${h.cl.filter(c => c.on).length} điều khoản phạt` : 'Chưa nạp. Dùng làm căn cứ cho biên bản phạt';
}
$('bSet').onclick = async () => { await window.__app.loadHD(); drawSet(); $('dSet').showModal(); };
$('sAuto').onchange = () => { CFG.auto = $('sAuto').checked; saveCfg(); };
$('sHD').onclick = () => window.__app.hd();
$('dHD').addEventListener('close', drawSet);

/* ---------- nói để ghi mô tả ---------- */
// ---------- chuẩn hóa lời nói: tên trục ----------
const VF_LET = { "a": "A", "bê": "B", "bờ": "B", "xê": "C", "cê": "C", "dê": "D", "đê": "D", "đờ": "D", "e": "E", "ê": "E", "ép": "F", "gờ": "G", "giê": "G", "hát": "H", "i": "I", "ca": "K", "ka": "K", "lờ": "L", "em": "M", "mờ": "M", "en": "N", "nờ": "N", "ô": "O", "o": "O", "pê": "P", "pờ": "P", "quy": "Q", "ét": "S", "tê": "T", "u": "U", "vê": "V", "ích": "X", "y": "Y", "dét": "Z" };
const VF_NUM = { "một": 1, "mốt": 1, "hai": 2, "ba": 3, "bốn": 4, "tư": 4, "năm": 5, "lăm": 5, "sáu": 6, "bảy": 7, "tám": 8, "chín": 9 };
const VF_DASH = ["gạch ngang", "gạch nối", "gạch", "ngang", "đến", "tới"], VF_SLASH = ["gạch chéo", "xẹt", "xẹc", "sẹt", "sẹc", "xét", "chéo", "trên"];
function voiceFix(t) {
  t = String(t || "").replace(/\s+/g, " ").trim().replace(/(\d+)\s*phẩy\s*(\d+)/gi, "$1,$2");
  const w = [], glue = [];
  t.split(" ").forEach(x => x.split(/([\/\-–])/).filter(Boolean).forEach((p, k) => { w.push(p); glue.push(k > 0); }));
  const out = [];
  const low = i => (w[i] || "").toLowerCase();
  const sepAt = i => { for (const [list, k] of [[VF_SLASH, "/"], [VF_DASH, "-"]]) for (const s of list) { const n = s.split(" ").length; if (w.slice(i, i + n).join(" ").toLowerCase() === s) return [k, n]; } if (w[i] === "/") return ["/", 1]; if (w[i] === "-" || w[i] === "–") return ["-", 1]; return null; };
  const itemAt = i => {
    const x = low(i);
    if (/^[a-z]\d{0,2}'?$/i.test(w[i] || "") || /^[A-Z]{2}\d{0,2}$/.test(w[i] || "")) return [w[i].toUpperCase(), 1, "L"];
    if (/^\d{1,3}[a-z]?'?$/i.test(w[i] || "")) return [w[i].toUpperCase(), 1, "N"];
    if (VF_LET[x]) return [VF_LET[x], 1, "L"];
    if (x === "mười") { const d = VF_NUM[low(i + 1)]; return d > 0 ? [String(10 + d), 2, "N"] : ["10", 1, "N"]; }
    if (VF_NUM[x] !== undefined) {
      if (low(i + 1) === "mươi") { const d = VF_NUM[low(i + 2)]; return d !== undefined && d > 0 ? [String(VF_NUM[x] * 10 + d), 3, "N"] : [String(VF_NUM[x] * 10), 2, "N"]; }
      return [String(VF_NUM[x]), 1, "N"];
    }
    return null;
  };
  for (let i = 0; i < w.length;) {
    if (low(i) === "chục" && !VF_NUM[low(i - 1)] && itemAt(i + 1) && itemAt(i + 1)[2] === "L") w[i] = "trục"; // giọng Nam: "trục" hay bị nhận thành "chục"
    if (low(i) !== "trục") { out.push((glue[i] && out.length ? "\u0000" : "") + w[i]); i++; continue; }
    out.push(w[i]); i++;
    const groups = [[]]; let j = i, last = null;
    while (j < w.length) {
      const it = itemAt(j);
      if (it) {
        const g = groups[groups.length - 1];
        if (last && last[2] === "L" && it[2] === "L" && g.length) g[g.length - 1] += it[0]; else g.push(it[0]);
        last = it; j += it[1]; i = j; continue;
      }
      const sp = sepAt(j);
      if (sp && last && itemAt(j + sp[1])) { if (sp[0] === "/") groups.push([]); last = null; j += sp[1]; continue; }
      break;
    }
    const gs = groups.filter(g => g.length);
    if (!gs.length) continue;
    out.push(gs.map(g => gs.length > 1 && g.length > 1 ? "(" + g.join("-") + ")" : g.join("-")).join("/"));
  }
  let r = out.join(" ").replace(/ \u0000/g, "").replace(/\s+([,.;:])/g, "$1");
  return r.charAt(0).toUpperCase() + r.slice(1);
}
window.hseSpeech = async () => {
  try {
    const r = await plug('Speech').speech({ lang: 'vi-VN', prompt: 'Nói mô tả lỗi' });
    if (r.result === 'missing') toast('Máy chưa có dịch vụ nhận giọng nói của Google. Dùng nút micro trên bàn phím.');
    return r.result === 'ok' ? voiceFix(r.text) : '';
  } catch { toast('Không nhận được giọng nói. Dùng nút micro trên bàn phím.'); return ''; }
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

window.claude = { use: async n => n === 'downloads' ? { save } : null };

/* ---------- máy ảnh của điện thoại ---------- */
const ready = async () => { for (let i = 0; i < 60 && $('stat').hidden && !$('eImg').src; i++) await new Promise(r => setTimeout(r, 100)); };
let shooting = false;
async function shoot() {
  if (shooting) return;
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
$('shut').onclick = window.hseShoot = shoot;
$('camCov').onclick = () => { $('camCov').hidden = true; };
$('nBB').onclick = () => { if ($('recs').hidden) toast('Chụp ảnh trước rồi mới lập biên bản.'); else $('bNew').click(); };
// biểu tượng máy ảnh ở màn ảnh cũng mở máy ảnh này
document.addEventListener('click', e => { const l = e.target.closest('label'); if (l?.htmlFor === 'inCam') { e.preventDefault(); shoot(); } }, true);

// để lâu rồi mở lại từ màn tổng quan thì cũng bật máy ảnh ngay như lúc mới mở
let away = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { away = Date.now(); return; }
  const long = away && Date.now() - away > 60000; away = 0;
  if (long && CFG.auto && !shooting && !$('home').hidden && !document.querySelector('dialog[open]')) shoot();
});
// nút quay lại của máy: trả 1 nếu app tự xử lý, 0 thì đưa app xuống nền
window.nkBack = () => {
  const d = [...document.querySelectorAll('dialog[open]')].pop();
  if (d) { d.close(); return 1; }
  if (!$('rep').hidden) { $('bRBack').click(); return 1; }
  if (!$('work').hidden) { $('bBack').click(); return 1; }
  return 0;
};
addEventListener('load', async () => { await ready(); if (CFG.auto) shoot(); });
}
