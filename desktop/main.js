// Nhật ký thi công - bản máy tính (Electron). Giao diện dùng chung với app điện thoại (app/index.html).
const { app, BrowserWindow, ipcMain, shell, dialog, clipboard, net } = require("electron");
const path = require("path");
const fs = require("fs");

const DEF_DIR = "D:\\THE ANAM\\8. NHẬT KÝ THI CÔNG";
const CFG_FILE = () => path.join(app.getPath("userData"), "cai-dat.json");
let cfg = { diaryDir: DEF_DIR, driveDir: "", photoDir: "", tdFile: "", reportDir: "" };
function loadCfg() { try { cfg = Object.assign(cfg, JSON.parse(fs.readFileSync(CFG_FILE(), "utf8"))); } catch (e) {} autoDrive(); }

// Google Drive cho máy tính: ổ ảo (G:\My Drive, G:\Drive của tôi) hoặc thư mục phản chiếu trong hồ sơ người dùng.
const nfc = x => x.normalize("NFC").toLowerCase();
function childNamed(dir, name) {
  try { const hit = fs.readdirSync(dir).find(n => nfc(n) === nfc(name)); return hit ? path.join(dir, hit) : null; } catch (e) { return null; }
}
function driveRoots() {
  const roots = [];
  const bases = process.platform === "win32" ? "CDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(l => l + ":\\") : [];
  bases.push(app.getPath("home"));
  for (const b of bases) for (const n of ["My Drive", "Drive của tôi", "Google Drive"]) {
    const p = childNamed(b, n); if (p && okDir(p)) roots.push(p);
    if (p) { const q = childNamed(p, "My Drive") || childNamed(p, "Drive của tôi"); if (q && okDir(q)) roots.push(q); }
  }
  return roots;
}
function findFile(dir, re, depth) {
  let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return null; }
  for (const e of ents) if (e.isFile() && re.test(e.name.normalize("NFC"))) return path.join(dir, e.name);
  if (depth > 0) for (const e of ents) if (e.isDirectory() && !e.name.startsWith(".")) { const f = findFile(path.join(dir, e.name), re, depth - 1); if (f) return f; }
  return null;
}
function autoDrive() {
  if (!cfg.tdFile || !fs.existsSync(cfg.tdFile)) for (const r of driveRoots()) { const f = findFile(r, /^BAI XEP PROJECT OS.*\.xlsx$/i, 3); if (f) { cfg.tdFile = f; break; } }
  if (cfg.driveDir && cfg.photoDir) { try { saveCfg(); } catch (e) {} return; }
  for (const r of driveRoots()) {
    if (!cfg.driveDir) { const p = childNamed(r, "NHẬT KÝ THI CÔNG"); if (p) cfg.driveDir = p; }
    if (!cfg.photoDir) { const p = childNamed(r, "ẢNH NHẬT KÝ"); if (p) cfg.photoDir = p; }
  }
  try { saveCfg(); } catch (e) {}
}
function saveCfg() { fs.mkdirSync(path.dirname(CFG_FILE()), { recursive: true }); fs.writeFileSync(CFG_FILE(), JSON.stringify(cfg, null, 2)); }
const PENDING = () => path.join(app.getPath("userData"), "cho-luu");

const DIARY_RE = /^Nhat-ky-thi-cong_(\d{2})-(\d{2})-(\d{4})\.xlsx$/i;
const okDir = d => { try { return !!d && fs.statSync(d).isDirectory(); } catch (e) { return false; } };
const errText = e => e && (e.code === "EBUSY" || e.code === "EPERM") ? "file đang mở trong Excel, hãy đóng file rồi bấm Lưu lại" : (e && e.message || "lỗi");

function writeTo(dir, name, buf) {
  fs.mkdirSync(dir, { recursive: true });
  const p = path.join(dir, name);
  fs.writeFileSync(p, buf);
  return p;
}

// Lưu vào ổ D (và thư mục Google Drive đồng bộ nếu có). Ổ D chưa sẵn sàng thì giữ bản chờ, lần sau tự lưu bù.
function saveDiary(name, buf) {
  const out = { saved: [], errors: [], pending: false };
  const targets = [["ổ D", cfg.diaryDir], ["Google Drive", cfg.driveDir]].filter(t => t[1]);
  for (const [label, dir] of targets) {
    const root = path.parse(dir).root;
    if (!okDir(root) || (label === "Google Drive" && !okDir(dir))) {
      out.errors.push(label + ": chưa thấy thư mục " + dir);
      if (label === "ổ D") { writeTo(PENDING(), name, buf); out.pending = true; }
      continue;
    }
    try { writeTo(dir, name, buf); out.saved.push(label); }
    catch (e) { out.errors.push(label + ": " + errText(e)); if (label === "ổ D") { writeTo(PENDING(), name, buf); out.pending = true; } }
  }
  if (out.saved.includes("ổ D")) { try { fs.rmSync(path.join(PENDING(), name), { force: true }); } catch (e) {} }
  return out;
}
function flushPending() {
  const done = [];
  if (!okDir(PENDING()) || !okDir(path.parse(cfg.diaryDir).root)) return done;
  for (const n of fs.readdirSync(PENDING())) {
    try { const buf = fs.readFileSync(path.join(PENDING(), n)); const r = saveDiary(n, buf); if (r.saved.includes("ổ D")) done.push(n); } catch (e) {}
  }
  return done;
}

function exifTime(p) {
  try {
    const fd = fs.openSync(p, "r"); const b = Buffer.alloc(131072); const n = fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd);
    const m = b.subarray(0, n).toString("latin1").match(/(20\d\d):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);
    if (m) return { iso: `${m[1]}-${m[2]}-${m[3]}`, t: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`, exif: true };
  } catch (e) {}
  const st = fs.statSync(p), d = new Date(st.mtimeMs), pad = x => String(x).padStart(2, "0");
  const iso = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return { iso, t: iso + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()), exif: false };
}
function walk(dir, depth, out) {
  let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory() && depth > 0) walk(p, depth - 1, out);
    else if (e.isFile() && /\.(jpe?g|png|webp)$/i.test(e.name)) out.push(p);
  }
  return out;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1180, height: 860, minWidth: 420, minHeight: 600, title: "Nhật ký thi công",
    icon: path.join(__dirname, "app", "logo.jpg"), autoHideMenuBar: true, backgroundColor: "#ffffff",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, spellcheck: false }
  });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith("file:")) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); } });
  win.loadFile(path.join(__dirname, "app", "index.html"));
  return win;
}

ipcMain.handle("cfg:auto", () => { autoDrive(); return cfg; });
ipcMain.handle("cfg:get", () => Object.assign({ defDir: DEF_DIR, diaryOk: okDir(cfg.diaryDir), driveOk: !cfg.driveDir || okDir(cfg.driveDir), photoOk: !cfg.photoDir || okDir(cfg.photoDir), tdOk: !cfg.tdFile || fs.existsSync(cfg.tdFile), version: app.getVersion() }, cfg));
ipcMain.handle("cfg:set", (e, patch) => { Object.assign(cfg, patch || {}); saveCfg(); return cfg; });
ipcMain.handle("dir:pick", async (e, key) => {
  const r = await dialog.showOpenDialog({ properties: ["openDirectory", "createDirectory"], defaultPath: cfg[key] || undefined });
  if (r.canceled || !r.filePaths[0]) return null;
  cfg[key] = r.filePaths[0]; saveCfg(); return cfg[key];
});
ipcMain.handle("file:pick", async (e, key) => {
  const r = await dialog.showOpenDialog({ properties: ["openFile"], defaultPath: cfg[key] || undefined, filters: [{ name: "Excel", extensions: ["xlsx"] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  cfg[key] = r.filePaths[0]; saveCfg(); return cfg[key];
});
ipcMain.handle("td:read", () => {
  if (!cfg.tdFile || !fs.existsSync(cfg.tdFile)) autoDrive();
  if (!cfg.tdFile || !fs.existsSync(cfg.tdFile)) return null;
  const b = fs.readFileSync(cfg.tdFile), st = fs.statSync(cfg.tdFile);
  return { name: path.basename(cfg.tdFile), mtime: st.mtimeMs, data: b.buffer.slice(b.byteOffset, b.byteOffset + b.length) };
});
ipcMain.handle("report:save", async (e, name, ab) => {
  const base = okDir(cfg.reportDir) ? cfg.reportDir : okDir(path.dirname(cfg.diaryDir)) ? path.dirname(cfg.diaryDir) : app.getPath("documents");
  const r = await dialog.showSaveDialog({ defaultPath: path.join(base, path.basename(name)), filters: [{ name: "Excel", extensions: ["xlsx"] }] });
  if (r.canceled || !r.filePath) return null;
  try { fs.writeFileSync(r.filePath, Buffer.from(ab)); } catch (x) { throw new Error(errText(x)); }
  cfg.reportDir = path.dirname(r.filePath); saveCfg(); return r.filePath;
});
ipcMain.handle("path:open", async (e, p) => shell.openPath(p));
ipcMain.handle("diary:save", (e, name, ab) => saveDiary(name, Buffer.from(ab)));
ipcMain.handle("diary:flush", () => flushPending());
ipcMain.handle("diary:pending", () => okDir(PENDING()) ? fs.readdirSync(PENDING()) : []);
ipcMain.handle("diary:list", () => {
  if (!okDir(cfg.diaryDir)) return [];
  return fs.readdirSync(cfg.diaryDir).filter(n => DIARY_RE.test(n)).map(n => {
    const m = n.match(DIARY_RE), st = fs.statSync(path.join(cfg.diaryDir, n));
    return { name: n, iso: `${m[3]}-${m[2]}-${m[1]}`, mtime: st.mtimeMs, size: st.size };
  });
});
ipcMain.handle("diary:read", (e, name) => { const b = fs.readFileSync(path.join(cfg.diaryDir, path.basename(name))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); });
ipcMain.handle("file:open", async (e, name, ab) => {
  let p = path.join(cfg.diaryDir, path.basename(name));
  if (!fs.existsSync(p) && ab) p = writeTo(path.join(app.getPath("temp"), "nhat-ky"), path.basename(name), Buffer.from(ab));
  const err = await shell.openPath(p); return err || "";
});
ipcMain.handle("file:reveal", (e, name) => {
  const p = path.join(cfg.diaryDir, path.basename(name));
  if (fs.existsSync(p)) shell.showItemInFolder(p); else if (okDir(cfg.diaryDir)) shell.openPath(cfg.diaryDir); else return false;
  return true;
});
ipcMain.handle("file:saveAs", async (e, name, ab) => {
  const r = await dialog.showSaveDialog({ defaultPath: path.join(okDir(cfg.diaryDir) ? cfg.diaryDir : app.getPath("documents"), path.basename(name)), filters: [{ name: "Excel", extensions: ["xlsx"] }] });
  if (r.canceled || !r.filePath) return null;
  try { fs.writeFileSync(r.filePath, Buffer.from(ab)); return r.filePath; } catch (x) { throw new Error(errText(x)); }
});
ipcMain.handle("photos:for", (e, iso) => {
  if (!okDir(cfg.photoDir)) return { dir: false, list: [] };
  const list = walk(cfg.photoDir, 3, []).map(p => Object.assign({ p }, exifTime(p))).filter(x => x.iso === iso).sort((a, b) => a.t < b.t ? -1 : 1);
  return { dir: true, list: list.map(x => { const b = fs.readFileSync(x.p); return { name: path.basename(x.p), t: x.t, data: b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; }) };
});
ipcMain.handle("clip:read", () => clipboard.readText());
ipcMain.handle("clip:write", (e, t) => { clipboard.writeText(String(t || "")); return true; });
ipcMain.handle("net:online", () => net.isOnline());

app.whenReady().then(() => { loadCfg(); createWindow(); });
app.on("window-all-closed", () => app.quit());
