// Bộ tính tiến độ: đọc bảng, tính % theo ngày, dự báo dây chuyền, phát hiện xung đột. Không phụ thuộc giao diện.
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.Engine = f(); })(this, function () {
  const DAY = 86400000;
  const toDay = v => {
    if (v == null || v === "") return null;
    if (v instanceof Date) return Math.round(v.getTime() / DAY);
    if (typeof v === "number") return v > 30000 ? Math.round(v) - 25569 : null;
    let m = String(v).match(/^(\d{4})-(\d\d)-(\d\d)/); if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY;
    m = String(v).match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1]) / DAY : null;
  };
  const p2 = x => String(x).padStart(2, "0");
  const iso = d => new Date(d * DAY).toISOString().slice(0, 10);
  const vn = (d, y) => { const t = new Date(d * DAY); return p2(t.getUTCDate()) + "/" + p2(t.getUTCMonth() + 1) + (y === false ? "" : "/" + t.getUTCFullYear()); };
  const today = () => { const n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / DAY; };
  const nfc = s => String(s == null ? "" : s).normalize("NFC").replace(/\s+/g, " ").trim();
  const clamp = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const pct = x => Math.round(x * 100) + "%";

  // ---------- đọc sheet "Tiến độ" (rows: mảng 2 chiều, rows[r][c], đếm từ 0) ----------
  function parseSchedule(rows) {
    let h = -1, col = {};
    const want = { id: /^ID$/i, name: /^Tên công tác/i, bd: /^Bắt đầu$/i, kt: /^Kết thúc$/i, w: /^Tỷ trọng/i, tt: /^% thực tế/i, p1: /^CT trước 1/i, l1: /^Loại 1/i, t1: /^Trễ 1/i, p2: /^CT trước 2/i, l2: /^Loại 2/i, t2: /^Trễ 2/i };
    for (let r = 0; r < Math.min(rows.length, 30) && h < 0; r++) {
      const c = {}; (rows[r] || []).forEach((v, i) => { const s = nfc(v); for (const k in want) if (c[k] == null && want[k].test(s)) c[k] = i; });
      if (c.name != null && c.bd != null && c.tt != null) { h = r; col = c; }
    }
    if (h < 0) throw new Error("Không thấy bảng tiến độ (cần các cột: Tên công tác, Bắt đầu, Kết thúc, % thực tế)");
    const tasks = [], groups = []; let gr = null;
    for (let r = h + 1; r < rows.length; r++) {
      const R = rows[r] || [], g = k => col[k] == null ? null : R[col[k]], nm = nfc(g("name"));
      const m = nm.match(/^(HM\d+-\d+)\s*[–-]\s*(.+)$/); if (!m) continue;
      const next = nfc((rows[r + 1] || [])[col.name]), ind = s => (String(s || "").match(/^\s*/) || [""])[0].length;
      const isGroup = ind(R[col.name]) < ind((rows[r + 1] || [])[col.name]) && /^HM\d+-\d+/.test(next);
      if (isGroup) { gr = { code: m[1], name: m[2] }; groups.push(gr); continue; }
      const s = toDay(g("bd")), e = toDay(g("kt")); if (s == null || e == null) continue;
      const pre = [];
      for (const [p, l, t] of [["p1", "l1", "t1"], ["p2", "l2", "t2"]]) { const id = parseInt(g(p), 10); if (id) pre.push({ id, type: (nfc(g(l)) || "FS").toUpperCase(), lag: Number(g(t)) || 0 }); }
      let v = g("tt"); v = typeof v === "string" ? parseFloat(v.replace(",", ".")) / (/%/.test(v) ? 100 : 1) : Number(v);
      const id = parseInt(g("id"), 10) || r;
      tasks.push({ id, code: m[1], name: m[2], hm: m[1].split("-")[0], group: gr && gr.code.split("-")[0] === m[1].split("-")[0] ? gr.name : "", label: m[2], start: s, end: Math.max(s, e), dur: Math.max(1, e - s + 1), w: Number(g("w")) || 0, p: clamp(v || 0), pre });
    }
    if (!tasks.length) throw new Error("Bảng tiến độ không có công tác nào");
    // tên quá chung ("Xây tường") thì ghép thêm tên nhóm cho dễ hiểu
    for (const t of tasks) if (t.group && !/\d|tầng|bể|mái|trục/i.test(t.name)) t.label = t.name + " (" + t.group.replace(/^Thi công\s+/i, "") + ")";
    const byId = new Map(tasks.map(t => [t.id, t.code]));
    for (const t of tasks) t.pre = t.pre.filter(x => byId.has(x.id)).map(x => ({ code: byId.get(x.id), type: x.type, lag: x.lag, src: "file" }));
    return { tasks, groups };
  }

  // ---------- bảng giám sát chung nhiều hạng mục (mỗi dòng một "Mã WBS" dạng HM10-05) ----------
  function parseOS(rows) {
    const H = (rows[0] || []).map(nfc), ix = re => H.findIndex(x => re.test(x)), c = { code: ix(/^Mã WBS/i), name: ix(/^Hạng mục/i), bd: ix(/^Bắt đầu/i), kt: ix(/^Kết thúc/i), tt: ix(/^%\s*Thực tế/i), st: ix(/^Trạng thái/i), tg: ix(/^Tổng thời gian/i) };
    if (c.code < 0 || c.name < 0 || c.bd < 0 || c.tt < 0) throw new Error("Không thấy bảng giám sát (cần các cột: Mã WBS, Hạng mục, Bắt đầu, Kết thúc, %Thực tế)");
    const tasks = []; let gr = "", hm0 = "";
    // dòng tổng của một nhóm: ngày bao trọn từ hai dòng liền sau trở lên và cùng ngày bắt đầu, không tính là công tác
    const sums = (i, hm, s, e) => { let n = 0, lo = Infinity; for (let j = i + 1; j < rows.length; j++) { const r = rows[j] || [], a = toDay(r[c.bd]), b = toDay(r[c.kt]); if (!nfc(r[c.code]).startsWith(hm + "-") || a == null || b == null || a < s || b > e) break; n++; lo = Math.min(lo, a); } return n >= 2 && lo === s; };
    for (let i = 1; i < rows.length; i++) {
      const R = rows[i], m = nfc((R || [])[c.code]).match(/^(HM\d+[A-Z]?)-(\d+)$/), nm = nfc((R || [])[c.name]); if (!m || !nm) continue;
      if (m[1] !== hm0) { hm0 = m[1]; gr = ""; }
      const s = toDay(R[c.bd]), e = toDay(R[c.kt]); if (s == null || e == null) { gr = nm; continue; }
      if (sums(i, m[1], s, e) && (R[c.tt] == null || R[c.tt] === "")) { gr = nm; continue; }
      let v = R[c.tt]; v = typeof v === "string" ? parseFloat(v.replace(",", ".")) / (/%/.test(v) ? 100 : 1) : v; if (v > 1.0001) v /= 100;
      if (v == null || v === "" || isNaN(v)) v = /hoàn thành/i.test(nfc(R[c.st])) ? 1 : 0;
      const dur = Math.max(1, e - s + 1); tasks.push({ id: m[0], code: m[0], name: nm, hm: m[1], group: gr, label: nm, start: s, end: Math.max(s, e), dur, w: c.tg < 0 ? 0 : Number(String(R[c.tg] == null ? "" : R[c.tg]).replace(",", ".")) || 0, p: clamp(v), pre: [] });
    }
    tasks.push(...khongMa(rows, c, new Set(tasks.map(t => t.hm)))); if (!tasks.length) throw new Error("Bảng giám sát không có công tác nào"); return setW(tasks, tasks);
  }
  // Hạng mục để trống cột Mã WBS (HM13...): dòng thuộc hạng mục có tiêu đề BX-HMxx ngay phía trên. Dòng gạch đầu dòng là việc con: công tác chính không ghi % thì lấy trung bình các việc con.
  // Mã đặt theo tên công tác để không đổi khi file chèn thêm dòng.
  function khongMa(rows, c, da) {
    const out = [], so = v => { const x = typeof v === "string" ? parseFloat(v.replace(",", ".")) / (/%/.test(v) ? 100 : 1) : v; return typeof x === "number" && !isNaN(x) ? (x > 1.0001 ? x / 100 : x) : null; }, xong = R => /hoàn thành/i.test(nfc(R[c.st])), dau = R => /^[-–•+]/.test(nfc(R[c.name]));
    let hm = null, D = []; const dong = () => { if (hm && !da.has(hm)) nhom(hm, D); hm = null; D = []; };
    for (let i = 1; i < rows.length; i++) { const R = rows[i] || [], ma = nfc(R[c.code]), nm = nfc(R[c.name]), m = ma.match(/^BX-(HM\d+[A-Z]?)(-\d+)?$/i); if (ma) { dong(); if (m) hm = m[1].toUpperCase(); continue; } if (!nm) continue; if (/^gói thầu/i.test(nm)) { dong(); continue; } if (hm) D.push(R); }
    dong(); return out;
    function nhom(hm, D) {
      const L = [], V = []; let khu = "", gr = "", n = new Map(); for (const R of D) if (dau(R)) { if (V.length) V[V.length - 1].con.push(R); } else V.push({ R, con: [], s: toDay(R[c.bd]), e: toDay(R[c.kt]), nm: nfc(R[c.name]) });
      V.forEach((v, i) => {
        const w = V[i + 1], tong = v.s != null && !v.con.length && so(v.R[c.tt]) == null && w && w.s === v.s && w.e != null && (w.e < v.e || (w.e === v.e && v.nm === v.nm.toUpperCase())); if (/^khối |^HM ?\d+[A-Z]?\s*:?$/i.test(v.nm)) { khu = v.nm; gr = ""; return; } if (v.s == null || v.e == null || tong || /^thi công phần /i.test(v.nm)) { if (/^thi công /i.test(v.nm) && !(v.s == null && v.con.length + (so(v.R[c.tt]) == null ? 0 : 1))) gr = v.nm; return; }
        const P = v.con.map(R => { const p = so(R[c.tt]); return p == null ? (xong(R) ? 1 : 0) : p; }), p = so(v.R[c.tt]), g = [khu, gr].filter(Boolean).join(" · ") || "Công tác chung"; let h = 7; for (const x of (g + "|" + v.nm).toLowerCase()) h = (h * 31 + x.codePointAt(0)) % 17576; const q = k => String.fromCharCode(65 + Math.floor(k / 676), 65 + Math.floor(k / 26) % 26, 65 + k % 26); while (n.has(h)) h = (h + 1) % 17576; n.set(h, 1);
        const code = hm + "-" + q(h), e = Math.max(v.s, v.e); L.push({ id: code, code, name: v.nm, hm, group: g, label: v.nm, start: v.s, end: e, dur: Math.max(1, e - v.s + 1), w: c.tg < 0 ? 0 : so(v.R[c.tg]) == null ? 0 : parseFloat(String(v.R[c.tg]).replace(",", ".")) || 0, p: clamp(p != null ? p : P.length ? P.reduce((a, b) => a + b, 0) / P.length : xong(v.R) ? 1 : 0), pre: [], tam: 1, trong: p == null && !P.some((x, j) => so(v.con[j][c.tt]) != null) && !xong(v.R) ? 1 : 0 });
      });
      out.push(...L);
    }
  }
  // Tỷ trọng từng công tác theo cột "Tổng thời gian" của bảng giám sát, như báo cáo tuần. Một hạng mục chỉ cần thiếu một mã thì cả hạng mục lấy số ngày theo lịch, không trộn hai cách.
  function setW(tasks, os) {
    const W = new Map((os || []).filter(t => t.w > 0).map(t => [t.code, t.w])), bad = new Set(tasks.filter(t => !W.has(t.code)).map(t => t.hm));
    for (const t of tasks) t.w = bad.has(t.hm) ? t.dur : W.get(t.code); return tasks;
  }
  // % thực tế lấy theo file nào lưu sau: bảng giám sát chung mới hơn file tiến độ thì chép % của các mã trùng nhau sang
  function theoOs(tasks, os) { const m = new Map(os.map(t => [t.code, t.p])); let n = 0; for (const t of tasks) if (m.has(t.code)) { t.p = m.get(t.code); n++; } return n; }
  const doiPct = (cu, moi) => { const m = new Map(cu.map(t => [t.code, t.p])); return moi.filter(t => m.has(t.code) && Math.abs(m.get(t.code) - t.p) > 0.0004).length; };
  const luc = ms => { const d = new Date(ms), p = x => String(x).padStart(2, "0"); return `${p(d.getHours())}:${p(d.getMinutes())} ngày ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`; };
  // xếp loại cả hạng mục theo mức kém kế hoạch: dưới 5% đạt, 5-15% nguy cơ, trên 15% chậm
  function rate(p, plan) { if (p >= 0.9995) return "done"; const g = plan - p; return g > 0.15 ? "late" : g >= 0.05 ? "risk" : p > 0 || plan > 0 ? "doing" : "todo"; }

  // thêm ràng buộc kỹ thuật (rules: [sau, trước, loại, trễ, diễn giải]); bỏ qua nếu file đã nối hai công tác này
  function addRules(tasks, rules) {
    const by = new Map(tasks.map(t => [t.code, t]));
    for (const [a, b, type, lag, why] of rules || []) {
      const t = by.get(a); if (!t || !by.has(b) || t.pre.some(x => x.code === b)) continue;
      t.pre.push({ code: b, type, lag, src: "rule", why });
    }
    return tasks;
  }

  // ---------- % theo ngày ----------
  // số ngày làm việc từ a đến b, tính cả hai đầu, nghỉ Chủ nhật (giống báo cáo tuần). Ngày 0 là thứ Năm nên Chủ nhật là 3, 10, 17...
  const wd = (a, b) => b < a ? 0 : b - a + 1 - (Math.floor((b + 4) / 7) - Math.floor((a + 3) / 7));
  const planAt = (t, d) => d < t.start ? 0 : d >= t.end ? 1 : clamp(wd(t.start, d) / (wd(t.start, t.end) || 1));
  // hist: [{d, pct:{mã:0..1}}] đã xếp theo ngày. Trước mốc đầu tiên chưa có số liệu nên tạm lấy theo kế hoạch.
  function actualAt(t, d, hist, now, fc) {
    if (d > now && fc) { const f = fc.get(t.code); if (t.p >= 1 || !f) return t.p; const s = Math.max(now + 1, f.es); return d < s ? t.p : clamp(t.p + (1 - t.p) * (d - s + 1) / Math.max(1, f.ef - s + 1)); }
    const H = hist.filter(x => x.pct[t.code] != null && x.d <= now); if (!H.length) return d >= now ? t.p : Math.min(t.p, planAt(t, d));
    if (d >= H[H.length - 1].d) return H[H.length - 1].pct[t.code];
    if (d < H[0].d) { const v = H[0].pct[t.code]; if (!v) return 0; const s = Math.min(t.start, H[0].d), e = v >= 1 ? Math.min(t.end, H[0].d) : H[0].d; return d < s ? 0 : clamp(v * (d - s + 1) / (e - s + 1)); }
    let i = 0; while (H[i + 1].d <= d) i++;
    // giữa hai lần ghi: chưa làm thì coi như bắt đầu theo kế hoạch, đã xong thì coi như xong theo kế hoạch nếu ngày đó nằm giữa hai lần ghi
    const a = H[i], b = H[i + 1], x = a.pct[t.code], y = b.pct[t.code], s = x <= 0 ? Math.min(b.d - 1, Math.max(a.d, t.start - 1)) : a.d, e = y >= 0.9995 ? Math.max(s + 1, Math.min(b.d, t.end)) : b.d; return x + (y - x) * clamp((d - s) / (e - s));
  }
  // Quy tắc hạn xử lý: 0% quá ngày bắt đầu = Trễ hạn; đang làm quá ngày kết thúc = Quá hạn
  function status(t, p, d) {
    if (p >= 0.9995) return { k: "done", text: "Hoàn thành", n: 0 };
    if (p <= 0 && d > t.start) return { k: "late", text: "Trễ hạn " + (d - t.start) + " ngày", n: d - t.start };
    if (p > 0 && d > t.end) return { k: "late", text: "Quá hạn " + (d - t.end) + " ngày", n: d - t.end };
    const gap = planAt(t, d) - p;
    if (p > 0 && gap >= 0.05) return { k: "risk", text: "Chậm " + pct(gap) + " so với kế hoạch", n: 0 };
    if (p > 0 && t.end - d <= 3) return { k: "risk", text: "Còn " + (t.end - d) + " ngày tới hạn", n: 0 };
    if (p > 0) return { k: "doing", text: "Đang làm đúng kế hoạch", n: 0 };
    return { k: "todo", text: "Chưa đến hạn", n: 0 };
  }
  function overall(tasks, f) { let a = 0, b = 0; for (const t of tasks) { a += t.w * f(t); b += t.w; } return b ? a / b : 0; }

  // ---------- dự báo ----------
  function topo(tasks) {
    const by = new Map(tasks.map(t => [t.code, t])), st = new Map(), out = [], cyc = [];
    const go = t => { const s = st.get(t.code); if (s === 2) return; if (s === 1) { cyc.push(t.code); return; } st.set(t.code, 1); for (const p of t.pre) if (by.has(p.code)) go(by.get(p.code)); st.set(t.code, 2); out.push(t); };
    tasks.forEach(go); out.cyc = cyc; return out;
  }
  // công tác sau làm vượt hẳn công tác trước mới coi là sai trình tự (hai công tác gối nhau từng khu thì bỏ qua)
  const outOfOrder = (t, q) => t.p > 0 && q.p < 0.9995 && (q.p < 0.5 || t.p > q.p + 0.05);
  // delay: {mã: số ngày trễ thêm}. es/ef = ngày bắt đầu/kết thúc dự báo (tính cả hai đầu).
  function forecast(tasks, now, delay, order) {
    const F = new Map(), by2 = new Map(tasks.map(t => [t.code, t])); delay = delay || {};
    for (const t of order || topo(tasks)) {
      const dl = delay[t.code] || 0;
      if (t.p >= 0.9995) { F.set(t.code, { es: t.start, ef: Math.min(t.end, now), done: true }); continue; }
      const rem = Math.max(1, Math.ceil(t.dur * (1 - t.p) - 1e-9) + dl); let es, ef, by = null;
      if (t.p > 0) { es = Math.min(t.start, now); ef = Math.max(now + rem - 1, dl ? 0 : now); }
      else { es = Math.max(t.start, now); ef = 0; }
      let finMin = 0;
      for (const p of t.pre) {
        const f = F.get(p.code); if (!f) continue;
        const from = p.type === "SS" ? f.es + p.lag : p.type === "FS" ? f.ef + 1 + p.lag : null;
        if (from != null && t.p <= 0 && from > es) { es = from; by = p.code; }
        const fin = p.type === "FF" ? f.ef + p.lag : p.type === "SF" ? f.es + p.lag : 0;
        if (fin > finMin) finMin = fin;
      }
      if (t.p <= 0) ef = es + rem - 1;
      // đang làm song song với công tác trước (chưa bị coi là sai trình tự) thì không thể xong sớm hơn công tác đó
      else for (const p of t.pre) { const q = by2.get(p.code), f = F.get(p.code); if (p.type === "FS" && q && q.p < 0.9995 && !outOfOrder(t, q) && f.ef > ef) ef = f.ef; }
      if (finMin > ef) ef = finMin;
      F.set(t.code, { es, ef, by });
    }
    return F;
  }
  const finishOf = (tasks, F) => tasks.reduce((m, t) => Math.max(m, F.get(t.code).ef), 0);
  // dự trữ: trễ thêm bao nhiêu ngày thì ngày hoàn thành chung mới bị lùi (0 = găng)
  function floats(tasks, now) {
    const order = topo(tasks), base = finishOf(tasks, forecast(tasks, now, null, order)), out = new Map();
    for (const t of tasks) {
      if (t.p >= 0.9995) continue;
      const moves = n => finishOf(tasks, forecast(tasks, now, { [t.code]: n }, order)) > base;
      let lo = 0, hi = 128; if (!moves(hi)) { out.set(t.code, hi); continue; }
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (moves(m)) hi = m; else lo = m; }
      out.set(t.code, lo);
    }
    return out;
  }
  const successors = (tasks, code) => tasks.filter(t => t.pre.some(p => p.code === code)).map(t => ({ t, link: t.pre.find(p => p.code === code) }));
  // trễ thêm n ngày ở một công tác thì các công tác sau lùi bao nhiêu
  function impact(tasks, now, code, n) {
    const order = topo(tasks), A = forecast(tasks, now, null, order), B = forecast(tasks, now, { [code]: n }, order);
    const list = tasks.filter(t => t.code !== code && B.get(t.code).ef > A.get(t.code).ef).map(t => ({ t, shift: B.get(t.code).ef - A.get(t.code).ef, from: A.get(t.code).ef, to: B.get(t.code).ef }));
    list.sort((a, b) => a.to - b.to); return { list, before: finishOf(tasks, A), after: finishOf(tasks, B) };
  }

  // ---------- nhật ký ----------
  const ACT = [["vk", /ván khuôn|vk\b|cốp ?pha|coppha/i], ["ct", /cốt thép|gia công thép|\bthép (dầm|sàn|cột)/i], ["bt", /đổ (bê tông|bt)\b|bê tông/i], ["xay", /\bxây\b/i], ["trat", /\btrát\b|tô tường/i], ["dao", /\bđào\b/i], ["lot", /\blót\b/i], ["keo", /kèo|cột thép|thép hình/i], ["xago", /xà gồ/i], ["ton", /lợp|mái tole|mái tôn/i], ["dv", /định vị/i]];
  const OBJ = [["thang", /cầu thang/i], ["san", /dầm|\bsàn\b/i], ["cot", /\bcột\b|cổ cột/i], ["tuong", /tường/i], ["mong", /móng/i], ["be", /\bbể\b|vách/i]];
  const LV = [["1", /tầng (1|một|trệt)\b/i], ["2", /tầng (2|hai)\b/i], ["3", /tầng (3|ba)\b/i], ["tum", /\btum\b/i], ["mai", /\bmái\b/i]];
  const KHO = /nhà kho|trạm bơm|kho xưởng|bể nước|phòng bơm/i;
  // \b của JS không hiểu chữ có dấu nên đổi sang kiểm tra ký tự chữ/số ở hai đầu
  const WB = re => { const s = re.source.replace(/^\\b/, "(?<![\\p{L}\\p{N}])").replace(/\|\\b/g, "|(?<![\\p{L}\\p{N}])").replace(/\\b(?=$|\||\))/g, "(?![\\p{L}\\p{N}])"); return new RegExp(s, "iu"); };
  const cp = L => L.map(([k, re]) => [k, WB(re)]);
  const A2 = cp(ACT), O2 = cp(OBJ), L2 = cp(LV);
  const feat = s => ({ a: A2.filter(x => x[1].test(s)).map(x => x[0]), o: O2.filter(x => x[1].test(s)).map(x => x[0]), l: L2.filter(x => x[1].test(s)).map(x => x[0]), kho: KHO.test(s) });
  // dòng nhật ký -> các mã công tác khớp (cùng việc, cùng cấu kiện, cùng tầng/khu)
  function matchLine(line, tasks) {
    const parts = nfc(line).replace(/^[•◦\-–\s]+/, ""), f = feat(parts); if (!f.a.length) return [];
    return tasks.filter(t => {
      const g = feat(t.name), kho = /kho|trạm bơm/i.test(t.group);
      if (!g.a.some(x => f.a.includes(x))) return false;
      if (g.a.includes("xay") || g.a.includes("trat")) { if (/gạch thế/i.test(t.name)) return /gạch thế/i.test(parts); return kho ? f.kho : f.l.some(x => g.l.includes(x)); }
      if (kho) return f.kho && (["keo", "xago", "ton"].some(x => g.a.includes(x)) || g.o.some(x => f.o.includes(x)));
      if (!g.l.length || !f.l.some(x => g.l.includes(x))) return false;
      const main = o => o.includes("thang") ? "thang" : o.includes("cot") && !o.includes("san") ? "cot" : o.includes("san") ? "san" : o[0];
      return main(g.o) === main(f.o);
    }).map(t => t.code);
  }
  // người dùng đã gắn tay dòng này (l.codes) thì theo người dùng, không thì tự đối chiếu
  const codesOf = (l, tasks) => l.codes ? tasks.filter(t => l.codes.includes(t.code)).map(t => t.code) : matchLine(l.text, tasks);
  function parseDiary(rows) {
    let d = null, sec = 0, hm = null, nhom = "", diem = {}; const out = { workers: {}, lines: [], weather: "", bch: null, tb: [], nt: [], at: {}, yk: [] };
    for (const R of rows) {
      const cells = (R || []).filter(v => v != null && v !== ""); if (!cells.length) continue;
      if (d == null) for (const v of cells) { const x = toDay(v); if (x) { d = x; break; } }
      const first = nfc(cells[0]), m = first.match(/^(\d)\.\s/); if (m) { sec = +m[1]; hm = null; continue; }
      if (sec === 1 && !out.weather && cells[1] != null) out.weather = nfc(cells[1]);
      if (sec === 2) for (let i = 0; i + 1 < cells.length; i++) { const k = nfc(cells[i]).match(/(HM\d+|Tổng công nhân)/i), n = parseInt(cells[i + 1], 10); if (k && n >= 0) out.workers[k[1].toUpperCase().startsWith("HM") ? k[1].toUpperCase() : "all"] = n; }
      if (sec === 2) for (let i = 0; i + 1 < cells.length; i++) { const k = nfc(cells[i]).replace(/^[•◦\-–\s]+/, "").replace(/\s*:$/, ""), n = parseInt(cells[i + 1], 10); if (typeof cells[i] !== "string" || !(n >= 0) || !/\p{L}/u.test(k)) continue; if (/^BCH/i.test(k)) out.bch = n; else if (!/HM\d+|công nhân/i.test(k)) out.tb.push([k, n]); }
      if (sec === 3) for (const v of cells) { const s = nfc(v); if (/^HM\d+$/i.test(s)) { hm = s.toUpperCase(); continue; } for (const l of String(v).split(/\n/)) { const q = nfc(l).replace(/^[•◦\-–\s]+/, ""); if (q) out.lines.push({ hm, text: q }); } }
      // nghiệm thu: ô mã hạng mục, dòng có dấu chấm là nội dung, dòng khác là tên nhóm
      if (sec === 4) for (const v of cells) { const s = nfc(v); if (/^HM\d+$/i.test(s)) { hm = s.toUpperCase(); continue; } for (const l of String(v).split(/\n/)) { const q = nfc(l); if (!q) continue; if (/^[•◦\-–]/.test(q)) out.nt.push([hm, q.replace(/^[•◦\-–\s]+/, ""), nhom]); else nhom = q.replace(/\s*:$/, ""); } }
      if (sec === 5) (R || []).forEach((v, i) => { const s = nfc(v); if (/^(Tốt|Trung bình|Kém)$/i.test(s)) diem[i] = s; else if (/^[☒☑✓✔x]$/i.test(s) && diem[i]) { const k = first.match(/\((ATLĐ|VSMT)\)/i); if (k) out.at[k[1].toUpperCase()] = diem[i]; } });
      if (sec === 6 && !/^Người báo cáo/i.test(first)) for (const v of cells) for (const l of String(v).split(/\n/)) { const q = nfc(l); if (q && !/^[a-z]\.\s/i.test(q) && !/^Trang \d/i.test(q)) out.yk.push(q.replace(/^[•◦\-–\s]+/, "")); }
    }
    out.d = d; return out;
  }

  // ---------- phát hiện ----------
  const REL = { FS: "xong", SS: "bắt đầu", FF: "xong", SF: "bắt đầu" };
  function detect({ tasks, now, F, fl, diaries, space, holidays }) {
    const by = new Map(tasks.map(t => [t.code, t])), A = [], add = (lv, kind, code, title, text, codes, n) => A.push({ lv, kind, code, title, text, codes: codes || [], n: n || 0 });
    const open = tasks.filter(t => t.p < 0.9995), crit = c => fl.get(c) === 0;
    const D = (diaries || []).filter(x => x.d && x.d <= now).sort((a, b) => b.d - a.d), seen = new Map();
    for (const x of D) for (const l of x.lines) for (const c of codesOf(l, tasks.filter(t => t.hm === l.hm))) if (!seen.has(c)) seen.set(c, { d: x.d, text: l.text });
    const bad = (t, p) => { const q = by.get(p.code); return q && (p.type === "FS" ? q.p < 0.9995 : p.type === "SS" ? q.p <= 0 : false) ? q : null; };
    for (const t of open) {
      const s = status(t, t.p, now);
      if (t.p > 0) for (const p of t.pre) { const q = bad(t, p); if (q && (p.type !== "FS" || outOfOrder(t, q))) {
        const nk = seen.get(t.code);
        add(3, "trinhtu", t.code, "Sai trình tự: " + t.label, `Đã làm ${pct(t.p)} trong khi "${q.label}" (${q.code}) mới đạt ${pct(q.p)}. ${p.src === "file" ? "File tiến độ" : "Quy tắc kỹ thuật"} yêu cầu công tác đó phải ${REL[p.type]} trước.` + (nk ? ` Nhật ký ${vn(nk.d, false)} ghi: "${nk.text}".` : ""), [q.code], 50);
      } }
      if (s.k === "late") { const sh = F.get(t.code), kids = successors(tasks, t.code).filter(x => x.t.p < 0.9995); const blocked = t.p <= 0 ? t.pre.map(p => p.type === "FS" ? bad(t, p) : null).filter(Boolean) : [];
        add(crit(t.code) ? 3 : 2, "tre", t.code, s.text + ": " + t.label, `Thực tế ${pct(t.p)}, kế hoạch ${pct(planAt(t, now))}. Dự báo xong ${vn(sh.ef)}` + (sh.ef > t.end ? ` (lùi ${sh.ef - t.end} ngày)` : "") + "." + (blocked.length ? ` Đang chờ: ${blocked.map(q => q.label).join("; ")}.` : "") + (kids.length ? ` Kéo theo ${kids.length} công tác nối trực tiếp.` : ""), kids.map(x => x.t.code), s.n); }
      if (s.k === "risk") add(crit(t.code) || planAt(t, now) - t.p >= 0.2 ? 2 : 1, "nguyco", t.code, "Nguy cơ chậm: " + t.label, `${s.text}. Thực tế ${pct(t.p)}, kế hoạch ${pct(planAt(t, now))}, hạn ${vn(t.end)}.`, [], 0);
      if (t.p <= 0) for (const p of t.pre) if (p.src === "file" && (p.type === "FS" || p.type === "SS")) { const q = by.get(p.code), e = p.type === "FS" ? q.end + 1 + p.lag : q.start + p.lag; if (e > t.start) add(1, "kehoach", t.code, "Kế hoạch chưa khớp quan hệ: " + t.label, `Kế hoạch bắt đầu ${vn(t.start)}, nhưng theo quan hệ ${p.type}${p.lag ? "+" + p.lag : ""} với "${q.label}" thì sớm nhất là ${vn(e)}.`, [q.code], e - t.start); }
      const nk = seen.get(t.code);
      if (t.p <= 0 && nk) add(2, "nhatky", t.code, "Nhật ký có, tiến độ ghi 0%: " + t.label, `Nhật ký ${vn(nk.d)} ghi "${nk.text}" nhưng % thực tế vẫn 0%. Cần cập nhật hoặc kiểm tra lại.`, [], 10);
      if (t.p > 0 && D.length >= 4 && !(nk && now - nk.d <= 7)) add(1, "nhatky", t.code, "Làm dở, nhật ký không nhắc: " + t.label, `Mới đạt ${pct(t.p)} nhưng ${nk ? "lần cuối nhật ký nhắc là " + vn(nk.d) : D.length + " nhật ký đang có không nhắc tới"}. Có thể đang dừng hoặc quên cập nhật %.`, [], 5);
      if (!t.pre.length && !successors(tasks, t.code).length) add(1, "kehoach", t.code, "Chưa nối quan hệ: " + t.label, "Công tác chưa có công tác trước và sau nên phần mềm không tính được ảnh hưởng dây chuyền.", [], 0);
    }
    for (const [a, list, zone, why] of space || []) { const t = by.get(a); if (!t || t.p >= 0.9995) continue; const f = F.get(a);
      const hit = list.map(c => by.get(c)).filter(q => q && q.p < 0.9995 && F.get(q.code).es <= f.ef && F.get(q.code).ef >= f.es); if (!hit.length) continue;
      const s = Math.max(f.es, now, Math.min(...hit.map(q => F.get(q.code).es))), e = Math.min(f.ef, Math.max(...hit.map(q => F.get(q.code).ef)));
      add(2, "matbang", a, "Chồng mặt bằng " + zone + ": " + t.label, `Dự báo từ ${vn(s, false)} đến ${vn(e, false)} sẽ ${why}. Cần chia khu hoặc đổi thứ tự.`, hit.map(q => q.code), e - s + 1); }
    const fin = finishOf(tasks, F); // mùng 1 Tết Nguyên đán
    for (const tet of ["2027-02-06", "2028-01-26"]) { const d = toDay(tet); if (now < d && fin >= d - 2 && !(holidays || []).some(h => Math.abs(h - d) <= 5)) add(2, "kehoach", null, "Dự báo chưa trừ nghỉ Tết", `Dự báo hoàn thành ${vn(fin)} đi qua Tết Nguyên đán (mùng 1 là ${vn(d)}), nhưng bảng "Ngày nghỉ" trong file tiến độ chưa có Tết. Ngày xong thật sẽ muộn hơn.`, open.filter(t => F.get(t.code).ef >= d - 2).map(t => t.code), 0); }
    if (D.length) for (const hm of new Set(tasks.map(t => t.hm))) { const n = D[0].workers[hm]; if (!n) continue;
      const act = open.filter(t => t.hm === hm && (t.p > 0 || t.start <= now)); if (act.length && n / act.length < 5) add(2, "nhanluc", null, "Nhân lực mỏng ở " + hm, `Nhật ký ${vn(D[0].d)} có ${n} công nhân, trong khi ${act.length} công tác đã tới lúc phải làm, trung bình ${(n / act.length).toFixed(1).replace(".", ",")} người mỗi công tác.`, act.map(t => t.code), 0); }
    A.sort((x, y) => y.lv - x.lv || y.n - x.n); return { alerts: A, seen, diaries: D };
  }
  return { toDay, iso, vn, today, nfc, pct, clamp, parseSchedule, parseOS, setW, theoOs, doiPct, luc, wd, rate, addRules, planAt, actualAt, status, overall, topo, forecast, finishOf, floats, successors, impact, matchLine, codesOf, outOfOrder, parseDiary, detect };
});
