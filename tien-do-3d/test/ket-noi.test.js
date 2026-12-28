// Cổng nối với Claude: khóa sai không được trả lời, cửa sổ ngầm không ghi được gì, tắt hoặc đóng phần mềm thì bộ kết nối báo rõ.
const test = require("node:test"), A = require("node:assert"), fs = require("fs"), os = require("os"), path = require("path"), net = require("net");
const { Client } = require("@modelcontextprotocol/sdk/client/index.js"), { StdioClientTransport } = require("@modelcontextprotocol/sdk/client/stdio.js");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "td3d-kn-")), F = path.join(dir, "ket-noi.json"); process.env.TD3D_KET_NOI = F; test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
function gia() {
  const h = {}, ghi = [], cuaSo = []; let bat = true, ghi3 = true;
  class BrowserWindow { constructor() { this.webContents = { setWindowOpenHandler() {}, on() {}, executeJavaScript: async s => /window\.TD3D \?/.test(s) ? 1 : { d: JSON.stringify({ nhan: /"hm99"/i.test(s) ? "HM99" : "?" }) } }; cuaSo.push(this); } loadFile() { return Promise.resolve(); } isDestroyed() { return !!this.het; } destroy() { this.het = true; } }
  const ipcMain = { handle: (k, f) => { h[k] = f; } }, K = require("../ket-noi.js")({ app: { getVersion: () => "0", getPath: () => dir }, ipcMain, shell: {}, BrowserWindow, dir, win: () => null, dau: () => "1", coMa: m => m === "HM99", coSite: () => false, mo: async () => {}, bat: v => v === undefined ? bat : (bat = v), batGhi: v => v == null ? ghi3 : (ghi3 = v) });
  ipcMain.handle("store:set", (e, k) => { ghi.push(k); return true; }); ipcMain.handle("hs:save", () => { ghi.push("hs"); }); ipcMain.handle("mh:sua", () => { ghi.push("mh"); }); ipcMain.handle("store:get", () => "đọc được"); return { K, h, ghi, cuaSo };
}
const cho = async f => { for (let i = 0; i < 100 && !f(); i++) await new Promise(r => setTimeout(r, 20)); A.ok(f(), "chờ quá lâu"); }, doc = () => JSON.parse(fs.readFileSync(F, "utf8"));
const gui = (ong, dong) => new Promise(r => { let b = ""; const s = net.connect(ong, () => s.write(dong + "\n")); s.on("data", q => { b += q; if (b.includes("\n")) s.end(); }); s.on("close", () => r(b)); s.on("error", () => {}); });
test("kết nối với Claude", async () => {
  const c = new Client({ name: "thu", version: "1" }); await c.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(__dirname, "..", "ket-noi", "may-chu.js")], env: { ...process.env } }));
  const hoi = async (name, a = {}) => { const r = await c.callTool({ name, arguments: a }); return [!!r.isError, r.content[0].text]; };
  let K0; try {
    A.match((await hoi("tong_quan"))[1], /cần cài và mở/); A.ok((await c.listTools()).tools.some(t => t.name === "mo_3d"));
    const { K, h, ghi, cuaSo } = gia(); K0 = K; K.chay(); await cho(() => fs.existsSync(F) && doc().ong); const k = doc(); if (process.platform !== "win32") A.equal(fs.statSync(F).mode & 0o77, 0, "file khóa chỉ người dùng này đọc được");
    let r = await hoi("hang_muc", { hang_muc: "hm99" }); A.deepEqual([r[0], JSON.parse(r[1])], [false, { nhan: "HM99" }]); r = await hoi("hang_muc", { hang_muc: "HM01" }); A.ok(r[0] && /Không có hạng mục/.test(r[1]));
    for (const x of ["{}", "không phải JSON", JSON.stringify({ khoa: "0".repeat(64), ten: "hang_muc", a: { hang_muc: "HM99" } }), JSON.stringify({ khoa: 5, ten: "hang_muc" })]) A.equal(await gui(k.ong, x), "", "không có khóa đúng thì không trả lời: " + x);
    A.match(await gui(k.ong, JSON.stringify({ id: 1, khoa: k.khoa, ten: "xoa_het" })), /Không có công cụ/);
    // cửa sổ ngầm: ghi thì bỏ qua hoặc từ chối, cửa sổ thật vẫn ghi bình thường
    const ngam = { sender: cuaSo[0].webContents }, that = { sender: {} }; A.equal(h["store:set"](ngam, "x"), true); A.throws(() => h["hs:save"](ngam), /không được dùng/); A.throws(() => h["mh:sua"](ngam), /không được dùng/, "sửa mô hình chỉ làm trên cửa sổ người dùng thấy"); A.equal(h["kn:ghi"](ngam, false).ghi, true); A.deepEqual(ghi, []); A.equal(h["store:get"](ngam), "đọc được"); h["store:set"](that, "y"); h["hs:save"](that); A.deepEqual(ghi, ["y", "hs"]); A.equal(h["kn:bat"](ngam, false).bat, true, "cửa sổ ngầm không tự tắt bật được");
    // quyền sửa mô hình: tắt thì từ chối, bật thì chạy trên cửa sổ thật (ở đây đang đóng nên báo)
    const xoa = { hang_muc: "HM99", id: "san" }; A.equal(h["kn:ghi"](that, false).ghi, false); A.match((await hoi("xoa_cau_kien", xoa))[1], /đang tắt quyền sửa/); A.equal((await hoi("hang_muc", { hang_muc: "HM99" }))[0], false, "tắt quyền sửa vẫn hỏi được"); h["kn:ghi"](that, true); A.match((await hoi("xoa_cau_kien", xoa))[1], /đang đóng/);
    h["kn:bat"](that, false); A.ok(!doc().khoa && !doc().ong); A.match((await hoi("tong_quan"))[1], /đã tắt/); A.ok(cuaSo.every(w => w.het)); h["kn:bat"](that, true); await cho(() => doc().ong); A.notEqual(doc().khoa, k.khoa, "mỗi lần mở một khóa mới"); A.equal((await hoi("hang_muc", { hang_muc: "HM99" }))[0], false);
    K.dong(); A.match((await hoi("tong_quan"))[1], /chưa mở/);
  } finally { if (K0) K0.dong(); await c.close(); }
});
