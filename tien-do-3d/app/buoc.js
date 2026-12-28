// Các bước thi công của một khối. Mỗi bước gắn với một đoạn a..b phần trăm của một mã công tác, hoặc xảy ra sau khi một mã xong một số ngày (tháo cốp pha).
// Ngày của từng bước trong cùng một mã là ước tính theo trình tự, không phải số ghi nhận.
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.Buoc = f(); })(typeof self !== "undefined" ? self : this, function () {
  const cl = x => Math.max(0, Math.min(1, x)), OK = .9995;
  // f(mã, ngày) -> 0..1. Trả về hàm tính theo khối, có nhớ kết quả.
  // o.xn(id khối, bước) -> { d, uoc } | null: ngày đã xác nhận tháo ván khuôn, giáo dầm sàn (uoc = chỉ biết đã tháo trước ngày d); o.now: hôm nay. Không truyền o thì mọi việc tháo tính theo số ngày ước tính (dùng cho kế hoạch).
  function make(f, d0, d1, o) {
    const mem = new Map(), dat = (c, m) => { const k = c + "|" + m; if (!mem.has(k)) { let r = Infinity; if (f(c, d1) >= m) { let lo = d0 - 1, hi = d1; while (hi - lo > 1) { const g = (lo + hi) >> 1; f(c, g) >= m ? hi = g : lo = g; } r = hi; } mem.set(k, r); } return mem.get(k); };
    const xong = (c, den) => dat(c, den == null ? OK : den - 5e-4), bat = c => dat(c, 1e-6);   // ngày đầu tiên mã đạt mức den (mặc định xong hẳn), ngày đầu tiên mã có khối lượng
    // giáo, ván khuôn, thép dầm sàn (có s.doi) chỉ hiện khi cột bên dưới đã đổ xong 24 giờ và tháo cốp pha; s.qua là mã đổ sàn: sàn đổ xong trước cả ngày ghi cột xong thì số ghi của cột thiếu, không chờ
    const cho = (s, d) => !!s.doi && d < xong(s.doi, s.dm) + 1 && !(s.qua && (f(s.qua, d) > 0 || xong(s.qua) <= xong(s.doi, s.dm)) && xong(s.qua) < Infinity);
    // Việc tháo dỡ: ngày bắt đầu (trừ 1) và số ngày. Ván khuôn, giáo dầm sàn (khối có bước thaoch) chỉ coi là đã tháo khi có ảnh, nhật ký hoặc người dùng xác nhận; chưa xác nhận thì sớm nhất là sau hôm nay.
    // s.tang: mã đổ sàn tầng trên, chưa đổ xong thì cây chống tầng này còn phải đỡ.
    // Bước chưa có mã trong file (s.kh, không có s.c): khung Kế hoạch xếp tạm sau mốc s.kh cho đủ trình tự, khung Thực tế để là chưa làm.
    const tam = s => !o && s.kh && !s.c && !s.sau ? s.kh : s;
    const canXn = (e, s) => !!(o && e && s.sau && /^thao/.test(s.k) && e.buoc.some(b => b.k === "thaoch"));
    const thao = (s, e) => { const n = s.dai || 1, u = Math.max(xong(s.sau, s.den) + s.ngay, s.tang ? xong(s.tang) : -Infinity); if (!canXn(e, s)) return [u, n]; const c = o.xn(e.id, s.k) || (s.k === "thao" ? o.xn(e.id, "thaoch") : null); return c ? [(c.uoc ? Math.min(u + n, c.d) : c.d) - n, n] : [Math.max(u, o.now), n]; };
    const q1 = (g, d, e) => { const s = tam(g); return !s.c && !s.sau ? 0 : cho(s, d) ? 0 : s.sau ? (t => cl((d - t[0]) / t[1]))(thao(s, e)) : (p => p >= OK ? 1 : cl((p - (s.a || 0)) / (((s.b == null ? 1 : s.b) - (s.a || 0)) || 1)))(f(s.c, d)); };
    // Không cho bước sau vượt bước trước, dù % trong file có ghi chồng nhau: bước sau chỉ làm trên phần bước trước đã xong.
    // Riêng dầm sàn: giáo đạt 50% mới lắp ván khuôn, ván khuôn đạt 50% mới lắp thép, mọi việc trước xong hết mới đổ bê tông. File đã ghi đổ xong thì các bước trước coi như xong.
    // e.xk: mã đổ sàn tựa lên cột này. Sàn đã đổ thì cột bên dưới chắc chắn đã đổ và tháo cốp pha, dù file ghi cột chưa đủ 100%.
    // o.dat(id khối, bước) -> [{ d, p }]: khối lượng thực tế người dùng nhập trên 3D. Từ ngày nhập trở đi hình theo số này, cộng thêm phần file tiến độ ghi tăng sau đó; trước ngày nhập thì không vượt quá số này.
    function theoDo(L, s, d, e, q) { const x = L.filter(y => y.d <= d).pop(); if (!x) return Math.min(q, L[0].p); const m = q1(s, x.d, e); return m >= OK || q <= m ? x.p : q >= OK ? 1 : x.p + (1 - x.p) * (q - m) / (1 - m); }
    function tho(e, d) {
      const q = {}, x = e.xk && d >= bat(e.xk), B = e.buoc || []; for (const s of B) q[s.k] = x && !/^(trat|son)$/.test(s.k) ? 1 : q1(s, d, e); if (!o || !o.dat) return q;
      // đã nhập bước sau thì các bước trước ít nhất cũng phải tới mức cho làm bước đó
      B.forEach((s, i) => { const L = !s.sau && !(x && !/^(trat|son)$/.test(s.k)) && o.dat(e.id, s.k); if (!L) return; const v = q[s.k] = theoDo(L, s, d, e, q[s.k]); if (!(v > 0) || !L.some(y => y.d <= d)) return; const san = B.some(b => b.k === "giao"); for (const t of B.slice(0, i)) if (!t.sau && t.k !== "lap" && !(o.dat(e.id, t.k) && s.k !== "bt")) q[t.k] = Math.max(q[t.k], san && s.k === "bt" ? 1 : san ? Math.max(.5, v) : v); }); return q;
    }
    function state(e, d) {
      const q = tho(e, d), L = (e.buoc || []).filter(s => !s.sau && s.k !== "lap"), san = L.some(s => s.k === "giao"); let xg = -1; L.forEach((s, i) => { if (/^bt/.test(s.k) && q[s.k] >= OK) xg = i; });
      L.forEach((s, i) => { if (i < xg) { q[s.k] = 1; return; } if (!i) return; const t = q[L[i - 1].k]; if (san && s.k === "bt") { if (t < OK) q.bt = 0; return; }
        const m = san && s.k === "van" ? q.giao : san && s.k === "thep" ? t : 1; q[s.k] = m < .5 ? 0 : Math.min(q[s.k], t); }); return q;
    }
    // các bước trong file ghi chạy trước bước phải xong trước nó: [bước, % theo file, % được phép]
    const vuot = (e, d) => { const a = tho(e, d), b = state(e, d); return (e.buoc || []).filter(s => a[s.k] > b[s.k] + .02).map(s => [s, a[s.k], b[s.k]]); };
    // ngày đầu tiên bước bắt đầu và ngày xong, null nếu ngoài khoảng xét
    function ngay(s, e) {
      if (s.sau) { const [x, n] = thao(s, e), m = e && e.xk ? Math.min(x + n, bat(e.xk)) : x + n; return x === Infinity && m === Infinity ? [null, null] : [m - n + 1, m]; }
      let a = null, b = null; for (let d = d0; d <= d1; d++) { const v = e ? state(e, d)[s.k]  : q1(s, d, e); if (v > 0 && a == null) a = d; if (v >= OK) { b = d; break; } } return [a, b];
    }
    return { state, ngay, xong, vuot, chuaXn: (e, s) => canXn(e, s) && !o.xn(e.id, s.k) && !(s.k === "thao" && o.xn(e.id, "thaoch")) && xong(s.sau, s.den) + s.ngay < o.now, canXn };
  }
  // trạng thái khi xem tới hết bước thứ i
  const den = (e, i) => Object.fromEntries((e.buoc || []).map((s, j) => [s.k, j <= i ? 1 : 0]));
  // bước đang làm: bước cuối cùng đã bắt đầu, ưu tiên bước dở dang
  const dang = (e, q) => { let r = -1; (e.buoc || []).forEach((s, i) => { if (q[s.k] > 0) r = i; }); const i = (e.buoc || []).findIndex(s => q[s.k] > 0 && q[s.k] < OK); return i >= 0 ? i : r; };
  return { make, den, dang };
});
