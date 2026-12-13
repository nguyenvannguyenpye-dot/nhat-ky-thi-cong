# Dựng giao diện bản máy tính từ bản app điện thoại đã build (apk/www/index.html).
import os, shutil, os.path as p
A = p.dirname(p.abspath(__file__))
W = p.join(A, '..', 'apk', 'www')
OUT = p.join(A, 'app')
s = open(p.join(W, 'index.html'), encoding='utf-8').read()
def rep(a, b):
    global s
    assert a in s, 'không thấy: ' + a[:70]
    s = s.replace(a, b, 1)

rep('<script src="capacitor.js"></script>', '')
# bộ nhớ tạm qua Electron (không cần quyền trình duyệt)
rep('  await navigator.clipboard.writeText(t);\n}', '  if (window.NKD) { await NKD.writeClip(t); return; }\n  await navigator.clipboard.writeText(t);\n}')
rep('  return navigator.clipboard.readText();\n}', '  if (window.NKD) return NKD.readClip();\n  return navigator.clipboard.readText();\n}')
# xuất file xong: tự lưu ổ D (+ Google Drive đồng bộ)
rep('''    push({ id, role: "bot", kind: "file", name: fileName(m.data), size: blob.size, photos: Math.min(sortedPhotos().length, 6) });''',
'''    const fm = push({ id, role: "bot", kind: "file", name: fileName(m.data), size: blob.size, photos: Math.min(sortedPhotos().length, 6) });
    if (window.NKD) { try { const r = await NKD.save(fileName(m.data), await blob.arrayBuffer());
      fm.status = r.saved.length ? "Đã lưu " + r.saved.join(" + ") : (r.pending ? "Chờ lưu ổ D" : "Chưa lưu");
      save(); render(); if (r.errors.length) toast("Chưa lưu được: " + r.errors.join("; ") + (r.pending ? ". App sẽ tự lưu bù vào ổ D." : ""), 9000);
      if (window.nkdSyncLib) nkdSyncLib(false);
    } catch (e) { toast("Không lưu được vào máy: " + (e && e.message || "lỗi"), 9000); } }''')
# nút chuyển tiếp = mở thư mục chứa file; tải về = Lưu thành…
rep('''  const set = t => { m.status = t; save(); render(); };
  try {
    if (Cap) {''', '''  const set = t => { m.status = t; save(); render(); };
  try {
    if (window.NKD) {
      if (label === "Chuyển tiếp") { if (!(await NKD.reveal(m.name))) set("Chưa thấy thư mục nhật ký"); }
      else { const r = await NKD.saveAs(m.name, await blob.arrayBuffer()); if (r) set("Đã lưu: " + r); }
      return;
    }
    if (Cap) {''')
# chạm thẻ file = mở bằng Excel trên máy
rep('''  if (!Cap || !Bubble) { previewFile(m); return; }''', '''  if (window.NKD) { const err = await NKD.open(m.name, await blob.arrayBuffer()); if (err) { toast("Không mở được bằng Excel: " + err + ". Đang mở trình xem của app."); previewFile(m); } return; }
  if (!Cap || !Bubble) { previewFile(m); return; }''')
# chưa có ảnh: tự lấy ảnh đúng ngày từ thư mục ảnh
rep('''  else { S.waitPhotos = cm.id; save(); render(); toast("Đã nhận kết quả AI ngày " + vnDate(data.ngay) + ". Gửi ảnh hiện trường để xuất file."); }''',
'''  else { S.waitPhotos = cm.id; save(); render();
    const ask = () => toast("Đã nhận kết quả AI ngày " + vnDate(data.ngay) + ". Gửi ảnh hiện trường để xuất file.");
    if (window.nkdPhotos) nkdPhotos(data.ngay).then(n => { if (!n) ask(); }); else ask(); }''')
desk = open(p.join(A, 'desktop.js'), encoding='utf-8').read() + '\n' + open(p.join(A, 'monthly.js'), encoding='utf-8').read()
# chèn vào TRONG khối { … } bao toàn bộ app (để dùng được $, S, toast, addPhotos…)
i = s.rindex('}\n</script>')
s = s[:i] + desk + s[i:]
os.makedirs(OUT, exist_ok=True)
open(p.join(OUT, 'index.html'), 'w', encoding='utf-8').write(s)
for f in ('exceljs.min.js', 'jszip.min.js', 'logo.jpg'):
    shutil.copy(p.join(W, f), p.join(OUT, f))
print('ok', len(s))
