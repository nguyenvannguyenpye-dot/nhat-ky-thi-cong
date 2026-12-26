// Phân tích dự báo: vì sao chậm, ảnh hưởng bao nhiêu ngày, có thể xử lý thế nào. Chỉ là quy tắc trên số liệu đang có; người dùng quyết định.
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(require("./engine.js"), require("./hoso.js")); else root.PhanTich = f(root.Engine, root.HoSo); })(this, function (E, H) {
  const day1 = x => (x * 100).toFixed(1).replace(".", ",") + "%", avg = L => L.reduce((a, b) => a + b, 0) / L.length;
  // xây, trát, lợp có thể chia khu làm gối; phần kết cấu thì không gợi ý vì phải chờ cường độ và nghiệm thu
  const SOFT = /xây|trát|trác|lợp|xà gồ|ốp|lát|sơn/i;
  // tốc độ thật (phần/ngày) giữa hai mốc ghi nhận: mốc cuối và mốc cũ hơn ít nhất 3 ngày, ưu tiên khoảng 7 ngày
  function speed(t, hist, now) {
    const L = hist.filter(x => x.d <= now && x.pct[t.code] != null); if (L.length < 2) return null; const b = L[L.length - 1], c = L.filter(x => b.d - x.d >= 3 && b.d - x.d <= 21); if (!c.length) return null;
    const a = c.reduce((m, x) => Math.abs(b.d - x.d - 7) < Math.abs(b.d - m.d - 7) ? x : m), v = (b.pct[t.code] - a.pct[t.code]) / (b.d - a.d); return { v: Math.max(0, v), days: b.d - a.d, from: a.d, to: b.d };
  }
  const rem = t => Math.max(1, Math.ceil(t.dur * (1 - t.p) - 1e-9));
  function make({ tasks, now, hist, diaries, db }) {
    const order = E.topo(tasks), F = E.forecast(tasks, now, null, order), fin = E.finishOf(tasks, F), plan = Math.max(...tasks.map(t => t.end)), by = new Map(tasks.map(t => [t.code, t])), open = tasks.filter(t => t.p < .9995);
    const finW = d => E.finishOf(tasks, E.forecast(tasks, now, d, order)), D = (diaries || []).filter(x => x.d && x.d <= now).sort((a, b) => b.d - a.d);
    // giữ nguyên tốc độ mấy ngày qua thì xong lúc nào
    const slow = {}; let known = 0; for (const t of open) if (t.p > 0) { const s = speed(t, hist, now); if (s && s.v > 0) { known++; const d = Math.min(180, Math.ceil((1 - t.p) / s.v)) - rem(t); if (d > 0) slow[t.code] = d; } }
    const pace = known ? finW(slow) : null;
    // chuỗi quyết định ngày xong, đi ngược từ công tác xong cuối cùng
    const chain = []; { let t = open.filter(x => F.get(x.code).ef === fin)[0]; const seen = new Set(); while (t && !seen.has(t.code)) { seen.add(t.code); chain.unshift(t); const f = F.get(t.code), me = t; t = f.by ? by.get(f.by) : t.pre.map(p => by.get(p.code)).find(q => q && q.p < .9995 && me.p > 0 && F.get(q.code).ef === f.ef); } }
    const cut = t => { const k = rem(t) - 1; if (k < 1) return { k: 0, g: 0 }; const n = Math.min(k, Math.max(1, Math.round(rem(t) / 3))); return { k: n, g: fin - finW({ [t.code]: -n }) }; };
    // công tác này chậm làm ngày xong chung lùi bao nhiêu: so với trường hợp nó xong ngay
    const effect = t => { const a = tasks.map(x => x.code === t.code ? Object.assign({}, x, { p: 1 }) : x); return Math.max(0, fin - E.finishOf(a, E.forecast(a, now))); };
    const men = (n, a, b) => { const L = D.slice(a, b).map(x => x.workers[n]).filter(x => x > 0); return L.length ? avg(L) : null; };

    function why(t) {
      const C = [], A = [], s = E.status(t, t.p, now), f = F.get(t.code), add = text => C.push({ text }), act = (text, o) => A.push(Object.assign({ text, code: t.code }, o)); if (t.p >= .9995) return { causes: C, acts: A };
      const wait = f.by && by.get(f.by), sp = speed(t, hist, now), c = cut(t), gain = c.g > 0 ? ` Rút được ${c.k} ngày ở đây thì ngày xong chung sớm ${c.g} ngày.` : "";
      if (t.p <= 0 && wait && wait.p < .9995) { add(`Đang chờ "${wait.label}" (mới ${E.pct(wait.p)}, dự báo xong ${E.vn(F.get(wait.code).ef)}).`); const w = cut(wait); act(`Ưu tiên người và vật tư cho "${wait.label}" trước.` + (w.g > 0 ? ` Rút được ${w.k} ngày ở đó thì ngày xong chung sớm ${w.g} ngày.` : ""), { code: wait.code }); }
      else if (t.p <= 0 && now > t.start) { add(`Không bị công tác trước chặn nhưng ${now - t.start} ngày rồi chưa bắt đầu.`); act("Chốt với nhà thầu ngày bắt đầu, tổ đội và vật tư." + gain); }
      if (t.p > 0) {
        if (sp && sp.v < 1e-6) { add(`Từ ${E.vn(sp.from, false)} đến ${E.vn(sp.to, false)} phần trăm không tăng, có thể đang dừng hoặc chưa cập nhật.`); act("Kiểm tra hiện trường xem đang dừng vì thiếu người, thiếu vật tư hay chờ nghiệm thu." + gain); }
        else if (sp) { const left = t.end - now, need = left > 0 ? (1 - t.p) / left : null; if (need == null || need > sp.v * 1.1) { add(`${sp.days} ngày qua mỗi ngày làm được ${day1(sp.v)}` + (need ? `, muốn kịp hạn ${E.vn(t.end)} cần ${day1(need)} mỗi ngày.` : `, theo tốc độ này còn khoảng ${Math.ceil((1 - t.p) / sp.v)} ngày nữa mới xong.`)); act((need ? `Tăng năng suất lên khoảng ${(need / sp.v).toFixed(1).replace(".", ",")} lần (thêm tổ đội hoặc tăng ca) để kịp hạn.` : "Hạn đã qua, chốt lại ngày xong mới và tăng tổ đội hoặc tăng ca.") + gain); } }
        else if (s.k === "late" || s.k === "risk") { add(`Mới đạt ${E.pct(t.p)}, kế hoạch tới hôm nay là ${E.pct(E.planAt(t, now))}.`); act("Tăng tổ đội hoặc tăng ca cho công tác này." + gain); }
        const L = D.slice(0, 5); if (L.length >= 4 && !L.some(x => x.lines.some(l => l.hm === t.hm && E.codesOf(l, [t]).length))) add(`${L.length} nhật ký gần nhất không nhắc tới công tác này.`);
      }
      for (const r of db ? db.recs : []) if (H.open(r) && r.codes.includes(t.code) && r.type !== "HT-QD") { const n = Math.max(0, now - H.day(r)); add(`${H.TYPES[r.type].name}${r.no ? " số " + r.no : ""} chưa xong, đã ${n} ngày${r.title ? ": " + r.title : ""}.`); act(`Xử lý dứt ${r.no ? "hồ sơ số " + r.no : `"${r.title || H.TYPES[r.type].name}"`}, giao người và hạn cụ thể.`); }
      // gối đầu: chỉ với việc hoàn thiện, nối kiểu "xong rồi mới làm" trong file tiến độ
      for (const x of E.successors(tasks, t.code)) if (x.link.type === "FS" && x.link.src === "file" && x.t.p <= 0 && SOFT.test(t.name) && SOFT.test(x.t.name)) { const B = tasks.map(q => q.code === x.t.code ? Object.assign({}, q, { pre: q.pre.map(p => p.code === t.code ? Object.assign({}, p, { type: "SS", lag: Math.ceil(t.dur / 2) }) : p) }) : q), g = fin - E.finishOf(B, E.forecast(B, now)); if (g > 0) act(`Chia khu để làm gối "${x.t.label}" khi công tác này được khoảng một nửa. Ngày xong chung sớm ${g} ngày, nếu kỹ thuật cho phép.`); }
      const seen = new Set(); return { causes: C, acts: A.filter(a => !seen.has(a.text) && seen.add(a.text)), effect: effect(t) };
    }
    // nguyên nhân chung của hạng mục: nhân lực, thời tiết
    function general() {
      const L = [], hm = tasks[0].hm, n1 = men(hm, 0, 3), n0 = men(hm, 3, 10), on = open.filter(x => x.p > 0 || x.start <= now).length, wet = D.slice(0, 7).filter(x => /mưa/i.test(x.weather || "")).length;
      if (n1 && n0 && n1 < n0 * .8) L.push({ text: `Nhân lực ${hm} giảm từ khoảng ${Math.round(n0)} xuống ${Math.round(n1)} người mỗi ngày.`, act: `Yêu cầu nhà thầu bổ sung lại ít nhất ${Math.ceil(n0 - n1)} người.` });
      if (n1 && on > 1 && n1 / on < 5) L.push({ text: `${hm} có khoảng ${Math.round(n1)} người cho ${on} công tác đã tới lúc phải làm.`, act: "Dồn người vào các công tác quyết định ngày xong trước, tạm giãn công tác còn dự trữ." });
      if (wet >= 2) L.push({ text: `${wet} trong 7 nhật ký gần nhất có mưa.`, act: "Chuẩn bị bạt che và xếp việc trong nhà vào ngày mưa." }); return L;
    }
    // còn phải chờ lâu công tác khác thì nút thắt nằm ở công tác đó, không kể ở đây
    const stuck = t => { const q = t.p <= 0 && F.get(t.code).by && by.get(F.get(t.code).by); return !!q && q.p < .9995 && F.get(q.code).ef - now > 3; };
    // các công tác kéo lùi ngày xong nhiều nhất trong số việc đang làm hoặc đã tới lúc làm
    const top = () => open.filter(t => { const s = E.status(t, t.p, now).k; return chain[0] === t || ((s === "late" || s === "risk") && !stuck(t)); }).map(t => ({ t, e: effect(t) })).sort((a, b) => b.e - a.e || a.t.end - b.t.end).slice(0, 5).map(x => Object.assign({ t: x.t }, why(x.t)));
    return { fin, plan, pace, known, chain, why, top, general, F };
  }
  return { make, speed };
});
