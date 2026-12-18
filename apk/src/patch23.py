# patch23 (18/12/2026): xuất file xong thì dọn sạch ảnh khỏi khung dưới ô nhập (ảnh đã nằm trong file).
# - Ảnh của file được nhớ theo file (S.filePhotos[id]) và theo ngày (S.autoCleared).
# - Đính chính / cập nhật cùng ngày: app tự lấy lại ảnh của file trước rồi xuất lại.
# - "Xem / đổi n ảnh" trên thẻ file của nhật ký đang làm: đưa ảnh của file đó trở lại khung để đổi.
main = rep(main, '''async function exportFile(m, btn) {
  if (btn) btn.disabled = true;
  try {
''', '''async function restorePhotos(pids) {
  for (const id of pids || []) if (!photos[id]) { try { const v = await idbGet(id); if (v && v.blob) photos[id] = Object.assign(v, { url: URL.createObjectURL(v.blob) }); } catch (e) {} }
  const add = (pids || []).filter(id => photos[id] && !S.photoIds.includes(id)); S.photoIds.push(...add); return add.length;
}
async function exportFile(m, btn) {
  if (btn) btn.disabled = true;
  try {
    if (S.autoCleared && m.data && S.autoCleared.ngay === m.data.ngay) { await restorePhotos(S.autoCleared.pids); S.autoCleared = null; }
''')
main = rep(main, '''    push({ id, role: "bot", kind: "file", name: fileName(m.data), size: blob.size, photos: diaryPhotos().length });''',
'''    const usedP = diaryPhotos();
    push({ id, role: "bot", kind: "file", name: fileName(m.data), size: blob.size, photos: diaryPhotos().length });''')
main = rep(main, '''  } catch (e) {
    push({ role: "bot", kind: "text", text: "Không tạo được file: "''', '''    S.filePhotos = Object.assign(S.filePhotos || {}, { [id]: usedP });
    S.autoCleared = { ngay: m.data.ngay, pids: usedP }; S.photoIds = []; trayNote = ""; S.exportSig = photoSig(); save(); render();
  } catch (e) {
    push({ role: "bot", kind: "text", text: "Không tạo được file: "''')
main = rep(main, '''e.onclick = () => { if (!sortedPhotos().length) { $("file").click(); return; } S.trayHidden = false; save(); render(); }; foot.append(e); }''',
'''e.onclick = async () => {
    const fp = (S.filePhotos || {})[m.id];
    if (fp && fp.length && S.cur && m.name === fileName(S.cur)) { S.photoIds = []; await restorePhotos(fp); S.autoCleared = null; S.exportSig = photoSig(); }
    if (!sortedPhotos().length) { $("file").click(); return; }
    S.trayHidden = false; save(); render(); }; foot.append(e); }''')
main = rep(main, '''  S = { msgs: [], cur: null, pending: [], photoIds: [], waitPhotos: null }; trayNote = "";''', '''  S = { msgs: [], cur: null, pending: [], photoIds: [], waitPhotos: null, filePhotos: {}, autoCleared: null }; trayNote = "";''')
