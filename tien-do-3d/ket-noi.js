// Cổng nối với app Claude trên cùng máy: bộ kết nối (ket-noi/may-chu.js) hỏi qua đường ống nội bộ, phần mềm trả lời.
// Không mở cổng mạng. Mỗi lần mở phần mềm sinh một khóa mới, ghi vào thư mục người dùng; không có khóa thì không trả lời.
const net = require("net"), fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto");
const { CONG_CU } = require("./ket-noi/cong-cu.js"), TEN = new Set(CONG_CU.map(c => c.name)), GHI = new Set(CONG_CU.filter(c => !c.annotations.readOnlyHint).map(c => c.name));
// các kênh cửa sổ ngầm được dùng; kênh khác đều bị từ chối
const DOC = new Set(["model:get", "site:mau", "site:get", "os:read", "td:read", "anh:list", "anh:img", "nk:list", "nk:read", "store:get", "cfg:get", "hs:get", "hs:img", "kl:read", "dd:read"]), THAY = { "store:set": () => true, "hs:forms": () => ({ forms: {}, info: {}, dir: "" }) };
const fileKn = () => process.env.TD3D_KET_NOI || path.join(os.homedir(), ".tien-do-3d", "ket-noi.json");

module.exports = function (o) {
  const { app, ipcMain, shell, BrowserWindow } = o, ngam = new Map(), cho = ms => new Promise(r => setTimeout(r, ms)); let sv = null, khoa = "", loi = "", lan = 0, trong = false;
  const cua = wc => { for (const x of ngam.values()) if (!x.w.isDestroyed() && x.w.webContents === wc) return x; return null; };
  // bọc mọi ipcMain.handle đăng ký sau đây
  const goc = ipcMain.handle.bind(ipcMain); ipcMain.handle = (k, f) => goc(k, (e, ...a) => { if (!cua(e.sender)) return f(e, ...a); if (THAY[k]) return THAY[k](); if (!DOC.has(k)) throw new Error("Cửa sổ trả lời Claude không được dùng " + k); trong = true; try { return f(e, ...a); } finally { trong = false; } });

  // ---------- cửa sổ ngầm: chạy đúng mã của màn hình để số trả lời trùng số người dùng thấy ----------
  const san = async (w, ms) => { for (const t = Date.now(); Date.now() - t < ms; await cho(150)) { if (w.isDestroyed()) break; const r = await w.webContents.executeJavaScript("window.TD3D ? (TD3D.empty ? 2 : 1) : (document.getElementById('toast') || {}).textContent || 0").catch(() => 0); if (r === 1) return; if (r === 2) throw new Error("Phần mềm chưa có file mô hình"); if (typeof r === "string" && r.startsWith("Lỗi: ")) throw new Error(r.slice(5)); } throw new Error("Phần mềm đọc số liệu quá lâu, hãy hỏi lại"); };
  async function laySo(ma) {
    const dau = o.dau(ma); let x = ngam.get(ma); if (x && (x.dau !== dau || x.w.isDestroyed())) { bo(ma); x = null; }
    if (!x) {
      while (ngam.size >= 3) bo([...ngam].sort((a, b) => a[1].t - b[1].t)[0][0]);
      const w = new BrowserWindow({ show: false, width: 1200, height: 800, webPreferences: { preload: path.join(o.dir, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } }); w.webContents.setWindowOpenHandler(() => ({ action: "deny" })); w.webContents.on("will-navigate", e => e.preventDefault());
      x = { w, ma, dau, t: Date.now() }; ngam.set(ma, x); x.xong = w.loadFile(path.join(o.dir, "app", ma === "TMB" ? "site.html" : "index.html"), { query: { ngam: "1" } }).then(() => san(w, 60000)); x.xong.catch(() => bo(ma, x));
    }
    x.t = Date.now(); await x.xong; return x.w;
  }
  function bo(ma, x) { const y = ngam.get(ma); if (!y || (x && x !== y)) return; ngam.delete(ma); if (!y.w.isDestroyed()) y.w.destroy(); }
  const don = setInterval(() => { for (const [k, x] of ngam) if (Date.now() - x.t > 6e5) bo(k); }, 60000); don.unref();
  const goi = async (w, bieu, ...a) => { const r = await w.webContents.executeJavaScript(`(async () => { try { return { d: JSON.stringify(await (${bieu})(${a.map(x => JSON.stringify(x)).join(",")})) }; } catch (e) { return { e: String(e && e.message || e) }; } })()`); if (r.e) throw new Error(r.e); return JSON.parse(r.d); };
  const maHm = s => { const m = String(s || "").trim().toUpperCase(); if (!/^HM\d+[A-Z]?$/.test(m) || !o.coMa(m)) throw new Error(`Không có hạng mục "${s || ""}" hoặc hạng mục chưa có tiến độ. Dùng tong_quan để xem danh sách.`); return m; };

  // ---------- màn hình thật: đổi cách xem, và sửa mô hình đang mở ----------
  const manHinh = () => { const w = o.win(); if (!w || w.isDestroyed()) throw new Error("Cửa sổ phần mềm đang đóng"); return w; };
  async function chup() { const w = manHinh(); if (w.isMinimized()) { w.restore(); await cho(600); } if (!w.isVisible()) w.showInactive(); let i = await w.webContents.capturePage(); if (i.isEmpty()) throw new Error("Chưa chụp được màn hình phần mềm"); if (i.getSize().width > 1500) i = i.resize({ width: 1500 }); return { data: i.toJPEG(82).toString("base64"), mimeType: "image/jpeg" }; }
  async function moMan(w, ma) {
    if (await goi(w, "() => !!document.querySelector('dialog[open]') && !(window.TD3D && TD3D.empty)")) throw new Error("Phần mềm đang mở một hộp nhập liệu. Nhờ người dùng lưu hoặc đóng hộp đó rồi thử lại.");
    const nay = await goi(w, "() => window.TD3D ? TD3D.site ? 'TMB' : TD3D.ma || '' : ''"); if (nay !== (ma || "TMB")) { await o.mo(ma); await san(w, 60000); await cho(900); }
  }
  // sửa mô hình: chạy trên cửa sổ người dùng đang thấy để hình đổi ngay, chỉ nhận các kiểu sửa trong app/sua.js
  async function sua3d(ten, a) { if (!o.batGhi()) throw new Error("Người dùng đang tắt quyền sửa mô hình của Claude. Bật lại trong phần mềm: Công cụ > Nguồn dữ liệu > Kết nối với Claude."); const w = manHinh(), ma = maHm(a.hang_muc); await moMan(w, ma); const r = await goi(w, "(n, a) => TD3D.ghi(n, a)", ten, a); await cho(1100); let anh; try { anh = await chup(); } catch (e) { /* đã sửa xong, chỉ thiếu ảnh */ } return { d: r, anh }; }
  async function mo3d(a) {
    const w = manHinh(), tong = /^(TONG_THE|TMB)$/i.test(String(a.hang_muc).trim()), ma = tong ? null : maHm(a.hang_muc); if (tong && !o.coSite()) throw new Error("Phần mềm chưa có file mặt bằng tổng thể");
    await moMan(w, ma);
    const r = await goi(w, "a => TD3D.dieuKhien(a)", a); await cho(1100); return { d: r, anh: await chup() };
  }

  async function traLoi(ten, a) {
    if (!TEN.has(ten)) throw new Error("Không có công cụ " + ten); if (ten === "chup_man_hinh") return { d: { ghi_chu: "Màn hình Tiến độ 3D lúc này" }, anh: await chup() }; if (ten === "mo_3d") return mo3d(a); if (GHI.has(ten)) return sua3d(ten, a);
    if (ten === "tong_quan") { if (o.coSite()) return { d: await goi(await laySo("TMB"), "(n, a) => TD3D.hoi(n, a)", ten, a) }; throw new Error("Phần mềm chưa có file mặt bằng tổng thể nên chưa xem chung được. Hãy hỏi theo từng hạng mục, ví dụ HM08."); }
    const w = await laySo(maHm(a.hang_muc)), d = await goi(w, "(n, a) => TD3D.hoi(n, a)", ten, a); if (!d._anh) return { d };
    const x = d._anh; delete d._anh; return { d, anh: { mimeType: "image/jpeg", data: await goi(w, "async (h, n, i) => { const b = await PC.anhImg(h, n, i); if (!b) throw new Error('Không còn file ảnh này trong máy'); const u = new Uint8Array(b); let s = ''; for (let k = 0; k < u.length; k += 8192) s += String.fromCharCode(...u.subarray(k, k + 8192)); return btoa(s); }", x.hm, x.ngay, x.i) } };
  }

  // ---------- đường ống: mỗi dòng một câu hỏi JSON, mỗi dòng một câu trả lời ----------
  const dungKhoa = k => typeof k === "string" && k.length === khoa.length && crypto.timingSafeEqual(Buffer.from(k), Buffer.from(khoa));
  let hang = Promise.resolve();   // trả lời lần lượt, tránh hai câu hỏi cùng đổi màn hình
  function noi(s) {
    let b = ""; s.setEncoding("utf8"); s.on("error", () => {}); s.on("data", q => {
      b += q; if (b.length > 1e6) return s.destroy(); let i; while ((i = b.indexOf("\n")) >= 0) {
        const dong = b.slice(0, i); b = b.slice(i + 1); let m; try { m = JSON.parse(dong); } catch (e) { return s.destroy(); } if (!m || !dungKhoa(m.khoa)) return s.destroy();
        hang = hang.then(async () => { let r; try { lan = Date.now(); const { d, anh } = await traLoi(m.ten, m.a && typeof m.a === "object" ? m.a : {}); r = { id: m.id, d, anh }; } catch (e) { r = { id: m.id, e: String(e && e.message || e) }; } if (!s.destroyed) s.write(JSON.stringify(r) + "\n"); });
      }
    });
  }
  function chay() {
    if (sv || !o.bat()) return; khoa = crypto.randomBytes(32).toString("hex"); loi = ""; const so = crypto.randomBytes(8).toString("hex"), ong = process.platform === "win32" ? "\\\\.\\pipe\\tien-do-3d-" + so : path.join(os.tmpdir(), `td3d-${so}.sock`);
    sv = net.createServer(noi); sv.on("error", e => { loi = e.message; dong(); }); sv.listen(ong, () => { try { const f = fileKn(); fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 }); fs.writeFileSync(f, JSON.stringify({ ong, khoa, pid: process.pid, exe: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath, ban: app.getVersion() }), { mode: 0o600 }); } catch (e) { loi = e.message; } });
  }
  // tắt: đóng đường ống, xóa khóa nhưng giữ đường dẫn phần mềm để Claude mở lại được khi người dùng đồng ý
  function dong() { if (sv) { sv.close(); sv = null; } khoa = ""; for (const k of [...ngam.keys()]) bo(k); try { const f = fileKn(), c = JSON.parse(fs.readFileSync(f, "utf8")); if (c.pid === process.pid) fs.writeFileSync(f, JSON.stringify({ exe: c.exe, ban: c.ban, tat: !o.bat() }), { mode: 0o600 }); } catch (e) { /* chưa ghi file thì thôi */ } }
  const tinh = () => ({ bat: o.bat(), ghi: o.batGhi(), loi, lan }); goc("kn:ghi", (e, v) => { if (!cua(e.sender)) o.batGhi(!!v); return tinh(); }); goc("kn:get", tinh); goc("kn:bat", (e, v) => { if (cua(e.sender)) return tinh(); o.bat(!!v); v ? chay() : dong(); return tinh(); });
  goc("kn:cai", async e => { if (cua(e.sender)) return { err: "không được phép" }; try { const f = path.join(app.getPath("downloads"), "TienDo3D-Claude.mcpb"); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, fs.readFileSync(path.join(o.dir, "ket-noi", "TienDo3D-Claude.mcpb"))); if (!process.env.TD3D_TEST && await shell.openPath(f)) shell.showItemInFolder(f); return { name: path.basename(f) }; } catch (x) { return { err: x.message }; } });
  return { chay, dong, maNgam: wc => { const x = cua(wc); return x && x.ma !== "TMB" ? x.ma : null; }, dangNgam: () => trong };
};
