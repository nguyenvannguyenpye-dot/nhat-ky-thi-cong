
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
        const tg = 4 / 3, sw = Math.min(bmp.width, bmp.height * tg), shh = sw / tg, cv2 = document.createElement("canvas");
        cv2.width = 800; cv2.height = 600; cv2.getContext("2d").drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - shh) / 2, sw, shh, 0, 0, 800, 600);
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
    // dò cột theo tiêu đề dòng 1 (file hay chèn thêm cột); không thấy thì dùng vị trí cũ (C mã, D tên…)
    const hd = {}; for (let c = 1; c <= Math.min(ws.columnCount || 40, 40); c++) { const t = cs(ws.getCell(1, c)).toLowerCase().replace(/\s+/g, " ").trim(); if (t) hd[t] = c; }
    const fc = (re, d) => { const k = Object.keys(hd).find(t => re.test(t)); return k ? hd[k] : d; };
    const cMa = fc(/^mã wbs/, 3), cTen = cMa + 1, cDur = fc(/^tổng thời gian/, 8), cBd = fc(/^bắt đầu/, 9), cKt = fc(/^kết thúc/, 10), cKh = fc(/^% ?kế hoạch/, 11), cTt = fc(/^% ?thực tế/, 12), cSt = fc(/^trạng thái/, 13);
    const cGhi = [fc(/vướn|vướng/, 7), fc(/^hạn xử lý/, 15), fc(/^kế hoạch ngày mai/, 22)];
    for (let r = 2; r <= ws.rowCount; r++) {
      const c = cs(ws.getCell(r, cMa));
      const g = /^BX-(HM\d+)$/.exec(c); if (g) { hm = g[1]; rows.push({ ma: hm, ten: cs(ws.getCell(r, cTen)), hm, top: true, nhom: true }); continue; }
      if (hm && c.startsWith(hm + "-")) {
        const M = cs(ws.getCell(r, cSt)), dur = cv(ws.getCell(r, cDur));
        rows.push({ ma: c, ten: cs(ws.getCell(r, cTen)), hm, top: false, nhom: !M, bd: toISO(cv(ws.getCell(r, cBd))), kt: toISO(cv(ws.getCell(r, cKt))),
          w: typeof dur === "number" ? dur : null, kh: pct(cv(ws.getCell(r, cKh))), tt: M === "ĐÃ HOÀN THÀNH" ? 1 : (pct(cv(ws.getCell(r, cTt))) || 0),
          ghi: cGhi.map(k => cs(ws.getCell(r, k))).filter(Boolean).join("; ") });
      } else if (hm && /^BX-/.test(c)) hm = null;
    }
    if (rows.length) return { kind: "BAI XEP PROJECT OS", name, rows };
  }
  throw new Error("Không nhận ra file tiến độ. Cần sheet 'Tiến độ' (file Tiến độ thi công) hoặc '03_GIÁM SÁT HIỆN TRƯỜNG' (file Project OS).");
}
// số ngày làm việc (T2–T7) từ a đến b, tính cả hai đầu
const wdays = (a, b) => { if (!a || !b || b < a) return 0; let n = 0; for (let t = utc(a).getTime(), e = utc(b).getTime(); t <= e; t += 864e5) if (new Date(t).getUTCDay() !== 0) n++; return n; };
// % kế hoạch của một công tác tại ngày t: ngày làm việc đã qua / tổng ngày làm việc (như mẫu báo cáo tuần 49)
const pkAt = (r, t) => { if (!r.bd || !r.kt) return null; if (t < r.bd) return 0; if (t >= r.kt) return 1; const all = wdays(r.bd, r.kt); return all ? wdays(r.bd, t) / all : 1; };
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
async function tdSaveHist(P, date) {
  P.date = date || todayISO(); const h = (await LIB.kvGet("tdhist")) || {}, o = {};
  for (const x of [...new Set(P.rows.filter(r => r.top).map(r => r.hm))]) { const v = hmProgress(P, x, P.date).tt; if (v != null) o[x] = v; }
  h[P.date] = o; await LIB.kvPut("tdhist", h);
}
const DAYNAME = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
// ---------- vẽ biểu đồ thành ảnh PNG ----------
function chartPNG(w, h, draw) { const c = document.createElement("canvas"); c.width = w * 2; c.height = h * 2; const g = c.getContext("2d"); g.scale(2, 2); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.font = "12px Arial"; draw(g, w, h); return c.toDataURL("image/png").split(",")[1]; }
function barStackPNG(title, labels, series) {
  return chartPNG(662, 166, (g, W, H) => {
    g.strokeStyle = "#D9D9D9"; g.strokeRect(0.5, 0.5, W - 1, H - 1);
    g.fillStyle = "#1F2937"; g.font = "bold 14px Arial"; g.textAlign = "center"; g.fillText(title, W / 2, 20);
    const L = 40, R = 14, T = 30, Bm = 46, cw = (W - L - R) / labels.length;
    const tot = labels.map((_, i) => series.reduce((s, x) => s + (x.v[i] || 0), 0)); const mx = Math.max(5, ...tot); const step = Math.ceil(mx / 5 / 5) * 5 || 1; const top = step * 5;
    g.strokeStyle = "#E5E7EB"; g.fillStyle = "#6B7280"; g.font = "10px Arial"; g.textAlign = "right";
    for (let k = 0; k <= 5; k++) { const y = H - Bm - (H - Bm - T) * k / 5; g.fillText(String(step * k), L - 5, y + 3); }
    g.strokeStyle = "#9CA3AF"; g.beginPath(); g.moveTo(L, T - 4); g.lineTo(L, H - Bm); g.lineTo(W - R, H - Bm); g.stroke();
    labels.forEach((lb, i) => {
      let y0 = H - Bm; const x = L + i * cw + cw * 0.22, bw = cw * 0.56;
      series.forEach(s => { const v = s.v[i] || 0; const hh = (H - Bm - T) * v / top; g.fillStyle = s.c; g.fillRect(x, y0 - hh, bw, hh); y0 -= hh; });
      g.fillStyle = "#374151"; g.font = "10px Arial"; g.textAlign = "center"; lb.split("\n").forEach((p, j) => g.fillText(p, L + i * cw + cw / 2, H - Bm + 13 + j * 11));
    });
    let lx = W / 2 - series.length * 60; g.font = "11px Arial"; series.forEach(s => { g.fillStyle = s.c; g.fillRect(lx, H - 15, 9, 9); g.fillStyle = "#374151"; g.textAlign = "left"; g.fillText(s.n, lx + 13, H - 7); lx += 120; });
  });
}
function linePNG(title, labels, series) {
  return chartPNG(662, 246, (g, W, H) => {
    g.strokeStyle = "#D9D9D9"; g.strokeRect(0.5, 0.5, W - 1, H - 1);
    g.fillStyle = "#1F2937"; g.font = "bold 17px Arial"; g.textAlign = "center"; g.fillText(title, W / 2, 24);
    const vals = series.flatMap(s => s.v).filter(v => v != null);
    let lo = Math.floor((Math.min(...vals) - 0.03) * 20) / 20, hi = Math.ceil((Math.max(...vals) + 0.03) * 20) / 20; lo = Math.max(0, lo); hi = Math.min(1, Math.max(hi, lo + 0.1));
    const L = 46, R = 16, T = 34, B = 58, cw = (W - L - R) / labels.length, Y = v => H - B - (H - B - T) * (v - lo) / (hi - lo), X = i => L + cw * i + cw / 2;
    g.font = "10px Arial"; g.textAlign = "right";
    for (let v = lo; v <= hi + 1e-9; v += 0.05) { const y = Y(v); g.strokeStyle = "#E5E7EB"; g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.fillStyle = "#6B7280"; g.fillText(Math.round(v * 100) + "%", L - 5, y + 3); }
    g.textAlign = "center"; g.fillStyle = "#374151"; labels.forEach((lb, i) => lb.split("\n").forEach((p, j) => g.fillText(p, X(i), H - B + 14 + j * 12)));
    for (const s of series) {
      g.strokeStyle = g.fillStyle = s.c; g.lineWidth = 2; g.setLineDash(s.dash ? [6, 4] : []); g.beginPath(); let on = false;
      s.v.forEach((v, i) => { if (v == null) { if (s.dash) on = false; return; } if (on) g.lineTo(X(i), Y(v)); else { g.moveTo(X(i), Y(v)); on = true; } }); g.stroke(); g.setLineDash([]);
      s.v.forEach((v, i) => { if (v == null || (s.lab && s.lab[i] == null)) return; g.beginPath(); g.arc(X(i), Y(v), s.lab ? 4.5 : 3.5, 0, 7); g.fill(); });
      if (s.lab) { g.font = "bold 11px Arial"; g.textAlign = "center"; s.lab.forEach((v, i) => { if (v == null) return; g.fillStyle = "#fff"; const t = (v * 100).toFixed(1).replace(".", ",") + "%", tw = g.measureText(t).width; g.fillRect(X(i) - tw / 2 - 2, Y(v) + 7, tw + 4, 14); g.fillStyle = s.c; g.fillText(t, X(i), Y(v) + 18); }); }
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
    cell(ws, "A1", W.unitShort, { f: font(9, true, "FFFFFF"), al: AL(), border: false, fill: NAVY });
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
  let [ws, last] = setup("1. Tổng quan", [22, 10, 10, 10, 10, 10, 10, 10, 10], "BÁO CÁO THI CÔNG TUẦN"); ws.pageSetup.fitToHeight = 1;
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
    H(ws, r, key === "tt" ? 28 : 16); r++;
  }
  r++; section(ws, r, last, "2.  NHÂN LỰC, THIẾT BỊ"); r++;
  if (W.chartNL) img(ws, W.chartNL, "png", { col: 0, row: r - 1 }, 662, 166);
  r += 9;
  cell(ws, `A${r}`, "Nhân lực / Thiết bị", { f: font(9, true, NAVY), fill: HEAD }); DAYS.forEach((d, i) => cell(ws, `${col(2 + i)}${r}`, d.lbl, { f: font(8, true, NAVY), fill: HEAD }));
  cell(ws, `I${r}`, "Tổng\nlượt", { f: font(8, true, NAVY), fill: HEAD }); H(ws, r, 26); r++;
  for (const [name, vals] of W.nlRows) {
    cell(ws, `A${r}`, name, { f: font(9), fill: LAB, al: AL() });
    vals.forEach((v, i) => cell(ws, `${col(2 + i)}${r}`, v == null ? "" : v));
    cell(ws, `I${r}`, { formula: `IF(COUNT(B${r}:H${r})=0,"",SUM(B${r}:H${r}))`, result: vals.some(v => typeof v === "number") ? vals.reduce((s, v) => s + (v || 0), 0) : "" }, { f: font(9, true) }); r++;
  }

  // ---- Sheet 2
  [ws, last] = setup("2. Tiến độ", [5, 10, 34, 9, 9, 8, 8, 9, 20], "TIẾN ĐỘ VÀ NGHIỆM THU");
  note(ws, 5, last, W.ghiTienDo);
  r = 7; section(ws, r, last, "3.  TIẾN ĐỘ CÔNG VIỆC THỰC HIỆN"); r++;
  if (W.hm.length) {
    sub(ws, r, last, "3.1  Tiến độ lũy kế theo hạng mục (tỷ trọng theo số ngày công tác)"); r++;
    box(ws, `A${r}:C${r}`, "Hạng mục", { f: font(8, true, NAVY), fill: HEAD });
    ["KH đầu tuần", "KH cuối tuần", W.ttA ? "TT " + dm(W.ttA) : "TT đầu tuần", "TT cuối tuần", "Chênh TT–KH"].forEach((t, i) => cell(ws, `${col(4 + i)}${r}`, t, { f: font(8, true, NAVY), fill: HEAD }));
    cell(ws, `I${r}`, "Đánh giá", { f: font(8, true, NAVY), fill: HEAD }); H(ws, r, 26); r++;
    for (const h of W.hm) {
      const bad = h.ch != null && h.ch < -0.0005;
      box(ws, `A${r}:C${r}`, h.ten, { f: font(9, true), fill: LAB, al: AL() });
      [h.kh0, h.kh1, h.ttS, h.ttE].forEach((v, i) => cell(ws, `${col(4 + i)}${r}`, v == null ? "" : v, { fmt: "0.0%" }));
      cell(ws, `H${r}`, h.ch == null ? "" : { formula: `G${r}-E${r}`, result: h.ch }, { f: font(9, true, bad ? RED : GRN), fmt: "+0.0%;-0.0%" });
      cell(ws, `I${r}`, h.dg, { f: font(8, true, bad ? RED : GRN) }); r++;
    }
    r++;
    ws.mergeCells(`A${r}:${last}${r}`); cell(ws, `A${r}`, "3.2  Đường cong S lũy kế trong tuần: kế hoạch tính theo ngày; " + (W.late && !W.ttDates.length ? "thực tế chưa có số liệu trong tuần, điểm T7 lấy theo file tiến độ ngày " + dm(W.late) + " (sau kỳ báo cáo). Nhập file tiến độ mỗi lần cập nhật để có đủ đường thực tế." : "thực tế chỉ có số liệu " + (W.ttDates.length ? "tại " + W.ttDates.map(dm).join(" và ") : "khi nhập file tiến độ") + " (lấy từ các lần nhập file tiến độ)"), { f: font(8, true, NAVY), al: AL(), border: false }); H(ws, r, 24); r++;
    box(ws, `A${r}:C${r}`, "Lũy kế (%)", { f: font(8, true, NAVY), fill: HEAD }); DAYS.slice(0, 6).forEach((d, i) => cell(ws, `${col(4 + i)}${r}`, d.lbl, { f: font(8, true, NAVY), fill: HEAD })); H(ws, r, 26); r++;
    for (const h of W.hm) for (const [k, lb] of [["kh", " KH"], ["tt", " TT"]]) {
      box(ws, `A${r}:C${r}`, h.ma + lb, { f: font(9), fill: LAB, al: AL() });
      h.daily.forEach((x, i) => cell(ws, `${col(4 + i)}${r}`, x[k] == null ? "" : x[k], { fmt: "0.0%" })); r++;
    }
    if (W.chartTD) img(ws, W.chartTD, "png", { col: 0, row: r }, 662, 246);
    r += 15;
    if (W.ct.length) {
      sub(ws, r, last, "3.3  Công tác trong tuần và công tác đang chậm (theo file tiến độ, tính đến " + W.denNgay + ")"); r++;
      ["TT", "Mã", "Công tác", "Bắt đầu KH", "Kết thúc KH", "% KH", "% TT", "Mức chậm", "Tình trạng / vướng mắc"].forEach((t, i) => cell(ws, `${col(1 + i)}${r}`, t, { f: font(8, true, NAVY), fill: HEAD })); H(ws, r, 26); r++;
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
    }
  } else {
    sub(ws, r, last, "3.1  Công việc thực hiện trong tuần (theo nhật ký; nhập file tiến độ để có tiến độ lũy kế và công tác chậm)"); r++;
    ["TT", "Ngày", "Hạng mục / công việc"].forEach((t, i) => i < 2 ? cell(ws, `${col(1 + i)}${r}`, t, { f: font(8, true, NAVY), fill: HEAD }) : box(ws, `C${r}:${last}${r}`, t, { f: font(8, true, NAVY), fill: HEAD })); r++;
    let n = 0;
    for (const d of W.cvRows) { n++; cell(ws, `A${r}`, n, { f: font(8) }); cell(ws, `B${r}`, d.ngay, { f: font(8) }); box(ws, `C${r}:${last}${r}`, d.txt, { f: font(8), al: AL() }); H(ws, r, Math.max(16, 12 * (Math.floor(d.txt.length / 80) + 1) + 4)); r++; }
    if (!W.cvRows.length) { box(ws, `A${r}:${last}${r}`, "Không có nhật ký trong kỳ.", { f: font(8, false, "6B7280", true) }); r++; }
    r++; sub(ws, r, last, "3.2  Đường cong S kế hoạch – thực tế"); r++;
    box(ws, `A${r}:${last}${r}`, "Chưa có: báo cáo lập khi chưa nhập file tiến độ. Nhập file tiến độ ở tab Báo cáo tuần rồi xuất lại để có bảng lũy kế và biểu đồ.", { f: font(8, false, RED, true), al: AL() }); H(ws, r, 20); r++;
  }
  r++; section(ws, r, last, "4.  NGHIỆM THU CÔNG VIỆC XÂY DỰNG"); r++;
  [["A", "A", "TT"], ["B", "C", "Nội dung nghiệm thu"], ["D", "D", "Ngày"], ["E", "F", "Hạng mục"], ["G", "I", "Kết quả / nguồn"]].forEach(([a, b, t]) => box(ws, `${a}${r}:${b}${r}`, t, { f: font(8, true, NAVY), fill: HEAD })); r++;
  W.nt.forEach((t, i) => { cell(ws, `A${r}`, i + 1); box(ws, `B${r}:C${r}`, t.nd, { f: font(8), al: AL() }); cell(ws, `D${r}`, t.ngay, { f: font(8) }); box(ws, `E${r}:F${r}`, t.hm, { f: font(8) }); box(ws, `G${r}:I${r}`, t.kq, { f: font(8, false, "374151"), al: AL() }); H(ws, r, Math.max(26, 11 * (Math.floor(t.nd.length / 40) + 1) + 4)); r++; });
  if (!W.nt.length) { box(ws, `A${r}:${last}${r}`, "Nhật ký trong kỳ không ghi công tác nghiệm thu.", { f: font(8, false, "6B7280", true) }); r++; }

  // ---- Sheet 3
  [ws, last] = setup("3. An toàn - Kế hoạch", [14, 12, 10, 10, 10, 10, 10, 10, 10], "AN TOÀN, KIẾN NGHỊ VÀ KẾ HOẠCH"); ws.pageSetup.fitToHeight = 1;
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
  r += 2;
  [[`A${r}:C${r}`, "NGƯỜI LẬP BÁO CÁO", font(9, true, NAVY)], [`F${r}:I${r}`, W.unitSign, font(9, true, NAVY)], [`A${r + 1}:C${r + 1}`, "(Ký, ghi rõ họ tên)", font(8, false, "6B7280", true)], [`F${r + 1}:I${r + 1}`, "(Ký, ghi rõ họ tên)", font(8, false, "6B7280", true)]]
    .forEach(([rg, t, f]) => { ws.mergeCells(rg); cell(ws, rg.split(":")[0], t, { f, border: false }); });
  ws.mergeCells(`A${r + 5}:C${r + 5}`); cell(ws, `A${r + 5}`, W.reporter, { f: font(9, true), border: false });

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
        img(ws, p.base64, p.ext, { col: j, row: r - 1 }, 200, 150);
        cell(ws, `${"ABC"[j]}${r + 1}`, `Ảnh ${k + j + 1} · ${day.ngay}`, { f: font(8, true, NAVY), al: AL(), border: false });
      });
      r += 3;
    }
  }
  return wb;
}

// tách "Nắng, có mây, dải nhiệt độ từ 25 - 33 °C" thành tình trạng + dải nhiệt độ (nhận nhiều cách viết)
function splitWeather(t) {
  t = String(t || "").replace(/\s+/g, " ").trim(); if (!t) return { tt: "", nd: "" };
  const re = /(\d{1,2}(?:[.,]\d)?)\s*(?:°\s*C?|độ\s*C?|oC)?\s*(?:-|–|—|~|đến|tới)\s*(\d{1,2}(?:[.,]\d)?)\s*(?:°\s*C?|độ\s*C?|oC|C)?/i;
  let m = t.match(re), nd = "", rest = t;
  if (m && +m[1].replace(",", ".") < 50 && +m[2].replace(",", ".") < 50) { nd = `${m[1]} – ${m[2]} °C`; rest = t.slice(0, m.index) + " " + t.slice(m.index + m[0].length); }
  else { const one = t.match(/(\d{1,2}(?:[.,]\d)?)\s*(?:°\s*C?|độ\s*C?|oC)/i); if (one) { nd = `${one[1]} °C`; rest = t.replace(one[0], " "); } }
  const tt = rest.replace(/(?:,|;)?\s*(?:dải\s+)?nhiệt\s*độ(?:\s*(?:từ|khoảng|:))?/gi, " ").replace(/\b(?:từ|khoảng)\s*$/i, "").replace(/\s+/g, " ").replace(/^[\s,;:.–-]+|[\s,;:.–-]+$/g, "").trim();
  return { tt: tt ? tt.charAt(0).toUpperCase() + tt.slice(1) : "", nd };
}
// ---------- tổng hợp dữ liệu tuần ----------
async function makeWeekly(mon, keys, P) {
  const PJ = PJget(), days = [];
  const lib = {}; for (const k of keys) { const e = await LIB.get(k); if (e) lib[k] = e; }
  for (let i = 0; i < 7; i++) {
    const iso = addD(mon, i), e = lib[iso];
    let d = e && e.data;
    if (e && e.blob) { try { const px = await parseDiaryBlob(e.blob, e.name); if (px && (px.thoi_tiet || px.cong_viec.length || px.to_doi.length)) d = Object.assign({}, d || {}, px, { ngay: iso }); } catch (x) {} }
    const wday = WD[utc(iso).getUTCDay()];
    const W0 = splitWeather(d && d.thoi_tiet), mm = W0.nd;
    days.push({ iso, lbl: wday + "\n" + dm(iso), co: !!d, d, tt: W0.tt, nd: mm, atld: d ? d.atld || "" : "", vsmt: d ? d.vsmt || "" : "", blob: e && e.blob });
  }
  const co = days.filter(x => x.co);
  const sun = addD(mon, 6), [yy, wk] = isoWeek(mon);
  const hmCodes = [...new Set([...(PJ.items || []).map(x => x[0]).filter(Boolean), ...co.flatMap(x => (x.d.to_doi || []).map(t => t[0]))])];
  const nlRows = [["Cán bộ BCH (người)", days.map(x => x.co ? x.d.bch : null)]];
  for (const h of hmCodes) nlRows.push(["Công nhân " + h, days.map(x => { if (!x.co) return null; const f = (x.d.to_doi || []).find(t => t[0] === h); return f ? f[1] : null; })]);
  const tongCN = days.map(x => { if (!x.co) return null; const s = (x.d.to_doi || []).reduce((a, t) => a + (t[1] || 0), 0); return s || x.d.tong_cong_nhan || null; });
  if (!hmCodes.length) nlRows.push(["Tổng công nhân", tongCN]);
  const eq = [], eqU = {}; for (const x of co) for (const [n, , u] of (x.d.thiet_bi || [])) if (!eq.includes(n)) { eq.push(n); eqU[n] = u; }
  for (const n of eq) nlRows.push([n + (eqU[n] && eqU[n] !== "máy" ? ` (${eqU[n]})` : ""), days.map(x => { if (!x.co) return null; const f = (x.d.thiet_bi || []).find(t => t[0] === n); return f ? (f[1] == null ? 1 : f[1]) : 0; })]);
  const tongCong = tongCN.reduce((a, v) => a + (v || 0), 0), soNgayCN = tongCN.filter(v => v).length;
  const cols = ["#1D4971", "#7A9CC6", "#C9A227", "#5B8C5A", "#A0522D"];
  const chartNL = soNgayCN ? barStackPNG("Công nhân theo ngày (người)", days.map(x => x.lbl), hmCodes.length ? hmCodes.map((h, i) => ({ n: "Công nhân " + h, c: cols[i % 5], v: days.map(x => { if (!x.co) return 0; const f = (x.d.to_doi || []).find(t => t[0] === h); return f && f[1] || 0; }) })) : [{ n: "Công nhân", c: cols[0], v: tongCN.map(v => v || 0) }]) : null;
  // tiến độ: % kế hoạch theo ngày làm việc T2–T7; "cuối tuần" = thứ Bảy (như mẫu tuần 49)
  const sat = addD(mon, 5), MINUS = x => x.replace(/^-/, "−");
  const pc = v => (v * 100).toFixed(1).replace(".", ",") + "%";
  const hm = [], ct = [], kh = []; let chartTD = null, tdKpi = "Chưa có file tiến độ", tdSub = "nhập file ở tab Báo cáo tuần";
  let asOf = [sat, todayISO()].sort()[0], ttA = null, ttDates = [], late = null;
  if (P) {
    const hist = Object.assign({}, (await LIB.kvGet("tdhist")) || {}), pd = tdDateOf(P);
    if (!hist[pd]) { const o = {}; for (const x of [...new Set(P.rows.filter(r => r.top).map(r => r.hm))]) o[x] = hmProgress(P, x, pd).tt; hist[pd] = o; }
    const hd = Object.keys(hist).sort(), ttB = hd.filter(x => x <= sun).pop() || pd;
    ttA = hd.filter(x => x >= mon && x < ttB)[0] || hd.filter(x => x < mon).pop() || null;
    ttDates = hd.filter(x => x >= mon && x <= sun);
    asOf = [ttB, sat].sort()[0];
    for (const h of [...new Set(P.rows.filter(r => r.top).map(r => r.hm))]) {
      const top = hmProgress(P, h, asOf), kh0 = hmProgress(P, h, addD(mon, -2)).kh, kh1 = hmProgress(P, h, sat).kh;
      const ttS = ttA && hist[ttA] && hist[ttA][h] != null ? hist[ttA][h] : null, ttE = hist[ttB] && hist[ttB][h] != null ? hist[ttB][h] : top.tt;
      const ch = ttE != null && kh1 != null ? ttE - kh1 : null;
      const pts = hd.filter(x => hist[x] && hist[x][h] != null).map(x => [x, hist[x][h]]);
      const ttAt = iso => {
        const ex = pts.find(p => p[0] === iso); if (ex) return { v: ex[1], real: true };
        const a = pts.filter(p => p[0] < iso).pop(), b = pts.find(p => p[0] > iso);
        if (a && b && b[0] <= addD(sun, 7)) return { v: a[1] + (b[1] - a[1]) * wdays(addD(a[0], 1), iso) / Math.max(1, wdays(addD(a[0], 1), b[0])), real: false };
        if (a && !b && iso <= ttB && a[0] < mon && iso === mon) return { v: a[1], real: false };
        // chỉ có file tiến độ nhập SAU kỳ báo cáo: lấy số đó làm điểm thực tế cuối tuần (ghi rõ ngày số liệu)
        if (iso === sat && !pts.some(p => p[0] <= sun) && b) { late = late || b[0]; return { v: b[1], real: true }; }
        return { v: null, real: false };
      };
      const daily = days.slice(0, 6).map(x => { const q = ttAt(x.iso); return { kh: hmProgress(P, h, x.iso).kh, tt: q.real ? q.v : null, ttLine: q.v }; });
      hm.push({ ten: top.ten, ma: h, kh0, kh1, ttS, ttE, ch, daily, dg: ch == null ? "" : ch < -0.0005 ? "Chậm " + pc(-ch) + " khối lượng" : "Đạt kế hoạch" });
    }
    const LC = ["#1D4971", "#C2410C", "#5B8C5A", "#7C3AED"];
    if (hm.length) {
      chartTD = linePNG("Đường cong S " + hm.map(h => h.ma).join(", ") + ": kế hoạch – thực tế", days.slice(0, 6).map(x => x.lbl), hm.flatMap((h, i) => [{ n: h.ma + " KH", c: LC[i % 4], dash: true, v: h.daily.map(x => x.kh) }, { n: h.ma + " TT", c: LC[i % 4], v: h.daily.map(x => x.ttLine), lab: h.daily.map(x => x.tt) }]));
      tdKpi = hm.map(h => h.ch == null ? "–" : MINUS((h.ch >= 0 ? "+" : "") + pc(h.ch))).join(" · "); tdSub = hm.map(h => h.ma).join(" · ") + ", thực tế so kế hoạch";
    }
    const nextMon = addD(mon, 7), nextSat = addD(mon, 12);
    for (const h of [...new Set(P.rows.map(r => r.hm))]) {
      const ds = [];
      for (const r of P.rows.filter(r => r.hm === h && !r.top && !r.nhom && r.bd && r.kt)) {
        const k = pkAt(r, asOf), t = r.tt || 0;
        const inWeek = r.bd <= sun && r.kt >= mon, late = t + 0.001 < k;
        if (!(inWeek || late)) continue;
        let cham = "Đúng tiến độ", c = "grn";
        if (t >= 0.999) cham = "Đã xong";
        else if (late && r.kt < asOf) { cham = "Quá hạn " + wdays(addD(r.kt, 1), asOf) + " ngày"; c = "red"; }
        else if (late) { const dd = Math.max(1, Math.round((k - t) * wdays(r.bd, r.kt))); cham = "Chậm " + dd + " ngày"; c = dd >= 3 ? "red" : "amb"; }
        else if (r.kt <= sat && t < 0.5) { cham = "Nguy cơ trễ"; c = "amb"; }
        const P0 = v => Math.round(v * 100) + "%";
        ds.push({ ma: r.ma, ten: r.ten, bd: dm(r.bd), kt: dm(r.kt), kh: k, tt: t, cham, c, ghi: r.ghi || (t >= 0.999 ? "" : t === 0 && k > 0 ? "Chưa bắt đầu." : late ? `Thực tế ${P0(t)}, kế hoạch ${P0(k)}.` : "") });
      }
      if (ds.length) ct.push({ ten: hmProgress(P, h, asOf).ten, ds });
      for (const r of P.rows.filter(r => r.hm === h && !r.top && !r.nhom && r.bd && r.kt && (r.tt || 0) < 0.999 && (r.bd <= nextSat && r.kt >= nextMon || (r.tt || 0) + 0.001 < pkAt(r, asOf)))) {
        const lateR = (r.tt || 0) + 0.001 < pkAt(r, asOf);
        kh.push({ ct: r.ten, hm: h, tg: lateR && r.kt < nextMon ? "Quá hạn" : r.bd.slice(0, 4) === r.kt.slice(0, 4) ? dm(r.bd) + " – " + dm(r.kt) : dm(r.bd) + " – " + vnDate(r.kt), gc: lateR ? (r.kt < asOf ? "Quá hạn " + wdays(addD(r.kt, 1), asOf) + " ngày, cần đẩy nhanh" : "Đang chậm, cần đẩy nhanh") : "", c: lateR ? "red" : "" });
      }
    }
  }
  kh.sort((a, b) => (b.c === "red") - (a.c === "red"));
  if (kh.length > 12) { const more = kh.length - 11; kh.splice(11); kh.push({ ct: `Và ${more} công tác khác trong file tiến độ`, hm: "", tg: "", gc: "", c: "" }); }
  const denNgay = vnDate(asOf);
  // công việc theo nhật ký, nghiệm thu, ý kiến
  const cvRows = [], nt = [], yk = { a: [], b: [], c: [] };
  for (const x of co) {
    for (const [h, items] of (x.d.cong_viec || [])) cvRows.push({ ngay: dm(x.iso), txt: h + ": " + items.join("; ") });
    for (const b of (x.d.nghiem_thu || [])) for (const [h, items] of (b.nhom || [])) for (const it of items) nt.push({ nd: it, ngay: dm(x.iso), hm: h, kq: (b.tieu_de || "Nghiệm thu") + " (nhật ký " + dm(x.iso) + ")" });
    for (const k of ["a", "b", "c"]) if (x.d.y_kien && x.d.y_kien[k]) yk[k].push(dm(x.iso) + ": " + x.d.y_kien[k]);
  }
  // tóm tắt
  const tomTat = [];
  if (hm.length) { const lag = hm.filter(h => h.ch != null && h.ch < -0.0005); tomTat.push({ txt: "Lũy kế đến " + dm(asOf) + ": " + hm.map(h => `${h.ma} đạt ${h.ttE == null ? "–" : pc(h.ttE)} so với kế hoạch ${h.kh1 == null ? "–" : pc(h.kh1)}`).join("; ") + "." + (lag.length ? " " + (lag.length === hm.length ? (hm.length === 2 ? "Cả hai hạng mục" : "Các hạng mục") : lag.map(h => h.ma).join(", ")) + " đang chậm tiến độ." : " Các hạng mục đạt kế hoạch."), b: true, c: lag.length ? "red" : "grn" }); }
  for (const h of hmCodes) {
    const it = []; for (const x of co) for (const g of (x.d.cong_viec || [])) if (g[0] === h) for (const v of g[1]) if (!it.some(o => o.v === v)) it.push({ v, d: dm(x.iso) });
    if (it.length) tomTat.push({ txt: h + ": " + it.slice(0, 8).map(o => `${o.v} (${o.d})`).join("; ") + (it.length > 8 ? "; …" : "") + ".", c: "grn" });
    const g = ct.find(x => x.ten.startsWith(h)); const late = g ? g.ds.filter(t => /Quá hạn|Chậm/.test(t.cham)) : [];
    if (late.length) tomTat.push({ txt: `${h} chậm: ${late.length} công tác, gồm ` + late.slice(0, 5).map(t => `${t.ten.charAt(0).toLowerCase() + t.ten.slice(1)} ${Math.round(t.tt * 100)}% (${t.cham.toLowerCase()})`).join("; ") + (late.length > 5 ? "; …" : "") + ".", c: "red" });
  }
  const bad = co.filter(x => x.atld && x.atld !== "Tốt" || x.vsmt && x.vsmt !== "Tốt");
  const sunCo = days[6].co;
  if (soNgayCN) tomTat.push({ txt: `Nhân lực bình quân ${(tongCong / soNgayCN).toFixed(1).replace(".", ",")} công nhân/ngày, thi công ${co.length}/7 ngày${sunCo ? " kể cả chủ nhật" : ""}; ` + (bad.length ? "ATLĐ, VSMT chưa tốt vào các ngày: " + bad.map(x => dm(x.iso)).join(", ") + "." : "ATLĐ và VSMT cả tuần đạt Tốt."), c: bad.length ? "amb" : "" });
  if (nt.length) tomTat.push({ txt: `Nghiệm thu trong tuần: ${nt.length} nội dung (chi tiết mục 4).` });
  const missing = days.filter(x => !x.co).map(x => x.lbl.replace("\n", " "));
  // ảnh
  const anh = [];
  for (const x of days) { if (!x.co) continue; const fs = await diaryImages(x.blob); anh.push({ ten: DAYNAME[utc(x.iso).getUTCDay()] + ", " + vnDate(x.iso), ngay: dm(x.iso), files: fs, trong: "Nhật ký ngày này chưa có ảnh." }); }
  const noPic = anh.filter(a => !a.files.length).map(a => a.ten.split(",")[0].toLowerCase() + " " + a.ngay);
  const W = {
    unit: PJ.unit || "Ban QLDA", unitShort: (PJ.unit || "Ban QLDA Bãi Xép").replace(/^Ban Quản lý dự án/i, "Ban QLDA").toUpperCase(), unitSign: /^Ban Quản lý dự án|^Ban QLDA/i.test(PJ.unit || "Ban QLDA") ? "BAN QLDA" : (PJ.unit || "").toUpperCase(), reporter: PJ.reporter || "Nguyễn Văn Nguyện", tuan: `Tuần ${wk}/${yy}`, ky: `${dm(mon)} – ${vnDate(sun)}`, kySau: `${dm(addD(mon, 7))} – ${vnDate(addD(mon, 13))}`,
    days, denNgay, coTienDo: !!P,
    ghiNguon: `Nhật ký thi công ${co.length}/7 ngày (${dm(mon)} – ${vnDate(sun)})` + (missing.length ? `; chưa có nhật ký: ${missing.join(", ")}` : "") + `. Dự án: ${PJ.project || ""}${PJ.contractor ? "; nhà thầu " + PJ.contractor : ""}.`,
    ghiTienDo: P ? `File tiến độ "${P.name}" (${P.kind}), nhập lúc ${P.at}. % kế hoạch tính theo ngày làm việc (T2–T7) từ ngày bắt đầu, kết thúc KH. % chung hạng mục lấy theo tỷ trọng công tác. % thực tế giữ nguyên số trong file. Mức chậm tính theo ngày làm việc.` : "Chưa nhập file tiến độ: mục 3 chỉ có công việc theo nhật ký. Nhập file tiến độ ở tab Báo cáo tuần để có tiến độ lũy kế, công tác chậm và kế hoạch tuần tới.",
    ghiAnh: "Ảnh lấy từ sheet \"Hình ảnh\" trong nhật ký từng ngày, xếp theo thứ tự trong nhật ký." + (noPic.length ? " Nhật ký " + noPic.join(", ") + " chưa có ảnh." : ""),
    kpi: [["Ngày có nhật ký", `${co.length}/7`, missing.length ? "thiếu " + missing.join(", ") : "thi công cả chủ nhật " + dm(sun)], ["Tổng ngày công công nhân", tongCong || "–", "công (các ngày có nhật ký)"], ["Công nhân bình quân", soNgayCN ? (tongCong / soNgayCN).toFixed(1).replace(".", ",") : "–", "người / ngày"], ["Tiến độ thực tế / kế hoạch", tdKpi, tdSub]],
    tomTat, nlRows, chartNL, hm, chartTD, ttA, ttDates, late, ct, cvRows, nt, yk, kh, anh
  };
  const wb = buildWeekly(W);
  const buf = await wb.xlsx.writeBuffer();
  return { blob: new Blob([buf], { type: XLSX }), name: `Bao-cao-tuan_Tuan-${wk}-${yy}.xlsx`, co: co.length };
}
