# APK: luồng 2 bước: AI trả JSON (hiện trong chat) -> người dùng gửi ảnh -> app xuất file. Đã có ảnh hoặc đang đính chính thì xuất ngay.
main=rep(main,'''  const cm = push({ role: "bot", kind: "card", data, notes: res.tom_tat || {}, question: q, edit: !isNew });
  exportFile(cm).then(() => { if (q) push({ role: "bot", kind: "text", text: "AI ghi chú: " + q }); });''','''  const cm = push({ role: "bot", kind: "card", data, notes: res.tom_tat || {}, question: q, edit: !isNew });
  push({ role: "bot", kind: "json", data, q, card: cm.id });
  const hadFile = !isNew && S.msgs.some(m => m.kind === "file");
  if (sortedPhotos().length || hadFile) { S.waitPhotos = null; save(); exportFile(cm); }
  else { S.waitPhotos = cm.id; save(); render(); }''')
main=rep(main,'    else if (m.kind === "prompt") log.append(bubble("bot", promptBubble(m)));','    else if (m.kind === "prompt") log.append(bubble("bot", promptBubble(m)));\n    else if (m.kind === "json") log.append(bubble("bot", jsonBubble(m)));')
main=rep(main,'function promptBubble(m) {','''function jsonBubble(m) {
  const b = el("div", "b js");
  b.append(el("b", null, "AI đã đọc xong báo cáo ngày " + vnDate(m.data.ngay)));
  const d = el("details"); d.open = !S.msgs.some(x => x.kind === "file" && x.t > m.t);
  d.append(el("summary", null, "Kết quả JSON"), el("pre", null, JSON.stringify(m.data, null, 2)));
  b.append(d);
  if (m.q) b.append(el("p", "jq", "AI ghi chú: " + m.q));
  if (S.waitPhotos === m.card) {
    b.append(el("p", null, "Gửi ảnh hiện trường để app xuất file nhật ký."));
    const row = el("div", "pra"), a = el("button", "btn", "Gửi ảnh"), x = el("button", "btn o", "Xuất file không ảnh");
    a.onclick = () => $("file").click();
    x.onclick = () => { const c = S.msgs.find(k => k.id === m.card); S.waitPhotos = null; save(); if (c) exportFile(c); };
    row.append(a, x); b.append(row);
  }
  b.append(el("time", null, hhmm(m.t)));
  return b;
}
function promptBubble(m) {''')
main=rep(main,"  trayNote = notes.join(\" \"); render();\n}","  trayNote = notes.join(\" \"); render();\n  if (ids.length && S.waitPhotos) { const c = S.msgs.find(k => k.id === S.waitPhotos); S.waitPhotos = null; save(); if (c) await exportFile(c); }\n}")
main=rep(main,'  S = { msgs: [], cur: null, pending: [], photoIds: [] };','  S = { msgs: [], cur: null, pending: [], photoIds: [], waitPhotos: null };')
head=rep(head,'</style>','.b.js{max-width:min(88%,520px)}.b.js summary{cursor:pointer;color:var(--blue);font-size:14px;margin-top:6px}\n.b.js pre{margin:6px 0 0;max-height:220px;overflow:auto;background:light-dark(#f4f6f9,#1a1d22);border-radius:8px;padding:8px;font:12px/1.4 ui-monospace,Menlo,monospace;white-space:pre-wrap;word-break:break-word}\n.b.js p{margin:6px 0 0;font-size:14px;color:var(--mute)}.b.js .jq{color:var(--ink)}\n</style>')
body=rep(body,'<li>Hằng ngày: dán báo cáo nhà thầu vào ô <b>Tin nhắn</b>, thêm ảnh, bấm gửi. App tự nhờ AI đọc và gửi lại file Excel.</li>','<li>Hằng ngày: dán báo cáo nhà thầu vào ô <b>Tin nhắn</b> rồi bấm gửi. AI đọc và trả kết quả JSON ngay trong chat.</li>\n    <li>Gửi ảnh hiện trường (biểu tượng ảnh hoặc nút <b>Gửi ảnh</b>), app xuất file nhật ký Excel. Không có ảnh thì bấm <b>Xuất file không ảnh</b>. Đã chọn ảnh trước khi gửi báo cáo thì app xuất file luôn.</li>')
