// Dựng file nhật ký Excel theo mẫu Ban QLDA Bãi Xép (tông navy) – chuyển từ build.py
function buildNhatKy(ExcelJS, d, photos) {
  const BAN = "1D4971", BAND = "B4C0CC", LBL = "E6E9ED", CARD = "DEE3EB", WHITE = "FFFFFF";
  const LINE = "B8BFC8", INK = "1F2937", NAVY = "1D3F63", MUTED = "5B6470", TOPTXT = "DCE4EE";
  const reporter = d.nguoi_bao_cao || "Nguyễn Văn Nguyện";
  photos = photos || [];
  // Sheet Hình ảnh tự thêm/bớt ô theo số ảnh: 2 ảnh một hàng, 3 hàng (6 ảnh) một trang.
  const NCELL = photos.length || 2, NROW = Math.ceil(NCELL / 2), PPAGES = Math.ceil(NROW / 3), TOTAL = 1 + PPAGES;
  const thin = { style: "thin", color: { argb: "FF" + LINE } };
  const BOX = { left: thin, right: thin, top: thin, bottom: thin };
  const dsh = { style: "dashed", color: { argb: "FF" + BAN } };
  const DASH = { left: dsh, right: dsh, top: dsh, bottom: dsh };
  const F = (size = 10, bold = false, color = INK, italic = false) =>
    ({ name: "Arial", size, bold, italic, color: { argb: "FF" + color } });
  const fill = c => ({ type: "pattern", pattern: "solid", fgColor: { argb: "FF" + c }, bgColor: { argb: "FF" + c } });
  const COLS = "ABCDEF";
  const parse = ref => { const m = /^([A-Z])(\d+)$/.exec(ref); return [COLS.indexOf(m[1]) + 1, +m[2]]; };
  const serial = dt => (dt - Date.UTC(1899, 11, 30)) / 86400000;

  const [y, mo, da] = d.ngay.split("-").map(Number);
  const dateVal = new Date(Date.UTC(y, mo - 1, da));

  function put(ws, ref, value, o = {}) {
    const font = o.font || F(), bg = o.bg || WHITE, h = o.h || "left", v = o.v || "center";
    const border = o.border === undefined ? BOX : o.border;
    const [a, b] = ref.split(":");
    const [c1, r1] = parse(a), [c2, r2] = b ? parse(b) : [c1, r1];
    if (b && a !== b) ws.mergeCells(r1, c1, r2, c2);
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) {
      const cell = ws.getCell(r, c);
      cell.fill = fill(bg); cell.font = font;
      if (border) cell.border = border;
      cell.alignment = { horizontal: h, vertical: v === "center" ? "middle" : v, wrapText: true, indent: h === "left" ? 1 : 0 };
    }
    if (value !== undefined && value !== null) ws.getCell(r1, c1).value = value;
    return ws.getCell(r1, c1);
  }
  const height = (ws, r, h) => { ws.getRow(r).height = h; };
  const fit = (text, chars, base = 20) => {
    const lines = String(text || "").split("\n").reduce((s, p) => s + Math.max(1, Math.ceil(p.length / chars)), 0);
    return Math.max(base, 14 * lines + 6);
  };
  function header(ws, title, leftEnd, card, value, lastColIdx) {
    [19, 21, 19, 5].forEach((h, i) => height(ws, i + 1, h));
    put(ws, `A1:${leftEnd}1`, "BAN QLDA BÃI XÉP", { font: F(9.5, true, TOPTXT), bg: BAN, v: "bottom", border: null });
    put(ws, `A2:${leftEnd}3`, title, { font: F(16, true, WHITE), bg: BAN, border: null });
    put(ws, `${card}1`, "Ngày báo cáo:", { font: F(8.5, false, MUTED), bg: CARD, h: "center", v: "bottom" });
    const c = put(ws, `${card}2:${card}3`, value, { font: F(14, true, NAVY), bg: CARD, h: "center" });
    c.numFmt = "dd/mm/yyyy";
    for (let i = 1; i <= lastColIdx; i++) ws.getCell(4, i).fill = fill(BAN);
  }
  function finish(ws, lastCol, r, leftEnd, right, page) {
    height(ws, r, 19);
    const top = { top: { style: "thin", color: { argb: "FF" + BAN } } };
    put(ws, `A${r}:${leftEnd}${r}`, `Người báo cáo: ${reporter}`, { font: F(8.5, false, MUTED), border: top });
    put(ws, `${right}${r}`, `Trang ${page}/${TOTAL}`, { font: F(8.5, true, NAVY), h: "right", border: top });
    const lc = COLS.indexOf(lastCol) + 1;
    for (let rr = 1; rr <= r; rr++) for (let c = 1; c <= lc; c++) {
      const cell = ws.getCell(rr, c);
      if (!cell.fill || cell.fill.type !== "pattern") cell.fill = fill(WHITE);
    }
    ws.pageSetup = {
      paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: ws.nkPages || 1,
      horizontalCentered: true, printArea: `A1:${lastCol}${r}`,
      margins: { left: .35, right: .35, top: .4, bottom: .4, header: .1, footer: .1 }
    };
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = reporter;
  // ---------- sheet 1 ----------
  const ws = wb.addWorksheet("Báo cáo ngày", { views: [{ showGridLines: false }] });
  [30, 11, 11, 11, 11, 22].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  header(ws, "BÁO CÁO THI CÔNG HÀNG NGÀY", "E", "F", dateVal, 6);
  let r = 5;
  const section = text => {
    height(ws, r, 7); r++; height(ws, r, 21);
    put(ws, `A${r}:F${r}`, text, { font: F(10.5, true, NAVY), bg: BAND, border: { bottom: { style: "medium", color: { argb: "FF" + BAN } } } });
    r++;
  };
  const band = text => { height(ws, r, 19); put(ws, `A${r}:F${r}`, text, { font: F(9.5, true, NAVY), bg: BAND }); r++; };
  const grouped = groups => {
    groups = (groups || []).filter(g => g && g[1] && g[1].length);
    if (!groups.length) { height(ws, r, 20); put(ws, `A${r}`, null, { bg: LBL }); put(ws, `B${r}:F${r}`); r++; }
    for (const [name, items] of groups) {
      put(ws, `A${r}:A${r + items.length - 1}`, name, { font: F(10, true), bg: LBL });
      for (const item of items) {
        height(ws, r, Math.max(fit(item, 68), Math.ceil(fit(name, 28) / items.length)));
        put(ws, `B${r}:F${r}`, `•  ${item}`); r++;
      }
    }
  };

  section("1.  THỜI TIẾT");
  height(ws, r, Math.max(22, fit(d.thoi_tiet, 68)));
  put(ws, `A${r}`, "Tình hình thời tiết trong ngày:", { font: F(10, true), bg: LBL });
  put(ws, `B${r}:F${r}`, d.thoi_tiet || null); r++;

  section("2.  NHÂN LỰC, THIẾT BỊ HIỆN CÓ");
  height(ws, r, 19);
  put(ws, `A${r}:C${r}`, "NHÂN LỰC THI CÔNG", { font: F(9.5, true, NAVY), bg: BAND });
  put(ws, `D${r}:F${r}`, "THIẾT BỊ CHÍNH", { font: F(9.5, true, NAVY), bg: BAND }); r++;
  const crews = d.to_doi || [], machines = d.thiet_bi || [];
  const n = Math.max(crews.length + 2, machines.length) + 1, first = r;
  for (let i = 0; i < n; i++) {
    const low = i === n - 1 ? thin : undefined;
    const label = i < machines.length ? `•  ${machines[i][0]}:` : "";
    height(ws, r, label.length <= 22 ? 18 : fit(label, 22));
    for (const [ref, side, bold] of [[`A${r}`, "l", true], [`B${r}:C${r}`, "r", false], [`D${r}:E${r}`, "l", true], [`F${r}`, "r", false]]) {
      const bd = {}; if (side === "l") bd.left = thin; else bd.right = thin; if (low) bd.bottom = low;
      put(ws, ref, null, { font: F(10, bold && !(ref[0] === "A" && i > 1)), border: bd });
    }
    const A = ws.getCell(`A${r}`), B = ws.getCell(`B${r}`), D = ws.getCell(`D${r}`), Fc = ws.getCell(`F${r}`);
    if (i === 0) {
      A.value = "•  BCH công trình:"; if (d.bch != null) B.value = d.bch; B.numFmt = '00" người"';
    } else if (i === 1) {
      A.value = "•  Tổng công nhân:";
      if (crews.length) {
        const span = `B${first + 2}:B${first + n - 1}`;
        const nums = crews.map(c => c[1]).filter(x => typeof x === "number");
        B.value = { formula: `IF(COUNT(${span})<${crews.length},"",SUM(${span}))`, result: nums.length < crews.length ? "" : nums.reduce((s, x) => s + x, 0) };
        B.numFmt = '00" người, gồm:"';
      } else { if (d.tong_cong_nhan != null) B.value = d.tong_cong_nhan; B.numFmt = '00" người"'; }
    } else {
      if (i - 2 < crews.length) { A.value = `      ◦  ${crews[i - 2][0]}:`; if (crews[i - 2][1] != null) B.value = crews[i - 2][1]; }
      B.numFmt = '00" công nhân"';
    }
    let unit = "máy";
    if (i < machines.length) {
      const [name, qty, u] = machines[i]; unit = u || "máy";
      D.value = `•  ${name}:`; Fc.value = qty == null ? 1 : qty;
    } else Fc.value = { formula: `IF(D${r}="","",1)`, result: "" };
    Fc.numFmt = '00" ' + String(unit).replace(/"/g, "") + '"';
    r++;
  }

  section("3.  TIẾN ĐỘ CÔNG VIỆC THỰC HIỆN");
  grouped(d.cong_viec);

  section("4.  NGHIỆM THU CÔNG VIỆC XÂY DỰNG");
  const blocks = d.nghiem_thu || [];
  for (const b of blocks) { if (b.tieu_de) band(b.tieu_de); grouped(b.nhom); }
  const note = d.nghiem_thu_ghi_chu;
  if (note || !blocks.length) {
    height(ws, r, fit(note, 95, 22));
    put(ws, `A${r}:F${r}`, note || null, { font: F(10, false, MUTED, true), border: DASH }); r++;
  }

  section("5.  CÔNG TÁC ATLĐ VÀ VSMT");
  height(ws, r, 18);
  const levels = ["Tốt", "Trung bình", "Kém"];
  put(ws, `A${r}`, null, { bg: BAND });
  [`B${r}:C${r}`, `D${r}:E${r}`, `F${r}`].forEach((ref, k) => put(ws, ref, levels[k], { font: F(9.5, true, NAVY), bg: BAND, h: "center" }));
  r++;
  for (const [key, label] of [["atld", "An toàn lao động (ATLĐ):"], ["vsmt", "Vệ sinh môi trường (VSMT):"]]) {
    const rating = d[key] === undefined ? "Tốt" : d[key];
    height(ws, r, 22);
    put(ws, `A${r}`, label, { font: F(10, true), bg: LBL });
    [`B${r}:C${r}`, `D${r}:E${r}`, `F${r}`].forEach((ref, k) => {
      const c = put(ws, ref, rating === levels[k] ? "☒" : "☐", { font: F(15, false, NAVY), h: "center" });
      c.dataValidation = { type: "list", allowBlank: false, showErrorMessage: true, formulae: ['"☐,☒"'] };
    });
    r++;
  }

  section("6.  Ý KIẾN / KIẾN NGHỊ VÀ MỘT SỐ NỘI DUNG KHÁC");
  const Q = {
    a: "Mô tả chi tiết các sự cố, hư hỏng, tai nạn lao động, các vấn đề phát sinh khác và biện pháp khắc phục (nếu có)",
    b: "Các kiến nghị của nhà thầu thi công xây dựng, giám sát TC xây dựng (nếu có)",
    c: "Ý kiến về việc giải quyết các phát sinh của các bên có liên quan (CĐT, Giám sát, Thiết kế)"
  };
  for (const k of ["a", "b", "c"]) {
    const ans = (d.y_kien || {})[k] || null;
    height(ws, r, k === "a" ? 27 : 19);
    put(ws, `A${r}:F${r}`, `${k}.  ${Q[k]}`, { font: F(9.5, true), bg: LBL });
    height(ws, r + 1, fit(ans, 100, 30));
    put(ws, `A${r + 1}:F${r + 1}`, ans, { v: "top" });
    r += 2;
  }
  height(ws, r, 7);
  finish(ws, "F", r + 1, "E", "F", 1);

  // ---------- sheet 2 ----------
  const ws2 = wb.addWorksheet("Hình ảnh", { views: [{ showGridLines: false }] });
  [48, 24, 23.3].forEach((w, i) => { ws2.getColumn(i + 1).width = w; });
  header(ws2, "NHẬT KÝ HÌNH ẢNH HIỆN TRƯỜNG", "B", "C", { formula: "'Báo cáo ngày'!F2", result: serial(dateVal) }, 3);
  const pb = { style: "thin", color: { argb: "FF" + BAN } };
  const topB = { top: { style: "thin", color: { argb: "FF" + BAN } } };
  let rr = 5, i = 0;
  for (let pg = 0; pg < PPAGES; pg++) {
    for (let k = 0; k < 3 && i < NCELL; k++) {
      height(ws2, rr, 12); rr++; height(ws2, rr, 192);
      const single = i === NCELL - 1; // ảnh lẻ cuối cùng: một ô rộng, ảnh ở giữa
      for (let j = 0; j < (single ? 1 : 2); j++, i++) {
        const ref = single ? `A${rr}:C${rr}` : j === 0 ? `A${rr}` : `B${rr}:C${rr}`;
        const p = photos[i];
        if (!p) { put(ws2, ref, `Ảnh ${i + 1}\nChờ bổ sung`, { font: F(10, false, MUTED), h: "center", border: DASH }); continue; }
        put(ws2, ref, null, { bg: BAND, border: { left: pb, right: pb, top: pb, bottom: pb } });
        const s = Math.min(326 / p.w, 245 / p.h), w = Math.round(p.w * s), h = Math.round(p.h * s);
        const id = wb.addImage({ base64: p.base64, extension: "jpeg" });
        const x = single ? Math.round((682 - w) / 2) : Math.round(7 + (326 - w) / 2);
        ws2.addImage(id, {
          tl: { nativeCol: single ? 0 : j, nativeColOff: x * 9525, nativeRow: rr - 1, nativeRowOff: Math.round(5 + (245 - h) / 2) * 9525 },
          ext: { width: w, height: h }, editAs: "oneCell"
        });
      }
      rr++;
    }
    height(ws2, rr, 24); rr++;
    if (pg < PPAGES - 1) {
      height(ws2, rr, 19);
      put(ws2, `A${rr}:B${rr}`, `Người báo cáo: ${reporter}`, { font: F(8.5, false, MUTED), border: topB });
      put(ws2, `C${rr}`, `Trang ${pg + 2}/${TOTAL}`, { font: F(8.5, true, NAVY), h: "right", border: topB });
      ws2.getRow(rr).addPageBreak(); rr++;
    }
  }
  ws2.nkPages = PPAGES;
  finish(ws2, "C", rr, "B", "C", TOTAL);
  if (PPAGES > 1) ws2.pageSetup.printTitlesRow = "1:4";
  return wb;
}
if (typeof module !== "undefined") module.exports = { buildNhatKy };
