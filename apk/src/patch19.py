# patch19 (10/12/2026 tối): màn hình chat chỉ còn tin file (bỏ tin báo cáo, "Kết quả AI dán vào");
# giờ/ngày nằm gọn trong thẻ file.
main = rep(main, '''  if (!S.msgs.length) {
    const w = el("div", "welcome");''', '''  if (!S.msgs.some(m => m.kind === "file")) {
    const w = el("div", "welcome");''')
main = rep(main, '''    if (m.role === "bot" && m.kind !== "file") continue;''', '''    if (m.kind !== "file") continue;''')
main = rep(main, 'window.NKW = { splitWeather,', 'window.NKW = { files, push, splitWeather,')
# chân thẻ file: link xuống dòng khi hẹp, giờ luôn nằm trong thẻ (góc phải dưới)
head = rep(head, '</style>', '''.b.file{min-width:0;overflow:hidden}
.ff{flex-wrap:wrap;row-gap:2px;column-gap:12px}
.ff .lk+.lk{margin-left:0}
.ff time{margin-left:auto;flex:none;padding-left:4px}
</style>''')
