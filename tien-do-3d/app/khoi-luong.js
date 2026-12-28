// Bảng khối lượng theo hợp đồng: đọc file Excel chia khối lượng theo mã công tác, tính phần đã làm theo % của file tiến độ, cộng phát sinh.
// Hợp đồng theo đơn giá nên giá trị = khối lượng đã làm x đơn giá. Số nhập tay được ưu tiên hơn số tự tính.
// kld (trong ho-so.json): { tay: { "stt|mã": khối lượng đã làm }, nt: { "stt|mã": đã nghiệm thu }, ps: [{ id, ten, ma, dv, kl, dg, ly, ngay, ct, duyet }] }
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.KhoiLuong = f(); })(typeof self !== "undefined" ? self : this, function () {
  const OK = .9995, sach = s => String(s == null ? "" : s).normalize("NFC").replace(/\s+/g, " ").trim(), so = v => typeof v === "number" && isFinite(v) ? v : null, MA = /^HM\d+[A-Z]?-\d+[A-Z]?$/i;
  function cot(R, can) { for (let i = 0; i < Math.min(R.length, 15); i++) { const T = (R[i] || []).map(x => sach(x).toLowerCase()), C = {}; for (const [k, re] of Object.entries(can)) { const j = T.findIndex(t => re.test(t)); if (j < 0) break; C[k] = j; } if (Object.keys(C).length === Object.keys(can).length) return [i, C]; } return null; }
  // tờ chia theo mã và tờ hợp đồng, nhận theo tiêu đề cột. Tỷ lệ của mỗi dòng hợp đồng phải cộng đủ 100%
  function doc(sheets) {
    const loi = []; let dong = null, chia = null; for (const s of sheets) {
      const R = s.rows(), a = cot(R, { stt: /^stt/, ten: /^nội dung/, dv: /^đơn vị/, ma: /^mã công tác/, ty: /^tỷ lệ/ }); if (a && !chia) { chia = R.slice(a[0] + 1).filter(r => sach(r[a[1].stt])).map(r => ({ stt: sach(r[a[1].stt]), ma: MA.test(sach(r[a[1].ma])) ? sach(r[a[1].ma]).toUpperCase() : "", ty: so(r[a[1].ty]) || 0, tam: r.some(x => /^tạm chia/i.test(sach(x))) })); continue; }
      const b = cot(R, { stt: /^stt/, ten: /^nội dung/, dv: /^đơn vị/, hd: /^hợp đồng/, dc: /^điều chỉnh/, dg: /^đơn giá/ }); if (b && !dong) { let nhom = ""; dong = []; for (const r of R.slice(b[0] + 1)) { const t = sach(r[b[1].ten]), k = sach(r[b[1].stt]); if (!k) { if (t && !/^(cộng|tổng)/i.test(t)) nhom = t; continue; } dong.push({ stt: k, ten: t, dv: sach(r[b[1].dv]), hd: so(r[b[1].hd]) || 0, dc: so(r[b[1].dc]) || 0, dg: so(r[b[1].dg]) || 0, nhom }); } }
    }
    if (!dong || !chia) throw new Error("File cần có tờ chia theo mã và tờ hợp đồng"); const S = new Map(); for (const c of chia) S.set(c.stt, (S.get(c.stt) || 0) + c.ty);
    for (const d of dong) { const t = S.get(d.stt); if (t == null) { if (d.dc) { chia.push({ stt: d.stt, ma: "", ty: 1 }); loi.push(`Dòng ${d.stt} chưa có trong tờ chia theo mã`); } } else if (Math.abs(t - 1) > .002) loi.push(`Dòng ${d.stt} chia được ${Math.round(t * 1000) / 10}%, chưa đủ 100%`); } return { dong, chia, loi };
  }
  const khoa = (stt, ma) => stt + "|" + ma;
  // p(mã) -> % theo file tiến độ hoặc null. Trả về từng dòng hợp đồng kèm các phần chia
  function bang(D, p, kld) {
    const tay = (kld && kld.tay) || {}, nt = (kld && kld.nt) || {}, G = { tk: 0, lam: 0, nt: 0, tam: 0, chua: 0 };
    const dong = D.dong.map(d => {
      const M = new Map(); for (const c of D.chia) if (c.stt === d.stt) { const x = M.get(c.ma) || { ma: c.ma, ty: 0 }; x.ty += c.ty; x.tamChia = x.tamChia || c.tam; M.set(c.ma, x); }
      const phan = [...M.values()].map(c => { const k = khoa(d.stt, c.ma), tk = d.dc * c.ty, v = c.ma ? p(c.ma) : null, t = tay[k]; return { ...c, k, tk, p: v, tay: t != null, lam: t != null ? t : v == null ? null : v >= OK ? tk : tk * v, tam: t == null && v != null && v > 0 && v < OK, nt: nt[k] == null ? null : nt[k] }; });
      const cong = f => phan.reduce((a, x) => a + (x[f] || 0), 0), r = { ...d, phan, lam: cong("lam"), ntT: cong("nt"), tien: d.dc * d.dg, tienLam: cong("lam") * d.dg, tienNt: cong("nt") * d.dg }; G.tk += r.tien; G.lam += r.tienLam; G.nt += r.tienNt; G.tam += phan.reduce((a, x) => a + (x.tam ? x.lam * d.dg : 0), 0); G.chua += phan.reduce((a, x) => a + (x.lam == null ? x.tk * d.dg : 0), 0); return r;
    });
    const ps = phatSinh(kld); return { dong, tong: { ...G, ps: ps.duyet, psCho: ps.cho, quyetToan: G.lam + ps.duyet } };
  }
  function phatSinh(kld) { const L = ((kld && kld.ps) || []).slice().sort((a, b) => a.ngay < b.ngay ? -1 : a.ngay > b.ngay ? 1 : 0); let duyet = 0, cho = 0; const ds = L.map(x => { const t = x.kl * x.dg; if (x.duyet) duyet += t; else cho += t; return { ...x, tien: t, luyKe: duyet }; }); return { ds, duyet, cho }; }
  function kiemPs(x) { const y = { ten: sach(x.ten).slice(0, 200), ma: sach(x.ma), dv: sach(x.dv).slice(0, 20), kl: so(x.kl), dg: so(x.dg), ly: sach(x.ly).slice(0, 300), ngay: String(x.ngay || ""), ct: sach(x.ct).slice(0, 200), duyet: !!x.duyet }; const e = !y.ten ? "Cần ghi nội dung phát sinh" : !y.dv ? "Cần ghi đơn vị" : y.kl == null || !y.kl ? "Khối lượng phải là số, giảm thì ghi số âm" : y.dg == null || y.dg < 0 ? "Đơn giá phải là số, không âm" : !/^\d{4}-\d{2}-\d{2}$/.test(y.ngay) ? "Cần chọn ngày" : y.duyet && !y.ct ? "Đã duyệt thì cần ghi chứng từ" : ""; return e ? { loi: e } : { x: y }; }
  // các dòng hợp đồng có phần thuộc một mã công tác
  const cuaMa = (B, ma) => B.dong.flatMap(d => d.phan.filter(x => x.ma === ma).map(x => ({ d, x })));
  return { doc, bang, phatSinh, kiemPs, cuaMa, khoa };
});
