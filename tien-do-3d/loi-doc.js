// Đọc file lỗi trên máy tính: từng dòng một để vài trăm ảnh không tràn bộ nhớ. Phần hiểu nội dung nằm ở app/doc-loi.js.
const fs = require("fs"), readline = require("readline"), { read } = require("./app/doc-loi.js");
async function lines(f, fn) { const st = fs.createReadStream(f, "utf8"), rl = readline.createInterface({ input: st, crlfDelay: Infinity }); let i = 0; try { for await (const l of rl) if (l) await fn(JSON.parse(l.replace(/^\uFEFF/, "")), i++); } finally { rl.close(); st.destroy(); } }
const readLoi = (f, hm, have, save) => read(fn => lines(f, fn), hm, have, (name, b64) => save(name, Buffer.from(b64, "base64")));
module.exports = { readLoi };
