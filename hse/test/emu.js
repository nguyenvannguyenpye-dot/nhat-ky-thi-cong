// Thử app HSE trong máy Android giả lập: chạm thật bằng adb, đọc trạng thái qua WebView DevTools.
const { execSync } = require('child_process'), fs = require('fs'), WebSocket = require('./node_modules/ws');
const OUT = 'test-out', PKG = 'vn.baixep.hse';
const sh = c => { try { return execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); } catch (e) { return 'ERR ' + (e.stderr || e.message); } };
const shot = n => execSync(`adb exec-out screencap -p > ${OUT}/${n}.png`);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info) => { results.push({ name, ok: !!ok, info }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' :: ' + JSON.stringify(info) : '')); };
let ws, idn = 0; const pending = {};
async function connect() {
  for (let i = 0; i < 30; i++) {
    const pid = sh(`adb shell pidof ${PKG}`);
    if (pid && !pid.startsWith('ERR')) {
      sh('adb forward --remove-all'); sh(`adb forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
      try {
        const t = (await (await fetch('http://127.0.0.1:9222/json')).json()).find(x => x.type === 'page' && x.webSocketDebuggerUrl);
        if (t) {
          ws = new WebSocket(t.webSocketDebuggerUrl);
          await new Promise((res, rej) => { ws.on('open', res); ws.on('error', rej); });
          ws.on('message', d => { const m = JSON.parse(d); if (pending[m.id]) { pending[m.id](m); delete pending[m.id]; } });
          return true;
        }
      } catch {}
    }
    await sleep(1500);
  }
  return false;
}
const ev = x => new Promise(res => {
  const id = ++idn; pending[id] = m => m.result?.exceptionDetails ? (console.log('EV LỖI ' + JSON.stringify(m.result.exceptionDetails.exception?.description || m.result.exceptionDetails.text).slice(0, 200)), res({ error: 'exception' })) : res(m.result?.result ? m.result.result.value : { error: JSON.stringify(m.error || m.result) });
  ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true } }));
  setTimeout(() => res({ error: 'timeout' }), 20000);
});
const until = async (x, s = 20) => { for (let i = 0; i < s * 2; i++) { if (await ev(`return !!(${x})`) === true) return true; await sleep(500); } return false; };
// nút của hệ thống (hộp xin quyền, bảng chia sẻ): tìm bằng uiautomator rồi chạm thật
const ui = () => { sh('adb shell uiautomator dump /sdcard/u.xml'); return sh('adb shell cat /sdcard/u.xml'); };
const tapNode = re => { for (const n of ui().match(/<node [^>]*>/g) || []) if (re.test(n)) { const b = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(n); if (b) { sh(`adb shell input tap ${(+b[1] + +b[3]) / 2 | 0} ${(+b[2] + +b[4]) / 2 | 0}`); return true; } } return false; };
let offY = 0;
const tap = async sel => { const p = await ev(`const e=document.querySelector(${JSON.stringify(sel)});e.scrollIntoView({block:'center'});await new Promise(r=>setTimeout(r,200));const b=e.getBoundingClientRect();return[(b.x+b.width/2)*devicePixelRatio,(b.y+b.height/2)*devicePixelRatio]`); sh(`adb shell input tap ${p[0] | 0} ${(p[1] + offY) | 0}`); await sleep(500); };
const back = async () => { sh('adb shell input keyevent 4'); await sleep(1200); };
const front = () => sh(`adb shell dumpsys activity activities | grep -E "topResumedActivity" | head -1`);
// app dò người xong mới gửi ảnh, máy giả lập chạy chậm nên chờ tới khi app khác hiện lên
const gone = async () => { for (let i = 0; i < 60 && front().includes(PKG); i++) await sleep(1000); await sleep(2500); };
const inCam = async (n = 12) => { for (let i = 0; i < n; i++) { if (/camera/i.test(front())) return true; await sleep(1000); } return false; };
const ok2 = (b, t, s, c, k) => ({ box_2d: b, t, d: 'Nhìn thấy trong ảnh thử.', fix: 'Khắc phục ngay.', s, c, q: 1, k });
const ITEMS = [ok2([[200, 100, 600, 300], [450, 400, 700, 520]], 'Không đội mũ bảo hộ', 'cao', 'PPE', 'a'), ok2([300, 600, 800, 900], 'Mép sàn không có lan can', 'cao', 'CAO', 'b')];
(async () => {
  check('Mở app là máy ảnh điện thoại tự bật', await inCam(25), front()); shot('01-may-anh');
  // chụp thật bằng app máy ảnh của máy giả lập
  let took = false;
  for (let i = 0; i < 14 && !took; i++) {
    if (tapNode(/resource-id="[^"]*(done_button|btn_done|shutter_done)|content-desc="(Done|OK)"/)) { await sleep(2500); took = front().includes(PKG); continue; }
    if (!tapNode(/text="(NEXT|Next|DENY|Don.t allow|While using the app|SKIP|GOT IT)"/)) if (!tapNode(/resource-id="[^"]*shutter_button/)) sh('adb shell input keyevent 27');
    await sleep(2500);
  }
  check('Chụp thật và quay về app', took, front());
  check('Kết nối app', await connect());
  await ev(`window.__errs=[];addEventListener('error',e=>__errs.push(e.message));addEventListener('unhandledrejection',e=>__errs.push(String(e.reason?.message||e.reason?.code||e.reason)))`);
  check('Chụp xong hiện bảng AI phân tích', await until(`document.getElementById('dAi').open && __app.R?.blob.size>20000`), await ev(`const b=await createImageBitmap(__app.R.blob);return b.width+'x'+b.height+' '+__app.R.blob.size`)); shot('02-gui-ai');
  await ev(`window.__y=null;addEventListener('pointerdown',e=>{window.__y=e.clientY*devicePixelRatio},{once:true,capture:true})`);
  const H0 = await ev('const r=document.getElementById("dAT").getBoundingClientRect();return (r.y+r.height/2)*devicePixelRatio'); sh(`adb shell input tap 100 ${H0 | 0}`); await sleep(700);
  const y = await ev('return window.__y'); if (typeof y === 'number') offY = (H0 | 0) - y; check('Đo tọa độ chạm', typeof y === 'number', offY);
  // bong bóng: cấp quyền sẵn, rồi gửi ảnh sang một app nhận ảnh có trong máy giả lập (ở đây không có app Claude)
  sh(`adb shell appops set ${PKG} SYSTEM_ALERT_WINDOW allow`);
  const cand = sh(`adb shell cmd package query-activities --brief -a android.intent.action.SEND -t image/jpeg`).match(/[\w.]+\/[\w.$]+/g) || [];
  const pkg = cand.map(x => x.split('/')[0]).find(x => /messaging|photos|gm$|docs|chrome/.test(x)) || cand.map(x => x.split('/')[0]).find(x => x !== 'android' && x !== PKG);
  await ev(`__ais.claude[1]=${JSON.stringify(pkg || 'x')}`);
  // bộ dò người chạy thật trong WebView, thử bằng ảnh chân dung công cộng của NASA
  await ev(`window.__pp=0;(async()=>{const t=Date.now(),b=await(await fetch('data:image/jpeg;base64,${fs.readFileSync(__dirname + '/nguoi.jpg').toString('base64')}')).blob();window.__pp=[await __people(b),Date.now()-t]})().catch(e=>{window.__pp=['LỖI '+e.message]})`);
  await until('window.__pp', 90); const pp = await ev('return window.__pp'); check('Bộ dò người chạy trên máy, thấy người trong ảnh', Array.isArray(pp?.[0]) && pp[0].some(b => b[0] < .1 && b[1] < .1 && b[2] > .65 && b[3] > .9), pp);
  await tap('#aGo'); await gone(); shot('03-app-nhan-anh');
  check('Gửi ảnh kèm lời nhắc sang app khác', front().includes(pkg), { pkg, front: front() });
  check('Bong bóng quay lại hiện trên app khác', /Window\{\w+ u0 vn\.baixep\.hse\}/.test(sh('adb shell dumpsys window windows')));
  // sao chép câu trả lời (như bấm Sao chép ở app AI), rồi chạm bong bóng thật để về
  const ma = await ev(`return String(__app.R.id%1e6)`);
  const wc = await ev(`await Capacitor.Plugins.Ai.writeClip({text:'Kết quả: '+${JSON.stringify('```json\n')}+JSON.stringify({ma:${JSON.stringify(ma)},note:'',items:${JSON.stringify(ITEMS)}})});return 'ok'`); check('Sao chép câu trả lời mẫu', wc === 'ok', wc);
  const w = sh('adb shell dumpsys window windows').split('Window #').find(x => /u0 vn\.baixep\.hse\}/.test(x)) || '', m = /frame=\[(\d+),(\d+)\]\[(\d+),(\d+)\]/.exec(w);
  if (m) sh(`adb shell input tap ${(+m[1] + +m[3]) / 2 | 0} ${(+m[2] + +m[4]) / 2 | 0}`); await sleep(2500);
  check('Chạm bong bóng về HSE', !!m && front().includes(PKG), m && m[0]); if (!front().includes(PKG)) sh(`adb shell am start -n ${PKG}/.MainActivity`);
  check('Về app tự đọc câu trả lời, ra 2 lỗi', await until(`__app.R?.items.length===2 && document.getElementById('scan').hidden`)); check('Một lỗi hai người có hai khung', await ev(`return __app.R.items[0].m.length===1&&__app.R.items[0].q===2`) === true); await sleep(3500); shot('04-ra-loi');
  // bảng xem trước bộ nhớ tạm của Android nằm đè góc dưới trong vài giây, chờ nó tự tắt rồi mới chạm
  for (let i = 0; i < 15 && /ClipboardOverlay|clipboard_overlay/i.test(sh('adb shell dumpsys window windows | grep -i "Window #"')); i++) await sleep(1000);
  console.log('ở vị trí nút Biên bản: ' + await ev(`const b=document.getElementById('bBB').getBoundingClientRect(),e=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return e.id||e.outerHTML.slice(0,80)`));
  await tap('#bBB'); if (!await until(`!document.getElementById('rep').hidden`, 4)) { console.log('chạm lần hai'); await tap('#bBB'); } check('Mở lập biên bản', await until(`!document.getElementById('rep').hidden`)); shot('05-lap-bien-ban');
  await tap('#bPrev'); check('Xem trước biên bản', await until(`document.querySelectorAll('#pages canvas').length>=2`, 40)); await sleep(800); shot('06-xem-truoc');
  const share = () => /Chooser|Resolver|intentresolver/i.test(front());
  await tap('#bPdf'); await sleep(4000); shot('07-gui-pdf'); check('Lưu PDF mở bảng gửi', share(), front()); await back();
  await tap('#bDocx'); await sleep(5000); check('Lưu Word mở bảng gửi', share(), front()); await back();
  const ls = sh('adb shell ls -l /sdcard/Documents/HSE'); check('File nằm trong Documents/HSE', /\.pdf/.test(ls) && /\.docx/.test(ls), ls);
  await back(); check('Nút lùi đóng xem trước', await ev(`return !document.getElementById('dPrev').open`) === true);
  await back(); await back(); check('Lùi về tổng quan', await until(`!document.getElementById('home').hidden`, 5)); await sleep(500); shot('08-tong-quan');
  await tap('#bSet'); check('Mở Cài đặt', await until(`document.getElementById('dSet').open`, 5)); shot('09-cai-dat');
  // khóa Gemini: gọi thật tới Google bằng khóa sai để biết đường mạng thông
  await tap('#sKey'); await tap('#kI'); sh('adb shell input text khoasai123'); await sleep(800); shot('10-khoa'); await ev(`document.getElementById('kF').requestSubmit()`);
  check('Google trả lời khóa sai (gọi thật)', await until(`/không đúng/.test(document.getElementById('kErr').textContent)`), await ev(`return document.getElementById('kErr').textContent`));
  await ev(`document.getElementById('dKey').close();document.getElementById('dSet').close()`);
  await tap('#shut'); check('Nút chụp tròn mở máy ảnh', await inCam()); await back(); await back(); if (!front().includes(PKG)) sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(1500);
  check('Hủy chụp thì về tổng quan', await until(`document.getElementById('camCov').hidden && !document.getElementById('home').hidden`, 8));
  // về bằng biểu tượng app, bảng AI đã đóng, câu trả lời có dấu \_ : tự mở đúng ảnh và điền
  const resend = async () => { await ev(`document.querySelector('#rows .rec').click();await new Promise(r=>setTimeout(r,900));document.getElementById('bGo').click()`); await until(`document.getElementById('dAi').open`, 8); await tap('#aGo'); await gone(); return front().includes(pkg); };
  const icon = async () => { sh(`adb shell monkey -p ${PKG} -c android.intent.category.LAUNCHER 1`); await sleep(1500); };
  const copy = o => ev(`await Capacitor.Plugins.Ai.writeClip({text:JSON.stringify(${JSON.stringify(o)}).replace(/box_2d/g,'box'+String.fromCharCode(92)+'_2d')});return 'ok'`);
  check('Gửi lại ảnh cũ sang app khác', await resend());
  await ev(`document.getElementById('dAi').close()`); await copy({ ma, note: '', items: ITEMS.slice(0, 1) }); await icon();
  check('Về bằng biểu tượng app, bảng AI đã đóng: tự điền 1 lỗi', await until(`__app.R?.items.length===1 && document.getElementById('scan').hidden`)); shot('11-tu-dien');
  await back(); await until(`!document.getElementById('home').hidden`, 5);
  check('Gửi lần nữa', await resend()); await copy({ note: '', items: ITEMS }); await back(); await sleep(1000); if (!front().includes(PKG)) await icon();
  check('Về bằng nút lùi, thiếu mã ảnh: tự điền 2 lỗi', await until(`__app.R?.items.length===2 && document.getElementById('scan').hidden`));
  // câu trả lời ghi số người thay cho khung: khung lấy theo người app đã dò được
  await back(); await until(`!document.getElementById('home').hidden`, 5); await resend(); await ev(`document.getElementById('dAi').close();const s=JSON.parse(localStorage.hseSent);s[${JSON.stringify(ma)}][2]=[[.1,.2,.3,.6],[.5,.2,.7,.6]];localStorage.hseSent=JSON.stringify(s)`);
  await copy({ ma, note: '', items: [{ box_xyxy: [], nguoi: [2, 1], t: 'Không đội mũ bảo hộ', d: 'x', fix: 'y', s: 'cao', c: 'PPE', q: 2 }] }); await icon();
  check('AI ghi số người thì khung lấy theo người dò được', await until(`__app.R?.items.length===1 && Math.abs(__app.R.items[0].b[0]-.5)<.01 && Math.abs(__app.R.items[0].m[0][0]-.1)<.01`));
  await back(); await until(`!document.getElementById('home').hidden`, 5);
  check('Không có lỗi JS', JSON.stringify(await ev('return window.__errs||[]')) === '[]', await ev('return window.__errs'));
  await back(); check('Ở tổng quan bấm lùi thì ra ngoài', !front().includes(PKG), front());
  sh(`adb shell am force-stop ${PKG}`); await sleep(1000); sh(`adb shell am start -n ${PKG}/.MainActivity`);
  check('Tắt hẳn mở lại: máy ảnh tự bật', await inCam(20)); await back(); await back(); ws.close(); if (!front().includes(PKG)) sh(`adb shell am start -n ${PKG}/.MainActivity`); await connect();
  check('Ảnh và biên bản cũ còn nguyên', await until(`document.querySelectorAll('#rows .rec').length===1&&!document.getElementById('bbs').hidden`, 10));
})().catch(e => check('Bài thử chạy hết', false, e.message)).finally(() => { fs.writeFileSync(OUT + '/result.json', JSON.stringify(results)); process.exit(0); });
