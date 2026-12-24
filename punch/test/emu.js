// Điều khiển app Defect list trong máy giả lập qua WebView DevTools + adb.
const { execSync } = require("child_process");
const fs = require("fs");
const WebSocket = require("./node_modules/ws");
const OUT = "test-out", PKG = "vn.baixep.punchlist";
const sh = c => { try { return execSync(c, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim(); } catch (e) { return "ERR " + (e.stderr || e.message); } };
const shot = n => execSync(`adb exec-out screencap -p > ${OUT}/${n}.png`);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info) => { results.push({ name, ok: !!ok, info }); console.log((ok ? "PASS " : "FAIL ") + name + (info !== undefined ? " :: " + JSON.stringify(info) : "")); };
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
const TOP = () => sh(`adb shell dumpsys activity activities | grep -E "topResumedActivity" | head -1`);
// cửa sổ nổi của app (không phải màn hình app) = bong bóng đang hiện
const overlay = () => /Window\{\w+ u0 vn\.baixep\.punchlist\}/.test(sh("adb shell dumpsys window windows"));
const backToApp = async () => { sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(3000); };
const vis = id => ev(`return !document.getElementById("${id}").hidden`);
// ảnh thử: vẽ canvas rồi đưa vào ô chọn ảnh của app
const addPhoto = (btn, color) => `
  document.querySelector("${btn}").click(); await new Promise(r=>setTimeout(r,300));
  const sb=document.querySelector(".sheetbg"); if(sb) sb.remove();
  const c=document.createElement("canvas"); c.width=2400; c.height=1800; const g=c.getContext("2d");
  g.fillStyle="${color}"; g.fillRect(0,0,2400,1800); g.strokeStyle="#222"; g.lineWidth=30; g.beginPath(); g.moveTo(1000,100); g.lineTo(1200,900); g.lineTo(1100,1700); g.stroke();
  const blob=await new Promise(r=>c.toBlob(r,"image/jpeg",0.9));
  const dt=new DataTransfer(); dt.items.add(new File([blob],"anh.jpg",{type:"image/jpeg"}));
  const n0=document.querySelectorAll(".ph[data-id], .ph[data-view]").length;
  const inp=document.getElementById("inLib"); inp.files=dt.files; inp.dispatchEvent(new Event("change"));
  for(let k=0;k<40 && document.querySelectorAll(".ph[data-id], .ph[data-view]").length<=n0;k++) await new Promise(r=>setTimeout(r,250));
  await new Promise(r=>setTimeout(r,500)); return 1;`;
(async () => {
  check("Kết nối WebView", await connect());
  check("Màn danh sách hiện lúc mở", (await vis("sList")) === true);
  check("Gộp vị trí trong biên bản mặc định tắt lúc mở app", (await ev(`return GOP`)) === false);
  // 0. Bong bóng chat nổi (hỏi ngay lần đầu mở app)
  let ask = "";
  for (let k = 0; k < 16 && !/bong bóng/i.test(ask || ""); k++) { await sleep(500); ask = await ev(`const h=document.querySelector(".sheet h3"); return h ? h.textContent : ""`); }
  check("Lần đầu mở app hỏi bật bong bóng chat nổi", /bong bóng/i.test(ask || ""), ask);
  sh(`adb shell appops set ${PKG} SYSTEM_ALERT_WINDOW allow`); await sleep(500);
  await ev(`const b=[...document.querySelectorAll(".sheet .mi")].find(x=>/Bật bong bóng/.test(x.textContent)); if(b) b.click(); await new Promise(r=>setTimeout(r,1500)); return 1`);
  check("Bật bong bóng thành công", await ev(`const r=await (Capacitor.Plugins.Bubble||Capacitor.registerPlugin("Bubble")).status(); return r.granted && r.enabled`));
  sh("adb shell input keyevent 3"); await sleep(3000);
  const svc = sh(`adb shell dumpsys activity services ${PKG}`);
  shot("00-bong-bong-noi");
  check("Thoát app: bong bóng nổi hiện (dịch vụ nền chạy)", svc.includes("BubbleService") && !TOP().includes(PKG), svc.slice(0, 200));
  check("Thoát app: thấy cửa sổ bong bóng trên màn hình", overlay());
  const wsz = sh("adb shell wm size").match(/(\d+)x(\d+)/) || [0, 1080, 2400], dns = +((sh("adb shell wm density").match(/(\d+)\s*$/) || [0, 420])[1]) / 160;
  sh(`adb shell input tap ${+wsz[1] - Math.round(37 * dns)} ${Math.round(+wsz[2] / 3 + 29 * dns)}`); await sleep(3000);
  check("Chạm bong bóng quay lại app", TOP().includes(PKG), TOP());
  if (!TOP().includes(PKG)) await backToApp();
  await connect();
  check("Có Capacitor native + plugin Share/Filesystem/Ai", await ev(`return !!(Capacitor.isNativePlatform() && Capacitor.Plugins.Share && Capacitor.Plugins.Filesystem && (Capacitor.Plugins.Ai||Capacitor.registerPlugin("Ai")))`));
  const vf = await ev(`return [PL.voiceFix("dầm trục A gạch B xẹt 1 gạch 2"), PL.voiceFix("dầm trục a gạch bê xẹt một gạch hai bị nứt"), PL.voiceFix("hạn 14/12 xong")]`);
  check("Giọng nói: tên trục thành ký hiệu chuẩn", Array.isArray(vf) && vf[0] === "Dầm trục (A-B)/(1-2)" && vf[1] === "Dầm trục (A-B)/(1-2) bị nứt" && vf[2] === "Hạn 14/12 xong", vf);
  check("Tab Dự án có ô chọn người kiểm tra ký ở cột nào", await ev(`renderProj(); const o=[...document.getElementById("pGsKy").options].map(x=>x.textContent); return o.length===4 && o[0]==="ĐẠI DIỆN BAN QLDA" && document.getElementById("pGsKy").value==="0"`));
  // 1. Ghi lỗi mới
  await ev(`document.getElementById("btnNew").click(); return 1`); await sleep(800);
  check("Mở màn Ghi lỗi mới", (await vis("sForm")) === true);
  check("Mã tự động theo nhóm (KC-001)", /^Mã tự động: [A-ZĐ]{1,4}-001$/.test(await ev(`return document.getElementById("fSub").textContent`)), await ev(`return document.getElementById("fSub").textContent`));
  await ev(addPhoto("#fAdd", "#a9a49a"));
  check("Thêm ảnh TRƯỚC vào form", (await ev(`return document.querySelectorAll("#fPhotos .ph[data-id]").length`)) === 1);
  await ev(`const s=(i,v)=>{const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event("input"));};
    s("fMoTa","Dầm cao độ +4.300 trục B, thép không đủ lớp bê tông bảo vệ"); s("fHan","2026-12-01"); return 1`);
  // AI: mở app AI (máy giả lập không có app Claude -> mở bản web)
  await ev(`document.getElementById("aiGo").click(); return 1`); await sleep(5000);
  const tAI = TOP(); check("Phân tích bằng AI: mở Claude (máy giả lập: bản web)", !tAI.includes(PKG), tAI);
  shot("02a-mo-ai");
  await backToApp();
  check("Lời nhắc đã chép vào bộ nhớ tạm", await ev(`const r=await (Capacitor.Plugins.Ai||Capacitor.registerPlugin("Ai")).readClip(); return r.value.startsWith("Bạn là kỹ sư tư vấn giám sát") && r.value.includes("TCVN 4453:1995") && r.value.includes("Dầm cao độ +4.300") && r.value.includes('"mo_ta":""') && r.value.includes("nghe nhầm thành chữ gần âm")`));
  // giả lập: người dùng sao chép câu trả lời của AI rồi quay lại app
  const ANS = JSON.stringify('Kết quả:\n```json\n{"punch":1,"mo_ta":"Cốt thép dầm trục B tại cao độ +4.300 không đảm bảo chiều dày lớp bê tông bảo vệ.","hang_muc":"HM08","vi_tri":"Dầm cao độ +4.300, trục B","nhom":"Kết cấu BTCT","muc_do":"Nghiêm trọng","don_vi":"Nhà thầu thi công","yeu_cau":"Kê con kê đủ chiều dày lớp bê tông bảo vệ, nghiệm thu lại cốt thép trước khi đổ bê tông (theo TCVN 4453:1995).","trich_dan":["TCVN 4453:1995 điều 4.5","TCVN 9999:2020"]}\n```');
  await ev(`await (Capacitor.Plugins.Ai||Capacitor.registerPlugin("Ai")).writeClip({text:${ANS}}); return 1`);
  sh("adb shell input keyevent 3"); await sleep(2000); await backToApp(); await sleep(2000);
  const got = await ev(`return {hm:fHM.value,vt:fViTri.value,cn:fCN.value,dv:fDV.value,yc:fYC.value,md:document.querySelector("#fMD .on").dataset.v}`);
  check("Quay lại app tự điền kết quả AI", got && got.vt === "Dầm cao độ +4.300, trục B" && got.cn === "Kết cấu" && got.md === "Nghiêm trọng", got);
  check("Chỉ giữ trích dẫn trong danh mục, bỏ số điều", got && /\(TCVN 4453:1995\)\.$/.test(got.yc) && !/9999|điều/.test(got.yc), got && got.yc);
  check("Ô yêu cầu xử lý hiện đủ chữ, không bị cắt", await ev(`const e=document.getElementById("fYC"); return e.scrollHeight <= e.clientHeight + 3`));
  shot("02b-ai-da-dien");
  const aiDx = await ev(`const b=document.getElementById("aiSug"); return {hien:!b.hidden, chu:b.innerText, mo:fMoTa.value}`);
  check("AI viết lại mô tả: chỉ đề xuất, chưa tự thay câu đã ghi", aiDx && aiDx.hien && aiDx.chu.includes("không đảm bảo chiều dày") && !aiDx.chu.includes("⚠") && aiDx.mo === "Dầm cao độ +4.300 trục B, thép không đủ lớp bê tông bảo vệ", aiDx);
  await ev(`document.getElementById("aiSug").scrollIntoView({block:"center"}); return 1`); await sleep(500); shot("02c-ai-viet-lai");
  const aiDung = await ev(`document.getElementById("aiUse").click(); const r={mo:fMoTa.value, an:document.getElementById("aiSug").hidden, st:document.getElementById("aiSt").textContent}; fMoTa.value="Dầm cao độ +4.300 trục B, thép không đủ lớp bê tông bảo vệ"; return r`);
  check("Bấm Dùng câu này: thay vào ô mô tả, ẩn khung", aiDung && aiDung.mo.startsWith("Cốt thép dầm trục B") && aiDung.an && !aiDung.st.includes("viết lại"), aiDung);
  shot("02-ghi-loi-moi");
  await ev(`document.getElementById("fSave").click(); return 1`); await sleep(1500);
  check("Lưu xong mở màn chi tiết", (await vis("sDetail")) === true && /^[A-ZĐ]{1,4}-001$/.test(await ev(`return document.getElementById("dCode").textContent`)));
  check("Ảnh hiện trong chi tiết", await ev(`return [...document.querySelectorAll("#dBody .ph[data-view]")].some(p=>p.style.backgroundImage.includes("blob:"))`));
  check("Hiện Quá hạn N ngày", await ev(`return /Quá hạn \\d+ ngày/.test(document.getElementById("dBody").innerText)`));
  shot("03-chi-tiet");
  // 2. Nút quay lại của Android
  sh("adb shell input keyevent 4"); await sleep(1500);
  check("Nút quay lại: về danh sách, app vẫn mở", (await vis("sList")) === true && TOP().includes(PKG), TOP());
  check("Đầu trang chỉ ghi đơn vị, không còn chữ Tư vấn giám sát", await ev(`return !/tư vấn/i.test(document.getElementById("lOrg").textContent) && document.getElementById("lOrg").textContent.length > 0`));
  check("Nhóm mặc định thu gọn, có nút Tất cả", await ev(`return document.querySelectorAll("#lItems .card").length === 0 && !!document.querySelector("#lItems .gh") && !!document.getElementById("btnSel").offsetParent`));
  await ev(`document.querySelector("#lItems .gh b").click(); await new Promise(r=>setTimeout(r,300)); return 1`);
  check("Chạm nhóm sổ xuống: danh sách có 1 thẻ", (await ev(`return document.querySelectorAll("#lItems .card").length`)) === 1);
  shot("04-danh-sach");
  // 3. Báo khắc phục với ảnh SAU, nghiệm thu
  await ev(`document.querySelector("#lItems .card").click(); return 1`); await sleep(800);
  await ev(addPhoto("#dAddAfter", "#d8d3c6"));
  check("Thêm ảnh SAU", (await ev(`return document.querySelectorAll('#dBody .ph[data-kind="SAU"]').length`)) === 1);
  await ev(`document.getElementById("aFix").click(); return 1`); await sleep(800);
  check("Chuyển trạng thái Chờ nghiệm thu", (await ev(`return document.getElementById("dPill").textContent`)) === "● Chờ NT");
  shot("05-cho-nghiem-thu");
  await ev(`document.getElementById("aOk").click(); return 1`); await sleep(800);
  check("Nghiệm thu đạt", (await ev(`return document.getElementById("dPill").textContent`)) === "● Đã nghiệm thu");
  sh("adb shell input keyevent 4"); await sleep(1200);
  // lỗi thứ 2 (HM09) không ảnh
  await ev(`document.getElementById("btnNew").click(); await new Promise(r=>setTimeout(r,500)); const s=(i,v)=>{document.getElementById(i).value=v;};
    document.getElementById("fHM").value="HM09"; document.getElementById("fHM").dispatchEvent(new Event("change"));
    s("fViTri","Tầng 3 · Phòng kỹ thuật"); s("fMoTa","Tủ điện thiếu nhãn"); s("fCN","Điện"); document.getElementById("fSave").click(); await new Promise(r=>setTimeout(r,1200)); return 1`);
  check("Mã theo nhóm Điện: Đ-001", (await ev(`return document.getElementById("dCode").textContent`)) === "Đ-001", await ev(`return document.getElementById("dCode").textContent`));
  sh("adb shell input keyevent 4"); await sleep(1200);
  // 4. Máy ảnh
  await ev(`document.getElementById("btnNew").click(); await new Promise(r=>setTimeout(r,500)); document.getElementById("fAdd").click(); await new Promise(r=>setTimeout(r,300)); document.querySelector(".sheet .mi").click(); return 1`);
  await sleep(4000); const tCam = TOP();
  check("Chụp ảnh mở app máy ảnh", !tCam.includes(PKG) && /camera/i.test(tCam), tCam);
  shot("06-may-anh");
  check("Đang chụp ảnh: bong bóng không che màn máy ảnh", !overlay());
  sh("adb shell input keyevent 4"); await sleep(2500);
  if (!TOP().includes(PKG)) await backToApp();
  check("Hủy chụp quay lại app không lỗi", TOP().includes(PKG) && (await connect()) && (await vis("sForm")) === true);
  sh("adb shell input keyevent 3"); await sleep(3000);
  check("Sau khi chụp, thoát app thì bong bóng hiện lại", overlay());
  await backToApp(); await connect();
  sh("adb shell input keyevent 4"); await sleep(1200);
  // 4b. Giọng nói
  await ev(`document.getElementById("btnNew").click(); await new Promise(r=>setTimeout(r,500)); window.PL_SPEECH=null; document.getElementById("fMic").click(); return 1`);
  await sleep(4000); const tSp = TOP(); const sp1 = await ev(`return window.PL_SPEECH`);
  shot("06b-giong-noi");
  if (!tSp.includes(PKG)) { sh("adb shell input keyevent 4"); await sleep(2500); if (!TOP().includes(PKG)) await backToApp(); }
  await connect(); await sleep(500);
  const sp2 = await ev(`return window.PL_SPEECH`);
  check("Nút micro: mở nhận giọng nói hoặc báo máy chưa có, app không lỗi", (!tSp.includes(PKG) && sp2 !== undefined) || sp1 === "missing", { top: tSp, r1: sp1, r2: sp2 });
  sh("adb shell input keyevent 4"); await sleep(1200);
  // 4c. Tab Tổng hợp phải có số liệu
  await ev(`document.querySelectorAll("#sList .nav button")[1].click(); return 1`); await sleep(800);
  const sum = await ev(`return {ring: !!document.querySelector("#sBody .kpi svg"), rows: document.querySelectorAll("#sBody table.tb tr").length, txt: document.getElementById("sBody").innerText.slice(0,200)}`);
  check("Tab Tổng hợp hiện biểu đồ và bảng theo nhóm", sum && sum.ring && sum.rows >= 3, sum);
  shot("07a-tong-hop");
  const sk = await ev(`const td=document.querySelector('#sBody td.lk[data-f^="mo|Điện"]'); if(!td) return {err:"no td"}; td.click(); await new Promise(r=>setTimeout(r,800)); return {list: !document.getElementById("sList").hidden, flt: !document.getElementById("lFlt").hidden && document.getElementById("lFlt").textContent, codes:[...document.querySelectorAll("#lItems .card .code")].map(x=>x.textContent)}`);
  check("Bấm số ở Tổng hợp mở danh sách đã lọc", sk && sk.list && sk.flt && /Điện/.test(sk.flt) && sk.codes.length === 1 && sk.codes[0] === "Đ-001", sk);
  shot("07a2-bam-so-loc");
  await ev(`document.getElementById("lFltX").click(); await new Promise(r=>setTimeout(r,300)); return 1`);
  check("Bỏ lọc trả lại đủ danh sách", await ev(`return document.getElementById("lFlt").hidden && F.st==="all"`));
  await ev(`document.querySelectorAll("#sList .nav button")[1].click(); return 1`); await sleep(600);
  await ev(`document.querySelectorAll("#sSum .nav button")[0].click(); return 1`); await sleep(800);
  // 5. Danh sách chia nhóm + chọn lỗi + xuất Excel/PDF
  await ev(`const b=document.getElementById("btnFold"); if (b.textContent==="Mở hết") b.click(); await new Promise(r=>setTimeout(r,300)); return 1`);
  check("Nút Mở hết mở mọi nhóm", await ev(`return document.querySelectorAll("#lItems .gh.open").length === document.querySelectorAll("#lItems .gh").length && document.querySelectorAll("#lItems .card").length >= 2`));
  const groups = await ev(`return [...document.querySelectorAll("#lItems .gh b")].map(x=>x.textContent)`);
  check("Danh sách chia theo nhóm", Array.isArray(groups) && groups.includes("Kết cấu") && groups.includes("Điện"), groups);
  check("Không còn ô vuông bên trái lỗi, thanh xuất ẩn khi chưa chọn", await ev(`return document.querySelectorAll("#lItems .card .cks").length === 0 && document.getElementById("selBar").hidden && !document.querySelector(".gh .rd2")`));
  shot("07b-danh-sach-nhom");
  // nhấn giữ thật trên màn hình (adb) vào lỗi đầu tiên
  const rc = await ev(`const c=document.querySelector("#lItems .card"); const r=c.getBoundingClientRect(); return {x:r.left+r.width/2, y:r.top+r.height/2, iw:innerWidth, ih:innerHeight, dpr:devicePixelRatio}`);
  const szm = sh("adb shell wm size").match(/(\d+)x(\d+)/) || [0, 1080, 2400], H = +szm[2];
  const dens = +((sh("adb shell wm density").match(/(\d+)\s*$/) || [0, 420])[1]) / 160;
  const navBot = Math.round(48 * dens);
  const px = Math.round(rc.x * rc.dpr), py = Math.round(rc.y * rc.dpr) + (H - navBot - Math.round(rc.ih * rc.dpr));
  sh(`adb shell input swipe ${px} ${py} ${px} ${py} 900`); await sleep(1200);
  const lp = await ev(`return {n: document.getElementById("selN").textContent, bar: !document.getElementById("selBar").hidden, det: !document.getElementById("sDetail").hidden}`);
  shot("07c-nhan-giu");
  if (lp && lp.det) { sh("adb shell input keyevent 4"); await sleep(1000); }
  const lpJs = lp && lp.bar ? true : await ev(`const c=document.querySelector("#lItems .card"); const o={bubbles:true,clientX:50,clientY:50,pointerId:1}; c.dispatchEvent(new PointerEvent("pointerdown",o)); await new Promise(r=>setTimeout(r,700)); c.dispatchEvent(new PointerEvent("pointerup",o)); c.click(); await new Promise(r=>setTimeout(r,300)); return !document.getElementById("selBar").hidden && document.getElementById("sDetail").hidden`);
  check("Nhấn giữ vào lỗi để chọn, hiện thanh xuất, không mở chi tiết", lpJs === true, { adb: lp });
  await ev(`document.getElementById("selX").click(); await new Promise(r=>setTimeout(r,300)); return 1`);
  // chạm giữ THẬT 2,6 giây (adb) trên thanh nhóm Điện
  const gr = await ev(`const g=document.querySelector('.gh[data-g="Điện"]'); g.scrollIntoView({block:"center"}); await new Promise(r=>setTimeout(r,400)); const r=g.getBoundingClientRect(); window.__ghEv.length=0; return {x:r.left+r.width*0.4, y:r.top+r.height/2, ih:innerHeight, dpr:devicePixelRatio}`);
  // hiệu chỉnh tọa độ: chạm thử một điểm, đo clientY trong WebView
  await ev(`window.__cal=null; document.addEventListener("touchstart", e=>{ if(!window.__cal) window.__cal={x:e.touches[0].clientX,y:e.touches[0].clientY}; }, {capture:true, once:true}); return 1`);
  const calY = Math.round(H * 0.12); sh(`adb shell input tap ${+szm[1] - 8} ${calY}`); await sleep(800); // mép phải đầu trang: chỗ trống, không trúng nút chọn gói
  const cal = await ev(`return window.__cal`);
  const offY = cal ? calY - cal.y * gr.dpr : (H - navBot - Math.round(gr.ih * gr.dpr));
  console.log("hiệu chỉnh: " + JSON.stringify({ calY, cal, offY }));
  await ev(`document.getElementById("selX").click(); await new Promise(r=>setTimeout(r,300)); const g=document.querySelector('.gh[data-g="Điện"]'); g.scrollIntoView({block:"center"}); await new Promise(r=>setTimeout(r,400)); return 1`);
  const gr2 = await ev(`const r=document.querySelector('.gh[data-g="Điện"]').getBoundingClientRect(); return {x:r.left+r.width*0.4, y:r.top+r.height/2}`);
  const gpx = Math.round(gr2.x * gr.dpr), gpy = Math.round(gr2.y * gr.dpr + offY);
  sh(`adb shell input swipe ${gpx} ${gpy} ${gpx} ${gpy} 2600`); await sleep(1500);
  const gres = await ev(`return {n: document.getElementById("selN").textContent, bar: !document.getElementById("selBar").hidden, on: !!document.querySelector('.gh.on[data-g="Điện"]'), ev: window.__ghEv.join(",")}`);
  shot("07c2-giu-nhom");
  check("Chạm giữ thật 2 giây trên thanh nhóm: chọn cả nhóm", gres && gres.bar && gres.on && gres.n === "Đã chọn 1 lỗi", gres);
  await ev(`document.getElementById("selX").click(); await new Promise(r=>setTimeout(r,300)); return 1`);
  // chạm THẬT (adb) vào ô tròn đầu thanh nhóm Điện
  const cr = await ev(`const c=document.querySelector('.gh[data-g="Điện"] .gck'); c.scrollIntoView({block:"center"}); await new Promise(r=>setTimeout(r,400)); const r=c.getBoundingClientRect(); return {x:r.left+r.width/2, y:r.top+r.height/2}`);
  sh(`adb shell input tap ${Math.round(cr.x * gr.dpr)} ${Math.round(cr.y * gr.dpr + offY)}`); await sleep(900);
  const cres = await ev(`return {n: document.getElementById("selN").textContent, bar: !document.getElementById("selBar").hidden, on: !!document.querySelector('.gh.on[data-g="Điện"] .gck.on')}`);
  shot("07c3-cham-o-tron");
  check("Chạm ô tròn đầu thanh nhóm: chọn cả nhóm", cres && cres.bar && cres.on && cres.n === "Đã chọn 1 lỗi", cres);
  sh(`adb shell input tap ${Math.round(cr.x * gr.dpr)} ${Math.round(cr.y * gr.dpr + offY)}`); await sleep(900);
  check("Chạm lại ô tròn: bỏ chọn nhóm", await ev(`return document.getElementById("selBar").hidden && !document.querySelector('.gh.on[data-g="Điện"]')`));
  await ev(`document.getElementById("selX").click(); await new Promise(r=>setTimeout(r,300)); return 1`);
  await ev(`const g=document.querySelector('.gh[data-g="Kết cấu"]'); const o={bubbles:true,clientX:60,clientY:60,pointerId:2}; g.dispatchEvent(new PointerEvent("pointerdown",o)); await new Promise(r=>setTimeout(r,2300)); g.dispatchEvent(new PointerEvent("pointerup",o)); g.click(); await new Promise(r=>setTimeout(r,300)); return 1`);
  check("Không còn nút tròn trên thanh nhóm", await ev(`return !document.querySelector(".gh .rd2, .gh [data-gs]")`));
  check("Chọn cả nhóm Kết cấu", (await ev(`return document.getElementById("selN").textContent`)) === "Đã chọn 1 lỗi", await ev(`return document.getElementById("selN").textContent`));
  check("Thanh chọn có nút Xóa, bấm hỏi lại trước khi xóa", await ev(`document.getElementById("selDel").click(); await new Promise(r=>setTimeout(r,400)); const h=document.querySelector(".sheet h3"); const ok=!!h && /^Xóa 1 lỗi đã chọn/.test(h.textContent); const c=[...document.querySelectorAll(".sheet .mi")].find(x=>/Hủy/.test(x.textContent)); if(c) c.click(); await new Promise(r=>setTimeout(r,300)); return ok && document.querySelectorAll("#lItems .card").length >= 2`));
  check("Chọn lỗi hiện thanh Xuất Excel / Xuất PDF", await ev(`return !document.getElementById("selBar").hidden && !!document.getElementById("exXlsx").offsetParent && !!document.getElementById("exPdf").offsetParent`));
  check("Đang chọn thì mỗi thẻ có ô tròn để chọn thêm", await ev(`return document.querySelectorAll("#lItems .card .pck").length >= 1`));
  await ev(`document.querySelector('.card[data-id]:not(.on) .pck').click(); await new Promise(r=>setTimeout(r,300)); return 1`);
  check("Chọn thêm từng lỗi", (await ev(`return document.getElementById("selN").textContent`)) === "Đã chọn 2 lỗi");
  shot("07-chon-loi");
  await ev(`document.getElementById("exXlsx").click(); await new Promise(r=>setTimeout(r,800)); const h=document.querySelector(".sheet h3"); if (h && /Lập biên bản/.test(h.textContent)) document.querySelector(".sheet .mi").click(); return 1`); await sleep(5000);
  const xl = await ev(`return document.getElementById("fsName") && document.getElementById("fsName").textContent`);
  check("Xuất Excel", /^Bien-ban-ton-tai_Dot-1_\d\d-\d\d-\d{4}\.xlsx$/.test(xl || ""), xl);
  for (let k = 0; k < 20 && !(await ev(`return document.querySelectorAll("#pvBody .pvp canvas").length`)); k++) await sleep(1000);
  check("Màn xem trước Excel hiện các trang A4", (await vis("sPrev")) === true && (await ev(`return document.querySelectorAll("#pvBody .pvp canvas").length`)) >= 1);
  shot("07d-xem-truoc");
  await ev(`document.getElementById("fsShare").click(); return 1`); await sleep(4000);
  const tSh = TOP();
  check("Gửi file mở bảng chia sẻ Android", !tSh.includes(PKG) && /chooser|resolver|intentresolver/i.test(tSh), tSh);
  shot("08-bang-chia-se");
  sh("adb shell input keyevent 4"); await sleep(2000);
  if (!TOP().includes(PKG)) await backToApp();
  await connect();
  await ev(`document.querySelectorAll(".sheetbg").forEach(x=>x.remove()); document.getElementById("exPdf").click(); await new Promise(r=>setTimeout(r,800)); const h=document.querySelector(".sheet h3"); if (h && /Lập biên bản/.test(h.textContent)) document.querySelector(".sheet .mi").click(); return 1`); await sleep(9000);
  const pdf = await ev(`return document.getElementById("fsName") && document.getElementById("fsName").textContent`);
  check("Xuất PDF", /\.pdf$/.test(pdf || ""), pdf);
  for (let k = 0; k < 20 && !(await ev(`return document.querySelectorAll("#pvBody .pvp canvas").length`)); k++) await sleep(1000);
  check("Xem trước PDF: trang khổ A4 dọc", await ev(`const d=document.querySelector("#pvBody .pvp"); return !!d && +d.dataset.w < 0.8 && +d.dataset.w > 0.6`));
  const pinch = await ev(`const el=document.getElementById("pvBody"), pg=el.querySelector(".pvp"), w0=pg.getBoundingClientRect().width;
    const T=(id,x,y)=>new Touch({identifier:id,target:el,clientX:x,clientY:y});
    const fire=(type,ts)=>el.dispatchEvent(new TouchEvent(type,{touches:ts,targetTouches:ts,changedTouches:ts,bubbles:true,cancelable:true}));
    fire("touchstart",[T(1,150,400),T(2,250,400)]); await new Promise(r=>setTimeout(r,50));
    for(let k=1;k<=5;k++){ fire("touchmove",[T(1,150-k*25,400),T(2,250+k*25,400)]); await new Promise(r=>setTimeout(r,40)); }
    fire("touchend",[]); await new Promise(r=>setTimeout(r,200));
    const e0=window.__errs.length; fire("touchstart",[T(1,150,400),T(2,250,400)]); fire("touchmove",[T(1,140,400),T(2,260,400)]); fire("touchend",[]); await new Promise(r=>setTimeout(r,300));
    if (window.__errs.length > e0) return {err: window.__errs.slice(e0)};
    return {w0, w1: pg.getBoundingClientRect().width, btn: !!document.getElementById("pvIn")}`);
  check("Xem trước: chụm hai ngón tay phóng to, không còn nút zoom", pinch && pinch.w1 > pinch.w0 * 1.5 && !pinch.btn && !pinch.err, pinch);
  shot("09b-phong-to");
  shot("09-pdf");
  await ev(`document.getElementById("fsSave").click(); return 1`); await sleep(3000);
  const st = await ev(`return document.getElementById("fsSt").textContent`);
  const ls = sh(`adb shell ls -l /sdcard/Documents/`);
  check("Lưu PDF vào Documents", /Documents/.test(st) && ls.includes(pdf), st + " | " + ls);
  const pdfHead = sh(`adb shell "head -c 5 '/sdcard/Documents/${pdf}'"`);
  check("File PDF hợp lệ", pdfHead.startsWith("%PDF"), pdfHead);
  await ev(`document.querySelectorAll(".sheetbg").forEach(x=>x.remove()); return 1`);
  sh("adb shell input keyevent 4"); await sleep(1000);
  check("Quay lại từ màn xem trước về danh sách", (await vis("sList")) === true);
  sh("adb shell input keyevent 4"); await sleep(1000);
  check("Nút quay lại bỏ chọn, ẩn thanh xuất", (await ev(`return document.getElementById("selBar").hidden`)) === true);
  // 9. Mặt bằng: nạp PDF mẫu (vẽ bằng jsPDF, có chữ trục + nhãn dầm), chạm THẬT lên bản vẽ
  const pimp = await ev(`const d=new window.jspdf.jsPDF({orientation:"landscape",unit:"pt",format:"a4"}); d.setLineWidth(0.6);
    const X={A:120,B:320,C:520}, Y={"1":120,"2":300,"3":480};
    Object.entries(X).forEach(([n,x])=>{d.line(x,90,x,510); d.setFontSize(14); d.text(n,x,80,{align:"center"}); d.text(n,x,530,{align:"center"});});
    Object.entries(Y).forEach(([n,y])=>{d.line(90,y,560,y); d.setFontSize(14); d.text(n,70,y+5,{align:"center"}); d.text(n,580,y+5,{align:"center"});});
    d.setFontSize(6); d.text("DX2(30x60)",395,297); d.text("DX1(30x60)",195,117);
    const f=new File([d.output("blob")],"mat-bang-thu.pdf",{type:"application/pdf"}); const m=await importPlanFile(f); m[0].name="Tầng 2"; await putPlan(m[0]);
    return {ax:m[0].ax.map(a=>a.n+a.k).join(" "), bm:m[0].bm.length, rot:m[0].rot}`);
  check("Nạp PDF mặt bằng: đọc được trục và nhãn dầm", pimp && pimp.ax && pimp.ax.split(" ").length === 6 && pimp.bm === 2, pimp);
  await ev(`tab(0); await new Promise(r=>setTimeout(r,300)); document.getElementById("btnPlan").click(); return 1`); await sleep(3500);
  check("Mở màn Mặt bằng, vẽ được bản vẽ", await ev(`return !document.getElementById("sPlan").hidden && document.getElementById("plCv").width>500 && !!PV.vp`));
  const pscr = async (px, py) => ev(`const [lx,ly]=PV.vp.convertToViewportPoint(${px},${py}).map(v=>v/PV.q); const r=document.getElementById("plView").getBoundingClientRect(); return [r.left+PV.tx+lx*PV.s, r.top+PV.ty+ly*PV.s]`);
  // điểm giữa ô (A-B)/(1-2) theo tọa độ PDF (gốc dưới-trái, trang cao 595)
  let [qx, qy] = await pscr(220, 595 - 210);
  sh(`adb shell input tap ${Math.round(qx * gr.dpr)} ${Math.round(qy * gr.dpr + offY)}`); await sleep(900);
  const c1 = await ev(`return document.getElementById("plCard").hidden ? "" : document.querySelector("#plCard .plt").textContent`);
  shot("09a-mat-bang-o-san");
  check("Chạm giữa ô: tự điền Ô sàn (A-B)/(1-2)", c1 === "Tầng 2 – Ô sàn (A-B)/(1-2)", c1);
  // phóng to quanh dầm trục 2 giữa B-C rồi chạm
  await ev(`const r=document.getElementById("plView"); PV.s=PV.s0*4; const [lx,ly]=PV.vp.convertToViewportPoint(420,595-300).map(v=>v/PV.q); PV.tx=r.clientWidth/2-lx*PV.s; PV.ty=r.clientHeight/2-ly*PV.s; applyPV(); return 1`); await sleep(400);
  [qx, qy] = await pscr(430, 595 - 300);
  sh(`adb shell input tap ${Math.round(qx * gr.dpr)} ${Math.round(qy * gr.dpr + offY)}`); await sleep(900);
  const c2 = await ev(`return document.getElementById("plCard").hidden ? "" : document.querySelector("#plCard .plt").textContent`);
  shot("09b-mat-bang-dam");
  check("Chạm lên dầm: tự điền tên dầm + trục", c2 === "Tầng 2 – Dầm DX2(30x60), trục (B-C)/2", c2);
  await ev(`document.getElementById("plNew").click(); await new Promise(r=>setTimeout(r,500)); return 1`);
  const pf = await ev(`return {f: !document.getElementById("sForm").hidden, v: document.getElementById("fViTri").value, pin: !document.getElementById("fPinRow").hidden}`);
  check("Ghi lỗi tại đây: mở form, ô Vị trí đã điền và đã ghim", pf && pf.f && pf.pin && /DX2\(30x60\)/.test(pf.v), pf);
  await ev(`document.getElementById("fMoTa").value="Dầm nứt chân"; document.getElementById("fSave").click(); await new Promise(r=>setTimeout(r,1200)); return 1`);
  check("Lưu lỗi có ghim, chi tiết có nút Xem trên mặt bằng", await ev(`return !!(D && D.pin) && !!document.getElementById("dSeePl")`));
  await ev(`document.getElementById("dSeePl").click(); return 1`); await sleep(3000);
  shot("09c-ghim-tren-mat-bang");
  check("Ghim hiện trên mặt bằng", await ev(`return document.querySelectorAll("#plPins .pin[data-pin]").length >= 1`));
  sh("adb shell input keyevent 4"); await sleep(800); sh("adb shell input keyevent 4"); await sleep(800);
  // 10. Ghim hàng loạt: từ lỗi đã ghim, chạm THẬT thêm 2 vị trí → 2 lỗi mới cùng loạt
  await ev(`const it=PL.items.find(i=>i.pin); openDetail(it.id); await new Promise(r=>setTimeout(r,500)); document.getElementById("dMulti").click(); return 1`); await sleep(3500);
  check("Mở chế độ Ghim hàng loạt", await ev(`return PV && PV.mode==="multi" && !document.getElementById("plCard").hidden`));
  for (const [px, py] of [[220, 595 - 420], [420, 595 - 210]]) { const [mx, my] = await pscr(px, py); sh(`adb shell input tap ${Math.round(mx * gr.dpr)} ${Math.round(my * gr.dpr + offY)}`); await sleep(1000); }
  const mres = await ev(`const t=PV.tpl; return {n: PL.items.filter(i=>(i.grp||i.id)===(t.grp||t.id)).length, locs: PL.items.filter(i=>i.grp===t.grp).map(i=>i.viTri), codes: PL.items.filter(i=>i.grp===t.grp).map(i=>i.code)}`);
  shot("10a-ghim-hang-loat");
  check("Chạm 2 chỗ: tạo thêm 2 lỗi cùng loạt, vị trí tự điền", mres && mres.n === 3 && mres.locs.some(v => /\(A-B\)\/\(2-3\)/.test(v)) && mres.locs.some(v => /\(B-C\)\/\(1-2\)/.test(v)) && new Set(mres.codes).size === 3, mres);
  await ev(`document.getElementById("plDone").click(); await new Promise(r=>setTimeout(r,600)); tab(0); await new Promise(r=>setTimeout(r,300)); const k=PL.items.find(i=>i.grp).cn||"Khác"; OPEN.add(k); saveOpen(); renderList(); await new Promise(r=>setTimeout(r,300)); return 1`);
  const ser = await ev(`const h=document.querySelector(".serh"); return h ? h.innerText : ""`);
  shot("10b-the-gop");
  check("Danh sách gộp cùng loạt thành một thẻ (3 vị trí)", /3 vị trí/.test(ser), ser);
  // 1.20: đầu trang một dòng phụ, thẻ gộp nền trắng có số lỗi theo trạng thái
  const ui = await ev(`return {sub: document.getElementById("lSub").textContent, tag: (document.querySelector(".serh .stags")||{}).textContent||"", bg: getComputedStyle(document.querySelector(".serh")).backgroundColor}`);
  check("Đầu trang ghi gói thầu, nhà thầu và đợt", /^Gói 1 · .+▾Đợt /.test(ui.sub), ui);
  check("Thẻ gộp nền trắng, có số lỗi mở ở góc", /3 mở/.test(ui.tag) && ui.bg === "rgba(0, 0, 0, 0)", ui);
  const tr = await ev(`SEL.clear(); PL.items.filter(i=>i.grp).forEach(i=>SEL.add(i.id)); GOP=true; const r=tblRows(selItems()); SEL.clear(); renderList(); return {n:r.length, code:r[0].code, vt:r[0].viTri}`);
  check("Biên bản gộp loạt thành 1 dòng", tr && tr.n === 1 && /3 vị trí/.test(tr.code), tr);
  // 1.19: phụ lục mặt bằng trong biên bản, mỗi lỗi một nhãn, không đè nhau
  const pm = await ev(`SEL.clear(); ITEMS.filter(i=>i.pin).forEach(i=>SEL.add(i.id)); renderList(); X.plans=true; X.photos=false; const a=selItems(); const f=await planFigures(a);
    let ov=0, n=0; f.forEach(g=>{ n+=g.tags.length; g.tags.forEach((t,k)=>g.tags.slice(k+1).forEach(u=>{const A=t.b,B=u.b; if(A.x<B.x+B.w&&B.x<A.x+A.w&&A.y<B.y+B.h&&B.y<A.y+A.h) ov++;})); });
    const pages=async()=>{const L=await pdfLib(); return (await L.getDocument({data:await (await buildPdf(a)).arrayBuffer()}).promise).numPages}; const p1=await pages(); X.plans=false; const p0=await pages(); X.plans=true;
    const x=(await buildXlsx(a)).size; const chip=!document.getElementById("selPl").hidden; SEL.clear(); renderList(); return {pins:a.length, n, ov, figs:f.length, p0, p1, x, chip}`);
  check("Biên bản có trang mặt bằng: đủ từng lỗi, không đè nhau", pm && pm.pins > 0 && pm.n === pm.pins && pm.ov === 0 && pm.p1 === pm.p0 + pm.figs && pm.figs >= 1 && pm.x > 5000, pm);
  check("Thanh chọn có ô Kèm mặt bằng", pm && pm.chip, pm);
  // 11. Bản 1.17: gộp ghim, lọc, dời ghim bằng chạm thật, tổng hợp, khoanh ảnh
  await ev(`openPlan("view"); return 1`); await sleep(3500);
  check("Mặt bằng có thanh lọc, mức phóng và nút Vừa màn hình", await ev(`return !document.getElementById("plFlt").hidden && /%$/.test(document.getElementById("plZ").textContent) && !!document.getElementById("plFit").offsetParent`));
  const clu = await ev(`const a=PL.items.find(i=>i.pin); const f={...a,id:"tmpx",code:"TMP-1",pin:{...a.pin,x:a.pin.x+3,y:a.pin.y+2}}; ITEMS.push(f); drawPins(); const n=document.querySelectorAll("#plPins .pcl").length; const c=document.querySelector("#plPins .pcl"); let card=""; if(c){clusterTap(c); card=document.getElementById("plCard").innerText;} ITEMS=ITEMS.filter(i=>i.id!=="tmpx"); document.getElementById("plFit").click(); document.getElementById("plCard").hidden=true; return {n, card}`);
  check("Hai ghim sát nhau gộp thành vòng số, chạm mở danh sách", clu && clu.n >= 1 && /2 lỗi ở khu vực này/i.test(clu.card), clu);
  const flt = await ev(`document.querySelector('[data-pst="nghiemthu"]').click(); await new Promise(r=>setTimeout(r,300)); const n=document.querySelectorAll("#plPins .pin[data-pin]").length; document.querySelector('[data-pst="all"]').click(); await new Promise(r=>setTimeout(r,300)); return {n, all: document.querySelectorAll("#plPins .pin[data-pin]").length}`);
  check("Lọc ghim theo trạng thái", flt && flt.n < flt.all, flt);
  const pr = await ev(`const e=document.querySelector("#plPins .pin[data-pin] b"); const r=e.getBoundingClientRect(); return [r.left+r.width/2, r.top+r.height/2]`);
  const dx0 = Math.round(pr[0] * gr.dpr), dy0 = Math.round(pr[1] * gr.dpr + offY);
  sh(`adb shell input motionevent DOWN ${dx0} ${dy0}`); await sleep(1100);
  for (let k = 1; k <= 6; k++) { sh(`adb shell input motionevent MOVE ${dx0 + k * 25} ${dy0 + k * 18}`); await sleep(60); }
  sh(`adb shell input motionevent UP ${dx0 + 150} ${dy0 + 108}`); await sleep(800);
  const dcard = await ev(`return document.getElementById("plCard").innerText`);
  shot("11a-doi-ghim");
  check("Giữ ghim rồi kéo (chạm thật): hỏi Lưu vị trí mới", /Lưu vị trí mới/.test(dcard || ""), dcard);
  await ev(`const x=document.getElementById("plDx"); if(x) x.click(); return 1`);
  // 1.18: chạm thật nút lọc giữa thanh sau khi có thông báo, nút Vừa màn hình, vẽ đám mây
  await ev(`toast("Thông báo thử dài để kiểm tra không che nút lọc ở giữa thanh phía trên"); return 1`); await sleep(3200);
  const tapDev = async sel => { const q = await ev(`const e=document.querySelector('${sel}'); let r=e.getBoundingClientRect(); if(r.top<0||r.bottom>innerHeight-64){ e.scrollIntoView({block:"center"}); await new Promise(z=>setTimeout(z,300)); r=e.getBoundingClientRect(); } return [r.left+r.width/2, r.top+r.height/2]`); sh(`adb shell input tap ${Math.round(q[0] * gr.dpr)} ${Math.round(q[1] * gr.dpr + offY)}`); await sleep(700); };
  // 1.27: nhiều mặt bằng chọn bằng nút sổ xuống (chạm thật)
  await ev(`const a=PLANS[0]; PLANS.push(Object.assign({}, a, {id:"tmpPl", name:"Tầng 9 thử"})); renderPlChips(); return 1`); await sleep(400);
  check("Có từ 2 mặt bằng: hiện nút sổ xuống chọn mặt bằng", await ev(`return !document.getElementById("plChips").hidden && !!document.getElementById("plDD")`));
  await tapDev("#plDD"); await sleep(500);
  const pk = await ev(`return document.querySelectorAll(".plpk [data-pl]").length`);
  await tapDev('.plpk [data-pl="tmpPl"]'); await sleep(3500);
  const pk2 = await ev(`return {n: ${pk}, cur: PV.pl.name, dd: document.getElementById("plDD").innerText}`);
  shot("11e-chon-mat-bang");
  check("Chạm thật nút sổ xuống rồi chọn mặt bằng khác", pk2 && pk2.n === 2 && pk2.cur === "Tầng 9 thử" && /Tầng 9 thử/.test(pk2.dd), pk2);
  await ev(`PLANS = PLANS.filter(p=>p.id!=="tmpPl"); localStorage.setItem("pl-plan", PLANS[0].id); await showPlan(PLANS[0]); return 1`); await sleep(1500);
  await tapDev('[data-pst="dasua"]');
  const f1 = await ev(`return PF.st`);
  await tapDev('[data-pst="all"]');
  check("Chạm thật nút Chờ NT sau khi có thông báo", f1 === "dasua", f1);
  await ev(`PV.s*=3; applyPV(); return 1`); await sleep(300);
  await tapDev("#plFit");
  const z = await ev(`return document.getElementById("plZ").textContent`);
  check("Chạm thật nút Vừa màn hình đưa về 100%", z === "100%", z);
  await tapDev("#plCloudB");
  const q0 = await pscr(150, 595 - 400), q1 = await pscr(280, 595 - 330);
  const X0 = Math.round(q0[0] * gr.dpr), Y0 = Math.round(q0[1] * gr.dpr + offY), X1 = Math.round(q1[0] * gr.dpr), Y1 = Math.round(q1[1] * gr.dpr + offY);
  sh(`adb shell input motionevent DOWN ${X0} ${Y0}`); await sleep(150);
  for (let k = 1; k <= 6; k++) { sh(`adb shell input motionevent MOVE ${Math.round(X0 + (X1 - X0) * k / 6)} ${Math.round(Y0 + (Y1 - Y0) * k / 6)}`); await sleep(60); }
  sh(`adb shell input motionevent UP ${X1} ${Y1}`); await sleep(800);
  const cc = await ev(`return {card: document.getElementById("plCard").innerText, cl: !!(PV.pin && PV.pin.cloud), svg: document.querySelectorAll("#plPins .cld").length}`);
  shot("11d-dam-may");
  check("Vẽ đám mây bằng chạm thật: có vùng khoanh và vị trí tự điền", cc && cc.cl && cc.svg >= 1 && /Ghi lỗi cho vùng này/.test(cc.card), cc);
  await ev(`const x=document.getElementById("plX"); if(x) x.click(); return 1`);
  sh("adb shell input keyevent 4"); await sleep(800);
  const sm = await ev(`tab(1); await new Promise(r=>setTimeout(r,500)); const t=document.querySelector("#sBody .today"), o=document.querySelector("#sBody .otk"); return {t: t?t.innerText:"", o: o?o.innerText:"", pc: document.querySelectorAll("#sBody td.pc").length}`);
  shot("11b-tong-hop");
  check("Tổng hợp có ô Hôm nay, Khắc phục đúng hạn, cột Hoàn thành", sm && /lỗi mới ghi/.test(sm.t) && /đúng hạn/i.test(sm.o) && sm.pc >= 2, sm);
  const dr = await ev(`tab(0); const it=PL.items.find(i=>i.before&&i.before.length); if(!it) return {skip:1}; const id=it.before[0]; const b0=(await getPhoto(id)).size; drawPhoto(id); await new Promise(r=>setTimeout(r,1500)); const D=window.__drw; D.add({t:"o",x0:D.W*.3,y0:D.H*.3,x1:D.W*.6,y1:D.H*.6}); D.add({t:"a",x0:D.W*.9,y0:D.H*.9,x1:D.W*.62,y1:D.H*.62}); document.getElementById("dwOk").click(); await new Promise(r=>setTimeout(r,1500)); const b1=await getPhoto(id), o=await getPhoto("o_"+id); return {b0, b1: b1&&b1.size, o: o&&o.size}`);
  shot("11c-khoanh-anh");
  check("Khoanh lỗi trên ảnh: lưu ảnh mới, giữ ảnh gốc", dr && (dr.skip || (dr.b1 && dr.o === dr.b0 && dr.b1 !== dr.b0)), dr);
  // 1.31: công cụ Ô vuông, chạm thật chọn công cụ và kéo chéo trên ảnh
  const rq = await ev(`const it=PL.items.find(i=>i.before&&i.before.length); if(!it) return null; drawPhoto(it.before[0]); await new Promise(r=>setTimeout(r,1500)); const r=document.getElementById("dwCv").getBoundingClientRect(); return [r.left, r.top, r.width, r.height]`);
  if (rq) {
    await tapDev('.drb [data-t="r"]'); await sleep(300);
    const X = f => Math.round((rq[0] + rq[2] * f) * gr.dpr), Y = f => Math.round((rq[1] + rq[3] * f) * gr.dpr + offY);
    sh(`adb shell input motionevent DOWN ${X(.25)} ${Y(.25)}`); await sleep(80);
    for (let k = 1; k <= 6; k++) { sh(`adb shell input motionevent MOVE ${X(.25 + k * .07)} ${Y(.25 + k * .07)}`); await sleep(60); }
    sh(`adb shell input motionevent UP ${X(.67)} ${Y(.67)}`); await sleep(600);
    const rr = await ev(`const s=window.__drw.shapes; const o={n: s.length, t: s.length && s[s.length-1].t, on: document.querySelector('.drb [data-t="r"]').classList.contains("on")}; document.getElementById("dwX").click(); return o`);
    shot("11d-o-vuong");
    check("1.31 Chạm thật công cụ Ô vuông, kéo chéo trên ảnh vẽ được ô vuông", rr && rr.on && rr.n === 1 && rr.t === "r", rr);
    // 1.32: giữ nửa giây trên hình rồi kéo để dời; Lưu đóng ngay
    await ev(`const it=PL.items.find(i=>i.before&&i.before.length); drawPhoto(it.before[0]); await new Promise(r=>setTimeout(r,1500)); const D=window.__drw; D.add({t:"r",x0:D.W*.3,y0:D.H*.3,x1:D.W*.6,y1:D.H*.6}); return 1`);
    sh(`adb shell input motionevent DOWN ${X(.45)} ${Y(.45)}`); await sleep(800);
    for (let k = 1; k <= 6; k++) { sh(`adb shell input motionevent MOVE ${X(.45 - k * .025)} ${Y(.45 - k * .025)}`); await sleep(60); }
    sh(`adb shell input motionevent UP ${X(.3)} ${Y(.3)}`); await sleep(500);
    const mvd = await ev(`const D=window.__drw, s=D.shapes; return {n: s.length, x0: +(s[0].x0/D.W).toFixed(2), y0: +(s[0].y0/D.H).toFixed(2)}`);
    shot("11e-doi-hinh");
    check("1.32 Giữ ngón tay trên hình rồi kéo: hình dời đi, không vẽ thêm hình", mvd && mvd.n === 1 && mvd.x0 < 0.24 && mvd.y0 < 0.24, mvd);
    const sv = await ev(`const t0=performance.now(); document.getElementById("dwOk").click(); await new Promise(r=>setTimeout(r,30)); const v=document.querySelector(".drw"); const hid=!v || getComputedStyle(v).visibility==="hidden"; for(let k=0;k<100&&document.querySelector(".drw");k++) await new Promise(r=>setTimeout(r,50)); return {hid, ms: Math.round(performance.now()-t0)}`);
    check("1.32 Bấm Lưu: màn khoanh đóng ngay, lưu xong dưới 3 giây", sv && sv.hid && sv.ms < 3000, sv);
    // 1.35: chọn hình rồi kéo nút tròn xanh để xoay (chạm thật)
    await ev(`const it=PL.items.find(i=>i.before&&i.before.length); drawPhoto(it.before[0]); await new Promise(r=>setTimeout(r,1500)); const D=window.__drw; D.add({t:"r",x0:D.W*.3,y0:D.H*.4,x1:D.W*.7,y1:D.H*.62}); return 1`);
    sh(`adb shell input motionevent DOWN ${X(.5)} ${Y(.51)}`); await sleep(800); sh(`adb shell input motionevent UP ${X(.5)} ${Y(.51)}`); await sleep(400);
    const hd = await ev(`const D=window.__drw; const h=D.handle(); return h ? {sel: D.sel(), x: h[0]/D.W, y: h[1]/D.H} : {sel: D.sel()}`);
    if (hd && hd.x != null) {
      const cx = .5, cy = .51, R = cy - hd.y;
      sh(`adb shell input motionevent DOWN ${X(hd.x)} ${Y(hd.y)}`); await sleep(80);
      for (let k = 1; k <= 8; k++) { const a = -Math.PI / 2 + k * 0.09; sh(`adb shell input motionevent MOVE ${X(cx + R * Math.cos(a) * rq[3] / rq[2])} ${Y(cy + R * Math.sin(a))}`); await sleep(60); }
      const a = -Math.PI / 2 + 0.72; sh(`adb shell input motionevent UP ${X(cx + R * Math.cos(a) * rq[3] / rq[2])} ${Y(cy + R * Math.sin(a))}`); await sleep(500);
    }
    const ro = await ev(`const D=window.__drw, s=D.shapes; const o={n: s.length, rot: +(s[0].rot||0).toFixed(2)}; document.getElementById("dwX").click(); return o`);
    shot("11f-xoay-hinh");
    check("1.35 Giữ chọn hình, kéo nút tròn xanh: hình xoay, không vẽ thêm hình", hd && hd.sel === 0 && ro && ro.n === 1 && Math.abs(ro.rot) > 0.3, { hd, ro });
  }
  // 1.21: quản lý theo gói thầu — thêm gói và ghi lỗi qua giao diện, dữ liệu tách riêng
  const g2 = await ev(`tab(0); await new Promise(r=>setTimeout(r,500)); const before=ITEMS.length; document.querySelector("#lSub [data-gpick]").click(); await new Promise(r=>setTimeout(r,600)); document.getElementById("gAdd").click(); await new Promise(r=>setTimeout(r,300)); document.getElementById("gTen").value="Gói 2"; document.getElementById("gNT").value="Nhà thầu B"; document.getElementById("gHM").value="HM10, HM11"; document.getElementById("gOk").click(); await new Promise(r=>setTimeout(r,1500)); return {before, n: ITEMS.length, pl: PLANS.length, next: nextCodeG("Kết cấu"), hm: (()=>{document.getElementById("lHm").click(); const sb=[...document.querySelectorAll(".sheetbg")].pop(); const t=sb.textContent; sb.remove(); return t})(), sub: document.getElementById("lSub").textContent}`);
  shot("12a-goi-moi");
  check("Thêm gói thầu: gói mới trống, không thấy lỗi và mặt bằng gói khác, mã từ 001", g2 && g2.before === 5 && g2.n === 0 && g2.pl === 0 && g2.next === "KC-001" && /HM10.*HM11/.test(g2.hm) && /Gói 2 · Nhà thầu B/.test(g2.sub), g2);
  const g2i = await ev(`document.getElementById("btnNew").click(); await new Promise(r=>setTimeout(r,500)); const ban=document.getElementById("fGoi").textContent; document.getElementById("fHM").value="HM11"; document.getElementById("fMoTa").value="Lỗi thử của gói 2"; document.getElementById("fSave").click(); await new Promise(r=>setTimeout(r,1200)); const it=ITEMS[ITEMS.length-1]; back(); await new Promise(r=>setTimeout(r,500)); return {ban, n: ITEMS.length, hm: it && it.hm, goi: it && it.goi === CFG.cur && CFG.cur !== "g1"}`);
  check("Ghi lỗi trong gói 2: báo đang ghi vào gói nào, lỗi thuộc đúng gói", g2i && /Gói 2 · Nhà thầu B/.test(g2i.ban) && g2i.n === 1 && g2i.hm === "HM11" && g2i.goi, g2i);
  const gt = await ev(`tab(1); await new Promise(r=>setTimeout(r,1200)); return {rows: [...document.querySelectorAll("#sAll tr")].map(r=>r.innerText.replace(/\\s+/g," ")), hm: /theo hạng mục/i.test(document.getElementById("sBody").innerText), nhm: new Set(ITEMS.map(i=>i.hm)).size}`);
  shot("12b-tong-hop-goi");
  check("Tổng hợp: bảng tất cả gói thầu; bảng theo hạng mục chỉ khi lỗi ở từ 2 hạng mục", gt && gt.rows.length === 4 && /Tổng dự án/.test(gt.rows[3]) && gt.hm === (gt.nhm >= 2), gt);
  const g1 = await ev(`document.querySelector('#sAll [data-goi="g1"]').click(); await new Promise(r=>setTimeout(r,1500)); tab(0); await new Promise(r=>setTimeout(r,500)); return {n: ITEMS.length, pl: PLANS.length, all: (await rawItems()).length, sub: document.getElementById("lSub").textContent}`);
  check("Chạm dòng Gói 1: trở lại đủ 5 lỗi và mặt bằng của gói", g1 && g1.n === 5 && g1.pl === 1 && g1.all === 6 && /Gói 1 · /.test(g1.sub), g1);
  const hmf = await ev(`const b=document.getElementById("lHm"); const truoc=b.textContent; b.click(); await new Promise(r=>setTimeout(r,300)); document.querySelector('.sheet .gp[data-v="HM09"]').click(); await new Promise(r=>setTimeout(r,300)); const sau=b.textContent, on=b.classList.contains("on"), f=F.hm; b.click(); await new Promise(r=>setTimeout(r,300)); document.querySelector('.sheet .gp[data-v="all"]').click(); await new Promise(r=>setTimeout(r,300)); return {truoc, sau, on, f, lai: b.textContent, chung: Math.abs(b.getBoundingClientRect().top + b.offsetHeight/2 - (document.getElementById("btnSel").getBoundingClientRect().top + document.getElementById("btnSel").offsetHeight/2)) < 4, tran: document.getElementById("btnSel").getBoundingClientRect().right - document.getElementById("lBar").getBoundingClientRect().right, thutu: document.getElementById("lCnt").getBoundingClientRect().left < b.getBoundingClientRect().left && b.getBoundingClientRect().right <= document.getElementById("btnFold").getBoundingClientRect().left, chu: document.getElementById("btnSelT").textContent, hien: !!b.offsetParent}`);
  check("Nút lọc Hạng mục chung dòng, nằm trước Thu gọn: chọn một hạng mục rồi trở lại tất cả", hmf && /Hạng mục/.test(hmf.truoc) && /HM09/.test(hmf.sau) && hmf.on && hmf.f === "HM09" && /Hạng mục/.test(hmf.lai) && hmf.chung && hmf.tran < 1 && hmf.thutu && hmf.hien && hmf.chu === "Tất cả", hmf);
  const jsErr = await ev(`return window.__errs`);
  check("Không có lỗi JavaScript trong suốt bài thử", Array.isArray(jsErr) && jsErr.length === 0, jsErr);
  // 6. Dữ liệu còn sau khi tắt app
  sh(`adb shell am force-stop ${PKG}`); await sleep(1000); await backToApp(); await sleep(4000);
  check("Kết nối lại sau khi mở lại app", await connect());
  const keep = await ev(`return {n: PL.items.length, pl: PL.plans.length, pin: PL.items.filter(i=>i.pin).length, goi: CFG.goiList.length, all: (await rawItems()).length}`);
  check("Dữ liệu còn sau khi tắt mở app (gói 1: 5 lỗi, 1 mặt bằng, 3 ghim; 2 gói, 6 lỗi)", keep && keep.n === 5 && keep.pl === 1 && keep.pin === 3 && keep.goi === 2 && keep.all === 6, keep);
  // 7. Nút quay lại ở màn đầu đưa app xuống nền
  sh("adb shell input keyevent 4"); await sleep(1500);
  check("Quay lại ở màn đầu: app xuống nền", !TOP().includes(PKG), TOP());
  // 8. 1.23: sao lưu tự động ghi file thật, khôi phục lại từ đúng file đó
  await backToApp(); await connect();
  const FSX = `const F=Capacitor.Plugins.Filesystem;`;
  const bk = await ev(`PL.bakSet({files:[]}); const ok=await PL.autoBackup(true); const i=PL.bakInfo(); return {ok, err:i.err, name:(i.files||[]).slice(-1)[0]}`);
  const lsBk = sh("adb shell ls -l /sdcard/Documents/DefectList/");
  check("Sao lưu tự động: file nằm ở Documents/DefectList, không còn file tạm", bk && bk.ok && bk.name && lsBk.includes(bk.name) && !/\.tmp/.test(lsBk), { bk, lsBk });
  const feed = (id, name, type) => `const dt=new DataTransfer(); dt.items.add(new File([data],"${name}",{type:"${type}"})); const inp=document.getElementById("${id}"); inp.files=dt.files; inp.dispatchEvent(new Event("change")); for(let k=0;k<60 && !document.querySelector(".sheet h3");k++) await new Promise(r=>setTimeout(r,250));`;
  const rs = await ev(`${FSX} const data=(await F.readFile({path:"DefectList/"+PL.bakInfo().files.slice(-1)[0], directory:"DOCUMENTS", encoding:"utf8"})).data; const n0=(await rawItems()).length; await delItem(PL.items[0].id); const n1=(await rawItems()).length; ${feed("inBak", "bk.json", "application/json")}
    const hoi=document.querySelector(".sheet").innerText; [...document.querySelectorAll(".sheet .mi")].find(x=>x.textContent==="Khôi phục").click(); await new Promise(r=>setTimeout(r,4000)); return {n0, n1, n2:(await rawItems()).length, pl:PL.plans.length, pin:PL.items.filter(i=>i.pin).length, hoi}`);
  check("Khôi phục từ file sao lưu trên máy: lỗi đã xóa trở lại, đủ mặt bằng và ghim", rs && /BỊ THAY/.test(rs.hoi) && rs.n1 === rs.n0 - 1 && rs.n2 === rs.n0 && rs.pl === 1 && rs.pin === 3, rs);
  const wr = await ev(`${FSX} const b=new Blob([new Uint8Array(2500000).map((_,i)=>i%251)]); await PL.writeNative("thu.bin", b, "CACHE"); const st=await F.stat({path:"thu.bin", directory:"CACHE"}); const s=atob((await F.readFile({path:"thu.bin", directory:"CACHE"})).data); let ok=s.length===b.size; for(let i=0;ok&&i<s.length;i+=4999) ok=s.charCodeAt(i)===i%251; return {size:st.size, ok}`);
  check("Ghi file lớn theo từng phần đúng từng byte", wr && wr.size === 2500000 && wr.ok, wr);
  const da = await ev(`tab(2); await new Promise(r=>setTimeout(r,800)); return {muc: document.querySelectorAll("#pMenu .prow").length, tab: [...document.querySelectorAll("#sProjS .nav button")].map(b=>b.textContent).join()}`);
  shot("13-du-an");
  check("Tab Dự án: đủ 6 mục riêng (có Mẫu biên bản), có tab Cài đặt", da && da.muc === 6 && da.tab === "Danh sách,Tổng hợp,Dự án,Cài đặt", da);
  const sua = await ev(`document.querySelector('[data-open="bb"]').click(); await new Promise(r=>setTimeout(r,400)); const cu=CFG.dot; document.getElementById("pDot").value="Đợt thử"; window.nkBack(); await new Promise(r=>setTimeout(r,400)); const hoi=(document.querySelector(".sheet h3")||{}).textContent; [...document.querySelectorAll(".sheet .mi")].find(x=>x.textContent==="Bỏ thay đổi").click(); await new Promise(r=>setTimeout(r,400)); return {hoi, giu: CFG.dot===cu, menu: !document.getElementById("pMenu").hidden}`);
  check("Sửa trong một mục rồi quay lại: hỏi lưu, bỏ thì giữ giá trị cũ", sua && /Chưa lưu/.test(sua.hoi) && sua.giu && sua.menu, sua);
  // 1.25: ký tay bằng ngón tay (vuốt thật trên màn hình)
  await ev(`tab(2); await new Promise(r=>setTimeout(r,600)); document.querySelector('[data-open="chung"]').click(); await new Promise(r=>setTimeout(r,500)); document.getElementById("sigDraw").click(); return 1`); await sleep(1500);
  const cv = await ev(`const r=document.getElementById("sigCv").getBoundingClientRect(); return [r.left,r.top,r.width,r.height]`);
  const pt = (fx, fy) => [Math.round((cv[0] + cv[2] * fx) * gr.dpr), Math.round((cv[1] + cv[3] * fy) * gr.dpr + offY)];
  for (const [a, b] of [[[0.15, 0.75], [0.35, 0.2]], [[0.35, 0.2], [0.55, 0.8]], [[0.55, 0.8], [0.85, 0.3]]]) { const m = pt(...a), n = pt(...b); sh(`adb shell input swipe ${m[0]} ${m[1]} ${n[0]} ${n[1]} 400`); await sleep(600); }
  shot("13b-ky-tay");
  const sg = await ev(`document.getElementById("sigOk").click(); await new Promise(r=>setTimeout(r,800)); const u=CFG.sig||""; const d=u?await imgSize(u):[0,0]; return {png:u.startsWith("data:image/png"), w:d[0], h:d[1], luu:!!JSON.parse(localStorage.getItem("pl-cfg")).sig}`);
  shot("13c-chu-ky");
  check("Ký tay bằng cách vuốt trên màn hình: lưu được chữ ký", sg && sg.png && sg.luu && sg.w > 150 && sg.h > 50, sg);
  const sb = await ev(`const a=PL.items.slice(0,2); const p1=(await buildPdf(a)).size, x1=(await PL.buildXlsx(a)).size; CFG.sigOn=false; const p0=(await buildPdf(a)).size, x0=(await PL.buildXlsx(a)).size; CFG.sigOn=true; return {pdf:p1-p0, excel:x1-x0}`);
  check("Biên bản PDF và Excel có kèm ảnh chữ ký, tắt thì không", sb && sb.pdf > 1500 && sb.excel > 1500, sb);
  // ảnh chụp chữ ký trên giấy kẻ dòng, nền bóng đổ: app tự tách nền rồi gắn
  const ta = await ev(`const c=document.createElement("canvas"); c.width=1600; c.height=1200; const g=c.getContext("2d"); const gr=g.createLinearGradient(0,0,1600,1200); gr.addColorStop(0,"#ebe8e1"); gr.addColorStop(1,"#a7a49d"); g.fillStyle=gr; g.fillRect(0,0,1600,1200);
    g.strokeStyle="rgba(80,130,200,.45)"; g.lineWidth=3; for(let y=90;y<1200;y+=85){g.beginPath(); g.moveTo(0,y); g.lineTo(1600,y); g.stroke()}
    g.strokeStyle="#1b2f7a"; g.lineWidth=10; g.lineCap="round"; g.beginPath(); g.moveTo(450,620); g.bezierCurveTo(540,380,650,380,620,580); g.bezierCurveTo(600,770,750,410,830,540); g.bezierCurveTo(900,660,950,490,1030,550); g.lineTo(1150,480); g.stroke();
    const bl=await new Promise(res=>c.toBlob(res,"image/jpeg",0.88)); const cu=CFG.sig; const dt=new DataTransfer(); dt.items.add(new File([bl],"ky.jpg",{type:"image/jpeg"})); const inp=document.getElementById("inSig"); const t0=Date.now(); inp.files=dt.files; inp.dispatchEvent(new Event("change"));
    for(let k=0;k<80 && !document.getElementById("sigPv");k++) await new Promise(r=>setTimeout(r,250)); const ms=Date.now()-t0; await new Promise(r=>setTimeout(r,800)); return {co: !!document.getElementById("sigPv"), chua: CFG.sig===cu, ms}`);
  shot("13d-tach-nen");
  const tb = await ev(`const cu=CFG.sig; document.getElementById("sigUse").click(); await new Promise(r=>setTimeout(r,800)); const d=await imgSize(CFG.sig); return {moi: CFG.sig!==cu, w:d[0], h:d[1]}`);
  check("Nạp ảnh chữ ký: tự tách nền, cho xem rồi mới gắn", ta && ta.co && ta.chua && tb && tb.moi && tb.w > 300 && tb.w / tb.h > 1.6 && tb.w / tb.h < 3.4, { ta, tb });
  await ev(`document.getElementById("sigPick").click(); return 1`); await sleep(3000);
  const tSig = TOP();
  check("Chọn ảnh chữ ký mở trình chọn ảnh, bong bóng không che", !tSig.includes(PKG) && !overlay(), tSig);
  sh("adb shell input keyevent 4"); await sleep(2000);
  if (!TOP().includes(PKG)) await backToApp();
  await connect();
  await ev(`tab(3); await new Promise(r=>setTimeout(r,800)); return 1`); await sleep(800);
  shot("14-sao-luu");
  await ev(`document.getElementById("pBackup").click(); return 1`); await sleep(4000);
  const tShare = TOP(); shot("14b-gui-sao-luu");
  check("Bấm Sao lưu mở bảng chia sẻ file", !tShare.includes(PKG), tShare);
  sh("adb shell input keyevent 4"); await sleep(2000);
  if (!TOP().includes(PKG)) await backToApp();
  await connect();
  const bs = await ev(`tab(3); await new Promise(r=>setTimeout(r,800)); return document.getElementById("bakSend").innerText`);
  check("Đóng bảng chia sẻ không chọn gì: app không ghi là đã gửi", /Chưa sao lưu ra ngoài/.test(bs || ""), bs);
  // 9. Thay bản vẽ giữ ghim
  const ghim = `PL.items.filter(i=>i.pin).sort((a,b)=>a.code.localeCompare(b.code)).map(i=>PL.planLoc(PL.plans.find(p=>p.id===i.pin.plan),i.pin.x,i.pin.y))`;
  const g0 = await ev(`return {loc:${ghim}, x:PL.items.filter(i=>i.pin).map(i=>i.pin.x)}`);
  await ev(`tab(2); await new Promise(r=>setTimeout(r,800)); document.querySelector('[data-open="mb"]').click(); await new Promise(r=>setTimeout(r,500)); const b=document.querySelector("#pPlans [data-prep]"); b.scrollIntoView({block:"center"}); b.click(); return 1`); await sleep(3000);
  const tPick = TOP();
  check("Chọn file bản vẽ: bong bóng không che trình chọn file", !tPick.includes(PKG) && !overlay(), tPick);
  sh("adb shell input keyevent 4"); await sleep(2000);
  if (!TOP().includes(PKG)) await backToApp();
  await connect();
  const th = await ev(`const d=new window.jspdf.jsPDF({orientation:"landscape",unit:"pt",format:"a4"}); d.setLineWidth(0.6); const tx=x=>x*0.85+60, ty=y=>y*0.85+35;
    Object.entries({A:120,B:320,C:520}).forEach(([n,x])=>{d.line(tx(x),ty(90),tx(x),ty(510)); d.setFontSize(14); d.text(n,tx(x),ty(80),{align:"center"}); d.text(n,tx(x),ty(530),{align:"center"});});
    Object.entries({"1":120,"2":300,"3":480}).forEach(([n,y])=>{d.line(tx(90),ty(y),tx(560),ty(y)); d.setFontSize(14); d.text(n,tx(70),ty(y+5),{align:"center"}); d.text(n,tx(580),ty(y+5),{align:"center"});});
    d.setFontSize(6); d.text("DX2(30x60)",tx(395),ty(297)); d.text("DX1(30x60)",tx(195),ty(117));
    const data=d.output("blob"); ${feed("inPlan", "mat-bang-moi.pdf", "application/pdf")}
    const hoi=document.querySelector(".sheet").innerText; return {hoi}`);
  shot("15-thay-ban-ve");
  const th2 = await ev(`[...document.querySelectorAll(".sheet .mi")].find(x=>x.textContent==="Thay bản vẽ").click(); await new Promise(r=>setTimeout(r,3000)); return {loc:${ghim}, x:PL.items.filter(i=>i.pin).map(i=>i.pin.x), pl:PL.plans.length, f:PL.plans[0].file}`);
  check("Thay bản vẽ (dời và co lại): ghim đi theo lưới trục, vị trí giữ nguyên", th && /Khớp theo 6 trục/.test(th.hoi) && th2 && th2.pl === 1 && th2.f === "mat-bang-moi.pdf" && JSON.stringify(th2.loc) === JSON.stringify(g0.loc) && JSON.stringify(th2.x) !== JSON.stringify(g0.x), { hoi: th && th.hoi, truoc: g0, sau: th2 });
  // 10. Thử tải: 150 lỗi, 300 ảnh khác nhau
  const pid0 = sh(`adb shell pidof ${PKG}`);
  await ev(`tab(0); const c=document.createElement("canvas"); c.width=1600; c.height=1200; const g=c.getContext("2d"); window.__pool=[]; let r=7; const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
    for(let n=0;n<3;n++){ g.fillStyle="hsl("+n*110+",35%,50%)"; g.fillRect(0,0,1600,1200); for(let i=0;i<2500;i++){ g.strokeStyle="rgb("+(rnd()*255|0)+","+(rnd()*255|0)+","+(rnd()*255|0)+")"; g.lineWidth=1+rnd()*5; g.beginPath(); const x=rnd()*1600,y=rnd()*1200; g.moveTo(x,y); g.lineTo(x+rnd()*120-60,y+rnd()*120-60); g.stroke(); }
      __pool.push(await new Promise(res=>c.toBlob(res,"image/jpeg",0.85))); }
    window.__uniq=(bl,t)=>new Blob([bl.slice(0,2), new Uint8Array([255,254,0,t.length+2]), t, bl.slice(2)],{type:"image/jpeg"}); return __pool.map(b=>b.size)`);
  for (let from = 0; from < 150; from += 25) await ev(`for(let k=${from};k<${from + 25};k++){ await putPhoto("tb"+k,__uniq(__pool[k%3],"tb"+k)); await putPhoto("ta"+k,__uniq(__pool[(k+1)%3],"ta"+k));
      await putItem({id:"t"+k,code:"TT-"+String(k+1).padStart(3,"0"),hm:"HM08",cn:"Khác",mucDo:"Nhẹ",moTa:"Thử tải "+(k+1),viTri:"Tầng 2",yeuCau:"",dv:"Nhà thầu thi công",han:"2026-12-30",status:"nghiemthu",before:["tb"+k],after:["ta"+k],created:100+k,dot:"Đợt 1",hist:[]}); } return 1`);
  const big = await ev(`ITEMS=await allItems(); renderList(); document.querySelectorAll("#sList .gck").length; await new Promise(r=>setTimeout(r,2000)); return {n:ITEMS.length}`);
  check("Thử tải: nạp 150 lỗi, 300 ảnh, danh sách vẫn chạy", big && big.n >= 155 && sh(`adb shell pidof ${PKG}`) === pid0, big);
  const chay = async (code, sec) => {
    await ev(`window.__st=null; (async()=>{ try { const t=Date.now(); const r=await (async()=>{ ${code} })(); window.__st=Object.assign({giay:Math.round((Date.now()-t)/1000)}, r); } catch(e) { window.__st={err:String(e && e.message || e)}; } })(); return 1`);
    for (let k = 0; k < sec / 3; k++) { await sleep(3000); const st = await ev(`return window.__st`); if (st && !st.error) return st; }
    return { err: "quá giờ" };
  };
  const xp = await chay(`X.photos=true; X.plans=false; const bl=await buildPdf(ITEMS); const f={name:"thu-tai.pdf",blob:bl,kind:"pdf",type:"application/pdf"}; X.last=f; await openPreview(f, ITEMS); await new Promise(r=>setTimeout(r,4000));
    await PL.writeNative(f.name, bl, "CACHE"); const st=await Capacitor.Plugins.Filesystem.stat({path:f.name, directory:"CACHE"}); return {mb:+(bl.size/1e6).toFixed(1), ghi:st.size===bl.size, trang:document.querySelectorAll("#pvBody .pvp").length, ve:document.querySelectorAll("#pvBody canvas").length}`, 300);
  shot("16-xem-truoc-nhieu-anh");
  check("Thử tải: biên bản PDF 300 ảnh lập, xem trước và ghi file được, app không văng", xp && !xp.err && xp.ghi && xp.trang > 60 && xp.ve >= 1 && xp.ve <= 8 && sh(`adb shell pidof ${PKG}`) === pid0, xp);
  const xb = await chay(`PL.bakSet({files:[]}); const ok=await PL.autoBackup(true); const i=PL.bakInfo(); const st=await Capacitor.Plugins.Filesystem.stat({path:"DefectList/"+i.files.slice(-1)[0], directory:"DOCUMENTS"}); return {ok, mb:Math.round(st.size/1e6), loi:i.err}`, 240);
  check("Thử tải: sao lưu 300 ảnh xong, app không văng", xb && xb.ok && xb.mb > 40 && sh(`adb shell pidof ${PKG}`) === pid0, xb);
  // 1.28: chuyển lỗi sang gói khác (chạm thật nút Chuyển gói), rồi chuyển về từ màn chi tiết
  const mv0 = await ev(`tab(0); await new Promise(r=>setTimeout(r,400)); SEL.clear(); const it=ITEMS.find(i=>i.pin)||ITEMS[0]; SEL.add(it.id); renderList(); await new Promise(r=>setTimeout(r,400)); return {id: it.id, g: gOf(it), n: CFG.goiList.length, vis: !document.getElementById("selMv").hidden, p: JSON.stringify(it.pin||null)}`);
  await tapDev("#selMv"); await sleep(600);
  await tapDev(".sheet .mi"); await sleep(1500);
  const mv1 = await ev(`const r=(await rawItems()).find(i=>i.id==="${mv0.id}"); return {g: r && gOf(r), inList: ITEMS.some(i=>i.id==="${mv0.id}"), h: r && (r.hist||[]).slice(-1)[0].a}`);
  check("Chạm thật Chuyển gói: lỗi sang gói khác, có ghi lịch sử", mv0 && mv0.vis && mv0.n >= 2 && mv1 && mv1.g !== mv0.g && !mv1.inList && /^Chuyển từ/.test(mv1.h || ""), { mv0, mv1 });
  const dt = await ev(`await switchGoi("${mv1.g}"); await new Promise(r=>setTimeout(r,800)); openDetail("${mv0.id}"); await new Promise(r=>setTimeout(r,800)); const t=document.getElementById("dBody").textContent; const o={btn: !!document.getElementById("dMove"), line: /Chuyển từ/.test(t)}; back(); await new Promise(r=>setTimeout(r,500)); tab(0); SEL.clear(); SEL.add("${mv0.id}"); renderList(); await new Promise(r=>setTimeout(r,400)); return o`);
  check("1.28.1: màn chi tiết không còn nút Chuyển gói và dòng Chuyển từ", dt && !dt.btn && !dt.line, dt);
  await tapDev("#selMv"); await sleep(600); await tapDev(".sheet .mi"); await sleep(1500);
  const mv2 = await ev(`const r=(await rawItems()).find(i=>i.id==="${mv0.id}"); return {g: r && gOf(r), cur, p: JSON.stringify(r && r.pin || null)}`);
  shot("16b-chuyen-goi");
  check("Chuyển về gói cũ bằng thanh chọn, giữ nguyên ghim mặt bằng", mv2 && mv2.g === mv0.g && mv2.cur === "sList" && mv2.p === mv0.p, { mv0, mv2 });
  await ev(`await switchGoi("${mv0.g}"); await new Promise(r=>setTimeout(r,800)); return 1`);
  // 1.30: Sửa thông tin có ảnh TRƯỚC và SAU, thêm/xóa tùy ý
  const e30 = await ev(`tab(0); const it=ITEMS.find(i=>(i.before||[]).length); if(!it) return null; openForm(it); await new Promise(r=>setTimeout(r,700)); return {id: it.id, b: it.before.length, a: (it.after||[]).length, sau: !document.getElementById("fAfterW").hidden}`);
  check("1.30 Màn Sửa thông tin có khu ảnh SAU", e30 && e30.sau, e30);
  if (e30) {
    await ev(addPhoto("#fAddA", "#6a8f5a"));
    await tapDev('#fPhotos [data-x]'); await sleep(600);
    await ev(`document.getElementById("fSave").click(); await new Promise(r=>setTimeout(r,1500)); return 1`);
    const e31 = await ev(`const it=ITEMS.find(i=>i.id==="${e30.id}"); return {b: (it.before||[]).length, a: (it.after||[]).length}`);
    shot("21-sua-anh-truoc-sau");
    check("1.30 Thêm ảnh SAU và chạm thật xóa ảnh TRƯỚC trong Sửa thông tin, lưu đúng", e31 && e31.a === e30.a + 1 && e31.b === e30.b - 1, { e30, e31 });
    await ev(`if (cur !== "sList") back(); await new Promise(r=>setTimeout(r,300)); tab(0); return 1`);
  }
  // 1.33: lỗi chưa ghim có nút Ghim trên mặt bằng, chạm thật ghim rồi lưu luôn
  const g33 = await ev(`tab(0); const it=ITEMS.find(i=>!i.pin); if(!it || !PLANS.length) return null; openDetail(it.id); await new Promise(r=>setTimeout(r,700)); const b=document.getElementById("dPinNow"); if(b) b.scrollIntoView({block:"center"}); await new Promise(r=>setTimeout(r,300)); return {id: it.id, btn: !!b}`);
  check("1.33 Lỗi chưa ghim: màn chi tiết có nút Ghim trên mặt bằng", g33 && g33.btn, g33);
  if (g33 && g33.btn) {
    await tapDev("#dPinNow"); await sleep(3500);
    const pv = await ev(`const r=document.getElementById("plView").getBoundingClientRect(); return [r.left+r.width*.45, r.top+r.height*.45]`);
    sh(`adb shell input tap ${Math.round(pv[0] * gr.dpr)} ${Math.round(pv[1] * gr.dpr + offY)}`); await sleep(1000);
    await tapDev("#plUse"); await sleep(1200);
    const g34 = await ev(`const it=ITEMS.find(i=>i.id==="${g33.id}"); return {pin: !!it.pin, cur, see: !!document.getElementById("dSeePl")}`);
    shot("22-ghim-ngay");
    check("1.33 Chạm thật Ghim trên mặt bằng → Dùng vị trí này: lỗi có ghim, về màn chi tiết", g34 && g34.pin && g34.cur === "sDetail" && g34.see, g34);
    await ev(`back(); await new Promise(r=>setTimeout(r,300)); tab(0); return 1`);
  }
  // 1.29: ô Quá hạn, Chưa đạt có lý do, hạn nhanh, biên bản nghiệm thu, tổng hợp PDF, nhắc hạn
  await ev(`tab(0); SEL.clear(); F.st="all"; renderList(); await new Promise(r=>setTimeout(r,400)); return 1`);
  await tapDev('#lStats [data-st="late"]'); await sleep(700);
  const z29q1 = await ev(`return {st: F.st, n: [...document.querySelectorAll("#lItems .card[data-id]")].length, late: ITEMS.filter(isLate).length, chips: document.getElementById("lChips").hidden}`);
  check("1.29 Chạm thật ô Quá hạn: lọc lỗi quá hạn, bỏ hàng nút lọc", z29q1 && z29q1.st === "late" && z29q1.chips, z29q1);
  await ev(`F.st="all"; renderList(); return 1`);
  const z29k29 = await ev(`const it=ITEMS.find(i=>i.status==="mo"); await setStatus(it,"dasua","Nhà thầu báo đã khắc phục"); openDetail(it.id); await new Promise(r=>setTimeout(r,600)); return it.id`);
  await tapDev("#aRe"); await sleep(700);
  await tapDev('[data-ko="Chưa khắc phục hết"]'); await sleep(300);
  await tapDev("#koOk"); await sleep(1200);
  const z29k1 = await ev(`const it=ITEMS.find(i=>i.id==="${z29k29}"); const h=(it.hist||[]).slice(-1)[0]; return {st: it.status, ly: it.lyDo, hly: h && h.ly, ui: /Lý do: Chưa khắc phục hết/.test(document.getElementById("dBody").textContent), bb: stLine(it)}`);
  shot("17-chua-dat-ly-do");
  check("1.29 Chạm thật Chưa đạt: ghi lý do, mở lại, hiện trong lịch sử và biên bản", z29k1 && z29k1.st === "mo" && z29k1.ly === "Chưa khắc phục hết" && z29k1.hly === z29k1.ly && z29k1.ui && /chưa đạt: Chưa khắc phục hết/.test(z29k1.bb), z29k1);
  await ev(`back(); await new Promise(r=>setTimeout(r,300)); openForm(); await new Promise(r=>setTimeout(r,600)); return 1`);
  await tapDev('#fHanQ [data-d="7"]'); await sleep(400);
  const z29hq = await ev(`const v=document.getElementById("fHan").value; const e=iso(new Date(Date.now()+7*864e5)); back(); await new Promise(r=>setTimeout(r,300)); document.querySelectorAll(".sheetbg").forEach(x=>x.remove()); return {v, e}`);
  check("1.29 Chạm thật nút +7: hạn xử lý = hôm nay + 7 ngày", z29hq && z29hq.v === z29hq.e, z29hq);
  await ev(`document.querySelectorAll(".sheetbg").forEach(x=>x.remove()); if (cur !== "sList") { tab(0); } const a=ITEMS.filter(i=>i.status==="mo").slice(0,2); for (const it of a) { await setStatus(it,"dasua","Nhà thầu báo đã khắc phục"); await setStatus(it,"nghiemthu","Kiểm tra, nghiệm thu đạt"); } tab(0); SEL.clear(); ITEMS.slice(0,6).forEach(i=>SEL.add(i.id)); a.forEach(i=>SEL.add(i.id)); renderList(); await new Promise(r=>setTimeout(r,500)); return 1`);
  await tapDev("#exPdf"); await sleep(900);
  const z29bk = await ev(`return [...document.querySelectorAll(".sheet .mi")].map(b=>b.textContent)`);
  check("1.29 Xuất khi có lỗi đã NT: hỏi chọn loại biên bản", z29bk && z29bk.length === 2 && /nghiệm thu khắc phục/.test(z29bk[1]), z29bk);
  await tapDev(".sheet .mi:nth-of-type(2)"); await sleep(900);
  const z29w = await ev(`const h=document.querySelector(".sheet h3"); const t=h ? h.textContent : ""; if (/chưa ghim mặt bằng/.test(t)) document.querySelector(".sheet .mi").click(); return t`);
  check("1.33 Xuất khi có lỗi chưa ghim: báo trước số lỗi chưa ghim mặt bằng", /\d+\/\d+ lỗi chưa ghim mặt bằng/.test(z29w || ""), z29w);
  await sleep(8000);
  const z29nt = await ev(`return {n: document.getElementById("fsName").textContent, s: document.getElementById("fsSt").textContent, cur}`);
  for (let k = 0; k < 20 && !(await ev(`return document.querySelectorAll("#pvBody .pvp canvas").length`)); k++) await sleep(1000);
  shot("18-bien-ban-nghiem-thu");
  // 1.35: bảng thống kê tổng lỗi và lỗi từng nhóm trong biên bản PDF và Excel
  const z35 = await ev(`const a=PL.items.slice(0, 6); const S=statRows(a); const L=await pdfLib(); const d=await L.getDocument({data:await (await buildPdf(a)).arrayBuffer()}).promise; let t=""; for(let k=1;k<=d.numPages;k++){ t+=(await (await d.getPage(k)).getTextContent()).items.map(x=>x.str).join(" ")+" "; }
    const wb=new ExcelJS.Workbook(); await wb.xlsx.load(await (await buildXlsx(a)).arrayBuffer()); const ws=wb.getWorksheet("Danh mục tồn tại"); let xr=0, xt=null; ws.eachRow((r,n)=>{ if(String(r.getCell(1).value||"").indexOf("Thống kê tồn tại")===0) xr=n; if(r.getCell(1).value==="Tổng cộng") xt=r.getCell(3).value; });
    return {n: a.length, tot: S.tot[2], groups: S.rows.length, pdf: /Thống kê tồn tại/.test(t) && /Tổng cộng/.test(t), xr, xt}`);
  check("1.35 Biên bản có bảng Thống kê tồn tại theo nhóm + Tổng cộng (PDF và Excel)", z35 && z35.tot === z35.n && z35.groups >= 1 && z35.pdf && z35.xr > 0 && z35.xt === z35.n, z35);
  // 1.36: nạp mẫu biên bản riêng (Excel và PDF), xuất theo mẫu
  const z36 = await ev(`const wb=new ExcelJS.Workbook(), ws=wb.addWorksheet("BB"); ws.columns=[6,24,30,14,22,16].map(w=>({width:w})); const B={top:{style:"thin"},left:{style:"thin"},bottom:{style:"thin"},right:{style:"thin"}};
    ws.mergeCells("A1:F1"); ws.getCell("A1").value="BIÊN BẢN KIỂM TRA HIỆN TRƯỜNG"; ws.getCell("A2").value="Số: ......."; ws.mergeCells("D2:F2"); ws.getCell("D2").value="Đà Nẵng, ngày ..... tháng ..... năm 20...";
    ws.mergeCells("A4:B4"); ws.getCell("A4").value="Công trình:"; ws.mergeCells("C4:F4");
    ["STT","Vị trí","Mô tả tồn tại","Thời hạn khắc phục","Biện pháp khắc phục","Đơn vị thực hiện"].forEach((h,k)=>{const c=ws.getCell(6,k+1); c.value=h; c.border=B;});
    for(let r=7;r<=8;r++) for(let c=1;c<=6;c++) ws.getCell(r,c).border=B;
    ws.getCell("A10").value="Kết luận:"; ws.mergeCells("B10:F10"); ws.mergeCells("A12:C12"); ws.getCell("A12").value="ĐẠI DIỆN CHỦ ĐẦU TƯ"; ws.mergeCells("D12:F12"); ws.getCell("D12").value="ĐẠI DIỆN NHÀ THẦU";
    const buf=await wb.xlsx.writeBuffer(); await tplLoadFile(new File([buf],"mau-thu.xlsx")); const T=TPL(); return T && T.scan ? {cols: Object.keys(T.scan.cols).length, cells: T.scan.cells.map(c=>c.k), data: T.scan.data, blanks: T.scan.blanks} : {none:1}`);
  check("1.36 Nạp mẫu Excel: nhận ra bảng (≥5 cột) và ô Công trình, ngày, số, kết luận", z36 && z36.cols >= 5 && ["du_an","ngay","so","ket_luan"].every(k => z36.cells.includes(k)) && z36.data === 7 && z36.blanks === 2, z36);
  await ev(`tab(2); openSec(""); await new Promise(r=>setTimeout(r,300)); return 1`);
  await tapDev('[data-open="tpl"]'); await sleep(700);
  const z36u = await ev(`return {sec: PSEC, txt: (document.getElementById("pTpl")||{}).innerText||""}`);
  shot("16a-mau-bien-ban");
  check("1.36 Chạm thật mục Mẫu biên bản ở tab Dự án: hiện các cột của mẫu", z36u && z36u.sec === "tpl" && /Cột C/.test(z36u.txt) && /mau-thu\.xlsx/.test(z36u.txt), { sec: z36u && z36u.sec, len: z36u && z36u.txt.length });
  const z36x = await ev(`const a=PL.items.slice(0,4); TPLUSE=true; BBK="kt"; X.photos=false; X.plans=false; const bl=await buildXlsx(a); const pb=await buildPdf(a); TPLUSE=false;
    const wb=new ExcelJS.Workbook(); await wb.xlsx.load(await bl.arrayBuffer()); const ws=wb.worksheets[0]; const tr=tblRows(a);
    return {n: tr.length, mo: ws.getCell(7,3).value === tr[0].moTa, last: ws.getCell(6+tr.length,3).value === tr[tr.length-1].moTa, ct: ws.getCell("C4").value, kl: String(ws.getCell(8+Math.max(0,tr.length-2)+2,2).value||"").slice(0,20), ky: ws.getCell(12+Math.max(0,tr.length-2),1).value, merges: (ws.model.merges||[]).length, pdf: pb.size}`);
  check("1.36 Xuất Excel theo mẫu: lỗi vào đúng cột, tự thêm hàng, giữ ô gộp phần ký; PDF theo mẫu dựng được", z36x && z36x.mo && z36x.last && z36x.ct && /ĐẠI DIỆN CHỦ ĐẦU TƯ/.test(z36x.ky || "") && z36x.kl && z36x.merges >= 6 && z36x.pdf > 3000, z36x);
  const z36p = await ev(`const F=await loadFonts(); const d=new window.jspdf.jsPDF({unit:"pt",format:"a4"}); [["n","normal","R"],["b","bold","B"]].forEach(([k,st,f])=>{d.addFileToVFS("LS-"+f+".ttf",F[k]); d.addFont("LS-"+f+".ttf","LS",st);});
    d.setFont("LS","bold"); d.setFontSize(14); d.text("BIÊN BẢN KIỂM TRA HIỆN TRƯỜNG",297,80,{align:"center"}); d.setFont("LS","normal"); d.setFontSize(11); d.text("Công trình:",50,120);
    [["STT",55],["Vị trí",95],["Mô tả tồn tại",200],["Thời hạn khắc phục",330],["Đơn vị thực hiện",450]].forEach(([t,x])=>d.text(t,x,160)); d.text("1",58,185); d.text("Cũ",95,185);
    d.text("Kết luận:",50,240); d.setFont("LS","bold"); d.text("ĐẠI DIỆN CHỦ ĐẦU TƯ",80,280); d.text("ĐẠI DIỆN NHÀ THẦU",380,280);
    await tplLoadFile(new File([d.output("blob")],"mau-thu.pdf")); const T=TPL(); const r = T && T.scan ? {kind: T.kind, cols: Object.keys(T.scan.cols).length} : {none:1};
    delete CFG.tpls[CFG.cur]; saveCfg(); return r`);
  check("1.36 Nạp mẫu PDF: dựng lại mẫu, nhận ra ≥4 cột", z36p && z36p.kind === "pdf" && z36p.cols >= 4, z36p);
  // 1.37: mẫu biên bản Word (.docx): nạp, điền ô thông tin, chèn bảng tồn tại, xuất Word + PDF
  // 1.37.1: đọc trục mặt bằng không bị nhãn lạc cùng cỡ chữ (số 10, chữ D) làm lệch
  const z371 = await ev(`const T=[], mk=(s,cx,cy)=>T.push({s,x:cx,y:cy,ux:1,uy:0,w:6,sz:8,cx,cy});
    for(let n=1;n<=10;n++){ mk(String(n),100*n,900); mk(String(n),100*n,100); } "ABCDEF".split("").forEach((c,k)=>{ mk(c,40,200+120*k); mk(c,1060,200+120*k); }); mk("10",130,500); mk("D",560,520); mk("D",580,540);
    const a=analyzeText(T), pl={ax:a.ax,bm:[],rm:[],name:"T"}; const v=a.ax.filter(x=>x.k==="v"), h=a.ax.filter(x=>x.k==="h");
    return {nv:v.length, nh:h.length, v10:(v.find(x=>x.n==="10")||{}).p, loc:planLoc(pl,550,500), loc2:planLoc(pl,420,700)}`);
  check("1.37.1 Đọc trục: nhãn lạc (số 10, chữ D) không làm lệch; ghim giữa trục 5-6 ra (C-D)/(5-6), không ra (10-D)", z371 && z371.nv === 10 && z371.nh === 6 && z371.v10 === 1000 && /\(C-D\)\/\(5-6\)/.test(z371.loc) && /\(E-F\)\/\(4-5\)/.test(z371.loc2), z371);
  // 1.37.2: bản vẽ mỗi nhãn trục chỉ xuất hiện một lần (số ở hàng trên, chữ ở cột trái) và có hai lưới trục (hai tòa nhà)
  const z372 = await ev(`const T=[], mk=(s,cx,cy)=>T.push({s,x:cx,y:cy,ux:1,uy:0,w:6,sz:5.75,cx,cy});
    for(let n=1;n<=9;n++) mk(String(n),50+52*n,103); mk("10",576,103); mk("11",704,103); "ABCDEFG".split("").forEach((c,k)=>mk(c,52,155+52*k)); ["A1","B1","C1","D1","E1","F1","G1","H1"].forEach((c,k)=>mk(c,750,175+36*k));
    const a=analyzeText(T), pl={ax:a.ax,bm:[],rm:[],name:"T"}; return {n:a.ax.length, l1:planLoc(pl,330,335), l2:planLoc(pl,640,265)}`);
  check("1.37.2 Đọc trục khi nhãn chỉ có một lần và có hai lưới trục: tòa trái ra (D-E)/(5-6), tòa phải ra (C1-D1)", z372 && z372.n === 11 + 7 + 8 && /\(D-E\)\/\(5-6\)/.test(z372.l1) && /\(C1-D1\)/.test(z372.l2), z372);
  const z37 = await ev(`const Z=await jszip(), z=new Z(); const W='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    const P=(t,b)=>'<w:p><w:r>'+(b?'<w:rPr><w:b/></w:rPr>':'')+'<w:t xml:space="preserve">'+t+'</w:t></w:r></w:p>';
    z.file("[Content_Types].xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    z.file("_rels/.rels",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file("word/document.xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document '+W+'><w:body>'+P("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM",1)+P("Đà Nẵng, ngày ...... tháng ...... năm 20...")+P("BIÊN BẢN SỐ: ..........",1)+P("Công trình:",1)+P("Hạng mục: ........")+P("1. Đối tượng nghiệm thu:",1)+P("2. Về chất lượng công việc:",1)+P("..........")+P("3. Kết luận:",1)+
      '<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="4500"/><w:gridCol w:w="4500"/></w:tblGrid><w:tr><w:tc>'+P("CHỦ ĐẦU TƯ",1)+'</w:tc><w:tc>'+P("NHÀ THẦU",1)+'</w:tc></w:tr></w:tbl><w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1418"/></w:sectPr></w:body></w:document>');
    const blob=await z.generateAsync({type:"blob"}); await tplLoadFile(new File([blob],"mau-thu.docx")); const T=TPL();
    return T ? {kind: T.kind, f: T.scan.fields.map(x=>x.k), an: T.scan.anchor, tb: !!T.scan.table} : {none:1}`);
  check("1.37 Nạp mẫu Word .docx: nhận ra số, ngày, công trình, hạng mục, đối tượng, kết luận và chỗ chèn bảng", z37 && z37.kind === "docx" && ["so","ngay","du_an","hang_muc","doi_tuong","ket_luan"].every(k => z37.f.includes(k)) && /chất lượng/.test(z37.an) && !z37.tb, z37);
  const z37x = await ev(`const a=PL.items.slice(0,4); TPLUSE=true; BBK="kt"; X.photos=true; X.plans=false; const bl=await buildTplDocx(a); const pb=await buildPdf(a); TPLUSE=false; X.photos=false;
    const z=await (await jszip()).loadAsync(await bl.arrayBuffer()); const x=await z.file("word/document.xml").async("string"); const d=new DOMParser().parseFromString(x,"application/xml");
    const tb=[...d.getElementsByTagNameNS(WN,"tbl")]; const t=[...d.getElementsByTagNameNS(WN,"t")].map(e=>e.textContent).join("");
    return {ok: !d.getElementsByTagName("parsererror").length, rows: tb[0] ? tb[0].getElementsByTagNameNS(WN,"tr").length : 0, n: tblRows(a).length, first: tb[0] && /Nội dung tồn tại/.test(tb[0].textContent),
      ct: /Công trình: \\S/.test(t), so: /SỐ: \\d{6}/.test(t), ngay: /ngày \\d{2} tháng \\d{2} năm \\d{4}/.test(t), ky: /CHỦ ĐẦU TƯ/.test(t), pdf: pb.size, size: bl.size}`);
  check("1.37 Xuất Word theo mẫu: file hợp lệ, bảng tồn tại đủ hàng, điền số/ngày/công trình, giữ phần ký; PDF cùng bố cục dựng được", z37x && z37x.ok && z37x.first && z37x.rows === z37x.n + 1 && z37x.ct && z37x.so && z37x.ngay && z37x.ky && z37x.pdf > 3000, z37x);
  await ev(`back(); await new Promise(r=>setTimeout(r,300)); document.querySelectorAll(".sheetbg").forEach(x=>x.remove()); tab(0); SEL.clear(); ITEMS.filter(i=>i.status!=="nghiemthu").slice(0,3).forEach(i=>SEL.add(i.id)); renderList(); await new Promise(r=>setTimeout(r,600)); return 1`);
  const z37b = await ev(`return document.getElementById("exXlsx").textContent`);
  await tapDev("#exXlsx"); await sleep(900);
  let z37s = "";
  for (let k = 0; k < 4; k++) { const h = await ev(`const h=document.querySelector(".sheet h3"); return h ? h.textContent : ""`); if (!h) break; z37s += h + "|";
    if (/Mẫu biên bản/.test(h)) await tapDev(".sheet .mi"); else await ev(`document.querySelector(".sheet .mi").click(); return 1`); await sleep(900); }
  for (let k = 0; k < 15 && !(await ev(`return cur === "sPrev" && /\\.docx$/.test(document.getElementById("fsName").textContent)`)); k++) await sleep(1000);
  for (let k = 0; k < 15 && !(await ev(`return document.querySelectorAll("#pvBody .pvp canvas").length`)); k++) await sleep(1000);
  const z37e = await ev(`return {n: document.getElementById("fsName").textContent, ic: document.getElementById("pvIc").textContent, cur, pg: document.querySelectorAll("#pvBody .pvp").length}`);
  shot("16b-xuat-word-theo-mau");
  check("1.37 Chạm thật Xuất Word: hỏi mẫu, lập file .docx, xem trước bố cục Word", z37b === "Xuất Word" && /Mẫu biên bản/.test(z37s) && z37e && /\.docx$/.test(z37e.n) && z37e.ic === "DOC" && z37e.cur === "sPrev" && z37e.pg >= 1, { z37b, z37s, z37e });
  await ev(`const T=TPL(); delete CFG.tpls[CFG.cur]; saveCfg(); SEL.clear(); tplBtn(); return 1`);
  check("1.29 Lập Biên bản nghiệm thu khắc phục (chỉ lỗi đã NT)", z29nt && /^Bien-ban-nghiem-thu-khac-phuc_/.test(z29nt.n) && z29nt.cur === "sPrev", z29nt);
  await ev(`back(); await new Promise(r=>setTimeout(r,300)); SEL.clear(); renderList(); tab(1); await new Promise(r=>setTimeout(r,600)); return 1`);
  await tapDev("#sumPdf"); await sleep(7000);
  const z29sp = await ev(`return {n: document.getElementById("fsName").textContent, cur}`);
  for (let k = 0; k < 15 && !(await ev(`return document.querySelectorAll("#pvBody .pvp canvas").length`)); k++) await sleep(1000);
  const z29spn = await ev(`return document.querySelectorAll("#pvBody .pvp").length`);
  shot("19-tong-hop-pdf");
  check("1.29 Chạm thật Xuất PDF tổng hợp: 1 trang", z29sp && /^Tong-hop-ton-tai_/.test(z29sp.n) && z29spn === 1, { z29sp, z29spn });
  await ev(`back(); await new Promise(r=>setTimeout(r,300)); return 1`);
  sh(`adb shell pm grant ${PKG} android.permission.POST_NOTIFICATIONS`); await sleep(500);
  const z29nh = await ev(`const it=ITEMS.find(i=>i.status==="mo"); it.han=iso(new Date(Date.now()+864e5)); await putItem(it); tab(3); await new Promise(r=>setTimeout(r,500)); const on=document.getElementById("nhSw").classList.contains("on"); await nhApply(); const ln=LN(); const pd=ln ? await ln.getPending() : null; return {on, plugin: !!ln, n: pd && pd.notifications.length, b: pd && pd.notifications[0] && pd.notifications[0].body}`);
  shot("20-cai-dat-nhac-han");
  check("1.29 Nhắc hạn: bật mặc định, đã lên lịch thông báo 7:00", z29nh && z29nh.on && z29nh.plugin && z29nh.n >= 1 && /lỗi/.test(z29nh.b || ""), z29nh);
  await tapDev("#nhSw"); await sleep(800);
  const z29nh2 = await ev(`const pd=await LN().getPending(); return {on: document.getElementById("nhSw").classList.contains("on"), n: pd.notifications.length}`);
  check("1.29 Chạm thật tắt nhắc hạn: hủy hết lịch", z29nh2 && !z29nh2.on && z29nh2.n === 0, z29nh2);
  await tapDev("#nhSw"); await sleep(800); await ev(`tab(0); return 1`);
  // 1.39: nhận lỗi từ Chụp lỗi nhanh — Android gửi file .json sang (SEND), app mở màn Nhận lỗi, chạm thật nút Nhận
  await ev(`tab(0); return 1`); await sleep(500);
  const z39u = await ev(`const d=new window.jspdf.jsPDF({orientation:"landscape",unit:"pt",format:"a4"}); d.setFontSize(10); [100,220,340,460,580,700].forEach((x,k)=>{d.text(String(k+1),x,70); d.text(String(k+1),x,540); d.line(x,80,x,530);}); ["D","C","B","A"].forEach((c,k)=>{const y=[120,240,360,480][k]; d.text(c,60,y); d.text(c,760,y); d.line(70,y,750,y);});
    const b64=b=>new Promise(r=>{const f=new FileReader(); f.onload=()=>r(String(f.result).split(",")[1]); f.readAsDataURL(b);});
    const c=document.createElement("canvas"); c.width=400; c.height=300; const g=c.getContext("2d"); g.fillStyle="#a33"; g.fillRect(0,0,400,300); const ph=await b64(await new Promise(r=>c.toBlob(r,"image/jpeg",.8)));
    const L=[{app:"chup-loi",kind:"defect-transfer",v:1,proj:"Thu",at:Date.now(),items:2,plans:1},{k:"file",f:"f0",name:"tang-thu.pdf",data:await b64(d.output("blob"))},{k:"plan",id:"spl1",name:"Tầng thử",file:"tang-thu.pdf",page:1,f:"f0"},
      {k:"item",id:"si1",plan:"spl1",x:280,y:300,viTri:"",moTa:"Tường nứt chân (thử chuyển)",mucDo:"cao",grp:"",no:1,created:Date.now(),upd:1,photo:ph,type:"image/jpeg"},
      {k:"item",id:"si2",plan:"spl1",x:650,y:420,viTri:"",moTa:"Gạch sứt mép (thử chuyển)",mucDo:"thap",grp:"",no:2,created:Date.now(),upd:1,photo:ph,type:"image/jpeg"},{k:"end",items:2,plans:1}];
    window.__z39 = new Blob([L.map(x=>JSON.stringify(x)).join("\\n")+"\\n"]);
    return await PL.writeNative("thu-chuyen.json", window.__z39, "CACHE")`);
  const z39q = sh(`adb shell cmd package query-activities --brief -a android.intent.action.SEND -t application/json`);
  check("1.39 Android liệt kê Defect list khi chia sẻ file .json (hiện trong bảng chia sẻ)", z39q.includes(PKG), z39q.split("\n").filter(x => /\//.test(x)).slice(0, 12));
  const z39am = sh(`adb shell am start -a android.intent.action.SEND -t application/json --eu android.intent.extra.STREAM ${z39u} -n ${PKG}/.MainActivity`);
  await sleep(2500); const z39cn = await connect();
  let z39a = null; for (let k = 0; k < 15; k++) { await sleep(1000); z39a = await ev(`return {cur, n: document.querySelectorAll("#rList .rcvi").length, b: document.getElementById("rGo").textContent}`); if (z39a && z39a.cur === "sRcv") break; }
  shot("21-nhan-loi-chup-loi-nhanh");
  check("1.39 Android gửi file Chụp lỗi nhanh sang: mở màn Nhận lỗi, đọc 2 lỗi", z39a && z39a.cur === "sRcv" && z39a.n === 2 && /Nhận 2 lỗi/.test(z39a.b), { z39u, z39am, z39cn, z39a, top: TOP(), crash: z39a && z39a.cur === "sRcv" ? "" : sh(`adb logcat -d | grep -E "AndroidRuntime|FATAL|punchlist" | tail -15`) });
  await tapDev("#rGo"); await sleep(4000);
  const z39b = await ev(`const a=(await rawItems()).filter(i=>i.src==="si1"||i.src==="si2"); const pl=(await rawPlans()).find(p=>p.src==="spl1"); return {cur, n:a.length, md:a.map(i=>i.mucDo).join(","), loc:a.map(i=>i.viTri).join(" | "), pin:a.every(i=>i.pin&&pl&&i.pin.plan===pl.id), ph:a.every(i=>i.before.length===1), code:a.map(i=>i.code).join(","), ax: pl ? pl.ax.length : -1}`);
  shot("22-da-nhan-loi");
  check("1.39 Chạm thật Nhận: 2 lỗi mới có mã, mức độ Nghiêm trọng/Nhẹ, ảnh TRƯỚC, ghim trên bản vẽ mới, vị trí tính lại theo trục", z39b && z39b.cur === "sList" && z39b.n === 2 && z39b.md === "Nghiêm trọng,Nhẹ" && z39b.pin && z39b.ph && /\(B-C\)\/\(2-3\)/.test(z39b.loc), z39b);
  const z39c = await ev(`await PL.openRcv(window.__z39); await new Promise(r=>setTimeout(r,500)); const t=document.getElementById("rGo").textContent; back(); return t`);
  check("1.39 Gửi lại cùng file: không tạo lỗi trùng", /Đã nhận hết/.test(z39c || ""), z39c);
  const jsErr39 = await ev(`return window.__errs`);
  check("1.39 Không có lỗi JavaScript khi nhận lỗi", Array.isArray(jsErr39) && jsErr39.length === 0, jsErr39);
  // 1.40: AI sửa mô tả hàng loạt cho các lỗi đã chọn
  await ev(`tab(0); SEL.clear(); ITEMS.slice(0,3).forEach(i=>SEL.add(i.id)); renderList(); return 1`); await sleep(700);
  await tapDev("#selAi"); await sleep(700);
  const z40a = await ev(`const g=document.getElementById("baiGo"); return g ? g.textContent : ""`);
  check("1.40 Chạm thật ✨ AI sửa mô tả trên thanh chọn: mở bảng gửi 3 câu", /Gửi 3 câu cho/.test(z40a || ""), z40a);
  await tapDev("#baiSeg [data-ai=gemini]"); await sleep(400);
  const z40g = await ev(`return document.getElementById("baiGo").textContent`);
  shot("23-ai-sua-mo-ta");
  check("1.40 Chạm thật nút Gemini: nút gửi đổi theo", /cho Gemini/.test(z40g || ""), z40g);
  await tapDev("#baiSeg [data-ai=claude]"); await sleep(300);
  await tapDev("#baiGo"); await sleep(3500);
  const z40top = TOP();
  sh("adb shell input keyevent 4"); await sleep(1200); if (!TOP().includes(PKG)) { sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(2500); }
  await connect(); await sleep(800);
  const z40r = await ev(`const W=PL.BAIW; if(!W) return {w:false}; const s=W.its.map((i,k)=>({ma:"L"+(k+1), mo_ta:"Câu AI sửa số "+(k+1)+", giữ đủ mọi ý và chi tiết của câu gốc ban đầu, không rút gọn bỏ chữ nào cả.", doi:"thử"})); await Ai.writeClip({text:"\`\`\`json\\n"+JSON.stringify({defect:1,sua:s})+"\\n\`\`\`"}); const ok=await baiClip(false); await new Promise(r=>setTimeout(r,500)); return {w:true, ok, n: document.querySelectorAll("#baiRv button.on").length, b: (document.getElementById("baiOk")||{}).textContent}`);
  shot("24-ai-xem-cau-moi");
  check("1.40 Gửi AI (mở Claude/bản web), quay lại đọc kết quả từ bộ nhớ tạm, hiện 3 câu cũ/mới", z40r && z40r.w && z40r.ok && z40r.n === 3 && /Áp dụng 3 câu/.test(z40r.b || "") && !/punchlist/.test(z40top), { top: z40top, z40r });
  await sleep(6000);
  await tapDev("#baiOk"); await sleep(1000);
  const z40d = await ev(`return {n: ITEMS.filter(i=>/^Câu AI sửa số/.test(i.moTa)).length, h: ITEMS.filter(i=>(i.hist||[]).some(h=>h.st==="suamota")).length}`);
  check("1.40 Chạm thật Áp dụng: thay 3 câu, lưu câu cũ trong lịch sử", z40d && z40d.n === 3 && z40d.h === 3, z40d);
  await ev(`SEL.clear(); renderList(); return 1`);
  // 1.26.1: xóa hết lỗi thì thanh Xuất/Xóa phải ẩn
  await ev(`tab(0); await new Promise(r=>setTimeout(r,300)); SEL.clear(); ITEMS.forEach(i=>SEL.add(i.id)); renderList(); document.getElementById("selDel").click(); await new Promise(r=>setTimeout(r,600)); const ok=[...document.querySelectorAll(".sheet .mi")].find(x=>/^Xóa \\d+ lỗi/.test(x.textContent.trim())); if(ok) ok.click(); return !!ok`);
  let dx = null; for (let k = 0; k < 60; k++) { await sleep(2000); dx = await ev(`return {n: ITEMS.length, bar: !document.getElementById("selBar").hidden, fab: !document.getElementById("btnNew").hidden}`); if (dx && (dx.n === 0 || dx.error)) break; }
  await sleep(800); dx = await ev(`return {n: ITEMS.length, bar: !document.getElementById("selBar").hidden, fab: !document.getElementById("btnNew").hidden}`);
  shot("17-xoa-het");
  check("Xóa hết lỗi: ẩn thanh Xuất/Xóa, hiện lại nút Ghi lỗi mới", dx && dx.n === 0 && !dx.bar && dx.fab, dx);
  const jsErr2 = await ev(`return window.__errs`);
  check("Không có lỗi JavaScript ở phần thử 1.23", Array.isArray(jsErr2) && jsErr2.length === 0, jsErr2);
  // 11. Gỡ app: bản sao lưu trong Documents vẫn còn
  sh(`adb uninstall ${PKG}`); await sleep(3000);
  const ls2 = sh("adb shell ls /sdcard/Documents/DefectList/");
  check("Gỡ app rồi file sao lưu trong Documents/DefectList vẫn còn", /DefectList_tu-dong_.*\.json/.test(ls2), ls2);
  fs.writeFileSync(`${OUT}/result.json`, JSON.stringify(results, null, 1));
  process.exit(0);
})().catch(e => { console.log("FAIL lỗi bài thử " + e.stack); results.push({ name: "crash", ok: false }); fs.writeFileSync(`${OUT}/result.json`, JSON.stringify(results)); process.exit(0); });
