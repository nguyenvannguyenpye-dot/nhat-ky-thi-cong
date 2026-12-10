# patch17 (10/12/2026): nhập nhiều file tiến độ một lần (mỗi file là một lần cập nhật % thực tế, ngày = ngày sửa file)
# để có đường thực tế trong tuần; thời tiết đọc lại từ file nhật ký.
body = rep(body, '<input type="file" id="tdFile" hidden accept=', '<input type="file" id="tdFile" multiple hidden accept=')
main = rep(main, '''  const f = $("tdFile").files[0]; $("tdFile").value = ""; if (!f) return;
  toast("Đang đọc file tiến độ…");
  try { const P = await parseProgress(await fixXlsx(f), f.name); const d = new Date(); P.at = `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; await tdSaveHist(P); await LIB.kvPut("tiendo", P); await tdPaint(); toast(`Đã nhập file tiến độ: ${P.rows.filter(r => !r.top && !r.nhom).length} công tác.`); }
  catch (e) { toast((e && e.message) || "Không đọc được file tiến độ.", 5000); }''', '''  const fs = [...$("tdFile").files].sort((a, b) => (a.lastModified || 0) - (b.lastModified || 0)); $("tdFile").value = ""; if (!fs.length) return;
  toast("Đang đọc file tiến độ…");
  const today = todayISO(), dates = []; let last = null, err = "";
  for (const f of fs) {
    try {
      const P = await parseProgress(await fixXlsx(f), f.name);
      const md = f.lastModified ? new Date(f.lastModified) : new Date(); let iso = `${md.getFullYear()}-${pad(md.getMonth() + 1)}-${pad(md.getDate())}`; if (iso > today) iso = today;
      // tên file có ngày (vd "Tiến độ_04-12-2026.xlsx") thì lấy ngày đó làm ngày số liệu
      const fm = f.name.match(/(\d{1,2})[-._](\d{1,2})[-._](20\d{2})/) || f.name.match(/(20\d{2})[-._](\d{1,2})[-._](\d{1,2})/);
      if (fm) { const [y, mo, dd] = fm[1].length === 4 ? [fm[1], fm[2], fm[3]] : [fm[3], fm[2], fm[1]]; const fi = `${y}-${pad(+mo)}-${pad(+dd)}`; if (fi <= today) iso = fi; }
      const d = new Date(); P.at = `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
      await tdSaveHist(P, iso); dates.push(dm(iso)); last = P;
    } catch (e) { err = (e && e.message) || "Không đọc được file tiến độ."; }
  }
  if (last) { await LIB.kvPut("tiendo", last); await tdPaint(); toast(`Đã nhập ${dates.length > 1 ? dates.length + " file tiến độ (số thực tế ngày " + [...new Set(dates)].join(", ") + ")" : "file tiến độ"}: ${last.rows.filter(r => !r.top && !r.nhom).length} công tác.` + (err ? " Có file không đọc được." : ""), 4500); }
  else toast(err, 5000);''')
main = rep(main, 'window.NKW = { selStart,', 'window.NKW = { splitWeather, selStart,')
main = rep(main, '''  box.append(el("b", null, "📊 " + P.name), el("br"), el("small", null, `${P.kind} · ${n} công tác · ${hms.join(", ")} · nhập lúc ${P.at}`));''', '''  const hist = (await LIB.kvGet("tdhist")) || {}, hd = Object.keys(hist).sort().slice(-6).map(dm);
  box.append(el("b", null, "📊 " + P.name), el("br"), el("small", null, `${P.kind} · ${n} công tác · ${hms.join(", ")} · nhập lúc ${P.at}`), el("br"), el("small", null, `Số thực tế đã lưu các ngày: ${hd.join(", ")}. Nhập file mỗi khi cập nhật (hoặc chọn nhiều bản cũ cùng lúc) để có đường thực tế trong tuần.`));''')
