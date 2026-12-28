// Bộ kết nối cài vào app Claude: nhận câu hỏi của Claude qua stdio, chuyển cho phần mềm Tiến độ 3D đang mở trên cùng máy.
const { Server } = require("@modelcontextprotocol/sdk/server/index.js"), { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js"), { ListToolsRequestSchema, CallToolRequestSchema } = require("@modelcontextprotocol/sdk/types.js");
const net = require("net"), fs = require("fs"), os = require("os"), path = require("path"), { spawn } = require("child_process"), { CONG_CU, MO, HUONG_DAN } = require("./cong-cu.js"), BAN = require("../package.json").version;
const F = process.env.TD3D_KET_NOI || path.join(os.homedir(), ".tien-do-3d", "ket-noi.json"), doc = () => { try { return JSON.parse(fs.readFileSync(F, "utf8")); } catch (e) { return null; } };
const CHUA = "Phần mềm Tiến độ 3D chưa mở. Dùng công cụ mo_phan_mem để mở, hoặc nhờ người dùng tự mở.", KHONG = "Không thấy phần mềm Tiến độ 3D trên máy này. Người dùng cần cài và mở bản 0.9.5 trở lên một lần.";
function hoi(ten, a) {
  const c = doc(); if (!c) return Promise.reject(new Error(KHONG)); if (!c.ong) return Promise.reject(new Error(c.tat ? "Người dùng đã tắt kết nối với Claude trong phần mềm (nút Nguồn dữ liệu). Nhờ người dùng bật lại." : CHUA));
  return new Promise((ok, hong) => {
    const s = net.connect(c.ong); let b = ""; s.setEncoding("utf8"); s.setTimeout(150000, () => { hong(new Error("Phần mềm trả lời quá lâu")); s.destroy(); });
    s.on("connect", () => s.write(JSON.stringify({ id: 1, khoa: c.khoa, ten, a }) + "\n")); s.on("error", e => hong(new Error(/ENOENT|ECONNREFUSED/.test(e.code) ? CHUA : e.message))); s.on("close", () => hong(new Error("Phần mềm vừa đóng hoặc từ chối kết nối, hãy thử lại")));
    s.on("data", q => { b += q; const i = b.indexOf("\n"); if (i < 0) return; const r = JSON.parse(b.slice(0, i)); r.e ? hong(new Error(r.e)) : ok(r); s.end(); });
  });
}
async function moPm() {
  const c = doc(); if (!c || !c.exe) throw new Error(KHONG); if (c.tat) throw new Error("Người dùng đã tắt kết nối với Claude trong phần mềm. Nhờ người dùng bật lại."); if (c.ong && await new Promise(r => { const s = net.connect(c.ong, () => { s.destroy(); r(true); }); s.on("error", () => r(false)); })) return "Phần mềm đang mở sẵn.";
  if (!/^tiendo3d.*\.exe$/i.test(path.win32.basename(c.exe)) || !fs.existsSync(c.exe)) throw new Error("Không thấy file phần mềm. Nhờ người dùng tự mở Tiến độ 3D."); spawn(c.exe, [], { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
  for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 500)); const n = doc(); if (n && n.ong && n.khoa !== c.khoa) return "Đã mở phần mềm Tiến độ 3D."; } throw new Error("Đã gọi mở nhưng phần mềm chưa sẵn sàng, hãy thử lại sau ít giây.");
}
const sv = new Server({ name: "tien-do-3d", title: "Tiến độ 3D", version: BAN }, { capabilities: { tools: {} }, instructions: HUONG_DAN });
sv.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: [...CONG_CU, MO] }));
sv.setRequestHandler(CallToolRequestSchema, async ({ params: { name, arguments: a } }) => {
  try { if (name === MO.name) return { content: [{ type: "text", text: await moPm() }] }; const r = await hoi(name, a || {}); return { content: [{ type: "text", text: JSON.stringify(r.d, null, 1) }, ...(r.anh ? [{ type: "image", ...r.anh }] : [])] }; }
  catch (e) { return { content: [{ type: "text", text: e.message }], isError: true }; }
});
sv.connect(new StdioServerTransport());
