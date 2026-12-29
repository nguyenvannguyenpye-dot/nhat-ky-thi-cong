// Ba công cụ trên khung 3D: đo, đi bộ trong nhà, bảng định danh và cao độ. Chỉ xem, không sửa mô hình.
window.CongCu3D = function ({ S, model, HM, HS, V, toast, setMode, setDay, setLv, tatSua, thoiXem, tatTach }) {
  const E = window.Engine, D = window.Do, DD = window.DinhDanh, $ = id => document.getElementById(id), h = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), cao = DD.cao, truc = (x, y) => window.Sua.gan(model.grid || {}, x, y);
  let dd = DD.make(null, model.grid), moc = DD.moc(null, model.levels); const tenMoc = m => `${m.ten}  ${cao(m.ht != null ? m.ht : m.kc)}`;

  // ---------- định danh ----------
  async function nap() { let r = null; try { r = await PC.ddRead(HM); } catch (e) { toast("Chưa đọc được bảng định danh: " + e.message, 6000); } dd = DD.make(r && r.data, model.grid); dd.file = r && r.name; moc = DD.moc(dd, model.levels); veMoc(); }
  function veMoc() {
    const G = model.grid || {}, g = (L, d) => L && L.length ? L[0][1] : d, L = []; if (!model.elements.length) return; const kho = m => m.ten === "Nhà kho" && G.x2; for (const m of moc) { if (!model.elements.some(e => e.level === m.ten) && !(model.levels || []).some(l => l[0] === m.ten)) continue; L.push({ ten: m.ten, t: tenMoc(m), ben: kho(m) ? 1 : 0, z: m.ht != null ? m.ht : m.kc, x: kho(m) ? G.x2[G.x2.length - 1][1] + 1.2 : g(G.x, 0) - 1.2, y: kho(m) ? g(G.y2, 0) - 1 : g(G.y, 0) - .8 }); } V.caoDo(L);
  }
  const hang = (k, v) => v === "" || v == null ? "" : `<span>${k}</span><b>${h(v)}</b>`;
  const cd2 = c => typeof c.z0 === "number" || typeof c.z1 === "number" ? [typeof c.z0 === "number" ? "đáy " + cao(c.z0) : "", typeof c.z1 === "number" ? "đỉnh " + cao(c.z1) : ""].filter(Boolean).join(", ") : "";
  // số đo của phần vừa bấm, lấy từ hình đang có
  function hinh(e, k) { const p = k && window.Sua.phan(e, model.grid).find(q => q.k === k), b = window.Sua.hopNhom(p ? p.i.map(i => e.geo[i]) : e.geo), n = v => D.so(v); return { ten: p && !p.k.startsWith("g:") ? p.ten : "", kt: `${n(b[3] - b[0])} x ${n(b[4] - b[1])} x ${n(b[5] - b[2])} m`, z: `đáy ${cao(b[2])}, đỉnh ${cao(b[5])}`, tr: truc((b[0] + b[3]) / 2, (b[1] + b[4]) / 2) }; }
  const dong1 = c => `<div class="kv">${hang("Mã", c.ma)}${hang("Loại", c.loai)}${hang("Ký hiệu", c.ten)}${hang("Vị trí", [c.tang, (t => t && !/trục|^toàn/i.test(t) ? "trục " + t : t)([c.tx, c.ty].filter(Boolean).join(" / "))].filter(Boolean).join(", "))}${hang("Kích thước", c.kt)}${hang("Cao độ", cd2(c))}${hang("Vật liệu", c.vl)}${hang("Mã công tác", c.ct || "Chưa có")}${hang("Bản vẽ", c.nguon)}${hang("Đối chiếu", c.tt)}</div>${c.gc ? `<div class="mut">${h(c.gc)}</div>` : ""}`;
  // bảng định danh của khối e tại điểm vừa bấm pt, mảnh manh
  function the(e, c) {
    const mau = c && c.pt && S.theMau ? S.theMau(e, c) : ""; if (mau) { const L0 = dd.cua(e); return mau + (L0.length > 1 ? `<details class="mut" data-dd="${h(e.id)}"><summary>${L0.length} cấu kiện trong khối này</summary></details>` : ""); }
    const P = window.Sua.phan(e, model.grid), q = c && (c.nhip ? P.find(x => x.nh === c.nhip) : c.manh != null ? P.find(x => x.i.includes(c.manh)) : null), r = dd.tim(e, c && c.pt), g = hinh(e, q && q.k), L = dd.cua(e), sua = S.sua.nk.some(o => !o.bo && (o.el === e.id || o.moi === e.id) && /^(hop|sao|them)$/.test(o.t));
    return `<h3>Định danh</h3>${r ? dong1(r.c) + (r.chac ? "" : '<div class="mut">Chỗ vừa bấm không có dòng riêng trong bảng định danh, đây là dòng gần nhất.</div>') : L.length ? '<p class="mut">Bấm vào từng cấu kiện trên mô hình để xem mã, kích thước, bản vẽ.</p>' : `<p class="mut">${dd.co ? "Khối này chưa có trong bảng định danh." : `Chưa có bảng định danh của ${h(HM)}. Lưu file ${h(HM)}_soat-ho-so_cao-do_dinh-danh.json cạnh file tiến độ hoặc trong thư mục Tải xuống, rồi mở lại phần mềm.`}</p>`}
      <div class="kv">${hang(q && !q.k.startsWith("g:") ? "Phần vừa bấm" : "Hình đang vẽ", (g.ten ? g.ten + ", " : "") + g.kt)}${hang("Cao độ hình", g.z)}${hang("Gần trục", g.tr)}</div>${sua ? '<div class="mut">Hình khối này đã sửa trong phần mềm, bảng định danh vẫn ghi theo bản vẽ.</div>' : ""}${L.length > 1 ? `<details class="mut" data-dd="${h(e.id)}"><summary>${L.length} cấu kiện trong khối này</summary></details>` : ""}`;
  }
  const bangCk = L => `<div class="ddb"><table class="dc"><thead><tr><th>Mã</th><th>Vị trí</th><th>Kích thước</th></tr></thead><tbody>${L.map(c => `<tr><td>${h(c.ma)}</td><td>${h([c.tx, c.ty].filter(Boolean).join(" / "))}</td><td>${h(c.kt)}</td></tr>`).join("")}</tbody></table></div>`;
  const gan = R => R.querySelectorAll("[data-dd]").forEach(x => x.ontoggle = () => { if (x.open && x.children.length < 2) { const e = model.elements.find(q => q.id === x.dataset.dd); if (e) x.insertAdjacentHTML("beforeend", bangCk(dd.cua(e))); } });
  function bangCaoDo() {
    const Q = $("dlg"), L = dd.caoDo; Q.classList.add("wide"); Q.innerHTML = `<h2>Cao độ các tầng</h2><p class="mut">${L.length ? `${h(dd.nguon)}. ±0,000 là mặt nền hoàn thiện tầng 1.` : "Chưa có bảng cao độ, đang lấy cao độ tầng của mô hình."}</p><div class="ddb"><table class="dc"><thead><tr><th>Vị trí</th><th>Hoàn thiện</th><th>Kết cấu</th><th>Bản vẽ</th><th>Đối chiếu</th></tr></thead><tbody>${(L.length ? L : moc.map(m => ({ viTri: m.ten, ketCau: m.kc }))).map(c => `<tr${c.tang ? ' class="t"' : ""}><td>${h(c.viTri)}</td><td>${h(cao(c.hoanThien))}</td><td>${h(cao(c.ketCau))}</td><td>${h(c.to)}</td><td>${h(c.ghiChu)}</td></tr>`).join("")}</tbody></table></div><div class="end"><button class="pri" id="cdX">Đóng</button></div>`; Q.onclose = () => { Q.classList.remove("wide"); Q.onclose = null; }; $("cdX").onclick = () => Q.close(); Q.showModal();
  }
  const caoTang = t => { const m = moc.find(x => x.ten === t); return m ? cao(m.ht != null ? m.ht : m.kc) : ""; };

  // ---------- đo ----------
  const KD = { kc: ["Khoảng cách", "Bấm hai điểm"], cd: ["Cao độ", "Bấm vào điểm cần biết cao độ"], nd: ["Nhiều đoạn", "Bấm từng điểm, Enter để kết thúc"], dt: ["Diện tích", "Bấm từng góc, Enter để khép kín"] }, m3 = v => D.so(v) + " m", mo = D.so;
  let dk = null, P = [], tro = null, KQ = [], md = 0, su = null;
  function ketQua(k, Q) {
    if (k === "cd") return { k, Q, t: cao(Q[0][2]), ct: `Cao ${m3(Q[0][2])} so với ±0,000, gần trục ${truc(Q[0][0], Q[0][1])}` }; if (k === "kc") { const r = D.hai(...Q); return { k, Q, t: m3(r.thang), ct: `Ngang ${mo(r.ngang)}, đứng ${mo(r.dung)}; theo X ${mo(r.x)}, theo Y ${mo(r.y)}` }; }
    if (k === "nd") return { k, Q, t: m3(D.dai(Q)), ct: `${Q.length - 1} đoạn: ${D.doan(Q).map(v => mo(v)).join(" + ")}` }; const r = D.dienTich(Q); return { k, Q, t: D.so(r.dt, 2) + " m²", ct: `${Q.length} góc, chu vi ${mo(r.cv)} m${r.lech > .02 ? `. Các góc lệch mặt phẳng tới ${mo(r.lech)} m nên số là gần đúng` : ""}` };
  }
  const giua = (a, b) => a.map((v, i) => (v + b[i]) / 2);
  function veDo() {
    const o = { doan: [], cham: [], nhan: [], mat: [] }, them = (k, Q, xong) => { for (let i = 0; i + 1 < Q.length; i++) o.doan.push([Q[i], Q[i + 1]]); if (k === "dt" && Q.length > 2) { if (xong) o.doan.push([Q[Q.length - 1], Q[0]]); o.mat.push(Q); } if (k === "kc" && Q.length === 2 && Math.abs(Q[0][2] - Q[1][2]) > .005 && Math.hypot(Q[0][0] - Q[1][0], Q[0][1] - Q[1][1]) > .005) { const c = Q[0][2] < Q[1][2] ? [Q[1][0], Q[1][1], Q[0][2]] : [Q[0][0], Q[0][1], Q[1][2]]; for (const q of Q) o.doan.push([q, c, 1]); } };
    for (const r of KQ) { them(r.k, r.Q, 1); r.Q.forEach(q => o.cham.push([q, "goc"])); o.nhan.push([r.k === "cd" ? r.Q[0] : r.k === "kc" ? giua(...r.Q) : r.k === "dt" ? D.dienTich(r.Q).tam : r.Q[r.Q.length - 1], r.t]); }
    const Q = tro && P.length ? [...P, tro.p] : P; them(dk, Q); P.forEach(q => o.cham.push([q, "goc"])); if (tro) o.cham.push([tro.p, tro.dinh]); if (tro && P.length) { const r = dk === "dt" ? (Q.length > 2 ? ketQua("dt", Q) : null) : { t: m3(D.kc(P[P.length - 1], tro.p)) }; if (r) o.nhan.push([tro.p, r.t]); } else if (tro && dk === "cd") o.nhan.push([tro.p, cao(tro.p[2])]); V.veDo(o);
  }
  function bangDo() {
    const B = $("doB"); B.hidden = !dk; if (!dk) return; B.innerHTML = `<div class="seg">${Object.entries(KD).map(([k, v]) => `<button data-k="${k}" aria-pressed="${k === dk}">${v[0]}</button>`).join("")}</div><button id="doX" aria-label="Đóng công cụ đo" title="Đóng">×</button><p>${KD[dk][1]}. Ô đỏ: bắt dính góc. Chấm vàng: bắt dính cạnh.</p>${KQ.length ? `<ol>${KQ.map((r, i) => `<li><b>${h(r.t)}</b><span>${h(r.ct)}</span><button data-i="${i}" aria-label="Xóa số đo này" title="Xóa">×</button></li>`).join("")}</ol>` : ""}<div class="ft"><span>Số đo theo mô hình 3D, không thay cho đo tại hiện trường.</span>${KQ.length ? '<button id="doC">Xóa hết</button>' : ""}</div>`;
    B.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { dk = b.dataset.k; P = []; bangDo(); veDo(); }); B.querySelectorAll("[data-i]").forEach(b => b.onclick = () => { KQ.splice(+b.dataset.i, 1); bangDo(); veDo(); }); $("doX").onclick = () => moDo(false); if ($("doC")) $("doC").onclick = () => { KQ = []; P = []; bangDo(); veDo(); };
  }
  function moDo(b) { if (b === !!dk) return; if (b) { if (S.mode === "ss") setMode("tt"); thoiXem(); if (S.sm) tatSua(); tatTach(); } dk = b ? "kc" : null; P = []; tro = null; KQ = b ? KQ : []; $("bDo").setAttribute("aria-pressed", b); document.body.classList.toggle("dodac", b); bangDo(); b ? veDo() : V.veDo(null); }
  function xongDo() { if (!dk) return; if ((dk === "nd" && P.length > 1) || (dk === "dt" && P.length > 2)) { KQ.push(ketQua(dk, P)); P = []; bangDo(); veDo(); } else if (P.length) toast(dk === "dt" ? "Diện tích cần ít nhất ba góc" : "Bấm thêm điểm nữa"); }
  function chamDo(ev) { const q = V.diem(ev); if (!q) return; if (P.length && D.kc(P[P.length - 1], q.p) < .002) return xongDo(); if (dk === "dt" && P.length > 2 && D.kc(P[0], q.p) < .002) return xongDo(); P.push(q.p); if (dk === "cd" || (dk === "kc" && P.length === 2)) { KQ.push(ketQua(dk, P)); P = []; bangDo(); } veDo(); }
  function reDo(ev) { su = ev; if (md) return; md = requestAnimationFrame(() => { md = 0; if (!dk) return; tro = V.diem(su); veDo(); }); }

  // ---------- đi bộ ----------
  let B = null, nguoi = null, phim = new Set(), vong = 0, tr = 0, giu = null, chan = true, ngam = false, bay = null, sang = null, baoHut = 0, hen = 0, lan = 0, lanT = 0;
  const DB = window.DiBo;
  const nutTang = () => moc.filter(m => m.ten === "Mái" || model.elements.some(e => e.level === m.ten)).sort((a, b) => (a.ten === "Nhà kho") - (b.ten === "Nhà kho"));
  const oKho = (x, y) => { const G = model.grid || {}, X = G.x2, Y = G.y2; return !!(X && X.length && Y && Y.length && x > X[0][1] - 1.5 && x < X[X.length - 1][1] + 1.5 && y > Math.min(...Y.map(a => a[1])) - 1.5 && y < Math.max(...Y.map(a => a[1])) + 1.5); };
  const tangO = () => { const k = oKho(nguoi.x, nguoi.y), t = DB.tang(nguoi.z, moc.filter(m => (m.ten === "Nhà kho") === k)); return t || DB.tang(nguoi.z, moc); };
  function lapSan() { B = DB.make(V.dangCo()); }
  function moDi(b) {
    if (b === !!giu) return; if (b) {
      if (!S.curve) return; if (dk) moDo(false); if (S.sm) tatSua(); thoiXem(); tatTach(); giu = { d: S.d, mode: S.mode, lv: S.lv, rong: document.body.classList.contains("rong") }; if (S.mode === "ss") setMode("tt"); if (S.lv) setLv(null); $("right").hidden = true; if (S.sel) { V.select(null); } ngam = true; lapSan(); document.body.classList.add("dibo"); if (!giu.rong) $("cF").click(); $("bDi").setAttribute("aria-pressed", true); sang = null; khung(); return;
    }
    cancelAnimationFrame(vong); vong = 0; phim.clear(); lan = 0; V.diBo(null); nguoi = bay = null; ngam = false; const g = giu; giu = null; B = null; document.body.classList.remove("dibo"); $("db").hidden = $("dbT").hidden = true; $("bDi").setAttribute("aria-pressed", false); if (!g.rong && document.body.classList.contains("rong")) $("cF").click(); if (S.mode !== g.mode) setMode(g.mode); if (S.d !== g.d) setDay(g.d); if (g.lv) setLv(g.lv); if (S.sel) V.select(S.sel);
  }
  const laHt = () => giu && S.mode === "kh" && S.d === S.d1;
  function khung() {
    const Q = $("db"); Q.hidden = false; const T = nutTang(); Q.innerHTML = `<div id="dbV">${nguoi ? "" : "<b>Bấm vào sàn để vào, hoặc chọn tầng</b>"}</div><div class="hg"><label>Tầng <select id="dbL"><option value="">Chọn</option>${T.map((m, i) => `<option value="${i}">${h(tenMoc(m))}</option>`).join("")}</select></label><div class="seg"><button data-ht="" aria-pressed="${!laHt()}">Ngày ${E.vn(laHt() ? giu.d : S.d, false)}</button><button data-ht="1" aria-pressed="${!!laHt()}">Nhà hoàn thiện</button></div><button id="dbC" aria-pressed="${chan}" title="Tắt thì đi xuyên qua tường, cột">Tường, cột chặn</button><button id="dbG" aria-pressed="${$("bC").getAttribute("aria-pressed")}" title="Ẩn, hiện giáo, ván khuôn, cốt thép">Giáo, ván khuôn</button><button id="dbA"><svg class="i"><use href="#i-anh"/></svg>Chụp ảnh</button><button class="pri" id="dbX">Thoát</button></div>${nguoi ? '<p>Phím mũi tên hoặc W A S D để đi, hoặc lăn chuột giữa: lên là tới, xuống là lui. Kéo chuột để nhìn quanh. Bấm vào sàn để tới, bấm vào cấu kiện để xem thông tin.</p>' : ""}`;
    $("dbL").onchange = () => { const m = T[+$("dbL").value]; if ($("dbL").value === "") return; $("dbL").blur(); toiTang(m); }; Q.querySelectorAll("[data-ht]").forEach(b => b.onclick = () => { if (!!b.dataset.ht === !!laHt()) return; if (b.dataset.ht) { giu.d = S.d; giu.xem = S.mode; setMode("kh"); setDay(S.d1); } else { setMode(giu.xem || "tt"); setDay(giu.d); } doiNha(); khung(); hien(); }); $("dbC").onclick = () => { chan = !chan; $("dbC").setAttribute("aria-pressed", chan); cv.focus(); }; $("dbA").onclick = chupAnh; $("dbG").onclick = () => { $("bC").click(); $("dbG").setAttribute("aria-pressed", $("bC").getAttribute("aria-pressed")); doiNha(); cv.focus(); }; clearTimeout(hen); hen = setTimeout(() => { const x = Q.querySelector("p"); if (x && nguoi) x.remove(); }, 15000); $("dbX").onclick = () => moDi(false); hien();
  }
  const cv = $("cv");
  // khung nhìn đổi ngày hoặc đổi khung: mặt sàn, tường có thể khác
  function doiNha() { lapSan(); if (nguoi) { const s = B.san(nguoi.x, nguoi.y, nguoi.z + .3); if (s != null) nguoi.z = s; dat(); tr = performance.now(); chay(); } }
  function dat() { V.diBo({ x: nguoi.x, y: nguoi.y, z: nguoi.m, h: nguoi.h, n: nguoi.n }); }
  function vao(p, huong) { const moi = !nguoi; nguoi = { x: p[0], y: p[1], z: p[2], m: p[2] + DB.MAT, h: huong != null ? huong : nguoi ? nguoi.h : 0, n: 0 }; bay = null; if (sang) the3(null); dat(); if (moi) khung(); else hien(); cv.focus(); }
  function toiTang(m) { const G = model.grid || {}, mm = L => L && L.length ? (L[0][1] + L[L.length - 1][1]) / 2 : 0, kho = m.ten === "Nhà kho" && G.x2, o = nguoi && !oKho(nguoi.x, nguoi.y) && !kho, x = kho ? mm(G.x2) : o ? nguoi.x : mm(G.x), y = kho ? mm(G.y2) : o ? nguoi.y : mm(G.y); let p = B.choDung(m.kc, x, y); if (!p && m.ht != null) p = B.choDung(m.ht, x, y); if (!p) { $("dbL").value = ""; return toast(`${m.ten} chưa có sàn để đứng ở ngày đang xem. Bấm "Nhà hoàn thiện" để xem khi xong.`, 6000); }
    vao(p, huongVao(p)); }
  function hien() { const Q = $("dbV"); if (!Q || !nguoi) return; const t = tangO(), l = t && nguoi.z - t.kc > .5; const S1 = $("dbL"), n = t ? nutTang().findIndex(m => m.ten === t.ten) : -1; if (S1 && document.activeElement !== S1) S1.value = n < 0 ? "" : String(n); Q.innerHTML = `<b>${h(t ? (l ? "Trên " : "") + t.ten : "Dưới nền")}</b><span>Gần trục <b>${h(truc(nguoi.x, nguoi.y))}</b></span><span>Sàn đang đứng <b>${cao(nguoi.z)}</b></span><span>Tầm mắt <b>${cao(nguoi.m)}</b></span>`; }
  const PH = { ArrowUp: "t", KeyW: "t", ArrowDown: "l", KeyS: "l", ArrowLeft: "xt", ArrowRight: "xp", KeyA: "tr", KeyD: "ph" };
  function buoc(luc) {
    vong = 0; if (!nguoi) return; const dt = Math.max(0, Math.min(.25, (luc - tr) / 1000 || .016)); tr = luc; const K = k => [...phim].some(p => PH[p] === k) ? 1 : 0; let con = false;
    if (bay) { bay.t = Math.min(1, bay.t + dt / .55); const s = bay.t * bay.t * (3 - 2 * bay.t); nguoi.x = bay.a[0] + (bay.b[0] - bay.a[0]) * s; nguoi.y = bay.a[1] + (bay.b[1] - bay.a[1]) * s; nguoi.m = bay.a[2] + (bay.b[2] + DB.MAT - bay.a[2]) * s; nguoi.z = bay.b[2]; if (bay.t >= 1) bay = null; con = true; }
    else {
      nguoi.h += (K("xt") - K("xp")) * 1.7 * dt; const f = K("t") - K("l"), g = K("ph") - K("tr"), l = Math.hypot(f, g); if (l) { const v = 1.7 * dt / l, dx = (Math.cos(nguoi.h) * f + Math.sin(nguoi.h) * g) * v, dy = (Math.sin(nguoi.h) * f - Math.cos(nguoi.h) * g) * v, r = B.di([nguoi.x, nguoi.y, nguoi.z], dx, dy, chan); [nguoi.x, nguoi.y, nguoi.z] = r.p; if (r.vi === "hut" && luc - baoHut > 4000) { baoHut = luc; toast("Phía trước hụt sàn", 2000); } } if (lan) { const q = Math.abs(lan) < .02 ? lan : lan * Math.min(1, dt * 9), r = B.di([nguoi.x, nguoi.y, nguoi.z], Math.cos(nguoi.h) * q, Math.sin(nguoi.h) * q, chan); lan -= q; if (r.vi && Math.hypot(r.p[0] - nguoi.x, r.p[1] - nguoi.y) < Math.abs(q) * .3) { lan = 0; if (r.vi === "hut" && luc - baoHut > 4000) { baoHut = luc; toast("Phía trước hụt sàn", 2000); } } [nguoi.x, nguoi.y, nguoi.z] = r.p; } const d = nguoi.z + DB.MAT - nguoi.m; nguoi.m += Math.abs(d) < .002 ? d : d * Math.min(1, dt * 11); con = l || lan || K("xt") || K("xp") || Math.abs(d) > .002;
    } dat(); hien(); if (con) chay();
  }
  function chay() { if (!vong && nguoi) { if (!phim.size && !bay && !lan) tr = performance.now(); vong = requestAnimationFrame(buoc); } }
  function the3(p) {
    const T = $("dbT"); sang = p; V.hot(p ? p.e.id : null); $("tip").style.display = "none"; if (!p) { T.hidden = true; return; } T.hidden = false; T.innerHTML = `<button id="dtX" aria-label="Đóng">×</button><h2>${h(p.e.name)}</h2><div class="mut">${h(p.e.level)}${p.e.note ? ". " + h(p.e.note) : ""}</div>${the(p.e, p)}<div class="hn"><button class="pri" id="dtL">Ghi lỗi ở đây</button><button id="dtC">Xem chi tiết</button></div>`; gan(T); $("dtX").onclick = () => { the3(null); cv.focus(); }; $("dtL").onclick = () => { phim.clear(); HS.X.newLoi(p.e, p.pt, null); }; $("dtC").onclick = () => { moDi(false); S.dc = { el: p.e.id, pt: p.pt, manh: p.manh, nhip: p.nhip }; S.moKhoi(p.e.id); };
  }
  function bamDi(ev) {
    const p = V.pick(ev); if (!p || !p.pt) return the3(null); if (p.pin) { const r = HS.db.recs.find(x => x.id === p.pin); if (r) HS.form(r); return; }
    if (p.tren) { const s = B.dungDuoc(p.pt[0], p.pt[1], p.pt[2]) != null ? p.pt : B.choDung(p.pt[2], p.pt[0], p.pt[1]); if (s && Math.hypot(s[0] - p.pt[0], s[1] - p.pt[1]) < 1.5) { the3(null); if (!nguoi) return vao(s, huongVao(s)); bay = { a: [nguoi.x, nguoi.y, nguoi.m], b: s, t: 0 }; tr = performance.now(); chay(); return; } } if (nguoi) the3(p); else toast("Chỗ này không đứng được. Bấm vào mặt sàn, hoặc chọn tầng ở trên.", 4000);
  }
  // vào nhà thì nhìn về phía thoáng nhất
  function huongVao(p) { let hg = 0, xa = -1; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = B.di(p, 14 * Math.cos(a), 14 * Math.sin(a), 2).p, d = Math.hypot(r[0] - p[0], r[1] - p[1]); if (d > xa) { xa = d; hg = a; } } return hg; }
  async function chupAnh() {
    const c = V.chup(), x = c.getContext("2d"), k = c.width / 1600, t = nguoi && tangO(), d = new Date(), z = n => String(n).padStart(2, "0"), chu = [`${model.name}. ${laHt() ? "Nhà hoàn thiện theo mô hình" : `Mô hình ngày ${E.vn(S.d)}`}`, nguoi ? `${t ? t.ten : ""}, gần trục ${truc(nguoi.x, nguoi.y)}, sàn ${cao(nguoi.z)}` : "Toàn cảnh"]; x.fillStyle = "#0a2342d0"; x.fillRect(0, c.height - 74 * k, c.width, 74 * k); x.fillStyle = "#fff"; x.font = `600 ${24 * k}px 'Segoe UI',sans-serif`; x.fillText(chu[0], 20 * k, c.height - 43 * k); x.font = `${20 * k}px 'Segoe UI',sans-serif`; x.fillText(chu[1], 20 * k, c.height - 15 * k);
    try { const b = await new Promise(r => c.toBlob(r, "image/jpeg", .9)), f = await PC.hsWrite(HM, "Ảnh 3D", `Di bo ${t ? t.ten : HM} ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}h${z(d.getMinutes())}m${z(d.getSeconds())}.jpg`, new Uint8Array(await b.arrayBuffer())); toast(`Đã lưu "${f.name}" trong thư mục hồ sơ, mục Ảnh 3D`, 6000); S.anh3d = f; } catch (e) { toast("Chưa lưu được ảnh: " + e.message, 6000); } cv.focus();
  }

  // ---------- chuột, phím ----------
  let nm = null;
  const vung = $("view"), trenCv = e => e.target === cv;
  vung.addEventListener("pointerdown", e => { if (!trenCv(e)) return; if (nguoi && !e.button) { nm = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, keo: false }; cv.setPointerCapture(e.pointerId); e.stopPropagation(); cv.focus(); } else if (dk || ngam) nm = { x0: e.clientX, y0: e.clientY }; }, true);
  vung.addEventListener("pointermove", e => { if (!trenCv(e)) return; if (nguoi && nm) { const dx = e.clientX - nm.x, dy = e.clientY - nm.y; if (nm.keo || Math.hypot(e.clientX - nm.x0, e.clientY - nm.y0) > 5) { nm.keo = true; nguoi.h += dx * .0042; nguoi.n = Math.max(-1.35, Math.min(1.35, nguoi.n + dy * .0042)); if (!vong) dat(); } nm.x = e.clientX; nm.y = e.clientY; e.stopPropagation(); return; } if (dk) { e.stopPropagation(); if (!e.buttons) reDo(e); } }, true);
  vung.addEventListener("pointerup", e => { if (!trenCv(e) || !nm) return; const n = nm; nm = null; if (!nguoi && !dk && !ngam) return; if (!nguoi) { if (e.button || Math.hypot(e.clientX - n.x0, e.clientY - n.y0) > 5) return; dk ? chamDo(e) : bamDi(e); return; } e.stopPropagation(); if (!n.keo && !e.button) bamDi(e); }, true);
  // lăn chuột giữa: một nấc đi 0,6 m theo hướng nhìn, lăn nhanh thì mỗi nấc đi xa hơn
  vung.addEventListener("wheel", e => { if (!nguoi || !trenCv(e)) return; e.preventDefault(); e.stopPropagation(); if (bay || !e.deltaY) return; const t = performance.now(), n = Math.max(-3, Math.min(3, e.deltaY / (e.deltaMode ? 3 : 100))), k = t - lanT < 90 ? 2 : t - lanT < 180 ? 1.4 : 1; lanT = t; if (lan * n > 0) lan = 0; lan = Math.max(-4, Math.min(4, lan - n * .6 * k)); if (!vong) tr = t; chay(); }, { capture: true, passive: false });
  cv.addEventListener("dblclick", () => { if (dk) xongDo(); });
  const go = () => /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName) || $("dlg").open;
  // trả về true khi phím đã được dùng cho đo hoặc đi bộ
  function phimXuong(e) {
    if (go()) { if (e.key === "Escape" && giu && !$("dlg").open) { document.activeElement.blur(); return true; } return false; }
    if (dk) { if (e.key === "Enter") { xongDo(); return true; } if (e.key === "Backspace" && P.length) { P.pop(); veDo(); return true; } if (e.key === "Escape") { if (P.length) { P = []; veDo(); } else moDo(false); return true; } return false; }
    if (!giu) return false; if (e.key === "Escape") { sang ? the3(null) : moDi(false); return true; } if (nguoi && !e.ctrlKey && !e.altKey && !e.metaKey && PH[e.code] && !e.shiftKey) { if (!phim.size) tr = performance.now(); phim.add(e.code); e.preventDefault(); chay(); return true; } return false;
  }
  addEventListener("keyup", e => phim.delete(e.code)); addEventListener("blur", () => phim.clear());
  $("bDo").onclick = () => moDo(!dk); $("bDi").onclick = () => moDi(!giu); $("bBcd").onclick = bangCaoDo;
  $("bCd").onclick = () => { const b = $("bCd").getAttribute("aria-pressed") !== "true"; $("bCd").setAttribute("aria-pressed", b); V.caoDoHien(b); PC.set("hien-cao-do", b); }; PC.get("hien-cao-do").then(b => { if (b === false) { $("bCd").setAttribute("aria-pressed", false); V.caoDoHien(false); } }).catch(() => {});
  return { nap, the, gan, caoTang, phimXuong, ban: () => !!dk || !!giu, thoi: () => { moDo(false); moDi(false); }, moDo, moDi, toiTang: t => toiTang(moc.find(m => m.ten === t)), moc: () => moc, dd: () => dd, doc: () => ({ do: KQ.map(r => ({ k: r.k, t: r.t, ct: r.ct })), nguoi: nguoi && { ...nguoi } }) };
};
