# patch24 (18/12/2026): tab Báo cáo tháng trên app điện thoại (dùng chung apk/src/monthly.js với app máy tính).
# Tab: Nhật ký | Báo cáo tuần | Báo cáo tháng | Dự án. Nút quay lại từ tab tháng về tab Nhật ký.
MONTHLY = open(A + 'monthly.js', encoding='utf-8').read()
i = main.rindex('}')
assert main[i:].strip() == '}', repr(main[i-50:])
main = main[:i] + MONTHLY + '\n' + main[i:]
main = rep(main, '  if ((!$("proj").hidden || !$("week").hidden) && $("pv").hidden && !document.querySelector(".sheet.on")) { setTab("log"); return true; }',
  '  if ((!$("proj").hidden || !$("week").hidden || ($("month") && !$("month").hidden)) && $("pv").hidden && !document.querySelector(".sheet.on")) { setTab("log"); return true; }')
head = rep(head, '</style>', '''.tabs button{font-size:13.5px;padding:10px 2px;white-space:nowrap}
@media (max-width:380px){.tabs button{font-size:12.5px}}
</style>''')
body = rep(body, '<div class="pjcard"><h4>File tiến độ</h4>\n    <div class="tdinfo" id="tdInfo">', '<div class="pjcard"><h4>File tiến độ · dùng chung với báo cáo tháng</h4>\n    <div class="tdinfo" id="tdInfo">')
