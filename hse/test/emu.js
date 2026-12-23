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
  const id = ++idn; pending[id] = m => res(m.result?.result ? m.result.result.value : { error: JSON.stringify(m.error || m.result) });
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
(async () => {
  check('Kết nối app', await connect());
  await ev(`window.__errs=[];addEventListener('error',e=>__errs.push(e.message));addEventListener('unhandledrejection',e=>__errs.push(String(e.reason?.message||e.reason?.code||e.reason)))`);
  await sleep(3000); shot('01-xin-quyen');
  let g = false; for (let i = 0; i < 8 && !g; i++) { g = tapNode(/permission_allow_foreground_only_button/); if (!g) await sleep(1500); }
  check('Mở app là xin quyền máy ảnh', g);
  check('Máy ảnh chạy ngay sau khi cho phép', await until(`!document.getElementById('shut').disabled && document.getElementById('cVid').videoWidth>0`, 30), await ev(`const v=document.getElementById('cVid');return v.videoWidth+'x'+v.videoHeight+' '+document.getElementById('cMsg').textContent`));
  shot('02-may-anh');
  // đo độ lệch giữa tọa độ màn hình và trang (thanh trạng thái) bằng một lần chạm thử
  await ev(`window.__y=null;addEventListener('pointerdown',e=>{window.__y=e.clientY*devicePixelRatio},{once:true,capture:true})`);
  sh('adb shell input tap 500 900'); await sleep(700); const y = await ev('return window.__y'); if (typeof y === 'number') offY = 900 - y;
  check('Đo tọa độ chạm', typeof y === 'number', offY);
  await tap('#shut');
  check('Bấm chụp thì hỏi khóa AI lần đầu', await until(`document.getElementById('dKey').open`)); shot('03-khoa');
  await tap('#kI'); sh('adb shell input text khoasai123'); await sleep(800); shot('04-ban-phim');
  await ev(`document.getElementById('kF').requestSubmit()`);
  check('Google trả lời khóa sai (gọi thật qua mạng)', await until(`/không đúng/.test(document.getElementById('kErr').textContent)`), await ev(`return document.getElementById('kErr').textContent`));
  // từ đây giả câu trả lời của Gemini, vì không để khóa thật trong kho
  await ev(`const F=window.fetch;window.fetch=async(u,o)=>{if(!String(u).includes('generativelanguage'))return F(u,o);const J=x=>new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}});if(/models\\?/.test(u))return J({});window.__sent=JSON.parse(o.body);await new Promise(r=>setTimeout(r,1500));const I=(b,t,s,c,k)=>({box_2d:b,t,d:'Nhìn thấy trong ảnh thử.',fix:'Khắc phục ngay.',s,c,q:1,k});return J({candidates:[{content:{parts:[{text:JSON.stringify({note:'',items:[I([200,100,600,300],'Không đội mũ bảo hộ','cao','PPE','a'),I([300,600,800,900],'Mép sàn không có lan can','cao','CAO','b')]})}]}}]})}`);
  await ev(`document.getElementById('kI').value='khoathu';document.getElementById('kF').requestSubmit()`);
  check('Lưu khóa xong tự phân tích và ra lỗi', await until(`__app.R?.items.length===2 && document.getElementById('scan').hidden`)); await sleep(4000); shot('05-ra-loi');
  check('Ảnh gửi đi là ảnh vừa chụp', await ev(`const p=__sent.contents[0].parts[0].inline_data;return p.mime_type==='image/jpeg'&&p.data.length>5000`));
  await tap('#bBB'); check('Mở lập biên bản', await until(`!document.getElementById('rep').hidden`)); shot('06-lap-bien-ban');
  await tap('#bPrev'); check('Xem trước biên bản', await until(`document.querySelectorAll('#pages canvas').length>=2`, 40)); await sleep(800); shot('07-xem-truoc');
  await tap('#bPdf'); await sleep(4000); shot('08-gui-pdf');
  check('Lưu PDF mở bảng gửi', /ChooserActivity|ResolverActivity|intentresolver/i.test(front()), front()); await back();
  await tap('#bDocx'); await sleep(5000); check('Lưu Word mở bảng gửi', /Chooser|Resolver/i.test(front())); await back();
  const ls = sh('adb shell ls -l /sdcard/Documents/HSE'); check('File nằm trong Documents/HSE', /\.pdf/.test(ls) && /\.docx/.test(ls), ls);
  await back(); check('Nút lùi đóng xem trước', await ev(`return !document.getElementById('dPrev').open`) === true);
  await back(); await back(); check('Lùi về tổng quan', await until(`!document.getElementById('home').hidden && document.getElementById('camv').hidden`, 5)); shot('09-tong-quan');
  await back(); check('Lùi về máy ảnh', await until(`!document.getElementById('shut').disabled`, 15));
  await back(); check('Ở máy ảnh bấm lùi thì ra màn hình chính', !front().includes(PKG), front());
  check('Ra ngoài thì tắt máy ảnh', await ev(`return !document.getElementById('cVid').srcObject`) === true);
  sh(`adb shell am start -n ${PKG}/.MainActivity`); check('Mở lại là máy ảnh chạy ngay', await until(`!document.getElementById('shut').disabled`, 15)); shot('10-mo-lai');
  sh(`adb shell am force-stop ${PKG}`); await sleep(1000); sh(`adb shell am start -n ${PKG}/.MainActivity`); ws.close(); await connect();
  check('Tắt hẳn mở lại: máy ảnh chạy, không hỏi lại quyền', await until(`!document.getElementById('shut').disabled`, 25));
  await tap('#cHome'); check('Ảnh và biên bản cũ còn nguyên', await until(`document.querySelectorAll('.rec').length>=2||(document.querySelectorAll('#rows .rec').length===1&&!document.getElementById('bbs').hidden)`, 10));
  check('Không có lỗi JS', JSON.stringify(await ev('return window.__errs||[]')) === '[]', await ev('return window.__errs'));
})().catch(e => check('Bài thử chạy hết', false, e.message)).finally(() => { fs.writeFileSync(OUT + '/result.json', JSON.stringify(results)); process.exit(0); });
