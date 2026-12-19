// Điều khiển app trong máy giả lập qua WebView DevTools + adb, ghi kết quả vào test-out/.
const { execSync } = require("child_process");
const fs = require("fs");
const WebSocket = require("./node_modules/ws");
const OUT = "test-out", PKG = "vn.baixep.nhatky";
const sh = c => { try { return execSync(c, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim(); } catch (e) { return "ERR " + (e.stderr || e.message); } };
const shot = n => execSync(`adb exec-out screencap -p > ${OUT}/${n}.png`);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info) => { results.push({ name, ok: !!ok, info }); console.log((ok ? "PASS " : "FAIL ") + name + (info !== undefined ? " :: " + JSON.stringify(info) : "")); };
let ws, idn = 0; const pending = {};
async function connect() {
  for (let i = 0; i < 20; i++) {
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
    ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true } }));
    setTimeout(() => res({ error: "timeout" }), 20000);
  });
}
(async () => {
  check("Kết nối WebView", await connect());
  const size = sh("adb shell wm size").match(/(\d+)x(\d+)/), dens = +(sh("adb shell wm density").match(/(\d+)\s*$/) || [0, 420])[1] / 160;
  const W = +size[1], H = +size[2];
  check("Có plugin Bubble", await ev(`return !!(window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Bubble) || !!(Capacitor.registerPlugin)`));
  const TOP = () => sh(`adb shell dumpsys activity activities | grep -E "topResumedActivity" | head -1`);
  const backToApp = async () => { sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(3000); };
  const B = `(Capacitor.Plugins.Bubble || Capacitor.registerPlugin("Bubble"))`;
  check("Lúc đầu chưa có quyền hiển thị nổi", (await ev(`return (await ${B}.status()).granted`)) === false);
  // 1. nút sổ xuống chọn AI
  await ev(`document.getElementById("aiBtn").click(); return 1`); await sleep(600); shot("2-menu-chon-ai");
  const items = await ev(`return [...document.querySelectorAll(".aimi")].map(x=>x.innerText.trim())`);
  check("Menu có Gemini/Claude/ChatGPT", Array.isArray(items) && ["Gemini", "Claude", "ChatGPT"].every(n => items.some(i => i.startsWith(n))), items);
  await ev(`document.querySelectorAll(".aimi")[2].click(); return 1`); await sleep(1200);
  check("Đã chọn ChatGPT", (await ev(`return document.getElementById("aiBtn").innerText`)) === "ChatGPT ▾", await ev(`return document.getElementById("aiBtn").innerText`));
  // 1b. chưa có quyền: hiện bảng bật bong bóng TRƯỚC khi mở app AI
  check("Hỏi bật bong bóng trước khi mở app AI", (await ev(`return document.getElementById("bubSheet").classList.contains("on") && !document.getElementById("bub1").hidden`)) === true);
  shot("2b-hoi-bat-bong-bong");
  await ev(`document.getElementById("bubYes").click(); return 1`); await sleep(3500);
  const tSet = TOP(); check("Bấm Bật mở trang quyền hiển thị nổi", /settings/i.test(tSet), tSet);
  shot("2c-trang-quyen");
  // giả lập Android chặn (không bật được công tắc): quay lại -> hiện hướng dẫn "Cho phép cài đặt bị hạn chế"
  sh("adb shell input keyevent 4"); await sleep(3000);
  check("Chưa cấp quyền: hiện hướng dẫn cài đặt bị hạn chế", (await ev(`return !document.getElementById("bub2").hidden && document.getElementById("bubSheet").classList.contains("on")`)) === true);
  shot("2d-huong-dan-han-che");
  await ev(`document.getElementById("bubInfo").click(); return 1`); await sleep(3000);
  const tInfo = TOP(); check("Mở được trang thông tin ứng dụng", /settings/i.test(tInfo), tInfo);
  sh("adb shell input keyevent 4"); await sleep(2000);
  await ev(`document.getElementById("bubAgain").click(); return 1`); await sleep(3000);
  sh(`adb shell appops set ${PKG} SYSTEM_ALERT_WINDOW allow`); await sleep(500);
  sh("adb shell input keyevent 4"); await sleep(5000);
  check("Quyền hiển thị nổi", (await ev(`return (await ${B}.status()).granted`)) === true);
  const tAI = TOP(); check("Cấp quyền xong tự mở ChatGPT (máy giả lập: bản web)", !tAI.includes(PKG), tAI);
  shot("2e-mo-chatgpt");
  await backToApp();
  // 1c. gửi thẳng vào app nhận chia sẻ (ACTION_SEND): máy giả lập dùng app Tin nhắn thay cho app AI
  const shr = await ev(`return (await ${B}.openApp({package:"com.google.android.apps.messaging", text:"Thử lệnh AI"})).result`);
  await sleep(3500); const tMsg = TOP();
  check("Đưa lệnh thẳng vào app khác bằng chia sẻ (ACTION_SEND)", shr === "shared" && /messaging/.test(tMsg), shr + " " + tMsg);
  shot("2f-gui-thang-vao-app");
  await backToApp();
  // 2. gửi báo cáo -> không có tin của app trong chat, mở app AI
  await ev(`const m=document.getElementById("msg"); m.value="bc ngày 8/12: nắng 25-30 độ, bch 2, hm8 13 ng buộc thép cột trục A, máy cắt thép"; m.dispatchEvent(new Event("input")); document.getElementById("sendBtn").click(); return 1`);
  await sleep(4000);
  check("Chat không có tin của app sau khi gửi", (await ev(`return document.querySelectorAll("#log .row.bot").length`)) === 0);
  const top1 = sh(`adb shell dumpsys activity activities | grep -E "topResumedActivity|ResumedActivity" | head -3`);
  check("Gửi báo cáo mở app AI", !top1.split("\n")[0].includes(PKG), top1);
  shot("3-sau-khi-gui");
  // máy giả lập không có app ChatGPT nên app mở chatgpt.com trên Chrome. Nếu app vẫn ở trên cùng thì mở Chrome.
  // (Không dùng màn hình Cài đặt: Cài đặt của Android cố ý ẩn mọi cửa sổ nổi.)
  if (top1.includes(PKG)) sh(`adb shell am start -a android.intent.action.VIEW -d https://example.com`);
  await sleep(5000);
  const svc = sh(`adb shell dumpsys activity services ${PKG} | grep -E "BubbleService|isForeground" | head -5`);
  check("Dịch vụ bong bóng đang chạy nền", /BubbleService/.test(svc), svc);
  const win = sh(`adb shell dumpsys window windows | grep -iE "Window\\{.*${PKG}" | head -8`);
  results.push({ name: "Cửa sổ của app", ok: true, info: win }); console.log(win);
  shot("4-bong-bong-tren-app-khac");
  // chờ 25 giây để chắc tiến trình không bị Android đóng băng
  await sleep(25000);
  const ans = { loai: "moi", cau_hoi: "Báo cáo không ghi nhiệt độ cụ thể", data: { ngay: "2026-12-08", thoi_tiet: "Nắng", bch: 2, to_doi: [["HM08", 13]], tong_cong_nhan: null, thiet_bi: [["Máy cắt thép", null, "máy"]], cong_viec: [["HM08", ["Buộc thép cột trục A"]]], nghiem_thu: [], nghiem_thu_ghi_chu: null, atld: "Tốt", vsmt: "Tốt", y_kien: { a: "", b: "", c: "" }, nguoi_bao_cao: "Nguyễn Văn Nguyện" } };
  const wrote = await ev(`await Capacitor.Plugins.Clipboard.write({string: ${JSON.stringify("```json\n" + JSON.stringify(ans) + "\n```")}}); return "ok"`);
  check("Giả lập bấm Sao chép trong app AI", wrote === "ok", wrote);
  // chạm bong bóng (vị trí mặc định: mép phải, 1/3 chiều cao)
  const sz = Math.round(58 * dens), x = W - Math.round(8 * dens) - Math.round(sz / 2), y = Math.round(H / 3) + Math.round(sz / 2);
  sh(`adb shell input tap ${x} ${y}`); await sleep(4000);
  const top2 = sh(`adb shell dumpsys activity activities | grep -E "topResumedActivity|ResumedActivity" | head -3`);
  check("Chạm bong bóng quay lại app", top2.includes(PKG), top2);
  shot("5-sau-khi-cham-bong-bong");
  await sleep(2500);
  const st = await ev(`return [...document.querySelectorAll(".stbar")].map(x=>x.innerText).join(" | ")`);
  check("Tự nhận câu trả lời AI khi quay lại", /Đã có kết quả AI/.test(st || ""), st);
  const dbg = await ev(`return await (Capacitor.Plugins.Bubble || Capacitor.registerPlugin("Bubble")).debugState()`);
  const svc2 = sh(`adb shell dumpsys activity services ${PKG} | grep -E "ServiceRecord|isForeground" || true`);
  const win2 = sh(`adb shell dumpsys window windows | grep -E "Window\\{.*${PKG}" || true`);
  const overlay = win2.split("\n").filter(l => !/MainActivity|Splash/.test(l) && l.includes(PKG)).join("\n");
  check("Bong bóng ẩn khi đang ở trong app", dbg && dbg.service === false && !overlay.trim(), JSON.stringify({dbg, svc: svc2, win: win2}));
  shot("6-da-nhan-ket-qua");
  await ev(`const b=[...document.querySelectorAll(".stbar.ok button")].find(x=>x.innerText.includes("Không ảnh")); b&&b.click(); return 1`);
  await sleep(5000);
  check("Xuất file nhật ký", (await ev(`return document.querySelectorAll("#log .xl").length`)) === 1);
  check("Chat chỉ có tin file", (await ev(`return [...document.querySelectorAll("#log .row")].map(r=>r.className).join(",")`)) === "row bot");
  shot("7-file-ket-qua");
  // chạm thẻ file -> xem file ngay trong app
  await ev(`document.querySelector("#log .fh").click(); return 1`); await sleep(4000);
  const pv = await ev(`return { open: !document.getElementById("pv").hidden, tabs: [...document.querySelectorAll("#pvTabs button")].map(b=>b.innerText), cells: document.querySelectorAll("#pvBody td").length, txt: document.getElementById("pvBody").innerText.slice(0,200) }`);
  check("Chạm thẻ file: máy chưa có app Excel thì mở trình xem trong app", pv && pv.open && pv.tabs.length === 2 && pv.cells > 50 && /BÁO CÁO THI CÔNG HÀNG NGÀY/.test(pv.txt), pv);
  shot("7b-xem-file");
  const WX = `const f=[...NKT.S.msgs].reverse().find(m=>m.kind==="file"&&/Nhat-ky-thi-cong_/.test(m.name)); const wb=new ExcelJS.Workbook(); await wb.xlsx.load(await NKT.files[f.id].arrayBuffer()); let v=""; wb.worksheets[0].eachRow(r=>r.eachCell(c=>{ if(/nhiệt độ/i.test(String(c.value))) v=String(c.value); })); return v;`;
  const wx1 = await ev(WX);
  check("Báo cáo thiếu nhiệt độ: app tự tra dải nhiệt độ ngày 08/12 (Open-Meteo)", /^Nắng, dải nhiệt độ từ \d{1,2} - \d{1,2} °C$/.test(wx1 || ""), wx1);
  await ev(`document.querySelectorAll("#pvTabs button")[1].click(); return 1`); await sleep(1500);
  check("Xem sheet Hình ảnh", /HÌNH ẢNH HIỆN TRƯỜNG/.test(await ev(`return document.getElementById("pvBody").innerText`) || ""));
  shot("7c-xem-hinh-anh");
  sh("adb shell input keyevent 4"); await sleep(2000);
  const tBack = TOP();
  check("Nút quay lại của điện thoại đóng trình xem, vẫn ở trong app", tBack.includes(PKG) && (await ev(`return document.getElementById("pv").hidden`)) === true, tBack);
  // bảng chọn app mở file: máy giả lập không có app Excel, nên thử cùng cơ chế với file văn bản (Chrome mở được)
  const of = await ev(`const FS=Capacitor.Plugins.Filesystem; await FS.writeFile({path:"thu.txt", data:"Nhat ky", directory:"CACHE", encoding:"utf8"}); const u=(await FS.getUri({path:"thu.txt", directory:"CACHE"})).uri; return (await ${B}.openFile({path:u, mime:"text/plain"})).result`);
  await sleep(4000); const tOpen = TOP();
  check("Chạm file hiện bảng chọn app để mở (cơ chế mở bằng app khác)", of === "opened" && /chooser|ResolverActivity|intentresolver/i.test(tOpen), of + " " + tOpen);
  shot("7d-bang-chon-app-mo-file");
  sh("adb shell input keyevent 4"); await sleep(1500);
  await backToApp();
  await ev(`if(!document.getElementById("pv").hidden) document.getElementById("pvBack").click(); return 1`); await sleep(1000);
  const xn = await ev(`const b=[...document.querySelectorAll("#log .ff .lk")].find(x=>x.innerText==="Xem nhanh"); if(!b) return false; b.click(); await new Promise(r=>setTimeout(r,2500)); const o=!document.getElementById("pv").hidden; document.getElementById("pvBack").click(); return o`);
  check("Nút Xem nhanh mở trình xem trong app", xn === true, xn);
  // tab Thông tin dự án
  await ev(`document.getElementById("tabProj").click(); return 1`); await sleep(1000);
  const pj = await ev(`return { shown: !document.getElementById("proj").hidden, logHidden: getComputedStyle(document.getElementById("log")).display === "none", unit: document.getElementById("pj_unit").value, items: document.querySelectorAll("#pj_items .pjit").length }`);
  check("Tab Thông tin dự án hiện đủ thông tin mặc định", pj && pj.shown && pj.logHidden && /Bãi Xép/.test(pj.unit) && pj.items === 2, pj);
  shot("7f-thong-tin-du-an");
  await ev(`const i=document.getElementById("pj_contractor"); i.value="Công ty Gia Tiến (thử)"; i.dispatchEvent(new Event("input")); document.getElementById("pj_inExcel").click(); return 1`); await sleep(500);
  sh("adb shell input keyevent 4"); await sleep(1500);
  check("Nút quay lại từ tab dự án về tab Nhật ký", (await ev(`return document.getElementById("proj").hidden && document.getElementById("tabLog").classList.contains("on")`)) === true && TOP().includes(PKG));
  const saved = await ev(`const o=JSON.parse(localStorage.getItem("nk-proj")||"{}"); return o.contractor + "|" + o.inExcel`);
  check("Thông tin dự án tự lưu", saved === "Công ty Gia Tiến (thử)|true", saved);
  const pr = await ev(`return buildPrompt(["bc"]).includes("Công ty Gia Tiến (thử)")`);
  check("Lệnh gửi AI có thông tin dự án", pr === true, pr);
  // 15/12: nhiều nhà thầu / gói thầu
  const pk = await ev(`setTab("proj"); document.getElementById("pk_add").click(); await new Promise(r=>setTimeout(r,400));
    const c=document.getElementById("pj_contractor"); c.value="Nhà thầu B (thử)"; c.dispatchEvent(new Event("input"));
    const n2=document.querySelectorAll(".pk").length, p2=buildPrompt(["bc"]).includes("Nhà thầu B (thử)");
    document.querySelectorAll(".pk")[0].click(); await new Promise(r=>setTimeout(r,300));
    const back=PJget().contractor, p1=buildPrompt(["bc"]).includes("Công ty Gia Tiến (thử)");
    setTab("log"); return {n2, p2, back, p1}`);
  check("Thêm nhà thầu mới và chuyển qua lại giữa các nhà thầu", pk && pk.n2 === 2 && pk.p2 && pk.back === "Công ty Gia Tiến (thử)" && pk.p1, pk);
  const xl = await ev(`const w0=buildNhatKy(ExcelJS,{ngay:"2026-12-09",thoi_tiet:"Nắng",bch:1,to_doi:[["HM08",5]],thiet_bi:[],cong_viec:[["HM08",["Thử"]]],nghiem_thu:[],atld:"Tốt",vsmt:"Tốt",y_kien:{a:"",b:"",c:""},_pj:PJget()},[]); const wb=new ExcelJS.Workbook(); await wb.xlsx.load(await w0.xlsx.writeBuffer()); const w=wb.worksheets[0]; return w.getCell("A1").value + "|" + w.getCell("A6").value`);
  check("File Excel có đơn vị quản lý và bảng Thông tin chung", /BAN QUẢN LÝ DỰ ÁN BÃI XÉP\|THÔNG TIN CHUNG/.test(xl || ""), xl);
  await ev(`document.getElementById("helpBtn").click(); return 1`); await sleep(800);
  check("Hướng dẫn sử dụng mới", /Hướng dẫn sử dụng[\s\S]*Thông tin dự án[\s\S]*Xem nhanh/.test(await ev(`return document.getElementById("help").innerText`) || ""));
  shot("7g-huong-dan");
  sh("adb shell input keyevent 4"); await sleep(1000);
  check("Nút quay lại đóng hướng dẫn", (await ev(`return document.getElementById("help").classList.contains("on")`)) === false);
  // ---- logo mới + báo cáo tuần
  check("Ảnh đại diện mặc định là logo mới", (await ev(`return document.getElementById("hdAv").classList.contains("logo") && getComputedStyle(document.getElementById("hdAv")).backgroundImage.includes("logo.jpg")`)) === true);
  const libN = await ev(`return (await NKW.LIB.all()).map(e => e.date + ":" + e.src).join(",")`);
  check("Nhật ký app vừa xuất được lưu vào thư viện báo cáo tuần", /:app/.test(libN || ""), libN);
  await ev(`document.getElementById("tabWeek").click(); return 1`); await sleep(1200);
  check("Mở tab Báo cáo tuần", (await ev(`return !document.getElementById("week").hidden && document.getElementById("log").offsetParent === null`)) === true);
  const imp = await ev(`const d = { ngay: "2026-12-08", thoi_tiet: "Nắng, dải nhiệt độ từ 24 - 29 °C", bch: 3, to_doi: [["HM08", 31], ["HM09", 12]], thiet_bi: [["Xe cẩu 25T", null, "xe"]], cong_viec: [["HM08", ["Đổ bê tông sàn tầng 2"]], ["HM09", ["Lắp cốp pha cột trục A"]]], nghiem_thu: [{ tieu_de: "Nghiệm thu trong ngày", nhom: [["HM08", ["Nghiệm thu cốt thép sàn tầng 2"]]] }], atld: "Tốt", vsmt: "Tốt", y_kien: { a: "", b: "Đề nghị bổ sung bản vẽ cầu thang.", c: "" }, nguoi_bao_cao: "Nguyễn Văn Nguyện" };
    const c = document.createElement("canvas"); c.width = 320; c.height = 240; const g = c.getContext("2d"); g.fillStyle = "#2a7"; g.fillRect(0, 0, 320, 240);
    const w = buildNhatKy(ExcelJS, d, [{ base64: c.toDataURL("image/jpeg").split(",")[1], w: 320, h: 240 }]);
    const dt = new DataTransfer(); dt.items.add(new File([await w.xlsx.writeBuffer()], "Nhat-ky-thi-cong_08-12-2026.xlsx")); const i = document.getElementById("wkFile"); i.files = dt.files; i.dispatchEvent(new Event("change"));
    await new Promise(r => setTimeout(r, 4000)); return document.getElementById("wkTitle").innerText + " | " + document.getElementById("wkDays").innerText.replace(/\\n/g, " ")`);
  check("Nhập file nhật ký từ máy vào tuần", /Tuần 50\/2026/.test(imp || "") && /08\/12\/2026 *nhập từ máy/.test(imp || ""), imp);
  const td = await ev(`const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet("Tiến độ");
    ws.getCell("C2").value = new Date(Date.UTC(2026, 5, 4)); ws.getRow(6).values = ["ID", "Tên công tác", "Tổng TG", "Bắt đầu", "Kết thúc", "Công tác trước", "Tỷ trọng (%)", "% kế hoạch", "% thực tế"];
    const D = (m, d) => new Date(Date.UTC(2026, m - 1, d)); const rows = [
      [1, "HM08 – NHÀ PHỤ TRỢ BOH", null, D(6, 4), D(1, 29), null, 60, null, 0.5, 1],
      [2, "   HM08-001 – Phần thân", null, D(11, 1), D(12, 31), null, 60, null, null, 1],
      [3, "      HM08-002 – Đổ bê tông cột tầng 3", 10, D(12, 1), D(12, 10), null, 30, null, 0.3, 0],
      [4, "      HM08-003 – Xây tường tầng 1", 20, D(12, 14), D(12, 31), null, 30, null, 0, 0],
      [5, "HM09 – TRUNG TÂM HỘI NGHỊ", null, D(6, 4), D(1, 29), null, 40, null, 0.4, 1],
      [6, "   HM09-001 – Cốp pha dầm +9.50", 10, D(12, 5), D(12, 12), null, 40, null, 1, 0]];
    rows.forEach((r, k) => { const x = ws.getRow(7 + k); r.slice(0, 9).forEach((v, j) => { if (v !== null) x.getCell(j + 1).value = v; }); x.getCell(18).value = r[9]; });
    const dt = new DataTransfer(); dt.items.add(new File([await wb.xlsx.writeBuffer()], "Tiến độ thi công.xlsx")); const i = document.getElementById("tdFile"); i.files = dt.files; i.dispatchEvent(new Event("change"));
    await new Promise(r => setTimeout(r, 3000)); return document.getElementById("tdInfo").innerText.replace(/\\n/g, " ")`);
  check("Nhập file tiến độ", /Tiến độ thi công · 3 công tác · HM08, HM09/.test(td || ""), td);
  shot("10a-bao-cao-tuan");
  await ev(`document.getElementById("wkGo").click(); return 1`); await sleep(9000);
  const wf = await ev(`const f = [...document.querySelectorAll("#log .file b")].map(b => b.innerText); return (document.getElementById("week").hidden ? "log|" : "week|") + f[f.length - 1]`);
  check("Xuất báo cáo tuần thành tin file trong chat", /^log\|Bao-cao-tuan_Tuan-50-2026\.xlsx$/.test(wf || ""), wf);
  shot("10b-file-bao-cao-tuan");
  const wc = await ev(`const r = await NKW.makeWeekly("2026-12-07", ["2026-12-08"], await NKW.LIB.kvGet("tiendo")); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await r.blob.arrayBuffer());
    const s = wb.worksheets; let t = ""; s[1].eachRow(x => x.eachCell(c => { if (typeof c.value === "string") t += c.value + "\\n"; }));
    return s.map(w => w.name).join(",") + "|" + s[0].getCell("A2").value + "|" + s[3].getImages().length + "|" + /HM08-002/.test(t) + "|" + /Chậm/.test(t)`);
  check("Báo cáo tuần đủ 4 sheet, tiến độ, công tác chậm, ảnh", /^1\. Tổng quan,2\. Tiến độ,3\. An toàn - Kế hoạch,4\. Hình ảnh\|BÁO CÁO THI CÔNG TUẦN\|[1-9]\d*\|true\|true$/.test(wc || ""), wc);
  check("Tin báo cáo tuần không có nút Thêm ảnh", (await ev(`const f = [...document.querySelectorAll("#log .fwrap")].pop(); return /Thêm ảnh/.test(f.innerText)`)) === false);
  const pvW = await ev(`const f = [...document.querySelectorAll("#log .fwrap")].pop(); [...f.querySelectorAll(".lk")].find(x => x.innerText === "Xem nhanh").click(); await new Promise(r => setTimeout(r, 4000));
    const im = document.querySelector("#pvBody img.pvi"); const pct = /-?\\d+,\\d%/.test(document.getElementById("pvBody").innerText); return (im ? parseInt(im.style.width) : 0) + "|" + pct`);
  check("Trình xem hiện biểu đồ đúng cỡ và số dạng %", /^(6[0-9]{2})\|true$/.test(pvW || ""), pvW);
  shot("10c-xem-bao-cao-tuan");
  await ev(`document.getElementById("pvBack").click(); return 1`); await sleep(800);
  // ---- báo cáo tháng: dùng chung file tiến độ đã nhập ở tab tuần
  await ev(`document.getElementById("tabMonth").click(); return 1`); await sleep(1500);
  const moTd = await ev(`return !document.getElementById("month").hidden ? document.getElementById("moTd").innerText.replace(/\\n/g, " ") : "hidden"`);
  check("Tab Báo cáo tháng dùng chung file tiến độ của báo cáo tuần", /Tiến độ thi công/.test(moTd || "") && /3 công tác/.test(moTd || ""), moTd);
  shot("10c-bao-cao-thang");
  await ev(`document.getElementById("moGo").click(); return 1`); await sleep(9000);
  const mf = await ev(`const f = [...document.querySelectorAll("#log .file b")].map(b => b.innerText); return (document.getElementById("month").hidden ? "log|" : "month|") + f[f.length - 1]`);
  check("Xuất báo cáo tháng thành tin file trong chat", /^log\|Bao-cao-thang_\d\d-2026\.xlsx$/.test(mf || ""), mf);
  const sel = await ev(`const f = [...document.querySelectorAll("#log .fwrap")].find(w => /Nhat-ky-thi-cong_/.test(w.innerText)); [...f.querySelectorAll(".lk")].find(x => x.innerText === "Chọn").click(); await new Promise(r => setTimeout(r, 800));
    return (!document.getElementById("selBar").hidden) + "|" + document.querySelectorAll("#log .ck.on").length + "|" + document.getElementById("selTxt").innerText`);
  check("Chọn file nhật ký ngay trong chat", /^true\|1\|Đã chọn 1 ngày/.test(sel || ""), sel);
  shot("10d-chon-file-trong-chat");
  await ev(`document.getElementById("selGo").click(); return 1`); await sleep(8000);
  const sel2 = await ev(`return document.getElementById("selBar").hidden + "|" + [...document.querySelectorAll("#log .fi b")].filter(b => /^Bao-cao-tuan_/.test(b.innerText)).length`);
  check("Xuất báo cáo tuần từ file đã chọn trong chat", sel2 === "true|2", sel2);
  // sửa tiêu đề + ảnh đại diện
  await ev(`document.getElementById("hdWho").click(); return 1`); await sleep(800);
  await ev(`document.getElementById("tiName").value="Giám sát HM08"; document.getElementById("tiSub").value="Dự án Bãi Xép"; document.getElementById("tiSave").click(); return 1`); await sleep(800);
  const ti = await ev(`return document.getElementById("hdTitle").innerText + " | " + document.getElementById("sub").innerText + " | " + document.getElementById("hdAv").innerText`);
  check("Sửa tiêu đề", ti === "Giám sát HM08 | Dự án Bãi Xép | GS", ti);
  await ev(`document.getElementById("hdAv").click(); return 1`); await sleep(800);
  check("Chạm ảnh đại diện mở bảng đổi ảnh", (await ev(`return document.getElementById("avSheet").classList.contains("on")`)) === true);
  const avOk = await ev(`const c=document.createElement("canvas"); c.width=400; c.height=300; const g=c.getContext("2d"); g.fillStyle="#e8742a"; g.fillRect(0,0,400,300); g.fillStyle="#1d4971"; g.beginPath(); g.arc(200,150,100,0,7); g.fill();
    const b=await new Promise(r=>c.toBlob(r,"image/jpeg")); const dt=new DataTransfer(); dt.items.add(new File([b],"av.jpg",{type:"image/jpeg"})); const i=document.getElementById("avFile"); i.files=dt.files; i.dispatchEvent(new Event("change"));
    await new Promise(r=>setTimeout(r,1500)); return document.getElementById("hdAv").classList.contains("img") && document.querySelectorAll(".row .av.img").length > 0`);
  check("Đổi ảnh đại diện (đầu trang và trong chat)", avOk === true, avOk);
  shot("7e-tieu-de-anh-dai-dien");
  // nút chuyển tiếp mở bảng chia sẻ
  await ev(`document.querySelector('.rb[aria-label="Chuyển tiếp"]').click(); return 1`); await sleep(3500);
  const top3 = sh(`adb shell dumpsys activity activities | grep -E "topResumedActivity" | head -2`);
  check("Chuyển tiếp mở bảng chia sẻ Android", /chooser|ResolverActivity|intentresolver/i.test(top3), top3);
  shot("8-bang-chia-se");
  sh("adb shell input keyevent 4"); await sleep(1500);
  // nhắn nhiệt độ tay: app tự điền, cập nhật file, không mở app AI
  await backToApp();
  await ev(`const m=document.getElementById("msg"); m.value="nhiệt độ 22-27"; m.dispatchEvent(new Event("input")); document.getElementById("sendBtn").click(); return 1`);
  await sleep(5000);
  const wx2 = await ev(WX), tW = TOP();
  check("Nhắn “nhiệt độ 22-27” tự cập nhật thời tiết trong file, không mở app AI", wx2 === "Nắng, dải nhiệt độ từ 22 - 27 °C" && tW.includes(PKG), JSON.stringify({ wx2, tW }));
  shot("8b-nhap-nhiet-do-tay");
  // ô chat nhận nhầm cả lệnh gửi AI (bàn phím gợi ý dán mục vừa chép): app phải lấy lại báo cáo, không báo lỗi kết quả AI
  await backToApp();
  await ev(`const m=document.getElementById("msg"); m.value=buildPrompt(["bc thử dán nhầm lệnh ngày 9/12"]); m.dispatchEvent(new Event("input")); document.getElementById("sendBtn").click(); return 1`);
  await sleep(4000);
  const tP = TOP();
  const lastMe = await ev(`return JSON.stringify(localStorage).includes("bc thử dán nhầm lệnh ngày 9/12") ? "ok" : ""`);
  const meRows = await ev(`return document.querySelectorAll("#log .row.me").length`);
  check("Dán nhầm lệnh vào ô chat vẫn được coi là báo cáo và mở app AI", lastMe === "ok" && !tP.includes(PKG), JSON.stringify({ lastMe, tP }));
  check("Màn hình chat không hiện tin báo cáo / kết quả AI dán vào", meRows === 0, String(meRows));
  shot("9-dan-nham-lenh");
  // 15/12: bong bóng hiện mỗi khi rời app (sang Zalo…), không cần đang chờ AI
  await backToApp();
  await ev(`const b=[...document.querySelectorAll(".stbar.wait button")].find(x=>x.innerText.includes("Hủy")); b&&b.click(); return 1`); await sleep(1000);
  // 18/12: sau khi bấm chọn ảnh (tạm ẩn bong bóng), quay lại app thì bong bóng phải hoạt động lại
  await ev(`document.getElementById("file").click(); return 1`); await sleep(3000);
  sh("adb shell input keyevent 4"); await sleep(1500); await backToApp();
  sh(`adb shell am start -a android.intent.action.VIEW -d https://example.org`); await sleep(5000);
  const svc3 = sh(`adb shell dumpsys activity services ${PKG} | grep -E "BubbleService" | head -3`);
  check("Bong bóng hiện khi rời app sang app khác (không chờ AI)", /BubbleService/.test(svc3), svc3);
  shot("9b-bong-bong-khi-roi-app");
  // kéo bong bóng xuống dấu X ở đáy màn hình để tắt (kiểu Zalo)
  { const sz = Math.round(58 * dens), bx = W - Math.round(8 * dens) - Math.round(sz / 2), by = Math.round(H / 3) + Math.round(sz / 2);
    const xx = Math.round(W / 2), xy = H - Math.round(86 * dens) - Math.round(48 * dens);
    sh(`adb shell input swipe ${bx} ${by} ${xx} ${xy} 1500`); await sleep(2500);
    const svc4 = sh(`adb shell dumpsys activity services ${PKG} | grep -E "BubbleService" | head -3`);
    check("Kéo bong bóng xuống dấu X thì tắt", !/BubbleService/.test(svc4), svc4); shot("9c-sau-khi-keo-vao-X"); }
  await backToApp();
  fs.writeFileSync(`${OUT}/result.json`, JSON.stringify(results, null, 2));
  console.log(`\n${results.filter(r => r.ok).length}/${results.length} bước đạt`);
  process.exit(0);
})().catch(e => { console.log("CRASH", e); fs.writeFileSync(`${OUT}/result.json`, JSON.stringify(results.concat([{ name: "crash", ok: false, info: String(e) }]), null, 2)); process.exit(0); });
