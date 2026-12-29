// Đo trên mô hình 3D: tính số đo từ các điểm [x, y, z] (m). Không phụ thuộc giao diện.
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.Do = f(); })(typeof self !== "undefined" ? self : this, function () {
  const kc = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), so = (v, n) => { const t = Math.abs(v).toFixed(n == null ? 3 : n).replace(".", ","); return (v < 0 && +t.replace(",", ".") ? "−" : "") + t; };
  const hai = (a, b) => ({ thang: kc(a, b), ngang: Math.hypot(b[0] - a[0], b[1] - a[1]), dung: b[2] - a[2], x: Math.abs(b[0] - a[0]), y: Math.abs(b[1] - a[1]) });
  const doan = P => P.slice(1).map((p, i) => kc(P[i], p)), dai = P => doan(P).reduce((a, b) => a + b, 0);
  // diện tích đa giác trong không gian (pháp tuyến Newell), lech: điểm lệch xa mặt phẳng nhất
  function dienTich(P) {
    const n = [0, 0, 0], c = [0, 1, 2].map(i => P.reduce((a, p) => a + p[i], 0) / P.length); P.forEach((p, i) => { const q = P[(i + 1) % P.length]; n[0] += (p[1] - q[1]) * (p[2] + q[2]); n[1] += (p[2] - q[2]) * (p[0] + q[0]); n[2] += (p[0] - q[0]) * (p[1] + q[1]); });
    const l = Math.hypot(...n); return { dt: l / 2, cv: dai([...P, P[0]]), lech: l < 1e-9 ? 0 : Math.max(...P.map(p => Math.abs(n.reduce((a, v, i) => a + v / l * (p[i] - c[i]), 0)))), nam: l > 1e-9 && Math.abs(n[2]) / l > .999, tam: c };
  }
  return { kc, so, hai, doan, dai, dienTich };
});
