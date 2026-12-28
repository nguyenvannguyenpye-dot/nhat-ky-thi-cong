// Tìm cấu kiện và điểm trên mô hình từ vị trí ghi bằng chữ, ví dụ "Mái – Dầm DYm.1(40x50), trục (B-C)/3" hoặc "Tầng 2 – Ô sàn (C-D)/(2-3)".
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.ViTriLoi = f(); })(this, function () {
  const nf = s => String(s || "").normalize("NFC");
  function axes(s, G) {
    const X = new Map([...(G.x || []), ...(G.x2 || [])].map(a => [String(a[0]).toUpperCase(), a[1]])), Y = new Map([...(G.y || []), ...(G.y2 || [])].map(a => [String(a[0]).toUpperCase(), a[1]]));
    for (const m of nf(s).matchAll(/(\([^()]*\)|[A-Z]?\d{0,2}|\d{1,2})\s*\/\s*(\([^()]*\)|[A-Z]\d?|\d{1,2})/g)) {
      const mid = q => { const L = q.replace(/[()\s]/g, "").toUpperCase().split(/[-–]/); for (const [k, M] of [["x", X], ["y", Y]]) if (L.length <= 2 && L[0] && L.every(v => M.has(v))) return [k, L.reduce((a, v) => a + M.get(v), 0) / L.length]; return null; }, a = mid(m[1]), b = mid(m[2]);
      if (a && b && a[0] !== b[0]) return a[0] === "x" ? [a[1], b[1]] : [b[1], a[1]];
    }
    return null;
  }
  const top = e => { let lo = Infinity, hi = -Infinity; for (const g of e.geo || []) for (const z of g.k === "ex" ? [g.z0, g.z1] : g.k === "quad" ? g.p.map(p => p[2]) : [g.a[2], g.b[2]]) { lo = Math.min(lo, z); hi = Math.max(hi, z); } return [lo, hi]; };
  function locate(text, model) {
    const s = nf(text).toLowerCase(), lv = (s.match(/tầng\s*(\d+)/) || [])[1], kho = /nhà kho|trạm bơm|phòng bơm|bể nước/.test(s), tum = /\btum\b/.test(s), T = /thang/.test(s) && !/thang máy/.test(s) ? "thang" : /tường/.test(s) ? "tuong" : /dầm|sàn/.test(s) ? "san" : /cột/.test(s) ? "cot" : /móng/.test(s) ? "mong" : /\bbể\b|bể /.test(s) ? "be" : lv || /mái/.test(s) || tum ? "san" : null;
    if (!T) return null; let L = model.elements.filter(e => e.type === T); if (kho) L = L.filter(e => /kho/i.test(e.level)); else { L = L.filter(e => !/kho/i.test(e.level)); if (tum) L = L.filter(e => /tum/i.test(e.name)); else if (lv) L = L.filter(e => e.level === "Tầng " + +lv); else if (/mái/.test(s)) L = L.filter(e => e.level === "Mái" && !/tum/i.test(e.name)); else if (T !== "mong") return null; }
    if (!L.length || (L.length > 1 && T !== "mong")) return null; const p = axes(text, model.grid || {});
    if (T === "mong" && L.length > 1) { if (!p) return null; const d = e => { let b = [Infinity, Infinity, -Infinity, -Infinity]; for (const g of e.geo) for (const q of g.o || g.p || [g.a, g.b]) b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])]; return Math.hypot(Math.max(b[0] - p[0], 0, p[0] - b[2]), Math.max(b[1] - p[1], 0, p[1] - b[3])); }; L.sort((a, b) => d(a) - d(b)); }
    const e = L[0], z = top(e); return { el: e.id, pt: p ? [p[0], p[1], T === "san" || T === "mong" ? z[1] : (z[0] + z[1]) / 2] : null };
  }
  // trục gần nhất, để người đọc biên bản tìm được chỗ
  function near(p, G) { G = G || {}; const f = (A, v) => (A || []).length ? A.reduce((a, b) => Math.abs(b[1] - v) < Math.abs(a[1] - v) ? b : a)[0] : null, far = G.x2 && G.x && p[0] > G.x[G.x.length - 1][1] + 3, a = f(far ? G.x2 : G.x, p[0]), b = f(far ? G.y2 : G.y, p[1]); return a && b ? `Gần trục ${b}/${a}, cao độ ${p[2] >= 0 ? "+" : "−"}${Math.abs(p[2]).toFixed(2).replace(".", ",")}` : ""; }
  return { locate, axes, near };
});
