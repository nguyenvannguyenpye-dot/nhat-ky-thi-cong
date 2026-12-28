// Mặt bằng tổng thể: mọi hạng mục trên một bản vẽ, tô theo tiến độ tại ngày đang xem.
(async function () {
  const E = window.Engine, $ = id => document.getElementById(id), h = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const COL = { done: "#1f8f52", doing: "#1373e6", risk: "#e59a0c", late: "#d92626", todo: "#6f8399", na: "#6f8399", thieu: "#7a6a94" }, NAME = { done: "Xong", doing: "Đúng kế hoạch", risk: "Nguy cơ chậm", late: "Chậm", todo: "Chưa đến ngày bắt đầu", na: "Chưa có tiến độ", thieu: "Chưa ghi đủ %" };
  let tt; const toast = (t, ms) => { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => e.classList.remove("on"), ms || 3500); };
  const { site, models, rules } = await PC.site(); if (!site) return PC.nav("HM");
  const mau = {}; for (const c of models) if (site.items.some(i => i.code === c && i.dat)) try { mau[c] = await PC.siteMau(c); } catch (e) { /* mô hình hỏng thì dùng khối minh họa */ }
  const S = { now: E.today(), d: E.today(), sel: null, q: "", k: "", b: "bd", gap: new Set(), by: new Map(), hist: [] }, NS = "http://www.w3.org/2000/svg";
  $("prj").textContent = site.name; document.title = "Tiến độ 3D – " + site.name;

  // ---------- số liệu: file tiến độ được ưu tiên, hạng mục còn lại lấy bảng giám sát chung, thiếu thì dùng số liệu kèm theo mặt bằng ----------
  async function load(quiet) {
    S.now = E.today(); const truoc = [...S.by.values()].flatMap(x => x.L); let osMs = 0; const seed = site.seed || { tasks: [], history: [] }, sd = E.toDay(seed.date) || 0, src = [], errs = []; let OS = null; let T = new Map(); const put = L => { const m = new Map(); for (const t of L) (m.get(t.hm) || m.set(t.hm, []).get(t.hm)).push(t); for (const [k, v] of m) T.set(k, v); };
    put(JSON.parse(JSON.stringify(seed.tasks))); const snaps = []; let date = sd;
    try { const o = await PC.os(); if (o) { const ws = Xlsx.sheet(Xlsx.load(o.data), /^03/); if (!ws) throw new Error("không có sheet 03"); const d = Math.min(E.toDay(o.date), S.now); if (o.picked || d >= sd) { osMs = o.ms; const keep = new Set(seed.tdHm || []), L = (OS = E.parseOS(ws.rows())).filter(t => !keep.has(t.hm)); put(L); snaps.push({ d, pct: Object.fromEntries(L.map(t => [t.code, t.p])) }); src.push(o.name + (o.luu ? " (bản lưu)" : "")); date = Math.max(date, d); } } } catch (e) { errs.push("Bảng giám sát: " + e.message); }
    try { const f = await PC.td(); if (f) { const ws = Xlsx.sheet(Xlsx.load(f.data), /^Tiến độ/i); if (!ws) throw new Error('không có sheet "Tiến độ"'); const d = Math.min(E.toDay(f.date), S.now); if (f.picked || d >= sd) { const L = E.parseSchedule(ws.rows()).tasks; if (OS && osMs > f.ms) E.theoOs(L, OS); put(L); snaps.push({ d, pct: Object.fromEntries(L.map(t => [t.code, t.p])) }); src.push(f.name + (f.luu ? " (bản lưu)" : "")); date = Math.max(date, d); } } } catch (e) { errs.push("File tiến độ: " + e.message); }
    for (const L of T.values()) E.setW(L, OS); if (quiet && errs.length) throw new Error(errs[0]);
    const own = (await PC.get("lich-su")) || [], H = new Map(); if (snaps.length) { const o = new Map(own.map(x => [x.d, x])); for (const s of snaps) o.set(s.d, { d: s.d, pct: Object.assign({}, (o.get(s.d) || {}).pct, s.pct) }); await PC.set("lich-su", [...o.values()].sort((a, b) => a.d - b.d)); }
    const cur = {}; for (const L of T.values()) for (const t of L) cur[t.code] = t.p;
    for (const x of [...(seed.history || []).map(x => ({ d: E.toDay(x.date), pct: x.pct })), ...own, ...snaps, { d: date, pct: cur }]) if (x && x.d) H.set(x.d, { d: x.d, pct: Object.assign({}, (H.get(x.d) || {}).pct, x.pct) }); S.hist = [...H.values()].sort((a, b) => a.d - b.d);
    await theoAnh(T); S.by = new Map(); for (const it of site.items) { let L = it.noTask ? [] : T.get(it.hm || it.code) || []; if (L.length && (rules || {})[it.code]) L = E.addRules(L, rules[it.code]); S.by.set(it.code, { it, L, F: L.length ? E.forecast(L, S.now) : null, anh: AN.get(it.code), first: Math.min(S.now, ...S.hist.filter(x => L.some(t => x.pct[t.code] != null)).map(x => x.d)) }); }
    const all = [...S.by.values()].flatMap(x => x.L); S.d0 = Math.min(...all.map(t => t.start), S.now) - 2; S.d1 = Math.max(...[...S.by.values()].filter(x => x.L.length).map(x => Math.max(E.finishOf(x.L, x.F), ...x.L.map(t => t.end))), S.now) + 4;
    $("src").textContent = `Số liệu ngày ${E.vn(date)} · ` + (src.length ? src.join(", ") : "kèm theo file mặt bằng"); if (!quiet) S.d = S.now; paint(); if (errs.length) toast(errs.join(". "), 7000); return truoc.length ? E.doiPct(truoc, [...S.by.values()].flatMap(x => x.L)) : null;
  }
  // số % và việc tháo giáo đã duyệt ở màn hạng mục, để hai màn ra cùng một số
  const AN = new Map(); async function theoAnh(T) { for (const it of site.items) { const L = T.get(it.hm || it.code); if (!mau[it.code] || !L) continue; let a = null; try { a = (await PC.hsGet(it.hm || it.code)).anh; } catch (e) { /* hồ sơ hỏng: màn hạng mục sẽ báo */ } AN.set(it.code, a); S.hist = window.Anh.ap(L, S.hist, a); } }
  const act = (x, t, d) => E.actualAt(t, d, S.hist, S.now, x.F);
  function at(x, d) { if (!x.L.length) return { k: "na", p: 0, plan: 0 }; const p = E.overall(x.L, t => act(x, t, d)), plan = E.overall(x.L, t => E.planAt(t, d)); return { p, plan, k: thieu(x) ? "thieu" : E.rate(p, plan) }; }
  // Nhiều công tác đã qua hạn mà bảng giám sát để trống ô %: không biết đã làm hay chưa, nên không đánh giá chậm và không cộng vào số chung
  const oTrong = x => x.L.filter(t => t.trong && t.end <= S.now), thieu = x => { if (x.th == null) { const w = L => L.reduce((s, t) => s + (t.w || 1), 0), h = x.L.filter(t => t.end <= S.now); x.th = h.length > 0 && w(oTrong(x)) > .25 * w(h); } return x.th; };

  // ---------- bản đồ ----------
  const W = site.w, Hh = site.h, view = $("view"), world = $("world"), ov = $("ov"); let z = { x: 0, y: 0, k: 1 }, fit = 1; $("pic").src = site.img; world.style.width = W + "px"; world.style.height = Hh + "px"; ov.setAttribute("viewBox", `0 0 ${W} ${Hh}`);
  const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; }, defs = el("defs", {}, ov), G = new Map();
  for (const it of site.items) {
    const lg = el("linearGradient", { id: "g" + it.code, x1: 0, y1: 1, x2: 0, y2: 0 }, defs), st = [0, 0, 1].map(o => el("stop", { offset: o }, lg)), g = el("g", { class: "hm", "data-c": it.code }, ov);
    for (const p of it.polys || []) el("polygon", { points: p.map(q => q.join(",")).join(" "), fill: `url(#g${it.code})`, "vector-effect": "non-scaling-stroke" }, g);
    const c = document.createElement("button"); c.className = "chip"; c.dataset.c = it.code; $("chips").appendChild(c); c.onclick = () => select(it.code); g.addEventListener("click", () => { if (!moved) select(it.code); }); G.set(it.code, { g, st, c });
  }
  // ---------- khung 3D ----------
  let V = null; if (!/[?&]ngam=1/.test(location.search)) try { V = window.SiteView3D({ cv: $("cv3"), site, mau, COL, nhan }); } catch (e) { $("kieu").hidden = true; }   // máy không chạy được 3D thì vẫn xem bản vẽ
  const la3 = () => V && S.v !== "md", G2 = new Map(); if (V) for (const it of site.items) { const c = document.createElement("button"); c.className = "chip"; c.textContent = it.short || it.code; c.title = it.name; c.onclick = () => select(it.code); $("chips2").appendChild(c); G2.set(it.code, c); }
  function nhan(N, xa) { // đặt nhãn theo vị trí khối; khối chồng nhau thì nhãn ở xa nhường chỗ
    if (!la3()) return; view.classList.toggle("far", xa > 430);
    for (const [k, L] of N) { const M = k === "ht" && S.v === "hai" ? G2 : new Map([...G].map(([c, g]) => [c, g.c])), O = []; for (const [c, x, y, ok] of L.sort((a, b) => ((S.by.get(b[0]) || { L: [] }).L.length > 0) - ((S.by.get(a[0]) || { L: [] }).L.length > 0))) { const e = M.get(c), hep = O.some(o => Math.abs(o[0] - x) < 74 && Math.abs(o[1] - y) < 22); e.style.visibility = ok && (!hep || S.sel === c) ? "" : "hidden"; if (!ok || (hep && S.sel !== c)) continue; O.push([x, y]); e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; } }
  }
  function kieu(v, giu) {
    S.v = V ? v : "md"; const b = la3(); $("cv3").hidden = !b; world.style.display = b ? "none" : ""; $("chips2").hidden = S.v !== "hai"; $("vach").hidden = S.v !== "hai"; $("kt1").hidden = !b; $("kt2").hidden = S.v !== "hai"; for (const e of $("kieu").children) e.setAttribute("aria-pressed", e.dataset.v === S.v); view.classList.toggle("b3d", b);
    if (V) { V.mode(b ? S.v : "tt"); V.hien(b); } if (!giu) { home(); PC.set("mb-kieu", S.v); } if (S.curve) paintDay(); if (!b) place();
  }
  // % từng phần của hạng mục tại ngày đang xem, khớp với màn hạng mục
  function phan(x) {
    const c = x.it.code, by = x.map || (x.map = new Map(x.L.map(t => [t.code, t]))); if (!x.L.length) return {}; if (!V.rieng(c)) return window.phanNha(x.L.filter(t => !(t.trong && t.end <= S.d)), t => act(x, t, S.d), V.tang(c));
    const f = (m, d) => { const t = by.get(m); return t ? act(x, t, d) : 0; }, DD = x.DD || (x.DD = window.Sua.doDac(mau[c], mau[c].sua, x.anh)), B = x.B || (x.B = window.Buoc.make(f, S.d0, S.d1, { xn: DD.xn, dat: DD.co ? DD.dat : null, now: S.now })), R = {}; if (!x.nh) { window.Nhip.gan(mau[c], x.L, E.nfc); x.nh = DD.nh; } for (const e of mau[c].elements) { if (e.nhip) { const k = e.stages[0], q = window.Nhip.tinh(e, d => k ? f(k, d) : 0, S.d, { now: S.now, do: x.nh }); R["#" + e.id] = { H: q.H, v: q.v, T: window.Nhip.so(e).T }; continue; } if (e.buoc && e.buoc.length) { const q = B.state(e, S.d), b = e.buoc.filter(b => /^(bt|btv|btco|xay)$/.test(b.k)); R["#" + e.id] = b.length ? b.reduce((s, b) => s + q[b.k], 0) / b.length : q[e.buoc[0].k]; } else { const L = (e.stages || []).map(s => f(s, S.d)); R["#" + e.id] = L.length ? L[L.length - 1] : 0; } } return R;
  }
  function place() {
    if (la3()) return V.draw(); view.classList.remove("b3d");
    const kx = (v, a, b) => b <= a ? (a - b) / 2 : Math.max(a - b, Math.min(0, v)); z.x = kx(z.x, view.clientWidth, W * z.k); z.y = kx(z.y, view.clientHeight, Hh * z.k);
    world.style.transform = `translate(${z.x}px,${z.y}px) scale(${z.k})`; const vw = view.clientWidth, vh = view.clientHeight, near = z.k > fit * 1.7; view.classList.toggle("far", !near);
    for (const it of site.items) { const c = G.get(it.code).c, x = it.at[0] * z.k + z.x, y = it.at[1] * z.k + z.y; c.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; c.style.visibility = x < -40 || y < -20 || x > vw + 40 || y > vh + 20 ? "hidden" : ""; }
  }
  const clampZ = k => Math.max(fit * .8, Math.min(fit * 14, k)), zoomAt = (f, x, y) => { if (la3()) return V.zoom(f); const k = clampZ(z.k * f), r = k / z.k; z = { k, x: x - (x - z.x) * r, y: y - (y - z.y) * r }; place(); };
  function box(b, pad) { const vw = view.clientWidth, vh = view.clientHeight, k = Math.min(vw / (b[2] - b[0]), vh / (b[3] - b[1])) * (pad || 1); z = { k, x: vw / 2 - (b[0] + b[2]) / 2 * k, y: vh / 2 - (b[1] + b[3]) / 2 * k }; place(); }
  const coTd = () => items().filter(x => x.L.length).map(x => x.it.code);
  function home() { if (la3()) return V.toi(coTd()); fit = Math.min(view.clientWidth / W, view.clientHeight / Hh); const P = [...S.by.values()].filter(x => x.L.length).flatMap(x => x.it.polys.flat()); if (!P.length) return box([0, 0, W, Hh]); box([Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1]))], .84); }
  const local = e => { const r = view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; let dn = null, moved = false, xy = [0, 0];
  view.addEventListener("wheel", e => { if (la3()) return; e.preventDefault(); zoomAt(Math.exp(-e.deltaY * .0015), ...local(e)); }, { passive: false });
  view.addEventListener("pointerdown", e => { moved = false; if (la3()) { xy = [e.clientX, e.clientY]; return; } if (e.button || e.target.closest("button")) return; dn = [e.clientX, e.clientY, z.x, z.y]; }); addEventListener("pointermove", e => { if (!dn) return; const x = e.clientX - dn[0], y = e.clientY - dn[1]; if (!moved && Math.hypot(x, y) < 5) return; moved = true; z.x = dn[2] + x; z.y = dn[3] + y; place(); }); addEventListener("pointerup", () => { dn = null; });
  $("zi").onclick = () => zoomAt(1.5, view.clientWidth / 2, view.clientHeight / 2); $("zo").onclick = () => zoomAt(1 / 1.5, view.clientWidth / 2, view.clientHeight / 2); $("cv3").addEventListener("click", e => { if (Math.hypot(e.clientX - xy[0], e.clientY - xy[1]) > 5) return; const c = V.pick(e); V.draw(); if (c) select(c); });
  $("cv3").addEventListener("dblclick", e => { const c = V.pick(e), x = c && S.by.get(c); V.draw(); if (x && (x.L.length || models.includes(c))) PC.nav(c); });
  for (const b of $("kieu").children) b.onclick = () => kieu(b.dataset.v);
  $("zf").onclick = () => { if (la3()) return V.het(); fit = Math.min(view.clientWidth / W, view.clientHeight / Hh); box([0, 0, W, Hh]); };

  // ---------- vẽ ----------
  const p1 = x => (x * 100).toFixed(1).replace(".", ",") + "%", items = () => [...S.by.values()];
  const soThieu = () => items().filter(q => q.L.length && thieu(q)).map(q => q.it.short || q.it.code);
  function paintDay() {
    const n = { done: 0, doing: 0, risk: 0, late: 0, todo: 0, na: 0, thieu: 0 };
    for (const x of items()) {
      const s = at(x, S.d), g = G.get(x.it.code), c = COL[s.k]; n[s.k]++; const [a, b, e] = g.st; a.setAttribute("offset", 0); b.setAttribute("offset", s.p); e.setAttribute("offset", s.p); for (const q of [a, b]) { q.setAttribute("stop-color", c); q.setAttribute("stop-opacity", s.p > 0 ? .88 : 0); }
      if (s.p > 0) { a.setAttribute("stop-opacity", .88); } e.setAttribute("stop-color", s.k === "na" ? "#6d7f90" : "#ffffff"); e.setAttribute("stop-opacity", s.k === "na" ? .25 : .62); g.g.style.stroke = c;
      g.g.classList.toggle("on", S.sel === x.it.code); g.c.classList.toggle("on", S.sel === x.it.code); g.c.classList.toggle("na", s.k === "na"); g.c.style.setProperty("--c", c); g.c.innerHTML = s.k === "na" ? h(x.it.short || x.it.code) : `${h(x.it.short || x.it.code)} <b>${E.pct(s.p)}</b>${chiMong(x) ? " móng" : ""}`; g.c.title = x.it.name + ": " + NAME[s.k];
    }
    if (la3()) { V.set(new Map(items().map(x => { const s = at(x, S.d); return [x.it.code, { k: s.k, p: s.p, ph: phan(x) }]; }))); $("kt1").textContent = S.v === "ht" ? "Hoàn thành" : (S.d > S.now ? "Dự báo đến " : "Thực tế đến ") + E.vn(S.d); $("kt2").textContent = "Hoàn thành"; for (const x of items()) { const c = G2.get(x.it.code); c.classList.toggle("na", !x.L.length); c.classList.toggle("on", S.sel === x.it.code); } }
    $("kN").textContent = items().length - n.na; $("kOk").textContent = n.done + n.doing + n.todo; $("kRi").textContent = n.risk; $("kLa").textContent = n.late;
    $("dD").textContent = E.vn(S.d); $("dS").textContent = S.d > S.now ? "Dự báo" : S.d === S.now ? "Hôm nay" : "Đã qua"; const x = null;
    if (x && x.L.length) { const s = at(x, S.d); $("tgL").textContent = `${x.it.short || x.it.code}: ${S.d > S.now ? "dự báo" : S.d < x.first ? "tạm theo kế hoạch" : "thực tế"} ${p1(s.p)}, kế hoạch ${p1(s.plan)}`; } $("tgL").hidden = !(x && x.L.length); paintList();
  }
  let gx = null, X = null;
  const ds = () => { const x = S.sel && S.by.get(S.sel); return x && x.L.length ? [x] : chung(); }, chung = () => { const A = items().filter(q => q.L.length), B = A.filter(q => !thieu(q)); return B.length ? B : A; };
  function paintCurve(het) {
    const box = $("cur"), L = het ? chung() : ds(), curve = [], first = Math.max(...L.map(x => x.first)); $("bT").textContent = !het && L.length === 1 && S.sel ? "Tiến độ " + (L[0].it.short || L[0].it.code) : "Tiến độ tổng thể"; $("bT").title = soThieu().length ? "Không tính " + soThieu().join(", ") + " vì bảng giám sát chưa ghi đủ %" : ""; for (let d = S.d0; d <= S.d1; d++) { let a = 0, b = 0, w = 0; for (const x of L) for (const t of x.L) { w += t.w; a += t.w * E.planAt(t, d); b += t.w * act(x, t, d); } curve.push([d, w ? a / w : 0, w ? b / w : 0]); } S.curve = curve;
    const W = Math.max(300, box.clientWidth - 14), H = Math.max(80, box.clientHeight - 6), l = 42, rr = 18, t = 9, B = 22, n = S.d1 - S.d0; X = d => l + (d - S.d0) / n * (W - l - rr); const Y = v => t + (1 - v) * (H - t - B), path = (i, f) => curve.filter(f).map((c, k) => (k ? "L" : "M") + X(c[0]).toFixed(1) + " " + Y(c[i]).toFixed(1)).join(""); gx = { a: l, w: W - l - rr }; let g = "";
    for (const v of [0, .5, 1]) g += `<line x1="${l}" x2="${W - rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#d9e1eb"/><text x="${l - 7}" y="${Y(v) + 4}" text-anchor="end">${v * 100}%</text>`;
    for (let d = S.d0; d <= S.d1; d++) { const q = new Date(d * 864e5); if (q.getUTCDate() === 1) { const m = Math.min(S.d1, d + 30); g += `<line x1="${X(d)}" x2="${X(d)}" y1="${t}" y2="${H - B}" stroke="#e6ecf3"/>`; if (X(m) - X(d) > 34) g += `<text x="${(X(d) + X(m)) / 2}" y="${H - 5}" text-anchor="middle">T${q.getUTCMonth() + 1}/${String(q.getUTCFullYear()).slice(2)}</text>`; } }
    const f = c => c[0] <= S.now, A = curve.filter(f); g += `<defs><linearGradient id="gA" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${COL.doing}" stop-opacity=".28"/><stop offset="1" stop-color="${COL.doing}" stop-opacity=".03"/></linearGradient></defs>` + (A.length ? `<path d="${path(2, f)}L${X(S.now)} ${Y(0)}L${X(S.d0)} ${Y(0)}Z" fill="url(#gA)"/>` : "");
    g += `<path d="${path(1, () => 1)}" fill="none" stroke="#0f2f57" stroke-width="2.200"/><path d="${path(2, c => c[0] <= first)}" fill="none" stroke="${COL.doing}" stroke-width="2.600" opacity=".45"/><path d="${path(2, c => c[0] >= first && c[0] <= S.now)}" fill="none" stroke="${COL.doing}" stroke-width="3"/><path d="${path(2, c => c[0] >= S.now)}" fill="none" stroke="${COL.late}" stroke-width="2.200" stroke-dasharray="6 4"/>`;
    g += `<g id="hd"><line y1="2" y2="${H - B}" stroke="#0f2f57" stroke-width="2.200"/><circle cy="${H - B}" r="6" fill="#0f2f57"/><circle id="hA" r="5" fill="#fff" stroke="#0f2f57" stroke-width="2.500"/><circle id="hB" r="5" fill="#fff" stroke="${COL.doing}" stroke-width="2.500"/></g>`; S.Y = Y;
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="slider" tabindex="0" aria-label="Ngày đang xem" aria-valuemin="${S.d0}" aria-valuemax="${S.d1}" aria-valuenow="${S.d}">${g}</svg>`;
  }
  // bảng tiến độ kiểu Project: mỗi hạng mục là một nhóm, mở ra là công tác
  let GT = null; function paintBang() {
    if (S.b !== "bt") return; paintCurve(true); GT = GT || window.Gantt({ host: $("gantt"), E, COL, onSel: () => {}, onOpen: () => {}, onDay: d => { stop(); setDay(d); }, onNhom: n => { const x = items().find(q => q.it.name === n); if (x) select(x.it.code, true); }, onMo: n => { const x = items().find(q => q.it.name === n); if (x) PC.nav(x.it.code); } });
    const L = items().filter(x => x.L.length), by = new Map(), F = new Map(), fl = new Map(), T = []; for (const x of L) for (const t of x.L) { T.push(Object.assign({}, t, { group: x.it.name })); by.set(t.code, [x, t]); F.set(t.code, x.F.get(t.code)); fl.set(t.code, 0); }
    GT.set({ tasks: T, name: "Tất cả hạng mục", F, fl, d0: S.d0, d1: S.d1, now: S.now, day: S.d, act: (t, d) => act(by.get(t.code)[0], by.get(t.code)[1], d), dong: true, tong: d => { const c = S.curve[d - S.d0]; return c ? [c[1], c[2]] : null; } }); chonNhom();
  }
  const chonNhom = () => { const x = S.sel && S.by.get(S.sel); if (GT && S.b === "bt") GT.select(x && x.L.length ? "g:" + x.it.name : null); };
  function chan() { const bt = S.b === "bt"; $("bot").classList.toggle("bt", bt); $("gantt").hidden = !bt; for (const b of $("bM").children) b.setAttribute("aria-pressed", b.dataset.b === S.b); $("bL").innerHTML = bt ? '<span><i class="q" style="background:#9cc8f5"></i>Kế hoạch</span><span><i class="q" style="background:#1f9a6a"></i>Thực tế</span><span><i style="border-top-style:dashed;color:#ec8a1c"></i>Dự báo</span>' : '<span><i style="color:#0f2f57"></i>Kế hoạch</span><span><i style="color:#1373e6"></i>Thực tế</span><span><i style="color:#d92626;border-top-style:dashed"></i>Dự báo</span>'; bt ? paintBang() : paintCurve(); setDay(S.d); }
  function setDay(d) {
    S.d = Math.max(S.d0, Math.min(S.d1, Math.round(d))); const c = S.curve && S.curve[S.d - S.d0], k = $("hd"); if (c && k) { k.setAttribute("transform", `translate(${X(S.d)})`); $("hA").setAttribute("cy", S.Y(c[1])); $("hB").setAttribute("cy", S.Y(c[2])); } if (c) $("so").innerHTML = `<div><span>Kế hoạch</span><b>${p1(c[1])}</b></div><div><span>${S.d > S.now ? "Dự báo" : "Thực tế"}</span><b style="color:${COL[E.rate(c[2], c[1])]}">${p1(c[2])}</b></div>`;
    const v = $("cur").firstElementChild; if (v) { v.setAttribute("aria-valuenow", S.d); v.setAttribute("aria-valuetext", E.vn(S.d)); } $("ngay").classList.toggle("kh", S.d !== S.now); if (GT && S.b === "bt") GT.day(S.d, true); paintDay(); if (S.sel && !drag) paintRight();
  }
  const nLate = x => x.L.filter(t => E.status(t, act(x, t, S.d), S.d).k === "late").length;
  // bảng tiến độ mới có phần móng thì phải nói rõ, kẻo hiểu nhầm là % của cả nhà
  const chiMong = x => x.cm == null ? x.cm = x.L.length > 0 && x.L.some(t => window.phanViec(t).k === "mong") && x.L.every(t => /^(mong|cb)$/.test(window.phanViec(t).k)) : x.cm;
  const RANK = { late: 0, risk: 1, doing: 2, todo: 3, done: 4, thieu: 5, na: 6 };
  function paintList() {
    if (!$("flt").firstChild) { $("flt").innerHTML = '<svg class="i"><use href="#m-tim"/></svg><input type="search" placeholder="Tìm hạng mục" aria-label="Tìm hạng mục">'; $("flt").lastChild.oninput = e => { S.q = e.target.value; paintList(); }; }
    const q = E.nfc(S.q).toLowerCase(), L = items().map(x => [x, at(x, S.d)]).filter(([x, s]) => (!S.k || (S.k === "ok" ? /doing|done|todo/.test(s.k) : s.k === S.k)) && (!q || (x.it.code + " " + x.it.name).toLowerCase().includes(q))), top = $("list").scrollTop;
    const row = ([x, s]) => `<button class="it${S.sel === x.it.code ? " on" : ""}" data-c="${x.it.code}" style="--c:${COL[s.k]}">${s.k === "na" ? "" : `<i class="r" style="font-style:normal">${E.pct(s.p)}</i>`}<b>${h(x.it.name)}${models.includes(x.it.code) ? '<em class="b3">3D</em>' : ""}</b>` + (s.k === "na" ? "" : `<span class="pb"><i style="width:${s.p * 100}%"></i><u style="left:calc(${s.plan * 100}% - 1px)"></u></span><span>${chiMong(x) ? "Mới có tiến độ phần móng · " : ""}${NAME[s.k]} · kế hoạch ${E.pct(s.plan)}${s.k === "thieu" ? ` · ${oTrong(x).length} ô trống` : nLate(x) ? ` · ${nLate(x)} việc trễ` : ""}</span>`) + "</button>";
    const A = L.filter(x => x[1].k !== "na").sort((a, b) => RANK[a[1].k] - RANK[b[1].k] || (b[1].plan - b[1].p) - (a[1].plan - a[1].p)), B = L.filter(x => x[1].k === "na"); const nhom = (id, ten, R) => { const mo = q || S.gap.has(id) !== (id === "*"); return `<button class="gh" aria-expanded="${!!mo}" data-g="${h(id)}"><svg class="i"><use href="#m-lop"/></svg>${h(ten)} (${R.length})<svg class="i ch"><use href="#m-xuong"/></svg></button>` + (mo ? R.map(row).join("") : ""); }; let o = A.length ? nhom("*", "Có tiến độ", A) : ""; const K = new Map(); for (const r of B) (K.get(r[0].it.area) || K.set(r[0].it.area, []).get(r[0].it.area)).push(r); for (const [g, R] of K) o += nhom(g, "Chưa có: " + g, R);
    $("list").innerHTML = o || '<p class="empty">Không tìm thấy hạng mục nào.</p>'; $("list").scrollTop = top; $("list").querySelectorAll(".gh").forEach(b => b.onclick = () => { S.gap.has(b.dataset.g) ? S.gap.delete(b.dataset.g) : S.gap.add(b.dataset.g); paintList(); }); $("list").querySelectorAll(".it").forEach(b => b.onclick = () => select(b.dataset.c, true));
  }
  function select(c, go) {
    S.sel = c; const it = S.by.get(c).it, P = (it.polys || []).flat(); if (V) V.select(c); if (go && la3() && P.length) V.toi([c], 1.9); else if (go && !la3()) { const q = P.length ? P : [it.at], xs = q.map(p => p[0]), ys = q.map(p => p[1]), m = W * .035; box([Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m], .8); }
    paintCurve(); setDay(S.d); paintRight(); if (S.b === "bt") paintCurve(true), setDay(S.d); chonNhom(); const b = $("list").querySelector(".on"); if (b && !go) b.scrollIntoView({ block: "nearest" });
  }
  function clear() { S.sel = null; if (V) V.select(null); $("right").hidden = true; paintCurve(); setDay(S.d); chonNhom(); }
  function paintRight() {
    const R = $("right"), x = S.by.get(S.sel); if (!x) return; R.hidden = false; const s = at(x, S.d), has = models.includes(x.it.code), n = (x.it.polys || []).length; let o = `<div class="rh"><button id="x" aria-label="Đóng">×</button><h2>${h(x.it.name)}</h2><div class="mut">${h([x.it.area, x.it.by && "Nhà thầu " + x.it.by, x.it.note].filter(Boolean).join(". "))}</div></div>`;
    const nut = has || x.L.length ? `<button class="pri big" id="b3"><svg class="i"><use href="#m-khoi"/></svg>${has ? "Mở mô hình 3D, công tác và hồ sơ" : "Mở công tác và hồ sơ"}</button>` : '<div class="mut" style="padding:12px 0 0">Chưa có mô hình 3D cho hạng mục này.</div>';
    if (x.L.length) {
      const kx = Math.max(...x.L.map(t => t.end)), db = E.finishOf(x.L, x.F), rows = x.L.map(t => { const p = act(x, t, S.d); return { t, p, s: E.status(t, p, S.d) }; }), late = rows.filter(r => r.s.k === "late").sort((a, b) => b.s.n - a.s.n), doing = rows.filter(r => r.s.k === "doing" || r.s.k === "risk"), next = rows.filter(r => r.s.k === "todo").sort((a, b) => a.t.start - b.t.start).slice(0, 5), done = rows.filter(r => r.s.k === "done").length;
      const li = r => `<div class="st" style="--c:${COL[r.s.k]}"><span class="n"><b>${h(r.t.name)}</b><i>${E.pct(r.p)}</i></span><span class="pb"><i style="width:${r.p * 100}%"></i><u style="left:calc(${E.planAt(r.t, S.d) * 100}% - 1px)"></u></span><span class="mut">${r.t.group ? h(r.t.group) + " · " : ""}${E.vn(r.t.start, false)} đến ${E.vn(r.t.end)} · ${r.s.text}</span></div>`;
      const C = 2 * Math.PI * 41, k = S.d > S.now ? "Dự báo" : "Thực tế"; o += `${chiMong(x) ? '<div class="mg">Bảng giám sát mới có kế hoạch chi tiết phần móng. Các số dưới đây là của phần móng, không phải cả công trình.</div>' : ""}${thieu(x) ? `<div class="mg">Bảng giám sát để trống ô % ở ${oTrong(x).length} công tác đã qua hạn, nên số thực tế dưới đây thấp hơn thật và chưa đánh giá được chậm hay kịp. Hạng mục này không cộng vào tiến độ tổng thể.</div>` : ""}<div class="do"><svg viewBox="0 0 100 100" role="img" aria-label="${k} ${p1(s.p)}, kế hoạch ${p1(s.plan)}"><circle cx="50" cy="50" r="41" fill="none" stroke="#e1e8f0" stroke-width="11"/><circle cx="50" cy="50" r="41" fill="none" stroke="${COL[s.k]}" stroke-width="11" stroke-dasharray="${C * s.p} ${C}" transform="rotate(-90 50 50)"/><line x1="50" y1="2" x2="50" y2="16" stroke="#13253a" stroke-width="3" transform="rotate(${360 * s.plan} 50 50)"/><text x="50" y="58" text-anchor="middle">${E.pct(s.p)}</text></svg><div class="kv"><span>Kế hoạch</span><b>${p1(s.plan)}</b><span>${k}</span><b>${p1(s.p)}</b><span>Đánh giá</span><b style="color:${s.k === "risk" ? "#a35f00" : COL[s.k]}">${NAME[s.k]}</b></div></div><div class="rb">${nut}<h3>Mốc hoàn thành</h3><div class="kv"><span>Kế hoạch xong</span><b>${E.vn(kx)}</b>${x.L.some(t => t.pre.length) ? `<span>Dự báo xong</span><b${db > kx ? ` style="color:${COL.late}"` : ""}>${E.vn(db)}</b>` : ""}<span>Đã xong</span><b>${done}/${rows.length} công tác</b></div>`;
      for (const [ti, L] of [["Trễ hạn, quá hạn", late], ["Đang làm", doing], ["Sắp tới", next]]) if (L.length) o += `<h3>${ti} (${L.length})</h3>` + L.map(li).join("");
    } else o += '<div class="rb">' + nut + '<h3>Tiến độ</h3><div class="mut">Chưa có công tác nào trong bảng tiến độ.</div>';
    R.innerHTML = o + "</div>"; $("x").onclick = clear; if ($("b3")) $("b3").onclick = () => PC.nav(x.it.code);
  }
  function paint() { chan(); }

  // ---------- điều khiển ----------
  $("legend").innerHTML = [["doing", "Đúng kế hoạch (kém dưới 5%)"], ["risk", "Nguy cơ (kém 5 đến 15%)"], ["late", "Chậm (kém trên 15%)"], ["done", "Xong"], ["thieu", "Chưa ghi đủ %"], ["na", "Chưa có tiến độ"]].map(([k, t]) => `<span><i style="background:${COL[k]}"></i>${t}</span>`).join("");
  let drag = false, timer = null; const cur = $("cur"), to = e => { const r = cur.getBoundingClientRect(); setDay(S.d0 + (e.clientX - r.left - gx.a) / gx.w * (S.d1 - S.d0)); }, stop = () => { clearInterval(timer); timer = null; $("play").innerHTML = '<svg viewBox="0 0 24 24"><path d="M8.500 6v12l10-6z"/></svg>'; $("play").setAttribute("aria-label", "Chạy theo thời gian"); };
  cur.onpointerdown = e => { stop(); drag = true; cur.setPointerCapture(e.pointerId); to(e); }; cur.onpointermove = e => drag && to(e); cur.onpointerup = cur.onpointercancel = () => { if (!drag) return; drag = false; if (S.sel) paintRight(); };
  cur.onkeydown = e => { const k = { ArrowLeft: -1, ArrowRight: 1, PageDown: -7, PageUp: 7 }[e.key]; if (k) { e.preventDefault(); stop(); setDay(S.d + k); } };
  $("play").onclick = () => { if (timer) return stop(); if (S.d >= S.d1) setDay(S.d0); $("play").innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 6h3.500v12H7zM13.500 6H17v12h-3.500z"/></svg>'; $("play").setAttribute("aria-label", "Dừng"); timer = setInterval(() => { if (S.d >= S.d1) return stop(); setDay(S.d + 1); }, 90); }; $("now").onclick = () => { stop(); setDay(S.now); };
  addEventListener("keydown", e => { if (e.key === "Escape" && !$("dlg").open && S.sel) clear(); });
  const bao = (n, t) => toast(n == null ? t : n ? `${t}: ${n} công tác đổi %` : t + ": % trong file giống lần trước, không có công tác nào đổi", 6000);
  $("bSrc").onclick = async () => {
    const nguon = (x, t) => x ? `${h(x.f)}. Lưu lúc ${E.luc(x.ms)}${x.luu ? ", bản lưu trong máy của file Drive" : x.drive ? ", lấy từ Drive" : ""}` : t; const c = await PC.cfg(), D = $("dlg"); D.innerHTML = `<h2>Nguồn dữ liệu</h2>
      <div class="row"><div>File tiến độ<span>${nguon(c.td, "Chưa thấy trên máy, đang dùng số liệu kèm sẵn")}</span></div><button data-p="tdFile">Chọn file</button></div>
      <div class="row"><div>Bảng giám sát chung các hạng mục<span>${nguon(c.os, "Chưa thấy trên máy, đang dùng số liệu kèm sẵn")}</span></div><button data-p="osFile">Chọn file</button></div>
      <div class="row"><div>Thư mục Google Drive<span>${c.driveDir ? h(c.driveDir) + (c.driveMat ? ". Đang mất kết nối, phần mềm dùng bản đã lưu trong máy" : ". Có file mới hơn thì tự lấy") : "Chưa chọn. Cần cài Google Drive cho máy tính, rồi chọn thư mục chứa file tiến độ, nhật ký"}</span></div><button data-p="driveDir">Chọn thư mục</button></div>
      ${await KetNoi.dong()}
      <div class="row"><div>Mô hình 3D và mặt bằng<span>${h(site.source || "")}</span></div><button id="dM">Thêm hoặc đổi file</button></div><div class="end"><button id="dA">Tự tìm lại</button><button class="pri" id="dC">Đóng</button></div>`;
    D.querySelectorAll("[data-p]").forEach(b => b.onclick = async () => { if (await PC.pick(b.dataset.p)) { D.close(); bao(await load(), "Đã đọc xong"); } }); $("dA").onclick = async () => { await PC.auto(); D.close(); await load(); toast("Đã tìm lại"); }; $("dC").onclick = () => D.close(); KetNoi.gan(D, toast); $("dM").onclick = async () => { const r = await PC.pickModel(); if (r && r.ok) PC.nav(r.code); else if (r) { D.close(); toast(r.err, 6000); } }; D.showModal();
  };
  PC.onTd(async () => { try { bao(await load(true), "Đã nạp file vừa đổi"); } catch (e) { toast("Chưa đọc được file vừa đổi, vẫn giữ số liệu cũ", 6000); } });
  $("bM").onclick = e => { const b = e.target.closest("[data-b]"); if (b) { S.b = b.dataset.b; chan(); } };
  document.querySelectorAll(".kpis button").forEach(b => { b.setAttribute("aria-pressed", "false"); b.onclick = () => { S.k = S.k === b.dataset.k ? "" : b.dataset.k; document.querySelectorAll(".kpis button").forEach(q => q.setAttribute("aria-pressed", !!S.k && q.dataset.k === S.k)); S.gap.delete("*"); paintList(); }; });
  S.v = V ? (await PC.get("mb-kieu")) || "hai" : "md"; await load(); kieu(S.v, true); home(); let vw = view.clientWidth; new ResizeObserver(() => { if (!drag && S.b === "bd") { paintCurve(); setDay(S.d); } if (view.clientWidth !== vw) { z.x += (view.clientWidth - vw) / 2; vw = view.clientWidth; } place(); }).observe(view);
  window.TD3D = { dat: (a, b, c, d) => box([a, b, c, d]), site: true, S, setDay, select, at, hoi: window.TroLy.site({ S, site, at, models, act, thieu, chiMong, nguon: () => $("src").textContent }), dieuKhien(a) {
    const d = window.TroLy.ngay(a.ngay, null); if (d != null && (d < S.d0 || d > S.d1)) throw new Error(`Ngày phải từ ${E.vn(S.d0)} đến ${E.vn(S.d1)}`); stop(); if (d != null) setDay(d); if (a.toan_canh) { clear(); home(); } return { man_hinh: "Mặt bằng tổng thể", ngay_dang_xem: E.vn(S.d) };
  } };
})().catch(e => { const t = document.getElementById("toast"); t.textContent = "Lỗi: " + e.message; t.classList.add("on"); console.error(e); });
