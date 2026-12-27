// Tiến độ 3D - bản máy tính (Electron): đọc file tiến độ + thư mục nhật ký trên máy, tự nạp lại khi file đổi.
const { app, BrowserWindow, ipcMain, shell, dialog, clipboard } = require("electron");
const path = require("path"), fs = require("fs");

const D_TD = "D:\\THE ANAM\\9. BÁO CÁO TUẦN\\Tiến độ thi công.xlsx", D_NK = "D:\\THE ANAM\\8. NHẬT KÝ THI CÔNG";
const DIARY = /^Nhat-ky-thi-cong_(\d{2})-(\d{2})-(\d{4}).*\.xlsx$/i, TD = /^Tiến độ thi công.*\.xlsx$/i;
const user = f => path.join(app.getPath("userData"), f);
let cfg = { tdFile: "", diaryDir: "", osFile: "", hsDir: "", open: "" }, win = null;
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "")); } catch (e) { return d; } };
function writeJson(f, v) { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = f + ".tmp"; fs.writeFileSync(t, JSON.stringify(v)); fs.renameSync(t, f); }
const isFile = f => { try { return !!f && fs.statSync(f).isFile(); } catch (e) { return false; } };
const isDir = f => { try { return !!f && fs.statSync(f).isDirectory(); } catch (e) { return false; } };
const nfc = s => s.normalize("NFC"), list = d => { try { return fs.readdirSync(d); } catch (e) { return []; } };
const child = (d, n) => { const h = list(d).find(x => nfc(x).toLowerCase() === nfc(n).toLowerCase()); return h ? path.join(d, h) : null; };

// Google Drive cho máy tính (nếu có cài): ổ ảo hoặc thư mục phản chiếu
function driveRoots() {
  const out = [], bases = process.platform === "win32" ? "CDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(l => l + ":\\") : []; bases.push(app.getPath("home"));
  for (const b of bases) for (const n of ["My Drive", "Drive của tôi", "Google Drive"]) { const p = child(b, n); if (p && isDir(p)) { out.push(p); for (const m of ["My Drive", "Drive của tôi"]) { const q = child(p, m); if (q) out.push(q); } } }
  return out;
}
let roots = null; const drives = () => roots || (roots = driveRoots());
function findTd() {
  if (isFile(cfg.tdFile)) return cfg.tdFile;
  const c = isFile(D_TD) ? [D_TD] : [];
  for (const r of drives()) { const d = child(r, "TIẾN ĐỘ"); if (d) for (const n of list(d)) if (TD.test(nfc(n))) c.push(path.join(d, n)); }
  const t = c.map(f => { try { return [fs.statSync(f).mtimeMs, f]; } catch (e) { return null; } }).filter(Boolean).sort((a, b) => b[0] - a[0]); return t.length ? t[0][1] : null;
}
function findNk() {
  if (isDir(cfg.diaryDir)) return cfg.diaryDir; if (isDir(D_NK)) return D_NK;
  for (const r of drives()) { const d = child(r, "NHẬT KÝ THI CÔNG"); if (d && isDir(d)) return d; } return null;
}
const buf = f => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const localIso = ms => { const d = new Date(ms), p = x => String(x).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };

// Mô hình và mặt bằng không nằm trong bộ cài (kho công khai): lấy file người dùng tải về, rồi giữ mỗi hạng mục một bản trong userData/mo-hinh.
const MODEL = /^(HM\d+|TMB|MAU).*\.json$/i, SITE = "TMB", MAU = "MAU", dirM = () => user("mo-hinh"), fileM = code => path.join(dirM(), path.basename(code) + ".json");
const okModel = m => !!(m && /^HM\d+[A-Z]?$/.test(m.code) && Array.isArray(m.elements) && m.elements.length && m.grid && m.levels);
const okSite = m => !!(m && m.code === SITE && Array.isArray(m.items) && m.items.length && m.img), okForms = m => !!(m && m.code === MAU && m.forms && Object.values(m.forms).every(f => f && f.name && f.docx)), okAny = m => okModel(m) || okSite(m) || okForms(m), ver = m => (m && m.version) || "";
let index = null; // { mã: { name, version } } và các file đã xét, để không phải đọc lại file lớn mỗi lần đổi màn
function keep(m) { writeJson(fileM(m.code), m); index.items[m.code] = { name: m.name || m.code, version: ver(m), osName: m.osName }; writeJson(user("mo-hinh-ds.json"), index); }
function scan() {
  if (!index) {
    index = readJson(user("mo-hinh-ds.json"), null) || { items: {}, seen: {} }; for (const c of Object.keys(index.items)) if (!isFile(fileM(c))) { delete index.items[c]; index.seen = {}; }
    const old = readJson(user("mo-hinh.json"), null); if (okModel(old)) { if (!index.items[old.code] || ver(old) > index.items[old.code].version) keep(old); fs.rmSync(user("mo-hinh.json"), { force: true }); } // bản 0.1.x chỉ giữ một mô hình
  }
  const c = []; for (const d of [app.getPath("downloads"), app.getPath("desktop"), path.dirname(D_TD)]) for (const n of list(d)) if (MODEL.test(n)) { try { const f = path.join(d, n), st = fs.statSync(f); c.push([st.mtimeMs, f, st.mtimeMs + "|" + st.size]); } catch (e) { /* bỏ qua */ } }
  let dirty = false; for (const [, f, k] of c.sort((x, y) => x[0] - y[0])) { if (index.seen[f] === k) continue; const m = readJson(f, null); index.seen[f] = k; dirty = true; if (okAny(m) && (!index.items[m.code] || ver(m) > index.items[m.code].version)) keep(m); }
  if (dirty) writeJson(user("mo-hinh-ds.json"), index); return index.items;
}
const models = () => Object.entries(scan()).filter(([c]) => c !== SITE && c !== MAU).map(([code, x]) => ({ code, name: x.name })).sort((a, b) => a.code < b.code ? -1 : 1);
const show = page => win.loadFile(path.join(__dirname, "app", page));
// Hạng mục có tiến độ nhưng chưa có mô hình 3D: vẫn mở được để quản lý công tác và hồ sơ
function bare(code) {
  if (!code || !scan()[SITE] || scan()[code]) return null; const s = readJson(fileM(SITE), null), it = s && s.items.find(x => x.code === code), sd = (s && s.seed) || { tasks: [] }; if (!it || it.noTask) return null; const hm = it.hm || it.code;
  return { model: { code, hm, name: it.name, version: "", source: "Chưa có mô hình 3D", grid: {}, levels: [], rules: [], space: [], elements: [] }, seed: { date: sd.date, tasks: sd.tasks.filter(t => t.hm === hm), holidays: sd.holidays || [], history: sd.history || [], diaries: [] } };
}
ipcMain.handle("model:get", () => {
  const b = bare(cfg.open); if (b) return { ...b, list: [...models(), { code: b.model.code, name: b.model.name }], site: true };
  const L = models(), code = L.some(x => x.code === cfg.open) ? cfg.open : L.length ? L[0].code : null; if (code) { const m = readJson(fileM(code), null); return { model: m, seed: (m && m.seed) || null, list: L, site: !!scan()[SITE] }; }
  const dir = path.join(__dirname, "app", "data"), f = list(dir).filter(n => MODEL.test(n)).map(n => path.join(dir, n))[0], m = f ? readJson(f, null) : null;
  return { model: m, seed: (m && m.seed) || readJson(path.join(dir, "seed.json"), null), list: L, site: !!scan()[SITE] };
});
ipcMain.handle("site:get", () => ({ site: scan()[SITE] ? readJson(fileM(SITE), null) : null, models: models().map(x => x.code) }));
ipcMain.handle("nav", (e, code) => { if (code && code !== SITE && code !== MAU) { cfg.open = code; writeJson(user("cai-dat.json"), cfg); show("index.html"); } else show("site.html"); return true; });
ipcMain.handle("model:pick", async () => {
  const r = await dialog.showOpenDialog(win, { properties: ["openFile"], defaultPath: app.getPath("downloads"), filters: [{ name: "Mô hình 3D hoặc mặt bằng", extensions: ["json"] }] }); if (r.canceled || !r.filePaths[0]) return null;
  const m = readJson(r.filePaths[0], null); if (!okAny(m)) return { err: `File "${path.basename(r.filePaths[0])}" không phải mô hình 3D của phần mềm` }; scan(); keep(m); return { ok: true, code: m.code };
});
// Bảng giám sát chung nhiều hạng mục: file người dùng chọn, hoặc file có tên ghi trong mặt bằng, bản mới nhất
function findOs() {
  if (isFile(cfg.osFile)) return cfg.osFile; const it = scan()[SITE], key = it && it.osName && nfc(it.osName).toLowerCase(); if (!key) return null; const c = [];
  for (const d of [app.getPath("downloads"), app.getPath("desktop"), path.dirname(D_TD), ...drives()]) for (const n of list(d)) if (/\.xlsx$/i.test(n) && nfc(n).toLowerCase().startsWith(key)) { try { c.push([fs.statSync(path.join(d, n)).mtimeMs, path.join(d, n)]); } catch (e) { /* bỏ qua */ } }
  c.sort((a, b) => b[0] - a[0]); return c.length ? c[0][1] : null;
}
ipcMain.handle("os:read", () => { const f = findOs(); if (!f) return null; const st = fs.statSync(f); watch(f, "os"); return { path: f, name: path.basename(f), date: localIso(st.mtimeMs), picked: f === cfg.osFile, data: buf(f) }; });
ipcMain.handle("td:read", () => { const f = findTd(); if (!f) return null; const st = fs.statSync(f); watch(f, "td"); return { path: f, name: path.basename(f), date: localIso(st.mtimeMs), picked: f === cfg.tdFile, data: buf(f) }; });
ipcMain.handle("nk:list", () => {
  const d = findNk(); if (!d) return { dir: null, files: [] }; const best = new Map();
  for (const n of list(d)) { const m = n.match(DIARY); if (!m) continue; let st; try { st = fs.statSync(path.join(d, n)); } catch (e) { continue; } const iso = `${m[3]}-${m[2]}-${m[1]}`, o = best.get(iso); if (!o || st.mtimeMs > o.mtime) best.set(iso, { name: n, iso, mtime: st.mtimeMs }); }
  return { dir: d, files: [...best.values()].sort((a, b) => a.iso < b.iso ? 1 : -1) };
});
ipcMain.handle("nk:read", (e, name) => { const d = findNk(); return d ? buf(path.join(d, path.basename(name))) : null; });
ipcMain.handle("store:get", (e, k) => readJson(user(path.basename(k) + ".json"), null));
ipcMain.handle("store:set", (e, k, v) => { writeJson(user(path.basename(k) + ".json"), v); return true; });
ipcMain.handle("cfg:get", () => ({ tdFile: findTd(), diaryDir: findNk(), osFile: findOs(), hsDir: hsRoot(), autoTd: !isFile(cfg.tdFile), autoNk: !isDir(cfg.diaryDir), version: app.getVersion() }));
ipcMain.handle("cfg:pick", async (e, k) => {
  const o = k === "diaryDir" || k === "hsDir" ? { properties: ["openDirectory"] } : { properties: ["openFile"], filters: [{ name: "Excel", extensions: ["xlsx"] }] };
  const r = await dialog.showOpenDialog(win, o); if (r.canceled || !r.filePaths[0] || !(k in cfg)) return null; cfg[k] = r.filePaths[0]; writeJson(user("cai-dat.json"), cfg); return cfg[k];
});
ipcMain.handle("cfg:auto", () => { cfg.tdFile = ""; cfg.diaryDir = ""; cfg.osFile = ""; roots = null; writeJson(user("cai-dat.json"), cfg); return true; });
ipcMain.handle("ai:open", async (e, text) => { await clipboard.writeText(String(text)); return shell.openExternal("https://claude.ai/new"); });

// theo dõi file tiến độ và bảng giám sát chung: Excel lưu xong thì giao diện tự nạp lại
const watched = {};
function watch(f, k) {
  if (watched[k] === f) return; if (watched[k]) fs.unwatchFile(watched[k]); watched[k] = f;
  fs.watchFile(f, { interval: 4000 }, (a, b) => { if (a.mtimeMs && a.mtimeMs !== b.mtimeMs && win && !win.isDestroyed()) win.webContents.send("td:changed"); });
}

// ---------- hồ sơ: mỗi hạng mục một thư mục, gồm ho-so.json và bản sao các file đính kèm ----------
const HM = /^HM\d+[A-Z]?$/, ATT = ["pdf", "doc", "docx", "xls", "xlsx", "jpg", "jpeg", "png", "heic", "webp", "dwg", "dxf", "txt", "zip", "msg", "eml"];
const hsRoot = () => cfg.hsDir || path.join(app.getPath("documents"), "Hồ sơ Tiến độ 3D"), hsDir = hm => { if (!HM.test(hm)) throw new Error("Mã hạng mục không hợp lệ"); return path.join(hsRoot(), hm); };
const clean = s => nfc(String(s)).replace(/[<>:"/\\|?*\x00-\x1f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 90).replace(/[. ]+$/, "") || "ho so";
const inside = (d, rel) => { const f = path.resolve(d, String(rel)); if (!f.startsWith(path.resolve(d) + path.sep)) throw new Error("Đường dẫn không hợp lệ"); return f; };
const free = f => { const e = path.extname(f), b = f.slice(0, -e.length || undefined); let g = f, n = 2; while (fs.existsSync(g)) g = `${b} (${n++})${e}`; return g; };
const extOk = f => ATT.includes(path.extname(f).slice(1).toLowerCase());
ipcMain.handle("hs:get", (e, hm) => {
  const d = hsDir(hm), f = path.join(d, "ho-so.json"); let v = null;
  if (fs.existsSync(f)) { try { v = JSON.parse(fs.readFileSync(f, "utf8")); if (!Array.isArray(v.recs)) throw 0; } catch (x) { throw new Error(`Không đọc được ${f}. Bản sao từng ngày nằm trong thư mục "sao-luu" cạnh đó.`); } } // không coi như trống, kẻo lần lưu sau ghi đè mất
  return { dir: d, recs: (v && v.recs) || [], skip: (v && v.skip) || {}, vol: (v && v.vol) || {}, nk: (v && v.nk) || {}, dt: (v && v.dt) || [] };
});
ipcMain.handle("hs:save", (e, hm, v) => {
  if (!v || !Array.isArray(v.recs)) throw new Error("Dữ liệu hồ sơ không hợp lệ"); const d = hsDir(hm), f = path.join(d, "ho-so.json"), b = path.join(d, "sao-luu", `ho-so_${localIso(Date.now())}.json`);
  if (isFile(f) && !isFile(b)) { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(f, b); } writeJson(f, { v: 1, hm, recs: v.recs, skip: v.skip || {}, vol: v.vol || {}, nk: v.nk || {}, dt: v.dt || [] }); return true;
});
ipcMain.handle("hs:attach", async (e, hm, folder) => {
  const r = await dialog.showOpenDialog(win, { title: "Chọn file hồ sơ", properties: ["openFile", "multiSelections"], filters: [{ name: "Hồ sơ", extensions: ATT }] }); if (r.canceled) return [];
  const d = path.join(hsDir(hm), clean(folder)); fs.mkdirSync(d, { recursive: true }); return r.filePaths.filter(extOk).map(p => { const g = free(path.join(d, clean(path.basename(p, path.extname(p))) + path.extname(p))); fs.copyFileSync(p, g); return { name: path.basename(g), rel: path.relative(hsDir(hm), g).split(path.sep).join("/") }; });
});
ipcMain.handle("hs:write", (e, hm, folder, name, data) => { const x = path.extname(name).toLowerCase(); if (![".docx", ".jpg", ".jpeg", ".png"].includes(x)) throw new Error("Loại file không ghi được"); const d = path.join(hsDir(hm), clean(folder)); fs.mkdirSync(d, { recursive: true }); const f0 = path.join(d, clean(path.basename(name, path.extname(name))) + x), g = folder === "vi-du" ? f0 : free(f0); fs.writeFileSync(g, Buffer.from(data)); return { name: path.basename(g), rel: path.relative(hsDir(hm), g).split(path.sep).join("/") }; });
ipcMain.handle("hs:open", async (e, hm, rel) => { const f = rel ? inside(hsDir(hm), rel) : hsDir(hm); if (!rel) fs.mkdirSync(f, { recursive: true }); if (!fs.existsSync(f)) return "Không thấy file " + path.basename(f); if (rel && !extOk(f)) return "Loại file này không mở được từ phần mềm"; return process.env.TD3D_TEST ? "" : shell.openPath(f); });
const IMG = /\.(jpe?g|png|webp)$/i;
ipcMain.handle("hs:img", (e, hm, rel) => { const f = inside(hsDir(hm), rel); return IMG.test(f) && isFile(f) && fs.statSync(f).size < 3e7 ? buf(f) : null; });
// Nhận lỗi từ hai app điện thoại: file sao lưu của Defect list hoặc file chuyển của Chụp lỗi nhanh (mỗi dòng một JSON).
// Ảnh nằm trước danh sách lỗi nên đọc hai lượt: lượt đầu lấy lỗi, lượt sau chỉ ghi ảnh của lỗi mới hoặc vừa sửa. have: { mã nguồn: lần sửa cuối }
ipcMain.handle("hs:loi", async (e, hm, have, folder) => {
  const r = await dialog.showOpenDialog(win, { title: "Chọn file lỗi", properties: ["openFile"], defaultPath: app.getPath("downloads"), filters: [{ name: "File từ Defect list hoặc Chụp lỗi nhanh", extensions: ["json"] }] }); if (r.canceled || !r.filePaths[0]) return null;
  const { readLoi } = require("./loi-doc.js"), d = path.join(hsDir(hm), clean(folder)); return readLoi(r.filePaths[0], hm, have || {}, (name, data) => { fs.mkdirSync(d, { recursive: true }); const g = free(path.join(d, clean(name) + ".jpg")); fs.writeFileSync(g, data); return { name: path.basename(g), rel: path.relative(hsDir(hm), g).split(path.sep).join("/") }; });
});
// Chuyển dữ liệu với điện thoại bằng file .json
ipcMain.handle("hs:goi", async (e, hm, text) => {
  if (!HM.test(hm) || typeof text !== "string") throw new Error("Dữ liệu không hợp lệ"); const r = await dialog.showSaveDialog(win, { title: "Lưu file gửi sang điện thoại", defaultPath: path.join(app.getPath("downloads"), `${hm} gui dien thoai ${localIso(Date.now())}.json`), filters: [{ name: "File chuyển dữ liệu", extensions: ["json"] }] }); if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, text); if (!process.env.TD3D_TEST) shell.showItemInFolder(r.filePath); return { name: path.basename(r.filePath) };
});
ipcMain.handle("hs:nhan", async () => {
  const r = await dialog.showOpenDialog(win, { title: "Chọn file điện thoại gửi về", properties: ["openFile"], defaultPath: app.getPath("downloads"), filters: [{ name: "File chuyển dữ liệu", extensions: ["json"] }] }); if (r.canceled || !r.filePaths[0]) return null;
  if (fs.statSync(r.filePaths[0]).size > 4e8) throw new Error("File quá lớn"); return fs.readFileSync(r.filePaths[0], "utf8");
});
// Mẫu biên bản của dự án: tách thành file Word trong thư mục "Mẫu biên bản" để người dùng sửa được; file đã có thì giữ nguyên
ipcMain.handle("hs:forms", (e, hm) => {
  const p = scan()[MAU] ? readJson(fileM(MAU), null) : null, d = path.join(hsRoot(), "Mẫu biên bản"), re = /^([A-Z]{2}-[A-Z]{2}) .*\.docx$/, out = {}, have = new Set(list(d).map(n => (nfc(n).match(re) || [])[1]));
  if (p) for (const [k, f] of Object.entries(p.forms)) if (/^[A-Z]{2}-[A-Z]{2}$/.test(k) && !have.has(k)) { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, `${k} ${clean(f.name)}.docx`), Buffer.from(f.docx, "base64")); }
  for (const n of list(d).sort()) { const m = nfc(n).match(re); if (m && !out[m[1]]) out[m[1]] = { name: n, data: buf(path.join(d, n)) }; } return { forms: out, info: (p && p.info && p.info[hm]) || {}, dir: d };
});
// Hồ sơ bị xóa không mất hẳn: file chuyển vào thư mục "da-xoa"
ipcMain.handle("hs:trash", (e, hm, rels) => { const d = hsDir(hm), t = path.join(d, "da-xoa"); for (const r of rels) { const f = inside(d, r); if (isFile(f)) { fs.mkdirSync(t, { recursive: true }); fs.renameSync(f, free(path.join(t, path.basename(f)))); } } return true; });
ipcMain.handle("hs:export", async (e, hm, name, html, files, pdf) => {
  const d = hsDir(hm), out = free(path.join(d, "xuat", clean(name))); fs.mkdirSync(out, { recursive: true }); const tmp = path.join(app.getPath("temp"), `td3d-${process.pid}-${Date.now()}.html`), w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } }), lost = [];
  try { fs.writeFileSync(tmp, html); await w.loadFile(tmp); fs.writeFileSync(path.join(out, pdf ? clean(path.basename(String(pdf), ".pdf")) + ".pdf" : "00 Ly lich ho so.pdf"), await w.webContents.printToPDF({ pageSize: "A4", landscape: true, printBackground: true, displayHeaderFooter: true, headerTemplate: "<span></span>", footerTemplate: '<div style="font-size:8px;width:100%;text-align:center">Trang <span class="pageNumber"></span>/<span class="totalPages"></span></div>', margins: { top: .6, bottom: .6, left: .6, right: .6 } })); } finally { w.destroy(); fs.rmSync(tmp, { force: true }); }
  let n = 0; for (const x of files) { const f = inside(d, x.rel); if (!isFile(f)) { lost.push(path.basename(f)); continue; } const g = path.join(out, clean(x.dir)); fs.mkdirSync(g, { recursive: true }); fs.copyFileSync(f, free(path.join(g, path.basename(f)))); n++; }
  if (!process.env.TD3D_TEST) shell.openPath(out); return { dir: out, n, lost };
});

app.commandLine.appendSwitch("lang", "vi"); // ô ngày hiện dd/mm/yyyy
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    Object.assign(cfg, readJson(user("cai-dat.json"), {}));
    win = new BrowserWindow({ width: 1440, height: 900, minWidth: 1080, minHeight: 680, title: "Tiến độ 3D", autoHideMenuBar: true, backgroundColor: "#eef1f5", show: false, ...(process.platform === "win32" ? { titleBarStyle: "hidden", titleBarOverlay: { color: "#14365c", symbolColor: "#ffffff", height: 28 } } : {}), webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" })); win.webContents.on("will-navigate", (e, url) => { if (url !== win.webContents.getURL()) e.preventDefault(); }); // vẫn cho tải lại chính trang này
    win.once("ready-to-show", () => { if (!process.env.TD3D_TEST) win.maximize(); win.show(); });
    show(scan()[SITE] ? "site.html" : "index.html");
  });
  app.on("window-all-closed", () => app.quit());
}
