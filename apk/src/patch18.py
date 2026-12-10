# patch18 (10/12/2026): xuất báo cáo tuần khi chưa có file tiến độ thì hỏi nhập file tiến độ trước
# (không có file tiến độ thì không vẽ được đường cong S kế hoạch – thực tế).
body = rep(body, '<div class="sheet" id="confirmNew"', '''<div class="sheet" id="tdAsk" role="dialog" aria-modal="true" aria-labelledby="tdah"><div>
  <h3 id="tdah">Chưa có file tiến độ</h3>
  <p>Báo cáo tuần cần file tiến độ (Tiến độ thi công HM08,09 hoặc BAI XEP PROJECT OS) để vẽ đường cong S kế hoạch – thực tế, tính mức chậm và lập kế hoạch tuần tới.</p>
  <p style="color:var(--mute);font-size:13px">Muốn có đường thực tế qua nhiều ngày, chọn cùng lúc các bản file tiến độ đã cập nhật trong tuần.</p>
  <button class="btn" id="tdAskImp">Nhập file tiến độ</button>
  <button class="btn o" id="tdAskNo">Xuất không có tiến độ</button>
</div></div>
<div class="sheet" id="confirmNew"''')
main = rep(main, '''async function wkExport(mon, keys) {
  const r =''', '''function tdAsk() {
  return new Promise(res => {
    const sh = $("tdAsk"), done = v => { sh.classList.remove("on"); res(v); };
    $("tdAskNo").onclick = () => done(false);
    $("tdAskImp").onclick = () => { sh.classList.remove("on"); window._tdWait = res; $("tdFile").click(); };
    sh.onclick = e => { if (e.target === sh) done(null); };
    sh.classList.add("on");
  });
}
$("tdFile").addEventListener("cancel", () => { const f = window._tdWait; window._tdWait = null; if (f) f(null); });
async function wkExport(mon, keys) {
  if (!(await LIB.kvGet("tiendo"))) { const ok = await tdAsk(); if (ok === null) { toast("Chưa xuất báo cáo tuần."); return null; } }
  const r =''')
main = rep(main, '''  if (last) { await LIB.kvPut("tiendo", last); await tdPaint();''', '''  const wt = window._tdWait; window._tdWait = null; if (wt) setTimeout(() => wt(!!last), 0);
  if (last) { await LIB.kvPut("tiendo", last); await tdPaint();''')
main = rep(main, '''    selEnd(); await wkExport(mon, keys);
    if (!(await LIB.kvGet("tiendo")))''', '''    selEnd(); const wr = await wkExport(mon, keys);
    if (wr && !(await LIB.kvGet("tiendo")))''')
