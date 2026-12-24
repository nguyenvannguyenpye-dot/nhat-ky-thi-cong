// Điều khiển app Chụp lỗi nhanh trong máy giả lập qua WebView DevTools + adb (chạm thật).
const { execSync } = require("child_process");
const fs = require("fs");
const WebSocket = require("./node_modules/ws");
const OUT = "test-out", PKG = "vn.baixep.chuploi";
const sh = c => { try { return execSync(c, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim(); } catch (e) { return "ERR " + (e.stderr || e.message); } };
const shot = n => execSync(`adb exec-out screencap -p > ${OUT}/${n}.png`);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info) => { results.push({ name, ok: !!ok, info }); console.log((ok ? "PASS " : "FAIL ") + name + (info !== undefined ? " :: " + JSON.stringify(info) : "")); };
const note = (name, info) => console.log("INFO " + name + " :: " + JSON.stringify(info));
let ws, idn = 0; const pending = {};
async function connect() {
  if (ws) try { ws.close(); } catch (e) {}
  for (let i = 0; i < 25; i++) {
    const pid = sh(`adb shell pidof ${PKG}`);
    if (pid && !pid.startsWith("ERR")) {
      sh(`adb forward --remove-all`); sh(`adb forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
      try {
        const list = await (await fetch("http://127.0.0.1:9222/json")).json();
        const t = list.find(x => x.type === "page" && x.webSocketDebuggerUrl);
        if (t) {
          ws = new WebSocket(t.webSocketDebuggerUrl);
          await new Promise((res, rej) => { ws.on("open", res); ws.on("error", rej); });
          ws.on("message", d => { const m = JSON.parse(d); if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; } });
          return true;
        }
      } catch (e) {}
    }
    await sleep(1500);
  }
  return false;
}
function ev(expr) {
  return new Promise(res => {
    const id = ++idn; pending[id] = m => res(m.result && m.result.result ? m.result.result.value : { error: JSON.stringify(m.error || m.result) });
    ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true, userGesture: true } }));
    setTimeout(() => res({ error: "timeout" }), 30000);
  });
}
function cdp(method, params) { return new Promise(res => { const id = ++idn; pending[id] = m => res(m); ws.send(JSON.stringify({ id, method, params })); setTimeout(() => res({ error: "timeout" }), 10000); }); }
const TOP = () => sh(`adb shell dumpsys activity activities | grep -E "topResumedActivity" | head -1`);
const waitTop = async (re, ms) => { for (let t = 0; t < ms; t += 500) { if (re.test(TOP())) return true; await sleep(500); } return false; };
const vis = id => ev(`return !document.getElementById("${id}").hidden`);
const photoJs = color => `const c=document.createElement("canvas"); c.width=1600; c.height=1200; const g=c.getContext("2d"); g.fillStyle="${color}"; g.fillRect(0,0,1600,1200); g.strokeStyle="#222"; g.lineWidth=20; g.beginPath(); g.moveTo(700,100); g.lineTo(900,700); g.lineTo(800,1150); g.stroke(); const blob=await new Promise(r=>c.toBlob(r,"image/jpeg",0.85));`;
(async () => {
  check("Kết nối WebView", await connect());
  for (let k = 0; k < 20 && !(await ev(`return !!window.__ready`)); k++) await sleep(500);
  check("Lần đầu mở app (chưa có mặt bằng): màn mặt bằng trống có nút Nạp mặt bằng PDF", (await vis("sPlan")) === true && (await vis("plEmpty")) === true);
  check("Có Capacitor native + plugin Camera/App/Share/Filesystem", await ev(`return !!(Capacitor.isNativePlatform() && Capacitor.Plugins.Camera && Capacitor.Plugins.App && Capacitor.Plugins.Share && Capacitor.Plugins.Filesystem)`));
  shot("02-man-chinh-trong");
  // hiệu chỉnh tọa độ chạm thật
  const szm = sh("adb shell wm size").match(/(\d+)x(\d+)/) || [0, 1080, 2400], H = +szm[2];
  const dpr = await ev(`return devicePixelRatio`);
  await ev(`window.__cal=null; document.addEventListener("touchstart", e=>{ if(!window.__cal) window.__cal={x:e.touches[0].clientX,y:e.touches[0].clientY}; }, {capture:true, once:true}); return 1`);
  const calY = Math.round(H * 0.5); sh(`adb shell input tap 20 ${calY}`); await sleep(800);
  const cal = await ev(`return window.__cal`);
  const offY = cal ? calY - cal.y * dpr : 0;
  console.log("hiệu chỉnh: " + JSON.stringify({ dpr, calY, cal, offY }));
  check("Hiệu chỉnh tọa độ chạm", !!cal, cal);
  const ins = await ev(`return {h: innerHeight, sh: screen.height, dpr: devicePixelRatio}`);
  check("Không vẽ đè thanh trạng thái / thanh điều hướng (khung web nhỏ hơn màn hình)", ins && ins.h * ins.dpr < H - 20, { ins, H });
  const tapXY = (x, y) => sh(`adb shell input tap ${Math.round(x * dpr)} ${Math.round(y * dpr + offY)}`);
  const tapEl = async sel => { const q = await ev(`const e=document.querySelector('${sel}'); if(!e||!e.offsetParent) return null; const r=e.getBoundingClientRect(); return [r.left+r.width/2, r.top+r.height/2]`); if (!q) return false; tapXY(q[0], q[1]); await sleep(800); return true; };
  // 1.9: ô "Nạp mặt bằng PDF" giữa màn trống chạm thật được (trước đây khung bản vẽ nuốt mất cú chạm)
  if (await vis("plEmpty")) { await tapEl("#hAdd2"); await sleep(2500); const tp = TOP(); check("1.9 Chạm thật ô Nạp mặt bằng PDF ở màn trống: mở bộ chọn file", !tp.includes(PKG + "/") || /documentsui|picker/i.test(tp), tp); sh("adb shell input keyevent 4"); await sleep(1500); if (!TOP().includes(PKG)) { sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(2000); } await connect(); await sleep(500); }
  // 1. Nạp mặt bằng PDF mẫu (vẽ bằng jsPDF, có trục + tên phòng)
  const pimp = await ev(`const d=new window.jspdf.jsPDF({orientation:"landscape",unit:"pt",format:"a3"}); d.rect(20,20,1150,802);
    const X={"1":110,"2":230,"3":350,"4":470,"5":590}, Y={A:150,B:260,C:370,D:480};
    Object.entries(X).forEach(([n,x])=>{d.line(x,120,x,520); d.setFontSize(12); d.text(n,x,105,{align:"center"}); d.text(n,x,545,{align:"center"});});
    Object.entries(Y).forEach(([n,y])=>{d.line(80,y,620,y); d.setFontSize(12); d.text(n,62,y+4,{align:"center"}); d.text(n,640,y+4,{align:"center"});});
    d.setFontSize(9); d.text("PHONG HOP",170,210); d.text("KHO",400,320); d.rect(900,700,250,100); d.text("MAT BANG TANG 2",910,760);
    const f=new File([d.output("blob")],"mat-bang-thu.pdf",{type:"application/pdf"}); const m=await CL.importPlanFile(f); m[0].name="Tầng 2"; await putPlan(m[0]); CFG.plan=m[0].id; saveCfg(); renderHome(); await openPlan(m[0].id);
    return {ax:m[0].ax.map(a=>a.n).join(","), n:m.length}`);
  check("Nạp PDF mặt bằng: đọc được 9 trục", pimp && pimp.ax && pimp.ax.split(",").length === 9, pimp);
  check("Nạp xong: hiện bản vẽ Tầng 2, ô trống biến mất", /Tầng 2/.test(await ev(`return document.getElementById("plSub").textContent`)) && (await vis("plEmpty")) === false);
  // 2. Chạm THẬT nút máy ảnh → mở app máy ảnh của điện thoại
  await tapEl("#plCam");
  const camOpen = await waitTop(/camera|Camera/, 8000);
  shot("03-may-anh");
  check("Chạm nút Chụp lỗi: mở máy ảnh điện thoại", camOpen && !TOP().includes(PKG + "/"), TOP());
  // thử bấm chụp thật bằng phím máy ảnh (tùy máy giả lập; không tính điểm)
  sh("adb shell input keyevent 27"); await sleep(3500);
  const ui = sh("adb shell uiautomator dump /sdcard/ui.xml >/dev/null && adb shell cat /sdcard/ui.xml");
  const done = (ui.match(/resource-id="[^"]*(done_button|btn_done|shutter_done)[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/) || ui.match(/content-desc="(Done|OK|Xong)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/));
  if (done) { sh(`adb shell input tap ${(+done[2] + +done[4]) >> 1} ${(+done[3] + +done[5]) >> 1}`); await sleep(3500); }
  let realShot = await waitTop(new RegExp(PKG), 4000) && await ev(`return !!(CL.PV && CL.PV.photo)`);
  note("Chụp thật bằng máy ảnh giả lập", { realShot, done: !!done });
  if (!realShot) { if (!TOP().includes(PKG)) sh("adb shell input keyevent 4"); await sleep(1500); }
  if (!TOP().includes(PKG)) { sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(2500); }
  await connect();
  check("Quay lại app sau khi mở máy ảnh", TOP().includes(PKG), TOP());
  // 3. Mở lại app: có mặt bằng → tự bật máy ảnh ngay
  sh(`adb shell am force-stop ${PKG}`); await sleep(1000); sh(`adb shell am start -n ${PKG}/.MainActivity`);
  const auto = await waitTop(/camera|Camera/, 20000);
  shot("04-mo-app-tu-bat-may-anh");
  check("Mở app: tự bật máy ảnh (không cần chạm)", auto, TOP());
  sh("adb shell input keyevent 4"); await sleep(2000);
  if (!TOP().includes(PKG)) { sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(2500); }
  await connect(); for (let k = 0; k < 20 && !(await ev(`return !!window.__ready`)); k++) await sleep(500);
  check("Mở app bằng máy ảnh: bản vẽ đã vẽ ngầm sẵn phía sau", await ev(`return !!(CL.PV && CL.PV.vp && CL.PV.ready)`));
  check("Hủy máy ảnh: ở lại màn mặt bằng (giao diện chính), không lỗi", (await vis("sPlan")) === true && (await vis("camCov")) === false && (await ev(`return !document.getElementById("plCam").disabled && /Tầng 2/.test(document.getElementById("plSub").textContent)`)));
  shot("04b-giao-dien-chinh");
  // 4. Ảnh vừa chụp → tự chuyển sang mặt bằng ở chế độ ghim
  await ev(`${photoJs("#998877")} await CL.fakeShot(blob); return 1`); await sleep(2500);
  shot("05-sau-khi-chup");
  check("Sau khi chụp: tự mở mặt bằng, hiện lời nhắc chạm ghim + ảnh", await ev(`return !document.getElementById("sPlan").hidden && !document.getElementById("plHint").hidden && !!CL.PV.vp && document.getElementById("plCv").width>500`));
  const scr = (px, py) => ev(`const PV=CL.PV; const [lx,ly]=PV.vp.convertToViewportPoint(${px},${py}).map(v=>v/PV.q); const r=document.getElementById("plView").getBoundingClientRect(); return [r.left+PV.tx+lx*PV.s, r.top+PV.ty+ly*PV.s]`);
  // điểm giữa ô (A-B)/(1-2) (PDF gốc dưới-trái, trang cao 842)
  let [qx, qy] = await scr(170, 842 - 205); tapXY(qx, qy); await sleep(1000);
  const c1 = await ev(`return document.getElementById("plCard").hidden ? null : {loc: document.getElementById("pcLoc").textContent, mo: !!document.getElementById("pcMo"), no: document.getElementById("pcNo").textContent.trim()}`);
  shot("06-cham-ghim-o-mo-ta");
  check("Chạm THẬT lên bản vẽ: đặt ghim số 1, hiện ô mô tả + vị trí tự điền", c1 && c1.mo && c1.no === "1" && /\(A-B\)\/\(1-2\)/.test(c1.loc), c1);
  // nút micro: chạm THẬT → mở nhận giọng nói của máy (hoặc báo máy chưa có)
  await ev(`window.CL_SPEECH=null; return 1`);
  await tapEl("#pcMic"); await sleep(3500); const tSp = TOP(); const sp1 = await ev(`return window.CL_SPEECH`);
  shot("06b-giong-noi");
  if (!tSp.includes(PKG)) { sh("adb shell input keyevent 4"); await sleep(2500); if (!TOP().includes(PKG)) { sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(2500); } }
  await connect(); await sleep(500);
  const sp2 = await ev(`return {r: window.CL_SPEECH, card: !document.getElementById("plCard").hidden && !!document.getElementById("pcMo")}`);
  check("Ô mô tả có nút micro: mở nhận giọng nói (hoặc báo máy chưa có), quay lại vẫn giữ ô mô tả", ((!tSp.includes(PKG) && sp2 && sp2.r !== undefined) || sp1 === "missing") && sp2 && sp2.card, { top: tSp, r1: sp1, r2: sp2 });
  check("Chuẩn hóa lời nói tên trục", (await ev(`return CL.voiceFix("tường trục a gạch bê xẹt một gạch hai bị nứt")`)) === "Tường trục (A-B)/(1-2) bị nứt");
  await ev(`document.getElementById("pcMo").value="Tuong nut chan"; return 1`);
  await tapEl("#plCard [data-lv=cao]"); await sleep(400);
  const z111 = await ev(`return {lv: CL.PV && CL.PV.lv, n: document.querySelectorAll("#plCard .lvs [data-lv]").length, lay: !!document.getElementById("plLay")}`);
  check("1.11 Thẻ ghim mới có 3 nút mức độ gọn, chạm thật Cao chọn được; đầu trang bỏ nút trùng", z111 && z111.n === 3 && z111.lv === "cao" && !z111.lay, z111);
  await tapEl("#plCard [data-lv=tb]"); await sleep(400);
  await tapEl("#pcSave"); await sleep(500);
  check("Lưu: có 1 lỗi (mức mặc định TB), ghim số 1 màu cam hiện trên bản vẽ", await ev(`return CL.ITEMS.length===1 && document.querySelectorAll("#plPins .pin:not(.new)").length===1 && CL.ITEMS[0].moTa==="Tuong nut chan" && CL.ITEMS[0].mucDo==="tb" && /245, 158, 11|#f59e0b/i.test(getComputedStyle(document.querySelector("#plPins .pin b")).backgroundColor + document.querySelector("#plPins .pin").style.cssText)`));
  check("Nút Chụp hình lỗi hiện lại sau khi lưu", await ev(`return !document.getElementById("plCam").disabled`));
  const TT = (type, pts) => cdp("Input.dispatchTouchEvent", { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
  const vc = await ev(`const r=document.getElementById("plView").getBoundingClientRect(); return [r.left+r.width/2, r.top+r.height/2]`);
  const z0 = await ev(`return CL.PV.s0`);
  await TT("touchStart", [[vc[0] - 40, vc[1]], [vc[0] + 40, vc[1]]]); for (let k = 1; k <= 8; k++) { await TT("touchMove", [[vc[0] - 40 - k * 10, vc[1]], [vc[0] + 40 + k * 10, vc[1]]]); await sleep(40); } await TT("touchEnd", []);
  await sleep(500); const z1 = await ev(`return CL.PV.s`); await tapEl("#plFit"); await sleep(400);
  check("Bản vẽ: hai ngón phóng to, nút Vừa đưa về", z1 > z0 * 1.3 && Math.abs((await ev(`return CL.PV.s`)) - z0) < 1e-6, { z0, z1 });
  // 5. Ảnh thứ hai, bấm "Lưu, chụp tiếp" → mở lại máy ảnh
  await ev(`${photoJs("#556677")} await CL.fakeShot(blob); return 1`); await sleep(2000);
  [qx, qy] = await scr(410, 842 - 315); tapXY(qx, qy); await sleep(1000);
  await ev(`document.getElementById("pcMo").value="Tran bong troc"; return 1`);
  await tapEl("#pcNext");
  const cam2 = await waitTop(/camera|Camera/, 8000);
  check("Lưu, chụp tiếp: lưu lỗi 2 và mở lại máy ảnh", cam2 && (await (async () => { sh("adb shell input keyevent 4"); await sleep(2000); if (!TOP().includes(PKG)) { sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(2000); } await connect(); return ev(`return CL.ITEMS.length===2`); })()), TOP());
  // 6. Chạm THẬT vào ghim số 1 → hiện ô mô tả để xem / sửa
  const p1 = await ev(`const e=document.querySelectorAll("#plPins .pin b")[0].getBoundingClientRect(); return [e.left+e.width/2, e.top+e.height/2]`);
  tapXY(p1[0], p1[1]); await sleep(1000);
  const c2 = await ev(`return document.getElementById("plCard").hidden ? null : {mo: document.getElementById("pcMo").value, img: !!document.querySelector("#plCard img").naturalWidth}`);
  shot("07-cham-ghim-co-san");
  check("Chạm THẬT vào ghim: hiện mô tả + ảnh của lỗi", c2 && c2.mo === "Tuong nut chan" && c2.img, c2);
  await ev(`document.getElementById("pcMo").value="Tuong nut chan, vet nut 1m"; return 1`); await tapEl("#pcOk");
  check("Sửa mô tả và lưu", await ev(`return CL.ITEMS.find(i=>/vet nut 1m/.test(i.moTa))!=null`));
  // 6b. Dùng lại lỗi cũ: ghim lỗi số 1 ở 2 vị trí mới (chạm THẬT), hoàn tác 1, Xong
  tapXY(p1[0], p1[1]); await sleep(900);
  await tapEl("#pcRe"); await sleep(600);
  check("Nút Ghim lỗi này ở vị trí khác: vào chế độ ghim lại", await ev(`return !!CL.PV.reuse && !document.getElementById("plHint").hidden && document.getElementById("plCard").hidden`));
  for (const [px, py] of [[290, 842 - 315], [470, 842 - 430]]) { const [mx, my] = await scr(px, py); tapXY(mx, my); await sleep(1000); }
  shot("07b-ghim-lai-loi-cu");
  const ru = await ev(`const g=CL.ITEMS.filter(i=>i.grp); return {n: CL.ITEMS.length, g: g.length, same: g.every(i=>i.moTa===g[0].moTa && i.photo===g[0].photo), loc: g.map(i=>i.viTri)}`);
  check("Chạm 2 chỗ: thêm 2 lỗi cùng mô tả + ảnh, vị trí mới tự điền", ru && ru.n === 4 && ru.g === 3 && ru.same && new Set(ru.loc).size === 3, ru);
  await tapEl("#plHU"); await sleep(500);
  check("Hoàn tác bỏ vị trí vừa ghim", (await ev(`return CL.ITEMS.length`)) === 3);
  await tapEl("#plHX"); await sleep(500);
  check("Xong: thoát chế độ ghim lại, còn 3 lỗi trên bản vẽ", await ev(`return !CL.PV.reuse && document.getElementById("plHint").hidden && document.querySelectorAll("#plPins .pin").length===3`));
  // 6c. Lỗi mới: chọn mô tả lỗi cũ
  await ev(`${photoJs("#887766")} await CL.fakeShot(blob); return 1`); await sleep(2000);
  [qx, qy] = await scr(530, 842 - 425); tapXY(qx, qy); await sleep(1000);
  await tapEl("#pcOld"); await sleep(600);
  const od = await ev(`return document.querySelectorAll(".sheet [data-k]").length`);
  await tapEl('.sheet [data-k="0"]'); await sleep(400);
  const ov = await ev(`return document.getElementById("pcMo").value`);
  check("Dùng mô tả lỗi cũ: chọn từ danh sách, điền vào ô mô tả", od >= 2 && /Tuong nut chan|Tran bong troc/.test(ov), { od, ov });
  await tapEl("#pcSave"); await sleep(500);
  // 7. Danh sách lỗi
  await tapEl("#plList"); await sleep(500);
  check("Nút danh sách: hiện 4 lỗi đánh số", await ev(`return document.querySelectorAll(".sheet .lst").length===4`));
  shot("08-danh-sach");
  sh("adb shell input keyevent 4"); await sleep(700);
  check("Nút quay lại đóng bảng danh sách", await ev(`return !document.querySelector(".sheetbg") && !document.getElementById("sPlan").hidden`));
  // 8. Xuất PDF: mặt bằng + danh sách lỗi trong chỗ trống
  await tapEl("#plEx"); await sleep(600);
  check("Nút Xuất mở bảng tùy chọn", await ev(`return !!document.getElementById("exGo")`));
  await tapEl("#exGo");
  let pv = null; for (let k = 0; k < 40 && !pv; k++) { await sleep(1000); pv = await ev(`return document.querySelector("#pvImgs img") && CL.X.last ? {name: CL.X.last.name, place: CL.X.last.info.place, n: document.querySelectorAll("#pvImgs img").length, size: CL.X.last.blob.size} : null`); }
  shot("09-xem-truoc");
  check("Xuất PDF: danh sách nằm trong chỗ trống bản vẽ + trang ảnh", pv && pv.place === "trong" && pv.n === 2 && /\.pdf$/.test(pv.name), pv);
  // xem trước: phóng to bằng hai ngón (sự kiện chạm thật qua DevTools) và chạm đúp
  const pc = await ev(`const r=document.getElementById("pvImgs").getBoundingClientRect(); return [r.left+r.width/2, r.top+r.height/3]`);
  const T = (type, pts) => cdp("Input.dispatchTouchEvent", { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
  await T("touchStart", [[pc[0] - 40, pc[1]], [pc[0] + 40, pc[1]]]); for (let k = 1; k <= 8; k++) { await T("touchMove", [[pc[0] - 40 - k * 10, pc[1]], [pc[0] + 40 + k * 10, pc[1]]]); await sleep(40); } await T("touchEnd", []);
  await sleep(600); shot("09b-xem-truoc-phong-to");
  const zm = await ev(`return {z: CL.PZ.z, w: document.getElementById("pvIn").offsetWidth, bw: document.getElementById("pvImgs").clientWidth, lbl: document.getElementById("pvZ").textContent}`);
  check("Xem trước: hai ngón phóng to (ảnh rộng hơn khung)", zm && zm.z > 2 && zm.w > zm.bw * 2, zm);
  await tapEl("#pvFit"); await sleep(400);
  check("Nút Vừa màn hình đưa về 100%", (await ev(`return CL.PZ.z`)) === 1);
  await T("touchStart", [[pc[0], pc[1]]]); await T("touchEnd", []); await sleep(120); await T("touchStart", [[pc[0], pc[1]]]); await T("touchEnd", []); await sleep(400);
  check("Chạm đúp phóng nhanh 300%", (await ev(`return CL.PZ.z`)) === 3);
  await tapEl("#pvFit"); await sleep(300);
  await tapEl("#pvSave"); await sleep(2500);
  const ls = sh("adb shell ls /sdcard/Documents/ChupLoi/");
  check("Lưu vào Documents/ChupLoi", pv && ls.includes(pv.name), ls);
  const head = pv ? sh(`adb shell "head -c 5 '/sdcard/Documents/ChupLoi/${pv.name}'"`) : "";
  check("File PDF hợp lệ", head.startsWith("%PDF"), head);
  await tapEl("#pvShare"); await sleep(2500);
  const chooser = TOP();
  shot("10-chia-se");
  check("Gửi / chia sẻ: mở bảng chia sẻ Android", /intentresolver|ChooserActivity|ResolverActivity/i.test(chooser), chooser);
  sh("adb shell input keyevent 4"); await sleep(1500);
  if (!TOP().includes(PKG)) { sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(2000); }
  await connect();
  // 9. Nút quay lại của điện thoại
  sh("adb shell input keyevent 4"); await sleep(800);
  check("Quay lại: từ xem trước về mặt bằng", await vis("sPlan"));
  await tapEl("#plHome"); await sleep(600);
  check("Nút ☰: mở bảng Cài đặt trên mặt bằng, đếm 4 lỗi", (await vis("sSet")) && (await vis("sPlan")) && /4 lỗi/.test(await ev(`return document.getElementById("hPlans").innerText`)));
  shot("11-man-chinh");
  sh("adb shell input keyevent 4"); await sleep(800);
  check("Quay lại: đóng bảng Cài đặt, về mặt bằng", (await vis("sPlan")) && (await vis("sSet")) === false);
  // 1.5: chuyển lỗi sang Defect list — bảng Xuất file có nút, bấm thật mở bảng chia sẻ Android với file .json
  await tapEl("#plEx"); await sleep(700);
  const z15a = await ev(`const b=document.getElementById("exDL"); return b ? b.innerText : ""`);
  check("1.5 Bảng Xuất file có nút Chuyển sang Defect list (4 lỗi chưa chuyển)", /Chuyển sang Defect list/.test(z15a) && /4 lỗi chưa chuyển/.test(z15a), z15a);
  await tapEl("#exDL"); await sleep(1200);
  if (await ev(`return !!document.querySelector(".sheetbg [data-a='1']")`)) { await tapEl(".sheetbg .btn.k"); }
  let z15c = ""; for (let k = 0; k < 10; k++) { await sleep(1000); z15c = TOP(); if (/intentresolver|ChooserActivity|ResolverActivity/i.test(z15c)) break; }
  shot("12-chuyen-defect-list");
  const z15ls = sh(`adb shell run-as ${PKG} ls cache`), z15n = (z15ls.match(/Chuyen-Defect-list_\S*\.json/) || [""])[0];
  const z15f = z15ls + "\n" + (z15n ? sh(`adb shell run-as ${PKG} head -c 120 cache/${z15n}`) : "");
  check("1.5 Chạm thật Chuyển: mở bảng chia sẻ, file .json có 4 lỗi của Chụp lỗi nhanh", /intentresolver|ChooserActivity|ResolverActivity/i.test(z15c) && /Chuyen-Defect-list_.*\.json/.test(z15f) && /"app":"chup-loi"/.test(z15f) && /"items":4/.test(z15f), { z15c, z15f });
  sh("adb shell input keyevent 4"); await sleep(1500);
  if (!TOP().includes(PKG)) { sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(2000); }
  await connect(); await sleep(800);
  const z15d = await ev(`return CL.ITEMS.filter(i=>i.sent).length`);
  check("1.5 Hủy bảng chia sẻ: lỗi chưa bị đánh dấu đã chuyển", z15d === 0, z15d);
  const z15t = await ev(`const b=await buildTransfer(CL.ITEMS); const t=await b.text(); const L=t.trim().split("\\n").map(x=>JSON.parse(x)); return {n:L.filter(x=>x.k==="item").length, pl:L.filter(x=>x.k==="plan").length, f:L.filter(x=>x.k==="file").length, ph:L.filter(x=>x.k==="item").every(x=>x.photo.length>1000), md:L.filter(x=>x.k==="item").every(x=>/^(cao|tb|thap)$/.test(x.mucDo)), end:L[L.length-1].k}`);
  check("1.5 File chuyển đủ: 4 lỗi có ảnh và mức độ, bản vẽ PDF, dòng kết thúc", z15t && z15t.n === 4 && z15t.pl >= 1 && z15t.f >= 1 && z15t.ph && z15t.md && z15t.end === "end", z15t);
  // 1.6: chế độ xóa nhiều lỗi trong Danh sách (thử chọn rồi Thôi, không xóa thật) + dàn ghim PDF không đè nhau
  await tapEl("#plList"); await sleep(700); await tapEl("#lsDel"); await sleep(400); await tapEl("#lsAll"); await sleep(400);
  const z16a = await ev(`return {g: document.getElementById("lsGo").textContent, on: document.querySelectorAll(".lsel .lst.on").length}`);
  shot("13-chon-xoa-loi");
  check("1.6 Chạm thật Xóa lỗi → Chọn tất cả: chọn đủ 4 lỗi, nút Xóa 4 lỗi", z16a && z16a.on === 4 && /Xóa 4 lỗi/.test(z16a.g), z16a);
  await tapEl("#lsCancel"); await sleep(300); sh("adb shell input keyevent 4"); await sleep(600);
  const z16b = await ev(`const its=[[300,300],[304,302],[298,306],[306,297],[302,309]].map((p,k)=>({px:p[0],py:p[1],no:k+1})); const G={gw:700,gh:500,occ:new Uint8Array(350000)}; spreadPins(its,8,842,595,G,842/700); let mn=1e9; for(let i=0;i<its.length;i++) for(let j=i+1;j<its.length;j++) mn=Math.min(mn,Math.hypot(its[i].lx-its[j].lx,its[i].ly-its[j].ly)); return {mn:+mn.toFixed(1), moved: its.filter(p=>p.moved).length, n: CL.ITEMS.length}`);
  check("1.6 Ghim sát nhau trong PDF được tách ra (cách nhau ≥ 2 lần bán kính), dữ liệu còn nguyên", z16b && z16b.mn >= 16 && z16b.moved >= 4 && z16b.n === 4, z16b);
  // 1.7: AI sửa mô tả hàng loạt — chạm thật nút, gửi (máy giả lập không có Claude: mở bản web), đọc kết quả từ bộ nhớ tạm native, áp dụng
  await tapEl("#plList"); await sleep(700); await tapEl("#lsAi"); await sleep(600);
  const z17a = await ev(`const g=document.getElementById("aiGo"); return {g: g ? g.textContent : "", n: document.querySelectorAll("#aiBox .aiit.on").length}`);
  shot("14-ai-sua-mo-ta");
  check("1.7 Chạm thật ✨ AI sửa mô tả: mở bảng chọn câu, nút Gửi cho Claude", z17a && z17a.n >= 1 && /Gửi \d+ câu cho Claude/.test(z17a.g), z17a);
  await tapEl("#aiSeg [data-ai=chatgpt]"); await sleep(400);
  const z171 = await ev(`return {g: document.getElementById("aiGo").textContent, on: document.querySelector("#aiSeg .on").textContent}`);
  check("1.7.1 Chạm thật nút ChatGPT: chọn ChatGPT, nút gửi đổi theo", z171 && z171.on === "ChatGPT" && /cho ChatGPT/.test(z171.g), z171);
  await tapEl("#aiSeg [data-ai=claude]"); await sleep(400);
  await tapEl("#aiGo"); await sleep(1200);
  const z19ask = await ev(`const h=[...document.querySelectorAll(".sheet h3")].map(x=>x.textContent).join("|"); return h`);
  check("1.9 Gửi AI lần đầu: hỏi bật bong bóng quay lại nhanh", /bong bóng/i.test(z19ask || ""), z19ask);
  await tapEl("#cfNo"); await sleep(3500);
  const z17top = TOP();
  sh("adb shell input keyevent 4"); await sleep(1200); if (!TOP().includes(PKG)) { sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(2500); }
  await connect(); await sleep(800);
  const z17p = await ev(`const a=Capacitor.Plugins.Ai||Capacitor.registerPlugin("Ai"); const r=await a.readClip(); return {aiw: !!AIW, n: AIW ? AIW.its.length : 0, clip: (r.value||"").slice(0,60)}`);
  check("1.7 Gửi: chép lời nhắc vào bộ nhớ tạm, mở Claude (bản web khi máy chưa cài app)", z17p && z17p.aiw && /kỹ sư tư vấn giám sát/.test(z17p.clip) && !/chuploi/.test(z17top), { top: z17top, z17p });
  const z17r = await ev(`const a=Capacitor.Plugins.Ai||Capacitor.registerPlugin("Ai"); const s=AIW.its.map((i,k)=>({ma:"L"+(k+1), mo_ta:"Câu đã sửa số "+(k+1)+", giữ đủ ý của câu gốc ban đầu, không rút gọn chữ nào cả.", doi:"thử"})); await a.writeClip({text:"Đây là kết quả:\\n\`\`\`json\\n"+JSON.stringify({chuploi:1,sua:s})+"\\n\`\`\`"}); const ok=await aiClip(false); await new Promise(r=>setTimeout(r,500)); return {ok, n: document.querySelectorAll(".airv.on").length, b: (document.getElementById("aiOk")||{}).textContent}`);
  shot("15-ai-xem-cau-moi");
  check("1.7 Quay lại app: đọc kết quả AI từ bộ nhớ tạm, hiện câu cũ/mới", z17r && z17r.ok && z17r.n >= 1 && /Áp dụng \d+ câu/.test(z17r.b || ""), z17r);
  await sleep(6000); // chờ ô xem trước bộ nhớ tạm của Android (góc dưới) tự ẩn, nếu không nó che nút Áp dụng
  await tapEl("#aiOk"); await sleep(900);
  const z17d = await ev(`return {n: CL.ITEMS.filter(i=>/^Câu đã sửa số/.test(i.moTa)).length, all: CL.ITEMS.length}`);
  check("1.7 Chạm thật Áp dụng: các câu mô tả được thay, không mất lỗi", z17d && z17d.n === z17r.n && z17d.all === 4, z17d);
  const zgm = await ev(`const r1=aiFind('Chắc chắn rồi!\\n{"chuploi":1,"sua":[{"ma":"L1","mo\\\\_ta":"Tường nứt.","doi":"x"}]}'); const r2=aiFind('{“chuploi”:1,“sua”:[{“ma”:“L1”,“mo_ta”:“Dầm rỗ.”,“doi”:“y”}]}'); return {a: r1 && r1[0].mo_ta, b: r2 && r2[0].mo_ta}`);
  check("1.12.5 Đọc được câu trả lời kiểu Gemini (markdown mo\\_ta, ngoặc kép cong)", zgm && zgm.a === "Tường nứt." && zgm.b === "Dầm rỗ.", zgm);
  // 1.12.4: app bị tắt nền khi đang ở app AI vẫn nhớ việc chờ kết quả, mở lại tự đọc bộ nhớ tạm (đọc lặp nhiều lần)
  await ev(`localStorage.setItem("cl-aiw", JSON.stringify({ids: CL.ITEMS.slice(0,2).map(i=>i.id), t: Date.now()-5000})); const a=Capacitor.Plugins.Ai||Capacitor.registerPlugin("Ai"); await a.writeClip({text: JSON.stringify({chuploi:1,sua:[{ma:"L1",mo_ta:"Câu khôi phục sau khi mở lại app, giữ đủ mọi ý của câu gốc không bỏ chữ.",doi:"thử"}]})}); return 1`);
  await sleep(3000); // chờ WebView ghi localStorage xuống đĩa
  sh(`adb shell am force-stop ${PKG}`); await sleep(1000); sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(9000);
  if (!TOP().includes(PKG)) { sh("adb shell input keyevent 4"); await sleep(1500); if (!TOP().includes(PKG)) { sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(2500); } }
  await connect(); await sleep(800);
  const z124 = await ev(`return {top: !!document.querySelector(".airv"), n: document.querySelectorAll(".airv").length, cam: /camera/i.test(document.body.className||"")}`);
  console.log("1.12.4 khôi phục: " + JSON.stringify(z124) + " top=" + TOP());
  check("1.12.4 Mở lại app sau khi bị tắt nền: tự đọc kết quả AI, không bật máy ảnh", z124 && z124.n === 1 && TOP().includes(PKG), z124);
  await tapEl("#aiNo"); await sleep(600);
  // 1.8: nút Xuất chỉ biểu tượng, chọn mức độ khi xuất
  const z18i = await ev(`const b=document.getElementById("plEx"); return {t: b.textContent.trim(), w: b.offsetWidth}`);
  check("1.8 Nút Xuất file chỉ còn biểu tượng", z18i && z18i.t === "" && z18i.w > 30 && z18i.w < 60, z18i);
  await ev(`CL.ITEMS.forEach((i,k)=>{ i.mucDo=["cao","tb","thap","cao"][k%4]; }); return 1`);
  await tapEl("#plEx"); await sleep(700);
  await tapEl(".exlv [data-lv=tb]"); await sleep(300); await tapEl(".exlv [data-lv=thap]"); await sleep(400);
  shot("16-xuat-chi-muc-cao");
  const z18 = await ev(`const pl=PV.pl, n=planItems(pl).filter(i=>(i.mucDo||"tb")==="cao").length; return {n, g: document.getElementById("exGo").textContent, on: [...document.querySelectorAll(".exlv button.on")].map(b=>b.dataset.lv).join(",")}`);
  check("1.8 Chạm thật tắt TB và Thấp: chỉ còn Cao, nút xuất đếm đúng số lỗi Cao", z18 && z18.on === "cao" && z18.g.includes("(" + z18.n + " lỗi)"), z18);
  const z18p = await ev(`const r=await buildPlanPdf(PV.pl,false,()=>{},{cao:true,tb:false,thap:false}); return {ok: r.blob.size>1000}`);
  check("1.8 Dựng PDF chỉ với mức độ Cao không lỗi", z18p && z18p.ok, z18p);
  await tapEl("#exCol"); await sleep(400);
  const z181 = await ev(`const on=document.getElementById("exCol").classList.contains("on"); const r=await buildPlanPdf(PV.pl,true,()=>{},X.lv,X.col); return {on, col: X.col, ok: r.blob.size>1000}`);
  check("1.8.1 Chạm thật tắt Hiện cột Mức độ: PDF dựng được không có cột này", z181 && !z181.on && z181.col === false && z181.ok, z181);
  const z112 = await ev(`const ph = new Blob(["x"], {type:"image/jpeg"}); const its = [1,2,3].map(n => ({id:"g"+n, no:n, moTa:"Mạch vữa chưa đầy", mucDo:"tb", photo:ph, viTri:"Trục "+n})).concat([{id:"g4", no:4, moTa:"Khác", mucDo:"tb", photo:ph, viTri:"x"}]); const r = groupRows(its); return {n:r.length, no:r[0].no, loc:r[0].viTri}`);
  check("1.12 Gom lỗi cùng mô tả + ảnh thành 1 hàng biên bản (STT 1–3)", z112 && z112.n === 2 && z112.no === "1–3", z112);
  await ev(`X.col=true; return 1`);
  // 1.10: nút Tìm lỗi trên đầu trang
  await sleep(800); let z110 = 0, z110t = [];
  for (let k = 0; k < 3 && !z110; k++) { z110t.push(await tapEl("#plFind")); await sleep(900); z110 = await ev(`return document.querySelectorAll("#fdL [data-it]").length`); }
  if (!z110) console.log("plFind tap: " + JSON.stringify({ z110t, st: await ev(`const r=document.getElementById("plFind").getBoundingClientRect(); const e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2); return {r:[r.left,r.top,r.width,r.height], hit: e && (e.id || e.className || e.tagName), sheets: document.querySelectorAll(".sheetbg").length, hid: document.getElementById("plFind").hidden}`) }));
  check("1.10 Chạm thật nút Tìm: liệt kê các lỗi", z110 >= 4, z110);
  await tapEl("#fdL [data-it]"); await sleep(1200);
  const z110b = await ev(`return {card: !document.getElementById("plCard").hidden, act: !!document.querySelector("#plCard .pcact"), lv: document.querySelectorAll("#plCard .lvs [data-lv]").length}`);
  shot("19-tim-loi-the-loi");
  check("1.10 Chạm kết quả: mở thẻ lỗi có hàng nút mới và 3 nút mức độ", z110b && z110b.card && z110b.act && z110b.lv === 3, z110b);
  await tapEl("#pcImg"); await sleep(900);
  const zp1 = await ev(`return !!document.querySelector(".phv")`);
  await tapEl(".phv img"); await sleep(900);
  const zp2 = await ev(`const d=document.querySelector(".phv"); if(!d) return {open:false}; const T=(id,x,y)=>new Touch({identifier:id,target:d,clientX:x,clientY:y}); const W=innerWidth/2,H=innerHeight/2;
    d.dispatchEvent(new TouchEvent("touchstart",{touches:[T(1,W-40,H),T(2,W+40,H)],cancelable:true,bubbles:true}));
    d.dispatchEvent(new TouchEvent("touchmove",{touches:[T(1,W-120,H),T(2,W+120,H)],cancelable:true,bubbles:true}));
    d.dispatchEvent(new TouchEvent("touchend",{touches:[],cancelable:true,bubbles:true}));
    return {open:true, s: window.__phZ && +window.__phZ.s.toFixed(2)}`);
  check("1.12.1 Chạm thật ảnh lỗi: mở ảnh, chạm ảnh không đóng, hai ngón phóng to được", zp1 && zp2 && zp2.open && zp2.s > 2, { zp1, zp2 });
  await tapEl(".phv button"); await sleep(600);
  check("1.12.1 Nút × đóng màn xem ảnh", await ev(`return !document.querySelector(".phv")`));
  await tapEl("#pcLocE"); await sleep(700);
  const zl1 = await ev(`const i=document.getElementById("pcLocIn"); if(!i) return null; const id=CL.PV && CL.PV.focus; i.value="Vị trí sửa tay thử"; i.dispatchEvent(new Event("input")); return {id, v:i.value}`);
  await tapEl("#pcOk"); await sleep(900);
  const zl2 = await ev(`const it=CL.ITEMS.find(i=>i.viTri==="Vị trí sửa tay thử"); return it ? {ok:true, id:it.id} : {ok:false}`);
  check("1.12.3 Chạm thật bút chì sửa vị trí, Lưu thì lỗi giữ vị trí gõ tay", zl1 && zl2 && zl2.ok, { zl1, zl2 });
  const sat = await ev(`const h=document.querySelector("#sPlan .snh").getBoundingClientRect(); const v=getComputedStyle(document.documentElement).getPropertyValue("--sat"); return JSON.stringify({top:h.top, sat:v, pad:getComputedStyle(document.querySelector("#sPlan .snh")).paddingTop});`);
  console.log("1.10.1 thanh trạng thái: " + sat);
  { let o={}; try{o=JSON.parse(sat)}catch(e){}
    check("1.10.1 Đầu trang xanh tràn lên thanh trạng thái (top 0, chừa --sat)", o.top===0 && parseFloat(o.sat)>0, sat); }
  shot("1101-thanh-trang-thai");
  await tapEl("#pcX"); await sleep(400);
  // 1.9: gộp lỗi từ máy khác qua bảng chia sẻ Android (file .json của Chụp lỗi nhanh)
  const z19u = await ev(`const its=planItems(PV.pl); const t=await (await buildTransfer(its)).text(); const L=t.trim().split("\\n").map(x=>JSON.parse(x)); let k=0;
    L.forEach(x=>{ if(x.k==="item"){ x.id="may2_"+x.id; if(k===0){x.x+=3;x.y-=2;} if(k===1){x.moTa="Lỗi mới chỉ máy 2 có (thử gộp)."; x.x+=60;} k++; } });
    const blob=new Blob([L.map(x=>JSON.stringify(x)).join("\\n")+"\\n"]); await FS.writeFile({path:"thu-gop.json", data: await b64(blob), directory:"CACHE"}); return (await FS.getUri({path:"thu-gop.json", directory:"CACHE"})).uri`);
  const z19q = sh(`adb shell cmd package query-activities --brief -a android.intent.action.SEND -t application/json`);
  check("1.9 Android liệt kê Chụp lỗi nhanh khi chia sẻ file .json", z19q.includes(PKG), z19q.split("\n").filter(x => /\//.test(x)).slice(0, 12));
  sh(`adb shell am start -a android.intent.action.SEND -t application/json --eu android.intent.extra.STREAM ${z19u} -n ${PKG}/.MainActivity`);
  await sleep(2500); await connect();
  let z19 = null; for (let k = 0; k < 15; k++) { await sleep(1000); z19 = await ev(`const g=document.getElementById("mgGo"); return g ? {b: g.textContent, moi: document.querySelectorAll(".mgl .moi").length, trung: document.querySelectorAll(".mgl .trung").length} : null`); if (z19) break; }
  shot("17-gop-loi-may-khac");
  check("1.9 Nhận file máy khác: 3 lỗi trùng ghim + mô tả bị bỏ qua, 1 lỗi mới", z19 && z19.moi === 1 && z19.trung === 3 && /Gộp 1 lỗi/.test(z19.b), { z19u, z19, top: TOP() });
  await tapEl("#mgGo"); await sleep(3000);
  const z19g = await ev(`return {n: planItems(PV.pl).length, m: CL.ITEMS.filter(i=>/^may2_/.test(i.id)).length}`);
  check("1.9 Chạm thật Gộp: mặt bằng có thêm đúng 1 lỗi", z19g && z19g.n === 5 && z19g.m === 1, z19g);
  await ev(`for (const i of CL.ITEMS.filter(i=>/^may2_/.test(i.id))) await delItem(i.id); ITEMS = ITEMS.filter(i=>!/^may2_/.test(i.id)); renderTop(); drawPins(); return 1`);
  // 1.9: bong bóng quay lại nhanh khi đang ở app AI
  sh(`adb shell appops set ${PKG} SYSTEM_ALERT_WINDOW allow`); await sleep(500);
  const z19b = await ev(`CFG.bub=true; saveCfg(); const ok=await bubReady(); const r=await Bubble.status(); return {ok, g: r.granted}`);
  check("1.9 Có quyền nổi: bật bong bóng khi gửi AI", z19b && z19b.ok && z19b.g, z19b);
  sh("adb shell input keyevent 3"); await sleep(3000);
  const z19s = sh(`adb shell dumpsys activity services ${PKG}`);
  shot("18-bong-bong-ai");
  check("1.9 Rời app sang app khác: bong bóng nổi hiện", z19s.includes("BubbleService") && !TOP().includes(PKG), z19s.slice(0, 160));
  const wsz = sh("adb shell wm size").match(/(\d+)x(\d+)/) || [0, 1080, 2400], dns = +((sh("adb shell wm density").match(/(\d+)\s*$/) || [0, 420])[1]) / 160;
  sh(`adb shell input tap ${+wsz[1] - Math.round(37 * dns)} ${Math.round(+wsz[2] / 3 + 29 * dns)}`); await sleep(3000);
  check("1.9 Chạm bong bóng: quay lại Chụp lỗi nhanh", TOP().includes(PKG), TOP());
  if (!TOP().includes(PKG)) { sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(2000); }
  await connect(); await sleep(1500);
  sh("adb shell input keyevent 3"); await sleep(2500);
  check("1.9 Về app rồi thì bong bóng tự tắt (rời app lần sau không hiện)", !sh(`adb shell dumpsys activity services ${PKG}`).includes("BubbleService"));
  sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(2000); await connect(); await sleep(500);
  await ev(`X.lv={cao:true,tb:true,thap:true}; document.querySelectorAll(".sheetbg").forEach(e=>e.remove()); return 1`); await sleep(300);
  // 10. Dữ liệu còn sau khi tắt mở app
  sh(`adb shell am force-stop ${PKG}`); await sleep(800); sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(3000);
  sh("adb shell input keyevent 4"); await sleep(1500); if (!TOP().includes(PKG)) { sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(2000); }
  await connect(); for (let k = 0; k < 20 && !(await ev(`return !!window.__ready`)); k++) await sleep(500);
  check("Tắt mở lại app: còn 4 lỗi kèm ảnh", await ev(`return CL.ITEMS.length===4 && CL.ITEMS.every(i=>i.photo && i.photo.size>1000)`));
  const errs = await ev(`return window.__errs`);
  check("Không có lỗi JS", Array.isArray(errs) && !errs.filter(e => !/cancel/i.test(e)).length, errs);
  fs.writeFileSync(`${OUT}/result.json`, JSON.stringify(results, null, 1));
  process.exit(0);
})().catch(e => { console.log("FAIL lỗi bài thử " + e.stack); results.push({ name: "crash", ok: false }); fs.writeFileSync(`${OUT}/result.json`, JSON.stringify(results)); process.exit(0); });
