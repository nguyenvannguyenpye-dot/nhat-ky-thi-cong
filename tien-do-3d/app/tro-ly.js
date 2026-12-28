// Trả lời câu hỏi của Claude (qua bộ kết nối trong ket-noi/): chỉ đọc số liệu phần mềm đang có và đưa ra dạng gọn, không sửa gì.
// Không có số liệu thì nói rõ là không có, để Claude không phải đoán.
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(require("./engine.js"), require("./hoso.js"), require("./nhip.js")); else root.TroLy = f(root.Engine, root.HoSo, root.Nhip); })(typeof self !== "undefined" ? self : this, function (E, H, N) {
  const p1 = x => (x * 100).toFixed(1).replace(".", ",") + "%", vn = d => d == null || !isFinite(d) ? null : E.vn(d), thuong = s => E.nfc(s).toLowerCase(), khongDau = s => thuong(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  // tìm theo từng chữ, gõ thiếu dấu vẫn ra
  const khop = (q, s) => { const a = khongDau(q).split(" ").filter(Boolean), b = khongDau(s); return a.every(w => b.includes(w)); };
  const loi = t => { throw new Error(t); }, gon = o => { for (const k of Object.keys(o)) if (o[k] == null || o[k] === "" || (Array.isArray(o[k]) && !o[k].length)) delete o[k]; return o; };
  // danh sách dài thì cắt và nói rõ còn bao nhiêu, để không tưởng nhầm là đã đủ
  const cat = (L, n) => ({ tong_so: L.length, ...(L.length > n ? { chu_y: `Chỉ liệt kê ${n} mục đầu trong ${L.length} mục, hãy lọc hẹp hơn để xem phần còn lại` } : {}), danh_sach: L.slice(0, n) });
  // nhận ngày/tháng/năm hoặc năm-tháng-ngày
  function ngay(s, md) { if (s == null || s === "") return md; const m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(String(s).trim()), t = m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : String(s).trim(), d = /^\d{4}-\d{2}-\d{2}$/.test(t) && !isNaN(Date.parse(t)) ? E.toDay(t) : null; return d && E.iso(d) === t ? d : loi(`Ngày "${s}" không đúng, ghi dạng ngày/tháng/năm, ví dụ 28/12/2026`); }
  const kieu = (now, d) => d > now ? "Dự báo" : "Thực tế", DG = { done: "Xong", doing: "Đúng kế hoạch", risk: "Nguy cơ chậm", late: "Chậm", todo: "Chưa đến ngày bắt đầu", na: "Chưa có tiến độ", thieu: "Bảng giám sát chưa ghi đủ %, chưa đánh giá được" };
  const LOC = { tre: s => s.k === "late", nguy_co: s => s.k === "risk", dang_lam: (s, p) => p > 0 && p < .9995, chua_lam: (s, p) => p <= 0, xong: s => s.k === "done", chua_xong: s => s.k !== "done" };

  // ---------- màn hạng mục ----------
  function hm(c) {
    const { S, model, HM, act, KIND, elState, B } = c, by = new Map(S.tasks.map(t => [t.code, t])), tenEl = id => { const e = model.elements.find(x => x.id === id); return e ? e.name + (e.level ? ", " + e.level.toLowerCase() : "") : id; };
    const co = () => S.tasks.length && S.curve ? 0 : loi(S.err || "Chưa có số liệu tiến độ của " + HM), viec = m => by.get(String(m || "").trim().toUpperCase()) || loi(`Không có mã "${m}" trong ${HM}. Dùng công cụ cong_viec để tìm mã đúng.`);
    const elCua = m => model.elements.filter(e => e.stages.includes(m) || (e.finish || []).includes(m)).map(e => ({ id: e.id, ten: tenEl(e.id) }));
    const dt = t => { const f = S.fl.get(t.code); return t.p >= .9995 ? null : f === 0 ? "0 ngày, thuộc đường găng" : f >= 128 ? "nhiều" : f + " ngày"; };
    const dong = (t, d) => { const p = act(t, d), s = E.status(t, p, d); return gon({ ma: t.code, ten: t.label, nhom: t.group, bat_dau: vn(t.start), ket_thuc: vn(t.end), thuc_te: E.pct(p), ke_hoach: E.pct(E.planAt(t, d)), trang_thai: s.text, du_bao_xong: t.p < .9995 ? vn(S.F.get(t.code).ef) : null, du_tru: dt(t), o_phan_tram_trong: t.trong && t.end <= S.now ? "File để trống ô %, chưa biết đã làm hay chưa" : null }); };
    const cb = a => gon({ muc: ({ 3: "Nặng", 2: "Vừa", 1: "Nhắc" })[a.lv], loai: KIND[a.kind] || a.kind, ma: a.code, tieu_de: a.title, noi_dung: a.text }), nn = w => gon({ nguyen_nhan: w.causes.map(x => x.text), goi_y: w.acts.map(x => x.text), keo_lui_ngay_xong_chung: w.effect ? w.effect + " ngày" : null });
    const db = () => c.HS.db, kl = t => { const v = H.vol(db(), t.code), q = x => x == null ? null : H.qty(x) + " " + v.u; return v && gon({ ma: t.code, ten: t.label, thiet_ke: v.est ? null : q(v.tk), thiet_ke_uoc_tinh_tu_3d: v.est ? q(v.tk) : null, phat_sinh_va_doi_thiet_ke: v.adj ? q(v.adj) : null, da_thuc_hien: q(v.th), da_nghiem_thu: q(v.nt), da_thanh_toan: q(v.tt) }); };
    const hs = r => gon({ loai: H.TYPES[r.type].name, so: r.no, tieu_de: r.title, ngay: r.date && vn(E.toDay(r.date)), trang_thai: H.stx(r.type, r.st), han_xu_ly: r.han && vn(E.toDay(r.han)), qua_han: r.han && H.open(r) && S.now > E.toDay(r.han) ? S.now - E.toDay(r.han) + " ngày" : null, don_vi: r.dv, nguoi: r.who, gia_tri: r.val ? H.vnd(+r.val) : null, cong_viec: r.codes, cau_kien: (r.els || []).map(tenEl), ghi_chu: r.note, thiet_ke_cu: r.cu, thiet_ke_moi: r.moi, so_file: (r.files || []).length || null, file: (r.files || []).slice(0, 10).map(f => f.name) });
    const nkDong = (x, L) => gon({ ngay: vn(x.d), thoi_tiet: x.weather, cong_nhan: gon(Object.fromEntries(Object.entries(x.workers || {}).map(([k, n]) => [k === "all" ? "Tổng" : k, n]))), noi_dung: L.map(l => (l.hm ? l.hm + ": " : "") + l.text) });
    const DOC = {
      hang_muc(a) {
        co(); const d = ngay(a.ngay, S.now), P = S.pt, tt = E.overall(S.tasks, t => act(t, d)), kh = E.overall(S.tasks, t => E.planAt(t, d)), dem = k => S.tasks.filter(t => { const p = act(t, d); return LOC[k](E.status(t, p, d), p); }).length;
        return gon({ hang_muc: HM, ten: model.name, ngay_xem: vn(d), [d > S.now ? "du_bao" : "thuc_te"]: p1(tt), ke_hoach: p1(kh), danh_gia: DG[E.rate(tt, kh)], so_cong_viec: { tong: S.tasks.length, xong: dem("xong"), dang_lam: dem("dang_lam"), chua_lam: dem("chua_lam"), tre: dem("tre"), nguy_co_cham: dem("nguy_co") },
          ke_hoach_xong: vn(S.planFin), du_bao_xong: vn(S.fin), cham_so_voi_ke_hoach: S.fin > S.planFin ? S.fin - S.planFin + " ngày" : "không chậm", neu_giu_toc_do_gan_day_thi_xong: P.pace ? vn(P.pace) : null, cach_du_bao: "Giả định từ nay các việc làm đúng thời lượng trong kế hoạch",
          viec_keo_lui_ngay_xong: P.top().map(x => ({ ma: x.t.code, ten: x.t.label, thuc_te: E.pct(x.t.p), ...nn(x) })), nguyen_nhan_chung: P.general().map(g => g.text + " " + g.act), duong_gang: P.chain.map(t => `${t.code} ${t.label}, dự báo xong ${vn(P.F.get(t.code).ef)}`), so_canh_bao: S.alerts.length, canh_bao_nang: S.alerts.filter(x => x.lv === 3).slice(0, 8).map(cb),
          so_lieu_ngay: vn(S.date), nguon: S.src.seed ? "Số liệu kèm mô hình, chưa đọc được file tiến độ" : S.src.name, loi_doc_file: S.err, nhat_ky_moi_nhat: S.diaries[0] ? vn(S.diaries[0].d) : "chưa có", mo_hinh_3d: model.elements.length ? `Có, bản ${model.version}` : "Chưa có mô hình 3D" });
      },
      cong_viec(a) {
        co(); const d = ngay(a.ngay, S.now), tu = ngay(a.tu_ngay, null), den = ngay(a.den_ngay, null), g = a.loc || "tat_ca"; if (g !== "tat_ca" && g !== "duong_gang" && !LOC[g]) loi("Kiểu lọc không đúng: " + g);
        const L = S.tasks.filter(t => (!a.tim || khop(a.tim, `${t.code} ${t.label} ${t.group}`)) && (tu == null || t.end >= tu) && (den == null || t.start <= den) && (g === "tat_ca" || (g === "duong_gang" ? S.fl.get(t.code) === 0 : (p => LOC[g](E.status(t, p, d), p))(act(t, d))))); return { hang_muc: HM, ngay_xem: vn(d), ...(L.length ? {} : { ket_qua: "Không có công việc nào khớp" }), ...cat(L.map(t => dong(t, d)), 120) };
      },
      chi_tiet_cong_viec(a) {
        co(); const t = viec(a.ma), lk = p => gon({ quan_he: ({ FS: "xong rồi mới làm", SS: "gối đầu từ lúc bắt đầu", FF: "cùng kết thúc", SF: "bắt đầu rồi mới kết thúc" })[p.type] || p.type, cach: p.lag ? p.lag + " ngày" : null, nguon: p.src === "rule" ? "quy tắc kỹ thuật của phần mềm" : "file tiến độ" }), R = db().recs.filter(r => r.codes.includes(t.code)), els = H.elsOf(model, t.code), nk = S.diaries.map(x => [x, x.lines.filter(l => l.hm === t.hm && E.codesOf(l, [t]).length)]).filter(x => x[1].length), sp = c.PT.speed(t, S.hist, S.now);
        return gon({ hang_muc: HM, ...dong(t, S.now), trong_file_ghi: t.anh ? `${E.pct(t.pf)}; số ${E.pct(t.p)} lấy theo ảnh đã duyệt ngày ${vn(t.anh.d)}` : null, so_ngay_ke_hoach: t.dur, toc_do_gan_day: sp ? `${p1(sp.v)} mỗi ngày, đo từ ${vn(sp.from)} đến ${vn(sp.to)}` : "chưa đủ hai mốc số liệu để tính", vi_sao: t.p < .9995 ? nn(S.pt.why(t)) : null,
          phai_lam_truoc: t.pre.map(p => [by.get(p.code), p]).filter(x => x[0]).map(([x, p]) => ({ ma: x.code, ten: x.label, thuc_te: E.pct(x.p), ...lk(p) })), viec_phia_sau: E.successors(S.tasks, t.code).map(x => ({ ma: x.t.code, ten: x.t.label, thuc_te: E.pct(x.t.p), ...lk(x.link) })), canh_bao: S.alerts.filter(x => x.code === t.code).map(cb), cau_kien_3d: elCua(t.code),
          khoi_luong: kl(t) || "chưa nhập khối lượng", nghiem_thu_cong_viec: H.skipped(db(), t.code, "NT-CV") ? "Đã đánh dấu không cần" : H.accepted(db(), model, t) ? "Đã nhập biên bản nghiệm thu" : H.partly(db(), t.code) ? "Mới nghiệm thu một phần khối lượng" : "Chưa nhập biên bản nghiệm thu vào phần mềm", cac_buoc_ho_so: H.steps(db(), t, t.p, els).map(x => `${x.name}: ${({ done: "đủ", miss: "thiếu", part: "đang có", wait: "chưa tới" })[x.k]}${x.miss.length ? " " + x.miss.map(k => H.TYPES[k].name.toLowerCase()).join(", ") : ""}`), ho_so: R.map(hs).slice(0, 25), so_ho_so: R.length,
          lich_su_phan_tram: S.hist.filter(x => x.pct[t.code] != null).map(x => [x.d, x.pct[t.code]]).filter((x, i, L) => !i || Math.abs(x[1] - L[i - 1][1]) > 5e-4).slice(-20).map(x => `${vn(x[0])}: ${E.pct(x[1])}`), nhat_ky_co_nhac: nk.length ? nk.slice(0, 10).map(([x, L]) => `${vn(x.d)}: ${L.map(l => l.text).join("; ")}`) : "không thấy nhật ký nào nhắc tới" });
      },
      neu_cham(a) {
        co(); const t = viec(a.ma), n = Math.round(+a.so_ngay); if (!(n >= 1 && n <= 365)) loi("Số ngày chậm phải từ 1 đến 365"); if (t.p >= .9995) loi(`${t.code} ${t.label} đã xong, không tính chậm thêm được`); const r = E.impact(S.tasks, S.now, t.code, n);
        return { hang_muc: HM, cong_viec: `${t.code} ${t.label}`, cham_them: n + " ngày", ngay_xong_hang_muc_hien_nay: vn(r.before), ngay_xong_hang_muc_sau_do: vn(r.after), lui_ngay_xong: r.after - r.before + " ngày", du_tru_cua_viec_nay: dt(t), ...cat(r.list.map(x => ({ ma: x.t.code, ten: x.t.label, xong_dang_du_bao: vn(x.from), xong_sau_do: vn(x.to), lui: x.shift + " ngày" })), 60), cach_tinh: "Theo quan hệ trước sau trong file tiến độ và quy tắc kỹ thuật của phần mềm, giả định các việc khác làm đúng thời lượng" };
      },
      canh_bao(a) {
        co(); const L = S.alerts.map(cb), M = H.check(db(), model, S.tasks, t => t.p, S.now).map(x => gon({ muc: ({ 3: "Nặng", 2: "Vừa", 1: "Nhắc" })[x.lv], loai: "Hồ sơ", ma: x.code, tieu_de: x.title, noi_dung: x.text })), f = x => (!a.ma || x.ma === String(a.ma).trim().toUpperCase()) && (!a.tim || khop(a.tim, `${x.loai} ${x.tieu_de} ${x.noi_dung}`)); return { hang_muc: HM, tien_do: cat(L.filter(f), 60), ho_so: cat(M.filter(f), 60) };
      },
      nhat_ky(a) {
        const tu = ngay(a.tu_ngay, null), den = ngay(a.den_ngay, null), tim = a.tim; if (!S.diaries.length) return { ket_qua: "Phần mềm chưa đọc được nhật ký nào", thu_muc: S.nk.dir || S.nk.mat || "chưa có" };
        const L = S.diaries.filter(x => (tu == null || x.d >= tu) && (den == null || x.d <= den)).map(x => [x, x.lines.filter(l => (!a.hang_muc || !l.hm || l.hm === HM) && (!tim || khop(tim, l.text)))]).filter(x => !tim || x[1].length);
        return { co_nhat_ky: `${S.diaries.length} ngày, từ ${vn(S.diaries[S.diaries.length - 1].d)} đến ${vn(S.diaries[0].d)}`, ...(L.length ? {} : { ket_qua: "Không có nhật ký nào khớp" }), ...cat(L.map(([x, M]) => Object.assign(nkDong(x, M), gon({ thiet_bi: (x.tb || []).map(q => q.join(": ")), nghiem_thu: (x.nt || []).filter(q => !q[0] || q[0] === HM).map(q => (q[2] ? q[2] + ": " : "") + q[1]), an_toan: (x.at || {})["ATLĐ"], ve_sinh: (x.at || {}).VSMT, y_kien: x.yk }))), tim ? 60 : 31) };
      },
      ho_so(a) {
        co(); const m = a.ma && viec(a.ma).code, L = db().recs.filter(r => (!m || r.codes.includes(m)) && (!a.tim || khop(a.tim, `${H.TYPES[r.type].name} ${r.no || ""} ${r.title || ""} ${r.note || ""} ${r.cu || ""} ${r.moi || ""} ${r.dv || ""} ${r.who || ""}`)) && (!a.chua_xong || H.open(r) || r.st === "cho" || r.st === "lap" || r.st === "khong")), T = H.money(db().recs);
        return { hang_muc: HM, ...(L.length ? {} : { ket_qua: db().recs.length ? "Không có hồ sơ nào khớp" : "Phần mềm chưa nhập hồ sơ nào cho hạng mục này. Hồ sơ giấy hoặc file ngoài phần mềm thì không biết được." }), ...cat(L.slice().sort((x, y) => H.day(y) - H.day(x)).map(hs), 60), ...(m || a.tim || !(T.hd || T.tt || T.ps || T.tu) ? {} : { gia_tri: { hop_dong: H.vnd(T.hd), phat_sinh_da_duyet: H.vnd(T.ps), phat_sinh_cho_duyet: H.vnd(T.psCho), tam_ung: H.vnd(T.tu), da_thanh_toan: H.vnd(T.tt), con_lai: H.vnd(T.con) } }) };
      },
      khoi_luong(a) {
        co(); const L = (a.ma ? [viec(a.ma)] : S.tasks).map(t => kl(t)).filter(Boolean), U = (a.ma ? [viec(a.ma)] : S.tasks).filter(t => !H.vol(db(), t.code)).map(t => [t, H.estimate(model, t)]).filter(x => x[1]).map(([t, u]) => ({ ma: t.code, ten: t.label, uoc_tinh_tu_3d: H.qty(u.tk) + " " + u.u }));
        return { hang_muc: HM, da_nhap: L.length ? cat(L, 120) : "Chưa nhập khối lượng nào", chua_nhap_nhung_uoc_tinh_duoc_tu_mo_hinh: cat(U, 60), chu_y_uoc_tinh: "Số ước tính từ hình khối 3D, không dùng để nghiệm thu, thanh toán" };
      },
      cau_kien(a) {
        co(); if (!model.elements.length) return { hang_muc: HM, ket_qua: "Hạng mục này chưa có mô hình 3D" }; const d = ngay(a.ngay, S.now), tt = e => { const s = elState(e, d, "tt"); return gon({ id: e.id, ten: e.name, tang: e.level, [d > S.now ? "du_bao" : "thuc_te"]: E.pct(s.p), ke_hoach: E.pct(elState(e, d, "kh").p), ma: [...new Set([...e.stages, ...(e.finish || [])])] }); };
        const e = a.id && (model.elements.find(x => x.id === a.id) || loi(`Không có cấu kiện "${a.id}". Bỏ trống id để xem danh sách.`));
        if (!e) { const L = model.elements.filter(x => !a.tim || khop(a.tim, `${x.id} ${x.name} ${x.level} ${x.note || ""}`)); return { hang_muc: HM, ngay_xem: vn(d), ...(L.length ? {} : { ket_qua: "Không có cấu kiện nào khớp" }), ...cat(L.map(tt), 120) }; }
        const q = e.buoc && B().state(e, d), O = e.nhip && c.nhipO(e, d); return gon({ hang_muc: HM, ngay_xem: vn(d), ...tt(e), ghi_chu: e.note, cac_buoc: (e.buoc || []).map((b, i) => { const [x, y] = B().ngay(b, e), p = q[b.k]; return `${i + 1}. ${b.n}: ${p >= .9995 ? "xong" : p > 0 ? "đang làm " + E.pct(p) : "chưa làm"}${x != null && isFinite(x) ? `, ${vn(x)}${y != null && isFinite(y) && y !== x ? " đến " + vn(y) : ""}` : ""}${b.sau || b.c ? "" : ", chưa có mã trong file tiến độ"}${B().chuaXn(e, b) ? ", chờ xác nhận tháo" : ""}`; }), chu_y: e.buoc ? "Nhiều bước chung một mã thì ngày từng bước là ước tính theo trình tự" : null,
          tung_nhip: O && e.nhip.map((b, i) => { const r = S.nh(e.id, b.id).filter(x => x.d <= d).pop(); return `${b.ten}: xây cao ${Math.max(0, O.F[i] >= N.so(e).V[i] - 1e-6 && O.H[i] >= b.z0 ? b.z1 - b.z0 : O.H[i] - b.z0).toFixed(2).replace(".", ",")}/${(b.z1 - b.z0).toFixed(2).replace(".", ",")} m, ${r ? "theo ảnh hoặc đã nhập ngày " + vn(r.d) : "chưa có ảnh, tạm chia theo %"}`; }), ho_so: db().recs.filter(r => (r.els || []).includes(e.id)).map(hs).slice(0, 25) });
      },
      async anh_hien_truong(a) {
        const R = (await c.anh()).files || [], d = ngay(a.ngay, null), F = R.filter(f => d == null || E.toDay(f.ngay) === d).sort((x, y) => x.ngay < y.ngay ? 1 : -1), D = db().anh || {}; if (!F.length) return { hang_muc: HM, ket_qua: "Chưa có ảnh hiện trường" + (d == null ? "" : " ngày " + vn(d)), cac_ngay_co_anh: R.map(f => vn(E.toDay(f.ngay))) };
        const so = +a.so_anh; if (so) { const f = F[0], x = f.anh[so - 1]; if (!x || !x.co) loi(`Ngày ${vn(E.toDay(f.ngay))} không có ảnh số ${so}`); return { hang_muc: HM, ngay: vn(E.toDay(f.ngay)), anh_so: so, khu_vuc: x.kv, _anh: { hm: HM, ngay: f.ngay, i: so - 1 } }; }
        return { hang_muc: HM, ...cat(F.map(f => gon({ ngay: vn(E.toDay(f.ngay)), anh: f.anh.map((x, i) => gon({ so: i + 1, khu_vuc: x.kv, gio: x.gio, cau_kien: (x.el || []).map(tenEl), co_file: x.co ? null : "không còn file ảnh" })), de_nghi: f.muc.map(m => { const t = by.get(m.ma), u = (D.duyet || []).filter(q => q.ma === m.ma && q.d >= E.toDay(f.ngay)).pop(); return gon({ ma: m.ma, ten: t && t.label, de_nghi: E.pct(m.deNghi), ly_do: m.ly, ket_qua: u ? u.p != null ? "đã duyệt " + E.pct(u.p) : "đã bỏ qua" : "chưa duyệt" }); }), ghi_chu: f.ghi })), 10) };
      }
    };
    return (n, a) => DOC[n] ? DOC[n](a || {}) : loi("Không có câu hỏi " + n);
  }

  // ---------- màn mặt bằng tổng thể ----------
  function site(c) {
    const { S, site, at, models, act, thieu, chiMong } = c, tong = (L, f) => { let a = 0, w = 0; for (const x of L) for (const t of x.L) { w += t.w; a += t.w * f(x, t); } return w ? a / w : 0; };
    return (n, a) => {
      if (n !== "tong_quan") loi("Không có câu hỏi " + n); const d = ngay((a || {}).ngay, S.now), X = [...S.by.values()], co = X.filter(x => x.L.length), tinh = co.filter(x => !thieu(x)), D = tinh.length ? tinh : co;
      return { du_an: site.name, ngay_xem: vn(d), ke_hoach: p1(tong(D, (x, t) => E.planAt(t, d))), [d > S.now ? "du_bao" : "thuc_te"]: p1(tong(D, (x, t) => act(x, t, d))), cach_tinh: "Tỷ trọng theo tổng thời gian từng công việc" + (tinh.length < co.length ? `, không tính ${co.filter(thieu).map(x => x.it.code).join(", ")} vì chưa ghi đủ %` : ""), nguon: c.nguon(),
        hang_muc_co_tien_do: co.map(x => { const s = at(x, d), kx = Math.max(...x.L.map(t => t.end)), fx = E.finishOf(x.L, x.F), tr = x.L.filter(t => E.status(t, act(x, t, d), d).k === "late").length; return gon({ ma: x.it.code, ten: x.it.name, [d > S.now ? "du_bao" : "thuc_te"]: p1(s.p), ke_hoach: p1(s.plan), danh_gia: DG[s.k], so_viec: x.L.length, viec_tre: tr || null, ke_hoach_xong: vn(kx), du_bao_xong: x.L.some(t => t.pre.length) ? vn(fx) : null, nha_thau: x.it.by, pham_vi: chiMong(x) ? "Mới có tiến độ phần móng" : null, mo_hinh_3d: models.includes(x.it.code) ? "có" : null }); }),
        hang_muc_chua_co_tien_do: X.filter(x => !x.L.length).map(x => x.it.name.startsWith(x.it.code) ? x.it.name : `${x.it.code} ${x.it.name}`) };
    };
  }
  return { hm, site, ngay, khop, kieu };
});
