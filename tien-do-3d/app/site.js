// Mặt bằng tổng thể: mọi hạng mục trên một bản vẽ, tô theo tiến độ tại ngày đang xem.
(async function () {
  const E = window.Engine, $ = id => document.getElementById(id), h = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const COL = { done: "#3f9561", doing: "#2f7fd0", risk: "#d9930f", late: "#cf3f30", todo: "#8295a9", na: "#8295a9" }, NAME = { done: "Xong", doing: "Đúng kế hoạch", risk: "Nguy cơ chậm", late: "Chậm", todo: "Chưa đến ngày bắt đầu", na: "Chưa có tiến độ" };
  let tt; const toast = (t, ms) => { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => e.classList.remove("on"), ms || 3500); };
  const { site, models } = await PC.site(); if (!site) return PC.nav("HM");
  const S = { now: E.today(), d: E.today(), sel: null, q: "", by: new Map(), hist: [] }, NS = "http://www.w3.org/2000/svg";
  $("prj").textContent = site.name; document.title = "Tiến độ 3D – " + site.name;

  // ---------- số liệu: file tiến độ được ưu tiên, hạng mục còn lại lấy bảng giám sát chung, thiếu thì dùng số liệu kèm theo mặt bằng ----------
  async function load(quiet) {
    S.now = E.today(); const seed = site.seed || { tasks: [], history: [] }, sd = E.toDay(seed.date) || 0, src = [], errs = []; let T = new Map(); const put = L => { const m = new Map(); for (const t of L) (m.get(t.hm) || m.set(t.hm, []).get(t.hm)).push(t); for (const [k, v] of m) T.set(k, v); };
    put(JSON.parse(JSON.stringify(seed.tasks))); const snaps = []; let date = sd;
    try { const o = await PC.os(); if (o) { const ws = Xlsx.sheet(Xlsx.load(o.data), /^03/); if (!ws) throw new Error("không có sheet 03"); const d = Math.min(E.toDay(o.date), S.now); if (o.picked || d >= sd) { const keep = new Set(seed.tdHm || []), L = E.parseOS(ws.rows()).filter(t => !keep.has(t.hm)); put(L); snaps.push({ d, pct: Object.fromEntries(L.map(t => [t.code, t.p])) }); src.push(o.name); date = Math.max(date, d); } } } catch (e) { errs.push("Bảng giám sát: " + e.message); }
    try { const f = await PC.td(); if (f) { const ws = Xlsx.sheet(Xlsx.load(f.data), /^Tiến độ/i); if (!ws) throw new Error('không có sheet "Tiến độ"'); const d = Math.min(E.toDay(f.date), S.now); if (f.picked || d >= sd) { const L = E.parseSchedule(ws.rows()).tasks; put(L); snaps.push({ d, pct: Object.fromEntries(L.map(t => [t.code, t.p])) }); src.push(f.name); date = Math.max(date, d); } } } catch (e) { errs.push("File tiến độ: " + e.message); }
    if (quiet && errs.length) throw new Error(errs[0]);
    const own = (await PC.get("lich-su")) || [], H = new Map(); if (snaps.length) { const o = new Map(own.map(x => [x.d, x])); for (const s of snaps) o.set(s.d, { d: s.d, pct: Object.assign({}, (o.get(s.d) || {}).pct, s.pct) }); await PC.set("lich-su", [...o.values()].sort((a, b) => a.d - b.d)); }
    const cur = {}; for (const L of T.values()) for (const t of L) cur[t.code] = t.p;
    for (const x of [...(seed.history || []).map(x => ({ d: E.toDay(x.date), pct: x.pct })), ...own, ...snaps, { d: date, pct: cur }]) if (x && x.d) H.set(x.d, { d: x.d, pct: Object.assign({}, (H.get(x.d) || {}).pct, x.pct) }); S.hist = [...H.values()].sort((a, b) => a.d - b.d);
    S.by = new Map(); for (const it of site.items) { const L = it.noTask ? [] : T.get(it.hm || it.code) || []; S.by.set(it.code, { it, L, F: L.length ? E.forecast(L, S.now) : null, first: Math.min(S.now, ...S.hist.filter(x => L.some(t => x.pct[t.code] != null)).map(x => x.d)) }); }
    const all = [...S.by.values()].flatMap(x => x.L); S.d0 = Math.min(...all.map(t => t.start), S.now) - 2; S.d1 = Math.max(...[...S.by.values()].filter(x => x.L.length).map(x => Math.max(E.finishOf(x.L, x.F), ...x.L.map(t => t.end))), S.now) + 4;
    $("src").textContent = `Số liệu ngày ${E.vn(date)} · ` + (src.length ? src.join(", ") : "kèm theo file mặt bằng"); if (!quiet) S.d = S.now; paint(); if (errs.length) toast(errs.join(". "), 7000);
  }
  const act = (x, t, d) => E.actualAt(t, d, S.hist, S.now, x.F);
  function at(x, d) { if (!x.L.length) return { k: "na", p: 0, plan: 0 }; const p = E.overall(x.L, t => act(x, t, d)), plan = E.overall(x.L, t => E.planAt(t, d)); return { p, plan, k: E.rate(p, plan) }; }

  // ---------- bản đồ ----------
  const W = site.w, Hh = site.h, view = $("view"), world = $("world"), ov = $("ov"); let z = { x: 0, y: 0, k: 1 }, fit = 1; $("pic").src = site.img; world.style.width = W + "px"; world.style.height = Hh + "px"; ov.setAttribute("viewBox", `0 0 ${W} ${Hh}`);
  const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; }, defs = el("defs", {}, ov), G = new Map();
  for (const it of site.items) {
    const lg = el("linearGradient", { id: "g" + it.code, x1: 0, y1: 1, x2: 0, y2: 0 }, defs), st = [0, 0, 1].map(o => el("stop", { offset: o }, lg)), g = el("g", { class: "hm", "data-c": it.code }, ov);
    for (const p of it.polys || []) el("polygon", { points: p.map(q => q.join(",")).join(" "), fill: `url(#g${it.code})`, "vector-effect": "non-scaling-stroke" }, g);
    const c = document.createElement("button"); c.className = "chip"; c.dataset.c = it.code; $("chips").appendChild(c); c.onclick = () => select(it.code); g.addEventListener("click", () => { if (!moved) select(it.code); }); G.set(it.code, { g, st, c });
  }
  function place() {
    world.style.transform = `translate(${z.x}px,${z.y}px) scale(${z.k})`; const vw = view.clientWidth, vh = view.clientHeight, near = z.k > fit * 1.7; view.classList.toggle("far", !near);
    for (const it of site.items) { const c = G.get(it.code).c, x = it.at[0] * z.k + z.x, y = it.at[1] * z.k + z.y; c.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; c.style.visibility = x < -40 || y < -20 || x > vw + 40 || y > vh + 20 ? "hidden" : ""; }
  }
  const clampZ = k => Math.max(fit * .8, Math.min(fit * 14, k)), zoomAt = (f, x, y) => { const k = clampZ(z.k * f), r = k / z.k; z = { k, x: x - (x - z.x) * r, y: y - (y - z.y) * r }; place(); };
  function box(b, pad) { const vw = view.clientWidth, vh = view.clientHeight, k = Math.min(vw / (b[2] - b[0]), vh / (b[3] - b[1])) * (pad || 1); z = { k, x: vw / 2 - (b[0] + b[2]) / 2 * k, y: vh / 2 - (b[1] + b[3]) / 2 * k }; place(); }
  function home() { fit = Math.min(view.clientWidth / W, view.clientHeight / Hh); const P = [...S.by.values()].filter(x => x.L.length).flatMap(x => x.it.polys.flat()); if (!P.length) return box([0, 0, W, Hh]); box([Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1]))], .84); }
  const local = e => { const r = view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; let dn = null, moved = false;
  view.addEventListener("wheel", e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * .0015), ...local(e)); }, { passive: false });
  view.addEventListener("pointerdown", e => { moved = false; if (e.button || e.target.closest("button")) return; dn = [e.clientX, e.clientY, z.x, z.y]; }); addEventListener("pointermove", e => { if (!dn) return; const x = e.clientX - dn[0], y = e.clientY - dn[1]; if (!moved && Math.hypot(x, y) < 5) return; moved = true; z.x = dn[2] + x; z.y = dn[3] + y; place(); }); addEventListener("pointerup", () => { dn = null; });
  $("zi").onclick = () => zoomAt(1.5, view.clientWidth / 2, view.clientHeight / 2); $("zo").onclick = () => zoomAt(1 / 1.5, view.clientWidth / 2, view.clientHeight / 2); $("zf").onclick = () => { fit = Math.min(view.clientWidth / W, view.clientHeight / Hh); box([0, 0, W, Hh]); };

  // ---------- vẽ ----------
  const p1 = x => (x * 100).toFixed(1).replace(".", ",") + "%", items = () => [...S.by.values()];
  function paintDay() {
    const n = { done: 0, doing: 0, risk: 0, late: 0, todo: 0, na: 0 };
    for (const x of items()) {
      const s = at(x, S.d), g = G.get(x.it.code), c = COL[s.k]; n[s.k]++; const [a, b, e] = g.st; a.setAttribute("offset", 0); b.setAttribute("offset", s.p); e.setAttribute("offset", s.p); for (const q of [a, b]) { q.setAttribute("stop-color", c); q.setAttribute("stop-opacity", s.p > 0 ? .88 : 0); }
      if (s.p > 0) { a.setAttribute("stop-opacity", .88); } e.setAttribute("stop-color", s.k === "na" ? "#6d7f90" : "#ffffff"); e.setAttribute("stop-opacity", s.k === "na" ? .25 : .62); g.g.style.stroke = c;
      g.g.classList.toggle("on", S.sel === x.it.code); g.c.classList.toggle("on", S.sel === x.it.code); g.c.classList.toggle("na", s.k === "na"); g.c.style.setProperty("--c", c); g.c.innerHTML = s.k === "na" ? h(x.it.short || x.it.code) : `${h(x.it.short || x.it.code)} <b>${E.pct(s.p)}</b>`; g.c.title = x.it.name + ": " + NAME[s.k];
    }
    $("kN").textContent = items().length - n.na; $("kOk").textContent = n.done + n.doing + n.todo; $("kRi").textContent = n.risk; $("kLa").textContent = n.late;
    $("dD").textContent = E.vn(S.d); $("dS").textContent = S.d > S.now ? "Dự báo" : S.d === S.now ? "Hôm nay" : "Đã qua"; const x = S.sel && S.by.get(S.sel);
    if (x && x.L.length) { const s = at(x, S.d); $("tgL").textContent = `${x.it.short || x.it.code}: ${S.d > S.now ? "dự báo" : S.d < x.first ? "tạm theo kế hoạch" : "thực tế"} ${p1(s.p)}, kế hoạch ${p1(s.plan)}`; } $("tgL").hidden = !(x && x.L.length); paintList();
  }
  let gx = null, X = null;
  function paintCurve() {
    const L = S.sel && S.by.get(S.sel).L.length ? [S.by.get(S.sel)] : items().filter(x => x.L.length), curve = []; for (let d = S.d0; d <= S.d1; d++) { let a = 0, b = 0, w = 0; for (const x of L) for (const t of x.L) { w += t.dur; a += t.dur * E.planAt(t, d); b += t.dur * act(x, t, d); } curve.push([d, w ? a / w : 0, w ? b / w : 0]); }
    const c = window.Curve(E, COL, { W: $("cur").clientWidth || 600, d0: S.d0, d1: S.d1, now: S.now, first: Math.max(...L.map(x => x.first)), curve, day: S.d }); gx = c.gx; X = c.X; $("cur").innerHTML = c.html;
  }
  function setDay(d) { S.d = Math.max(S.d0, Math.min(S.d1, Math.round(d))); const k = $("hd"); if (k) k.setAttribute("transform", `translate(${X(S.d)})`); const v = $("cur").firstElementChild; if (v) { v.setAttribute("aria-valuenow", S.d); v.setAttribute("aria-valuetext", E.vn(S.d)); } paintDay(); if (S.sel && !drag) paintRight(); }
  const nLate = x => x.L.filter(t => E.status(t, act(x, t, S.d), S.d).k === "late").length;
  const RANK = { late: 0, risk: 1, doing: 2, todo: 3, done: 4, na: 5 };
  function paintList() {
    if (!$("flt").firstChild) { $("flt").innerHTML = '<input type="search" placeholder="Tìm hạng mục" aria-label="Tìm hạng mục">'; $("flt").firstChild.oninput = e => { S.q = e.target.value; paintList(); }; }
    const q = E.nfc(S.q).toLowerCase(), L = items().map(x => [x, at(x, S.d)]).filter(([x]) => !q || (x.it.code + " " + x.it.name).toLowerCase().includes(q)), top = $("list").scrollTop;
    const row = ([x, s]) => `<button class="it${S.sel === x.it.code ? " on" : ""}" data-c="${x.it.code}" style="--c:${COL[s.k]}">${s.k === "na" ? "" : `<i class="r" style="font-style:normal">${E.pct(s.p)}</i>`}<b>${h(x.it.name)}</b>` + (s.k === "na" ? "" : `<span class="pb"><i style="width:${s.p * 100}%"></i><u style="left:calc(${s.plan * 100}% - 1px)"></u></span><span>${NAME[s.k]} · kế hoạch ${E.pct(s.plan)}${nLate(x) ? ` · ${nLate(x)} việc trễ` : ""}${models.includes(x.it.code) ? " · có mô hình 3D" : ""}</span>`) + "</button>";
    const A = L.filter(x => x[1].k !== "na").sort((a, b) => RANK[a[1].k] - RANK[b[1].k] || (b[1].plan - b[1].p) - (a[1].plan - a[1].p)), B = L.filter(x => x[1].k === "na"); let o = A.length ? `<div class="gh">Có tiến độ (${A.length})</div>` + A.map(row).join("") : ""; let g = null; for (const r of B) { if (r[0].it.area !== g) { g = r[0].it.area; o += `<div class="gh">Chưa có tiến độ: ${h(g)}</div>`; } o += row(r); }
    $("list").innerHTML = o || '<p class="empty">Không tìm thấy hạng mục nào.</p>'; $("list").scrollTop = top; $("list").querySelectorAll(".it").forEach(b => b.onclick = () => select(b.dataset.c, true));
  }
  function select(c, go) {
    S.sel = c; const it = S.by.get(c).it, P = (it.polys || []).flat(); if (go) { const q = P.length ? P : [it.at], xs = q.map(p => p[0]), ys = q.map(p => p[1]), m = W * .035; box([Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m], .8); }
    paintCurve(); setDay(S.d); paintRight(); const b = $("list").querySelector(".on"); if (b && !go) b.scrollIntoView({ block: "nearest" });
  }
  function clear() { S.sel = null; $("right").hidden = true; paintCurve(); setDay(S.d); }
  function paintRight() {
    const R = $("right"), x = S.by.get(S.sel); if (!x) return; R.hidden = false; const s = at(x, S.d), has = models.includes(x.it.code), n = (x.it.polys || []).length; let o = `<button id="x" aria-label="Đóng">×</button><h2>${h(x.it.name)}</h2><div class="mut">${h([x.it.area, x.it.by && "Nhà thầu " + x.it.by, x.it.note].filter(Boolean).join(". "))}</div>`;
    o += has || x.L.length ? `<button class="pri big" id="b3">${has ? "Mở mô hình 3D, công tác và hồ sơ" : "Mở công tác và hồ sơ"}</button>` : '<div class="mut" style="margin-top:10px">Chưa có mô hình 3D cho hạng mục này.</div>';
    if (x.L.length) {
      const kx = Math.max(...x.L.map(t => t.end)), db = E.finishOf(x.L, x.F), rows = x.L.map(t => { const p = act(x, t, S.d); return { t, p, s: E.status(t, p, S.d) }; }), late = rows.filter(r => r.s.k === "late").sort((a, b) => b.s.n - a.s.n), doing = rows.filter(r => r.s.k === "doing" || r.s.k === "risk"), next = rows.filter(r => r.s.k === "todo").sort((a, b) => a.t.start - b.t.start).slice(0, 5), done = rows.filter(r => r.s.k === "done").length;
      const li = r => `<div class="st" style="--c:${COL[r.s.k]}"><span class="n"><b>${h(r.t.name)}</b><i>${E.pct(r.p)}</i></span><span class="pb"><i style="width:${r.p * 100}%"></i><u style="left:calc(${E.planAt(r.t, S.d) * 100}% - 1px)"></u></span><span class="mut">${r.t.group ? h(r.t.group) + " · " : ""}${E.vn(r.t.start, false)} đến ${E.vn(r.t.end)} · ${r.s.text}</span></div>`;
      o += `<h3>Tiến độ ngày ${E.vn(S.d)}</h3><div class="kv"><span>${S.d > S.now ? "Dự báo" : "Thực tế"}</span><b style="color:${COL[s.k]}">${p1(s.p)}</b><span>Kế hoạch</span><b>${p1(s.plan)}</b><span>Đánh giá</span><b style="color:${COL[s.k]}">${NAME[s.k]}</b><span>Kế hoạch xong</span><b>${E.vn(kx)}</b>${x.L.some(t => t.pre.length) ? `<span>Dự báo xong</span><b>${E.vn(db)}</b>` : ""}<span>Đã xong</span><b>${done}/${rows.length} công tác</b></div>`;
      for (const [ti, L] of [["Trễ hạn, quá hạn", late], ["Đang làm", doing], ["Sắp tới", next]]) if (L.length) o += `<h3>${ti} (${L.length})</h3>` + L.map(li).join("");
    } else o += '<h3>Tiến độ</h3><div class="mut">Chưa có công tác nào trong bảng tiến độ.</div>';
    R.innerHTML = o; $("x").onclick = clear; if ($("b3")) $("b3").onclick = () => PC.nav(x.it.code);
  }
  function paint() { paintCurve(); setDay(S.d); }

  // ---------- điều khiển ----------
  $("legend").innerHTML = [["doing", "Đúng kế hoạch (kém dưới 5%)"], ["risk", "Nguy cơ (kém 5 đến 15%)"], ["late", "Chậm (kém trên 15%)"], ["done", "Xong"], ["na", "Chưa có tiến độ"]].map(([k, t]) => `<span><i style="background:${COL[k]}"></i>${t}</span>`).join("");
  let drag = false, timer = null; const cur = $("cur"), to = e => { const r = cur.getBoundingClientRect(); setDay(S.d0 + (e.clientX - r.left - gx.a) / gx.w * (S.d1 - S.d0)); }, stop = () => { clearInterval(timer); timer = null; $("play").textContent = "▶"; $("play").setAttribute("aria-label", "Chạy theo thời gian"); };
  cur.onpointerdown = e => { stop(); drag = true; cur.setPointerCapture(e.pointerId); to(e); }; cur.onpointermove = e => drag && to(e); cur.onpointerup = cur.onpointercancel = () => { if (!drag) return; drag = false; if (S.sel) paintRight(); };
  cur.onkeydown = e => { const k = { ArrowLeft: -1, ArrowRight: 1, PageDown: -7, PageUp: 7 }[e.key]; if (k) { e.preventDefault(); stop(); setDay(S.d + k); } };
  $("play").onclick = () => { if (timer) return stop(); if (S.d >= S.d1) setDay(S.d0); $("play").textContent = "❚❚"; $("play").setAttribute("aria-label", "Dừng"); timer = setInterval(() => { if (S.d >= S.d1) return stop(); setDay(S.d + 1); }, 90); }; $("now").onclick = () => { stop(); setDay(S.now); };
  addEventListener("keydown", e => { if (e.key === "Escape" && !$("dlg").open && S.sel) clear(); });
  $("bSrc").onclick = async () => {
    const c = await PC.cfg(), D = $("dlg"); D.innerHTML = `<h2>Nguồn dữ liệu</h2>
      <div class="row"><div>File tiến độ<span>${h(c.tdFile || "Chưa thấy trên máy, đang dùng số liệu kèm sẵn")}</span></div><button data-p="tdFile">Chọn file</button></div>
      <div class="row"><div>Bảng giám sát chung các hạng mục<span>${h(c.osFile || "Chưa thấy trên máy, đang dùng số liệu kèm sẵn")}</span></div><button data-p="osFile">Chọn file</button></div>
      <div class="row"><div>Mô hình 3D và mặt bằng<span>${h(site.source || "")}</span></div><button id="dM">Thêm hoặc đổi file</button></div><div class="end"><button id="dA">Tự tìm lại</button><button class="pri" id="dC">Đóng</button></div>`;
    D.querySelectorAll("[data-p]").forEach(b => b.onclick = async () => { if (await PC.pick(b.dataset.p)) { D.close(); await load(); } }); $("dA").onclick = async () => { await PC.auto(); D.close(); await load(); toast("Đã tìm lại"); }; $("dC").onclick = () => D.close(); $("dM").onclick = async () => { const r = await PC.pickModel(); if (r && r.ok) PC.nav(r.code); else if (r) { D.close(); toast(r.err, 6000); } }; D.showModal();
  };
  PC.onTd(async () => { try { await load(true); toast("File tiến độ vừa đổi, đã cập nhật"); } catch (e) { toast("Chưa đọc được file vừa đổi, vẫn giữ số liệu cũ", 6000); } });
  await load(); home(); let vw = view.clientWidth; new ResizeObserver(() => { if (!drag) paintCurve(); if (view.clientWidth !== vw) { z.x += (view.clientWidth - vw) / 2; vw = view.clientWidth; } place(); }).observe(view);
  window.TD3D = { site: true, S, setDay, select, at };
})().catch(e => { const t = document.getElementById("toast"); t.textContent = "Lỗi: " + e.message; t.classList.add("on"); console.error(e); });
