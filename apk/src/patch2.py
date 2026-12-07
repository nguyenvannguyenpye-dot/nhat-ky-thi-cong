# executed inside make.py namespace (main, head, rep available)
main=rep(main,'async function decode(file) {\n  try { return await createImageBitmap(file, { imageOrientation: "from-image" }); }',r'''function jpegInfo(buf) {
  try {
    const v = new DataView(buf); if (v.getUint16(0) !== 0xFFD8) return null;
    let o = 2, ori = 1, w = 0, h = 0;
    while (o < v.byteLength - 10) {
      const mk = v.getUint16(o), len = v.getUint16(o + 2);
      if (mk === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) {
        const t = o + 10, le = v.getUint16(t) === 0x4949, i0 = t + v.getUint32(t + 4, le), n = v.getUint16(i0, le);
        for (let i = 0; i < n; i++) { const e = i0 + 2 + i * 12; if (v.getUint16(e, le) === 0x0112) ori = v.getUint16(e + 8, le); }
      }
      if (mk >= 0xFFC0 && mk <= 0xFFCF && mk !== 0xFFC4 && mk !== 0xFFC8 && mk !== 0xFFCC) { h = v.getUint16(o + 5); w = v.getUint16(o + 7); break; }
      if ((mk & 0xFF00) !== 0xFF00) break; o += 2 + len;
    }
    if (!w) return null;
    return ori >= 5 && ori <= 8 ? { w: h, h: w } : { w, h };
  } catch (e) { return null; }
}
async function decode(file, info) {
  if (info) {
    const s = Math.min(1, 1600 / Math.max(info.w, info.h));
    if (s < 1) { try { return await createImageBitmap(file, { imageOrientation: "from-image", resizeWidth: Math.round(info.w * s), resizeQuality: "medium" }); } catch (e) {} }
  }
  try { return await createImageBitmap(file, { imageOrientation: "from-image" }); }''')
main=rep(main,'  const img = await decode(file);','  const img = await decode(file, jpegInfo(head));')
main=rep(main,"""  for (const f of files) {
    try {
      const p = await prepPhoto(f), id = "p" + Date.now() + Math.random().toString(36).slice(2, 6);
      p.url = URL.createObjectURL(p.blob); photos[id] = p; ids.push(id);
      await idbPut(id, { blob: p.blob, w: p.w, h: p.h, time: p.time, exif: p.exif });
    } catch (e) { bad.push(f.name); }
  }""","""  let done = 0, next = 0;
  const work = async () => {
    while (next < files.length) {
      const f = files[next++];
      try {
        const p = await prepPhoto(f), id = "p" + Date.now() + Math.random().toString(36).slice(2, 6);
        p.url = URL.createObjectURL(p.blob); photos[id] = p; ids.push(id);
        idbPut(id, { blob: p.blob, w: p.w, h: p.h, time: p.time, exif: p.exif });
      } catch (e) { bad.push(f.name); }
      done++; if (files.length > 1) { tm.text = `Đang xử lý ảnh ${done}/${files.length}…`; render(); }
    }
  };
  await Promise.all([work(), work(), work()]);""")
main=rep(main,'  if (!S.trayHidden && S.msgs.some(m => m.kind === "file")) { S.trayHidden = true; trayNote = ""; save(); render(); }','  if (!S.trayHidden && sortedPhotos().length) { S.trayHidden = true; trayNote = ""; save(); render(); }')
main=rep(main,'  if (S.trayHidden || (!ids.length && !trayNote)) return;','''  if (S.trayHidden && ids.length) {
    const bar = el("button", "trmini", `\U0001F5BC  ${Math.min(ids.length, 6)} ảnh nhật ký · Xem / đổi ảnh`);
    bar.onclick = () => { S.trayHidden = false; save(); render(); };
    tray.append(bar); return;
  }
  if (S.trayHidden || (!ids.length && !trayNote)) return;''')
head=rep(head,'</style>','.trmini{display:block;width:100%;text-align:left;border:0;background:none;color:var(--blue);font:500 13.5px Roboto,sans-serif;padding:8px 14px;cursor:pointer}\n</style>')
