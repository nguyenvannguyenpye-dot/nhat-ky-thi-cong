// Thử bản đã cài trên Windows: mở khi chưa có mô hình, rồi mở với mô hình giả đặt trong thư mục Tải xuống.
const { _electron } = require("playwright-core"), fs = require("fs"), os = require("os"), path = require("path"), assert = require("assert");
const exe = process.argv[2], out = process.argv[3] || ".", ud = fs.mkdtempSync(path.join(os.tmpdir(), "td3d-")), errs = [];
const open = async () => { const a = await _electron.launch({ executablePath: exe, args: ["--user-data-dir=" + ud, ...(process.platform === "linux" ? ["--no-sandbox"] : []), "--use-angle=swiftshader", "--enable-unsafe-swiftshader"], env: { ...process.env, TD3D_TEST: "1" } }), p = await a.firstWindow(); p.on("pageerror", e => errs.push(e.message)); await p.waitForFunction(() => window.TD3D, null, { timeout: 60000 }); await p.waitForTimeout(1000); return [a, p]; };
(async () => {
  let [a, p] = await open(); assert(await p.locator("#mP").isVisible(), "phải hỏi file mô hình"); await p.screenshot({ path: path.join(out, "1-chua-co-mo-hinh.png") });
  // chọn file bằng nút: file sai phải báo ngay, file đúng phải lên mô hình mà không cần mở lại
  const pick = f => a.evaluate(({ dialog }, f) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] }); }, f), bad = path.join(ud, "sai.json"), bom = path.join(ud, "HM99.json");
  fs.writeFileSync(bad, "{}"); await pick(bad); await p.click("#mP"); await p.waitForFunction(() => /không phải mô hình/.test(document.getElementById("mE").textContent));
  fs.writeFileSync(bom, "\uFEFF" + fs.readFileSync(path.join(__dirname, "HM99.model.json"), "utf8")); await pick(bom); await p.click("#mP"); await p.waitForFunction(() => /Nhà thử/.test(document.getElementById("prj").textContent), null, { timeout: 20000 });
  fs.rmSync(path.join(ud, "mo-hinh.json"));
  const dl = await a.evaluate(({ app }) => app.getPath("downloads")); fs.mkdirSync(dl, { recursive: true }); const f = path.join(dl, "HM99.model.json"); fs.copyFileSync(path.join(__dirname, "HM99.model.json"), f); await a.close();
  try {
    [a, p] = await open(); assert.match(await p.innerText("#prj"), /Nhà thử/); assert.match(await p.innerText("#kTT"), /50,0%/); assert((await p.locator("#list .it").count()) > 0, "phải có cảnh báo chậm");
    const lit = await p.evaluate(() => { TD3D.V.render(); const g = document.getElementById("cv"), c = document.createElement("canvas"); c.width = 200; c.height = 120; const x = c.getContext("2d"); x.drawImage(g, 0, 0, 200, 120); const d = x.getImageData(0, 0, 200, 120).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] + "," + d[i + 1] + "," + d[i + 2]); return s.size; }); assert(lit > 10, "khung 3D trống: " + lit + " màu");
    await p.click("[data-m=ss]"); await p.click("#list .it"); await p.waitForTimeout(800); assert(await p.locator("#right h2").isVisible()); await p.screenshot({ path: path.join(out, "2-mo-hinh-gia.png") }); await a.close();
    fs.rmSync(f); [a, p] = await open(); assert.match(await p.innerText("#prj"), /Nhà thử/, "phải nhớ mô hình sau khi xóa file tải về"); await a.close();
  } finally { fs.rmSync(f, { force: true }); }
  assert.deepStrictEqual(errs, []); console.log("DAT: mở, chọn file, tự nhận mô hình, vẽ 3D, cảnh báo, nhớ mô hình");
})().catch(e => { console.error(e); process.exit(1); });
