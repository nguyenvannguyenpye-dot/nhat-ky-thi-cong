// Tiến độ 3D - bản máy tính (Electron): đọc file tiến độ + thư mục nhật ký trên máy, tự nạp lại khi file đổi.
const { app, BrowserWindow, ipcMain, shell, dialog, clipboard } = require("electron");
const path = require("path"), fs = require("fs");

const D_TD = "D:\\THE ANAM\\9. BÁO CÁO TUẦN\\Tiến độ thi công.xlsx", D_NK = "D:\\THE ANAM\\8. NHẬT KÝ THI CÔNG";
const DIARY = /^Nhat-ky-thi-cong_(\d{2})-(\d{2})-(\d{4}).*\.xlsx$/i, TD = /^Tiến độ thi công.*\.xlsx$/i;
const user = f => path.join(app.getPath("userData"), f);
let cfg = { tdFile: "", diaryDir: "" }, win = null;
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

// Mô hình không nằm trong bộ cài (kho công khai): lấy file <mã>.model.json người dùng tải về, rồi giữ một bản trong userData.
const MODEL = /^HM\d+.*\.json$/i, okModel = m => !!(m && m.code && Array.isArray(m.elements) && m.elements.length && m.grid && m.levels);
function findModel() {
  const own = user("mo-hinh.json"), dirs = [app.getPath("downloads"), app.getPath("desktop"), path.dirname(D_TD)], c = [];
  for (const d of dirs) for (const n of list(d)) if (MODEL.test(n)) { try { c.push([fs.statSync(path.join(d, n)).mtimeMs, path.join(d, n)]); } catch (e) { /* bỏ qua */ } }
  c.sort((x, y) => y[0] - x[0]); const cur = readJson(own, null), ver = m => (m && m.version) || "";
  for (const [, f] of c) { const m = readJson(f, null); if (okModel(m)) { if (!okModel(cur) || ver(m) > ver(cur)) { writeJson(own, m); return m; } break; } }
  return okModel(cur) ? cur : null;
}
ipcMain.handle("model:get", () => {
  const dir = path.join(__dirname, "app", "data"), f = list(dir).filter(n => MODEL.test(n)).map(n => path.join(dir, n))[0], m = findModel() || (f ? readJson(f, null) : null);
  return { model: m, seed: (m && m.seed) || readJson(path.join(dir, "seed.json"), null) };
});
ipcMain.handle("model:pick", async () => {
  const r = await dialog.showOpenDialog(win, { properties: ["openFile"], defaultPath: app.getPath("downloads"), filters: [{ name: "Mô hình 3D", extensions: ["json"] }] }); if (r.canceled || !r.filePaths[0]) return null;
  const m = readJson(r.filePaths[0], null); if (!okModel(m)) return { err: `File "${path.basename(r.filePaths[0])}" không phải mô hình 3D của phần mềm` }; writeJson(user("mo-hinh.json"), m); return { ok: true };
});
ipcMain.handle("td:read", () => { const f = findTd(); if (!f) return null; const st = fs.statSync(f); watch(f); return { path: f, name: path.basename(f), date: localIso(st.mtimeMs), picked: f === cfg.tdFile, data: buf(f) }; });
ipcMain.handle("nk:list", () => {
  const d = findNk(); if (!d) return { dir: null, files: [] }; const best = new Map();
  for (const n of list(d)) { const m = n.match(DIARY); if (!m) continue; let st; try { st = fs.statSync(path.join(d, n)); } catch (e) { continue; } const iso = `${m[3]}-${m[2]}-${m[1]}`, o = best.get(iso); if (!o || st.mtimeMs > o.mtime) best.set(iso, { name: n, iso, mtime: st.mtimeMs }); }
  return { dir: d, files: [...best.values()].sort((a, b) => a.iso < b.iso ? 1 : -1) };
});
ipcMain.handle("nk:read", (e, name) => { const d = findNk(); return d ? buf(path.join(d, path.basename(name))) : null; });
ipcMain.handle("store:get", (e, k) => readJson(user(path.basename(k) + ".json"), null));
ipcMain.handle("store:set", (e, k, v) => { writeJson(user(path.basename(k) + ".json"), v); return true; });
ipcMain.handle("cfg:get", () => ({ tdFile: findTd(), diaryDir: findNk(), autoTd: !isFile(cfg.tdFile), autoNk: !isDir(cfg.diaryDir), version: app.getVersion() }));
ipcMain.handle("cfg:pick", async (e, k) => {
  const o = k === "diaryDir" ? { properties: ["openDirectory"] } : { properties: ["openFile"], filters: [{ name: "Excel", extensions: ["xlsx"] }] };
  const r = await dialog.showOpenDialog(win, o); if (r.canceled || !r.filePaths[0] || !(k in cfg)) return null; cfg[k] = r.filePaths[0]; writeJson(user("cai-dat.json"), cfg); return cfg[k];
});
ipcMain.handle("cfg:auto", () => { cfg.tdFile = ""; cfg.diaryDir = ""; roots = null; writeJson(user("cai-dat.json"), cfg); return true; });
ipcMain.handle("ai:open", async (e, text) => { await clipboard.writeText(String(text)); return shell.openExternal("https://claude.ai/new"); });

// theo dõi file tiến độ: Excel lưu xong thì giao diện tự nạp lại
let watched = null;
function watch(f) {
  if (watched === f) return; if (watched) fs.unwatchFile(watched); watched = f;
  fs.watchFile(f, { interval: 4000 }, (a, b) => { if (a.mtimeMs && a.mtimeMs !== b.mtimeMs && win && !win.isDestroyed()) win.webContents.send("td:changed"); });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    Object.assign(cfg, readJson(user("cai-dat.json"), {}));
    win = new BrowserWindow({ width: 1440, height: 900, minWidth: 1080, minHeight: 680, title: "Tiến độ 3D", autoHideMenuBar: true, backgroundColor: "#eef1f5", show: false, webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" })); win.webContents.on("will-navigate", (e, url) => { if (url !== win.webContents.getURL()) e.preventDefault(); }); // vẫn cho tải lại chính trang này
    win.once("ready-to-show", () => { if (!process.env.TD3D_TEST) win.maximize(); win.show(); });
    win.loadFile(path.join(__dirname, "app", "index.html"));
  });
  app.on("window-all-closed", () => app.quit());
}
