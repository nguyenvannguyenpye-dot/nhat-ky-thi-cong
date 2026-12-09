# APK 09/12 9:18: chạm thẻ file -> mở bảng chọn app đọc Excel của Android (Excel, WPS, Google Trang tính…).
# Máy không có app đọc Excel thì mở trình xem trong app. Chân thẻ file có thêm "Xem nhanh" để xem trong app.
main=rep(main,'''  top.setAttribute("aria-label", "Xem " + m.name);''','''  top.setAttribute("aria-label", "Mở " + m.name + " bằng app Excel");''')
main=rep(main,'''  top.onclick = () => previewFile(m);''','''  top.onclick = () => openWithApp(m);''')
main=rep(main,'''  foot.append(el("time", null, (m.status''','''  if (has) { const q = el("button", "lk", "Xem nhanh"); q.onclick = () => previewFile(m); foot.append(q); }
  foot.append(el("time", null, (m.status''')
main=rep(main,'''    if (r && r.result === "none") { toast("Máy chưa có app đọc Excel. Đang mở bảng chia sẻ để chọn app khác."); await Share.share({ title: m.name, files: [uri], dialogTitle: "Mở nhật ký bằng" }); }''','''    if (r && r.result === "none") { toast("Máy chưa có app đọc Excel (Excel, WPS, Google Trang tính). Đang mở bằng trình xem của app."); if ($("pv").hidden) previewFile(m); }''')
main=rep(main,'''  if (!Cap) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.target = "_blank"; a.download = m.name; a.click(); return; }''','''  if (!Cap || !Bubble) { previewFile(m); return; }''')
head=rep(head,'</style>','.ff{justify-content:flex-start!important}.ff time{margin-left:auto}.ff .lk+.lk{margin-left:6px}\n</style>')
