// Tiến độ 3D - bản máy tính (Electron): đọc file tiến độ + thư mục nhật ký trên máy, tự nạp lại khi file đổi.
const { app, BrowserWindow, ipcMain, shell, dialog, clipboard } = require("electron");
const path = require("path"), fs = require("fs"), Anh = require("./app/anh.js");

const D_TD = "D:\\THE ANAM\\9. BÁO CÁO TUẦN\\Tiến độ thi công.xlsx", D_NK = "D:\\THE ANAM\\8. NHẬT KÝ THI CÔNG";
const DIARY = /(?<!\d)(\d{1,2})[-._ ](\d{1,2})[-._ ](\d{4})(?!\d)/, TD = /^Tiến độ thi công.*\.xlsx$/i;
const user = f => path.join(app.getPath("userData"), f);
let kn = null; let cfg = { tdFile: "", diaryDir: "", osFile: "", driveDir: "", hsDir: "", open: "", claude: true, claudeGhi: true }, win = null;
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
// Thư mục Google Drive người dùng chọn thêm: gom mọi file Excel trong đó, nhớ 10 giây để không quét liên tục. null = Drive đang mất kết nối.
let quet = { t: 0, L: null }; const ANH = /^ANH-\d{4}-\d{2}-\d{2}.*\.json$/i;
// Lối tắt trong Google Drive hiện trên Windows là file .lnk: tìm tới file hoặc thư mục gốc
const loiTat = p => { if (process.platform !== "win32" || !/\.lnk$/i.test(p)) return null; try { return shell.readShortcutLink(p).target || null; } catch (e) { return null; } };
function drv() {
  if (!cfg.driveDir) return []; if (Date.now() - quet.t < 10000) return quet.L; let n = 0; const L = [];
  const go = (d, rel, cap) => { for (const x of fs.readdirSync(d, { withFileTypes: true })) { if (++n > 4000) return; const p = path.join(d, x.name), r = rel ? rel + "/" + x.name : x.name; if (x.isDirectory()) { if (cap < 4 && !x.name.startsWith(".")) try { go(p, r, cap + 1); } catch (e) { /* thư mục con không đọc được */ } } else if (/\.lnk$/i.test(x.name)) { const t = loiTat(p); if (t && isDir(t)) { if (cap < 4) try { go(t, r, cap + 1); } catch (e) { /* lối tắt hỏng */ } } else if (t && /\.xlsx$/i.test(t)) try { const st = fs.statSync(t); L.push({ f: t, rel: r, name: nfc(path.win32.basename(t)), ms: st.mtimeMs, size: st.size }); } catch (e) { /* lối tắt trỏ tới file không còn */ } } else if ((/\.xlsx$/i.test(x.name) && !/^[~.]/.test(x.name)) || ANH.test(x.name)) try { const st = fs.statSync(p); L.push({ f: p, rel: r, name: nfc(x.name), ms: st.mtimeMs, size: st.size }); } catch (e) { /* bỏ qua */ } } };
  try { go(cfg.driveDir, "", 0); quet = { t: Date.now(), L }; } catch (e) { quet = { t: Date.now(), L: null }; } return quet.L;
}
const tuoi = f => { try { const st = fs.statSync(f); return st.isFile() ? { f, ms: st.mtimeMs } : null; } catch (e) { return null; } }, moiTruoc = L => L.filter(Boolean).sort((a, b) => b.ms - a.ms);
// file tiến độ (td) và bảng giám sát chung (os): các file tìm thấy trên máy và trên Drive, mới nhất đứng đầu
function dsFile(k) {
  const may = [], chon = cfg[k + "File"], key = k === "os" ? ((scan()[SITE] || {}).osName || "") && nfc(scan()[SITE].osName).toLowerCase() : "", dung = n => k === "td" ? TD.test(n) : !!key && /\.xlsx$/i.test(n) && n.toLowerCase().startsWith(key);
  if (isFile(chon)) may.push(chon); else if (k === "td") { may.push(D_TD); for (const r of drives()) { const d = child(r, "TIẾN ĐỘ"); if (d) for (const n of list(d)) if (dung(nfc(n))) may.push(path.join(d, n)); } }
  else for (const d of [app.getPath("downloads"), app.getPath("desktop"), path.dirname(D_TD), ...drives()]) for (const n of list(d)) if (dung(nfc(n))) may.push(path.join(d, n));
  return moiTruoc([...may.map(tuoi), ...(drv() || []).filter(x => dung(x.name)).map(x => ({ f: x.f, ms: x.ms, drive: true }))]);
}
// Mỗi lần đọc được file trên Drive thì giữ một bản trong máy; Drive mất kết nối thì dùng bản đó nếu nó mới hơn file trên máy.
const luuF = k => user(path.join("ban-luu", k + ".xlsx")), luuM = k => user(path.join("ban-luu", k + ".json"));
function docFile(k) {
  const c = dsFile(k), m = readJson(luuM(k), null), cu = m && cfg.driveDir && m.dir === cfg.driveDir && isFile(luuF(k)) ? { f: m.path, ms: m.ms, drive: true, luu: true } : null;
  if (cu && drv() === null) { c.push(cu); c.sort((a, b) => b.ms - a.ms); }
  for (const x of c) {
    let data; try { data = buf(x.luu ? luuF(k) : x.f); } catch (e) { if (!x.drive || x.luu || !cu || cu.f !== x.f) continue; x.luu = true; x.ms = cu.ms; try { data = buf(luuF(k)); } catch (e2) { continue; } } // file chỉ nằm trên mây, đang không có mạng
    if (x.drive && !x.luu && (!m || m.path !== x.f || m.ms !== x.ms)) try { fs.mkdirSync(user("ban-luu"), { recursive: true }); fs.writeFileSync(luuF(k), Buffer.from(data)); writeJson(luuM(k), { path: x.f, ms: x.ms, dir: cfg.driveDir }); } catch (e) { /* không giữ được bản lưu thì vẫn chạy */ }
    return { path: x.f, name: path.basename(x.f), date: localIso(x.ms), ms: x.ms, drive: !!x.drive, luu: !!x.luu, picked: x.f === cfg[k + "File"], data };
  }
  return null;
}
function findNk() {
  if (cfg.diaryDir) return isDir(cfg.diaryDir) ? cfg.diaryDir : null; if (isDir(D_NK)) return D_NK; // thư mục đã chọn mà mất thì phải báo, không lặng lẽ đọc thư mục khác
  for (const r of drives()) { const d = child(r, "NHẬT KÝ THI CÔNG"); if (d && isDir(d)) return d; } return null;
}
const buf = f => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const buf8 = f => fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "");
const localIso = ms => { const d = new Date(ms), p = x => String(x).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };

// Kết nối với Claude: mọi kênh đều đi qua kn.boc để cửa sổ ngầm chỉ đọc được, không ghi được. Sửa mô hình thì làm ngay trên cửa sổ người dùng đang mở
kn = require("./ket-noi.js")({ app, ipcMain, shell, BrowserWindow, dir: __dirname, win: () => win, bat: v => { if (v != null) { cfg.claude = !!v; writeJson(user("cai-dat.json"), cfg); } return cfg.claude !== false; }, batGhi: v => { if (v != null) { cfg.claudeGhi = !!v; writeJson(user("cai-dat.json"), cfg); } return cfg.claudeGhi !== false; },
  mo: async code => { if (code) { cfg.open = code; writeJson(user("cai-dat.json"), cfg); await show("index.html"); } else await show("site.html"); }, coSite: () => !!scan()[SITE], coMa: c => models().some(x => x.code === c) || !!bare(c),
  dau: c => [localIso(Date.now()), dauTd(), dauNk(), dsAnh().map(x => x.f + x.ms).join(), JSON.stringify(scan()), cfg.hsDir, c === SITE ? models().map(x => dauHs(x.code)).join() : dauHs(c)].join("|") });
const dauHs = c => { try { return fs.statSync(path.join(hsRoot(), maHs(c), "ho-so.json")).mtimeMs + "/" + sm.ms(c); } catch (e) { return "0/" + sm.ms(c); } };

// Mô hình và mặt bằng không nằm trong bộ cài (kho công khai): lấy file người dùng tải về, rồi giữ mỗi hạng mục một bản trong userData/mo-hinh.
const MODEL = /^(HM\d+|TMB|MAU).*\.json$/i, SITE = "TMB", MAU = "MAU", dirM = () => user("mo-hinh"), fileM = code => path.join(dirM(), path.basename(code) + ".json");
const okModel = m => !!(m && /^HM\d+[A-Z]?$/.test(m.code) && Array.isArray(m.elements) && m.elements.length && m.grid && m.levels);
const okSite = m => !!(m && m.code === SITE && Array.isArray(m.items) && m.items.length && m.img), okForms = m => !!(m && m.code === MAU && m.forms && Object.values(m.forms).every(f => f && f.name && f.docx)), okAny = m => okModel(m) || okSite(m) || okForms(m), ver = m => (m && m.version) || "";
let index = null; // { mã: { name, version } } và các file đã xét, để không phải đọc lại file lớn mỗi lần đổi màn
// thay bản mô hình thì giữ lại bản cũ (10 bản gần nhất) trong mo-hinh/cu
function giuCu(code) { try { const x = index.items[code], f = fileM(code), d = path.join(dirM(), "cu"); if (!x || !/^HM/.test(code) || !isFile(f)) return; fs.mkdirSync(d, { recursive: true }); fs.copyFileSync(f, path.join(d, `${code}.${clean(x.version || "khong-ro")}.json`)); const L = list(d).filter(n => n.startsWith(code + ".")).map(n => tuoi(path.join(d, n))); for (const o of moiTruoc(L).slice(10)) fs.rmSync(o.f, { force: true }); } catch (e) { /* không giữ được bản cũ thì vẫn nhận bản mới */ } }
function keep(m) { giuCu(m.code); writeJson(fileM(m.code), m); index.items[m.code] = { name: m.name || m.code, version: ver(m), osName: m.osName }; writeJson(user("mo-hinh-ds.json"), index); }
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
ipcMain.handle("model:get", e => {
  const mo = kn.maNgam(e.sender) || cfg.open, b = bare(mo); if (b) return { ...b, list: [...models(), { code: b.model.code, name: b.model.name }], site: true };
  const L = models(), code = L.some(x => x.code === mo) ? mo : L.length ? L[0].code : null; if (code) { let m = readJson(fileM(code), null), sua = null; try { const x = m && sm.ap(code); if (x) { m = x.model; sua = sm.tin(x); } } catch (e) { sua = { nk: [], dung: [], da: [], loi: e.message }; } return { model: m, sua, seed: (m && m.seed) || null, list: L, site: !!scan()[SITE] }; }
  const dir = path.join(__dirname, "app", "data"), f = list(dir).filter(n => MODEL.test(n)).map(n => path.join(dir, n))[0], m = f ? readJson(f, null) : null;
  return { model: m, seed: (m && m.seed) || readJson(path.join(dir, "seed.json"), null), list: L, site: !!scan()[SITE] };
});
// phần hình của mô hình riêng để đặt lên mặt bằng tổng thể, bỏ thông số cấu kiện cho nhẹ
ipcMain.handle("site:mau", (_, code) => { if (!models().some(x => x.code === code)) return null; let m = readJson(fileM(code), null), nk = []; try { const x = m && sm.ap(code); if (x) { m = x.model; nk = x.nk.filter(o => o.t === "kl"); } } catch (e) { /* file sửa hỏng: dùng mô hình gốc */ } return m && { sua: nk, elements: (m.elements || []).map(e => ({ id: e.id, name: e.name, type: e.type, level: e.level, stages: e.stages, geo: e.geo, buoc: e.buoc, xk: e.xk, nhip: e.nhip, maTim: e.maTim, finish: e.finish, vat: e.vat, tach: e.tach })), nhipAnh: m.nhipAnh, xacNhan: m.xacNhan }; });
ipcMain.handle("site:get", () => ({ site: scan()[SITE] ? readJson(fileM(SITE), null) : null, models: models().map(x => x.code), rules: Object.fromEntries(models().map(x => [x.code, (readJson(fileM(x.code), {}) || {}).rules])) }));
ipcMain.handle("nav", (e, code) => { if (code && code !== SITE && code !== MAU) { cfg.open = code; writeJson(user("cai-dat.json"), cfg); show("index.html"); } else show("site.html"); return true; });
// Chỉnh sửa mô hình: ghi vào thư mục hồ sơ của hạng mục, không đè file mô hình gốc
const coHinh = c => { if (!models().some(x => x.code === c)) throw new Error("Hạng mục này chưa có mô hình 3D"); return c; };
ipcMain.handle("mh:sua", (e, c, y, ai) => sm.sua(coHinh(c), y, ai)); ipcMain.handle("mh:bo", (e, c, id, lam, ai) => sm.bo(coHinh(c), id, lam, ai)); ipcMain.handle("mh:xuly", (e, c, id, giu, ai) => sm.xuLy(coHinh(c), id, giu, ai));
ipcMain.handle("mh:luu", (e, c, ten) => sm.luuRieng(coHinh(c), ten)); ipcMain.handle("mh:ban", (e, c) => sm.dsRieng(coHinh(c))); ipcMain.handle("mh:mo", (e, c, ten) => sm.moRieng(coHinh(c), ten));
ipcMain.handle("model:pick", async () => {
  const r = await dialog.showOpenDialog(win, { properties: ["openFile"], defaultPath: app.getPath("downloads"), filters: [{ name: "Mô hình 3D hoặc mặt bằng", extensions: ["json"] }] }); if (r.canceled || !r.filePaths[0]) return null;
  const m = readJson(r.filePaths[0], null); if (!okAny(m)) return { err: `File "${path.basename(r.filePaths[0])}" không phải mô hình 3D của phần mềm` }; scan(); keep(m); return { ok: true, code: m.code };
});
// Bảng chia khối lượng hợp đồng theo mã (Excel): tìm cạnh file tiến độ, Tải xuống, Màn hình, Drive; giữ một bản trong máy phòng khi file bị dời
const KLF = /^(HM\d+[A-Z]?)[ _-]*chia[ _-]*kh[oố]i[ _-]*l[uư][oợ]ng.*\.xlsx$/i;
ipcMain.handle("kl:read", (e, hm) => {
  if (!HM.test(hm)) throw new Error("Mã hạng mục không hợp lệ"); const L = [], co = n => { const m = KLF.exec(nfc(n)); return m && m[1].toUpperCase() === hm; }; for (const d of [path.dirname(D_TD), app.getPath("downloads"), app.getPath("desktop"), ...drives()]) for (const n of list(d)) if (co(n)) L.push(tuoi(path.join(d, n))); for (const x of drv() || []) if (co(x.name)) L.push({ f: x.f, ms: x.ms });
  const luu = user(path.join("ban-luu", `kl-${hm}.xlsx`)), tin = readJson(luu + ".json", null); for (const x of moiTruoc(L)) try { const data = buf(x.f); if (!tin || tin.f !== x.f || tin.ms !== x.ms) { fs.mkdirSync(path.dirname(luu), { recursive: true }); fs.writeFileSync(luu, Buffer.from(data)); writeJson(luu + ".json", { f: x.f, ms: x.ms }); } return { name: path.basename(x.f), f: x.f, ms: x.ms, data }; } catch (e) { /* đang mở hoặc chưa tải về: thử file khác */ }
  return tin && isFile(luu) ? { name: path.basename(tin.f), f: tin.f, ms: tin.ms, luu: true, data: buf(luu) } : null;
});
// Bảng định danh cấu kiện, cao độ (JSON do Claude lập khi soát hồ sơ): tìm như bảng chia khối lượng, giữ một bản trong máy
const DDF = /^(HM\d+[A-Z]?)[ _.-].*dinh[-_ ]?danh.*\.json$/i;
ipcMain.handle("dd:read", (e, hm) => {
  if (!HM.test(hm)) throw new Error("Mã hạng mục không hợp lệ"); const L = [], co = n => { const m = DDF.exec(nfc(n)); return m && m[1].toUpperCase() === hm; }, doc = f => { if (fs.statSync(f).size > 2e7) return null; const d = readJson(f, null); return d && Array.isArray(d.cauKien) && Array.isArray(d.caoDo) ? { nguon: d.nguon, caoDo: d.caoDo, cauKien: d.cauKien } : null; }; for (const d of [path.dirname(D_TD), app.getPath("downloads"), app.getPath("desktop"), ...drives()]) for (const n of list(d)) if (co(n)) L.push(tuoi(path.join(d, n))); for (const x of drv() || []) if (co(x.name)) L.push({ f: x.f, ms: x.ms });
  const luu = user(path.join("ban-luu", `dd-${hm}.json`)), tin = readJson(luu + ".json", null); for (const x of moiTruoc(L)) try { const data = doc(x.f); if (!data) continue; if (!tin || tin.f !== x.f || tin.ms !== x.ms) { fs.mkdirSync(path.dirname(luu), { recursive: true }); writeJson(luu, data); writeJson(luu + ".json", { f: x.f, ms: x.ms }); } return { name: path.basename(x.f), data }; } catch (e) { /* đang mở hoặc chưa tải về: thử file khác */ }
  const data = tin && isFile(luu) && doc(luu); return data ? { name: path.basename(tin.f), data, luu: true } : null;
});
ipcMain.handle("os:read", () => { const r = docFile("os"); theoDoi(); return r; });
ipcMain.handle("td:read", () => { const r = docFile("td"); theoDoi(); return r; });
// Nhật ký: đọc cả thư mục con (chia theo tháng, năm), mỗi ngày lấy file mới nhất. Tên file có chữ nhật ký mà không ra ngày thì trả về để báo.
function listNk(d) {
  const best = new Map(), la = []; let n = 0;
  const go = (dir, rel, cap) => { let E; try { E = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const x of E) { if (++n > 6000) return; const p = path.join(dir, x.name), r = rel ? rel + "/" + x.name : x.name, t = nfc(x.name);
      if (x.isDirectory()) { if (cap < 4 && !t.startsWith(".")) go(p, r, cap + 1); continue; }
      if (!/^(nhat|nhật)[ _-]*(ky|ký).*\.xlsx$/i.test(t)) continue; const m = t.match(DIARY), iso = m && `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`; if (!m || isNaN(Date.parse(iso)) || +m[1] > 31) { la.push(r); continue; }
      let st; try { st = fs.statSync(p); } catch (e) { continue; } const o = best.get(iso); if (!o || st.mtimeMs > o.mtime) best.set(iso, { name: r, iso, mtime: st.mtimeMs, size: st.size }); } };
  go(d, "", 0); return { files: [...best.values()].sort((a, b) => a.iso < b.iso ? 1 : -1), la };
}
// gộp nhật ký trên máy với nhật ký trong thư mục Drive; tên file trên Drive có tiền tố "drive:"
function gopNk() {
  const d = findNk(), a = d ? listNk(d) : { files: [], la: [] }, b = cfg.driveDir && drv() !== null ? listNk(cfg.driveDir) : { files: [], la: [] }, m = new Map(a.files.map(f => [f.iso, f]));
  for (const f of b.files) if (!m.has(f.iso) || f.mtime > m.get(f.iso).mtime) m.set(f.iso, { ...f, name: "drive:" + f.name }); return { files: [...m.values()].sort((x, y) => x.iso < y.iso ? 1 : -1), la: [...a.la, ...b.la] };
}
// ---------- ảnh hiện trường: file ANH-ngày.json lập từ ảnh chụp hằng ngày. Mỗi ngày giữ một bản trong máy, ảnh tách riêng để mở nhanh ----------
const anhDir = hm => { if (!HM.test(hm)) throw new Error("Mã hạng mục không hợp lệ"); return user(path.join("anh-tien-do", hm)); };
function dsAnh() {
  const L = []; for (const d of [app.getPath("downloads"), app.getPath("desktop"), path.dirname(D_TD), ...drives().flatMap(r => [r, child(r, "ẢNH TIẾN ĐỘ 3D")])]) if (d) for (const n of list(d)) if (ANH.test(n)) L.push(tuoi(path.join(d, n)));
  return moiTruoc([...L, ...(drv() || []).filter(x => ANH.test(x.name)).map(x => ({ f: x.f, ms: x.ms }))]).reverse();
}
ipcMain.handle("anh:list", (e, hm) => {
  const d = anhDir(hm), so = readJson(path.join(d, "da-doc.json"), {}), hong = []; let doi = false;
  for (const x of dsAnh()) {
    if (so[x.f] === x.ms) continue; let m; try { m = JSON.parse(buf8(x.f)); } catch (e) { hong.push(path.basename(x.f)); continue; } if (!Anh.ok(m)) { hong.push(path.basename(x.f)); continue; } if (m.hm !== hm) continue; so[x.f] = x.ms; doi = true;
    const f = path.join(d, m.ngay + ".json"), cu = readJson(f, null); if (cu && String(cu.luc || "") > String(m.luc || "")) continue;
    m.anh.forEach((a, i) => { const q = a.data && /^data:image\/(?:jpeg|png);base64,(.+)$/.exec(a.data); a.co = !!q; delete a.data; if (q) { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, `${m.ngay}-${i}.jpg`), Buffer.from(q[1], "base64")); } }); writeJson(f, m);
  }
  if (doi) writeJson(path.join(d, "da-doc.json"), so); theoDoi("anh:changed"); return { files: list(d).filter(n => /^\d{4}-\d\d-\d\d\.json$/.test(n)).map(n => readJson(path.join(d, n), null)).filter(Anh.ok), hong };
});
ipcMain.handle("anh:img", (e, hm, ngay, i) => { const f = inside(anhDir(hm), `${ngay}-${+i}.jpg`); return isFile(f) ? buf(f) : null; });
// Theo dõi file tiến độ, bảng giám sát và nhật ký, trên máy lẫn trên Drive. Chờ hai lần xem giống nhau để file chép xong hẳn rồi mới báo giao diện nạp lại.
const dauNk = () => (findNk() || "mất") + "|" + (cfg.driveDir && drv() === null ? "mất Drive" : "") + "|" + gopNk().files.map(f => f.name + f.mtime + f.size).join("|"), dauTd = () => ["td", "os"].map(k => { const x = dsFile(k)[0]; return x ? x.f + x.ms : ""; }).join("|") + (cfg.driveDir && drv() === null ? "|mất Drive" : "");
const TDOI = { "nk:changed": { dau: dauNk }, "td:changed": { dau: dauTd }, "anh:changed": { dau: () => dsAnh().map(x => x.f + x.ms).join("|") } }; let tdT = null;
function theoDoi(k = "td:changed") {
  if (kn.dangNgam()) return; TDOI[k].cu = TDOI[k].dau(); TDOI[k].cho = null; if (tdT) return;
  tdT = setInterval(() => { if (!win || win.isDestroyed()) return;
    for (const [k, x] of Object.entries(TDOI)) { if (x.cu == null) continue; const s = x.dau(); if (s === x.cu) { x.cho = null; continue; } if (s !== x.cho) { x.cho = s; continue; } x.cu = s; x.cho = null; win.webContents.send(k); } }, 3000);
}
ipcMain.handle("nk:list", () => { const d = findNk(); theoDoi("nk:changed"); return { dir: d, mat: !d && cfg.diaryDir || null, coDrive: !!cfg.driveDir, driveMat: cfg.driveDir && drv() === null ? cfg.driveDir : null, ...gopNk() }; });
ipcMain.handle("nk:read", (e, name) => { const dr = name.startsWith("drive:"), d = dr ? cfg.driveDir : findNk(); return d ? buf(inside(d, dr ? name.slice(6) : name)) : null; });
ipcMain.handle("store:get", (e, k) => readJson(user(path.basename(k) + ".json"), null));
ipcMain.handle("store:set", (e, k, v) => { writeJson(user(path.basename(k) + ".json"), v); return true; });
const tin = k => { const x = docFile(k); return x ? { f: x.path, ms: x.ms, drive: x.drive, luu: x.luu } : null; };
ipcMain.handle("cfg:get", () => ({ td: tin("td"), os: tin("os"), driveDir: cfg.driveDir, driveMat: !!cfg.driveDir && drv() === null, diaryDir: findNk(), diaryMat: cfg.diaryDir && !isDir(cfg.diaryDir) ? cfg.diaryDir : "", hsDir: hsRoot(), version: app.getVersion() }));
ipcMain.handle("cfg:pick", async (e, k) => {
  const o = ["diaryDir", "hsDir", "driveDir"].includes(k) ? { properties: ["openDirectory"] } : { properties: ["openFile"], filters: [{ name: "Excel", extensions: ["xlsx"] }] };
  const r = await dialog.showOpenDialog(win, o); if (r.canceled || !r.filePaths[0] || !(k in cfg)) return null; cfg[k] = r.filePaths[0]; quet.t = 0; writeJson(user("cai-dat.json"), cfg); return cfg[k];
});
ipcMain.handle("cfg:auto", () => { cfg.tdFile = ""; cfg.diaryDir = ""; cfg.osFile = ""; cfg.driveDir = ""; roots = null; quet.t = 0; writeJson(user("cai-dat.json"), cfg); return true; });
ipcMain.handle("ai:open", async (e, text) => { await clipboard.writeText(String(text)); return shell.openExternal("https://claude.ai/new"); });

// ---------- hồ sơ: mỗi hạng mục một thư mục, gồm ho-so.json và bản sao các file đính kèm ----------
const HM = /^HM\d+[A-Z]?$/, ATT = ["pdf", "doc", "docx", "xls", "xlsx", "jpg", "jpeg", "png", "heic", "webp", "dwg", "dxf", "txt", "zip", "msg", "eml"];
// mã thư mục hồ sơ của một hạng mục (mô hình có thể ghi mã hồ sơ riêng ở trường hm)
const nhoHm = new Map(), maHs = c => { if (!nhoHm.has(c)) nhoHm.set(c, (readJson(fileM(c), null) || {}).hm || c); return nhoHm.get(c); };
const hsRoot = () => cfg.hsDir || path.join(app.getPath("documents"), "Hồ sơ Tiến độ 3D"), hsDir = hm => { if (!HM.test(hm)) throw new Error("Mã hạng mục không hợp lệ"); return path.join(hsRoot(), hm); };
const sm = require("./sua-mo-hinh.js")({ writeJson, sach: s => clean(s), thuMuc: c => hsDir(maHs(c)), goc: c => { const f = fileM(c); let k; try { const s = fs.statSync(f); k = s.mtimeMs + "/" + s.size; } catch (e) { return null; } return { k, get m() { const m = readJson(f, null); if (m) nhoHm.set(c, m.hm || c); return m; } }; } });
const clean = s => nfc(String(s)).replace(/[<>:"/\\|?*\x00-\x1f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 90).replace(/[. ]+$/, "") || "ho so";
const inside = (d, rel) => { const f = path.resolve(d, String(rel)); if (!f.startsWith(path.resolve(d) + path.sep)) throw new Error("Đường dẫn không hợp lệ"); return f; };
const free = f => { const e = path.extname(f), b = f.slice(0, -e.length || undefined); let g = f, n = 2; while (fs.existsSync(g)) g = `${b} (${n++})${e}`; return g; };
const extOk = f => ATT.includes(path.extname(f).slice(1).toLowerCase());
ipcMain.handle("hs:get", (e, hm) => {
  const d = hsDir(hm), f = path.join(d, "ho-so.json"); let v = null;
  if (fs.existsSync(f)) { try { v = JSON.parse(fs.readFileSync(f, "utf8")); if (!Array.isArray(v.recs)) throw 0; } catch (x) { throw new Error(`Không đọc được ${f}. Bản sao từng ngày nằm trong thư mục "sao-luu" cạnh đó.`); } } // không coi như trống, kẻo lần lưu sau ghi đè mất
  return { dir: d, recs: (v && v.recs) || [], skip: (v && v.skip) || {}, vol: (v && v.vol) || {}, nk: (v && v.nk) || {}, kld: (v && v.kld) || {}, dt: (v && v.dt) || [], anh: (v && v.anh) || { duyet: [], xn: [] } };
});
ipcMain.handle("hs:save", (e, hm, v) => {
  if (!v || !Array.isArray(v.recs)) throw new Error("Dữ liệu hồ sơ không hợp lệ"); const d = hsDir(hm), f = path.join(d, "ho-so.json"), b = path.join(d, "sao-luu", `ho-so_${localIso(Date.now())}.json`);
  if (isFile(f) && !isFile(b)) { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(f, b); } const cu = v.anh && v.kld ? null : readJson(f, null); writeJson(f, { v: 1, hm, recs: v.recs, skip: v.skip || {}, vol: v.vol || {}, nk: v.nk || {}, kld: v.kld || (cu && cu.kld) || {}, dt: v.dt || [], anh: v.anh || (cu && cu.anh) || { duyet: [], xn: [] } }); return true;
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
async function inPdf(html, ngang) {
  const tmp = path.join(app.getPath("temp"), `td3d-${process.pid}-${Date.now()}.html`), w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } }), m = ngang ? .6 : .45;
  try { fs.writeFileSync(tmp, html); await w.loadFile(tmp); return await w.webContents.printToPDF({ pageSize: "A4", landscape: ngang, printBackground: true, displayHeaderFooter: true, headerTemplate: "<span></span>", footerTemplate: '<div style="font-size:8px;width:100%;text-align:center">Trang <span class="pageNumber"></span>/<span class="totalPages"></span></div>', margins: { top: m, bottom: .6, left: m, right: m } }); } finally { w.destroy(); fs.rmSync(tmp, { force: true }); }
}
// Báo cáo ngày, tuần, tháng: PDF (nhận html) hoặc Excel (nhận nội dung file), lưu vào xuat/Bao cao
ipcMain.handle("bc:luu", async (e, hm, name, data) => {
  const d = path.join(hsDir(hm), "xuat", "Bao cao"), pdf = typeof data === "string", f = free(path.join(d, clean(name) + (pdf ? ".pdf" : ".xlsx"))); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(f, pdf ? await inPdf(data, false) : Buffer.from(data)); if (!process.env.TD3D_TEST) shell.openPath(f); return { dir: d, file: f, name: path.basename(f) };
});
ipcMain.handle("hs:export", async (e, hm, name, html, files, pdf) => {
  const d = hsDir(hm), out = free(path.join(d, "xuat", clean(name))), lost = []; fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, pdf ? clean(path.basename(String(pdf), ".pdf")) + ".pdf" : "00 Ly lich ho so.pdf"), await inPdf(html, true));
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
    win.on("closed", () => app.quit()); kn.chay();
    show(scan()[SITE] ? "site.html" : "index.html");
  });
  app.on("will-quit", () => kn.dong()); app.on("window-all-closed", () => app.quit());
}
