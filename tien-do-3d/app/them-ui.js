// Khối lượng, lỗi hiện trường, ảnh nhật ký, phân tích dự báo. Dùng chung dữ liệu hồ sơ với hoso-ui.js (get db qua hàm vì bộ ví dụ thay cả db).
window.ThemUI = function ({ S, model, HM, elName, toast, task, folder, refresh, recalc, form, save, bar, nkKey, today, db, demo }) {
  const E = window.Engine, H = window.HoSo, $ = id => document.getElementById(id), h = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const UNITS = ["m³", "m²", "m", "tấn", "kg", "cái", "bộ"], num = i => H.qnum(i.value), loiOf = () => db().recs.filter(r => r.type === "HT-LOI");
  const cum = v => (v.th || []).reduce((a, x) => a + x.q, 0), msg = e => e.message.replace(/^Error invoking remote method '[^']*': (Error: )?/, "");
  const dialog = html => { const D = $("dlg"); D.classList.add("wide"); D.innerHTML = html; const off = () => { D.close(); D.classList.remove("wide"); D.oncancel = null; }; D.oncancel = e => { e.preventDefault(); off(); }; if (!D.open) D.showModal(); return off; };

  // ---------- khối lượng ----------
  function volBody(t) {
    const v = H.vol(db(), t.code), g = H.estimate(model, t), raw = db().vol[t.code] || {}; let o = bar() + `<h3>Khối lượng ${h(t.label)}</h3>`;
    if (v && v.goc != null) o += `<div class="q4">${[["Thiết kế", v.goc, "#8295a9"], ["Thực hiện", v.th, "var(--doing)"], ["Nghiệm thu", v.nt, "var(--done)"], ["Thanh toán", v.tt, "var(--navy)"]].map(([n, x, c]) => `<div><div class="n"><span>${n}</span><b>${x == null ? "Chưa nhập" : `${H.qty(x)} ${h(v.u)}${n === "Thiết kế" || !v.goc ? "" : ` (${E.pct(x / v.goc)})`}`}</b></div><div class="pb" style="--c:${c}"><i style="width:${v.goc ? Math.min(100, (x || 0) / v.goc * 100) : 0}%"></i></div></div>`).join("")}</div><div class="mut">${v.adj ? `Thiết kế gốc ${H.qty(v.tk)}, đã cộng ${H.qty(v.adj)} ${h(v.u)} phát sinh và thay đổi được duyệt. ` : ""}File tiến độ đang ghi ${E.pct(t.p)}. ${v.est ? "Khối lượng thiết kế đang là số ước tính từ mô hình, chưa dùng để cảnh báo." : ""}</div>`;
    else o += '<div class="mut">Nhập khối lượng thiết kế để so với phần đã làm, đã nghiệm thu và đã thanh toán.</div>';
    o += `<div class="inl"><label>Thiết kế<input id="vT" inputmode="decimal" value="${raw.tk == null ? "" : H.qty(raw.tk)}"></label><label>Đơn vị<input id="vU" list="uL" value="${h(raw.u || (g ? g.u : ""))}"><datalist id="uL">${UNITS.map(u => `<option value="${u}">`).join("")}</datalist></label><button id="vS">Lưu</button></div>`;
    if (g && (raw.tk == null || raw.est)) o += `<div class="mut" style="margin-top:6px">Mô hình 3D ước tính khoảng ${H.qty(g.tk)} ${g.u}. ${raw.tk == null ? '<button class="lk" id="vG">Dùng tạm số này</button>' : "Khi có dự toán, anh nhập số đúng vào đây."}</div>`;
    if (v) o += `<h3>Ghi khối lượng làm thêm</h3><div class="inl"><label>Ngày<input id="vD" type="date" value="${today()}"></label><label>Khối lượng (${h(v.u)})<input id="vQ" inputmode="decimal"></label><button id="vA">Ghi</button></div>${(raw.th || []).map((x, i) => [x, i]).sort((a, b) => b[0].d - a[0].d).map(([x, i]) => `<div class="att"><span>${E.vn(x.d)}: ${H.qty(x.q)} ${h(v.u)}</span><button data-vx="${i}">Bỏ</button></div>`).join("")}<div class="mut" style="margin-top:8px">Khối lượng nghiệm thu và thanh toán lấy từ biên bản nghiệm thu, đề nghị thanh toán đã ký trong tab Hồ sơ.</div>`;
    return o + '<button class="big" id="vB">Bảng khối lượng cả hạng mục</button>';
  }
  const set = (code, f) => { const V = db().vol, was = V[code]; V[code] = f(JSON.parse(JSON.stringify(was || {}))); return () => { if (was) V[code] = was; else delete V[code]; }; };
  async function put(code, f) { const undo = set(code, f); if (!await save()) undo(); }
  function table() {
    const L = S.tasks, val = (t, k) => { const v = db().vol[t.code]; return !v ? "" : k === "u" ? v.u || "" : k === "tk" ? (v.tk == null ? "" : H.qty(v.tk)) : (v.th || []).length ? H.qty(cum(v)) : ""; };
    const off = dialog(`<h2>Bảng khối lượng ${h(HM)}</h2><div class="mut">Chép một vùng ô từ Excel rồi dán vào ô đầu tiên, các dòng dưới tự điền theo thứ tự. Cột Đã làm là số cộng dồn đến hôm nay.</div><div class="kt"><table><thead><tr><th>Công tác</th><th>Đơn vị</th><th>Thiết kế</th><th>Đã làm</th></tr></thead><tbody>${L.map((t, i) => `<tr><td>${h(t.label)} <span class="mut">${t.code}</span></td>${["u", "tk", "th"].map((k, j) => `<td><input data-i="${i}" data-j="${j}" value="${h(val(t, k))}" aria-label="${["Đơn vị", "Thiết kế", "Đã làm"][j]} ${h(t.label)}"></td>`).join("")}</tr>`).join("")}</tbody></table></div><p id="kX" role="alert" style="margin:8px 0 0"></p><div class="end"><button id="kE" style="margin-right:auto">Điền số ước tính từ mô hình</button><button id="kZ">Hủy</button><button class="pri" id="kS">Lưu</button></div>`), D = $("dlg"), at = (i, j) => D.querySelector(`[data-i="${i}"][data-j="${j}"]`), est = new Set(L.filter(t => (db().vol[t.code] || {}).est).map(t => t.code));
    D.querySelectorAll(".kt input").forEach(x => { x.oninput = () => { if (x.dataset.j === "1") est.delete(L[x.dataset.i].code); }; x.onpaste = e => { const s = e.clipboardData.getData("text"); if (!/[\t\n]/.test(s.trim())) return; e.preventDefault(); s.replace(/\r/g, "").replace(/\n$/, "").split("\n").forEach((r, a) => r.split("\t").forEach((c, b) => { const y = at(+x.dataset.i + a, +x.dataset.j + b); if (y) { y.value = c.trim(); y.oninput(); } })); }; });
    $("kE").onclick = () => { let n = 0; L.forEach((t, i) => { const g = H.estimate(model, t); if (g && !at(i, 1).value) { at(i, 0).value = g.u; at(i, 1).value = H.qty(g.tk); est.add(t.code); n++; } }); $("kX").textContent = n ? `Đã điền ${n} công tác bê tông và xây. Đây là số ước tính, anh thay bằng dự toán khi có.` : "Không còn công tác nào ước tính được."; };
    $("kZ").onclick = off; $("kS").onclick = async () => {
      const N = JSON.parse(JSON.stringify(db().vol)); for (let i = 0; i < L.length; i++) {
        const t = L[i], [u, a, b] = [0, 1, 2].map(j => at(i, j).value.trim()), tk = H.qnum(a), th = H.qnum(b), bad = x => { $("kX").textContent = `${t.label}: ${x}`; at(i, u ? 1 : 0).focus(); };
        if (!u && !a && !b) { delete N[t.code]; continue; } if (!u) return bad("cần nhập đơn vị."); if (a && (tk == null || tk < 0) || b && (th == null || th < 0)) return bad("khối lượng phải là số, không âm.");
        const v = N[t.code] || (N[t.code] = {}), old = cum(v); v.u = u; v.tk = tk; v.est = est.has(t.code) || undefined; if (!b) v.th = []; else if (Math.abs(th - old) > .005) v.th = [...(v.th || []), { d: S.now, q: Math.round((th - old) * 1000) / 1000 }];
      }
      const was = db().vol; db().vol = N; if (await save()) { off(); toast("Đã lưu bảng khối lượng"); } else { db().vol = was; $("kX").textContent = "Chưa lưu được."; }
    };
  }
  const rows = T => T.map(t => [t, H.vol(db(), t.code)]).filter(x => x[1]).map(([t, v]) => [`${t.label} (${t.code})`, v.u, v.tk == null ? "" : H.qty(v.tk) + (v.est ? " (ước tính)" : ""), v.adj ? H.qty(v.adj) : "", ...[v.th, v.nt, v.tt].map(x => x == null ? "" : H.qty(x))]);

  // ---------- lỗi hiện trường ----------
  const PIN = r => r.st === "cho" ? "#d9930f" : E.toDay(r.han) && S.now > E.toDay(r.han) ? "#8d1f14" : "#cf3f30";
  const pins = d => loiOf().filter(r => H.open(r) && r.els.length && H.day(r) <= d).map(r => ({ id: r.id, el: r.els[0], pt: r.pt, c: PIN(r) }));
  const newLoi = (e, pt, code) => { if (demo()) return toast("Thoát ví dụ rồi mới ghi lỗi thật."); form(null, { type: "HT-LOI", codes: code && task(code) ? [code] : [], els: [e.id], pt, han: E.iso(S.now + 7), vt: window.ViTriLoi.near(pt, model.grid) }); };
  async function importLoi() {
    if (demo()) return toast("Thoát ví dụ rồi mới nhập lỗi thật."); const old = new Map(loiOf().filter(r => r.src).map(r => [r.src, r])); let x; try { x = await PC.hsLoi(HM, Object.fromEntries([...old].map(([k, r]) => [k, r.srcUpd || 0])), folder({ type: "HT-LOI" })); } catch (e) { return toast(msg(e), 8000); } if (!x) return;
    const was = db().recs, add = [], drop = []; let lost = 0; const next = was.slice();
    for (const o of x.items) {
      const r = old.get(o.src), loc = window.ViTriLoi.locate(o.vt, model), base = { no: o.no, title: o.title, date: o.date, st: o.st, muc: o.muc, dv: o.dv, han: o.han, vt: o.vt, srcUpd: o.upd };
      if (r) { const own = r.files.filter(f => !(r.srcF || []).includes(f.rel)); drop.push(...(r.srcF || [])); next[next.indexOf(r)] = Object.assign({}, r, base, { files: [...o.files, ...own], srcF: o.files.map(f => f.rel), log: r.st === o.st ? r.log : [...r.log, { at: new Date().toISOString(), st: o.st }] }); continue; }
      const e = loc && model.elements.find(q => q.id === loc.el), L = e ? e.stages.map(task).filter(Boolean) : [], t = L.filter(q => q.p > 0).pop() || L[0]; if (!e) lost++;
      add.push(Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), type: "HT-LOI", codes: t ? [t.code] : [], els: e ? [e.id] : [], who: "", log: [{ at: new Date().toISOString(), st: o.st }], src: o.src, srcF: o.files.map(f => f.rel), files: o.files, note: o.note }, base, loc && loc.pt ? { pt: loc.pt } : {}));
    }
    db().recs = [...next, ...add]; if (!await save()) { db().recs = was; await PC.hsTrash(HM, x.items.flatMap(o => o.files.map(f => f.rel))); return; } if (drop.length) await PC.hsTrash(HM, drop);
    const L = [`${add.length} lỗi mới`, `${x.items.length - add.length} lỗi cập nhật`]; if (x.same) L.push(`${x.same} lỗi không đổi`); if (x.skip) L.push(`bỏ qua ${x.skip} lỗi của hạng mục khác`); toast("Đã nhận: " + L.join(", ") + "." + (lost ? ` ${lost} lỗi chưa rõ cấu kiện, anh mở ra chọn giúp.` : ""), 10000); window.TD3D.loi = { add: add.length, lost };
  }
  // ---------- điện thoại: gửi gói số liệu sang, nhận việc đã ghi về ----------
  async function thumb(rel) {
    const b = await PC.hsImg(HM, rel).catch(() => null); if (!b) return null; const u = URL.createObjectURL(new Blob([b]));
    try { const i = new Image(); i.src = u; await i.decode(); const k = Math.min(1, 900 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", .7); } catch (e) { return null; } finally { URL.revokeObjectURL(u); }
  }
  async function phoneOut() {
    if (demo()) return toast("Thoát ví dụ rồi mới gửi."); const B = window.DongBo, img = {}; for (const rel of B.images(db().recs)) { const x = await thumb(rel); if (x) img[rel] = x; }
    const r = await PC.hsGoi(HM, JSON.stringify(B.pack({ model, tasks: S.tasks, hist: S.hist, diaries: S.diaries, holidays: S.holidays, date: S.date, db: db(), img }))); if (r) toast(`Đã lưu ${r.name}. Anh gửi file này sang điện thoại qua Zalo hoặc Drive, rồi mở bằng app Tiến độ 3D.`, 10000); return r;
  }
  async function phoneIn() {
    if (demo()) return toast("Thoát ví dụ rồi mới nhận."); const B = window.DongBo; let x; try { const t = await PC.hsNhan(); if (!t) return; x = B.read(t, "ve"); } catch (e) { return toast(msg(e), 8000); } if (x.hm !== HM) return toast(`File này của ${x.hm}. Anh chuyển sang ${x.hm} rồi nhận.`, 8000);
    const seen = new Set(db().dt || []), wrote = [], F = new Map(); let lost = 0;
    try { for (const op of x.ops) if (op && !seen.has(op.id) && Array.isArray(op.ph)) { const L = []; for (const p of op.ph.slice(0, 10)) { const m = /^data:image\/jpeg;base64,(.+)$/.exec((x.photos || {})[p] || ""); if (!m) { lost++; continue; } const f = await PC.hsWrite(HM, folder({ type: "HT-LOI" }), `Dien thoai ${String(op.at).slice(0, 10)}.jpg`, Uint8Array.from(atob(m[1]), c => c.charCodeAt(0))); L.push(f); wrote.push(f.rel); } F.set(op.id, L); } } catch (e) { await PC.hsTrash(HM, wrote); return toast("Chưa ghi được ảnh: " + msg(e), 9000); }
    const D = db(), was = { recs: D.recs, vol: D.vol, dt: D.dt }, r = B.apply(D, x.ops, op => F.get(op.id)); Object.assign(D, { recs: r.db.recs, vol: r.db.vol, dt: r.db.dt }); if (!await save()) { Object.assign(D, was); await PC.hsTrash(HM, wrote); return; }
    const used = new Set(D.recs.flatMap(q => q.files.map(f => f.rel))), un = wrote.filter(q => !used.has(q)); if (un.length) await PC.hsTrash(HM, un);
    const L = [r.add && `${r.add} lỗi, ảnh mới`, r.st && `${r.st} lần đổi tình trạng`, r.vol && `${r.vol} khối lượng`, r.old && `${r.old} việc đã nhận trước đó`].filter(Boolean); recalc(); window.TD3D.ve = r;
    const off = dialog(`<h2>Đã nhận từ điện thoại</h2><p>${L.join(", ") || "Không có việc nào mới"}.</p>${lost ? `<p>${lost} ảnh không có trong file.</p>` : ""}${r.skip.length ? `<p>Không áp dụng ${r.skip.length} việc:</p><ul>${r.skip.map(k => `<li>${h((k.op && ((k.op.rec && k.op.rec.title) || (D.recs.find(q => q.id === k.op.rec) || {}).title || k.op.code)) || "Việc không rõ")}: ${h(k.why)}</li>`).join("")}</ul>` : ""}<div class="mut">Anh gửi lại số liệu mới sang điện thoại để hai bên giống nhau.</div><div class="end"><button id="pG">Gửi sang điện thoại</button><button class="pri" id="pC">Đóng</button></div>`); $("pC").onclick = off; $("pG").onclick = () => { off(); phoneOut(); };
  }
  function phone() {
    const off = dialog(`<h2>Điện thoại</h2><div class="row"><div>Gửi sang điện thoại<span>Xuất một file gồm mô hình 3D, tiến độ, nhật ký, hồ sơ và ảnh lỗi đang mở. Không kèm giá trị tiền.</span></div><button class="pri" id="pO">Xuất file</button></div><div class="row"><div>Nhận từ điện thoại<span>Lỗi, ảnh và khối lượng ghi ngoài công trường. Nhận lại file cũ không bị nhân đôi.</span></div><button id="pI">Chọn file</button></div><div class="end"><button id="pC">Đóng</button></div>`);
    $("pC").onclick = off; $("pO").onclick = async () => { const b = $("pO"); b.disabled = true; try { if (await phoneOut()) off(); } catch (e) { toast("Chưa xuất được: " + msg(e), 9000); } b.disabled = false; }; $("pI").onclick = () => { off(); phoneIn(); };
  }
  function hm() {
    const L = loiOf(), O = L.filter(H.open), late = O.filter(r => r.st !== "cho" && E.toDay(r.han) && S.now > E.toDay(r.han)), by = new Map(); for (const r of O) by.set(r.dv || "Chưa giao", (by.get(r.dv || "Chưa giao") || 0) + 1); const n = S.tasks.filter(t => H.vol(db(), t.code)).length, lost = L.filter(r => H.open(r) && !r.els.length && !r.codes.length);
    return `<h3>Lỗi hiện trường</h3><div class="kv"><span>Chờ khắc phục</span><b>${O.filter(r => r.st !== "cho").length}</b><span>Đã sửa, chờ kiểm tra</span><b>${O.filter(r => r.st === "cho").length}</b><span>Quá hạn</span><b>${late.length}</b><span>Đã đóng</span><b>${L.length - O.length}</b>${[...by].map(([k, v]) => `<span>${h(k)}</span><b>${v} lỗi đang mở</b>`).join("")}</div>${lost.length ? `<div class="mut">${lost.length} lỗi chưa rõ cấu kiện, xem ở nhóm hồ sơ phía dưới.</div>` : ""}<button class="big" id="lN">Nhập từ Defect list, Chụp lỗi nhanh</button><h3>Khối lượng</h3><div class="mut">Đã nhập cho ${n}/${S.tasks.length} công tác.</div><button class="big" id="vB">Bảng khối lượng cả hạng mục</button>`;
  }

  // ---------- nhật ký: gắn dòng, ảnh ----------
  function nkForm(text) {
    const pick = new Set(db().nk[nkKey(text)] || []), off = dialog(`<h2>Gắn dòng nhật ký</h2><p><b>${h(text)}</b></p><div class="mut">Các ngày khác có dòng giống hệt cũng tự gắn theo.</div><div class="fm" style="display:block"><input type="search" id="nQ" placeholder="Tìm công tác hoặc mã" aria-label="Tìm công tác" style="margin-top:8px"><div class="pick" id="nL" style="max-height:44vh"></div></div><div class="end"><button id="nN" style="margin-right:auto">Không thuộc công tác nào</button><button id="nZ">Hủy</button><button class="pri" id="nS">Gắn</button></div>`);
    const paint = () => { const q = E.nfc($("nQ").value).toLowerCase(); $("nL").innerHTML = S.tasks.filter(t => !q || (t.code + " " + t.label).toLowerCase().includes(q)).map(t => `<label><input type="checkbox" value="${t.code}"${pick.has(t.code) ? " checked" : ""}>${h(t.label)} <span class="mut">${t.code}, ${E.pct(t.p)}</span></label>`).join(""); $("nL").querySelectorAll("input").forEach(i => i.onchange = () => i.checked ? pick.add(i.value) : pick.delete(i.value)); };
    const go = async L => { const k = nkKey(text), was = db().nk[k]; db().nk[k] = L; if (await save()) { off(); recalc(); toast(L.length ? "Đã gắn vào công tác" : "Đã ghi nhớ, không nhắc lại"); } else if (was) db().nk[k] = was; else delete db().nk[k]; };
    $("nQ").oninput = paint; paint(); $("nZ").onclick = off; $("nN").onclick = () => go([]); $("nS").onclick = () => pick.size ? go([...pick]) : toast("Anh chọn ít nhất một công tác.");
  }
  let urls = []; const url = (b, n) => { const u = URL.createObjectURL(new Blob([b], { type: /png$/i.test(n) ? "image/png" : /webp$/i.test(n) ? "image/webp" : "image/jpeg" })); urls.push(u); return u; }, free = () => { urls.forEach(URL.revokeObjectURL); urls = []; };
  async function photos(file, d, t) {
    let L = []; try { const z = window.T3.unzipSync(new Uint8Array(await PC.nkRead(file)), { filter: f => /^xl\/media\/.*\.(jpe?g|png)$/i.test(f.name) }); L = Object.entries(z).sort((a, b) => a[0].localeCompare(b[0], "en", { numeric: true })); } catch (e) { return toast("Không đọc được ảnh trong " + file, 6000); }
    if (!L.length) return toast("Nhật ký ngày này không có ảnh."); free(); const off = dialog(`<h2>Ảnh nhật ký ngày ${E.vn(d)}</h2><div class="mut">Ảnh trong nhật ký không có chú thích nên phần mềm không tự biết ảnh nào của công tác nào.${t ? ` Bấm Gắn để đưa ảnh vào hồ sơ "${h(t.label)}".` : ""}</div><div class="pics">${L.map(([n, b], i) => `<div><img src="${url(b, n)}" alt="Ảnh ${i + 1}">${t && !demo() ? `<button data-p="${i}">Gắn vào công tác</button>` : ""}</div>`).join("")}</div><div class="end"><button class="pri" id="pZ">Đóng</button></div>`); $("pZ").onclick = off;
    $("dlg").querySelectorAll("[data-p]").forEach(b => b.onclick = async () => {
      b.disabled = true; const [n, data] = L[b.dataset.p], date = E.iso(d); let r = db().recs.find(x => x.type === "HT-AN" && x.date === date && x.codes.length === 1 && x.codes[0] === t.code), was = db().recs, f = null;
      try { f = await PC.hsWrite(HM, folder({ type: "HT-AN" }), `Anh ${t.code} ${date}.${/png$/i.test(n) ? "png" : "jpg"}`, data); } catch (e) { b.disabled = false; return toast("Chưa lưu được ảnh: " + msg(e), 6000); }
      const y = r ? Object.assign({}, r, { files: [...r.files, f] }) : { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type: "HT-AN", no: "", title: "Ảnh từ nhật ký thi công", date, st: "dat", codes: [t.code], els: [], files: [f], who: "", note: "", log: [] };
      db().recs = r ? was.map(x => x === r ? y : x) : [...was, y]; if (await save()) b.textContent = "Đã gắn"; else { db().recs = was; b.disabled = false; await PC.hsTrash(HM, [f.rel]); }
    });
  }
  async function thumbs(box, files) { box.innerHTML = ""; const my = box.dataset.v = String(Math.random()); for (const f of files.filter(x => /\.(jpe?g|png|webp)$/i.test(x.name)).slice(0, 6)) { let b = null; try { b = await PC.hsImg(HM, f.rel); } catch (e) { /* bỏ qua ảnh hỏng */ } if (box.dataset.v !== my) return; if (!b) continue; const i = new Image(); i.className = "thumb"; i.alt = f.name; i.title = f.name; i.src = url(b, f.name); i.onclick = () => PC.hsOpen(HM, f.rel); box.append(i); } }

  // ---------- phân tích dự báo ----------
  const acts = (L, code) => L.map(a => `<div class="do"><span>${h(a.text)}</span><button data-qd="${h(a.text)}" data-qc="${a.code || code || ""}">Chốt</button></div>`).join("");
  const causes = L => `<ul>${L.map(c => `<li>${h(c.text)}</li>`).join("")}</ul>`;
  function whyTask(t) { const s = E.status(t, t.p, S.now).k; if (s !== "late" && s !== "risk") return ""; const w = S.pt.why(t); return w.causes.length ? `<h3>Vì sao và xử lý thế nào</h3><div class="why">${causes(w.causes)}${acts(w.acts, t.code)}</div>` : ""; }
  function why() {
    const P = S.pt, late = P.fin - P.plan, G = P.general(), Q = db().recs.filter(r => r.type === "HT-QD" && H.open(r));
    return `<h2>Dự báo xong ${E.vn(P.fin)}</h2><div class="mut">${late > 0 ? `Chậm ${late} ngày so với kế hoạch ${E.vn(P.plan)}.` : `Kịp kế hoạch ${E.vn(P.plan)}.`} Dự báo này giả định từ nay các việc làm đúng thời lượng trong kế hoạch.${P.pace && P.pace !== P.fin ? ` Nếu giữ tốc độ đo được mấy ngày qua thì đến ${E.vn(P.pace)} mới xong.` : ""}</div>${bar()}
      <h3>Công tác kéo lùi ngày xong</h3>${P.top().map(x => `<div class="why"><b><button class="lk" style="font-size:14px" data-go="${x.t.code}">${h(x.t.label)}</button></b><span class="mut">${x.t.code}, đạt ${E.pct(x.t.p)}. ${x.effect ? `Nếu công tác này xong ngay thì ngày xong chung sớm ${x.effect} ngày.` : "Chưa làm lùi ngày xong chung."}</span>${causes(x.causes)}${acts(x.acts, x.t.code)}</div>`).join("") || '<div class="mut">Không có công tác nào đang chậm.</div>'}
      ${G.length ? `<h3>Nguyên nhân chung</h3>${G.map(g => `<div class="why">${h(g.text)}${acts([{ text: g.act }])}</div>`).join("")}` : ""}
      ${Q.length ? `<h3>Quyết định đang theo dõi (${Q.length})</h3>${Q.map(r => `<button class="st rec" data-qr="${r.id}"><span class="n"><b>${h(r.title)}</b></span><span class="mut">${H.stx(r.type, r.st)}${r.han ? ", hạn " + E.vn(E.toDay(r.han)) : ""}${r.dv ? ", " + h(r.dv) : ""}</span></button>`).join("")}` : ""}
      <h3>Chuỗi công tác quyết định ngày xong</h3>${P.chain.map(t => `<button class="st" data-go="${t.code}"><span class="n"><b>${h(t.label)}</b><i>${E.vn(P.F.get(t.code).ef, false)}</i></span></button>`).join("")}<div class="mut" style="margin-top:10px">Đây là gợi ý theo quy tắc từ số liệu tiến độ, nhật ký và hồ sơ. Anh bấm Chốt thì gợi ý mới thành quyết định, có người làm và hạn để theo dõi.</div>`;
  }
  const aiText = () => { const P = S.pt; return [...P.top().map(x => `- ${x.t.code} ${x.t.label}: ${x.causes.map(c => c.text).join(" ")} Gợi ý: ${x.acts.map(a => a.text).join(" ") || "chưa có"}`), ...P.general().map(g => `- Chung: ${g.text} Gợi ý: ${g.act}`), ...rows(S.tasks).map(r => `- Khối lượng ${r[0]}, đơn vị ${r[1]}: thiết kế ${r[2] || "?"}, phát sinh ${r[3] || 0}, thực hiện ${r[4] || "?"}, nghiệm thu ${r[5] || "?"}, thanh toán ${r[6] || "?"}`), ...db().recs.filter(H.open).map(r => `- ${H.TYPES[r.type].name}: ${r.title}, ${H.stx(r.type, r.st).toLowerCase()}, công tác ${r.codes.join(", ") || "chung"}${r.han ? ", hạn " + r.han : ""}`)].join("\n"); };

  function bind(R, t) {
    const on = (id, f) => { const b = R.querySelector("#" + id); if (b) b.onclick = f; }; on("vB", table); on("lN", importLoi);
    on("vS", () => { const tk = num($("vT")), u = $("vU").value.trim(); if (tk == null || tk < 0 || !u) return toast("Anh nhập khối lượng thiết kế và đơn vị."); put(t.code, v => Object.assign(v, { tk, u, est: v.est && v.tk === tk ? true : undefined })); }); on("vG", () => { const g = H.estimate(model, t); put(t.code, v => Object.assign(v, g, { est: true })); });
    on("vA", () => { const q = num($("vQ")), d = E.toDay($("vD").value); if (q == null || !q || !d) return toast("Anh nhập ngày và khối lượng."); if (d > S.now) return toast("Ngày này chưa tới."); put(t.code, v => Object.assign(v, { th: [...(v.th || []), { d, q }] })); }); R.querySelectorAll("[data-vx]").forEach(b => b.onclick = () => put(t.code, v => Object.assign(v, { th: v.th.filter((x, i) => i !== +b.dataset.vx) })));
    R.querySelectorAll("[data-qd]").forEach(b => b.onclick = () => demo() ? toast("Thoát ví dụ rồi mới chốt quyết định thật.") : form(null, { type: "HT-QD", title: b.dataset.qd, codes: b.dataset.qc ? [b.dataset.qc] : [], han: E.iso(S.now + 7) })); R.querySelectorAll("[data-qr]").forEach(b => b.onclick = () => form(db().recs.find(r => r.id === b.dataset.qr)));
  }
  return { volBody, rows, pins, newLoi, hm, nkForm, photos, thumbs, whyTask, why, aiText, bind, importLoi, table, phone };
};
