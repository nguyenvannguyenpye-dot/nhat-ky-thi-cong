// Điều khiển app trong máy giả lập qua WebView DevTools và adb (chạm thật, gửi file thật qua intent).
const { execSync } = require("child_process"), fs = require("fs"), path = require("path"), WebSocket = require("./node_modules/ws");
const OUT = "test-out", PKG = "vn.baixep.tiendo3d.app", R = [], sleep = ms => new Promise(r => setTimeout(r, ms));
const sh = c => { try { return execSync(c, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim(); } catch (e) { return "ERR " + (e.stderr || e.message); } };
const shot = n => { try { execSync(`adb exec-out screencap -p > ${OUT}/${n}.png`); } catch (e) {} };
const check = (name, ok, info) => { R.push({ name, ok: !!ok, info }); fs.writeFileSync(OUT + "/ket-qua.json", JSON.stringify(R, null, 1)); console.log((ok ? "DAT " : "HONG ") + name + (info === undefined ? "" : " :: " + JSON.stringify(info))); };
let ws, n = 0; const wait = {};
async function connect() {
  if (ws) ws.close();
  for (let i = 0; i < 25; i++) {
    const pid = sh(`adb shell pidof ${PKG}`);
    if (pid && !pid.startsWith("ERR")) {
      sh("adb forward --remove-all"); sh(`adb forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
      try {
        const t = (await (await fetch("http://127.0.0.1:9222/json")).json()).find(x => x.type === "page" && x.webSocketDebuggerUrl);
        if (t) { ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((a, b) => { ws.on("open", a); ws.on("error", b); }); ws.on("message", d => { const m = JSON.parse(d); if (wait[m.id]) { wait[m.id](m); delete wait[m.id]; } }); return true; }
      } catch (e) {}
    }
    await sleep(1200);
  }
  return false;
}
const ev = x => new Promise(ok => { const id = ++n; wait[id] = m => ok(m.result && m.result.result && !m.result.exceptionDetails ? m.result.result.value : { error: JSON.stringify(m.error || m.result).slice(0, 500) }); ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true, userGesture: true } })); setTimeout(() => ok({ error: "hết giờ" }), 25000); });
const until = async (x, ms = 15000) => { for (let t = 0; t < ms; t += 500) { if (await ev(`return !!(${x})`) === true) return true; await sleep(500); } return false; };
const top = () => sh('adb shell dumpsys activity activities | grep -E "topResumedActivity" | head -1');
const model = JSON.parse(fs.readFileSync(path.join(__dirname, "../../tien-do-3d/test/HM99.model.json"), "utf8")), uri = f => `content://${PKG}.fileprovider/my_cache_images/${f}`;
const put = (f, js) => ev(`await Capacitor.Plugins.Filesystem.writeFile({ path: "${f}", directory: "CACHE", encoding: "utf8", data: await (async()=>{${js}})() }); return true`);
(async () => {
  check("Kết nối được app", await connect()); check("App mở xong", await until("window.APP"));
  const native = await ev(`return Capacitor.isNativePlatform() && ["Camera","Filesystem","Share","App","Ai"].filter(k => !Capacitor.Plugins[k]).join()`); check("Đủ phần gắn với máy", native === "", native); shot("1-chua-co-so-lieu");
  // hiệu chỉnh tọa độ chạm: đo chỗ web nhận được so với chỗ adb chạm
  const H = +(sh("adb shell wm size").match(/x(\d+)/) || [0, 2400])[1], dpr = await ev("return devicePixelRatio"); await ev(`addEventListener("pointerdown", e => window.__y = e.clientY, { capture: true, once: true }); return 1`); const cy = Math.round(H * .3); sh(`adb shell input tap 60 ${cy}`); await sleep(700); const y = await ev("return window.__y"), off = typeof y === "number" ? cy - y * dpr : 0; check("Nhận chạm thật", typeof y === "number", { y, off });
  const tapXY = (a, b) => sh(`adb shell input tap ${Math.round(a * dpr)} ${Math.round(b * dpr + off)}`), tap = async s => { const q = await ev(`const e = document.querySelector(${JSON.stringify(s)}); if (!e) return null; e.scrollIntoView({ block: "nearest" }); const r = e.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null`); if (!Array.isArray(q)) return false; tapXY(...q); await sleep(900); return true; };
  const send = async (f, act) => { sh(act === "VIEW" ? `adb shell am start -a android.intent.action.VIEW -t application/json -d ${uri(f)} -n ${PKG}/.MainActivity` : `adb shell am start -a android.intent.action.SEND -t application/octet-stream --eu android.intent.extra.STREAM ${uri(f)} -n ${PKG}/.MainActivity`); await sleep(1500); await connect(); };
  for (const t of ["application/json", "application/octet-stream"]) check("Có tên trong bảng chia sẻ file " + t, sh(`adb shell cmd package query-activities --brief -a android.intent.action.SEND -t ${t}`).includes(PKG));

  // 1. số liệu máy tính gửi sang, nhận qua bảng chia sẻ
  check("Ghi file số liệu thử", await put("goi.json", `const m = ${JSON.stringify(model)}, s = m.seed; return JSON.stringify(DongBo.pack({ model: m, tasks: s.tasks, hist: [{ d: 20463, pct: { "HM99-001": 1, "HM99-002": 0 } }], diaries: [], date: 20463, db: { recs: [], skip: {}, vol: { "HM99-001": { u: "m³", tk: 10, th: [] } }, nk: {} } }))`) === true);
  await send("goi.json", "SEND"); check("Nhận file qua chia sẻ, mở đúng hạng mục", await until(`window.APP && APP.G && APP.G.hm === "HM99"`), await ev(`return document.getElementById("toast").textContent`)); await sleep(1500);
  const lit = await ev(`APP.V.render(); const c = document.createElement("canvas"); c.width = 100; c.height = 160; const x = c.getContext("2d"); x.drawImage(document.getElementById("cv"), 0, 0, 100, 160); const d = x.getImageData(0, 0, 100, 160).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] + "," + d[i+1] + "," + d[i+2]); return s.size`); check("Vẽ được mô hình 3D", lit > 10, lit); shot("2-mo-hinh");
  const sat = await ev(`return [getComputedStyle(document.documentElement).getPropertyValue("--sat"), document.getElementById("top").getBoundingClientRect().top, document.getElementById("nav").getBoundingClientRect().bottom - innerHeight]`); check("Không bị thanh trạng thái, thanh điều hướng che", Array.isArray(sat) && sat[1] === 0 && Math.abs(sat[2]) < 2 && parseFloat(sat[0]) > 0, sat);

  // 2. chạm khối, ghi khối lượng, chụp ảnh
  const pt = await ev(`const c = document.getElementById("cv"), r = c.getBoundingClientRect(); for (let y = .2; y < .85; y += .015) for (let x = .1; x < .9; x += .015) { const q = { clientX: r.left + r.width * x, clientY: r.top + r.height * y }, k = APP.V.pick(q); if (k && k.pt && document.elementFromPoint(q.clientX, q.clientY) === c) return [q.clientX, q.clientY]; } return null`);
  if (Array.isArray(pt)) tapXY(...pt); await sleep(1000); check("Chạm khối trên mô hình thì mở thông tin", await until(`!document.getElementById("sh").hidden && document.querySelector("#shB h2").textContent === "Cột"`, 4000), pt); shot("3-cau-kien");
  await tap('[data-a="kl"]'); await sleep(500); await tap("#kQ"); sh("adb shell input text 4.5"); await sleep(600); shot("4-khoi-luong"); await tap("#kS"); check("Ghi khối lượng bằng bàn phím điện thoại", await until(`APP.ops.length === 1 && APP.ops[0].q === 4.5`, 5000));
  await tap('[data-a="anh"]'); let cam = false; for (let i = 0; i < 16 && !cam; i++) { await sleep(500); cam = !top().includes(PKG); } shot("5-may-anh"); check("Bấm Chụp ảnh thì mở máy ảnh", cam, top()); for (let i = 0; i < 4 && !top().includes(PKG); i++) { sh("adb shell input keyevent 4"); await sleep(1500); } if (!top().includes(PKG)) { sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(1500); } await connect(); check("Quay lại từ máy ảnh, việc đã ghi vẫn còn", await until(`window.APP && APP.ops.length === 1`));

  // 3. lỗi từ Defect list, mở bằng app
  const jpg = `(() => { const c = document.createElement("canvas"); c.width = c.height = 60; c.getContext("2d").fillRect(0, 0, 60, 60); return c.toDataURL("image/jpeg").split(",")[1]; })()`, loi = (st, upd) => `return [{ app: "punch-list", v: 3, at: ${upd} }, { k: "photo", id: "p", d: ${jpg} }, { k: "item", d: { id: "x1", code: "KC-001", created: 1767600000000, updated: ${upd}, status: "${st}", hm: "HM99", moTa: "Nứt sàn (thử)", viTri: "Mái – Ô sàn (A-B)/(1-2)", before: ["p"] } }, { k: "item", d: { id: "x2", created: 1, updated: 1, status: "mo", hm: "HM08", moTa: "Khác", viTri: "" } }, { k: "end", items: 2 }].map(x => JSON.stringify(x)).join("\\n") + "\\n"`;
  await put("loi.json", loi("mo", 1767700000000)); await send("loi.json", "VIEW"); check("Nạp lỗi Defect list, chỉ lấy đúng hạng mục", await until(`window.APP && APP.db.recs.filter(r => r.type === "HT-LOI").length === 1 && APP.db.recs[0].els[0] === "san" && APP.db.recs[0].files.length === 1`), await ev(`return document.getElementById("toast").textContent`)); await sleep(800); shot("6-loi");
  await put("loi.json", loi("nghiemthu", 1767800000000)); await send("loi.json", "SEND"); check("Nạp lại thì cập nhật, không nhân đôi", await until(`window.APP && APP.db.recs.length === 1 && APP.db.recs[0].st === "dat" && APP.ops.length === 2`), await ev(`return [APP.db.recs.length, APP.ops.length]`));

  // 4. gửi về máy tính
  await ev(`APP.go("Gh"); return 1`); await sleep(500); await tap("#gG"); let chia = false; for (let i = 0; i < 16 && !chia; i++) { await sleep(500); chia = /chooser|resolver|intentresolver/i.test(top()); } shot("7-chia-se"); check("Bấm Gửi về máy tính thì mở bảng chia sẻ", chia, top());
  const ve = await ev(`const F = Capacitor.Plugins.Filesystem, L = (await F.readdir({ path: "gui", directory: "CACHE" })).files, t = (await F.readFile({ path: "gui/" + L[0].name, directory: "CACHE", encoding: "utf8" })).data, x = DongBo.read(t, "ve"), r = DongBo.apply(APP.G.db, x.ops, o => (o.ph || []).map(p => ({ name: p, rel: p }))); return [L[0].name, r.loi, r.vol, r.skip.length, Object.keys(x.photos).length]`); check("File gửi về đọc được trên máy tính", Array.isArray(ve) && ve.slice(1).join() === "1,1,0,1", ve);
  sh("adb shell input keyevent 4"); await sleep(1500); await connect();

  // 5. nút quay lại, tắt hẳn rồi mở lại
  await ev(`APP.go("Mo"); APP.openEl("san"); return 1`); await sleep(500); await ev(`document.querySelector("#shB [data-s=bu]").click(); return 1`); await ev(`document.querySelector('#shB [data-b="3"]').click(); return 1`); await sleep(1500); check("Xem từng bước thi công trên mô hình", (await ev(`const x = APP.V.dangXem(); return x && x.id + x.i`)) === "san3"); sh("adb shell input keyevent 4"); await sleep(800); check("Nút quay lại thoát xem từng bước", await ev(`return APP.V.dangXem() === null && !document.getElementById("sh").hidden`)); await ev(`document.getElementById("shX").click(); return 1`);
  await ev(`APP.go("Ct"); APP.taskSheet("HM99-002", null, true); return 1`); await sleep(500); sh("adb shell input keyevent 4"); await sleep(800); const b1 = await ev(`return document.getElementById("sh").hidden && !document.getElementById("tCt").hidden`); sh("adb shell input keyevent 4"); await sleep(800); const b2 = await ev(`return !document.getElementById("tMo").hidden`); check("Nút quay lại đóng khung rồi về Mô hình", b1 === true && b2 === true, [b1, b2]);
  await sleep(3000); sh(`adb shell am force-stop ${PKG}`); await sleep(1000); sh(`adb shell am start -n ${PKG}/.MainActivity`); await sleep(4000); await connect(); check("Tắt hẳn rồi mở lại vẫn còn đủ dữ liệu", await until(`window.APP && APP.G && APP.ops.length === 2 && APP.db.recs.length === 1`)); shot("8-mo-lai");
  check("App không bị văng", !/FATAL EXCEPTION[\s\S]{0,300}tiendo3d/.test(sh("adb logcat -d -s AndroidRuntime:E")));
  process.exit(0);
})().catch(e => { check("Bài thử chạy hết", false, e.message); process.exit(1); });
