# patch20 (12/12/2026): mục thời tiết luôn có dải nhiệt độ.
# - Lệnh AI: báo cáo thiếu nhiệt độ thì chỉ ghi tình trạng, không hỏi lại (app tự tra).
# - Trước khi xuất Excel: thời tiết chưa có nhiệt độ thì app tự tra nhiệt độ thấp nhất/cao nhất
#   của ngày báo cáo tại Bãi Xép (Open-Meteo, miễn phí, không cần khóa), ghi dạng
#   "Nắng, dải nhiệt độ từ 24 - 28 °C" giống nhật ký lập trên máy tính.
# - Mất mạng: nhắn "nhiệt độ 24-28" là app tự điền và cập nhật file, không cần gửi AI.
main = rep(main, '''- thoi_tiet: dạng "Nắng, dải nhiệt độ từ 26 - 29 °C". Tình trạng theo báo cáo. Thiếu nhiệt độ thì chỉ ghi tình trạng (ví dụ "Nắng") và thêm vào can_xac_nhan "Báo cáo thiếu nhiệt độ".''',
'''- thoi_tiet: dạng "Nắng, dải nhiệt độ từ 26 - 29 °C". Tình trạng theo báo cáo. Báo cáo thiếu nhiệt độ thì chỉ ghi tình trạng (ví dụ "Nắng"), KHÔNG hỏi lại và không đưa vào can_xac_nhan (app tự tra nhiệt độ).''')

main = rep(main, '''async function exportFile(m, btn) {
  if (btn) btn.disabled = true;
  try {
''', '''// ---------- dải nhiệt độ ----------
const TEMP_LOC = { lat: 13.709, lon: 109.226 }; // Bãi Xép, Ghềnh Ráng, Quy Nhơn
const hasTemp = t => /\\d\\s*(?:°|độ|oC\\b)/i.test(String(t || "")) || /nhiệt\\s*độ[^\\d]{0,12}\\d/i.test(String(t || ""));
function withTemp(t, lo, hi) {
  const tt = String(t || "").replace(/[\\s,;.]+$/, "").trim();
  const r = lo === hi ? `nhiệt độ ${lo} °C` : `dải nhiệt độ từ ${lo} - ${hi} °C`;
  return tt ? tt + ", " + r : r[0].toUpperCase() + r.slice(1);
}
function tempCache() { try { return JSON.parse(localStorage.getItem("nk-temp") || "{}"); } catch (e) { return {}; } }
async function fetchTemp(iso) {
  const c = tempCache(); if (c[iso]) return c[iso];
  const PJ = PJget(), lat = +PJ.lat || TEMP_LOC.lat, lon = +PJ.lon || TEMP_LOC.lon;
  const q = `?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FBangkok&start_date=${iso}&end_date=${iso}`;
  const days = (Date.parse(iso) - Date.now()) / 864e5;
  const urls = days > -80 ? ["https://api.open-meteo.com/v1/forecast" + q, "https://archive-api.open-meteo.com/v1/archive" + q]
    : ["https://archive-api.open-meteo.com/v1/archive" + q, "https://api.open-meteo.com/v1/forecast" + q];
  let err = null;
  for (const u of urls) {
    try {
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 9000);
      const r = await fetch(u, { signal: ac.signal }); clearTimeout(tm);
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = await r.json(), d = j && j.daily || {};
      const lo = (d.temperature_2m_min || [])[0], hi = (d.temperature_2m_max || [])[0];
      if (lo == null || hi == null) throw new Error("không có số liệu");
      const v = [Math.round(lo), Math.round(hi)];
      const c2 = tempCache(); c2[iso] = v; try { localStorage.setItem("nk-temp", JSON.stringify(c2)); } catch (e) {}
      return v;
    } catch (e) { err = e; }
  }
  throw err || new Error("không tra được");
}
function setDayTemp(d, t) {
  if (S.cur && S.cur.ngay === d.ngay && S.cur !== d) S.cur.thoi_tiet = t;
  for (const k of S.msgs) if (k.kind === "card" && k.data && k.data.ngay === d.ngay && k.data !== d) k.data.thoi_tiet = t;
  d.thoi_tiet = t; save();
}
async function ensureTemp(d) {
  if (!d || !d.ngay || hasTemp(d.thoi_tiet)) return true;
  try { const [lo, hi] = await fetchTemp(d.ngay); setDayTemp(d, withTemp(d.thoi_tiet, lo, hi)); return true; }
  catch (e) { toast("Chưa tra được nhiệt độ ngày " + d.ngay.split("-").reverse().join("/") + (navigator.onLine === false ? " (mất mạng)" : "") + ". Nhắn “nhiệt độ 24-28” để bổ sung vào nhật ký.", 9000); return false; }
}
// "nhiệt độ 24-28", "24 - 28 độ", "24-28°C" → điền tay, không qua AI
const TEMP_MSG = /^\\s*(?:(?:dải\\s+)?nhiệt\\s*độ\\s*(?:từ|là|:)?\\s*)?(\\d{1,2})\\s*(?:°\\s*c?|độ)?\\s*(?:-|–|—|đến|tới|~)\\s*(\\d{1,2})\\s*(?:°\\s*c?|độ\\s*c?|oc)?\\s*\\.?\\s*$/i;
function manualTemp(t) {
  const m = String(t).match(TEMP_MSG); if (!m || !S.cur) return false;
  if (!/nhiệt|độ|°|oc/i.test(t)) return false;
  let lo = +m[1], hi = +m[2]; if (lo > hi) [lo, hi] = [hi, lo];
  if (hi > 50) return false;
  const base = String(S.cur.thoi_tiet || "").replace(/,?\\s*(?:dải\\s+)?nhiệt\\s*độ.*$/i, "").replace(/,?\\s*\\d{1,2}\\s*(?:-|–)\\s*\\d{1,2}\\s*°\\s*C.*$/i, "").trim();
  setDayTemp(S.cur, withTemp(base, lo, hi));
  const c = [...S.msgs].reverse().find(k => k.kind === "card" && k.data && k.data.ngay === S.cur.ngay);
  toast("Đã ghi thời tiết: " + S.cur.thoi_tiet);
  if (c) { c.data = S.cur; exportFile(c); }
  return true;
}
window.NKT = { hasTemp, withTemp, fetchTemp, ensureTemp, manualTemp, files, get S() { return S; } };
async function exportFile(m, btn) {
  if (btn) btn.disabled = true;
  try {
    await ensureTemp(m.data);
''')

main = rep(main, '''    t = r; toast("Ô chat nhận nhầm lệnh gửi AI, app đã lấy lại phần báo cáo bên trong.");
  }
''', '''    t = r; toast("Ô chat nhận nhầm lệnh gửi AI, app đã lấy lại phần báo cáo bên trong.");
  }
  if (manualTemp(t)) { save(); render(); return; }
''')
