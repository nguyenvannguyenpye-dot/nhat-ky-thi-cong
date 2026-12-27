// Các bước thi công của một khối. Mỗi bước gắn với một đoạn a..b phần trăm của một mã công tác, hoặc xảy ra sau khi một mã xong một số ngày (tháo cốp pha).
// Ngày của từng bước trong cùng một mã là ước tính theo trình tự, không phải số ghi nhận.
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.Buoc = f(); })(typeof self !== "undefined" ? self : this, function () {
  const cl = x => Math.max(0, Math.min(1, x)), OK = .9995;
  // f(mã, ngày) -> 0..1. Trả về hàm tính theo khối, có nhớ kết quả.
  function make(f, d0, d1) {
    const mem = new Map(), xong = c => { if (!mem.has(c)) { let r = Infinity; if (f(c, d1) >= OK) { let lo = d0 - 1, hi = d1; while (hi - lo > 1) { const m = (lo + hi) >> 1; f(c, m) >= OK ? hi = m : lo = m; } r = hi; } mem.set(c, r); } return mem.get(c); };
    // giáo, ván khuôn, thép dầm sàn (có s.doi) chỉ hiện khi cột bên dưới đã đổ xong 24 giờ và tháo cốp pha; s.qua là mã đổ sàn: sàn đổ xong trước cả ngày ghi cột xong thì số ghi của cột thiếu, không chờ
    const cho = (s, d) => !!s.doi && d < xong(s.doi) + 1 && !(s.qua && (f(s.qua, d) > 0 || xong(s.qua) <= xong(s.doi)) && xong(s.qua) < Infinity);
    const q1 = (s, d) => cho(s, d) ? 0 : s.sau ? cl((d - xong(s.sau) - s.ngay) / (s.dai || 1)) : (p => p >= OK ? 1 : cl((p - (s.a || 0)) / (((s.b == null ? 1 : s.b) - (s.a || 0)) || 1)))(f(s.c, d));
    const state = (e, d) => { const q = {}; for (const s of e.buoc || []) q[s.k] = q1(s, d); return q; };
    // ngày đầu tiên bước bắt đầu và ngày xong, null nếu ngoài khoảng xét
    function ngay(s) {
      if (s.sau) { const x = xong(s.sau); return x === Infinity ? [null, null] : [x + s.ngay + 1, x + s.ngay + (s.dai || 1)]; }
      let a = null, b = null; for (let d = d0; d <= d1; d++) { const v = q1(s, d); if (v > 0 && a == null) a = d; if (v >= OK) { b = d; break; } } return [a, b];
    }
    return { state, ngay, xong };
  }
  // trạng thái khi xem tới hết bước thứ i
  const den = (e, i) => Object.fromEntries((e.buoc || []).map((s, j) => [s.k, j <= i ? 1 : 0]));
  // bước đang làm: bước cuối cùng đã bắt đầu, ưu tiên bước dở dang
  const dang = (e, q) => { let r = -1; (e.buoc || []).forEach((s, i) => { if (q[s.k] > 0) r = i; }); const i = (e.buoc || []).findIndex(s => q[s.k] > 0 && q[s.k] < OK); return i >= 0 ? i : r; };
  return { make, den, dang };
});
