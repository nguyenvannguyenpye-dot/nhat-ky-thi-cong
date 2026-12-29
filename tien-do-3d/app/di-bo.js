// Đi bộ trong nhà: tìm mặt đứng được, tường cột chặn, bước lên bậc thang. Chỉ tính hình học (m, z hướng lên), không phụ thuộc three.js.
// Danh sách khối vào: [{ e, Z: cao độ đỉnh từng mảnh (tường xây dở) | null, n: số mảnh đang có | null, cat: (x, y, z) → còn phần này | null }]
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(require("./khoi.js"), require("./sua.js")); else root.DiBo = f(root.Khoi, root.Sua); })(typeof self !== "undefined" ? self : this, function (Khoi, Sua) {
  const MAT = 1.6, BAC = .45, DAU = 1.7, R = .22, HUT = 1, trong = Khoi.trong;
  // cửa, kính và phần cửa thép: đi qua được
  const quaDuoc = e => /^(cua|kinh)$/.test(e.vat) || /^cua/.test(e.id) || /^(khung|kính|cửa)/i.test(e.name || "");
  const kc2 = (p, P) => { let d = 1e9; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(p[0] - a[0] - u * t, p[1] - a[1] - v * t)); } return d; };
  function make(DS, dat) {
    const O = new Map(), o1 = 1.5, nen = dat == null ? -.65 : dat; let n = 0;
    for (const { e, Z, n: gh, cat } of DS) { const qua = quaDuoc(e); (e.geo || []).forEach((g, i) => { if (gh != null && i >= gh) return; if (Z && Z[i] < -999) return; if (g.k === "bar" && qua) return; const b = Sua.hop(g), z1 = Z ? Math.min(b[5], Z[i]) : b[5], o = { g, b, z1, qua, cat }; if (z1 <= b[2]) return; n++; for (let x = Math.floor((b[0] - R) / o1); x <= Math.floor((b[3] + R) / o1); x++) for (let y = Math.floor((b[1] - R) / o1); y <= Math.floor((b[4] + R) / o1); y++) { const k = x * 4096 + y; (O.get(k) || O.set(k, []).get(k)).push(o); } }); }
    const o = (x, y) => O.get(Math.floor(x / o1) * 4096 + Math.floor(y / o1)) || [];
    // cao độ mặt trên của mảnh tại điểm (x, y), null nếu điểm nằm ngoài. t: phần của tấm đứng
    function dinh(q, x, y) {
      const { g, b, z1 } = q; if (x < b[0] || x > b[3] || y < b[1] || y > b[4] || q.cat && !q.cat(x, y, z1)) return null; if (g.k === "ex") return trong([x, y], g.o, g.h) ? z1 : null;
      if (g.k === "quad") { const P = g.p, u = [0, 1, 2].map(i => P[1][i] - P[0][i]), v = [0, 1, 2].map(i => P[2][i] - P[0][i]), nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0]; if (Math.abs(nz) < .5 * Math.hypot(nx, ny, nz) || !trong([x, y], P)) return null; return P[0][2] - (nx * (x - P[0][0]) + ny * (y - P[0][1])) / nz; }
      if (g.k === "dung") { const s = (x - g.a[0]) * g.u[0] + (y - g.a[1]) * g.u[1], t = -(x - g.a[0]) * g.u[1] + (y - g.a[1]) * g.u[0]; if (Math.abs(t) > g.t / 2) return null; const S = g.o.map(p => p[0]); return s >= Math.min(...S) && s <= Math.max(...S) ? z1 : null; } return null;
    }
    // mặt sàn cao nhất mà chân bước tới được từ cao độ z
    function san(x, y, z) { let m = z + BAC >= nen ? nen : null; for (const q of o(x, y)) { if (q.qua || q.z1 > z + BAC + 1.2 && q.g.k !== "quad" || q.b[2] > z + BAC) continue; const v = dinh(q, x, y); if (v != null && v <= z + BAC && (m == null || v > m)) m = v; } return m; }
    // người đứng ở (x, y), chân ở cao độ z có vướng tường, cột, trần thấp không
    function vuong(x, y, z, cua) {
      const a = z + BAC + .02, c = z + DAU; for (const q of o(x, y)) {
        const { g, b, z1 } = q; if ((q.qua && !cua) || b[2] >= c || z1 <= a || x < b[0] - R || x > b[3] + R || y < b[1] - R || y > b[4] + R) continue; if (q.cat && !q.cat(x, y, (a + c) / 2)) continue;
        if (g.k === "ex") { if (trong([x, y], g.o, g.h) || kc2([x, y], g.o) < R || (g.h || []).some(h => kc2([x, y], h) < R)) return true; }
        else if (g.k === "dung") { const s = (x - g.a[0]) * g.u[0] + (y - g.a[1]) * g.u[1], t = -(x - g.a[0]) * g.u[1] + (y - g.a[1]) * g.u[0]; if (Math.abs(t) > g.t / 2 + R) continue; for (const w of [-R, 0, R]) for (const h of [a + .05, (a + c) / 2, c - .05]) if (h < z1 && trong([s + w, h], g.o, g.h)) return true; }
        else if (g.k === "hoagio") return true;
        else if (g.k === "quad") { const v = dinh(q, x, y); if (v != null && v > a && v < c) return true; if (Math.abs(b[5] - b[2]) > .5 && v == null) { const P = g.p.map(p => [p[0], p[1]]); if (Math.min(b[3] - b[0], b[4] - b[1]) < .05 && kc2([x, y], P) < R) return true; } }
        else if (g.k === "bar") { const l = [0, 1, 2].map(i => g.b[i] - g.a[i]), d = Math.hypot(...l) || 1; for (let i = 0, N = Math.ceil(d / .2); i <= N; i++) { const p = g.a.map((v, j) => v + l[j] * i / N); if (p[2] > a && p[2] < c && Math.hypot(p[0] - x, p[1] - y) < R + Math.min(g.w, g.h) / 2) return true; } }
      } return false;
    }
    // đi một đoạn (dx, dy) từ p = [x, y, z chân]. chan: tường cột chặn, 2 thì cửa cũng chặn (để tìm chỗ thoáng). Trả về vị trí mới và lý do bị chặn
    function di(p, dx, dy, chan) {
      let [x, y, z] = p, vi = null; const l = Math.hypot(dx, dy), N = Math.max(1, Math.ceil(l / .08)); dx /= N; dy /= N;
      const thu = (u, v) => { const s = san(u, v, z); if (!chan) return s != null && Math.abs(s - z) <= BAC ? s : z; if (s == null || z - s > HUT) { vi = "hut"; return null; } if (vuong(u, v, s, chan === 2)) { vi = "tuong"; return null; } return s; };
      for (let i = 0; i < N; i++) { let s = thu(x + dx, y + dy); if (s != null) { x += dx; y += dy; z = s; continue; } if (dx && dy) { s = thu(x + dx, y); if (s != null) { x += dx; z = s; continue; } s = thu(x, y + dy); if (s != null) { y += dy; z = s; continue; } } break; } return { p: [x, y, z], vi };
    }
    const dungDuoc = (x, y, z) => { const s = san(x, y, z); return s != null && Math.abs(s - z) < .16 && !vuong(x, y, s) ? s : null; };
    // chỗ đứng thoáng trên mặt sàn cao độ z, gần điểm (x, y) nhất
    function choDung(z, x, y) { let tam = null; for (let r = 0; r < 45; r += .8) for (let i = 0, N = Math.max(1, Math.round(r * 7)); i < N; i++) { const t = i / N * 2 * Math.PI, u = x + r * Math.cos(t), v = y + r * Math.sin(t), s = dungDuoc(u, v, z); if (s == null) continue; const thoang = [0, 1, 2, 3].filter(k => di([u, v, s], 1.5 * Math.cos(k * Math.PI / 2), 1.5 * Math.sin(k * Math.PI / 2), 2).vi == null).length; if (thoang === 4) return [u, v, s]; if (!tam && thoang > 1) tam = [u, v, s]; } return tam; }
    return { san, vuong, di, dungDuoc, choDung, so: () => n };
  }
  // tầng đang đứng: mốc cao nhất không cao hơn chân
  const tang = (z, L) => L.filter(l => l.kc <= z + .3).sort((a, b) => b.kc - a.kc)[0] || null;
  return { make, tang, MAT, BAC, R };
});
