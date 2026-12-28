// Hồ sơ công trình: loại hồ sơ, vòng đời công tác, phần còn thiếu, lịch sử và biên bản nháp. Không đụng giao diện nên thử được bằng node.
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(require("./engine.js"), require("fflate")); else root.HoSo = f(root.Engine, root.T3); })(this, function (E, { zipSync: zip, unzipSync: unzip }) {
  const N207 = "Nghị định 207/2026/NĐ-CP", N210 = "Nghị định 210/2026/NĐ-CP";
  const GROUPS = { 1: "Pháp lý và chuẩn bị", 2: "Hiện trường và vật liệu đầu vào", 3: "Nghiệm thu và hoàn công", 4: "Thanh toán và quyết toán" };
  const STEPS = ["Pháp lý, bàn giao mặt bằng", "Vật liệu, thí nghiệm", "Thi công", "Nghiệm thu công việc", "Nghiệm thu giai đoạn", "Thanh toán theo kỳ", "Nghiệm thu hoàn thành, hoàn công", "Quyết toán, bảo hành, thanh lý"];
  // hm: hồ sơ chung của hạng mục; must: bắt buộc phải có ở bước đó; money: có ô giá trị; iss: việc phải xử lý đến khi được duyệt
  const T = (g, step, name, o) => Object.assign({ g, step, name }, o);
  const TYPES = {
    "PL-HD": T(1, 0, "Hợp đồng thi công và phụ lục hợp đồng", { hm: 1, must: 1, money: 1, basis: N210 }),
    "PL-BL": T(1, 0, "Bảo lãnh thực hiện hợp đồng, bảo lãnh tạm ứng", { hm: 1, money: 1, basis: N210 }),
    "PL-TK": T(1, 0, "Quyết định phê duyệt thiết kế, dự toán", { hm: 1, must: 1, basis: N207 + ", Phụ lục VII" }),
    "PL-BG": T(1, 0, "Biên bản bàn giao mặt bằng, mốc giới", { hm: 1, must: 1 }),
    "PL-KC": T(1, 0, "Thông báo khởi công", { hm: 1 }),
    "PL-NL": T(1, 0, "Năng lực nhân sự, kiểm định thiết bị", { hm: 1, must: 1, basis: N207 + ", Phụ lục VII" }),
    "PL-BP": T(1, 0, "Biện pháp thi công, kế hoạch kiểm tra chất lượng được duyệt", { hm: 1, must: 1 }),
    "PL-AT": T(1, 0, "Kế hoạch an toàn lao động, vệ sinh môi trường", { hm: 1, must: 1 }),
    "HT-VL": T(2, 1, "Biên bản nghiệm thu vật liệu đầu vào (kèm CO, CQ)", { must: 1, basis: N207 + ", Điều 14" }),
    "HT-TN": T(2, 1, "Biên bản lấy mẫu, kết quả thí nghiệm", { must: 1, basis: N207 + ", Phụ lục VII" }),
    "HT-KT": T(2, 2, "Biên bản kiểm tra trước khi thi công", {}),
    "HT-VM": T(2, 2, "Biên bản hiện trường, xử lý vướng mắc", { iss: 1 }),
    "HT-PS": T(2, 2, "Xác nhận khối lượng phát sinh", { iss: 1, money: 1, basis: N210 + ", Điều 22 đến 25" }),
    "HT-TK": T(2, 2, "Thay đổi thiết kế", { iss: 1, basis: N207 + ", Điều 21 và Phụ lục VII" }),
    "HT-SC": T(2, 2, "Biên bản sự cố, an toàn, tạm dừng thi công", { iss: 1, basis: N207 + ", Điều 16 và 20" }),
    "HT-LOI": T(2, 2, "Lỗi hiện trường cần khắc phục", { iss: 1, due: 1 }),
    "HT-QD": T(2, 2, "Quyết định xử lý tiến độ", { iss: 1, due: 1 }),
    "HT-AN": T(2, 2, "Hình ảnh hiện trường", {}),
    "NT-YC": T(3, 3, "Phiếu yêu cầu nghiệm thu công việc", {}),
    "NT-CV": T(3, 3, "Biên bản nghiệm thu công việc xây dựng", { must: 1, basis: N207 + ", Điều 22" }),
    "NT-GD": T(3, 4, "Biên bản nghiệm thu giai đoạn, bộ phận công trình", { basis: N207 + ", Điều 23" }),
    "NT-CT": T(3, 6, "Biên bản nghiệm thu chạy thử thiết bị", {}),
    "NT-HC": T(3, 6, "Bản vẽ hoàn công", { basis: N207 + ", Phụ lục II" }),
    "NT-HT": T(3, 6, "Biên bản nghiệm thu hoàn thành đưa vào sử dụng", { hm: 1, basis: N207 + ", Điều 24" }),
    "NT-TT": T(3, 6, "Danh mục tồn tại cần khắc phục", { iss: 1, basis: N207 + ", Điều 24" }),
    "NT-VH": T(3, 6, "Quy trình vận hành, bảo trì", { hm: 1, basis: N207 + ", Điều 34 và Phụ lục VII" }),
    "TC-TU": T(4, 5, "Hồ sơ tạm ứng", { hm: 1, money: 1, basis: N210 + ", Điều 12" }),
    "TC-KL": T(4, 5, "Biên bản nghiệm thu khối lượng làm căn cứ thanh toán", { money: 1, basis: N210 + ", Điều 29" }),
    "TC-TT": T(4, 5, "Đề nghị thanh toán khối lượng hoàn thành", { money: 1, basis: N210 + ", Điều 28 và 29" }),
    "TC-HD": T(4, 5, "Hóa đơn GTGT", { hm: 1, money: 1 }),
    "QT-DG": T(4, 7, "Hồ sơ điều chỉnh giá", { hm: 1, money: 1, basis: N210 + ", Điều 22 đến 25" }),
    "QT-QT": T(4, 7, "Bảng quyết toán hợp đồng", { hm: 1, money: 1, basis: N210 + ", Điều 30" }),
    "QT-CN": T(4, 7, "Đối chiếu công nợ, xác nhận khối lượng cuối cùng", { hm: 1, money: 1 }),
    "QT-BH": T(4, 7, "Bảo lãnh bảo hành, xác nhận hết bảo hành", { hm: 1, money: 1, basis: N207 + ", Điều 32 và 33" }),
    "QT-TL": T(4, 7, "Biên bản thanh lý hợp đồng", { hm: 1, basis: N210 + ", Điều 31" }),
    "KHAC": T(2, 2, "Hồ sơ khác", {})
  };
  const STATUS = { lap: "Đang lập", cho: "Chờ ký, chờ duyệt", dat: "Đã ký, đã duyệt", khong: "Không đạt, bị bác" };
  const ST2 = { "HT-LOI": { lap: "Chờ khắc phục", cho: "Đã sửa, chờ kiểm tra", dat: "Đã kiểm tra, đóng lỗi", khong: "Kiểm tra chưa đạt" }, "HT-QD": { lap: "Đang bàn", cho: "Đã chốt, đang làm", dat: "Đã làm xong", khong: "Không áp dụng" } };
  const stx = (type, st) => (ST2[type] || STATUS)[st];
  // việc còn treo: lỗi kiểm tra chưa đạt vẫn là lỗi đang mở, các loại khác bị bác thì thôi
  const open = r => TYPES[r.type].iss && r.st !== "dat" && (r.st !== "khong" || r.type === "HT-LOI");
  const vn = d => d ? E.vn(d) : "", ok = r => r.st === "dat", day = r => E.toDay(r.date) || 0;

  // ---------- phạm vi: hồ sơ không ghi công tác là của cả hạng mục; không ghi cấu kiện là của mọi cấu kiện thuộc công tác đó ----------
  const covers = (r, code, el) => r.codes.includes(code) && (!el || !r.els.length || r.els.includes(el));
  const inScope = (recs, codes, el) => recs.filter(r => codes.some(c => covers(r, c, el)));
  const common = recs => recs.filter(r => !r.codes.length);
  const elsOf = (model, code) => model.elements.filter(e => e.stages.includes(code) || (e.finish || []).includes(code)).map(e => e.id);
  // có hồ sơ loại type đã ký cho công tác: hoặc cho cả công tác, hoặc gộp lại đủ mọi cấu kiện của nó
  function has(recs, type, code, els, el) {
    const L = recs.filter(r => r.type === type && ok(r) && covers(r, code, el)); if (!L.length) return false; if (el || L.some(r => !r.els.length)) return true;
    const s = new Set(L.flatMap(r => r.els)); return els.length > 0 && els.every(x => s.has(x));
  }
  // ---------- khối lượng: thiết kế và thực hiện nhập theo công tác (db.vol), nghiệm thu và thanh toán lấy từ hồ sơ đã ký ----------
  const KL = { "NT-CV": "nghiệm thu", "TC-KL": "đề nghị thanh toán", "TC-TT": "thanh toán", "HT-PS": "phát sinh", "HT-TK": "tăng, giảm do đổi thiết kế (bỏ trống nếu đã nhập ở phát sinh)" };
  const qty = x => (Math.round(x * 100) / 100).toLocaleString("vi-VN"), qnum = s => { s = String(s == null ? "" : s).replace(/\s/g, ""); if (!s) return null; if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); const v = +s; return isFinite(v) ? v : null; };
  function vol(db, code) {
    const v = (db.vol || {})[code]; if (!v || !v.u) return null; const s = k => { const L = db.recs.filter(r => r.type === k && ok(r) && r.kl && r.kl[code] != null); return L.length ? L.reduce((a, r) => a + r.kl[code], 0) : null; };
    const adj = (s("HT-PS") || 0) + (s("HT-TK") || 0), th = (v.th || []).length ? v.th.reduce((a, x) => a + x.q, 0) : null; return { u: v.u, est: !!v.est, tk: v.tk, adj, goc: v.tk == null ? null : v.tk + adj, th, nt: s("NT-CV"), tt: s("TC-TT") };
  }
  // ước tính từ khối 3D, chỉ cho bê tông và xây, chỉ khi cấu kiện là khối đứng hoặc khối phẳng
  const area = p => Math.abs(p.reduce((a, q, i) => { const n = p[(i + 1) % p.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0)) / 2;
  function estimate(model, t) {
    const wall = /^xây (tường|gạch(?! thế))/.test(nm(t)), L = model.elements.filter(e => e.stages.includes(t.code) && (wall ? e.type === "tuong" : ["san", "cot", "be"].includes(e.type))); if (!(wall || concrete(t)) || /lót/.test(E.nfc(t.name).toLowerCase()) || !L.length || L.some(e => !e.geo || e.geo.some(g => g.k !== "ex" && g.k !== "dung"))) return null;
    return { u: "m³", tk: Math.round(L.reduce((a, e) => a + e.geo.reduce((b, g) => b + (area(g.o) - (g.h || []).reduce((c, x) => c + area(x), 0)) * (g.k === "dung" ? g.t : g.z1 - g.z0), 0), 0) * 10) / 10 };
  }
  // nghiệm thu một phần: mọi biên bản đều ghi khối lượng mà cộng lại chưa đủ thì công tác chưa coi là nghiệm thu xong
  function partly(db, code) { const v = vol(db, code), L = db.recs.filter(r => r.type === "NT-CV" && ok(r) && r.codes.includes(code)); return v && !v.est && v.goc && L.length && L.every(r => r.kl && r.kl[code] != null) && v.nt < v.goc * .995 ? v : null; }
  const nm = t => E.nfc(t.name + " " + t.label).toLowerCase();
  function needs(t) { // hồ sơ đầu vào theo loại công tác
    const s = nm(t), L = [], conc = /đổ bê tông|đổ bt/.test(s) && !/^đổ lót/.test(s); if (!/^(đào|định vị|lấp|san|bàn giao|ban mặt|tháo|vệ sinh|dọn)/.test(s) || conc) L.push("HT-VL"); if (conc || /cốt thép|thép hình|kèo|đầm chặt|cọc|chống thấm/.test(s)) L.push("HT-TN"); L.push("NT-CV"); return L;
  }
  const concrete = t => /đổ bê tông|đổ bt/.test(nm(t));
  const hidden = t => /cốt thép|lót|chống thấm|móng|đi ống|đi dây|âm tường|cọc/.test(nm(t)); // bị che khuất sau khi làm bước tiếp theo
  const skipped = (db, code, type) => ((db.skip || {})[code] || []).includes(type);

  // Trạng thái 8 bước của một công tác. p: % thực tế tại ngày đang xem
  function steps(db, t, p, els, el) {
    const R = db.recs, need = needs(t).filter(k => !skipped(db, t.code, k)), miss = need.filter(k => !has(R, k, t.code, els, el) || (k === "NT-CV" && !el && partly(db, t.code))), C = common(R), mustHm = Object.keys(TYPES).filter(k => TYPES[k].hm && TYPES[k].must && !skipped(db, "*", k)), missHm = mustHm.filter(k => !C.some(r => r.type === k && ok(r)));
    const inS = k => R.some(r => r.type === k && ok(r) && (covers(r, t.code, el) || !r.codes.length)), any = i => R.some(r => TYPES[r.type].step === i && (covers(r, t.code, el) || !r.codes.length)), st = (d, due, i) => d ? "done" : due ? "miss" : any(i) ? "part" : "wait";
    const m2 = miss.filter(k => TYPES[k].step === 1);
    return [
      { k: st(!missHm.length, p > 0, 0), miss: missHm }, { k: st(!m2.length, p > 0, 1), miss: m2 }, { k: p >= .9995 ? "done" : p > 0 ? "part" : "wait", miss: [], text: E.pct(p) },
      { k: skipped(db, t.code, "NT-CV") ? "done" : st(!miss.includes("NT-CV"), p >= .9995, 3), miss: miss.filter(k => k === "NT-CV") }, { k: st(inS("NT-GD"), false, 4), miss: [] }, { k: st(inS("TC-TT"), false, 5), miss: [] },
      { k: st(inS("NT-HT") && inS("NT-HC"), false, 6), miss: [] }, { k: st(inS("QT-QT") && inS("QT-TL"), false, 7), miss: [] }
    ].map((x, i) => Object.assign(x, { name: STEPS[i] }));
  }
  const accepted = (db, model, t, el) => skipped(db, t.code, "NT-CV") || (has(db.recs, "NT-CV", t.code, elsOf(model, t.code), el) && (!!el || !partly(db, t.code)));

  // Việc hồ sơ cần xử lý. act(t): % thực tế
  function check(db, model, tasks, act, now) {
    const A = [], by = new Map(tasks.map(t => [t.code, t])), add = (lv, kind, title, text, o) => A.push(Object.assign({ lv, kind, title, text }, o));
    for (const t of tasks) {
      const p = act(t), v = vol(db, t.code), q = x => qty(x) + " " + v.u; if (v) {
        if (v.th != null && v.nt > v.th * 1.005) add(3, "kl", t.label, `Nghiệm thu ${q(v.nt)} nhưng mới ghi thực hiện ${q(v.th)}.`, { code: t.code, kl: 1 });
        if (v.tt != null && v.tt > (v.nt || 0) * 1.005) add(3, "kl", t.label, `Đã thanh toán ${q(v.tt)} nhưng mới nghiệm thu ${q(v.nt || 0)}.`, { code: t.code, kl: 1 });
        if (v.goc && !v.est && v.th > v.goc * 1.02) add(2, "kl", t.label, `Thực hiện ${q(v.th)}, vượt thiết kế ${q(v.goc)}. Cần biên bản xác nhận phát sinh hoặc kiểm tra lại số.`, { code: t.code, kl: 1 });
        else if (v.goc && !v.est && v.th != null && Math.abs(Math.min(1, v.th / v.goc) - p) >= .05) add(2, "kl", t.label, `File tiến độ ghi ${E.pct(p)}, nhưng khối lượng mới đạt ${E.pct(v.th / v.goc)} (${qty(v.th)}/${q(v.goc)}). Cần kiểm tra lại số nào đúng.`, { code: t.code, kl: 1 });
      }
      if (p < .9995) continue; const els = elsOf(model, t.code);
      if (!accepted(db, model, t)) {
        const nx = tasks.filter(x => x.pre.some(q => q.code === t.code && q.type === "FS" && q.src !== "rule") && act(x) > 0), h = hidden(t) && nx.length;
        add(nx.length ? 3 : 2, "nt", t.label, (nx.length ? `Đã làm tiếp "${nx[0].label}" mà chưa nhập biên bản nghiệm thu công việc này.` : partly(db, t.code) ? `Mới nghiệm thu ${qty(v.nt)}/${qty(v.goc)} ${v.u}.` : "Đã xong nhưng chưa nhập biên bản nghiệm thu công việc.") + (h ? " Phần này đã bị che khuất." : ""), { code: t.code });
      }
      if (concrete(t) && now - t.end >= 28 && needs(t).includes("HT-TN") && !skipped(db, t.code, "HT-TN") && !has(db.recs, "HT-TN", t.code, els)) add(2, "tn", t.label, "Bê tông đã quá 28 ngày mà chưa nhập kết quả thí nghiệm nén mẫu.", { code: t.code });
    }
    for (const r of db.recs) {
      const y = TYPES[r.type], c = r.codes[0], o = { code: c, rec: r.id }, w = r.title || y.name;
      const han = y.due ? E.toDay(r.han) : null, late = han && open(r) && r.st !== "cho" && now > han ? now - han : 0;
      if (open(r)) add(late || (!han && now - day(r) > 7) ? 3 : 2, r.type === "HT-LOI" ? "loi" : "xl", w, `${y.name}: ${stx(r.type, r.st).toLowerCase()}, ` + (late ? `quá hạn ${late} ngày` : han ? `hạn ${vn(han)}` : `đã ${Math.max(0, now - day(r))} ngày`) + (r.dv ? `, ${r.dv}` : "") + ".", o); else if (!y.iss && (r.st === "cho" || r.st === "khong") || r.st === "khong" && r.type !== "HT-QD") add(r.st === "khong" ? 3 : 1, "ky", w, `${y.name}: ${STATUS[r.st].toLowerCase()}.`, o);
      if (r.type === "TC-TT" || r.type === "TC-KL") {
        const L = r.codes.map(x => by.get(x)).filter(t => t && !accepted(db, model, t)); if (L.length) add(3, "tt", w, `Đưa vào thanh toán ${L.length} công tác chưa nhập biên bản nghiệm thu: ${L.slice(0, 3).map(t => t.code).join(", ")}${L.length > 3 ? "…" : ""}.`, o);
        const ps = db.recs.filter(x => x.type === "HT-PS" && !ok(x) && x.codes.some(k => r.codes.includes(k))); if (ps.length) add(3, "tt", w, `Có phát sinh chưa được duyệt trong các công tác này: ${ps.map(x => x.no || x.title).join(", ")}.`, o);
      }
      if (r.type === "HT-TK" && ok(r)) for (const k of r.codes) { const L = db.recs.filter(x => x.type === "NT-CV" && ok(x) && x.codes.includes(k)); if (L.length && L.every(x => day(x) < day(r))) add(3, "tkd", w, `Thiết kế đổi ngày ${vn(day(r))}, sau khi "${(by.get(k) || {}).label || k}" đã nghiệm thu. Cần kiểm tra và nghiệm thu lại phần bị đổi.`, { code: k, rec: r.id }); }
      if (r.type === "NT-CV" && ok(r)) { const n = db.recs.filter(x => x.type === "HT-LOI" && open(x) && x.codes.some(k => r.codes.includes(k)) && (!x.els.length || !r.els.length || x.els.some(k => r.els.includes(k)))).length; if (n) add(2, "loi", w, `Đã nghiệm thu nhưng còn ${n} lỗi hiện trường chưa đóng ở công tác này.`, o); }
      if (r.type === "HT-TK" && ok(r) && r.codes.length && r.codes.every(k => by.has(k) && act(by.get(k)) >= .9995) && !db.recs.some(x => x.type === "NT-HC" && ok(x) && day(x) >= day(r) && (!x.codes.length || r.codes.every(k => x.codes.includes(k))))) add(2, "hc", w, "Thiết kế đã thay đổi và đã thi công xong, cần nhập bản vẽ hoàn công theo thực tế.", o);
    }
    return A.sort((a, b) => b.lv - a.lv);
  }
  // Màu cấu kiện khi xem theo hồ sơ. L: [{t, p}] các công tác của cấu kiện; chỉ tính hồ sơ có đến ngày d
  function color(db, model, el, L, d) {
    const D = { recs: db.recs.filter(r => day(r) <= d), skip: db.skip, vol: db.vol }; if (!L.some(x => x.p > 0)) return "todo"; if (L.some(x => x.p >= .9995 && !accepted(D, model, x.t, el))) return "late";
    if (inScope(D.recs, L.map(x => x.t.code), el).some(open)) return "risk"; return L.every(x => x.p >= .9995) ? "done" : "doing";
  }
  function money(recs) {
    const s = (k, f) => recs.filter(r => r.type === k && f(r)).reduce((a, r) => a + (+r.val || 0), 0), hd = s("PL-HD", ok), ps = s("HT-PS", ok), dg = s("QT-DG", ok), tt = s("TC-TT", ok);
    return { hd, ps, dg, psCho: s("HT-PS", r => r.st === "lap" || r.st === "cho"), tu: s("TC-TU", ok), tt, ttCho: s("TC-TT", r => r.st === "lap" || r.st === "cho"), con: hd + ps + dg - tt };
  }
  const vnd = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " đ", num = s => { const v = +String(s || "").replace(/[.\s đ₫]/g, "").replace(",", "."); return isFinite(v) ? v : 0; };

  // Lịch sử: kế hoạch, mốc % ghi nhận, nhật ký, hồ sơ
  function timeline(db, tasks, recs, hist, diaries) {
    const O = []; for (const t of tasks) {
      O.push({ d: t.start, k: "kh", s: t.label, x: "Kế hoạch bắt đầu" }, { d: t.end, k: "kh", s: t.label, x: "Kế hoạch xong" }); let last = null;
      const v = (db.vol || {})[t.code]; if (v) for (const x of v.th || []) O.push({ d: x.d, k: "tt", s: t.label, x: `Khối lượng làm thêm ${qty(x.q)} ${v.u}` });
      for (const h of hist) { const p = h.pct[t.code]; if (p == null) continue; if (last == null ? p > 0 : Math.abs(p - last) > .0005) O.push({ d: h.d, k: "tt", s: t.label, x: (last == null ? "Mốc ghi nhận đầu tiên: " : "Thực tế ") + E.pct(p) }); last = p; }
    }
    for (const n of diaries) for (const l of n.lines) if (tasks.some(t => l.hm === t.hm && E.codesOf(l, [t]).length)) O.push({ d: n.d, k: "nk", s: "Nhật ký thi công", x: l.text, file: n.file });
    for (const r of recs) O.push({ d: day(r), k: "hs", s: TYPES[r.type].name + (r.no ? " số " + r.no : ""), x: (r.title ? r.title + ". " : "") + stx(r.type, r.st) + (r.type === "HT-TK" && (r.cu || r.moi) ? `${r.pb ? ". Phiên bản " + r.pb : ""}. Cũ: ${r.cu || "không ghi"}. Mới: ${r.moi || "không ghi"}` : ""), id: r.id, bad: TYPES[r.type].iss });
    return O.filter(x => x.d).sort((a, b) => b.d - a.d);
  }

  // ---------- lý lịch in ra PDF ----------
  const h = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function report({ project, title, sub, info, rows, recs, lines, missing, cash, now, vols }) {
    const sec = (t, b) => `<h2>${t}</h2>${b}`, tb = (H, R) => `<table><thead><tr>${H.map(x => `<th>${x}</th>`).join("")}</tr></thead><tbody>${R.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table>`, none = t => `<p>${t}</p>`, tk = recs.filter(r => r.type === "HT-TK"), ps = recs.filter(r => r.type === "HT-PS"), loi = recs.filter(r => r.type === "HT-LOI"); let no = 4;
    return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>body{font:11pt/1.45 "Times New Roman","Liberation Serif",serif;color:#111;margin:0}h1{font-size:16pt;text-align:center;margin:0 0 2mm;text-transform:uppercase}.sub{text-align:center;margin:0 0 6mm}h2{font-size:12pt;margin:6mm 0 2mm;break-after:avoid}table{border-collapse:collapse;width:100%}td,th{border:1px solid #555;padding:1.2mm 2mm;vertical-align:top;text-align:left;font-size:10pt}th{background:#e6ebf1}thead{display:table-header-group}tr{break-inside:avoid}p{margin:1mm 0}</style></head><body>
<p>${h(project)}</p><h1>Lý lịch hồ sơ</h1><p class="sub"><b>${h(title)}</b><br>${h(sub)}<br>Ngày xuất: ${vn(now)}</p>`
      + sec("1. Thông tin chung", tb(["Nội dung", "Chi tiết"], info.map(r => r.map(h)))) + sec("2. Tình trạng từng bước", tb(["Công tác", ...STEPS.map((x, i) => (i + 1) + ". " + x)], rows.map(r => r.map(h))))
      + sec("3. Thay đổi thiết kế", tk.length ? tb(["Số, ngày, phiên bản", "Thiết kế cũ", "Thiết kế mới", "Người duyệt", "Tình trạng"], tk.map(r => [h(r.no) + "<br>" + vn(day(r)) + (r.pb ? "<br>" + h(r.pb) : ""), h(r.cu), h(r.moi), h(r.who), STATUS[r.st]])) : none("Chưa ghi nhận thay đổi thiết kế."))
      + sec("4. Phát sinh", ps.length ? tb(["Số, ngày", "Nội dung", "Khối lượng", "Giá trị", "Tình trạng"], ps.map(r => [h(r.no) + "<br>" + vn(day(r)), h(r.title), h(r.qty), r.val ? vnd(r.val) : "", STATUS[r.st]])) : none("Chưa ghi nhận phát sinh."))
      + (cash ? sec(++no + ". Giá trị hợp đồng và thanh toán", tb(["Nội dung", "Giá trị"], cash.map(r => r.map(h)))) : "")
      + (vols && vols.length ? sec(++no + ". Khối lượng", tb(["Công tác", "Đơn vị", "Thiết kế", "Phát sinh, điều chỉnh", "Thực hiện", "Nghiệm thu", "Thanh toán"], vols.map(r => r.map(h)))) : "")
      + (loi.length ? sec(++no + ". Lỗi hiện trường", tb(["Số, ngày", "Nội dung", "Vị trí", "Đơn vị xử lý", "Hạn", "Tình trạng"], loi.map(r => [h(r.no) + "<br>" + vn(day(r)), h(r.title), h(r.vt), h(r.dv), vn(E.toDay(r.han)), stx(r.type, r.st)]))) : "")
      + sec(++no + ". Danh mục hồ sơ", recs.length ? tb(["STT", "Loại hồ sơ", "Số, ngày", "Nội dung", "Tình trạng", "File kèm"], recs.map((r, i) => [i + 1, h(TYPES[r.type].name), h(r.no) + "<br>" + vn(day(r)), h(r.title) + (r.codes.length ? "<br>" + h(r.codes.join(", ")) : ""), stx(r.type, r.st), r.files.length || "Chưa có"])) : none("Chưa nhập hồ sơ nào."))
      + sec(++no + ". Hồ sơ còn thiếu", missing.length ? tb(["Công tác", "Hồ sơ"], missing.map(r => r.map(h))) : none("Không thiếu hồ sơ bắt buộc nào theo danh mục của phần mềm."))
      + sec(++no + ". Lịch sử", lines.length ? tb(["Ngày", "Nội dung", "Chi tiết"], lines.slice().reverse().map(x => [vn(x.d), h(x.s), h(x.x)])) : none("Chưa có.")) + "</body></html>";
  }

  // ---------- biên bản nháp Word, điền sẵn công tác và vị trí ----------
  const FORMS = {
    "NT-CV": { t: "BIÊN BẢN NGHIỆM THU CÔNG VIỆC XÂY DỰNG", b: ["Đối tượng nghiệm thu", "Căn cứ nghiệm thu (bản vẽ thi công, tiêu chuẩn áp dụng, kết quả thí nghiệm, nhật ký thi công)", "Đánh giá chất lượng công việc đã thực hiện", "Kết luận (chấp nhận hoặc không chấp nhận nghiệm thu, cho phép chuyển bước thi công, yêu cầu sửa chữa nếu có)"], s: ["NGƯỜI GIÁM SÁT THI CÔNG", "NGƯỜI PHỤ TRÁCH KỸ THUẬT CỦA NHÀ THẦU"] },
    "NT-GD": { t: "BIÊN BẢN NGHIỆM THU GIAI ĐOẠN, BỘ PHẬN CÔNG TRÌNH", b: ["Bộ phận, giai đoạn nghiệm thu", "Các biên bản nghiệm thu công việc và kết quả thí nghiệm làm căn cứ", "Đánh giá chất lượng", "Kết luận và cho phép chuyển giai đoạn"], s: ["ĐẠI DIỆN CHỦ ĐẦU TƯ", "GIÁM SÁT TRƯỞNG", "ĐẠI DIỆN NHÀ THẦU"] },
    "HT-VL": { t: "BIÊN BẢN NGHIỆM THU VẬT LIỆU ĐẦU VÀO", b: ["Tên, chủng loại, khối lượng vật liệu", "Chứng từ kèm theo (CO, CQ, phiếu xuất xưởng, kết quả thí nghiệm)", "Kết quả kiểm tra", "Kết luận"], s: ["NGƯỜI GIÁM SÁT THI CÔNG", "ĐẠI DIỆN NHÀ THẦU"] },
    "HT-KT": { t: "BIÊN BẢN KIỂM TRA TRƯỚC KHI THI CÔNG", b: ["Nội dung kiểm tra", "Kết quả kiểm tra", "Kết luận"], s: ["NGƯỜI GIÁM SÁT THI CÔNG", "ĐẠI DIỆN NHÀ THẦU"] },
    "HT-VM": { t: "BIÊN BẢN HIỆN TRƯỜNG XỬ LÝ VƯỚNG MẮC", b: ["Hiện trạng thực tế", "Nguyên nhân, sai khác so với thiết kế", "Phương án xử lý đề xuất", "Ảnh hưởng đến tiến độ và chi phí", "Kết luận, thời hạn xử lý"], s: ["ĐẠI DIỆN CHỦ ĐẦU TƯ", "NGƯỜI GIÁM SÁT THI CÔNG", "ĐẠI DIỆN NHÀ THẦU"] },
    "HT-PS": { t: "BIÊN BẢN XÁC NHẬN KHỐI LƯỢNG PHÁT SINH", b: ["Nội dung và lý do phát sinh", "Căn cứ (biên bản hiện trường, thay đổi thiết kế, văn bản yêu cầu)", "Khối lượng phát sinh (kèm bản tính, hình ảnh)", "Kết luận. Khối lượng này chỉ được thanh toán khi có văn bản hoặc phụ lục hợp đồng phê duyệt"], s: ["ĐẠI DIỆN CHỦ ĐẦU TƯ", "NGƯỜI GIÁM SÁT THI CÔNG", "ĐẠI DIỆN NHÀ THẦU"] },
    "HT-TK": { t: "BIÊN BẢN ĐỀ NGHỊ THAY ĐỔI THIẾT KẾ", b: ["Nội dung thiết kế đã duyệt", "Nội dung đề nghị thay đổi", "Lý do", "Ảnh hưởng đến khối lượng, chi phí, tiến độ", "Ý kiến của đơn vị thiết kế", "Kết luận"], s: ["ĐẠI DIỆN CHỦ ĐẦU TƯ", "ĐƠN VỊ THIẾT KẾ", "ĐẠI DIỆN NHÀ THẦU"] }
  };
  function draft(r, { project, tasks, places }) {
    const F = FORMS[r.type]; if (!F) return null; const x = s => h(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ""), P = (s, o) => { o = o || {}; return `<w:p><w:pPr>${o.keep ? "<w:keepNext/>" : ""}<w:spacing w:after="${o.after == null ? 80 : o.after}"/>${o.c ? '<w:jc w:val="center"/>' : ""}</w:pPr><w:r><w:rPr>${o.b ? "<w:b/>" : ""}<w:sz w:val="${o.z || 26}"/></w:rPr><w:t xml:space="preserve">${x(s)}</w:t></w:r></w:p>`; }, dot = "…".repeat(33), d = r.date ? r.date.split("-") : ["……", "……", "……"];
    const pre = r.type === "HT-TK" ? { 0: r.cu, 1: r.moi } : { 0: r.title }, cell = s => `<w:tc><w:tcPr><w:tcW w:w="${Math.floor(9300 / F.s.length)}" w:type="dxa"/></w:tcPr>${P(s, { c: 1, b: 1, z: 22, after: 0 })}${P("(ký, ghi rõ họ tên, chức vụ)", { c: 1, z: 20, after: 1500 })}</w:tc>`;
    const body = P("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", { c: 1, b: 1, after: 0 }) + P("Độc lập - Tự do - Hạnh phúc", { c: 1, b: 1, after: 240 }) + P(F.t, { c: 1, b: 1, z: 30, after: 60 }) + P("Số: " + (r.no || "……………"), { c: 1, after: 240 })
      + P("Công trình: " + project) + P("Công việc: " + (tasks.map(t => `${t.label} (${t.code})`).join("; ") || r.title || dot)) + P("Vị trí, cấu kiện: " + (places || dot)) + P(`Thời gian: ……… giờ ………, ngày ${d[2]} tháng ${d[1]} năm ${d[0]}`) + P("Địa điểm: tại công trường")
      + P("I. Thành phần tham gia", { b: 1, keep: 1 }) + F.s.map(s => P(s.charAt(0) + s.slice(1).toLowerCase() + ": …………………………  Chức vụ: ………………")).join("") + F.b.map((b, i) => P(`${["II", "III", "IV", "V", "VI", "VII"][i]}. ${b}`, { b: 1, keep: 1 }) + (pre[i] ? P(pre[i]) : P(dot) + P(dot))).join("") + P("Biên bản được lập thành ……… bản có giá trị như nhau.", { after: 240 })
      + `<w:tbl><w:tblPr><w:tblW w:w="9300" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${F.s.map(() => `<w:gridCol w:w="${Math.floor(9300 / F.s.length)}"/>`).join("")}</w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>${F.s.map(cell).join("")}</w:tr></w:tbl>` + P("", { after: 0 });
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', u = s => new TextEncoder().encode(X + s), W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main", O = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", K = "http://schemas.openxmlformats.org/package/2006/";
    return zip({
      "[Content_Types].xml": u(`<Types xmlns="${K}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`),
      "_rels/.rels": u(`<Relationships xmlns="${K}relationships"><Relationship Id="rId1" Type="${O}/officeDocument" Target="word/document.xml"/></Relationships>`),
      "word/_rels/document.xml.rels": u(`<Relationships xmlns="${K}relationships"><Relationship Id="rId1" Type="${O}/styles" Target="styles.xml"/></Relationships>`),
      "word/styles.xml": u(`<w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/><w:sz w:val="26"/><w:lang w:val="vi-VN"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`),
      "word/document.xml": u(`<w:document xmlns:w="${W}"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1474" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`)
    });
  }
  // Điền mẫu Word của dự án: các ô dạng {{TEN}}. Ô không có số liệu thì để dòng chấm cho viết tay.
  const BLANK = { NGAY: "......", THANG: "......", NAM: "20....", SO: "......................", BB_VAT_LIEU: "........................ Ngày ........ tháng ........ năm 20......", BB_HIEN_TRUONG: "........................ Ngày ........ tháng ........ năm 20......", BB_CONG_VIEC: "........................ Ngày ........ tháng ........ năm 20......", HOP_DONG: "Số ........................ ngày ........ tháng ........ năm 20......" };
  function fields(db, r, { hm, project, tasks, places, info }) {
    const d = /^\d{4}-\d\d-\d\d$/.test(r.date || "") ? r.date.split("-") : ["", "", ""], ref = k => db.recs.filter(x => x.id !== r.id && x.type === k && x.st !== "khong" && x.no && r.codes.some(c => x.codes.includes(c))).sort((a, b) => day(a) - day(b)).map(x => `${x.no} ngày ${vn(day(x))}`).join("; "), hd = db.recs.find(x => x.type === "PL-HD" && x.no), job = tasks.map(t => `${t.label} (${t.code})`).join("; ");
    return { HM: hm, HANG_MUC: project, SO: r.no, NGAY: d[2], THANG: d[1], NAM: d[0], DOI_TUONG: r.title && !tasks.some(t => t.label === r.title) ? r.title + (job ? ". Công tác: " + job : "") : job, VI_TRI: places, NHA_THAU: (info || {}).nhaThau, HOP_DONG: hd ? `Số ${hd.no} ngày ${vn(day(hd))}` : "", NOI_DUNG: r.note, BB_VAT_LIEU: ref("HT-VL"), BB_HIEN_TRUONG: ref("HT-VM"), BB_CONG_VIEC: ref("NT-CV"), CU: r.cu, MOI: r.moi };
  }
  function fill(docx, F) {
    const z = unzip(new Uint8Array(docx)), x = s => h(s).replace(/[\x00-\x1f]/g, " "); if (!z["word/document.xml"]) throw new Error("mẫu không phải file Word .docx");
    for (const n of Object.keys(z)) if (/^word\/(document|header\d*|footer\d*)\.xml$/.test(n)) z[n] = new TextEncoder().encode(new TextDecoder().decode(z[n]).replace(/\{(?:<[^>]+>)*\{((?:<[^>]+>|\s|\w)*)\}(?:<[^>]+>)*\}/g, (m, k) => { k = k.replace(/<[^>]+>/g, "").trim(); return k in F ? x(F[k] || BLANK[k] || "................................................") : m; })); // Word có thể cắt ô thành nhiều đoạn
    return zip(z);
  }
  // Bộ ví dụ cho một công tác, chỉ để xem, không lưu
  function example(t, els, nextDay) {
    const D = n => E.iso(t.start + n), end = t.end, L = [], add = (type, date, no, o) => L.push(Object.assign({ id: "vd" + L.length, type, date, no, title: "", st: "dat", codes: [t.code], els: [], files: [], who: "", note: "", log: [] }, o)), n = t.code.replace(/^HM\d+-/, "");
    add("PL-HD", E.iso(t.start - 60), "VD-01/HĐXD", { codes: [], title: "Hợp đồng thi công (ví dụ)", val: 1e9 }); add("PL-BG", E.iso(t.start - 50), "VD-01/BGMB", { codes: [], title: "Bàn giao mặt bằng, mốc giới (ví dụ)" });
    add("HT-VL", D(-2), `VD-${n}/NTVL`, { title: "Vật liệu dùng cho công tác (ví dụ)" }); add("HT-TN", D(-1), `VD-${n}/LM`, { title: "Lấy mẫu thí nghiệm (ví dụ)" });
    add("HT-VM", D(0), `VD-${n}/XLHT`, { title: "Vị trí thi công vướng đường ống chờ (ví dụ)", note: "Ví dụ: dịch ống chờ ra ngoài phạm vi cấu kiện, đơn vị thiết kế xác nhận trước khi làm tiếp." });
    add("HT-TK", D(0), `VD-${n}/TK`, { title: "Điều chỉnh vị trí ống chờ (ví dụ)", cu: "Ống chờ đi qua cấu kiện", moi: "Ống chờ đi ngoài cấu kiện" }); add("HT-PS", E.iso(end), `VD-${n}/PS`, { title: "Phát sinh do dịch ống chờ (ví dụ)", st: "cho", qty: "1 vị trí", val: 1e6 });
    add("HT-LOI", E.iso(end), `VD-${n}/L01`, { title: "Rỗ bề mặt, cần xử lý trước khi nghiệm thu (ví dụ)", st: "cho", muc: "Trung bình", dv: "Nhà thầu (ví dụ)", han: E.iso(end + 7) });
    add("NT-YC", E.iso(end), `VD-${n}/YCNT`, {}); add("NT-CV", E.iso(end + 1), `VD-${n}/NTCV`, { title: "" }); return L;
  }
  return { KL, stx, open, vol, qty, qnum, estimate, partly, fields, fill, example, GROUPS, STEPS, TYPES, STATUS, FORMS, ok, day, covers, inScope, common, elsOf, has, needs, steps, accepted, check, color, money, vnd, num, timeline, report, draft, skipped };
});
