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
    // Không cho bước sau vượt bước trước, dù % trong file có ghi chồng nhau: bước sau chỉ làm trên phần bước trước đã xong.
    // Riêng dầm sàn: giáo đạt 50% mới lắp ván khuôn, ván khuôn đạt 50% mới lắp thép, mọi việc trước xong hết mới đổ bê tông. File đã ghi đổ xong thì các bước trước coi như xong.
    const tho = (e, d) => { const q = {}; for (const s of e.buoc || []) q[s.k] = q1(s, d); return q; };
    function state(e, d) {
      const q = tho(e, d), L = (e.buoc || []).filter(s => !s.sau && s.k !== "lap"), san = L.some(s => s.k === "giao"); let xg = -1; L.forEach((s, i) => { if (/^bt/.test(s.k) && q[s.k] >= OK) xg = i; });
      L.forEach((s, i) => { if (i < xg) { q[s.k] = 1; return; } if (!i) return; const t = q[L[i - 1].k]; if (san && s.k === "bt") { if (t < OK) q.bt = 0; return; }
        const m = san && s.k === "van" ? q.giao : san && s.k === "thep" ? t : 1; q[s.k] = m < .5 ? 0 : Math.min(q[s.k], t); }); return q;
    }
    // các bước trong file ghi chạy trước bước phải xong trước nó: [bước, % theo file, % được phép]
    const vuot = (e, d) => { const a = tho(e, d), b = state(e, d); return (e.buoc || []).filter(s => a[s.k] > b[s.k] + .02).map(s => [s, a[s.k], b[s.k]]); };
    // ngày đầu tiên bước bắt đầu và ngày xong, null nếu ngoài khoảng xét
    function ngay(s, e) {
      if (s.sau) { const x = xong(s.sau); return x === Infinity ? [null, null] : [x + s.ngay + 1, x + s.ngay + (s.dai || 1)]; }
      let a = null, b = null; for (let d = d0; d <= d1; d++) { const v = e ? state(e, d)[s.k] : q1(s, d); if (v > 0 && a == null) a = d; if (v >= OK) { b = d; break; } } return [a, b];
    }
    return { state, ngay, xong, vuot };
  }
  // trạng thái khi xem tới hết bước thứ i
  const den = (e, i) => Object.fromEntries((e.buoc || []).map((s, j) => [s.k, j <= i ? 1 : 0]));
  // bước đang làm: bước cuối cùng đã bắt đầu, ưu tiên bước dở dang
  const dang = (e, q) => { let r = -1; (e.buoc || []).forEach((s, i) => { if (q[s.k] > 0) r = i; }); const i = (e.buoc || []).findIndex(s => q[s.k] > 0 && q[s.k] < OK); return i >= 0 ? i : r; };
  return { make, den, dang };
});
