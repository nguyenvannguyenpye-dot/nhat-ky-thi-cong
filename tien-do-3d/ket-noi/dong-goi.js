// Dựng ket-noi/TienDo3D-Claude.mcpb: một file máy chủ đã gộp thư viện, kèm manifest và biểu tượng.
const { buildSync } = require("esbuild"), { zipSync, strToU8 } = require("fflate"), fs = require("fs"), path = require("path"), { CONG_CU, MO } = require("./cong-cu.js"), { version } = require("../package.json");
const js = buildSync({ entryPoints: [path.join(__dirname, "may-chu.js")], bundle: true, platform: "node", target: "node18", minify: true, write: false }).outputFiles[0].contents;
const manifest = {
  manifest_version: "0.3", name: "tien-do-3d", display_name: "Tiến độ 3D", version, description: "Hỏi Claude về tiến độ, công việc, khối lượng, nhật ký, hồ sơ và nhờ Claude sửa mô hình 3D trong phần mềm Tiến độ 3D.",
  long_description: "Claude đọc số liệu đang có trong phần mềm Tiến độ 3D trên máy này để trả lời, mở khối, ngày cần xem trên màn hình 3D, và sửa mô hình 3D, ghi khối lượng thực tế khi người dùng yêu cầu. Mỗi lần sửa có nhật ký và quay lại được. Không sửa file tiến độ, bảng giám sát hay hồ sơ. Phần mềm phải đang mở. Số liệu dùng để trả lời được gửi tới Claude như nội dung trò chuyện.",
  author: { name: "Ban QLDA Bai Xep" }, icon: "icon.png", server: { type: "node", entry_point: "server.js", mcp_config: { command: "node", args: ["${__dirname}/server.js"], env: {} } },
  tools: [...CONG_CU, MO].map(({ name, description }) => ({ name, description })), compatibility: { platforms: ["win32"], runtimes: { node: ">=18.0.0" } }
};
const out = path.join(__dirname, "TienDo3D-Claude.mcpb"); fs.writeFileSync(out, zipSync({ "manifest.json": strToU8(JSON.stringify(manifest, null, 2)), "server.js": new Uint8Array(js), "icon.png": new Uint8Array(fs.readFileSync(path.join(__dirname, "..", "icon.png"))) }, { level: 9 })); console.log(path.basename(out), fs.statSync(out).size);
