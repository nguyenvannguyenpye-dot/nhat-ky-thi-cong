// ===== Bản máy tính (Electron): chèn vào cuối script chung, dùng chung biến với app điện thoại =====
(() => {
  if (!window.NKD) return;
  const D = window.NKD;
  document.documentElement.classList.add("desk");
  const css = document.createElement("style");
  css.textContent = `
  html.desk .app{max-width:1100px}
  html.desk .b{max-width:min(70%,640px)}
  #dkNet{font-size:11px;padding:3px 8px;border-radius:10px;background:rgba(255,255,255,.18);color:#fff;white-space:nowrap;margin-right:4px}
  #dkNet.off{background:#b45309}
  #dkSheet{align-items:center}
  #dkSheet>div{border-radius:16px;max-width:620px}
  .dkrow{border:1px solid var(--line,#d6dbe4);border-radius:10px;padding:10px 12px;margin:8px 0}
  .dkrow b{display:block;font-size:14px;font-weight:600}
  .dkrow code{display:block;font-size:13px;margin:4px 0 6px;word-break:break-all;color:#334155}
  .dkrow small{display:block;color:#64748b;font-size:12px}
  .dkrow .dkb{font:inherit;font-size:13px;padding:5px 12px;border-radius:8px;border:1px solid #1f3864;background:#fff;color:#1f3864;cursor:pointer;margin-right:6px}
  .dkrow .bad{color:#b91c1c}`;
  document.head.append(css);

  // --- nút cài đặt + trạng thái mạng trên đầu trang
  const help = $("helpBtn");
  const net = el("span", null, "Trực tuyến"); net.id = "dkNet";
  const gear = el("button", "hb"); gear.id = "dkGear"; gear.title = "Cài đặt máy tính"; gear.setAttribute("aria-label", "Cài đặt máy tính");
  gear.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  help.parentNode.insertBefore(net, help); help.parentNode.insertBefore(gear, help);

  const sh = el("div", "sheet"); sh.id = "dkSheet";
  sh.innerHTML = '<div><h3>Cài đặt bản máy tính</h3><div id="dkBody"></div><button class="btn" id="dkClose" type="button">Xong</button></div>';
  document.body.append(sh);
  sh.onclick = e => { if (e.target === sh) sh.classList.remove("on"); };
  $("dkClose").onclick = () => { sh.classList.remove("on"); syncLib(true); };

  const ROWS = [
    ["diaryDir", "Thư mục lưu nhật ký (ngoại tuyến)", "Mỗi nhật ký tự lưu vào đây với tên Nhat-ky-thi-cong_dd-mm-yyyy.xlsx. Báo cáo tuần đọc nhật ký từ thư mục này."],
    ["driveDir", "Thư mục Google Drive “NHẬT KÝ THI CÔNG” (trực tuyến)", "App tự tìm trong ổ Google Drive trên máy (My Drive\\NHẬT KÝ THI CÔNG). Drive tự tải lên khi có mạng."],
    ["photoDir", "Thư mục ảnh hiện trường", "Mặc định là thư mục Drive “ẢNH NHẬT KÝ”. App tự lấy ảnh đúng ngày báo cáo theo giờ chụp trong ảnh."],
    ["tdFile", "File tiến độ (BAI XEP PROJECT OS.xlsx trên Google Drive)", "Báo cáo tuần và tháng tự đọc bản mới nhất của file này mỗi khi file thay đổi. Nếu file nằm trong mục “Được chia sẻ với tôi”, hãy thêm lối tắt vào Drive của tôi rồi bấm “Tự tìm”."]
  ];
  async function drawCfg() {
    const c = await D.getCfg(), pend = await D.pending(), body = $("dkBody"); body.textContent = "";
    for (const [k, title, note] of ROWS) {
      const r = el("div", "dkrow"); r.append(el("b", null, title));
      const v = c[k], ok = k === "diaryDir" ? c.diaryOk : k === "driveDir" ? c.driveOk : k === "tdFile" ? c.tdOk : c.photoOk;
      const code = el("code", v && !ok ? "bad" : null, v ? v + (ok ? "" : "  (chưa thấy thư mục)") : "Chưa chọn"); r.append(code);
      const pick = el("button", "dkb", k === "tdFile" ? "Chọn file…" : "Chọn thư mục…"); pick.type = "button"; pick.onclick = async () => { await (k === "tdFile" ? D.pickFile(k) : D.pickDir(k)); drawCfg(); };
      r.append(pick);
      if (k === "diaryDir" && v !== c.defDir) { const b = el("button", "dkb", "Về mặc định"); b.type = "button"; b.onclick = async () => { await D.setCfg({ diaryDir: c.defDir }); drawCfg(); }; r.append(b); }
      if (k !== "diaryDir" && v) { const b = el("button", "dkb", "Bỏ"); b.type = "button"; b.onclick = async () => { await D.setCfg({ [k]: "" }); drawCfg(); }; r.append(b); }
      r.append(el("small", null, note)); body.append(r);
    }
    const fb = el("button", "dkb", "Tự tìm trong Google Drive"); fb.type = "button";
    fb.onclick = async () => { await D.setCfg({ driveDir: "", photoDir: "", tdFile: "" }); await D.autoCfg(); drawCfg(); };
    const pj = el("button", "dkb", "Thông tin dự án…"); pj.type = "button"; pj.onclick = () => { sh.classList.remove("on"); setTab("proj"); };
    body.append(fb, pj);
    if (pend.length) body.append(el("p", null, `Đang chờ lưu vào ổ D: ${pend.join(", ")}. App tự lưu khi thư mục sẵn sàng.`));
    body.append(el("p", null, "Phiên bản " + c.version + ". Không tạo PDF. Thời tiết tra Open-Meteo khi có mạng; mất mạng thì nhắn “nhiệt độ 24-28” để điền tay."));
  }
  gear.onclick = () => { drawCfg(); sh.classList.add("on"); };

  // --- trạng thái mạng + lưu bù file đang chờ
  async function tick() {
    let on = navigator.onLine; try { on = await D.online(); } catch (e) {}
    net.textContent = on ? "Trực tuyến" : "Ngoại tuyến"; net.classList.toggle("off", !on);
    try { const done = await D.flush(); if (done.length) toast("Đã lưu bù vào ổ D: " + done.join(", "), 6000); } catch (e) {}
  }
  window.addEventListener("online", tick); window.addEventListener("offline", tick);
  setInterval(tick, 60000); tick();

  // wkShow chạy bất đồng bộ: gọi chồng nhau sẽ vẽ danh sách 2 lần → xếp hàng
  { const w0 = wkShow; let chain = Promise.resolve(); wkShow = (...a) => (chain = chain.then(() => w0(...a)).catch(() => {})); }

  // --- đọc thư mục nhật ký vào thư viện (dùng cho báo cáo tuần)
  async function syncLib(show) {
    let list = []; try { list = await D.list(); } catch (e) { return; }
    let n = 0;
    for (const f of list) {
      try {
        const cur = await LIB.get(f.iso);
        if (cur && cur.t >= f.mtime - 2000) continue;
        const fb = await fixXlsx(new Blob([await D.read(f.name)], { type: XLSX }));
        const d = await parseDiaryBlob(fb, f.name); d.ngay = d.ngay || f.iso;
        await LIB.put(f.iso, { date: f.iso, name: f.name, blob: fb, data: d, src: "may", t: f.mtime }); n++;
      } catch (e) {}
    }
    if (n && show) toast(`Đã đọc ${n} nhật ký từ thư mục máy.`);
    try { if (n && !$("week").hidden) wkShow(); } catch (e) {}
  }
  window.nkdSyncLib = syncLib;
  setTimeout(() => syncLib(false), 800);
  $("tabWeek").addEventListener("click", () => syncLib(false));

  // --- ảnh hiện trường tự lấy theo ngày
  window.nkdPhotos = async iso => {
    let r; try { r = await D.photosFor(iso); } catch (e) { return 0; }
    if (!r.dir || !r.list.length) return 0;
    const fl = r.list.map(x => new File([x.data], x.name, { type: /png$/i.test(x.name) ? "image/png" : "image/jpeg", lastModified: Date.parse(x.t) || Date.now() }));
    toast(`Đã lấy ${fl.length} ảnh ngày ${vnDate(iso)} từ thư mục ảnh.`);
    await addPhotos(fl);
    return fl.length;
  };
})();
