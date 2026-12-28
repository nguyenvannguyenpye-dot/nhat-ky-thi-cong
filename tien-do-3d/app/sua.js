// Chỉnh sửa mô hình 3D: mỗi lần sửa là một mục trong nhật ký, chạy lại lên mô hình gốc để ra mô hình đang dùng.
// File mô hình gốc không bị ghi đè, nên quay lại được từng lần sửa, và khi có bản mô hình mới thì các chỗ đã sửa vẫn còn.
// Chỗ sửa được nhận ra theo nội dung hình (mã băm từng mảnh), không theo số thứ tự: bản mới đổi đúng chỗ đó thì báo đụng nhau, không tự chọn thay người dùng.
// Mục: { id, luc, ai, t, el, ... , bo: { luc, ai } nếu đã quay lại }
//  t = "hop": đổi vị trí, kích thước, cao độ. dich: { nh | h, n }, tu, den: hộp bao [x0, y0, z0, x1, y1, z1] trước và sau
//  t = "vat": đổi vật liệu | "ten": đổi tên, ghi chú | "xoa" | "sao": chép ra khối mới | "them": thêm khối mới (kh)
//  t = "kl": khối lượng thực tế. { nh, d, cao, khoa } cho một nhịp tường, { k, d, p } cho một bước của khối
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(require("./nhip.js"), require("./anh.js")); else root.Sua = f(root.Nhip, root.Anh); })(typeof self !== "undefined" ? self : this, function (Nhip, Anh) {
  const VAT = { bt: "Bê tông", gach: "Gạch xây", to: "Tô trát", son: "Sơn", trat: "Thạch cao, trát sáng", da: "Đá hộc", bac: "Đá granite", gio: "Gạch bông gió", thep: "Thép", ton: "Tôn", cua: "Gỗ, khung cửa", kinh: "Kính", san: "Nền sân" };
  const loi = t => { throw new Error(t); }, r4 = v => Math.round(v * 1e4) / 1e4, OK = .9995, so = v => typeof v === "number" && isFinite(v), chu = (s, n) => typeof s === "string" && s.length <= n;
  const m2 = v => (Math.round(v * 1000) / 1000).toString().replace(".", ",");
  function bam(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
  const gon = v => typeof v === "number" ? Math.round(v * 1000) / 1000 + 0 : Array.isArray(v) ? v.map(gon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, gon(v[k])])) : v;
  const maHinh = g => bam(JSON.stringify(gon(g))), maNhom = L => bam(L.map(maHinh).join());

  // ---------- hình học của một mảnh ----------
  const bao = P => P.reduce((b, p) => { for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], p[i]); b[i + 3] = Math.max(b[i + 3], p[i]); } return b; }, [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
  // thanh thẳng theo trục nào: 0, 1, 2 hoặc null nếu xiên. nx, ny, nz: nửa bề dày theo từng phương
  const thanh = g => { const d = [0, 1, 2].map(i => Math.abs(g.b[i] - g.a[i])), l = Math.hypot(...d), k = d.findIndex(v => v > .999 * l); return k < 0 ? null : { k, n: k === 2 ? [g.h / 2, g.w / 2, 0] : k === 0 ? [0, g.w / 2, g.h / 2] : [g.w / 2, 0, g.h / 2] }; };
  function hop(g) {
    if (g.k === "ex") return bao([...g.o.map(p => [p[0], p[1], g.z0]), ...g.o.map(p => [p[0], p[1], g.z1])]); if (g.k === "quad") return bao(g.p);
    if (g.k === "bar") { const t = thanh(g), n = t ? t.n : [g.w / 2, g.w / 2, g.h / 2]; return bao([g.a, g.b].flatMap(p => [p.map((v, i) => v - n[i]), p.map((v, i) => v + n[i])])); }
    const o = g.k === "dung" ? g.o : [[0, g.z], [.3 * g.nx, g.z + .3 * g.nz]], n = [-g.u[1] * g.t / 2, g.u[0] * g.t / 2]; return bao(o.flatMap(([s, z]) => [1, -1].map(q => [g.a[0] + g.u[0] * s + q * n[0], g.a[1] + g.u[1] * s + q * n[1], z])));
  }
  const hopNhom = L => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const g of L) hop(g).forEach((v, i) => { b[i] = i < 3 ? Math.min(b[i], v) : Math.max(b[i], v); }); return b.map(r4); };
  const dt = P => Math.abs(P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, phang = g => dt(g.o) - (g.h || []).reduce((a, h) => a + dt(h), 0);
  const the = g => g.k === "ex" ? phang(g) * (g.z1 - g.z0) : g.k === "dung" ? phang(g) * g.t : g.k === "bar" ? g.w * g.h * Math.hypot(...[0, 1, 2].map(i => g.b[i] - g.a[i])) : g.k === "hoagio" ? .09 * g.nx * g.nz * g.t : 0;

  // phép đổi hộp tu thành hộp den: mỗi phương là nhân s rồi cộng c
  function phep(tu, den) {
    const s = [], c = []; for (let i = 0; i < 3; i++) { const l = tu[i + 3] - tu[i], m = den[i + 3] - den[i]; if (l < .002) { if (Math.abs(m - l) > .002) loi("Tấm mỏng này không đổi được bề dày, chỉ dời được"); s.push(1); } else { if (m < .005) loi("Kích thước phải lớn hơn 0"); s.push(Math.abs(m - l) < 5e-5 ? 1 : m / l); } c.push(den[i] - tu[i] * s[i]); }
    const f = (v, i) => r4(v * s[i] + c[i]), P = p => p.map((v, i) => f(v, i)); return { s, f, P, dich: s.every(v => v === 1), X: p => [f(p[0], 0), f(p[1], 1)] };
  }
  function doiHinh(g, T) {
    const o = Object.assign({}, g), [sx, sy, sz] = T.s; if (g.k === "ex") { o.o = g.o.map(T.X); if (g.h) o.h = g.h.map(h => h.map(T.X)); o.z0 = T.f(g.z0, 2); o.z1 = T.f(g.z1, 2); return o; } if (g.k === "quad") { o.p = g.p.map(T.P); return o; }
    if (g.k === "bar") { const t = thanh(g); if (!t && !T.dich) loi("Thanh xiên chỉ dời được, chưa đổi được kích thước"); o.a = T.P(g.a); o.b = T.P(g.b); if (t && !T.dich) { o.w = r4(g.w * (t.k === 0 || t.k === 2 ? sy : sx)); o.h = r4(g.h * (t.k === 2 ? sx : sz)); } return o; }
    const doc = Math.abs(g.u[0]) > .999 ? 0 : Math.abs(g.u[1]) > .999 ? 1 : null; if (g.k === "hoagio") { if (!T.dich) loi("Mảng gạch bông gió chỉ dời được, chưa đổi được kích thước"); o.a = T.X(g.a); o.z = T.f(g.z, 2); return o; }
    if (doc == null && (sx !== 1 || sy !== 1)) loi("Mảng tường xiên chỉ dời và đổi chiều cao được"); const su = doc === 1 ? sy : sx, sn = doc === 1 ? sx : sy, R = L => L.map(p => [r4(p[0] * su), T.f(p[1], 2)]); o.a = T.X(g.a); o.o = R(g.o); if (g.h) o.h = g.h.map(R); o.t = r4(g.t * sn); return o;
  }

  // ---------- các phần sửa riêng được của một khối: nhịp tường, từng cột, từng móng, hoặc từng mảnh ----------
  const nhomKc = e => { const N = e.kc && e.kc.nhom, D = N && (e.kc.t === "cot" ? e.kc.c : e.kc.t === "mong" ? e.kc.m : null); if (!D || N.reduce((a, h) => a + h.n.reduce((x, y) => x + y, 0), 0) !== e.geo.length || (e.kc.t === "cot" && N.some(h => h.n.length !== D.length))) return null; const R = []; let i = 0; for (const h of N) h.n.forEach((n, j) => { (R[j] || (R[j] = [])).push(...Array.from({ length: n }, () => i++)); }); return { D, R }; };
  function gan(luoi, x, y) { const tim = (X, Y) => { if (!X || !Y || !X.length) return null; const g = (L, v) => L.reduce((a, b) => Math.abs(b[1] - v) < Math.abs(a[1] - v) ? b : a), a = g(X, x), b = g(Y, y); return { t: a[0] + "–" + b[0], d: Math.hypot(a[1] - x, b[1] - y) }; }, G = luoi || {}, L = [tim(G.x, G.y), tim(G.x2, G.y2)].filter(Boolean).sort((a, b) => a.d - b.d); return L[0] ? L[0].t : ""; }
  function phan(e, luoi) {
    let i = 0; if (e.nhip) return e.nhip.map(b => ({ k: "nh:" + b.id, nh: b.id, ten: b.ten, i: Array.from({ length: b.n }, () => i++) }));
    const N = nhomKc(e); if (N) return N.R.map((I, j) => { const b = hopNhom(I.map(q => e.geo[q])), d = N.D[j]; return { k: "c:" + j, ten: `${e.kc.t === "mong" ? "Móng" : "Cột"} ${d ? d.n : j + 1}, gần trục ${gan(luoi, (b[0] + b[3]) / 2, (b[1] + b[4]) / 2)}`, i: I }; });
    return e.geo.length > 1 ? e.geo.map((g, j) => ({ k: "g:" + j, ten: "Mảnh " + (j + 1), i: [j] })) : [];
  }
  const layPhan = (e, k, luoi) => k ? phan(e, luoi).find(p => p.k === k) || loi(`Khối "${e.name}" không có phần "${k}"`) : null;
  // cách nhận ra chỗ sửa: theo nội dung từng mảnh; nhịp tường nhớ thêm mã nhịp
  function dichCua(e, k) { const p = layPhan(e, k); return p ? { ...(p.nh ? { nh: p.nh } : {}), h: p.i.map(j => maHinh(e.geo[j])) } : { ca: maNhom(e.geo), n: e.geo.length }; }
  function tim(e, d) {
    if (d.ca) return maNhom(e.geo) === d.ca ? e.geo.map((g, i) => i) : null; if (d.nh) { const p = phan(e).find(p => p.nh === d.nh); return p && p.i.length === d.h.length && p.i.every((j, i) => maHinh(e.geo[j]) === d.h[i]) ? p.i : null; }
    const M = new Map(), I = []; e.geo.forEach((g, i) => { const h = maHinh(g); (M.get(h) || M.set(h, []).get(h)).push(i); }); for (const h of d.h) { const L = M.get(h); if (!L || !L.length) return null; I.push(L.shift()); } return I.sort((a, b) => a - b);
  }
  // giữ chỗ đã sửa dù bản mới đổi: tìm phần tương ứng theo mã nhịp, cả khối, hoặc các mảnh nằm trong vùng cũ
  function timEp(e, d, tu) { if (d.ca) return e.geo.map((g, i) => i); if (d.nh) { const p = phan(e).find(p => p.nh === d.nh); return p ? p.i : null; } if (!tu) return null; const I = []; e.geo.forEach((g, i) => { const b = hop(g), v = [0, 1, 2].reduce((a, j) => a * Math.max(0, Math.min(b[j + 3], tu[j + 3]) - Math.max(b[j], tu[j]) + .01), 1), w = [0, 1, 2].reduce((a, j) => a * (b[j + 3] - b[j] + .01), 1); if (v / w > .5) I.push(i); }); return I.length ? I : null; }

  // ---------- đổi thông số đi kèm hình (cốt thép, ván khuôn, nhịp) ----------
  const sao = o => JSON.parse(JSON.stringify(o));
  function doiKem(e, I, T) {   // e là bản sao, các mảnh I vừa đổi theo T
    const S = new Set(I); let i = 0; if (e.nhip) for (const b of e.nhip) { const co = S.has(i); i += b.n; if (!co) continue; b.z0 = T.f(b.z0, 2); b.z1 = T.f(b.z1, 2); b.b = [...T.X([b.b[0], b.b[1]]), ...T.X([b.b[2], b.b[3]])]; if (b.kh) b.kh = b.kh.map(r => [...T.X([r[0], r[1]]), ...T.X([r[2], r[3]])]); b.v = r4(e.geo.slice(i - b.n, i).reduce((a, g) => a + the(g), 0)); }
    if (!e.kc) return; const N = nhomKc(e), [sx, sy, sz] = T.s, cot = c => { c.x = T.f(c.x, 0); c.y = T.f(c.y, 1); c.hx = r4(c.hx * sx); c.hy = r4(c.hy * sy); if (c.tr) cot(c.tr); }; let lech = /^(san|nen|day|be)$/.test(e.kc.t);
    if (N) { N.R.forEach((R, j) => { const d = N.D[j]; if (!d || !R.some(q => S.has(q))) return; if (e.kc.t === "cot") { cot(d); return; } const r = q => [...T.X([q[0], q[1]]), ...T.X([q[2], q[3]])]; d.o = r(d.o); if (d.d) d.d = r(d.d); d.z = T.f(d.z, 2); if (d.h) d.h = r4(d.h * sz); if (d.v) d.v = r4(d.v * sz); (d.c || []).forEach(cot); });
      if (T.f(0, 2) !== 0 || sz !== 1) { if (e.kc.t === "cot" && I.length === e.geo.length) for (const k of ["z0", "z1", "zs"]) { if (so(e.kc[k])) e.kc[k] = T.f(e.kc[k], 2); } else lech = true; } }
    if (lech) e.kcLech = 1;
  }
  // bỏ các mảnh I khỏi khối, trả về khối mới hoặc null nếu không còn gì
  function boManh(e0, I) {
    const S = new Set(I); if (S.size >= e0.geo.length) return null; const e = sao(e0); let i = 0; const N = nhomKc(e); if (N && e.kc.nhom) { const con = N.R.map(R => R.some(q => !S.has(q))); let q = 0; for (const h of e.kc.nhom) h.n = h.n.map(n => { let c = 0; for (let j = 0; j < n; j++) if (!S.has(q++)) c++; return c; }).filter((n, j) => con[j] === undefined || con[j]); const k = e.kc.t === "cot" ? "c" : "m"; e.kc[k] = e.kc[k].filter((d, j) => con[j]); } else if (e.kc && e.kc.nhom) { let q = 0; for (const h of e.kc.nhom) h.n = h.n.map(n => { let c = 0; for (let j = 0; j < n; j++) if (!S.has(q++)) c++; return c; }).filter(n => n > 0); e.kcLech = 1; } else if (e.kc && /^(san|nen|day|be)$/.test(e.kc.t)) e.kcLech = 1;
    if (e.nhip) { e.nhip = e.nhip.filter(b => { let c = 0; for (let j = 0; j < b.n; j++) if (!S.has(i++)) c++; b.n = c; return c > 0; }); } e.geo = e.geo.filter((g, j) => !S.has(j)); return e;
  }
  const giuManh = (e, I) => { const S = new Set(I), B = e.geo.map((g, i) => i).filter(i => !S.has(i)); return B.length ? boManh(e, B) : sao(e); };

  // ---------- chạy một mục sửa ----------
  // trả về { ok: 1 } | { da: 1 } (bản mới đã có sẵn chỗ sửa này) | { dung: lý do }
  function chay(M, o) {
    if (o.t === "them") { const cu = M.get(o.kh.id); if (cu) return maNhom(cu.geo) === maNhom(o.kh.geo) ? { da: 1 } : { dung: `Bản mô hình mới đã có khối cùng tên "${cu.name}" nhưng hình khác` }; M.set(o.kh.id, Object.assign(sao(o.kh), { moi: 1 })); return { ok: 1 }; }
    const e = M.get(o.el); if (!e) return o.t === "xoa" ? { da: 1 } : { dung: "Bản mô hình mới không còn khối này" };
    if (o.t === "kl") { if (o.nh ? !(e.nhip || []).some(b => b.id === o.nh) : !(e.buoc || []).some(b => b.k === o.k)) return { dung: o.nh ? "Bản mô hình mới không còn nhịp tường này" : "Bản mô hình mới không còn bước này" }; return { ok: 1 }; }
    if (o.t === "ten") { const d = {}; for (const k of ["name", "note"]) if (o[k] != null) d[k] = o[k]; if (o.goc && Object.keys(d).every(k => (e[k] || "") === d[k])) return { da: 1 }; M.set(e.id, Object.assign({}, e, d)); return { ok: 1 }; }
    let I = tim(e, o.dich); const ca = !!o.dich.ca || (I && I.length === e.geo.length), moi = o.t === "sao" || o.t === "vat" ? M.get(o.moi) : null;
    if (moi) return { da: 1 };
    if (!I) {
      if (o.t === "hop" && o.sau && tim(e, o.sau)) return { da: 1 }; if (o.t === "xoa" && !o.dich.ca && (o.dich.nh ? !(e.nhip || []).some(b => b.id === o.dich.nh) : !timEp(e, o.dich, o.tu))) return { da: 1 }; if (o.t === "vat" && o.dich.ca && e.vat === o.vat) return { da: 1 };
      if (o.ep) I = timEp(e, o.dich, o.tu); if (!I) return { dung: o.ep ? "Không tìm thấy phần tương ứng trong bản mới" : "Bản mô hình mới cũng đổi đúng chỗ này" };
    }
    if (o.t === "xoa") { const c = boManh(e, I); c ? M.set(e.id, c) : M.delete(e.id); return { ok: 1 }; }
    if (o.t === "hop") { const c = sao(e), T = phep(o.ep ? hopNhom(I.map(i => e.geo[i])) : o.tu, o.den); for (const i of I) c.geo[i] = doiHinh(c.geo[i], T); doiKem(c, I, T); M.set(e.id, c); return { ok: 1 }; }
    if (o.t === "vat") { if (ca) { M.set(e.id, Object.assign({}, e, { vat: o.vat })); return { ok: 1 }; } const c = giuManh(e, I), k = boManh(e, I); Object.assign(c, { id: o.moi, vat: o.vat, tach: e.tach || e.id, name: `${e.name}, ${o.tenPhan || "phần tách"}` }); M.set(e.id, k); M.set(o.moi, c); return { ok: 1 }; }
    if (o.t === "sao") { const c = giuManh(e, I), T = phep([0, 0, 0, 1, 1, 1], [o.dx, o.dy, o.dz, 1 + o.dx, 1 + o.dy, 1 + o.dz]), J = c.geo.map((g, i) => i); c.geo = c.geo.map(g => doiHinh(g, T)); doiKem(c, J, T); delete c.tach; Object.assign(c, { id: o.moi, name: o.ten, moi: 1 }); if (o.tang) c.level = o.tang; M.set(o.moi, c); return { ok: 1 }; }
    return { dung: "Không rõ kiểu sửa" };
  }
  // model gốc + nhật ký → mô hình đang dùng. Khối không bị sửa giữ nguyên đối tượng cũ.
  function ap(model, nk) {
    const M = new Map(model.elements.map(e => [e.id, e])), dung = [], da = []; for (const o of nk || []) { if (o.bo) continue; let r; try { r = chay(M, o); } catch (e) { r = { dung: e.message }; } if (r.dung) dung.push({ id: o.id, vi: r.dung }); else if (r.da) da.push(o.id); }
    return { model: Object.assign({}, model, { elements: [...M.values()] }), dung, da };
  }

  // ---------- soạn một mục mới từ yêu cầu của người dùng hoặc Claude, kiểm tra trước khi lưu ----------
  const HINH = { ex: g => Array.isArray(g.o) && g.o.length >= 3 && g.o.length < 400 && g.o.every(p => p.length === 2 && p.every(so)) && (g.h || []).every(h => h.length >= 3 && h.every(p => p.length === 2 && p.every(so))) && so(g.z0) && so(g.z1) && g.z1 > g.z0, bar: g => [g.a, g.b].every(p => Array.isArray(p) && p.length === 3 && p.every(so)) && g.w > 0 && g.h > 0 && so(g.w) && so(g.h), quad: g => Array.isArray(g.p) && g.p.length === 4 && g.p.every(p => p.length === 3 && p.every(so)),
    dung: g => HUONG(g) && Array.isArray(g.o) && g.o.length >= 3 && g.o.length < 400 && [g.o, ...(g.h || [])].every(R => R.length >= 3 && R.every(p => p.length === 2 && p.every(so))) && so(g.t) && g.t > 0, hoagio: g => HUONG(g) && so(g.z) && [g.nx, g.nz].every(n => Number.isInteger(n) && n > 0 && n <= 100) && so(g.t) && g.t > 0 }, HUONG = g => [g.a, g.u].every(p => Array.isArray(p) && p.length === 2 && p.every(so)) && Math.abs(Math.hypot(...g.u) - 1) < .01;
  function kiemHinh(L) { if (!Array.isArray(L) || !L.length || L.length > 3000) loi("Cần từ 1 đến 3000 mảnh hình"); L.forEach((g, i) => { let ok = false; try { ok = !!(g && HINH[g.k] && HINH[g.k](g)); } catch (e) { /* thiếu trường */ } if (!ok) loi(`Mảnh hình thứ ${i + 1} chưa đúng`); if (hop(g).some(v => Math.abs(v) > 500)) loi(`Mảnh hình thứ ${i + 1} nằm quá xa công trình`); }); return L.map(g => Object.fromEntries(["k", "o", "h", "z0", "z1", "a", "b", "w", "p", "u", "t", "z", "nx", "nz"].filter(k => g[k] !== undefined).map(k => [k, sao(g[k])]))); }
  const khoiHop = b => ({ k: "ex", o: [[b[0], b[1]], [b[3], b[1]], [b[3], b[4]], [b[0], b[4]]], h: [], z0: b[2], z1: b[5] });
  // y: { t, el, phan (khóa phần), ... }. tenKhoi đi kèm để nhật ký vẫn đọc được khi khối không còn
  function soan(model, y, id) {
    if (!y || typeof y !== "object") loi("Thiếu nội dung sửa"); const e = y.t === "them" ? null : model.elements.find(x => x.id === y.el) || loi(`Không có cấu kiện "${y.el}"`), g = { t: y.t };
    const tang = s => s == null || s === "" ? null : model.elements.some(x => x.level === s) || model.levels.some(l => l[0] === s) ? s : loi(`Không có tầng "${s}"`), vat = v => VAT[v] ? v : loi(`Không có vật liệu "${v}"`), ten = s => { const q = String(s || "").replace(/\s+/g, " ").trim(); return q && q.length <= 120 ? q : loi("Tên khối cần từ 1 đến 120 chữ"); };
    if (y.nd != null && y.nd !== "") g.nd = String(y.nd).slice(0, 300);
    if (y.t === "them") {
      const geo = kiemHinh(y.geo || (Array.isArray(y.hop) && y.hop.length === 6 && y.hop.every(so) ? [khoiHop(y.hop.map(r4))] : loi("Thiếu vị trí, kích thước khối"))), b = hopNhom(geo), v = vat(y.vat), cao = b[5] - b[2] >= .4, k = v === "bt" ? "bt" : /^(to|trat)$/.test(v) ? "trat" : v === "son" ? "son" : v === "gach" ? "xay" : /^(cua|kinh)$/.test(v) ? "cua" : /^(da|bac)$/.test(v) ? "op" : "xay";
      if (y.ma && !chu(y.ma, 40)) loi("Mã công tác không đúng"); const tn = { bt: "Đổ bê tông", trat: "Tô trát", son: "Sơn", xay: "Thi công", cua: "Lắp cửa", op: "Ốp, lát" }[k];
      g.el = "them_" + id; g.kh = { id: g.el, name: ten(y.ten), type: v === "bt" ? cao ? "cot" : "san" : "tuong", level: tang(y.tang) || loi("Chọn tầng cho khối mới"), stages: y.ma ? [y.ma] : [], finish: [], geo, vat: v, kc: { t: "lop" }, buoc: [{ k, n: tn, c: y.ma || "", a: 0, b: 1, ...(!y.ma && y.sau ? { kh: { sau: String(y.sau), ngay: 1, dai: 2 } } : {}) }], ...(y.ghi ? { note: String(y.ghi).slice(0, 300) } : {}) }; g.tenKhoi = g.kh.name; return g;
    }
    g.el = e.id; g.tenKhoi = e.name; const p = layPhan(e, y.phan, model.grid), I = p ? p.i : e.geo.map((q, i) => i); if (p) g.tenPhan = p.ten;
    if (y.t === "kl") {
      if (!Number.isInteger(y.d) || y.d < 18000 || y.d > 30000) loi("Ngày không đúng"); g.d = y.d; if (y.nh) { const b = (e.nhip || []).find(q => q.id === y.nh) || loi("Không có nhịp tường này"); if (!so(y.cao) || y.cao < 0 || y.cao > b.z1 - b.z0 + .011) loi(`Chiều cao phải từ 0 đến ${m2(b.z1 - b.z0)} m`); g.nh = b.id; g.cao = r4(Math.min(y.cao, b.z1 - b.z0)); g.khoa = y.khoa ? 1 : 0; g.tenPhan = b.ten; } else { const s = (e.buoc || []).find(b => b.k === y.k) || loi("Khối này không có bước đó"); if ("sau" in s) loi("Việc tháo dỡ thì bấm xác nhận ở mục Các bước, không nhập phần trăm"); if (e.nhip && s.k === "xay") loi("Tường nhập theo từng nhịp: bấm vào nhịp trên mô hình"); if (!so(y.p) || y.p < 0 || y.p > 1) loi("Khối lượng phải từ 0 đến 100%"); g.k = s.k; g.p = r4(y.p); g.tenPhan = s.n; } return g;
    }
    if (y.t === "ten") { if (y.ten != null) g.name = ten(y.ten); if (y.ghi != null) g.note = String(y.ghi).slice(0, 300); if (g.name == null && g.note == null) loi("Chưa có gì để đổi"); g.cu = { name: e.name, note: e.note || "" }; g.goc = 1; return g; }
    g.dich = dichCua(e, y.phan); g.tu = hopNhom(I.map(i => e.geo[i]));
    if (y.t === "xoa") return g; if (y.t === "vat") { g.vat = vat(y.vat); g.vatCu = e.vat || (e.kc && e.kc.t === "tuong" ? "gach" : "bt"); if (g.vat === g.vatCu) loi("Khối này đang là " + VAT[g.vat].toLowerCase()); if (p && I.length < e.geo.length) g.moi = e.id + "_" + id; return g; }
    if (y.t === "sao") { for (const k of ["dx", "dy", "dz"]) { g[k] = y[k] == null ? 0 : y[k]; if (!so(g[k]) || Math.abs(g[k]) > 300) loi("Khoảng dời không đúng"); } if (!g.dx && !g.dy && !g.dz) loi("Nhập khoảng dời để bản chép không trùng chỗ khối cũ"); g.moi = e.id + "_" + id; g.ten = y.ten ? ten(y.ten) : `${e.name}${p ? ", " + p.ten : ""} (chép)`.slice(0, 120); const t = tang(y.tang); if (t) g.tang = t; return g; }
    if (y.t === "hop") {
      if (!Array.isArray(y.den) || y.den.length !== 6 || !y.den.every(v => so(v) && Math.abs(v) <= 500)) loi("Vị trí, kích thước phải là số"); g.den = y.den.map(r4); if (g.den.every((v, i) => Math.abs(v - g.tu[i]) < 5e-4)) loi("Vị trí và kích thước chưa đổi"); const T = phep(g.tu, g.den), S = I.map(i => doiHinh(e.geo[i], T)); g.sau = p ? { ...(p.nh ? { nh: p.nh } : {}), h: S.map(maHinh) } : { ca: maNhom(S), n: S.length }; return g;
    }
    return loi("Không rõ kiểu sửa");
  }
  // câu mô tả cho nhật ký
  function moTa(o) {
    const n = `${o.tenKhoi || o.el}${o.tenPhan ? ", " + o.tenPhan : ""}`, v = m2; if (o.t === "them") return `Thêm "${n}"`; if (o.t === "xoa") return `Xóa ${n}`; if (o.t === "ten") return o.name && o.cu && o.name !== o.cu.name ? `Đổi tên ${o.cu.name} thành ${o.name}` : `Đổi ghi chú ${n}`; if (o.t === "vat") return `${n}: ${(VAT[o.vatCu] || "").toLowerCase()} thành ${VAT[o.vat].toLowerCase()}`; if (o.t === "sao") return `Chép ${n}, dời X ${v(o.dx)}, Y ${v(o.dy)}, cao ${v(o.dz)} m`;
    if (o.t === "kl") return o.nh ? `${n}: đã xây cao ${v(o.cao)} m${o.khoa ? ", đã khóa đỉnh" : ""}` : `${n}: đã làm ${v(o.p * 100)}%`; const a = o.tu, b = o.den, T = [["X", 0], ["Y", 1], ["cao độ đáy", 2]].filter(([, i]) => Math.abs(a[i] - b[i]) > 5e-4).map(([t, i]) => `${t} ${v(a[i])} thành ${v(b[i])}`), K = [["dài X", 0], ["rộng Y", 1], ["cao", 2]].filter(([, i]) => Math.abs(a[i + 3] - a[i] - b[i + 3] + b[i]) > 5e-4).map(([t, i]) => `${t} ${v(a[i + 3] - a[i])} thành ${v(b[i + 3] - b[i])}`); return `${n}: ${[...T, ...K].join("; ")}`;
  }

  // ---------- khối lượng thực tế ----------
  // Gộp số kèm mô hình, số đã duyệt từ ảnh và số nhập trên 3D. Phần tách ra để đổi vật liệu vẫn theo số của khối ban đầu.
  function doDac(model, nk, anh) {
    const K = (nk || []).filter(o => o.t === "kl" && !o.bo), goc = new Map(model.elements.filter(e => e.tach).map(e => [e.id, e.tach])), g = id => goc.get(id) || id, D = new Map();
    const nh = Nhip.gop(model.nhipAnh, { nhip: [...((anh && anh.nhip) || []), ...K.filter(o => o.nh).map(o => ({ el: g(o.el), id: o.nh, d: o.d, cao: o.cao, khoa: o.khoa, nd: o.nd || (o.ai === "Claude" ? "Claude nhập" : "Nhập trên 3D") }))] }), xn = Anh.xacNhan(model.xacNhan, anh);
    for (const o of K) if (o.k) { const k = o.el + "|" + o.k, L = (D.get(k) || []).filter(x => x.d !== o.d); L.push({ d: o.d, p: o.p, ai: o.ai, nd: o.nd }); L.sort((a, b) => a.d - b.d); D.set(k, L); }
    return { nh: (el, id) => nh(g(el), id), xn: (el, k) => xn(g(el), k), dat: (el, k) => D.get(el + "|" + k) || (goc.has(el) ? D.get(goc.get(el) + "|" + k) : null) || null, co: D.size > 0 };
  }
  // Cộng số đo trên 3D ra % của một công tác: lo là phần chắc chắn đã đo, hi là thêm mọi chỗ chưa đo đều làm xong. null nếu chưa đo chỗ nào.
  function tong(model, ma, d, D) {
    let T = 0, lo = 0, hi = 0, n = 0, nc = 0; const L = model.elements.map(e => [e, (e.buoc || []).filter(b => b.c === ma && !("sau" in b))]).filter(x => x[1].length), pv = L.length && L.every(([e]) => e.pv); let co = false;
    for (const [e, B] of L) {
      const w = pv ? e.pv[1] - e.pv[0] : e.geo.reduce((a, g) => a + the(g), 0) || .001; T += w; if (e.nhip && B.some(b => b.k === "xay")) { const q = Nhip.lech([e], 0, d, D.nh); if (q) { co = true; lo += w * q.lo; hi += w * q.hi; n += q.n; nc += q.nc; } else { hi += w; nc += e.nhip.length; } continue; }
      const X = B.map(b => [b, (D.dat(e.id, b.k) || []).filter(x => x.d <= d).pop()]).filter(x => x[1]); if (!X.length) { hi += w; nc++; continue; } const p = Math.max(...X.map(([b, x]) => (b.a || 0) + ((b.b == null ? 1 : b.b) - (b.a || 0)) * x.p)); co = true; n++; lo += w * p; hi += w * p;
    }
    return co ? { lo: Math.min(1, lo / T), hi: Math.min(1, hi / T), n, nc } : null;
  }
  const soSanh = (x, p) => p > x.hi + .05 ? "cao" : p < x.lo - .05 ? "thap" : p > x.lo + .05 && x.nc ? "thieu" : "khop";
  return { VAT, ap, soan, moTa, phan, hopNhom, hop, the, doDac, tong, soSanh, maNhom, maHinh, gan, OK };
});
