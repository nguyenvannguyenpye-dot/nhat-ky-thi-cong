# patch21 (15/12/2026):
# 1) Ảnh sai ngày: ảnh của nhật ký cũ (không có EXIF, ví dụ ảnh lưu từ Zalo) còn nằm trong khung ảnh và được
#    xếp trước ảnh mới (sắp theo giờ) nên file 15/12 lấy ảnh 10/12, 12/12. Sửa:
#    - mỗi ảnh ghi thời điểm thêm vào app (added); sang nhật ký ngày mới thì bỏ mọi ảnh khác ngày đã thêm
#      trước lần xuất file gần nhất (có hay không có EXIF);
#    - khi xuất file chỉ lấy ảnh đúng ngày nhật ký nếu có; ảnh khác ngày được đánh dấu ngày trên khung ảnh.
# 2) Sheet Hình ảnh tự thêm/bớt ô theo số ảnh (builder.js), bỏ giới hạn 6 ảnh (tối đa 24).
# 3) Bong bóng chat nổi hiện mỗi khi rời app (Zalo, AI…), không chỉ lúc chờ AI; tạm ẩn khi mở bộ chọn ảnh.
main = rep(main, 'function sortedPhotos() { return S.photoIds.filter(id => photos[id]).sort((a, b) => photos[a].time - photos[b].time); }',
'''const MAXP = 24;
const offDay = p => !!(S.cur && p && dayISO(p.time) !== S.cur.ngay);
function sortedPhotos() { return S.photoIds.filter(id => photos[id]).sort((a, b) => offDay(photos[a]) - offDay(photos[b]) || photos[a].time - photos[b].time); }
function diaryPhotos() {
  const all = sortedPhotos(), same = all.filter(id => !offDay(photos[id]));
  return (same.length ? same : all).slice(0, MAXP);
}''')
main = rep(main, 'function photoSig() { return sortedPhotos().slice(0, 6).join(","); }', 'function photoSig() { return diaryPhotos().join(","); }')
main = rep(main, "  for (const id of sortedPhotos().slice(0, 6)) { const p = photos[id];", "  for (const id of diaryPhotos()) { const p = photos[id];")
main = rep(main, "photos: Math.min(sortedPhotos().length, 6) });", "photos: diaryPhotos().length });")
main = rep(main, "    m.exported = true; S.exportSig = photoSig();", "    m.exported = true; S.exportSig = photoSig(); S.lastExport = Date.now();")
main = rep(main, "`🖼  ${Math.min(ids.length, 6)} ảnh nhật ký · Xem / đổi ảnh`", "`🖼  ${diaryPhotos().length} ảnh nhật ký · Xem / đổi ảnh`")
main = rep(main, '''  head.append(el("span", null, ids.length ? `Ảnh nhật ký: ${Math.min(ids.length, 6)}/6` + (ids.length > 6 ? ` (đang có ${ids.length}, chỉ dùng 6 ảnh đầu)` : "") : ""));''',
'''  { const use = diaryPhotos().length, off = ids.length - use;
    head.append(el("span", null, ids.length ? `Ảnh nhật ký: ${use}` + (off > 0 ? ` (${off} ảnh khác ngày, không dùng)` : "") : "")); }''')
main = rep(main, '''    const p = photos[id], w = el("div"); if (i >= 6) w.className = "extra";''', '''    const p = photos[id], w = el("div"); if (!diaryPhotos().includes(id)) w.className = "extra";''')
main = rep(main, '''    if (S.cur && p.exif && dayISO(p.time) !== S.cur.ngay) w.append(el("span", "warn", vnDate(dayISO(p.time)).slice(0, 5)));
    const x = el("button", null, "×"); x.setAttribute("aria-label", "Bỏ ảnh " + (i + 1));''', '''    if (offDay(p)) w.append(el("span", "warn", vnDate(dayISO(p.time)).slice(0, 5)));
    const x = el("button", null, "×"); x.setAttribute("aria-label", "Bỏ ảnh " + (i + 1));''')
main = rep(main, "  return { blob, w: c.width, h: c.height, time: et || file.lastModified || Date.now(), exif: !!et };",
               "  return { blob, w: c.width, h: c.height, time: et || file.lastModified || Date.now(), exif: !!et, added: Date.now() };")
main = rep(main, "        idbPut(id, { blob: p.blob, w: p.w, h: p.h, time: p.time, exif: p.exif });",
               "        idbPut(id, { blob: p.blob, w: p.w, h: p.h, time: p.time, exif: p.exif, added: p.added });")
main = rep(main, "  if (S.cur && ids.some(id => photos[id].exif && dayISO(photos[id].time) !== S.cur.ngay)) notes.push(`Có ảnh chụp ngày khác ${vnDate(S.cur.ngay)} (đánh dấu trên ảnh).`);",
               "  if (S.cur && ids.some(id => offDay(photos[id]))) notes.push(`Có ảnh chụp ngày khác ${vnDate(S.cur.ngay)} (đánh dấu ngày trên ảnh). Nhật ký chỉ dùng ảnh đúng ngày.`);")
main = rep(main, "  if (isNew && S.cur) S.photoIds = S.photoIds.filter(id => !photos[id] || !photos[id].exif || dayISO(photos[id].time) === data.ngay);\n  S.cur = data;\n",
               "  if (isNew && S.cur) S.photoIds = S.photoIds.filter(id => { const p = photos[id]; return p && (dayISO(p.time) === data.ngay || (p.added || 0) > (S.lastExport || 0)); });\n  S.cur = data;\n")
# bong bóng: hiện mỗi khi rời app; setWanted cũ (tắt sau khi có kết quả AI) không còn tác dụng
main = rep(main, "async function setWanted(w) { if (Bubble && Bubble.setWanted) { try { await Bubble.setWanted({ wanted: !!w }); } catch (e) {} } }",
'''async function setWanted(w) {}
async function holdBubble(h) { if (Bubble && Bubble.setWanted) { try { await Bubble.setWanted({ wanted: !h }); } catch (e) {} } }
holdBubble(false);
document.addEventListener("click", e => { const t = e.target; if (t && t.tagName === "INPUT" && t.type === "file") holdBubble(true); }, true);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") holdBubble(false); });''')
main = rep(main, 'document.addEventListener("visibilitychange", async () => { if (document.visibilityState === "visible" && Bubble && AI.bubble) {',
               'document.addEventListener("visibilitychange", async () => { if (document.visibilityState === "visible" && Bubble && AI.bubble !== false) {')
main = rep(main, '$("bubOn").checked = AI.bubble !== false;\n',
'''$("bubOn").checked = AI.bubble !== false;
if (Bubble) setTimeout(async () => {
  try { const st = await Bubble.status(); if (st.granted && AI.bubble !== false) await Bubble.setEnabled({ enabled: true }); } catch (e) {}
}, 1500);
''')
main = main.replace("(tối đa 6 ảnh, xếp theo giờ chụp)", "(chỉ dùng ảnh đúng ngày nhật ký, xếp theo giờ chụp; sheet Hình ảnh tự thêm/bớt ô theo số ảnh)")
body = body.replace("(tối đa 6 ảnh, xếp theo giờ chụp)", "(chỉ dùng ảnh đúng ngày nhật ký, xếp theo giờ chụp; sheet Hình ảnh tự thêm/bớt ô theo số ảnh)")
