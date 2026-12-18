// ===== BÁO CÁO THÁNG (dùng chung app máy tính và app điện thoại; mẫu "Báo cáo giám sát thi công tháng – HM08, HM09") =====
// Có window.NKD (máy tính): đọc tiến độ từ Google Drive, lưu file vào ổ D. Không có (điện thoại): nhập file tiến độ, file ra tin trong chat.
// Chèn vào trong khối app chung: dùng LIB, parseDiaryBlob, parseProgress, hmProgress, pkAt, wdays, splitWeather, chartPNG…
(() => {
  const D = window.NKD || null;
  const YEL = "FFF2B3", NAVY = "1D4971", KY = "DCE3EA", BAR = "B8C5D3", HEAD = "DCE3EA", LAB = "EEF1F5", BORD = "A9B7C6";
  const RED = "B42318", AMB = "B54708", GRN = "067647", GRNBG = "E3F1E6", REDBG = "FBE4E2", AMBBG = "FDF0DC", GRAYBG = "F2F4F7";
  const pc1 = v => v == null ? "" : (v * 100).toFixed(1) + "%";
  const sg1 = v => v == null ? "" : (v >= 0 ? "+" : "") + (v * 100).toFixed(1) + "%";
  const monthEnd = ym => { const [y, m] = ym.split("-").map(Number); return isoOf(new Date(Date.UTC(y, m, 0))); };
  const addM = (ym, n) => { const [y, m] = ym.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`; };
  const mLbl = ym => "T" + ym.slice(5) + "/" + ym.slice(2, 4);
  const short = iso => iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(2, 4) : "";
  const MO = () => { let o = {}; try { o = JSON.parse(localStorage.getItem("nk-month") || "{}"); } catch (e) {} return Object.assign({ yeuCau: "", giaiDoan: "", diaDiem: "", nguoiLap: "", lkCN: "", duBao: "", chamThem: "" }, o); };
  const MOsave = o => { try { localStorage.setItem("nk-month", JSON.stringify(o)); } catch (e) {} };

  // ---- lịch sử % thực tế từng công tác (mỗi lần đọc file tiến độ lưu một mốc)
  const tsh0 = tdSaveHist;
  tdSaveHist = async (P, date) => {
    await tsh0(P, date);
    const h = (await LIB.kvGet("tdtask")) || {}, o = {};
    for (const r of P.rows) if (!r.top && !r.nhom) o[r.ma] = r.tt || 0;
    h[P.date] = o; await LIB.kvPut("tdtask", h);
  };

  // ---- trực tuyến: tự đọc file tiến độ mới nhất trong Google Drive trên máy
  async function tdAuto(quiet) {
    if (!D) return false;
    let r = null; try { r = await D.tdRead(); } catch (e) { return false; }
    if (!r) return false;
    const cur = await LIB.kvGet("tiendo");
    if (cur && cur.srcMtime === r.mtime) return false;
    try {
      const P = await parseProgress(await fixXlsx(new Blob([r.data], { type: XLSX })), r.name);
      const md = new Date(r.mtime); let iso = `${md.getFullYear()}-${pad(md.getMonth() + 1)}-${pad(md.getDate())}`; if (iso > todayISO()) iso = todayISO();
      P.at = `${pad(md.getHours())}:${pad(md.getMinutes())} ${pad(md.getDate())}/${pad(md.getMonth() + 1)}/${md.getFullYear()}`; P.srcMtime = r.mtime; P.auto = true;
      await tdSaveHist(P, iso); await LIB.kvPut("tiendo", P);
      try { await tdPaint(); } catch (e) {}
      if (!quiet) toast(`Đã đọc file tiến độ mới nhất trên Google Drive (lưu lúc ${P.at}).`, 5000);
      return true;
    } catch (e) { toast("Không đọc được file tiến độ trên Drive: " + (e && e.message || "lỗi"), 6000); return false; }
  }
  window.nkdTdAuto = tdAuto;
  $("tabWeek").addEventListener("click", () => tdAuto(false));

  // ---- biểu đồ
  function sCurvePNG(labels, kh, tt) {
    return chartPNG(700, 250, (g, W, H) => {
      const L = 46, R = 16, T = 36, B = 30, cw = (W - L - R) / labels.length, X = i => L + cw * i + cw / 2, Y = v => H - B - (H - B - T) * v;
      g.font = "10px Arial"; g.textAlign = "right";
      for (let k = 0; k <= 4; k++) { const v = k / 4, y = Y(v); g.strokeStyle = "#E5E7EB"; g.lineWidth = 1; g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.fillStyle = "#6B7280"; g.fillText(k * 25 + "%", L - 6, y + 3); }
      g.textAlign = "center"; g.fillStyle = "#374151"; labels.forEach((lb, i) => g.fillText(lb, X(i), H - B + 15));
      const line = (v, c, dash) => {
        g.strokeStyle = g.fillStyle = c; g.lineWidth = 2.2; g.setLineDash(dash ? [7, 5] : []); g.beginPath(); let on = false;
        v.forEach((x, i) => { if (x == null) { on = false; return; } if (on) g.lineTo(X(i), Y(x)); else { g.moveTo(X(i), Y(x)); on = true; } }); g.stroke(); g.setLineDash([]);
        v.forEach((x, i) => { if (x == null) return; g.beginPath(); g.arc(X(i), Y(x), 3.6, 0, 7); g.fill(); });
      };
      line(kh, "#8EA2BE", true); line(tt, "#8B4513", false);
      g.font = "11px Arial"; g.textAlign = "left"; let lx = W / 2 - 110;
      [["Kế hoạch", "#8EA2BE", true], ["Thực tế", "#8B4513", false]].forEach(([n, c, d]) => { g.strokeStyle = g.fillStyle = c; g.lineWidth = 2; g.setLineDash(d ? [6, 4] : []); g.beginPath(); g.moveTo(lx, 16); g.lineTo(lx + 26, 16); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(lx + 13, 16, 3.5, 0, 7); g.fill(); g.fillStyle = "#374151"; g.fillText(n, lx + 32, 20); lx += 120; });
    });
  }
  function nlPNG(labels, series, req, avg) {
    return chartPNG(700, 230, (g, W, H) => {
      const L = 34, R = 10, T = 30, B = 22, cw = (W - L - R) / labels.length;
      const tot = labels.map((_, i) => series.reduce((s, x) => s + (x.v[i] || 0), 0));
      const top = Math.max(10, Math.ceil(Math.max(...tot, req || 0, avg || 0) / 10) * 10 + 10), Y = v => H - B - (H - B - T) * v / top;
      g.font = "10px Arial"; g.textAlign = "right";
      for (let v = 0; v <= top; v += 10) { const y = Y(v); g.strokeStyle = "#EEF0F3"; g.lineWidth = 1; g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.fillStyle = "#6B7280"; g.fillText(String(v), L - 4, y + 3); }
      labels.forEach((lb, i) => {
        let y0 = H - B; const x = L + i * cw + cw * 0.16, bw = cw * 0.68;
        series.forEach(s => { const v = s.v[i] || 0, hh = (H - B - T) * v / top; g.fillStyle = s.c; g.fillRect(x, y0 - hh, bw, hh); y0 -= hh; });
        g.fillStyle = "#374151"; g.textAlign = "center"; g.fillText(lb, L + i * cw + cw / 2, H - 8);
      });
      const hl = (v, c, dash) => { if (!v) return; g.strokeStyle = c; g.lineWidth = 1.6; g.setLineDash(dash); g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(W - R, Y(v)); g.stroke(); g.setLineDash([]); };
      hl(req, "#C0392B", [6, 4]); hl(avg, "#6B7280", [2, 3]);
      g.font = "11px Arial"; g.textAlign = "left"; let lx = 120;
      series.forEach(s => { g.fillStyle = s.c; g.fillRect(lx, 9, 22, 9); g.fillStyle = "#374151"; g.fillText(s.n, lx + 27, 17); lx += 100; });
      [["Yêu cầu", "#C0392B", [6, 4]], ["BQ tháng", "#6B7280", [2, 3]]].forEach(([n, c, d]) => { g.strokeStyle = c; g.lineWidth = 1.6; g.setLineDash(d); g.beginPath(); g.moveTo(lx, 13); g.lineTo(lx + 26, 13); g.stroke(); g.setLineDash([]); g.fillStyle = "#374151"; g.fillText(n, lx + 31, 17); lx += 100; });
    });
  }

  // ---- tổng hợp số liệu tháng
  async function collect(ym, P) {
    const PJ = PJget(), mo = MO(), m0 = ym + "-01", m1 = monthEnd(ym), prevEnd = addD(m0, -1), asOf = [m1, todayISO()].sort()[0];
    const nym = addM(ym, 1), n0 = nym + "-01", n1 = monthEnd(nym);
    const hmCodes = (PJ.items || []).map(x => x[0]).filter(Boolean);
    const hmName = h => { const t = P && P.rows.find(r => r.top && r.hm === h); const pj = (PJ.items || []).find(x => x[0] === h); return (pj && pj[1]) || (t && t.ten) || h; };
    // nhật ký
    const days = [];
    for (let t = m0; t <= m1; t = addD(t, 1)) {
      const e = await LIB.get(t); let d = e && e.data;
      if (e && e.blob) { try { const px = await parseDiaryBlob(e.blob, e.name); if (px && (px.thoi_tiet || px.cong_viec.length || px.to_doi.length)) d = Object.assign({}, d || {}, px, { ngay: t }); } catch (x) {} }
      const w = splitWeather(d && d.thoi_tiet);
      const per = {}; let tong = 0;
      if (d) { for (const [h, n] of (d.to_doi || [])) { const k = hmCodes.find(c => String(h).toUpperCase().replace(/\s/g, "").includes(c)) || h; per[k] = (per[k] || 0) + (n || 0); tong += n || 0; } if (!tong && d.tong_cong_nhan) tong = d.tong_cong_nhan; }
      const fut = t > todayISO();
      const nghi = !!d && !tong && /nghỉ/i.test(JSON.stringify(d.cong_viec || []) + (d.thoi_tiet || ""));
      days.push({ iso: t, fut, d, co: !!d, tt: w.tt, nd: w.nd, per, tong: d ? tong : null, bch: d ? d.bch : null, nghi, mua: /mưa|bão|giông/i.test(w.tt) });
    }
    const co = days.filter(x => x.co && x.tong), req = parseFloat(String(mo.yeuCau).replace(",", ".")) || null;
    const tongCong = co.reduce((a, x) => a + x.tong, 0), cnBQ = co.length ? tongCong / co.length : null;
    const bchL = co.filter(x => x.bch != null), bchBQ = bchL.length ? bchL.reduce((a, x) => a + x.bch, 0) / bchL.length : null;
    const hmBQ = {}; for (const h of hmCodes) hmBQ[h] = co.length ? co.reduce((a, x) => a + (x.per[h] || 0), 0) / co.length : null;
    const mua = days.filter(x => x.mua), nghiN = days.filter(x => x.co && !x.tong).length, noDiary = days.filter(x => !x.co && !x.fut);
    const eq = []; for (const x of days) if (x.d) for (const [n, q] of (x.d.thiet_bi || [])) { const f = eq.find(e => e[0].toLowerCase() === String(n).toLowerCase()); const qq = q == null ? 1 : q; if (f) f[1] = Math.max(f[1], qq); else eq.push([n, qq]); }
    const bad = k => days.filter(x => x.d && x.d[k] && x.d[k] !== "Tốt");
    // nghiệm thu
    const nt = [];
    for (const x of days) if (x.d) for (const b of (x.d.nghiem_thu || [])) { if (/kế hoạch/i.test(b.tieu_de || "")) continue; for (const [h, items] of (b.nhom || [])) for (const it of items) { if (/^\s*(không|chưa)\b/i.test(String(it))) continue; const hm = hmCodes.find(c => String(h).toUpperCase().replace(/\s/g, "").includes(c)) || ""; nt.push({ iso: x.iso, nd: String(it).replace(/^\d{1,2}h\d{0,2}\s*[:\-–]\s*/i, ""), hm, ghi: hm ? "" : "Nhật ký không ghi hạng mục" }); } }
    // tiến độ
    const T = { has: !!P, rows: [], next: [], curve: null, late: null };
    if (P) {
      const leaf = P.rows.filter(r => hmCodes.includes(r.hm) && !r.top && !r.nhom && r.bd && r.kt);
      const W = r => r.w || Math.max(1, wdays(r.bd, r.kt));
      const sumW = leaf.reduce((a, r) => a + W(r), 0) || 1;
      const khAt = t => leaf.reduce((a, r) => a + W(r) * pkAt(r, t), 0) / sumW;
      const tdt = (await LIB.kvGet("tdtask")) || {}, tdh = (await LIB.kvGet("tdhist")) || {};
      const pd = tdDateOf(P); const cur = {}; for (const r of leaf) cur[r.ma] = r.tt || 0;
      const snaps = Object.assign({}, tdt); snaps[pd] = Object.assign({}, snaps[pd] || {}, cur);
      const sd = Object.keys(snaps).sort();
      const hmW = {}; for (const r of leaf) hmW[r.hm] = (hmW[r.hm] || 0) + W(r);
      const combAt = dt => {
        const ds = sd.filter(x => x <= dt).pop(); const hs = Object.keys(tdh).sort().filter(x => x <= dt).pop();
        if (ds && (!hs || ds >= hs)) { const s = snaps[ds]; let a = 0, w = 0; for (const r of leaf) if (s[r.ma] != null) { a += W(r) * s[r.ma]; w += W(r); } if (w > sumW * 0.6) return { v: a / w, d: ds }; }
        if (hs) { let a = 0, w = 0; for (const h of Object.keys(hmW)) if (tdh[hs][h] != null) { a += hmW[h] * tdh[hs][h]; w += hmW[h]; } if (w) return { v: a / w, d: hs }; }
        return null;
      };
      const taskAt = (ma, dt) => { const ds = sd.filter(x => x <= dt && snaps[x][ma] != null).pop(); return ds ? snaps[ds][ma] : null; };
      let endC = combAt(m1); if (!endC) { const after = sd.find(x => x > m1); if (after) { endC = combAt(after); T.late = after; } }
      const startC = combAt(prevEnd);
      T.tt0 = startC ? startC.v : null; T.tt1 = endC ? endC.v : null; T.kh1 = khAt(asOf); T.kh0 = khAt(prevEnd);
      T.ttDate = endC ? endC.d : null;
      // đường cong S
      const first = leaf.map(r => r.bd).sort()[0].slice(0, 7), lastM = leaf.map(r => r.kt).sort().pop().slice(0, 7);
      let ms = []; for (let x = first; x <= lastM && ms.length < 60; x = addM(x, 1)) ms.push(x);
      if (ms.length > 12) { let i = Math.max(0, ms.indexOf(ym) - 7); if (ms.indexOf(ym) < 0) i = 0; ms = ms.slice(i, i + 12); }
      const khV = ms.map(x => khAt(x === ym ? asOf : monthEnd(x))), ttV = ms.map(x => { if (x > ym) return null; if (x === ym) return T.tt1; const c = combAt(monthEnd(x)); return c ? c.v : null; });
      T.curve = { ms, kh: khV, tt: ttV, dtt: ttV.map((v, i) => v == null ? null : (i && ttV[i - 1] != null ? v - ttV[i - 1] : (i === 0 ? v : null))) };
      // công tác trong kỳ
      const endOf = r => { const v = taskAt(r.ma, m1); return v != null ? v : (T.late ? (r.tt || 0) : (r.tt || 0)); };
      let grp = null;
      for (const r of P.rows) {
        if (!hmCodes.includes(r.hm) || r.top) continue;
        if (r.nhom) { grp = r; continue; }
        if (!r.bd || !r.kt) continue;
        const e1 = endOf(r); let b0 = taskAt(r.ma, prevEnd); if (b0 == null && r.bd > prevEnd) b0 = 0;
        const k1 = pkAt(r, asOf);
        const inP = r.bd <= m1 && r.kt >= m0, moved = b0 != null && e1 > b0 + 1e-6, lagging = r.kt < m0 && e1 < 0.999;
        if (!(inP || moved || lagging)) continue;
        if (b0 != null && b0 >= 0.999 && e1 >= 0.999) continue;
        let st, c;
        if (e1 >= 0.999) { st = "Hoàn thành"; c = "grn"; }
        else if (k1 === 0 && e1 === 0) { st = "Chưa đến hạn"; c = "gray"; }
        else if (e1 === 0) { st = "Chậm – chưa TK"; c = "red"; }
        else if (e1 + 1e-6 < k1) { st = "Chậm"; c = "red"; }
        else if (e1 > k1 + 1e-6) { st = "Vượt KH"; c = "blue"; }
        else { st = "Đúng KH"; c = "grn"; }
        const qh = e1 < 0.999 && r.kt < asOf ? wdays(addD(r.kt, 1), asOf) : 0;
        const ghi = [r.ghi ? String(r.ghi).replace(/\s+/g, " ").trim().slice(0, 140) : "", qh ? `[quá hạn KH ${qh} ngày]` : ""].filter(Boolean).join(" ");
        T.rows.push({ hm: r.hm, grp, ma: r.ma, so: +(r.ma.split("-")[1] || 0), ten: r.ten, bd: r.bd, kt: r.kt, b0, e1, d: b0 == null ? null : e1 - b0, k1, ch: e1 - k1, st, c, ghi });
      }
      // kế hoạch tháng tới
      grp = null;
      for (const r of P.rows) {
        if (!hmCodes.includes(r.hm) || r.top) continue;
        if (r.nhom) { grp = r; continue; }
        if (!r.bd || !r.kt) continue;
        const tA = taskAt(r.ma, m1), now = tA != null ? tA : (r.tt || 0); if (now >= 0.999) continue;
        const inN = r.bd <= n1 && r.kt >= n0, over = r.bd < n0;
        if (!(inN || (over && now < 0.999))) continue;
        const loai = now > 0 ? "Tiếp tục" : over ? "Quá hạn – chưa TK" : "Bắt đầu mới";
        T.next.push({ hm: r.hm, grp, ma: r.ma, so: +(r.ma.split("-")[1] || 0), ten: r.ten, bd: r.bd, kt: r.kt, now, goal: pkAt(r, n1), loai });
      }
    }
    return { PJ, mo, ym, m0, m1, asOf, prevEnd, n0, n1, hmCodes, hmName, days, co, req, tongCong, cnBQ, bchBQ, hmBQ, mua, nghiN, noDiary, eq, badA: bad("atld"), badV: bad("vsmt"), nt, T, P };
  }

  // ---- dựng file Excel
  function build(M) {
    const wb = new ExcelJS.Workbook(), PJ = M.PJ, mo = M.mo, reporter = mo.nguoiLap || PJ.reporter || "Nguyễn Văn Nguyện";
    wb.creator = reporter;
    const thin = { style: "thin", color: { argb: "FF" + BORD } }, BX = { left: thin, right: thin, top: thin, bottom: thin };
    const fill = c => ({ type: "pattern", pattern: "solid", fgColor: { argb: "FF" + c } });
    const font = (sz = 9, b = false, c = "1F2937", i = false) => ({ name: "Arial", size: sz, bold: b, italic: i, color: { argb: "FF" + c } });
    const AL = (h = "center", v = "middle") => ({ horizontal: h, vertical: v, wrapText: true });
    const col = n => n <= 26 ? String.fromCharCode(64 + n) : "A" + String.fromCharCode(38 + n), num = L => L.charCodeAt(0) - 64;
    const cell = (ws, ref, v, o = {}) => { const c = ws.getCell(ref); if (v !== undefined) c.value = v; c.font = o.f || font(9); c.alignment = o.al || AL(); if (o.fill) c.fill = fill(o.fill); if (o.border !== false) c.border = BX; if (o.fmt) c.numFmt = o.fmt; return c; };
    const box = (ws, rng, v, o = {}) => { const [a, b] = rng.split(":"); if (b && a !== b) ws.mergeCells(rng); cell(ws, a, v, o); if (b && a !== b) { const r1 = +a.match(/\d+/)[0], r2 = +b.match(/\d+/)[0], c1 = num(a.replace(/\d+/, "")), c2 = num(b.replace(/\d+/, "")); for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) { const x = ws.getCell(r, c); if (o.border !== false) x.border = BX; if (o.fill) x.fill = fill(o.fill); } } };
    const H = (ws, r, h) => { ws.getRow(r).height = h; };
    const lines = (t, chars) => String(t || "").split("\n").reduce((a, p) => a + Math.max(1, Math.ceil(p.length / chars)), 0);
    const per = `${dm(M.m0)} – ${vnDate(M.m1)}`, thang = `Tháng ${M.ym.slice(5)}/${M.ym.slice(0, 4)}`;
    const hmTxt = M.hmCodes.join(", ");
    function setup(name, widths, title) {
      const ws = wb.addWorksheet(name, { views: [{ showGridLines: false }] });
      widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
      const n = widths.length, last = col(n), mid = col(n - 2), lm = col(n - 3);
      ws.pageSetup = { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: .35, right: .35, top: .45, bottom: .55, header: .2, footer: .25 } };
      ws.headerFooter = { oddFooter: `&L&8Người báo cáo: ${reporter}&C&8Báo cáo giám sát thi công tháng – ${hmTxt}&R&8Trang &P` };
      ws.mergeCells(`A1:${lm}1`); ws.mergeCells(`A2:${lm}3`);
      for (let r = 1; r <= 3; r++) for (let c = 1; c <= n - 3; c++) ws.getCell(r, c).fill = fill(NAVY);
      cell(ws, "A1", (PJ.unit || "Ban QLDA Bãi Xép").replace(/^Ban Quản lý dự án/i, "Ban QLDA").toUpperCase(), { f: font(9, true, "FFFFFF"), al: AL("left"), border: false, fill: NAVY });
      cell(ws, "A2", title, { f: font(15, true, "FFFFFF"), al: AL("left"), border: false, fill: NAVY });
      [["Kỳ báo cáo", font(8, false, "5B6470")], [thang, font(13, true, NAVY)], [per, font(8.5, true, NAVY)]].forEach(([t, f], i) => { ws.mergeCells(`${mid}${i + 1}:${last}${i + 1}`); cell(ws, `${mid}${i + 1}`, t, { f, border: false, fill: KY }); for (let c = n - 2; c <= n; c++) ws.getCell(i + 1, c).fill = fill(KY); });
      H(ws, 1, 18); H(ws, 2, 22); H(ws, 3, 18); H(ws, 4, 6);
      return [ws, last, n];
    }
    const section = (ws, r, last, t) => { box(ws, `A${r}:${last}${r}`, t, { f: font(10.5, true, NAVY), fill: BAR, al: AL("left"), border: false }); H(ws, r, 20); };
    const sub = (ws, r, last, t) => { ws.mergeCells(`A${r}:${last}${r}`); cell(ws, `A${r}`, t, { f: font(9, true, NAVY), al: AL("left"), border: false }); H(ws, r, 17); };
    const note = (ws, r, last, t) => { ws.mergeCells(`A${r}:${last}${r}`); cell(ws, `A${r}`, t, { f: font(7.5, false, "5B6470", true), al: AL("left", "top"), border: false }); H(ws, r, Math.max(14, 11 * lines(t, 120) + 2)); };
    const kpi = (ws, r, groups) => {
      for (const [rng, lb, v, s, c] of groups) {
        const [a, b] = rng.split(":");
        box(ws, `${a}${r}:${b}${r}`, lb, { f: font(7.5, true, "374151"), fill: "FFFFFF" });
        box(ws, `${a}${r + 1}:${b}${r + 1}`, v, { f: font(17, true, c || NAVY), fill: "FFFFFF" });
        box(ws, `${a}${r + 2}:${b}${r + 2}`, s, { f: font(7.5, false, c === RED ? RED : "6B7280", true), fill: "FFFFFF" });
        const c1 = num(a), c2 = num(b); for (let x = c1; x <= c2; x++) { ws.getCell(r, x).border = { top: { style: "medium", color: { argb: "FF" + NAVY } }, left: thin, right: thin }; ws.getCell(r + 1, x).border = { left: thin, right: thin }; ws.getCell(r + 2, x).border = { left: thin, right: thin, bottom: thin }; }
      }
      H(ws, r, 16); H(ws, r + 1, 28); H(ws, r + 2, 14);
    };
    const img = (ws, b64, r, c, w, h) => { const id = wb.addImage({ base64: b64, extension: "png" }); ws.addImage(id, { tl: { col: c, row: r - 1 + 0.15 }, ext: { width: w, height: h }, editAs: "oneCell" }); };
    const stC = c => c === "grn" ? [GRN, GRNBG] : c === "red" ? [RED, REDBG] : c === "blue" ? ["1D4ED8", "E0EAFB"] : c === "amb" ? [AMB, AMBBG] : ["6B7280", GRAYBG];
    const T = M.T, num1 = v => v == null ? "" : Math.round(v * 10) / 10;

    // ===== 1. Tổng quan
    let [ws, last, n] = setup("1. Tổng quan", [12, 7.3, 7.3, 7.3, 7.3, 7.3, 7.3, 7.3, 7.3, 7.3, 7.3, 7.3, 7.3], "BÁO CÁO GIÁM SÁT THI CÔNG THÁNG");
    let r = 5; section(ws, r, last, "THÔNG TIN TÀI LIỆU"); r += 1;
    const info = [
      ["Dự án", PJ.project || "", "Mã tài liệu", `BC-TĐ/${M.ym.slice(0, 4)}/${M.ym.slice(5)}-BX`],
      ["Hạng mục", M.hmCodes.map(h => h + " " + M.hmName(h)).join(" · "), "Giai đoạn", mo.giaiDoan || null],
      ["Địa điểm", mo.diaDiem || null, "Đơn vị lập", "Giám sát BQLDA"],
      ["Kỳ báo cáo", `Từ ${vnDate(M.m0)} đến ${vnDate(M.m1)}`, "Ngày báo cáo", vnDate(M.m1)],
      ["Người lập", reporter, "Lưu hành", "Nội bộ BQLDA"]];
    for (const [a, b, c, d] of info) {
      box(ws, `A${r}:B${r}`, a, { f: font(9, true, NAVY), fill: LAB, al: AL("left") });
      box(ws, `C${r}:H${r}`, b, { f: font(9), al: AL("left"), fill: b == null ? YEL : undefined });
      box(ws, `I${r}:J${r}`, c, { f: font(9, true, NAVY), fill: LAB, al: AL("left") });
      box(ws, `K${r}:M${r}`, d, { f: font(9), al: AL("left"), fill: d == null ? YEL : undefined }); H(ws, r, Math.max(18, 12 * lines(b, 50))); r++;
    }
    r++; section(ws, r, last, "TIẾN ĐỘ TỔNG THỂ"); r += 2;
    const chL = T.tt1 != null ? T.tt1 - T.kh1 : null;
    kpi(ws, r, [["A:C", "Lũy kế đầu kỳ", T.has ? (T.tt0 == null ? "chờ nhập" : pc1(T.tt0)) : "–", "đến " + vnDate(M.prevEnd)],
      ["D:E", "Thực hiện trong kỳ", T.tt0 != null && T.tt1 != null ? sg1(T.tt1 - T.tt0) : "–", "phát sinh trong tháng"],
      ["F:H", "Lũy kế cuối kỳ", pc1(T.tt1) || "–", "đến " + vnDate(T.late || T.ttDate || M.m1)],
      ["I:J", "Kế hoạch lũy kế", pc1(T.kh1) || "–", "đến " + vnDate(M.asOf)],
      ["K:M", "Chênh lệch TT – KH", chL == null ? "–" : sg1(chL), chL == null ? "" : chL < -0.0005 ? "chậm so với kế hoạch" : "đạt kế hoạch", chL != null && chL < -0.0005 ? RED : GRN]]);
    if (T.has && T.tt0 == null) ws.getCell(`A${r + 1}`).fill = fill(YEL);
    r += 4;
    for (const [lb, v, c] of [["Thực tế", T.tt1, NAVY], ["Kế hoạch", T.kh1, "8EA2BE"]]) {
      box(ws, `A${r}:A${r}`, lb, { f: font(9, true, NAVY), fill: LAB, al: AL("left") });
      const k = Math.round((v || 0) * 11);
      for (let i = 0; i < 11; i++) { const x = ws.getCell(r, 2 + i); x.fill = fill(i < k ? c : "F3F4F6"); x.border = { top: thin, bottom: thin }; }
      cell(ws, `M${r}`, pc1(v), { f: font(9, true, NAVY), al: AL("right") }); H(ws, r, 16); r++;
    }
    r++; section(ws, r, last, "ĐƯỜNG CONG S – LŨY KẾ KẾ HOẠCH VÀ THỰC TẾ"); r += 1;
    if (T.curve) {
      img(ws, sCurvePNG(T.curve.ms.map(mLbl), T.curve.kh, T.curve.tt), r, 0.2, 640, 228);
      for (let i = 0; i < 12; i++) H(ws, r + i, 15.5); r += 12;
      const ms = T.curve.ms, cols = ms.length;
      cell(ws, `A${r}`, "Lũy kế (%)", { f: font(8.5, true, NAVY), fill: HEAD });
      ms.forEach((x, i) => cell(ws, `${col(2 + i)}${r}`, mLbl(x), { f: font(8.5, true, NAVY), fill: x === M.ym ? "FFF7D6" : HEAD }));
      const rowsC = [["Kế hoạch", T.curve.kh, v => pc1(v)], ["Thực tế", T.curve.tt, v => pc1(v)], ["TT tháng", T.curve.dtt, v => sg1(v)]];
      rowsC.forEach(([lb, arr, fm], j) => { const rr = r + 1 + j; cell(ws, `A${rr}`, lb, { f: font(8.5, true, NAVY), fill: LAB, al: AL("left") }); arr.forEach((v, i) => cell(ws, `${col(2 + i)}${rr}`, v == null ? "" : fm(v), { f: font(8.5, ms[i] === M.ym, ms[i] === M.ym ? NAVY : "374151"), fill: ms[i] === M.ym ? "FFF7D6" : undefined })); });
      r += 4;
      note(ws, r, last, "KH lũy kế tính theo ngày làm việc (T2–T7) từ ngày bắt đầu đến kết thúc KH, trọng số theo thời gian từng công tác. Thực tế các tháng lấy từ các lần đọc file tiến độ đã lưu; tháng chưa có số liệu để trống." + (T.late ? ` Số thực tế cuối kỳ lấy theo file tiến độ ngày ${vnDate(T.late)} (sau kỳ báo cáo).` : "")); r += 2;
    } else { note(ws, r, last, "Chưa có file tiến độ: nhập file ở tab Báo cáo tuần hoặc chọn file tiến độ trong ⚙ (Google Drive) để có phần tiến độ."); r += 2; }
    section(ws, r, last, "I.  THÔNG TIN CHUNG VÀ ĐIỀU KIỆN THI CÔNG"); r += 1;
    box(ws, `A${r}:B${r}`, "Nội dung", { f: font(9, true, NAVY), fill: HEAD }); box(ws, `C${r}:J${r}`, "Ghi nhận trong kỳ", { f: font(9, true, NAVY), fill: HEAD }); box(ws, `K${r}:M${r}`, "Đánh giá", { f: font(9, true, NAVY), fill: HEAD }); H(ws, r, 18); r++;
    const muaTxt = M.mua.length ? `Các ngày có mưa (${M.mua.length} ngày): ` + M.mua.map(x => `${dm(x.iso)} (${x.tt.charAt(0).toLowerCase() + x.tt.slice(1)}${x.co && !x.tong ? ", nghỉ thi công" : ""})`).join("; ") + "." : "Trong kỳ không ghi nhận ngày mưa.";
    const nds = M.days.map(x => x.nd).filter(Boolean).map(t => t.match(/(\d+(?:[.,]\d)?)\D+(\d+(?:[.,]\d)?)/)).filter(Boolean);
    const lo = nds.length ? Math.min(...nds.map(m => parseFloat(m[1].replace(",", ".")))) : null, hi = nds.length ? Math.max(...nds.map(m => parseFloat(m[2].replace(",", ".")))) : null;
    const wx = (lo != null ? `Nhiệt độ trong kỳ ${lo} – ${hi} °C. ` : "") + muaTxt + (M.noDiary.length ? ` Chưa có nhật ký ${M.noDiary.length} ngày.` : "") + " Chi tiết theo ngày ở mục II.";
    const I = [["Thời tiết", wx, `${M.mua.length} ngày mưa\n${M.nghiN} ngày nghỉ`, M.mua.length ? AMB : GRN, M.mua.length ? AMBBG : GRNBG],
      ["Máy móc, thiết bị", M.eq.length ? M.eq.map(([n, q]) => `${n.charAt(0).toLowerCase() + n.slice(1)} (${String(q).padStart(2, "0")})`).join("; ") + "." : "Nhật ký không ghi thiết bị.", "—", "6B7280", undefined],
      ["An toàn lao động", M.badA.length ? "Có ngày chưa tốt: " + M.badA.map(x => dm(x.iso) + " (" + x.d.atld + ")").join(", ") + ". Chi tiết ở mục IV." : "Theo nhật ký: đảm bảo yêu cầu. Sự cố, vi phạm (nếu có) ghi ở mục IV.", M.badA.length ? "Cần chấn chỉnh" : "Đảm bảo yêu cầu", M.badA.length ? RED : GRN, M.badA.length ? REDBG : GRNBG],
      ["Vệ sinh môi trường", M.badV.length ? "Có ngày chưa tốt: " + M.badV.map(x => dm(x.iso) + " (" + x.d.vsmt + ")").join(", ") + "." : "Theo nhật ký: đảm bảo yêu cầu. Chi tiết ở mục IV.", M.badV.length ? "Cần chấn chỉnh" : "Đảm bảo yêu cầu", M.badV.length ? RED : GRN, M.badV.length ? REDBG : GRNBG]];
    for (const [a, b, c, fc, bg] of I) { box(ws, `A${r}:B${r}`, a, { f: font(9, true, NAVY), fill: LAB, al: AL("left") }); box(ws, `C${r}:J${r}`, b, { f: font(8.5), al: AL("left") }); box(ws, `K${r}:M${r}`, c, { f: font(8.5, true, fc), fill: bg }); H(ws, r, Math.max(20, 12 * lines(b, 70) + 4)); r++; }
    ws.pageSetup.printArea = `A1:${last}${r}`; ws.pageSetup.fitToHeight = 1;

    // ===== 2. Nhân lực và thời tiết
    const hc = M.hmCodes, wid2 = [10, 8.5, 17, 10, 6.5, 7.5, ...hc.map(() => 7.5), 13];
    [ws, last, n] = setup("2. Nhân lực & Thời tiết", wid2, "NHÂN LỰC VÀ THỜI TIẾT");
    r = 5; section(ws, r, last, "II.  THỐNG KÊ NHÂN SỰ VÀ BỐ TRÍ LAO ĐỘNG TRONG KỲ"); r += 2;
    const nD = M.days.length, ss = M.req != null && M.cnBQ != null ? M.cnBQ - M.req : null;
    const gc = n === 9 ? ["A:B", "C:C", "D:E", "F:G", "H:I"] : ["A:A", "B:B", "C:C", `D:${col(n - 2)}`, `${col(n - 1)}:${col(n)}`];
    kpi(ws, r, [[gc[0], "Ngày có thi công", `${M.co.length}/${nD}`, "ngày trong tháng"], [gc[1], "CN bình quân", num1(M.cnBQ) === "" ? "–" : num1(M.cnBQ), "người / ngày thi công"],
      [gc[2], "So với yêu cầu", ss == null ? "chờ nhập" : (ss >= 0 ? "+" : "") + num1(ss), M.req ? `yêu cầu ${num1(M.req)} người/ngày` : "nhập nhân lực yêu cầu", ss != null && ss < 0 ? RED : NAVY],
      [gc[3], "Tổng ngày công CN", M.tongCong || "–", "công trong tháng"], [gc[4], "Cán bộ BCH bình quân", num1(M.bchBQ) === "" ? "–" : num1(M.bchBQ), "người / ngày"]]);
    if (ss == null) ws.getCell(`${gc[2].split(":")[0]}${r + 1}`).fill = fill(YEL);
    r += 4; sub(ws, r, last, `Công nhân theo ngày (cột: phân bổ ${hc.join(" / ")}; đường đỏ: nhân lực yêu cầu; đường xám: bình quân tháng)`); r++;
    const CC = ["#1D4971", "#9DB2CC", "#C9A227", "#5B8C5A"];
    img(ws, nlPNG(M.days.map(x => x.iso.slice(8)), hc.map((h, i) => ({ n: h, c: CC[i % 4], v: M.days.map(x => x.per[h] || 0) })), M.req, M.cnBQ), r, 0.1, 640, 210);
    for (let i = 0; i < 11; i++) H(ws, r + i, 15.5); r += 11;
    const hd2 = ["Ngày", "Thứ", "Thời tiết", "Nhiệt độ\n(°C)", "BCH\n(người)", "Tổng CN\n(người)", ...hc.map(h => h + "\n(người)"), "Ghi chú"];
    hd2.forEach((t, i) => cell(ws, `${col(i + 1)}${r}`, t, { f: font(8.5, true, NAVY), fill: HEAD })); H(ws, r, 26); r++;
    const r2a = r;
    for (const x of M.days) {
      const dow = utc(x.iso).getUTCDay(), bg = dow === 0 ? GRAYBG : undefined;
      const wxT = x.fut ? "" : !x.co ? "Chưa có nhật ký" : !x.tong ? (x.tt ? x.tt + " – nghỉ thi công" : "Nghỉ thi công") : (x.tt || "");
      const ndT = x.co && x.nd ? x.nd.replace(/\s*°C$/, "").replace(/\s*–\s*/, " – ") : "";
      const vals = [vnDate(x.iso), DAYNAME[dow], wxT, ndT, x.co && x.tong ? x.bch : null, x.co && x.tong ? x.tong : null, ...hc.map(h => x.co && x.tong ? (x.per[h] || 0) : null), ""];
      vals.forEach((v, i) => cell(ws, `${col(i + 1)}${r}`, v == null ? "" : v, { f: font(8.5, i === 5, i === 5 && M.req && x.tong && x.tong < M.req ? RED : i === 2 && !x.co ? "9CA3AF" : "1F2937", i === 2 && !x.co), fill: i === 2 && x.mua ? "E8F0FB" : bg }));
      H(ws, r, 15); r++;
    }
    const avg = k => { const a = M.co.map(k).filter(v => v != null); return a.length ? num1(a.reduce((s, v) => s + v, 0) / a.length) : ""; };
    box(ws, `A${r}:D${r}`, "Bình quân", { f: font(8.5, true, NAVY), fill: HEAD });
    [avg(x => x.bch), avg(x => x.tong), ...hc.map(h => avg(x => x.per[h] || 0))].forEach((v, i) => cell(ws, `${col(5 + i)}${r}`, v, { f: font(8.5, true, NAVY), fill: HEAD }));
    cell(ws, `${last}${r}`, `${M.co.length}/${nD} ngày`, { f: font(8.5, true, NAVY), fill: HEAD }); H(ws, r, 16); r++;
    note(ws, r, last, `Tổng CN = ${hc.join(" + ")} theo nhật ký từng ngày. Bình quân tính trên các ngày có thi công. Chữ đỏ ở cột Tổng CN: thấp hơn nhân lực yêu cầu. Dòng nền xám: Chủ nhật. Thời tiết và nhiệt độ theo nhật ký từng ngày (nhiệt độ app tự tra Open-Meteo khi lập nhật ký); ô nền xanh nhạt: ngày có mưa.`); r++;
    ws.pageSetup.printArea = `A1:${last}${r}`; ws.pageSetup.fitToHeight = 1;

    // ===== 3. Công tác thi công
    [ws, last, n] = setup("3. Công tác thi công", [5, 30, 8.2, 8.2, 7.4, 7.4, 7.4, 7.4, 7.4, 12.5, 26], "CÔNG TÁC THI CÔNG TRONG KỲ");
    r = 5; section(ws, r, last, "III.  BẢNG THỐNG KÊ CÔNG VIỆC THI CÔNG TRONG KỲ"); r += 2;
    const cnt = k => T.rows.filter(k).length;
    kpi(ws, r, [["A:B", "Công tác theo dõi", T.rows.length, "trong kỳ"], ["C:E", "Hoàn thành", cnt(x => x.st === "Hoàn thành"), "đạt 100%", GRN], ["F:G", "Đúng / vượt kế hoạch", cnt(x => /Đúng|Vượt/.test(x.st)), "đang thi công"],
      ["H:J", "Chậm so với KH", cnt(x => /Chậm/.test(x.st)), "kể cả chưa triển khai", RED], ["K:K", "Chưa đến hạn", cnt(x => x.st === "Chưa đến hạn"), "chưa triển khai, KH = 0%"]]);
    r += 4;
    const hd3 = ["TT", "Công việc thi công", "Bắt đầu\nKH", "Kết thúc\nKH", "Lũy kế\ntrước kỳ", "Thực hiện\nkỳ này", "Lũy kế\ncuối kỳ", M.asOf < M.m1 ? "% KH đến\n" + dm(M.asOf) : "% KH\ncuối kỳ", "Chênh\nlệch", "Trạng thái", "Ghi chú (theo file tiến độ)"];
    hd3.forEach((t, i) => cell(ws, `${col(i + 1)}${r}`, t, { f: font(8, true, NAVY), fill: HEAD })); H(ws, r, 26); r++;
    const RM = ["I", "II", "III", "IV", "V", "VI"];
    const tbl = (rowsX, render) => {
      hc.forEach((h, hi) => {
        const rs = rowsX.filter(x => x.hm === h); if (!rs.length) return;
        box(ws, `A${r}:${last}${r}`, `${RM[hi]}. ${M.hmName(h).toUpperCase()} (${h})`, { f: font(9, true, NAVY), fill: LAB, al: AL("left") }); H(ws, r, 17); r++;
        let g = null;
        for (const x of rs) {
          if (x.grp && x.grp !== g) { g = x.grp; cell(ws, `A${r}`, +(g.ma.split("-")[1] || 0) || "", { f: font(8.5, true, NAVY), fill: "F5F7FA" }); box(ws, `B${r}:${last}${r}`, g.ten, { f: font(8.5, true, NAVY), fill: "F5F7FA", al: AL("left") }); H(ws, r, 15); r++; }
          render(x); r++;
        }
      });
    };
    if (!T.has) { box(ws, `A${r}:${last}${r}`, "Chưa có file tiến độ.", { f: font(9, false, RED, true) }); r++; }
    tbl(T.rows, x => {
      const [fc, bg] = stC(x.c), y = x.b0 == null ? YEL : undefined;
      const v = [x.so, x.ten, short(x.bd), short(x.kt), x.b0 == null ? "" : pc1(x.b0), x.d == null ? "" : pc1(x.d), pc1(x.e1), pc1(x.k1), sg1(x.ch), x.st, x.ghi];
      v.forEach((t, i) => cell(ws, `${col(i + 1)}${r}`, t, { f: font(i === 10 ? 7.5 : 8.5, i === 6 || i === 9, i === 8 && x.ch < -0.0005 ? RED : i === 9 ? fc : i === 10 ? "5B6470" : "1F2937"), al: AL(i === 1 || i === 10 ? "left" : "center"), fill: i === 9 ? bg : (i === 4 || i === 5) ? y : i === 6 ? "E8EEF6" : undefined }));
      H(ws, r, Math.max(16, 11 * Math.max(lines(x.ten, 34), lines(x.ghi, 34)) + 4));
    });
    note(ws, r, last, "Lũy kế trước kỳ lấy từ lần đọc file tiến độ gần nhất trước ngày " + vnDate(M.m0) + "; ô vàng: chưa có số liệu đầu kỳ, cần nhập. Thực hiện kỳ này = Lũy kế cuối kỳ – Lũy kế trước kỳ. % KH cuối kỳ tính theo ngày làm việc. Chênh lệch = Lũy kế cuối kỳ – % KH. Trạng thái tự tính."); r++;
    ws.pageSetup.printArea = `A1:${last}${r}`; ws.pageSetup.fitToHeight = 0;

    // ===== 4. Nghiệm thu & HSE
    [ws, last, n] = setup("4. Nghiệm thu & HSE", [5, 10.5, 16, 16, 12, 8.5, 10, 12, 16], "NGHIỆM THU QA/QC VÀ AN TOÀN HSE");
    r = 5; section(ws, r, last, "IV.  CÔNG TÁC NGHIỆM THU QA/QC VÀ AN TOÀN HSE"); r += 2;
    const g4 = [["A:E", "Đợt nghiệm thu trong tháng", M.nt.length, "theo nhật ký"]];
    const g4c = hc.length === 2 ? [["F:F"], ["G:G"]] : hc.map(() => ["F:G"]);
    hc.slice(0, 2).forEach((h, i) => g4.push([g4c[i][0], h, M.nt.filter(x => x.hm === h).length, "đợt"]));
    g4.push(["H:I", "Đạt / Không đạt", "chờ nhập", "kết quả nghiệm thu"]);
    kpi(ws, r, g4); ws.getCell(`H${r + 1}`).fill = fill(YEL); r += 4;
    sub(ws, r, last, "1. Các công tác nghiệm thu công trường (QA/QC)"); r++;
    ["STT", "Ngày", "Nội dung nghiệm thu", null, null, "Hạng mục", "Kết quả", "Số biên bản", "Ghi chú"].forEach((t, i) => { if (t != null) cell(ws, `${col(i + 1)}${r}`, t, { f: font(8.5, true, NAVY), fill: HEAD }); });
    ws.mergeCells(`C${r}:E${r}`); H(ws, r, 18); r++;
    const ntRows = M.nt.length ? M.nt : [];
    ntRows.forEach((x, i) => {
      cell(ws, `A${r}`, i + 1); cell(ws, `B${r}`, vnDate(x.iso)); box(ws, `C${r}:E${r}`, x.nd, { f: font(8.5), al: AL("left") });
      cell(ws, `F${r}`, x.hm, { f: font(8.5, true, NAVY), fill: x.hm ? undefined : YEL }); cell(ws, `G${r}`, "", { fill: YEL }); cell(ws, `H${r}`, "", { fill: YEL }); cell(ws, `I${r}`, x.ghi, { f: font(7.5, false, "5B6470", true), al: AL("left") });
      H(ws, r, Math.max(16, 11 * lines(x.nd, 48) + 4)); r++;
    });
    for (let i = 0; i < (ntRows.length ? 2 : 3); i++) { cell(ws, `A${r}`, ""); cell(ws, `B${r}`, ""); box(ws, `C${r}:E${r}`, ""); for (const c of "FGHI") cell(ws, `${c}${r}`, ""); H(ws, r, 15); r++; }
    note(ws, r, last, "Lấy từ mục \"Nghiệm thu trong ngày\" của nhật ký (không tính kế hoạch nghiệm thu). Ô vàng: nhật ký chưa ghi kết quả nghiệm thu và số biên bản, cần nhập từ hồ sơ QA/QC."); r += 2;
    sub(ws, r, last, "2. Công tác an toàn lao động và vệ sinh môi trường (HSE)"); r++;
    [["A:B", "Nội dung"], ["C:E", "Ghi nhận trong tháng"], ["F:F", "Đánh giá"], ["G:H", "Sự cố / vi phạm"], ["I:I", "Biện pháp, nhắc nhở"]].forEach(([g, t]) => box(ws, `${g.split(":")[0]}${r}:${g.split(":")[1]}${r}`, t, { f: font(8.5, true, NAVY), fill: HEAD })); H(ws, r, 18); r++;
    const hse = [["An toàn lao động", M.badA.length ? "Có ngày chưa tốt: " + M.badA.map(x => dm(x.iso)).join(", ") : "Theo nhật ký: đảm bảo yêu cầu", M.badA.length ? "Chưa đảm bảo" : "Đảm bảo", !M.badA.length],
      ["Vệ sinh môi trường", M.badV.length ? "Có ngày chưa tốt: " + M.badV.map(x => dm(x.iso)).join(", ") : "Theo nhật ký: đảm bảo yêu cầu", M.badV.length ? "Chưa đảm bảo" : "Đảm bảo", !M.badV.length],
      ["Huấn luyện ATLĐ", null, null, false], ["Bảo hộ lao động", null, null, false]];
    for (const [a, b, c, ok] of hse) {
      box(ws, `A${r}:B${r}`, a, { f: font(8.5, true, NAVY), fill: LAB, al: AL("left") }); box(ws, `C${r}:E${r}`, b || "", { f: font(8.5), al: AL("left"), fill: b == null ? YEL : undefined });
      cell(ws, `F${r}`, c || "", { f: font(8.5, true, ok ? GRN : RED), fill: c == null ? YEL : ok ? GRNBG : REDBG }); box(ws, `G${r}:H${r}`, "", { fill: YEL }); cell(ws, `I${r}`, ""); H(ws, r, 18); r++;
    }
    ws.pageSetup.printArea = `A1:${last}${r}`; ws.pageSetup.fitToHeight = 1;

    // ===== 5. Kế hoạch tháng tới
    [ws, last, n] = setup("5. Kế hoạch tháng tới", [5, 34, 8.2, 8.2, 8.2, 8.2, 14, 22], "KẾ HOẠCH THÁNG TỚI");
    r = 5; section(ws, r, last, "V.  CÔNG VIỆC KỲ KẾ TIẾP (TIẾP TỤC VÀ MỚI)"); r++;
    sub(ws, r, last, `Từ ${vnDate(M.n0)} đến ${vnDate(M.n1)}`); r++;
    const nc = k => T.next.filter(x => x.loai === k).length;
    kpi(ws, r, [["A:B", "Công tác trong kế hoạch", T.next.length, "tháng tới"], ["C:D", "Tiếp tục", nc("Tiếp tục"), "đang thi công dở"], ["E:F", "Quá hạn, chưa triển khai", nc("Quá hạn – chưa TK"), "đã quá ngày bắt đầu KH", RED], ["G:H", "Bắt đầu mới", nc("Bắt đầu mới"), "bắt đầu trong tháng tới"]]);
    r += 4;
    ["TT", "Hạng mục / công việc triển khai", "Bắt đầu\nKH", "Kết thúc\nKH", "Lũy kế\nhiện tại", "Mục tiêu\nlũy kế", "Phân loại", "Biện pháp / người phụ trách"].forEach((t, i) => cell(ws, `${col(i + 1)}${r}`, t, { f: font(8, true, NAVY), fill: HEAD })); H(ws, r, 26); r++;
    if (!T.has) { box(ws, `A${r}:${last}${r}`, "Chưa có file tiến độ.", { f: font(9, false, RED, true) }); r++; }
    tbl(T.next, x => {
      const [fc, bg] = x.loai === "Tiếp tục" ? ["1D4ED8", "E0EAFB"] : x.loai === "Bắt đầu mới" ? ["374151", GRAYBG] : [RED, REDBG];
      [x.so, x.ten, short(x.bd), short(x.kt), pc1(x.now), pc1(x.goal), x.loai, ""].forEach((t, i) => cell(ws, `${col(i + 1)}${r}`, t, { f: font(8.5, i === 5 || i === 6, i === 6 ? fc : "1F2937"), al: AL(i === 1 ? "left" : "center"), fill: i === 6 ? bg : i === 5 ? "E8EEF6" : undefined }));
      H(ws, r, Math.max(16, 11 * lines(x.ten, 40) + 4));
    });
    note(ws, r, last, `Lũy kế hiện tại theo file tiến độ${M.P ? " (" + M.P.at + ")" : ""}. Mục tiêu lũy kế = % kế hoạch lũy kế đến ${vnDate(M.n1)}. Phân loại tự tính. Cột Biện pháp / người phụ trách để trống cho người lập điền.`); r++;
    ws.pageSetup.printArea = `A1:${last}${r}`; ws.pageSetup.fitToHeight = 0;

    // ===== 6. Nhận xét & kiến nghị
    [ws, last, n] = setup("6. Nhận xét & kiến nghị", [5, 30, 10, 10, 10, 10, 14, 10, 12], "NHẬN XÉT VÀ KIẾN NGHỊ");
    r = 5; section(ws, r, last, "VI.  ĐÁNH GIÁ, NHẬN XÉT VÀ KIẾN NGHỊ"); r += 2;
    sub(ws, r, last, "1. Đánh giá tiến độ và nhân lực"); r++;
    [["A:B", "Chỉ tiêu"], ["C:C", "Thực tế"], ["D:D", "Yêu cầu / KH"], ["E:E", "Chênh lệch"], ["F:I", "Đánh giá"]].forEach(([g, t]) => box(ws, `${g.split(":")[0]}${r}:${g.split(":")[1]}${r}`, t, { f: font(8.5, true, NAVY), fill: HEAD })); H(ws, r, 18); r++;
    const kyTT = T.tt0 != null && T.tt1 != null ? T.tt1 - T.tt0 : null, kyKH = T.has ? T.kh1 - T.kh0 : null;
    const lkCN = parseFloat(String(mo.lkCN).replace(",", ".")) || null, duBao = parseFloat(String(mo.duBao).replace(",", ".")) || null, chamThem = parseFloat(String(mo.chamThem).replace(",", ".")) || null;
    const ev = [
      ["Tiến độ lũy kế cuối kỳ (%)", pc1(T.tt1), pc1(T.kh1), chL == null ? "" : sg1(chL), chL == null ? "Chưa có file tiến độ" : chL < -0.0005 ? `Chậm hơn kế hoạch ${(-chL * 100).toFixed(1)}%` : "Đạt kế hoạch", chL != null && chL < -0.0005, false],
      ["Khối lượng thực hiện trong tháng (%)", kyTT == null ? "" : pc1(kyTT), kyKH == null ? "" : pc1(kyKH), kyTT == null || kyKH == null ? "" : sg1(kyTT - kyKH), kyTT == null ? "Chưa có số liệu đầu kỳ" : kyTT + 0.0005 >= kyKH ? "Đạt KH tháng" : "Thấp hơn KH tháng", kyTT != null && kyTT + 0.0005 < kyKH, kyTT == null],
      ["Công nhân bình quân tháng (người/ngày)", num1(M.cnBQ), M.req == null ? "" : num1(M.req), ss == null ? "" : (ss >= 0 ? "+" : "") + num1(ss), ss == null ? "Nhập nhân lực yêu cầu" : ss < 0 ? `Thấp hơn yêu cầu ${num1(-ss)} người/ngày` : "Đảm bảo yêu cầu", ss != null && ss < 0, false, M.req == null],
      ["Công nhân bình quân lũy kế từ khởi công (người/ngày)", lkCN == null ? "" : lkCN, M.req == null ? "" : num1(M.req), lkCN != null && M.req != null ? (lkCN - M.req >= 0 ? "+" : "") + num1(lkCN - M.req) : "", lkCN == null ? "Nhập tay" : lkCN < M.req ? `Thấp hơn yêu cầu ${num1(M.req - lkCN)} người/ngày` : "Đảm bảo yêu cầu", lkCN != null && M.req != null && lkCN < M.req, lkCN == null],
      ["Dự báo thời gian thi công kéo dài (ngày)", duBao == null ? "" : duBao, "", "", "Chưa có công thức dự báo, nhập tay", false, duBao == null],
      ["Chậm thêm so với sau gia hạn (ngày)", chamThem == null ? "" : chamThem, "", "", "Chưa có công thức dự báo, nhập tay", false, chamThem == null]];
    for (const [a, b, c, d, e, bad, yel, yelD] of ev) {
      box(ws, `A${r}:B${r}`, a, { f: font(8.5, true, NAVY), fill: LAB, al: AL("left") }); cell(ws, `C${r}`, b, { f: font(9.5, true, NAVY), fill: yel ? YEL : undefined }); cell(ws, `D${r}`, c, { fill: yelD ? YEL : undefined });
      cell(ws, `E${r}`, d, { f: font(9, true, bad ? RED : "1F2937") }); box(ws, `F${r}:I${r}`, e, { f: font(8.5, bad, bad ? RED : /nhập tay|Nhập/.test(e) ? "6B7280" : "1F2937", /nhập tay|Nhập/.test(e)), al: AL("left") }); H(ws, r, 22); r++;
    }
    r++;
    const warn = [];
    if (chL != null && chL < -0.0005) warn.push(`Lũy kế đến ${vnDate(T.late || M.m1)} đạt ${pc1(T.tt1)}, chậm ${(-chL * 100).toFixed(1)}% so với kế hoạch ${pc1(T.kh1)}.`);
    const slow = T.rows.filter(x => /Chậm/.test(x.st)); if (slow.length) warn.push(`${slow.length} công tác chậm, gồm: ` + slow.slice(0, 5).map(x => `${x.ma} ${x.ten.charAt(0).toLowerCase() + x.ten.slice(1)} (${pc1(x.e1)}/${pc1(x.k1)})`).join("; ") + (slow.length > 5 ? "; …" : "") + ".");
    if (ss != null && ss < 0) warn.push(`Công nhân bình quân tháng ${num1(M.cnBQ)} người/ngày, thấp hơn yêu cầu ${num1(M.req)}. Nếu không tăng nhân lực, các công tác sẽ tiếp tục chậm.`);
    if (!warn.length) warn.push(T.has ? "Tiến độ và nhân lực trong tháng đạt yêu cầu." : "Chưa đủ số liệu tiến độ để đánh giá.");
    box(ws, `A${r}:${last}${r}`, "Cảnh báo tổng thể", { f: font(9, true, RED), fill: REDBG, al: AL("left"), border: false }); H(ws, r, 17); r++;
    box(ws, `A${r}:${last}${r}`, warn.join(" "), { f: font(8.5), al: AL("left"), border: false });
    ws.getCell(`A${r}`).border = { left: { style: "thick", color: { argb: "FF" + RED } }, bottom: thin }; H(ws, r, Math.max(30, 12 * lines(warn.join(" "), 120) + 8)); r += 2;
    sub(ws, r, last, "2. Giải pháp và kiến nghị"); r++;
    [["A:A", "TT"], ["B:F", "Nội dung kiến nghị"], ["G:G", "Đơn vị thực hiện"], ["H:H", "Thời hạn"], ["I:I", "Tình trạng"]].forEach(([g, t]) => box(ws, `${g.split(":")[0]}${r}:${g.split(":")[1]}${r}`, t, { f: font(8.5, true, NAVY), fill: HEAD })); H(ws, r, 24); r++;
    const kn = [];
    if (ss != null && ss < 0 || (chL != null && chL < -0.0005)) kn.push("Tăng công nhân, tổ chức tăng ca (làm đêm, làm thêm giờ cuối tuần) cho các hạng mục trọng điểm.");
    if (chL != null && chL < -0.0005) kn.push("Chuyển một số công việc vốn làm nối tiếp nhau sang làm song song (nếu được).", "Lập lại tiến độ chi tiết cho thời gian còn lại và yêu cầu tổ đội, nhà thầu cam kết thực hiện.", "Tăng cường thêm máy móc, thiết bị thi công.");
    for (const x of M.days) if (x.d && x.d.y_kien && x.d.y_kien.b) kn.push(`(${dm(x.iso)}) ${x.d.y_kien.b}`);
    while (kn.length < 3) kn.push("");
    kn.slice(0, 10).forEach((t, i) => { cell(ws, `A${r}`, i + 1); box(ws, `B${r}:F${r}`, t, { f: font(8.5), al: AL("left") }); for (const c of "GHI") cell(ws, `${c}${r}`, "", { fill: YEL }); H(ws, r, Math.max(18, 11 * lines(t, 80) + 6)); r++; });
    note(ws, r, last, "Ô vàng: đơn vị thực hiện, thời hạn, tình trạng do người lập điền khi phát hành."); r += 2;
    box(ws, `A${r}:D${r}`, "NGƯỜI BÁO CÁO", { f: font(9, true, NAVY), fill: HEAD }); box(ws, `F${r}:I${r}`, "BAN QUẢN LÝ DỰ ÁN", { f: font(9, true, NAVY), fill: HEAD }); r++;
    box(ws, `A${r}:D${r}`, "(Ký, ghi rõ họ tên)", { f: font(7.5, false, "6B7280", true), al: AL("center", "top") }); box(ws, `F${r}:I${r}`, "(Ký, ghi rõ họ tên)", { f: font(7.5, false, "6B7280", true), al: AL("center", "top") }); H(ws, r, 60); r++;
    box(ws, `A${r}:D${r}`, reporter, { f: font(9.5, true, NAVY) }); box(ws, `F${r}:I${r}`, "", {}); H(ws, r, 20);
    ws.pageSetup.printArea = `A1:${last}${r}`; ws.pageSetup.fitToHeight = 1;
    return wb;
  }

  async function makeMonthly(ym) {
    const P = await LIB.kvGet("tiendo");
    const M = await collect(ym, P);
    const wb = build(M); const buf = await wb.xlsx.writeBuffer();
    return { buf, name: `Bao-cao-thang_${ym.slice(5)}-${ym.slice(0, 4)}.xlsx`, M };
  }
  window.NKM = { collect, makeMonthly, tdAuto };

  // ---- giao diện tab Báo cáo tháng
  const tabM = el("button", null, "Báo cáo tháng"); tabM.id = "tabMonth"; tabM.setAttribute("role", "tab");
  $("tabWeek").after(tabM); if (D) { $("tabProj").hidden = true; $("tabProj").style.display = "none"; }
  const sec = document.createElement("section"); sec.id = "month"; sec.className = "proj"; sec.hidden = true;
  sec.innerHTML = `<div class="pjcard"><h4>Chọn tháng</h4>
    <div class="wkbar"><button id="moPrev" type="button" aria-label="Tháng trước">‹</button><div><b id="moTitle">Tháng</b><small id="moRange"></small></div><button id="moNext" type="button" aria-label="Tháng sau">›</button></div>
    <p class="pjnote" id="moDiary"></p></div>
  <div class="pjcard"><h4>File tiến độ · dùng chung với báo cáo tuần</h4><div class="tdinfo" id="moTd"></div>
    <div class="wkrow"><button class="pjadd" id="moTdDrive" type="button"${D ? "" : " hidden"}>Đọc lại từ Google Drive</button><button class="pjadd" id="moTdPick" type="button">Nhập file tiến độ (.xlsx)</button></div></div>
  <div class="pjcard"><h4>Số liệu nhập tay (ô vàng trong báo cáo)</h4>
    <div class="pj2"><label>Nhân lực yêu cầu (người/ngày)<input id="mo_yeuCau" inputmode="decimal"></label><label>CN bình quân lũy kế từ khởi công<input id="mo_lkCN" inputmode="decimal"></label></div>
    <div class="pj2"><label>Dự báo thi công kéo dài (ngày)<input id="mo_duBao" inputmode="decimal"></label><label>Chậm thêm sau gia hạn (ngày)<input id="mo_chamThem" inputmode="decimal"></label></div>
    <div class="pj2"><label>Giai đoạn<input id="mo_giaiDoan" placeholder="VD: GĐ1 – Xây dựng thô"></label><label>Người lập<input id="mo_nguoiLap"></label></div>
    <label>Địa điểm<input id="mo_diaDiem" placeholder="Thôn…, xã…, tỉnh…"></label></div>
  <button class="btn wkgo" id="moGo" type="button">Xuất báo cáo tháng</button>
  <p class="pjnote">Báo cáo gồm 6 trang theo mẫu: Tổng quan, Nhân lực và thời tiết, Công tác thi công, Nghiệm thu và HSE, Kế hoạch tháng tới, Nhận xét và kiến nghị. ${D ? "Nhật ký đọc từ thư mục nhật ký trên máy." : "Nhật ký lấy từ các file nhật ký app đã xuất hoặc đã nhập ở tab Báo cáo tuần."} Ô vàng trong file là chỗ cần nhập thêm.</p>`;
  $("week").after(sec);
  const t0 = new Date(); let moYM = t0.getDate() <= 7 ? addM(`${t0.getFullYear()}-${pad(t0.getMonth() + 1)}`, -1) : `${t0.getFullYear()}-${pad(t0.getMonth() + 1)}`;
  const FIELDS = ["yeuCau", "lkCN", "duBao", "chamThem", "giaiDoan", "nguoiLap", "diaDiem"];
  function moFill() { const o = MO(); if (!o.nguoiLap) o.nguoiLap = PJget().reporter || ""; for (const k of FIELDS) $("mo_" + k).value = o[k] || ""; }
  for (const k of FIELDS) $("mo_" + k).addEventListener("change", () => { const o = MO(); o[k] = $("mo_" + k).value.trim(); MOsave(o); });
  async function moShow() {
    $("moTitle").textContent = `Tháng ${moYM.slice(5)}/${moYM.slice(0, 4)}`; $("moRange").textContent = `${dm(moYM + "-01")} – ${vnDate(monthEnd(moYM))}`;
    const have = [], miss = [];
    for (let t = moYM + "-01"; t <= monthEnd(moYM); t = addD(t, 1)) { if (t > todayISO()) break; ((await LIB.get(t)) ? have : miss).push(t); }
    $("moDiary").textContent = `Có nhật ký ${have.length} ngày` + (miss.length ? `; chưa có: ${miss.slice(0, 12).map(dm).join(", ")}${miss.length > 12 ? "…" : ""}.` : ".");
    const P = await LIB.kvGet("tiendo"), box = $("moTd"); box.textContent = "";
    if (!P) box.append(D ? "Chưa có file tiến độ. Bấm “Đọc lại từ Google Drive” (cần chọn file trong ⚙) hoặc nhập file từ máy." : "Chưa có file tiến độ. Bấm “Nhập file tiến độ (.xlsx)” để chọn file trên điện thoại.");
    else box.append(el("b", null, "📊 " + P.name), el("br"), el("small", null, `${P.rows.filter(r => !r.top && !r.nhom).length} công tác · ${P.auto ? "đọc từ Google Drive, file lưu lúc" : "nhập lúc"} ${P.at}`));
  }
  const st0 = setTab;
  setTab = t => {
    if (t !== "month") { sec.hidden = true; tabM.classList.remove("on"); tabM.setAttribute("aria-selected", "false"); return st0(t); }
    for (const b of ["tabLog", "tabWeek", "tabProj"]) { $(b).classList.remove("on"); $(b).setAttribute("aria-selected", "false"); }
    tabM.classList.add("on"); tabM.setAttribute("aria-selected", "true");
    $("proj").hidden = true; $("week").hidden = true; sec.hidden = false; document.querySelector(".app").classList.add("pjmode");
    moFill(); moShow(); sec.scrollTop = 0;
    tdAuto(false).then(ch => { if (ch) moShow(); });
  };
  window.PJtab = setTab;
  tabM.onclick = () => setTab("month");
  $("moPrev").onclick = () => { moYM = addM(moYM, -1); moShow(); };
  $("moNext").onclick = () => { moYM = addM(moYM, 1); moShow(); };
  $("moTdDrive").onclick = async () => { const c = await D.getCfg(); if (!c.tdFile) { toast("Chưa chọn file tiến độ trên Google Drive. Bấm ⚙ để chọn.", 5000); return; } const ch = await tdAuto(false); if (!ch) toast("File tiến độ trên Drive chưa đổi so với lần đọc trước."); moShow(); };
  $("moTdPick").onclick = () => { window._tdWait = () => moShow(); $("tdFile").click(); };
  let moBusy = false;
  $("moGo").onclick = async () => {
    if (moBusy) return; moBusy = true; const b = $("moGo"); b.disabled = true; b.textContent = "Đang lập báo cáo tháng…";
    try {
      if (window.nkdSyncLib) await nkdSyncLib(false);
      await tdAuto(true);
      const r = await makeMonthly(moYM);
      if (!D) { // điện thoại: file báo cáo thành tin trong chat (chuyển tiếp, tải về, xem nhanh như nhật ký)
        const blob = new Blob([r.buf], { type: XLSX }), id = "f" + Date.now() + Math.random().toString(36).slice(2, 6);
        files[id] = blob; await idbPut(id, { file: blob });
        setTab("log"); push({ id, role: "bot", kind: "file", name: r.name, size: blob.size, photos: 0, weekly: true, monthly: true });
        toast("Đã lập báo cáo tháng " + moYM.slice(5) + "/" + moYM.slice(0, 4) + ".", 4000);
        return;
      }
      const p = await D.saveReport(r.name, r.buf);
      if (p) { toast("Đã lưu báo cáo tháng: " + p, 6000); const err = await D.openPath(p); if (err) toast("Không mở được bằng Excel: " + err, 6000); }
      else toast("Chưa lưu báo cáo tháng.");
    } catch (e) { toast("Không lập được báo cáo tháng: " + (e && e.message || "lỗi"), 8000); console.error(e); }
    finally { moBusy = false; b.disabled = false; b.textContent = "Xuất báo cáo tháng"; }
  };
})();
