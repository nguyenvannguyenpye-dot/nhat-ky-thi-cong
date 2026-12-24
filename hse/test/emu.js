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
const inCam = async (n = 12) => { for (let i = 0; i < n; i++) { if (/camera/i.test(front())) return true; await sleep(1000); } return false; };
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
  check('Chụp xong hiện ô mô tả', await until(`!document.getElementById('nw').hidden && __app.R?.blob.size>20000`), await ev(`const b=await createImageBitmap(__app.R.blob);return b.width+'x'+b.height+' '+__app.R.blob.size`)); shot('02-mo-ta');
  await ev(`window.__y=null;addEventListener('pointerdown',e=>{window.__y=e.clientY*devicePixelRatio},{once:true,capture:true})`);
  const H0 = await ev('const r=document.getElementById("nTap").getBoundingClientRect();return (r.y+r.height/2)*devicePixelRatio'); sh(`adb shell input tap 100 ${H0 | 0}`); await sleep(700);
  const y = await ev('return window.__y'); if (typeof y === 'number') offY = (H0 | 0) - y; check('Đo tọa độ chạm', typeof y === 'number', offY);
  const val = x => ev(`return ${x}`);
  // chạm thật lên ảnh để khoanh
  await ev(`window.scrollTo(0,0)`); const c = await ev(`const r=document.getElementById('cv').getBoundingClientRect();return[(r.x+r.width*.4)*devicePixelRatio,(r.y+r.height*.5)*devicePixelRatio]`);
  sh(`adb shell input tap ${c[0] | 0} ${(c[1] + offY) | 0}`); await sleep(600);
  check('Chạm vào ảnh thì khoanh đúng chỗ', await val(`!__app.R.items[0].nb && Math.abs((__app.R.items[0].b[0]+__app.R.items[0].b[2])/2-.4)<.02 && Math.abs((__app.R.items[0].b[1]+__app.R.items[0].b[3])/2-.5)<.03`) === true, await val('__app.R.items[0].b'));
  await tap('#nSave'); await sleep(500); check('Chưa mô tả thì không cho lưu', await val(`!!__app.dft`) === true);
  await tap('#nT'); await sleep(1500); sh('adb shell input text khong%sdoi%smu'); await sleep(1000); shot('03-go-chu'); check('Bàn phím mở thì nút Lưu vẫn thấy', await val(`(()=>{const b=document.getElementById('nSave').getBoundingClientRect();return b.height>40&&b.bottom<=innerHeight+1})()`) === true, await val(`innerHeight+' '+document.getElementById('nSave').getBoundingClientRect().bottom`)); check('Gõ mô tả bằng bàn phím', /khong doi mu/i.test(await val(`document.getElementById('nT').value`)));
  if (/mInputShown=true/.test(sh('adb shell dumpsys input_method'))) await back();
  await ev(`const t=document.getElementById('nT');t.value='Không đội mũ bảo hộ. Công nhân đứng ở sàn.';t.dispatchEvent(new Event('input'));const v=document.getElementById('nP');v.value='Sàn tầng 3';v.dispatchEvent(new Event('input'))`);
  await tap('#nMic'); await sleep(3000); const mic = front(); shot('04-noi'); check('Nút nói mở nhận giọng nói, hoặc báo máy chưa có', !mic.includes(PKG) || /giọng nói/.test(await val(`document.getElementById('toast').textContent`)), mic); for (let i = 0; i < 3 && !front().includes(PKG); i++) await back();
  await tap('#nA'); await tap('#nS label:first-child'); await tap('#nSave');
  check('Lưu lỗi, tự nhận nhóm và cách xử lý', await until(`!__app.dft && __app.R.items[0].t==='Không đội mũ bảo hộ' && __app.R.items[0].c==='PPE' && __app.R.items[0].q===2 && __app.R.items[0].s==='cao' && __app.R.items[0].fix`, 6)); await sleep(3500); shot('05-da-luu');
  // hợp đồng: bộ chọn file thật, rồi nạp hợp đồng mẫu tự soạn
  await back(); await until(`!document.getElementById('home').hidden`, 5); await tap('#bSet'); await until(`document.getElementById('dSet').open`, 5); await sleep(400); shot('06-cai-dat'); check('Cài đặt không còn phần AI', !/AI|Gemini|bong bóng/i.test(String(await val(`document.getElementById('dSet').innerText`)).replace(/tải/gi, '')));
  await tap('#sHD'); await until(`document.getElementById('dHD').open`, 5); await tap('#hPick'); await sleep(3000); check('Nút chọn file mở bộ chọn của máy', /documentsui|picker/i.test(front()), front()); for (let i = 0; i < 3 && !front().includes(PKG); i++) await back();
  await ev(`const b=Uint8Array.from(atob('${fs.readFileSync(__dirname + '/hop-dong-mau.pdf').toString('base64')}'),c=>c.charCodeAt(0)),t=new DataTransfer;t.items.add(new File([b],'hop-dong-mau.pdf',{type:'application/pdf'}));const i=document.getElementById('hF');i.files=t.files;i.dispatchEvent(new Event('change'))`);
  check('Đọc hợp đồng PDF ra 4 mức phạt', await until(`__app.HD?.cl.filter(c=>c.a).map(c=>c.a).join()==='500000,2000000,5000000,1000000' && /15\\/2026/.test(__app.HD.so)`, 40), await val(`document.getElementById('hN').textContent`)); await sleep(500); shot('07-hop-dong');
  await tap('#hL [data-g]'); check('Mở trang gốc của điều khoản', await until(`document.querySelector('#pgV canvas')?.width>500`, 15)); await sleep(1500); shot('08-trang-goc');
  await back(); await back(); await back(); await tap('#rows .rec'); await until(`!document.getElementById('work').hidden`, 5); await sleep(500);
  await tap('#list .it'); check('Chạm lỗi thì mở nút Sửa, Xóa', await until(`!!document.querySelector('#list [data-ed]')`, 5)); await sleep(300); shot('08b-cham-loi');
  await tap('#bBB'); if (!await until(`!document.getElementById('rep').hidden`, 4)) { console.log('chạm lần hai'); await tap('#bBB'); } check('Mở lập biên bản', await until(`!document.getElementById('rep').hidden`)); await tap('#rep label:has(#rPH)'); check('Biên bản phạt lấy tiền và điều khoản từ hợp đồng', await until(`__app.B.sum===1000000 && /12\\.3 Điều 12/.test(document.getElementById('rDK').value)`, 6), await val(`document.getElementById('rDK').value+' '+__app.B.sum`)); shot('09-lap-bien-ban');
  await tap('#bPrev'); check('Màn lập biên bản không tràn ngang', await val(`document.documentElement.scrollWidth<=screen.width+1`) === true, await val(`document.documentElement.scrollWidth+' '+screen.width`)); check('Xem trước biên bản', await until(`document.querySelectorAll('#pages canvas').length>=2`, 40)); await sleep(2500); shot('10-xem-truoc');
  const share = () => /Chooser|Resolver|intentresolver/i.test(front());
  await tap('#bPdf'); await sleep(4000); shot('11-gui-pdf'); check('Lưu PDF mở bảng gửi', share(), front()); await back();
  await tap('#bDocx'); await sleep(5000); check('Lưu Word mở bảng gửi', share(), front()); await back();
  const ls = sh('adb shell ls -l /sdcard/Documents/HSE'); check('File nằm trong Documents/HSE', /\.pdf/.test(ls) && /\.docx/.test(ls), ls);
  await back(); check('Nút lùi đóng xem trước', await ev(`return !document.getElementById('dPrev').open`) === true);
  await back(); await back(); check('Lùi về tổng quan', await until(`!document.getElementById('home').hidden`, 5)); await sleep(500); shot('12-tong-quan');
  await tap('#nBB'); check('Nút Biên bản mở danh sách biên bản', await until(`document.getElementById('dBB').open && document.querySelectorAll('#bbRows .rec').length===1`, 5)); await sleep(400); shot('13-bien-ban'); await back();
  await tap('#shut'); check('Nút chụp tròn mở máy ảnh', await inCam()); await back(); await back(); if (!front().includes(PKG)) sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(1500);
  check('Hủy chụp thì về tổng quan', await until(`document.getElementById('camCov').hidden && !document.getElementById('home').hidden`, 8));
  check('Không có lỗi JS', JSON.stringify(await ev('return window.__errs||[]')) === '[]', await ev('return window.__errs'));
  await back(); check('Ở tổng quan bấm lùi thì ra ngoài', !front().includes(PKG), front());
  sh(`adb shell am force-stop ${PKG}`); await sleep(1000); sh(`adb shell am start -n ${PKG}/.MainActivity`);
  check('Tắt hẳn mở lại: máy ảnh tự bật', await inCam(20)); await back(); await back(); ws.close(); if (!front().includes(PKG)) sh(`adb shell am start -n ${PKG}/.MainActivity`); await connect();
  check('Ảnh, biên bản, hợp đồng còn nguyên', await until(`(await __app.loadHD())?.cl.length===5&&document.querySelectorAll('#rows .rec').length===1&&!document.getElementById('bbs').hidden`, 10));
})().catch(e => check('Bài thử chạy hết', false, e.message)).finally(() => { fs.writeFileSync(OUT + '/result.json', JSON.stringify(results)); process.exit(0); });
