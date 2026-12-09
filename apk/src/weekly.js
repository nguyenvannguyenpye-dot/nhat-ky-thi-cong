
// ======================= BÁO CÁO TUẦN (09/12/2026) =======================
// Thư viện nhật ký (IndexedDB "nk-lib", không bị xóa khi bấm "+ báo cáo mới"), nhập file tiến độ,
// đọc lại file nhật ký Excel, dựng báo cáo tuần theo mẫu xanh navy 4 sheet (như .tao-bao-cao-tuan.py).
const LIB = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise(res => {
    try { const q = indexedDB.open("nk-lib", 1); q.onupgradeneeded = () => { q.result.createObjectStore("d"); q.result.createObjectStore("kv"); }; q.onsuccess = () => res(q.result); q.onerror = () => res(null); }
    catch (e) { res(null); }
  }));
  const tx = async (store, mode, fn) => { const db = await open(); if (!db) return null; return new Promise(r => { try { const t = db.transaction(store, mode); const q = fn(t.objectStore(store)); t.oncomplete = () => r(q && q.result); t.onerror = () => r(null); } catch (e) { r(null); } }); };
  return {
    put: (k, v) => tx("d", "readwrite", s => s.put(v, k)),
    get: k => tx("d", "readonly", s => s.get(k)),
    del: k => tx("d", "readwrite", s => s.delete(k)),
    all: async () => { const db = await open(); if (!db) return []; return new Promise(r => { const out = []; try { const c = db.transaction("d").objectStore("d").openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out.push(Object.assign({ key: cur.key }, cur.value)); cur.continue(); } else r(out); }; c.onerror = () => r(out); } catch (e) { r(out); } }); },
    kvPut: (k, v) => tx("kv", "readwrite", s => s.put(v, k)),
    kvGet: k => tx("kv", "readonly", s => s.get(k)),
    kvDel: k => tx("kv", "readwrite", s => s.delete(k))
  };
})();
async function libSaveDiary(data, name, blob, src) {
  if (!data || !data.ngay || !blob) return;
  await LIB.put(data.ngay, { date: data.ngay, name, blob, data, src: src || "app", t: Date.now() });
}
const WD = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const isoOf = dt => `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
const utc = iso => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const addD = (iso, n) => isoOf(new Date(utc(iso).getTime() + n * 864e5));
const mondayOf = iso => { const d = utc(iso), w = (d.getUTCDay() + 6) % 7; return addD(iso, -w); };
function isoWeek(iso) { const d = utc(iso); const t = new Date(d); t.setUTCDate(d.getUTCDate() + 3 - (d.getUTCDay() + 6) % 7); const y = t.getUTCFullYear(); const f = new Date(Date.UTC(y, 0, 4)); return [y, 1 + Math.round(((t - f) / 864e5 - 3 + (f.getUTCDay() + 6) % 7) / 7)]; }
const dm = iso => iso.slice(8, 10) + "/" + iso.slice(5, 7);
const toISO = v => {
  if (v instanceof Date && !isNaN(v)) return isoOf(v);
  if (typeof v === "number" && v > 20000 && v < 80000) return isoOf(new Date(Date.UTC(1899, 11, 30) + v * 864e5));
  if (typeof v === "string") { const m = v.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/); if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`; }
  return null;
};
const cv = c => { let v = c && c.value; if (v && typeof v === "object" && !(v instanceof Date)) { if ("result" in v) v = v.result; else if (v.richText) v = v.richText.map(r => r.text).join(""); else if (v.text) v = v.text; else if (v.formula) v = null; } return v; };
const cs = c => { const v = cv(c); return v == null ? "" : (v instanceof Date ? isoOf(v) : String(v)).trim(); };

// File do openpyxl lập ghi đường dẫn tuyệt đối trong .rels (Target="/xl/..."), ExcelJS không đọc được ảnh -> đổi về đường dẫn tương đối.
async function fixXlsx(blob) {
  if (typeof JSZip === "undefined") return blob;
  try {
    const z = await JSZip.loadAsync(await blob.arrayBuffer()); let ch = false;
    for (const name of Object.keys(z.files)) {
      if (/^xl\/drawings\/[^/]+\.xml$/.test(name)) {
        // openpyxl ghi <wsDr xmlns="..."> không có tiền tố xdr: mà ExcelJS cần
        const x = await z.file(name).async("string");
        if (/<wsDr[\s>]/.test(x)) { z.file(name, x.replace(/<wsDr([^>]*?)xmlns="/, '<wsDr$1xmlns:xdr="').replace(/<(\/?)([A-Za-z][\w.-]*)(?=[\s/>])/g, "<$1xdr:$2")); ch = true; }
        continue;
      }
      if (!/\.rels$/.test(name)) continue;
      const base = name.replace(/_rels\/[^/]+$/, "").split("/").filter(Boolean);
      const x = await z.file(name).async("string");
      const y = x.replace(/Target="\/([^"]+)"/g, (m, t) => { const to = t.split("/"); let i = 0; while (i < base.length && i < to.length - 1 && base[i] === to[i]) i++; return 'Target="' + [...Array(base.length - i).fill(".."), ...to.slice(i)].join("/") + '"'; });
      if (y !== x) { z.file(name, y); ch = true; }
    }
    return ch ? await z.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: XLSX }) : blob;
  } catch (e) { return blob; }
}
// ---------- đọc lại file nhật ký (mẫu Ban QLDA, do app hoặc máy tính lập) ----------
async function parseDiaryBlob(blob, fname) {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await blob.arrayBuffer());
  const ws = wb.getWorksheet("Báo cáo ngày") || wb.worksheets[0];
  const d = { ngay: null, thoi_tiet: "", bch: null, to_doi: [], tong_cong_nhan: null, thiet_bi: [], cong_viec: [], nghiem_thu: [], nghiem_thu_ghi_chu: null, atld: null, vsmt: null, y_kien: { a: "", b: "", c: "" }, nguoi_bao_cao: "" };
  for (const a of ["F2", "E2", "C2"]) { const x = toISO(cv(ws.getCell(a))); if (x) { d.ngay = x; break; } }
  if (!d.ngay && fname) { const m = fname.match(/(\d{2})-(\d{2})-(\d{4})/); if (m) d.ngay = `${m[3]}-${m[2]}-${m[1]}`; }
  let sec = 0, grp = null, ntBlock = null, yk = null;
  const unitOf = c => { const f = c.numFmt || ""; const m = f.match(/"\s*([^"]+)"/); return m ? m[1].trim() : "máy"; };
  for (let r = 1; r <= ws.rowCount; r++) {
    const Bc = ws.getCell(r, 2), Dc = ws.getCell(r, 4);
    const A = cs(ws.getCell(r, 1)), B = Bc.master && Bc.master.col < 2 ? "" : cs(Bc), D = Dc.master && Dc.master.col < 4 ? "" : cs(Dc);
    const ms = A.match(/^(\d)\.\s+\S/); if (ms && A === A.toUpperCase() && /[A-ZĐ]/.test(A)) { sec = +ms[1]; grp = null; continue; }
    if (/^Người báo cáo:/i.test(A)) { d.nguoi_bao_cao = A.replace(/^Người báo cáo:\s*/i, "").replace(/\s+–\s+.*$/, ""); continue; }
    if (sec === 1 && /thời tiết/i.test(A) && B) d.thoi_tiet = B;
    else if (sec === 2) {
      const a = A.replace(/^[•◦\s]+/, "").replace(/:$/, "");
      const bv = cv(ws.getCell(r, 2));
      if (/^BCH/i.test(a)) d.bch = typeof bv === "number" ? bv : null;
      else if (/^Tổng công nhân/i.test(a)) d.tong_cong_nhan = typeof bv === "number" ? bv : null;
      else if (A.includes("◦") && a) d.to_doi.push([a.trim(), typeof bv === "number" ? bv : null]);
      const dn = D.replace(/^[•\s]+/, "").replace(/:$/, "");
      if (dn && !/THIẾT BỊ/i.test(dn)) { const fc = ws.getCell(r, 6), fv = cv(fc); d.thiet_bi.push([dn, typeof fv === "number" ? fv : null, unitOf(fc)]); }
    } else if (sec === 3) {
      if (A && !/^\d\./.test(A) && !(grp && grp[0] === A)) { grp = [A, []]; d.cong_viec.push(grp); }
      if (B && grp) grp[1].push(B.replace(/^•\s*/, ""));
    } else if (sec === 4) {
      if (A && !B) { if (/nghiệm thu/i.test(A) && A.length < 40) { ntBlock = { tieu_de: A, nhom: [] }; d.nghiem_thu.push(ntBlock); grp = null; } else d.nghiem_thu_ghi_chu = A; }
      else if (B) { if (!ntBlock) { ntBlock = { tieu_de: "", nhom: [] }; d.nghiem_thu.push(ntBlock); } if (A && !(grp && grp[0] === A)) { grp = [A, []]; ntBlock.nhom.push(grp); } if (grp) grp[1].push(B.replace(/^•\s*/, "")); }
    } else if (sec === 5 && /(ATLĐ|VSMT|An toàn|Vệ sinh)/i.test(A)) {
      const lv = [[2, "Tốt"], [4, "Trung bình"], [6, "Kém"]].find(([c]) => cs(ws.getCell(r, c)) === "☒");
      if (/VSMT|Vệ sinh/i.test(A)) d.vsmt = lv ? lv[1] : null; else d.atld = lv ? lv[1] : null;
    } else if (sec === 6) {
      const k = A.match(/^([abc])\.\s/); if (k) { yk = k[1]; continue; }
      if (yk && A) { d.y_kien[yk] = A; yk = null; }
    }
  }
  return d;
}
async function diaryImages(blob) {
  try {
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await blob.arrayBuffer());
    const ws = wb.getWorksheet("Hình ảnh") || wb.worksheets[1]; if (!ws) return [];
    const ims = ws.getImages().map(im => ({ im, r: im.range.tl.nativeRow != null ? im.range.tl.nativeRow : im.range.tl.row, c: im.range.tl.nativeCol != null ? im.range.tl.nativeCol : im.range.tl.col }))
      .sort((a, b) => a.r - b.r || a.c - b.c);
    const out = [];
    for (const { im } of ims) {
      const md = wb.getImage(+im.imageId); if (!md) continue;
      const ext = md.extension === "png" ? "png" : "jpeg";
      let b = md.base64 ? md.base64.replace(/^data:[^,]+,/, "") : null;
      if (!b && md.buffer) { const u = new Uint8Array(md.buffer); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); b = btoa(s); }
      if (!b) continue;
      try {
        const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: "image/" + ext }));
        const k = Math.min(1, 1000 / Math.max(bmp.width, bmp.height)), cv2 = document.createElement("canvas");
        cv2.width = Math.round(bmp.width * k); cv2.height = Math.round(bmp.height * k); cv2.getContext("2d").drawImage(bmp, 0, 0, cv2.width, cv2.height);
        out.push({ base64: cv2.toDataURL("image/jpeg", 0.82).split(",")[1], ext: "jpeg", w: cv2.width, h: cv2.height });
      } catch (e) { out.push({ base64: b, ext, w: 4, h: 3 }); }
    }
    return out;
  } catch (e) { return []; }
}

// ---------- file tiến độ ----------
// Hỗ trợ: "Tiến độ thi công HM08,09.xlsx" (sheet 'Tiến độ': A ID, B tên "HM08-0xx – …", D bắt đầu, E kết thúc, G tỷ trọng, H %KH, I %TT, R nhóm)
// và "BAI XEP PROJECT OS.xlsx" (sheet '03_GIÁM SÁT HIỆN TRƯỜNG': C mã, D tên, H thời gian, I bắt đầu, J kết thúc, K %KH, L %TT, M trạng thái, G/O/V ghi chú).
const pct = v => typeof v === "number" ? (v > 1.0001 ? v / 100 : v) : (typeof v === "string" && /^[\d.,]+\s*%?$/.test(v.trim()) ? parseFloat(v.replace(",", ".")) / (v.includes("%") || parseFloat(v) > 1 ? 100 : 1) : null);
async function parseProgress(blob, name) {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await blob.arrayBuffer());
  const rows = [];
  let ws = wb.getWorksheet("Tiến độ");
  if (ws) {
    for (let r = 1; r <= ws.rowCount; r++) {
      const t = cs(ws.getCell(r, 2)); const m = t.match(/^\s*([A-Z]{1,4}\d{1,3}(?:-\d{2,4})?)\s*[–-]\s*(.+)$/); if (!m) continue;
      const ma = m[1], hm = ma.split("-")[0], top = !ma.includes("-");
      rows.push({ ma, ten: m[2].trim(), hm, top, nhom: cv(ws.getCell(r, 18)) === 1 || top, bd: toISO(cv(ws.getCell(r, 4))), kt: toISO(cv(ws.getCell(r, 5))),
        w: typeof cv(ws.getCell(r, 7)) === "number" ? cv(ws.getCell(r, 7)) : null, kh: pct(cv(ws.getCell(r, 8))), tt: pct(cv(ws.getCell(r, 9))), ghi: "" });
    }
    if (rows.length) return { kind: "Tiến độ thi công", name, rows };
  }
  ws = wb.getWorksheet("03_GIÁM SÁT HIỆN TRƯỜNG") || wb.worksheets.find(w => /GIÁM SÁT/i.test(w.name));
  if (ws) {
    let hm = null;
    for (let r = 2; r <= ws.rowCount; r++) {
      const c = cs(ws.getCell(r, 3));
      const g = /^BX-(HM\d+)$/.exec(c); if (g) { hm = g[1]; rows.push({ ma: hm, ten: cs(ws.getCell(r, 4)), hm, top: true, nhom: true }); continue; }
      if (hm && c.startsWith(hm + "-")) {
        const M = cs(ws.getCell(r, 13)), dur = cv(ws.getCell(r, 8));
        rows.push({ ma: c, ten: cs(ws.getCell(r, 4)), hm, top: false, nhom: !M, bd: toISO(cv(ws.getCell(r, 9))), kt: toISO(cv(ws.getCell(r, 10))),
          w: typeof dur === "number" ? dur : null, kh: pct(cv(ws.getCell(r, 11))), tt: M === "ĐÃ HOÀN THÀNH" ? 1 : pct(cv(ws.getCell(r, 12))),
          ghi: [cs(ws.getCell(r, 7)), cs(ws.getCell(r, 15)), cs(ws.getCell(r, 22))].filter(Boolean).join("; ") });
      } else if (hm && /^BX-/.test(c)) hm = null;
    }
    if (rows.length) return { kind: "BAI XEP PROJECT OS", name, rows };
  }
  throw new Error("Không nhận ra file tiến độ. Cần sheet 'Tiến độ' (file Tiến độ thi công) hoặc '03_GIÁM SÁT HIỆN TRƯỜNG' (file Project OS).");
}
// % kế hoạch của một công tác tại ngày t (ngày lịch, tính cả ngày đầu/cuối)
const pkAt = (r, t) => { if (!r.bd || !r.kt) return null; if (t < r.bd) return 0; if (t >= r.kt) return 1; return (utc(t) - utc(r.bd) + 864e5) / (utc(r.kt) - utc(r.bd) + 864e5); };
function hmProgress(P, hm, t) {
  const top = P.rows.find(r => r.top && r.hm === hm);
  const leaf = P.rows.filter(r => r.hm === hm && !r.top && !r.nhom && r.bd && r.kt);
  let s = 0, w = 0, st = 0;
  for (const r of leaf) { const ww = r.w || 1; s += ww * pkAt(r, t); st += ww * (r.tt || 0); w += ww; }
  const ttNow = top && typeof top.tt === "number" ? top.tt : (w ? st / w : null);
  const nm = top ? top.ten : "";
  return { ten: nm ? hm + " – " + nm : hm, ma: hm, kh: w ? s / w : null, tt: ttNow };
}

const tdDateOf = P => P.date || ((m) => m ? `${m[3]}-${m[2]}-${m[1]}` : todayISO())((P.at || "").match(/(\d{2})\/(\d{2})\/(\d{4})/));
// mỗi lần nhập file tiến độ: lưu % thực tế từng hạng mục theo ngày nhập để vẽ lũy kế thực tế trong tuần
async function tdSaveHist(P) {
  P.date = todayISO(); const h = (await LIB.kvGet("tdhist")) || {}, o = {};
  for (const x of [...new Set(P.rows.filter(r => r.top).map(r => r.hm))]) { const v = hmProgress(P, x, P.date).tt; if (v != null) o[x] = v; }
  h[P.date] = o; await LIB.kvPut("tdhist", h);
}
const DAYNAME = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
// ---------- vẽ biểu đồ thành ảnh PNG ----------
function chartPNG(w, h, draw) { const c = document.createElement("canvas"); c.width = w * 2; c.height = h * 2; const g = c.getContext("2d"); g.scale(2, 2); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.font = "12px Arial"; draw(g, w, h); return c.toDataURL("image/png").split(",")[1]; }
function barStackPNG(title, labels, series) {
  return chartPNG(660, 240, (g, W, H) => {
    g.fillStyle = "#1D4971"; g.font = "bold 13px Arial"; g.textAlign = "center"; g.fillText(title, W / 2, 18);
    const L = 40, R = 12, T = 30, Bm = 52, cw = (W - L - R) / labels.length;
    const tot = labels.map((_, i) => series.reduce((s, x) => s + (x.v[i] || 0), 0)); const mx = Math.max(5, ...tot); const step = Math.ceil(mx / 5 / 5) * 5 || 1; const top = step * 5;
    g.strokeStyle = "#E5E7EB"; g.fillStyle = "#6B7280"; g.font = "10px Arial"; g.textAlign = "right";
    for (let k = 0; k <= 5; k++) { const y = H - Bm - (H - Bm - T) * k / 5; g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.fillText(String(step * k), L - 5, y + 3); }
    labels.forEach((lb, i) => {
      let y0 = H - Bm; const x = L + i * cw + cw * 0.22, bw = cw * 0.56;
      series.forEach(s => { const v = s.v[i] || 0; const hh = (H - Bm - T) * v / top; g.fillStyle = s.c; g.fillRect(x, y0 - hh, bw, hh); if (v && hh > 12) { g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "bold 10px Arial"; g.fillText(String(v), x + bw / 2, y0 - hh / 2 + 4); } y0 -= hh; });
      if (tot[i]) { g.fillStyle = "#1F2937"; g.textAlign = "center"; g.font = "bold 10px Arial"; g.fillText(String(tot[i]), x + bw / 2, y0 - 4); }
      g.fillStyle = "#374151"; g.font = "10px Arial"; lb.split("\n").forEach((p, j) => g.fillText(p, L + i * cw + cw / 2, H - Bm + 14 + j * 12));
    });
    let lx = W / 2 - series.length * 50; series.forEach(s => { g.fillStyle = s.c; g.fillRect(lx, H - 14, 10, 10); g.fillStyle = "#374151"; g.textAlign = "left"; g.fillText(s.n, lx + 14, H - 5); lx += 100; });
  });
}
function linePNG(title, labels, series) {
  return chartPNG(660, 250, (g, W, H) => {
    g.fillStyle = "#1D4971"; g.font = "bold 14px Arial"; g.textAlign = "center"; g.fillText(title, W / 2, 20);
    const vals = series.flatMap(s => s.v).filter(v => v != null);
    let lo = Math.floor((Math.min(...vals) - 0.03) * 20) / 20, hi = Math.ceil((Math.max(...vals) + 0.03) * 20) / 20; lo = Math.max(0, lo); hi = Math.min(1, Math.max(hi, lo + 0.1));
    const L = 46, R = 16, T = 34, B = 58, cw = (W - L - R) / labels.length, Y = v => H - B - (H - B - T) * (v - lo) / (hi - lo), X = i => L + cw * i + cw / 2;
    g.font = "10px Arial"; g.textAlign = "right";
    for (let v = lo; v <= hi + 1e-9; v += 0.05) { const y = Y(v); g.strokeStyle = "#E5E7EB"; g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.fillStyle = "#6B7280"; g.fillText(Math.round(v * 100) + "%", L - 5, y + 3); }
    g.textAlign = "center"; g.fillStyle = "#374151"; labels.forEach((lb, i) => lb.split("\n").forEach((p, j) => g.fillText(p, X(i), H - B + 14 + j * 12)));
    for (const s of series) {
      g.strokeStyle = g.fillStyle = s.c; g.lineWidth = 2; g.setLineDash(s.dash ? [6, 4] : []); g.beginPath(); let on = false;
      s.v.forEach((v, i) => { if (v == null) { if (s.dash) on = false; return; } if (on) g.lineTo(X(i), Y(v)); else { g.moveTo(X(i), Y(v)); on = true; } }); g.stroke(); g.setLineDash([]);
      s.v.forEach((v, i) => { if (v == null) return; g.beginPath(); if (s.dash) g.arc(X(i), Y(v), 3, 0, 7); else g.rect(X(i) - 3.5, Y(v) - 3.5, 7, 7); g.fill(); });
    }
    let lx = W / 2 - series.length * 55; g.font = "11px Arial"; g.textAlign = "left";
    series.forEach(s => { g.strokeStyle = g.fillStyle = s.c; g.lineWidth = 2; g.setLineDash(s.dash ? [6, 4] : []); g.beginPath(); g.moveTo(lx, H - 12); g.lineTo(lx + 22, H - 12); g.stroke(); g.setLineDash([]); g.fillStyle = "#374151"; g.fillText(s.n, lx + 26, H - 8); lx += 110; });
  });
}
function barKHTTPNG(title, items) {
  return chartPNG(660, 230, (g, W, H) => {
    g.fillStyle = "#1D4971"; g.font = "bold 13px Arial"; g.textAlign = "center"; g.fillText(title, W / 2, 18);
    const L = 170, R = 70, T = 34, rowH = (H - T - 24) / Math.max(1, items.length);
    items.forEach((it, i) => {
      const y = T + i * rowH; g.fillStyle = "#1F2937"; g.textAlign = "right"; g.font = "bold 11px Arial"; g.fillText(it.n, L - 8, y + rowH / 2 + 4);
      [["Kế hoạch", it.kh, "#9DB2CC"], ["Thực tế", it.tt, "#1D4971"]].forEach(([lb, v, c], j) => {
        const by = y + 6 + j * (rowH - 12) / 2, bh = (rowH - 16) / 2; g.fillStyle = "#EEF1F5"; g.fillRect(L, by, W - L - R, bh);
        if (v != null) { g.fillStyle = c; g.fillRect(L, by, (W - L - R) * Math.min(1, v), bh); g.fillStyle = "#1F2937"; g.textAlign = "left"; g.font = "10px Arial"; g.fillText(lb + " " + (v * 100).toFixed(1).replace(".", ",") + "%", L + (W - L - R) * Math.min(1, v) + 4, by + bh - 2); }
      });
    });
  });
}

// ---------- dựng file báo cáo tuần (ExcelJS) ----------
function buildWeekly(W) {
  const NAVY = "1D4971", KY = "DCE3EA", BAR = "B8C5D3", HEAD = "DCE3EA", LAB = "EEF1F5", BORD = "A9B7C6", RED = "B42318", AMB = "B54708", GRN = "067647";
  const wb = new ExcelJS.Workbook(); wb.creator = W.reporter;
  const thin = { style: "thin", color: { argb: "FF" + BORD } }, BX = { left: thin, right: thin, top: thin, bottom: thin };
  const fill = c => ({ type: "pattern", pattern: "solid", fgColor: { argb: "FF" + c } });
  const font = (sz = 10, b = false, c = "1F2937", i = false) => ({ name: "Arial", size: sz, bold: b, italic: i, color: { argb: "FF" + c } });
  const AL = (h = "left", v = "middle") => ({ horizontal: h, vertical: v, wrapText: true });
  const col = n => String.fromCharCode(64 + n), num = L => L.charCodeAt(0) - 64;
  const cell = (ws, ref, v, o = {}) => { const c = ws.getCell(ref); if (v !== undefined) c.value = v; c.font = o.f || font(9); c.alignment = o.al || AL("center"); if (o.fill) c.fill = fill(o.fill); if (o.border !== false) c.border = BX; if (o.fmt) c.numFmt = o.fmt; return c; };
  const box = (ws, rng, v, o = {}) => { const [a, b] = rng.split(":"); if (b && a !== b) ws.mergeCells(rng); cell(ws, a, v, o); if (b) { const r1 = +a.match(/\d+/)[0], r2 = +b.match(/\d+/)[0], c1 = num(a[0]), c2 = num(b[0]); for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) { const x = ws.getCell(r, c); x.border = BX; if (o.fill) x.fill = fill(o.fill); } } };
  const H = (ws, r, h) => { ws.getRow(r).height = h; };
  function setup(name, widths, title) {
    const ws = wb.addWorksheet(name, { views: [{ showGridLines: false }] });
    widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
    const last = col(widths.length), mid = col(widths.length - (widths.length >= 6 ? 2 : 0));
    ws.pageSetup = { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: .4, right: .4, top: .5, bottom: .6, header: .2, footer: .2 } };
    ws.headerFooter = { oddFooter: "&L&8Người báo cáo: " + W.reporter + "&R&8Trang &P/&N" };
    const lm = col(num(mid) - 1);
    ws.mergeCells(`A1:${lm}1`); ws.mergeCells(`A2:${lm}3`);
    for (let r = 1; r <= 3; r++) for (let c = 1; c < num(mid); c++) ws.getCell(r, c).fill = fill(NAVY);
    cell(ws, "A1", W.unit.toUpperCase(), { f: font(9, true, "FFFFFF"), al: AL(), border: false, fill: NAVY });
    cell(ws, "A2", title, { f: font(15, true, "FFFFFF"), al: AL(), border: false, fill: NAVY });
    [["Kỳ báo cáo", font(8, false, NAVY, true)], [W.tuan, font(13, true, NAVY)], [W.ky, font(9, true, NAVY)]].forEach(([t, f], i) => {
      if (mid !== last) ws.mergeCells(`${mid}${i + 1}:${last}${i + 1}`); cell(ws, `${mid}${i + 1}`, t, { f, border: false, fill: KY });
      for (let c = num(mid); c <= num(last); c++) ws.getCell(i + 1, c).fill = fill(KY);
    });
    H(ws, 2, 20); H(ws, 3, 16);
    return [ws, last];
  }
  const note = (ws, r, last, txt, label = "NGUỒN DỮ LIỆU") => {
    const narrow = (ws.getColumn(1).width || 10) < 10; const t0 = narrow ? "C" : "B";
    if (narrow) ws.mergeCells(`A${r}:B${r}`);
    cell(ws, `A${r}`, label, { f: font(8, true, "FFFFFF"), fill: NAVY, border: false }); if (narrow) ws.getCell(`B${r}`).fill = fill(NAVY);
    ws.mergeCells(`${t0}${r}:${last}${r}`); cell(ws, `${t0}${r}`, txt, { f: font(8, false, "374151", true), al: AL(), border: false });
    H(ws, r, Math.max(24, 13 * (Math.floor(txt.length / 110) + 1)));
  };
  const section = (ws, r, last, txt) => { ws.mergeCells(`A${r}:${last}${r}`); cell(ws, `A${r}`, txt, { f: font(10, true, NAVY), fill: BAR, al: AL(), border: false }); H(ws, r, 18); };
  const sub = (ws, r, last, txt) => { ws.mergeCells(`A${r}:${last}${r}`); cell(ws, `A${r}`, txt, { f: font(9, true, NAVY), al: AL(), border: false }); };
  const img = (ws, b64, ext, tl, w, h) => { const id = wb.addImage({ base64: b64, extension: ext }); ws.addImage(id, { tl, ext: { width: w, height: h }, editAs: "oneCell" }); };
  const DAYS = W.days;
  const CC = { red: RED, amb: AMB, grn: GRN };

  // ---- Sheet 1
  let [ws, last] = setup("1. Tổng quan", [22, 10, 10, 10, 10, 10, 10, 10, 10], "BÁO CÁO THI CÔNG TUẦN");
  note(ws, 5, last, W.ghiNguon);
  W.kpi.forEach(([t, v, s], i) => {
    const [a, b] = [["A", "A"], ["B", "D"], ["E", "F"], ["G", "I"]][i];
    [[7, t, font(8, false, "4B5563")], [8, v, font(16, true, NAVY)], [9, s, font(8, false, "6B7280", true)]].forEach(([r, val, f]) => box(ws, `${a}${r}:${b}${r}`, val, { f }));
  });
  H(ws, 8, 30); H(ws, 9, 24);
  cell(ws, "A11", "TÓM TẮT TUẦN", { f: font(10, true, NAVY), al: AL(), border: false });
  let r = 12;
  for (const t of W.tomTat) { ws.mergeCells(`A${r}:${last}${r}`); cell(ws, `A${r}`, "•  " + t.txt, { f: font(9, !!t.b, CC[t.c] || "1F2937"), al: AL(), border: false }); H(ws, r, 14 * (Math.floor(t.txt.length / 105) + 1) + 2); r++; }
  r++; section(ws, r, last, "1.  THỜI TIẾT TRONG TUẦN"); r++;
  cell(ws, `A${r}`, "Ngày", { f: font(9, true, NAVY), fill: HEAD }); DAYS.forEach((d, i) => cell(ws, `${col(2 + i)}${r}`, d.lbl, { f: font(8, true, NAVY), fill: HEAD })); H(ws, r, 26); r++;
  for (const [lab, key] of [["Thời tiết", "tt"], ["Nhiệt độ", "nd"]]) {
    cell(ws, `A${r}`, lab, { f: font(9, true), fill: LAB, al: AL() });
    DAYS.forEach((d, i) => cell(ws, `${col(2 + i)}${r}`, d[key] || (d.co ? "" : "–"), { f: font(8, false, d.co ? "1F2937" : "9CA3AF", !d.co) }));
    H(ws, r, key === "tt" ? 30 : 16); r++;
  }
  r++; section(ws, r, last, "2.  NHÂN LỰC, THIẾT BỊ"); r++;
  if (W.chartNL) { img(ws, W.chartNL, "png", { col: 0, row: r - 1 + 0.2 }, 640, 232); for (let k = 0; k < 12; k++) H(ws, r + k, 15); r += 12; }
  cell(ws, `A${r}`, "Nhân lực / Thiết bị", { f: font(9, true, NAVY), fill: HEAD }); DAYS.forEach((d, i) => cell(ws, `${col(2 + i)}${r}`, d.lbl, { f: font(8, true, NAVY), fill: HEAD }));
  cell(ws, `I${r}`, "Tổng\nlượt", { f: font(8, true, NAVY), fill: HEAD }); H(ws, r, 26); r++;
  for (const [name, vals] of W.nlRows) {
    cell(ws, `A${r}`, name, { fill: LAB, al: AL() });
    vals.forEach((v, i) => cell(ws, `${col(2 + i)}${r}`, v == null ? "" : v));
    cell(ws, `I${r}`, { formula: `IF(COUNT(B${r}:H${r})=0,"",SUM(B${r}:H${r}))`, result: vals.some(v => typeof v === "number") ? vals.reduce((s, v) => s + (v || 0), 0) : "" }, { f: font(9, true) }); r++;
  }

  // ---- Sheet 2
  [ws, last] = setup("2. Tiến độ", [5, 10, 31, 9.5, 9.5, 7, 7, 10.5, 20], "TIẾN ĐỘ VÀ NGHIỆM THU");
  note(ws, 5, last, W.ghiTienDo);
  r = 7; section(ws, r, last, "3.  TIẾN ĐỘ CÔNG VIỆC THỰC HIỆN"); r++;
  if (W.hm.length) {
    sub(ws, r, last, "3.1  Tiến độ lũy kế theo hạng mục (tỷ trọng theo số ngày công tác)"); r++;
    box(ws, `A${r}:C${r}`, "Hạng mục", { f: font(8, true, NAVY), fill: HEAD });
    ["KH đầu tuần", "KH cuối tuần", "TT " + W.ttLbl, "TT cuối tuần", "Chênh TT–KH", "Đánh giá"].forEach((t, i) => cell(ws, `${col(4 + i)}${r}`, t, { f: font(8, true, NAVY), fill: HEAD })); H(ws, r, 26); r++;
    for (const h of W.hm) {
      box(ws, `A${r}:C${r}`, h.ten, { f: font(9, true), fill: LAB, al: AL() });
      cell(ws, `D${r}`, h.kh0, { fmt: "0.0%" }); cell(ws, `E${r}`, h.kh1, { fmt: "0.0%" });
      cell(ws, `F${r}`, h.tt, { fmt: "0.0%", f: font(9, true) }); cell(ws, `G${r}`, h.ttEnd == null ? "" : h.ttEnd, { fmt: "0.0%" });
      const bad = h.ch != null && h.ch < -0.001;
      cell(ws, `H${r}`, h.ch == null ? "" : h.ch, { f: font(9, true, bad ? RED : GRN), fmt: "+0.0%;-0.0%;0.0%" });
      cell(ws, `I${r}`, h.dg, { f: font(8, true, bad ? RED : GRN) }); H(ws, r, 22); r++;
    }
    r++; sub(ws, r, last, "3.2  Lũy kế trong tuần: kế hoạch tính theo ngày; thực tế chỉ có ở các ngày nhập file tiến độ"); r++;
    box(ws, `A${r}:B${r}`, "Lũy kế (%)", { f: font(8, true, NAVY), fill: HEAD }); DAYS.forEach((d, i) => cell(ws, `${col(3 + i)}${r}`, d.lbl, { f: font(8, true, NAVY), fill: HEAD })); H(ws, r, 26); r++;
    for (const h of W.hm) for (const [k, lb] of [["kh", " KH"], ["tt", " TT"]]) {
      box(ws, `A${r}:B${r}`, h.ma + lb, { f: font(8, k === "tt"), fill: LAB, al: AL() });
      h.daily.forEach((x, i) => cell(ws, `${col(3 + i)}${r}`, x[k] == null ? "" : x[k], { f: font(8, k === "tt"), fmt: "0.0%" })); r++;
    }
    if (W.chartTD) { r++; img(ws, W.chartTD, "png", { col: 0.1, row: r - 1 + 0.2 }, 640, 242); for (let k = 0; k < 13; k++) H(ws, r + k, 15); r += 13; }
    r++;
    if (W.ct.length) {
      sub(ws, r, last, "3.3  Công tác trong tuần và công tác đang chậm (theo file tiến độ, tính đến " + W.denNgay + ")"); r++;
      ["TT", "Mã", "Công tác", "Bắt đầu KH", "Kết thúc KH", "% KH", "% TT", "Mức chậm", "Tình trạng / ghi chú"].forEach((t, i) => cell(ws, `${col(1 + i)}${r}`, t, { f: font(8, true, NAVY), fill: HEAD })); H(ws, r, 26); r++;
      let n = 0;
      for (const g of W.ct) {
        ws.mergeCells(`A${r}:${last}${r}`); cell(ws, `A${r}`, g.ten, { f: font(9, true, NAVY), fill: LAB, al: AL() }); r++;
        for (const t of g.ds) {
          n++; const cc = CC[t.c] || "1F2937";
          cell(ws, `A${r}`, n); cell(ws, `B${r}`, t.ma, { f: font(8) }); cell(ws, `C${r}`, t.ten, { f: font(8), al: AL() });
          cell(ws, `D${r}`, t.bd, { f: font(8) }); cell(ws, `E${r}`, t.kt, { f: font(8) });
          cell(ws, `F${r}`, t.kh, { f: font(8), fmt: "0%" }); cell(ws, `G${r}`, t.tt, { f: font(8, true), fmt: "0%" });
          cell(ws, `H${r}`, t.cham, { f: font(8, true, cc) }); cell(ws, `I${r}`, t.ghi, { f: font(7, false, "374151"), al: AL() });
          H(ws, r, Math.max(24, 11 * (Math.max(Math.floor(t.ten.length / 34), Math.floor((t.ghi || "").length / 28)) + 1) + 3)); r++;
        }
      }
      r++;
    }
  }
  sub(ws, r, last, (W.hm.length ? "3.4" : "3.1") + "  Công việc thực hiện trong tuần (theo nhật ký)"); r++;
  ["TT", "Ngày", "Hạng mục / công việc"].forEach((t, i) => i < 2 ? cell(ws, `${col(1 + i)}${r}`, t, { f: font(8, true, NAVY), fill: HEAD }) : box(ws, `C${r}:${last}${r}`, t, { f: font(8, true, NAVY), fill: HEAD })); r++;
  let n = 0;
  for (const d of W.cvRows) { n++; cell(ws, `A${r}`, n, { f: font(8) }); cell(ws, `B${r}`, d.ngay, { f: font(8) }); box(ws, `C${r}:${last}${r}`, d.txt, { f: font(8), al: AL() }); H(ws, r, Math.max(16, 12 * (Math.floor(d.txt.length / 80) + 1) + 4)); r++; }
  if (!W.cvRows.length) { box(ws, `A${r}:${last}${r}`, "Không có nhật ký trong kỳ.", { f: font(8, false, "6B7280", true) }); r++; }
  r++; section(ws, r, last, "4.  NGHIỆM THU CÔNG VIỆC XÂY DỰNG"); r++;
  [["A", "A", "TT"], ["B", "C", "Nội dung nghiệm thu"], ["D", "D", "Ngày"], ["E", "F", "Hạng mục"], ["G", "I", "Kết quả / nguồn"]].forEach(([a, b, t]) => box(ws, `${a}${r}:${b}${r}`, t, { f: font(8, true, NAVY), fill: HEAD })); r++;
  W.nt.forEach((t, i) => { cell(ws, `A${r}`, i + 1); box(ws, `B${r}:C${r}`, t.nd, { f: font(8), al: AL() }); cell(ws, `D${r}`, t.ngay, { f: font(8) }); box(ws, `E${r}:F${r}`, t.hm, { f: font(8) }); box(ws, `G${r}:I${r}`, t.kq, { f: font(8, false, "374151"), al: AL() }); H(ws, r, Math.max(22, 11 * (Math.floor(t.nd.length / 40) + 1) + 4)); r++; });
  if (!W.nt.length) { box(ws, `A${r}:${last}${r}`, "Nhật ký trong kỳ không ghi công tác nghiệm thu.", { f: font(8, false, "6B7280", true) }); r++; }

  // ---- Sheet 3
  [ws, last] = setup("3. An toàn - Kế hoạch", [14, 12, 10, 10, 10, 10, 10, 10, 10], "AN TOÀN, KIẾN NGHỊ VÀ KẾ HOẠCH");
  note(ws, 5, last, W.ghiNguon);
  r = 7; section(ws, r, last, "5.  CÔNG TÁC ATLĐ VÀ VSMT"); r++;
  box(ws, `A${r}:B${r}`, "Nội dung", { f: font(9, true, NAVY), fill: HEAD }); DAYS.forEach((d, i) => cell(ws, `${col(3 + i)}${r}`, d.lbl, { f: font(8, true, NAVY), fill: HEAD })); H(ws, r, 26); r++;
  for (const [lab, key] of [["An toàn lao động (ATLĐ)", "atld"], ["Vệ sinh môi trường (VSMT)", "vsmt"]]) {
    box(ws, `A${r}:B${r}`, lab, { f: font(9, true), fill: LAB, al: AL() });
    DAYS.forEach((d, i) => { const v = d[key] || (d.co ? "" : "–"); cell(ws, `${col(3 + i)}${r}`, v, { f: font(8, v === "Tốt", v === "Tốt" ? GRN : (v === "Kém" ? RED : "6B7280"), v !== "Tốt") }); });
    H(ws, r, 22); r++;
  }
  r++; section(ws, r, last, "6.  Ý KIẾN / KIẾN NGHỊ VÀ MỘT SỐ NỘI DUNG KHÁC"); r++;
  const YQ = { a: "a.  Mô tả chi tiết các sự cố, hư hỏng, tai nạn lao động, các vấn đề phát sinh khác và biện pháp khắc phục (nếu có)", b: "b.  Các kiến nghị của nhà thầu thi công xây dựng, giám sát TC xây dựng (nếu có)", c: "c.  Ý kiến về việc giải quyết các phát sinh của các bên có liên quan (CĐT, Giám sát, Thiết kế)" };
  for (const k of ["a", "b", "c"]) {
    ws.mergeCells(`A${r}:${last}${r}`); cell(ws, `A${r}`, YQ[k], { f: font(9, true, NAVY), fill: LAB, al: AL(), border: false }); H(ws, r, 26); r++;
    const t = W.yk[k].join("\n"); box(ws, `A${r}:${last}${r}`, t, { f: font(9), al: Object.assign(AL("left", "top"), { indent: 1 }) }); H(ws, r, Math.max(30, 13 * (t.split("\n").length + Math.floor(t.length / 110)) + 6)); r++;
  }
  r++; section(ws, r, last, "7.  KẾ HOẠCH TUẦN TIẾP THEO (" + W.kySau + ")"); r++;
  [["A", "A", "TT"], ["B", "E", "Công tác dự kiến"], ["F", "F", "Hạng mục"], ["G", "G", "Thời gian"], ["H", "I", "Ghi chú"]].forEach(([a, b, t]) => box(ws, `${a}${r}:${b}${r}`, t, { f: font(8, true, NAVY), fill: HEAD })); r++;
  W.kh.forEach((t, i) => { cell(ws, `A${r}`, i + 1); box(ws, `B${r}:E${r}`, t.ct, { f: font(8), al: AL() }); cell(ws, `F${r}`, t.hm, { f: font(8) }); cell(ws, `G${r}`, t.tg, { f: font(8) }); box(ws, `H${r}:I${r}`, t.gc, { f: font(7, false, t.c === "red" ? RED : "374151"), al: AL() }); H(ws, r, Math.max(22, 11 * (Math.floor(t.ct.length / 48) + 1) + 4)); r++; });
  if (!W.kh.length) { box(ws, `A${r}:${last}${r}`, W.coTienDo ? "File tiến độ không có công tác nào trong tuần tới." : "Chưa nhập file tiến độ nên chưa lập được kế hoạch tuần tới.", { f: font(8, false, "6B7280", true) }); r++; }
  r += 1;
  [[`A${r}:C${r}`, "NGƯỜI LẬP BÁO CÁO", font(9, true, NAVY)], [`F${r}:I${r}`, W.unit.toUpperCase(), font(9, true, NAVY)], [`A${r + 1}:C${r + 1}`, "(Ký, ghi rõ họ tên)", font(8, false, "6B7280", true)], [`F${r + 1}:I${r + 1}`, "(Ký, ghi rõ họ tên)", font(8, false, "6B7280", true)]]
    .forEach(([rg, t, f]) => { ws.mergeCells(rg); cell(ws, rg.split(":")[0], t, { f, border: false }); });
  H(ws, r + 2, 34); ws.mergeCells(`A${r + 3}:C${r + 3}`); cell(ws, `A${r + 3}`, W.reporter, { f: font(9, true), border: false });

  // ---- Sheet 4
  [ws, last] = setup("4. Hình ảnh", [29, 29, 29], "HÌNH ẢNH HIỆN TRƯỜNG TRONG TUẦN");
  note(ws, 5, last, W.ghiAnh);
  r = 7; section(ws, r, last, "8.  NHẬT KÝ HÌNH ẢNH HIỆN TRƯỜNG"); r++;
  for (const day of W.anh) {
    ws.mergeCells(`A${r}:${last}${r}`); cell(ws, `A${r}`, day.ten, { f: font(9, true, NAVY), fill: LAB, al: AL(), border: false }); r++;
    if (!day.files.length) { ws.mergeCells(`A${r}:${last}${r}`); cell(ws, `A${r}`, day.trong, { f: font(8, false, "6B7280", true), al: AL(), border: false }); r += 2; continue; }
    for (let k = 0; k < day.files.length; k += 3) {
      H(ws, r, 150 * 0.75 + 6);
      day.files.slice(k, k + 3).forEach((p, j) => {
        const k = Math.min(200 / (p.w || 4), 150 / (p.h || 3)), iw = Math.round((p.w || 4) * k), ih = Math.round((p.h || 3) * k);
        img(ws, p.base64, p.ext, { col: j + (200 - iw) / 2 / 210 + 0.03, row: r - 1 + 0.03 }, iw, ih);
        cell(ws, `${"ABC"[j]}${r + 1}`, `Ảnh ${k + j + 1} · ${day.ngay}`, { f: font(8, true, NAVY), al: AL(), border: false });
      });
      r += 3;
    }
  }
  return wb;
}

// ---------- tổng hợp dữ liệu tuần ----------
async function makeWeekly(mon, keys, P) {
  const PJ = PJget(), days = [];
  const lib = {}; for (const k of keys) { const e = await LIB.get(k); if (e) lib[k] = e; }
  for (let i = 0; i < 7; i++) {
    const iso = addD(mon, i), e = lib[iso];
    let d = e && e.data; if (e && !d) { try { d = await parseDiaryBlob(e.blob, e.name); e.data = d; await LIB.put(iso, e); } catch (x) { d = null; } }
    const wday = WD[utc(iso).getUTCDay()];
    const tt = d && d.thoi_tiet ? String(d.thoi_tiet) : ""; const mm = tt.match(/(\d+)\s*(?:-|–|đến)\s*(\d+)\s*(?:°|độ|oC)/i);
    days.push({ iso, lbl: wday + "\n" + dm(iso), co: !!d, d, tt: tt ? tt.split(/,?\s*(?:dải nhiệt độ|nhiệt độ|từ\s*\d|\d+\s*(?:-|–|đến)\s*\d)/i)[0].replace(/[,;.\s]+$/, "").trim() : "", nd: mm ? `${mm[1]} – ${mm[2]} °C` : "", atld: d ? d.atld || "" : "", vsmt: d ? d.vsmt || "" : "", blob: e && e.blob });
  }
  const co = days.filter(x => x.co);
  const sun = addD(mon, 6), [yy, wk] = isoWeek(mon);
  const hmCodes = [...new Set([...(PJ.items || []).map(x => x[0]).filter(Boolean), ...co.flatMap(x => (x.d.to_doi || []).map(t => t[0]))])];
  const nlRows = [["BCH công trình", days.map(x => x.co ? x.d.bch : null)]];
  for (const h of hmCodes) nlRows.push(["Công nhân " + h, days.map(x => { if (!x.co) return null; const f = (x.d.to_doi || []).find(t => t[0] === h); return f ? f[1] : null; })]);
  const tongCN = days.map(x => { if (!x.co) return null; const s = (x.d.to_doi || []).reduce((a, t) => a + (t[1] || 0), 0); return s || x.d.tong_cong_nhan || null; });
  if (!hmCodes.length) nlRows.push(["Tổng công nhân", tongCN]);
  const eq = []; for (const x of co) for (const [n] of (x.d.thiet_bi || [])) if (!eq.includes(n)) eq.push(n);
  for (const n of eq) nlRows.push([n, days.map(x => { if (!x.co) return null; const f = (x.d.thiet_bi || []).find(t => t[0] === n); return f ? (f[1] == null ? 1 : f[1]) : 0; })]);
  const tongCong = tongCN.reduce((a, v) => a + (v || 0), 0), soNgayCN = tongCN.filter(v => v).length;
  const cols = ["#1D4971", "#7A9CC6", "#C9A227", "#5B8C5A", "#A0522D"];
  const chartNL = soNgayCN ? barStackPNG("Công nhân theo ngày (người)", days.map(x => x.lbl), hmCodes.length ? hmCodes.map((h, i) => ({ n: h, c: cols[i % 5], v: days.map(x => { if (!x.co) return 0; const f = (x.d.to_doi || []).find(t => t[0] === h); return f && f[1] || 0; }) })) : [{ n: "Công nhân", c: cols[0], v: tongCN.map(v => v || 0) }]) : null;
  // tiến độ
  const hm = [], ct = [], kh = []; let chartTD = null, tdKpi = "Chưa có file tiến độ", tdSub = "nhập file ở tab Báo cáo tuần";
  let asOf = [sun, todayISO()].sort()[0], denNgay = vnDate(asOf), ttLbl = "";
  if (P) {
    const hist = Object.assign({}, (await LIB.kvGet("tdhist")) || {}), pd = tdDateOf(P);
    if (!hist[pd]) { const o = {}; for (const x of [...new Set(P.rows.filter(r => r.top).map(r => r.hm))]) o[x] = hmProgress(P, x, pd).tt; hist[pd] = o; }
    const hd = Object.keys(hist).sort(), inW = hd.filter(x => x <= sun).pop() || pd;
    asOf = [inW, sun].sort()[0]; denNgay = vnDate(asOf); ttLbl = dm(asOf);
    for (const h of [...new Set(P.rows.filter(r => r.top).map(r => r.hm))]) {
      const a = hmProgress(P, h, addD(mon, -1)), b = hmProgress(P, h, sun), c = hmProgress(P, h, asOf);
      const tt = hist[inW] && hist[inW][h] != null ? hist[inW][h] : a.tt, ttEnd = hist[sun] && hist[sun][h] != null ? hist[sun][h] : null;
      const ch = tt != null && c.kh != null ? tt - c.kh : null;
      const daily = days.map(x => ({ kh: hmProgress(P, h, x.iso).kh, tt: hist[x.iso] && hist[x.iso][h] != null ? hist[x.iso][h] : null }));
      hm.push({ ten: a.ten, ma: h, kh0: a.kh, kh1: b.kh, khN: c.kh, tt, ttEnd, ch, daily, dg: ch == null ? "" : ch < -0.001 ? "Chậm " + (Math.abs(ch) * 100).toFixed(1).replace(".", ",") + "% khối lượng" : "Đạt kế hoạch" });
    }
    const LC = ["#1D4971", "#C2410C", "#5B8C5A", "#7C3AED"];
    if (hm.length) { chartTD = linePNG("Lũy kế " + hm.map(h => h.ma).join(", ") + ": kế hoạch và thực tế", days.map(x => x.lbl), hm.flatMap((h, i) => [{ n: h.ma + " KH", c: LC[i % 4], dash: true, v: h.daily.map(x => x.kh) }, { n: h.ma + " TT", c: LC[i % 4], v: h.daily.map(x => x.tt) }])); tdKpi = hm.map(h => h.tt != null && h.khN != null ? ((h.tt - h.khN) * 100).toFixed(1).replace(".", ",").replace(/^(?!-)/, "+") + "%" : "–").join(" · "); tdSub = hm.map(h => h.ma).join(" · ") + ", thực tế so kế hoạch đến " + dm(asOf); }
    const nextMon = addD(mon, 7), nextSun = addD(mon, 13);
    for (const h of [...new Set(P.rows.map(r => r.hm))]) {
      const ds = [];
      for (const r of P.rows.filter(r => r.hm === h && !r.top && !r.nhom && r.bd && r.kt)) {
        const k = pkAt(r, asOf), t = r.tt || 0;
        const inWeek = r.bd <= sun && r.kt >= mon, late = t + 0.001 < k;
        if (!(inWeek || late) || t >= 0.999 && !inWeek) continue;
        const dur = (utc(r.kt) - utc(r.bd)) / 864e5 + 1;
        let cham = "Đúng KH", c = "grn";
        if (t >= 0.999) cham = "Xong";
        else if (late && r.kt < asOf) { cham = "Quá hạn " + Math.round((utc(asOf) - utc(r.kt)) / 864e5) + " ngày"; c = "red"; }
        else if (late) { const dd = Math.max(1, Math.round((k - t) * dur)); cham = "Chậm " + dd + " ngày"; c = dd >= 5 ? "red" : "amb"; }
        else if (r.kt <= addD(sun, 3) && t < 0.5 && r.kt >= asOf && k > 0.5) { cham = "Nguy cơ trễ"; c = "amb"; }
        const P0 = v => Math.round(v * 100) + "%";
        ds.push({ ma: r.ma, ten: r.ten, bd: vnDate(r.bd), kt: vnDate(r.kt), kh: k, tt: t, cham, c, ghi: r.ghi || (late ? `Thực tế ${P0(t)}, kế hoạch ${P0(k)} đến ${dm(asOf)}.` : t >= 0.999 ? "Đã hoàn thành." : "") });
      }
      if (ds.length) ct.push({ ten: hmProgress(P, h, asOf).ten, ds });
      for (const r of P.rows.filter(r => r.hm === h && !r.top && !r.nhom && r.bd && r.kt && r.bd <= nextSun && r.kt >= nextMon && (r.tt || 0) < 0.999))
        kh.push({ ct: r.ten, hm: h, tg: r.bd.slice(0, 4) === r.kt.slice(0, 4) ? dm(r.bd) + " – " + dm(r.kt) : vnDate(r.bd) + " – " + vnDate(r.kt), gc: (r.tt || 0) + 0.001 < pkAt(r, asOf) ? "Đang chậm, cần đẩy nhanh" : "", c: (r.tt || 0) + 0.001 < pkAt(r, asOf) ? "red" : "" });
    }
  }
  // công việc theo nhật ký, nghiệm thu, ý kiến
  const cvRows = [], nt = [], yk = { a: [], b: [], c: [] };
  for (const x of co) {
    for (const [h, items] of (x.d.cong_viec || [])) cvRows.push({ ngay: dm(x.iso), txt: h + ": " + items.join("; ") });
    for (const b of (x.d.nghiem_thu || [])) for (const [h, items] of (b.nhom || [])) for (const it of items) nt.push({ nd: it, ngay: dm(x.iso), hm: h, kq: (b.tieu_de || "Nghiệm thu") + " (nhật ký " + dm(x.iso) + ")" });
    for (const k of ["a", "b", "c"]) if (x.d.y_kien && x.d.y_kien[k]) yk[k].push(dm(x.iso) + ": " + x.d.y_kien[k]);
  }
  // tóm tắt
  const tomTat = [];
  if (hm.length) { const lag = hm.filter(h => h.tt != null && h.khN != null && h.tt + 0.001 < h.khN); tomTat.push({ txt: "Lũy kế đến " + denNgay + ": " + hm.map(h => `${h.ma} đạt ${h.tt == null ? "–" : (h.tt * 100).toFixed(1).replace(".", ",") + "%"} so với kế hoạch ${h.khN == null ? "–" : (h.khN * 100).toFixed(1).replace(".", ",") + "%"}`).join("; ") + "." + (lag.length ? " " + (lag.length === hm.length ? "Các hạng mục" : lag.map(h => h.ma).join(", ")) + " đang chậm tiến độ." : ""), b: true, c: lag.length ? "red" : "grn" }); }
  for (const h of hmCodes) { const it = [...new Set(co.flatMap(x => ((x.d.cong_viec || []).find(g => g[0] === h) || [h, []])[1]))]; if (it.length) tomTat.push({ txt: h + ": " + it.slice(0, 8).join("; ") + (it.length > 8 ? "; …" : "") + "." }); }
  const nCham = ct.reduce((s, g) => s + g.ds.filter(t => /Chậm/.test(t.cham)).length, 0);
  if (P) tomTat.push({ txt: nCham ? `Có ${nCham} công tác đang chậm so với kế hoạch (chi tiết mục 3, trang Tiến độ).` : "Không có công tác chậm so với kế hoạch.", c: nCham ? "amb" : "grn" });
  if (nt.length) tomTat.push({ txt: `Nghiệm thu trong tuần: ${nt.length} nội dung (mục 4).` });
  const bad = co.filter(x => x.atld && x.atld !== "Tốt" || x.vsmt && x.vsmt !== "Tốt");
  tomTat.push({ txt: bad.length ? "ATLĐ, VSMT chưa tốt vào các ngày: " + bad.map(x => dm(x.iso)).join(", ") + "." : "ATLĐ, VSMT: tốt trong các ngày có nhật ký.", c: bad.length ? "amb" : "grn" });
  const missing = days.filter(x => !x.co).map(x => x.lbl.replace("\n", " "));
  // ảnh
  const anh = [];
  for (const x of days) { if (!x.co) continue; const fs = await diaryImages(x.blob); anh.push({ ten: DAYNAME[utc(x.iso).getUTCDay()] + ", " + vnDate(x.iso), ngay: dm(x.iso), files: fs, trong: "Nhật ký ngày này chưa có ảnh." }); }
  const W = {
    unit: PJ.unit || "Ban QLDA", reporter: PJ.reporter || "Nguyễn Văn Nguyện", tuan: `Tuần ${wk}/${yy}`, ky: `${dm(mon)} – ${vnDate(sun)}`, kySau: `${dm(addD(mon, 7))} – ${vnDate(addD(mon, 13))}`,
    days, denNgay, coTienDo: !!P,
    ghiNguon: `Nhật ký thi công ${co.length}/7 ngày (${dm(mon)} – ${vnDate(sun)})` + (missing.length ? `; chưa có nhật ký: ${missing.join(", ")}` : "") + `. Dự án: ${PJ.project || ""}${PJ.contractor ? "; nhà thầu " + PJ.contractor : ""}.`,
    ghiTienDo: P ? `File tiến độ "${P.name}" (${P.kind}), nhập lúc ${P.at}. % kế hoạch tính theo ngày lịch giữa ngày bắt đầu và kết thúc KH, gộp theo tỷ trọng công tác; % thực tế lấy theo file.` : "Chưa nhập file tiến độ: mục 3 chỉ có công việc theo nhật ký. Nhập file tiến độ ở tab Báo cáo tuần để có tiến độ lũy kế, công tác chậm và kế hoạch tuần tới.",
    ghiAnh: "Ảnh lấy từ sheet \"Hình ảnh\" trong nhật ký từng ngày, xếp theo thứ tự trong nhật ký.",
    kpi: [["Ngày có nhật ký", `${co.length}/7`, missing.length ? "thiếu " + missing.join(", ") : "đủ cả tuần"], ["Tổng ngày công công nhân", tongCong || "–", "công (các ngày có nhật ký)"], ["Công nhân bình quân", soNgayCN ? (tongCong / soNgayCN).toFixed(1).replace(".", ",") : "–", "người / ngày"], ["Tiến độ thực tế / kế hoạch", tdKpi, tdSub]],
    tomTat, nlRows, chartNL, hm, chartTD, ttLbl, ct, cvRows, nt, yk, kh, anh
  };
  const wb = buildWeekly(W);
  const buf = await wb.xlsx.writeBuffer();
  return { blob: new Blob([buf], { type: XLSX }), name: `Bao-cao-tuan_Tuan-${wk}-${yy}.xlsx`, co: co.length };
}
