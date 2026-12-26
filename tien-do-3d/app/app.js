(async function () {
  const E = window.Engine, $ = id => document.getElementById(id), h = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const COL = { done: "#3f9561", doing: "#2f7fd0", risk: "#d9930f", late: "#cf3f30", todo: "#9aa7b4" }, LVC = { 3: COL.late, 2: COL.risk, 1: "#8295a9" };
  const KIND = { tre: "Chậm hạn", trinhtu: "Sai trình tự", matbang: "Chồng mặt bằng", nhatky: "Lệch nhật ký", nguyco: "Nguy cơ", kehoach: "Kế hoạch", nhanluc: "Nhân lực" };
  let toastT; const toast = (t, ms) => { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove("on"), ms || 3500); };
  const S = { tasks: [], hist: [], diaries: [], now: E.today(), d: E.today(), mode: "tt", tab: "A", kind: null, q: "", sel: null, code: null, src: null };
  let model, V, by = new Map(), elOf = new Map();

  const { model: M, seed } = await PC.model(); model = M;
  if (!model) {
    const D = $("dlg"); D.innerHTML = '<h2>Chọn file mô hình 3D</h2><p>Mô hình của công trình là một file riêng, tên dạng <b>HM08.model.json</b>. Tải file đó về thư mục Tải xuống rồi bấm Tìm lại, hoặc bấm Chọn file.</p><p id="mE" role="alert" style="color:var(--late)"></p><div class="end"><button id="mR">Tìm lại</button><button class="pri" id="mP">Chọn file</button></div>';
    $("mR").onclick = () => location.reload(); $("mP").onclick = async () => { const r = await PC.pickModel(); if (r && r.ok) location.reload(); else if (r) $("mE").textContent = r.err; }; D.addEventListener("cancel", e => e.preventDefault()); D.showModal(); window.TD3D = { empty: true }; return;
  }
  $("prj").textContent = model.name; document.title = "Tiến độ 3D – " + model.code;
  for (const e of model.elements) for (const c of [...e.stages, ...(e.finish || [])]) if (!elOf.has(c)) elOf.set(c, e.id);
  V = window.View3D($("cv"), model);

  // ---------- nạp dữ liệu ----------
  function mergeHist(list) { const m = new Map(); for (const x of list) if (x && x.d) m.set(x.d, { d: x.d, pct: Object.assign({}, (m.get(x.d) || {}).pct, x.pct) }); return [...m.values()].sort((a, b) => a.d - b.d); }
  async function load(quiet) {
    let td = null, err = null, tasks = null, date = null, holidays = []; S.now = E.today();
    try { td = await PC.td(); if (td) { const wb = Xlsx.load(td.data), ws = Xlsx.sheet(wb, /^Tiến độ/i); if (!ws) throw new Error('File không có sheet "Tiến độ"'); tasks = E.parseSchedule(ws.rows()).tasks; date = Math.min(E.toDay(td.date), S.now); const nn = Xlsx.sheet(wb, /^Ngày nghỉ/i); if (nn) holidays = nn.rows().map(r => E.toDay(r[0])).filter(Boolean); if (!tasks.some(t => t.hm === model.code)) throw new Error("File không có công tác " + model.code); } }
    catch (e) { if (quiet) throw e; err = "Chưa đọc được file tiến độ: " + e.message; tasks = null; }
    const seedDay = seed ? E.toDay(seed.date) : null;
    if (seed && (!tasks || (!td.picked && date < seedDay))) { const m = new Map((tasks || []).map(t => [t.code, t])); if (!tasks || seed.tasks.length) { tasks = JSON.parse(JSON.stringify(seed.tasks)); date = seedDay; holidays = (seed.holidays || []).map(E.toDay); S.src = { seed: true, old: m.size ? td.name : null }; } } else S.src = { name: td && td.name };
    if (!tasks) { $("list").innerHTML = '<p class="empty">' + h(err || "Chưa thấy file tiến độ. Bấm “Nguồn dữ liệu” để chọn.") + "</p>"; return; }
    const own = (await PC.get("lich-su")) || [], snap = { d: date, pct: Object.fromEntries(tasks.map(t => [t.code, t.p])) };
    S.hist = mergeHist([...((seed && seed.history) || []).map(x => ({ d: E.toDay(x.date), pct: x.pct })), ...own, snap]);
    if (!S.src.seed) await PC.set("lich-su", mergeHist([...own, snap]));
    S.tasks = E.addRules(tasks.filter(t => t.hm === model.code), model.rules); by = new Map(S.tasks.map(t => [t.code, t])); S.date = date; S.holidays = holidays; S.err = err;
    await loadNk(); compute(); if (!quiet) S.d = S.now; paint(); if (err) toast(err, 7000);
  }
  async function loadNk() {
    const cache = (await PC.get("nhat-ky")) || {}, L = await PC.nkList().catch(() => ({ files: [] })), out = {}, by2 = new Map();
    for (const x of (seed && seed.diaries) || []) by2.set(x.d, x);
    for (const f of L.files.slice(0, 60)) { const k = f.name + "|" + f.mtime; try { out[k] = cache[k] || E.parseDiary(Xlsx.load(await PC.nkRead(f.name))[0].rows()); if (!out[k].d) out[k].d = E.toDay(f.iso); by2.set(out[k].d, out[k]); } catch (e) { S.nkErr = f.name; } }
    S.diaries = [...by2.values()].sort((a, b) => b.d - a.d); if (L.files.length) await PC.set("nhat-ky", out);
  }
  function compute() {
    S.F = E.forecast(S.tasks, S.now); S.fl = E.floats(S.tasks, S.now); S.fin = E.finishOf(S.tasks, S.F); S.planFin = Math.max(...S.tasks.map(t => t.end));
    const r = E.detect({ tasks: S.tasks, now: S.now, F: S.F, fl: S.fl, diaries: S.diaries, space: model.space, holidays: S.holidays }); S.alerts = r.alerts; S.seen = r.seen;
    S.d0 = Math.min(...S.tasks.map(t => t.start)) - 2; S.d1 = Math.max(S.fin, S.planFin) + 4; S.curve = [];
    for (let d = S.d0; d <= S.d1; d++) S.curve.push([d, E.overall(S.tasks, t => E.planAt(t, d)), E.overall(S.tasks, t => act(t, d))]);
  }
  const act = (t, d) => E.actualAt(t, d, S.hist, S.now, S.F);
  function elState(e, d, mode) {
    const L = [...e.stages, ...(e.finish || [])].map(c => by.get(c)).filter(Boolean), core = e.stages.map(c => by.get(c)).filter(Boolean), f = mode === "kh" ? E.planAt : act;
    let a = 0, b = 0; for (const t of core) { a += t.dur * f(t, d); b += t.dur; } const p = b ? a / b : 0; if (mode === "kh") return { k: p >= .9995 ? "done" : p > 0 ? "doing" : "todo", p };
    const ks = L.map(t => E.status(t, f(t, d), d).k), k = ks.includes("late") ? "late" : ks.includes("risk") ? "risk" : ks.every(x => x === "done") ? "done" : ks.includes("doing") || ks.includes("done") ? "doing" : "todo"; return { k, p };
  }

  // ---------- vẽ ----------
  function paint3d() { for (const e of model.elements) for (const m of ["tt", "kh"]) V.set(m, e.id, elState(e, S.d, m)); V.draw(); }
  const p1 = x => (x * 100).toFixed(1).replace(".", ",") + "%";
  function paintTop() {
    const tt = E.overall(S.tasks, t => t.p), kh = E.overall(S.tasks, t => E.planAt(t, S.now)), late = S.fin - S.planFin; $("kTT").textContent = p1(tt); $("kKH").textContent = p1(kh); $("kKX").textContent = E.vn(S.planFin);
    $("kDB").innerHTML = E.vn(S.fin) + (late > 0 ? `<small>chậm ${late} ngày</small>` : ""); const old = S.now - S.date;
    $("src").textContent = `Số liệu ngày ${E.vn(S.date)}` + (S.src.seed ? " (kèm sẵn trong phần mềm)" : ` · ${S.src.name}`) + (old > 1 ? ` · đã ${old} ngày chưa cập nhật` : "") + (S.diaries[0] ? ` · nhật ký tới ${E.vn(S.diaries[0].d, false)}` : "");
  }
  function paintDate() {
    const c = S.curve[S.d - S.d0]; $("dD").textContent = E.vn(S.d); $("dS").textContent = S.d > S.now ? "Dự báo" : S.d === S.now ? "Hôm nay" : S.hist[0] && S.d < S.hist[0].d ? "Tạm theo kế hoạch" : "Đã ghi nhận";
    $("tgL").textContent = S.mode === "kh" ? `Kế hoạch ${p1(c[1])}` : `${S.d > S.now ? "Dự báo" : "Thực tế"} ${p1(c[2])}`; $("tgR").textContent = `Kế hoạch ${p1(c[1])}`; $("tgR").hidden = $("split").hidden = S.mode !== "ss";
  }
  let gx = null;
  function paintCurve() {
    const W = $("cur").clientWidth || 600, H = 104, a = 34, b = 8, t = 8, B = 20, n = S.d1 - S.d0; gx = { a, w: W - a - b }; const X = d => a + (d - S.d0) / n * (W - a - b), Y = v => t + (1 - v) * (H - t - B);
    const path = (i, f) => S.curve.filter(f).map((c, k) => (k ? "L" : "M") + X(c[0]).toFixed(1) + " " + Y(c[i]).toFixed(1)).join(""), first = S.hist.length ? S.hist[0].d : S.now; let g = "";
    for (const v of [0, .5, 1]) g += `<line x1="${a}" x2="${W - b}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e1e7ec"/><text x="${a - 5}" y="${Y(v) + 4}" text-anchor="end">${v * 100}%</text>`;
    let last = -99; for (let d = S.d0; d <= S.d1; d++) { const q = new Date(d * 864e5); if (q.getUTCDate() === 1 && X(d) - last > 44) { last = X(d); g += `<line x1="${X(d)}" x2="${X(d)}" y1="${t}" y2="${H - B}" stroke="#e1e7ec"/><text x="${X(d) + 2}" y="${H - 6}">T${q.getUTCMonth() + 1}/${String(q.getUTCFullYear()).slice(2)}</text>`; } }
    const mid = X(Math.min(S.now + 14, S.d1 - 1)); g += `<path d="${path(1, () => 1)}" fill="none" stroke="#7a8da1" stroke-width="2"/><path d="${path(2, c => c[0] <= first)}" fill="none" stroke="${COL.doing}" stroke-width="2" opacity=".4"/><path d="${path(2, c => c[0] >= first && c[0] <= S.now)}" fill="none" stroke="${COL.doing}" stroke-width="2.5"/><path d="${path(2, c => c[0] >= S.now)}" fill="none" stroke="${COL.late}" stroke-width="2" stroke-dasharray="5 4"/>`;
    g += `<text x="${a + 8}" y="${t + 10}"><tspan fill="#5f7286">Kế hoạch</tspan><tspan dx="10" fill="${COL.doing}">Thực tế</tspan><tspan dx="10" fill="${COL.late}">Dự báo</tspan></text>`;
    g += `<g id="hd" transform="translate(${X(S.d)})"><line y1="2" y2="${H - B}" stroke="#1d4971" stroke-width="2"/><circle cy="${H - B}" r="6" fill="#1d4971"/></g>`; $("cur").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="slider" tabindex="0" aria-label="Ngày đang xem" aria-valuemin="${S.d0}" aria-valuemax="${S.d1}" aria-valuenow="${S.d}" aria-valuetext="${E.vn(S.d)}">${g}</svg>`; S.X = X;
  }
  function setDay(d) { S.d = Math.max(S.d0, Math.min(S.d1, Math.round(d))); const k = $("hd"); if (k) k.setAttribute("transform", `translate(${S.X(S.d)})`); const v = $("cur").firstElementChild; if (v) { v.setAttribute("aria-valuenow", S.d); v.setAttribute("aria-valuetext", E.vn(S.d)); } paintDate(); paint3d(); if (S.sel && !drag) paintRight(); }
  function paintLeft() {
    $("nA").textContent = S.alerts.length ? "(" + S.alerts.length + ")" : ""; $("tA").setAttribute("aria-selected", S.tab === "A"); $("tT").setAttribute("aria-selected", S.tab === "T"); const F = $("flt"), L = $("list");
    if (S.tab === "A") {
      const n = {}; S.alerts.forEach(a => n[a.kind] = (n[a.kind] || 0) + 1);
      F.innerHTML = Object.keys(KIND).filter(k => n[k]).map(k => `<button data-k="${k}" aria-pressed="${S.kind === k}">${KIND[k]} ${n[k]}</button>`).join("");
      F.querySelectorAll("button").forEach(b => b.onclick = () => { S.kind = S.kind === b.dataset.k ? null : b.dataset.k; paintLeft(); });
      L.innerHTML = S.alerts.map((a, i) => [a, i]).filter(x => !S.kind || x[0].kind === S.kind).map(([a, i]) => `<button class="it${S.al === i ? " on" : ""}" data-i="${i}" style="--c:${LVC[a.lv]}"><b>${h(a.title)}</b><span>${h(a.text)}</span></button>`).join("") || '<p class="empty">Không có cảnh báo.</p>';
      L.querySelectorAll(".it").forEach(b => b.onclick = () => { S.al = +b.dataset.i; const a = S.alerts[S.al]; L.querySelectorAll(".on").forEach(x => x.classList.remove("on")); b.classList.add("on"); const c = a.code || a.codes.find(c => elOf.has(c)); if (c) selTask(c, true); });
    } else {
      if (!F.querySelector("input")) { F.innerHTML = '<input type="search" placeholder="Tìm công tác hoặc mã" aria-label="Tìm công tác">'; F.firstChild.value = S.q; F.firstChild.oninput = e => { S.q = e.target.value; paintLeft(); }; }
      const q = E.nfc(S.q).toLowerCase(); let g = null, o = ""; for (const t of S.tasks) { if (q && !(t.code + " " + t.label + " " + t.group).toLowerCase().includes(q)) continue; if (t.group !== g) { g = t.group; o += `<div class="gh">${h(g)}</div>`; } const s = E.status(t, t.p, S.now); o += `<button class="it${S.code === t.code ? " on" : ""}" data-c="${t.code}" style="--c:${COL[s.k]}"><i class="r" style="font-style:normal">${E.pct(t.p)}</i><b>${h(t.name)}</b><span>${E.vn(t.start, false)} đến ${E.vn(t.end)} · ${s.text}</span></button>`; }
      L.innerHTML = o || '<p class="empty">Không tìm thấy công tác nào.</p>'; L.querySelectorAll(".it").forEach(b => b.onclick = () => selTask(b.dataset.c, true));
    }
  }
  function selTask(c, focus) { const id = elOf.get(c); S.code = c; S.sel = id || "?"; V.select(id || null); if (id && focus) { if (S.lv && !S.lv.has(model.elements.find(e => e.id === id).level)) setLv(null); V.focus(id); } paintRight(); if (S.tab === "T") $("list").querySelectorAll(".it").forEach(b => b.classList.toggle("on", b.dataset.c === c)); }
  function selEl(id) { const e = model.elements.find(x => x.id === id), L = [...e.stages, ...(e.finish || [])].map(c => by.get(c)).filter(Boolean), t = L.find(t => E.status(t, act(t, S.d), S.d).k === "late") || L.find(t => act(t, S.d) < .9995) || L[L.length - 1]; if (t) selTask(t.code); }
  function clear() { S.sel = S.code = null; S.al = -1; V.select(null); $("right").hidden = true; paintLeft(); }
  let nDelay = 7;
  function paintRight() {
    const R = $("right"), t = by.get(S.code); if (!t) return; R.hidden = false; const e = model.elements.find(x => x.id === S.sel), L = e ? [...e.stages, ...(e.finish || [])].map(c => by.get(c)).filter(Boolean) : [t], s = E.status(t, act(t, S.d), S.d), f = S.F.get(t.code), fl = S.fl.get(t.code);
    const link = p => p.src === "rule" ? "quy tắc kỹ thuật" : ({ FS: "xong rồi mới làm", SS: "gối đầu từ lúc bắt đầu", FF: "cùng kết thúc", SF: "bắt đầu rồi mới kết thúc" }[p.type] || p.type) + (p.lag ? ` +${p.lag} ngày` : "");
    const mini = (x, p) => { const k = E.status(x, x.p, S.now); return `<button class="st" data-c="${x.code}"><span class="n"><b>${h(x.label)}</b><i style="color:${COL[k.k]}">${E.pct(x.p)}</i></span><span class="mut">${x.code} · ${link(p)}</span></button>`; };
    const pre = t.pre.map(p => [by.get(p.code), p]).filter(x => x[0]), suc = E.successors(S.tasks, t.code), als = S.alerts.filter(a => a.code === t.code), nk = S.diaries.filter(x => x.d <= S.d).flatMap(x => x.lines.filter(l => l.hm === t.hm && E.matchLine(l.text, [t]).length).map(l => [x.d, l.text])).slice(0, 6);
    R.innerHTML = `<button id="x" aria-label="Đóng">×</button><h2>${h(e ? e.name : t.label)}</h2><div class="mut">${e ? h(e.level) + (e.note ? ". " + h(e.note) : "") : "Công tác này không có khối trên mô hình"}</div>
      <h3>Các công tác của khối này (${E.vn(S.d, false)})</h3>${L.map(x => { const p = act(x, S.d), k = E.status(x, p, S.d); return `<button class="st${x.code === t.code ? " on" : ""}" data-c="${x.code}" style="--c:${COL[k.k]}"><span class="n"><b>${h(x.name)}</b><i>${E.pct(p)}</i></span><span class="pb" style="display:block"><i style="width:${p * 100}%"></i><u style="left:calc(${E.planAt(x, S.d) * 100}% - 1px)" title="Kế hoạch"></u></span><span class="mut">${k.text}</span></button>`; }).join("")}<div class="mut" style="margin-top:5px">Vạch đứng là mức kế hoạch.</div>
      <h3>${h(t.label)}</h3><div class="kv"><span>Mã</span><b>${t.code}</b><span>Trạng thái</span><b style="color:${COL[s.k]}">${s.text}</b><span>Kế hoạch</span><b>${E.vn(t.start, false)} đến ${E.vn(t.end)}</b>${t.p < .9995 ? `<span>Dự báo xong</span><b>${E.vn(f.ef)}</b><span>Dự trữ</span><b>${fl === 0 ? "Găng, trễ là lùi ngày xong" : fl >= 128 ? "Nhiều" : fl + " ngày"}</b>` : ""}</div>
      ${als.length ? `<h3>Cảnh báo</h3>` + als.map(a => `<div class="al"><b>${h(a.title.split(":")[0])}</b>${h(a.text)}</div>`).join("") : ""}
      ${t.p < .9995 ? `<h3>Nếu trễ thêm</h3><div class="imp"><input type="range" min="1" max="30" value="${nDelay}" id="sl" aria-label="Số ngày trễ thêm"><b id="sn"></b></div><div class="res" id="rs"></div>` : ""}
      ${pre.length ? "<h3>Phải làm trước</h3>" + pre.map(x => mini(x[0], x[1])).join("") : ""}${suc.length ? "<h3>Công tác phía sau</h3>" + suc.map(x => mini(x.t, x.link)).join("") : ""}
      ${nk.length ? "<h3>Nhật ký có ghi</h3>" + nk.map(x => `<div class="al"><b>${E.vn(x[0])}</b>${h(x[1])}</div>`).join("") : ""}`;
    $("x").onclick = clear; R.querySelectorAll(".st").forEach(b => b.onclick = () => selTask(b.dataset.c, elOf.get(b.dataset.c) !== S.sel));
    const sl = $("sl"); if (sl) { const run = () => { nDelay = +sl.value; $("sn").textContent = nDelay + " ngày"; const r = E.impact(S.tasks, S.now, t.code, nDelay); $("rs").innerHTML = `<div><span>Ngày hoàn thành ${model.code}</span><b>${r.after > r.before ? E.vn(r.after) + " (+" + (r.after - r.before) + ")" : "<span style=\"color:var(--ink)\">không đổi</span>"}</b></div>` + r.list.map(x => `<div><span>${h(x.t.label)}</span><b>+${x.shift} ngày</b></div>`).join(""); }; sl.oninput = run; run(); }
  }
  function paint() { paintTop(); paintCurve(); setDay(S.d); paintLeft(); if (S.code && by.has(S.code)) paintRight(); }

  // ---------- điều khiển ----------
  const press = (box, f) => box.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", f(b)));
  function legend() { const K = S.mode === "kh" ? [["#8295a9", "Đã xong theo kế hoạch"], [COL.doing, "Đang làm theo kế hoạch"]] : [[COL.done, "Xong"], [COL.doing, "Đang làm đúng kế hoạch"], [COL.risk, "Nguy cơ chậm"], [COL.late, "Trễ hạn, quá hạn"], ["#c3ccd5", "Chưa đến hạn"]]; const f = L => L.map(x => `<span><i style="background:${x[0]}"></i>${x[1]}</span>`).join(""); $("legend").innerHTML = f(K); $("legR").innerHTML = f([["#8295a9", "Đã xong"], [COL.doing, "Đang làm"]]); $("legR").hidden = S.mode !== "ss"; $("legend").classList.toggle("half", S.mode === "ss"); }
  function setMode(m) { const was = S.mode; S.mode = m; press($("mode"), b => b.dataset.m === m); V.mode(m); legend(); if (S.curve) paintDate(); if ((was === "ss") !== (m === "ss")) V.home(); }
  function setLv(s) { S.lv = s; press($("lv"), b => s ? s.has(b.dataset.l) : !b.dataset.l); V.levels(s); }
  const LV = [...new Set(model.elements.map(e => e.level))], ord = ["Móng", ...model.levels.map(l => l[0])]; LV.sort((a, b) => (ord.indexOf(a) + 99) % 99 - (ord.indexOf(b) + 99) % 99);
  $("lv").innerHTML = ["", ...LV].map(l => `<button data-l="${h(l)}">${h(l || "Tất cả")}</button>`).join("");
  $("lv").querySelectorAll("button").forEach(b => b.onclick = ev => { const l = b.dataset.l; if (!l) return setLv(null); const s = new Set(ev.ctrlKey && S.lv ? S.lv : []); s.has(l) ? s.delete(l) : s.add(l); setLv(s.size ? s : null); });
  $("mode").querySelectorAll("button").forEach(b => b.onclick = () => setMode(b.dataset.m));
  $("bX").onclick = () => { const o = $("bX").getAttribute("aria-pressed") !== "true"; $("bX").setAttribute("aria-pressed", o); V.boom(o); }; $("bV").onclick = () => V.home();
  $("tA").onclick = () => { S.tab = "A"; paintLeft(); }; $("tT").onclick = () => { S.tab = "T"; $("flt").innerHTML = ""; paintLeft(); };
  let drag = false, timer = null; const cur = $("cur"), at = e => { const r = cur.getBoundingClientRect(); setDay(S.d0 + (e.clientX - r.left - gx.a) / gx.w * (S.d1 - S.d0)); };
  const stop = () => { clearInterval(timer); timer = null; $("play").textContent = "▶"; $("play").setAttribute("aria-label", "Chạy theo thời gian"); };
  cur.onpointerdown = e => { if (!gx) return; stop(); drag = true; cur.setPointerCapture(e.pointerId); at(e); }; cur.onpointermove = e => drag && at(e); cur.onpointerup = cur.onpointercancel = () => { if (!drag) return; drag = false; if (S.sel) paintRight(); };
  cur.onkeydown = e => { const k = { ArrowLeft: -1, ArrowRight: 1, PageDown: -7, PageUp: 7 }[e.key]; if (k) { e.preventDefault(); stop(); setDay(S.d + k); } };
  $("play").onclick = () => { if (timer) return stop(); if (!S.curve) return; if (S.d >= S.d1) setDay(S.d0); $("play").textContent = "❚❚"; $("play").setAttribute("aria-label", "Dừng"); timer = setInterval(() => { if (S.d >= S.d1) return stop(); setDay(S.d + 1); }, 90); };
  $("now").onclick = () => { stop(); if (S.curve) setDay(S.now); };
  const cv = $("cv"), tip = $("tip"); let dn = null; cv.addEventListener("pointerdown", e => { dn = [e.clientX, e.clientY]; tip.style.display = "none"; });
  cv.addEventListener("pointerup", e => { if (!dn || e.button || Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 5) { dn = null; return; } dn = null; const p = S.curve && V.pick(e); p ? selEl(p.e.id) : clear(); });
  let mv = 0; cv.addEventListener("pointermove", e => { if (e.buttons || mv || !S.curve) return; mv = requestAnimationFrame(() => { mv = 0; const p = V.pick(e); V.hot(p ? p.e.id : null); cv.style.cursor = p ? "pointer" : ""; if (!p) { tip.style.display = "none"; return; } const s = elState(p.e, S.d, p.m), r = cv.getBoundingClientRect(); tip.textContent = `${p.e.name}: ${E.pct(s.p)}`; tip.style.display = "block"; tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 220) + "px"; tip.style.top = e.clientY - r.top + 14 + "px"; }); });
  cv.addEventListener("pointerleave", () => { tip.style.display = "none"; V.hot(null); });
  addEventListener("keydown", e => { if (e.key === "Escape" && !$("dlg").open) clear(); }); new ResizeObserver(() => { if (S.curve && !drag) requestAnimationFrame(paintCurve); }).observe(cur);

  $("bSrc").onclick = async () => {
    const c = await PC.cfg(), D = $("dlg"); D.innerHTML = `<h2>Nguồn dữ liệu</h2>
      <div class="row"><div>File tiến độ<span>${h(c.tdFile || "Chưa thấy trên máy, đang dùng số liệu kèm sẵn")}</span></div><button data-p="tdFile">Chọn file</button></div>
      <div class="row"><div>Thư mục nhật ký<span>${h(c.diaryDir || "Chưa thấy trên máy")}</span></div><button data-p="diaryDir">Chọn thư mục</button></div>
      <div class="row"><div>Lịch sử % thực tế<span>${S.hist.map(x => E.vn(x.d, false)).slice(-8).join(", ") || "Chưa có"}. Mỗi lần file tiến độ đổi, phần mềm lưu thêm một mốc.</span></div></div>
      <div class="row"><div>Mô hình 3D<span>${h(model.source || "")}</span></div><button id="dM">Đổi file</button></div><div class="end"><button id="dA">Tự tìm lại</button><button id="dR">Nạp lại</button><button class="pri" id="dC">Đóng</button></div>`;
    D.querySelectorAll("[data-p]").forEach(b => b.onclick = async () => { if (await PC.pick(b.dataset.p)) { D.close(); await load(); toast("Đã nạp dữ liệu mới"); } }); $("dA").onclick = async () => { await PC.auto(); D.close(); await load(); }; $("dR").onclick = async () => { D.close(); await load(); toast("Đã nạp lại"); }; $("dC").onclick = () => D.close(); $("dM").onclick = async () => { const r = await PC.pickModel(); if (r && r.ok) location.reload(); else if (r) { D.close(); toast(r.err, 6000); } }; D.showModal();
  };
  $("bAI").onclick = async () => {
    if (!S.curve) return; const o = S.tasks.filter(t => t.p < .9995), f = t => `${t.code} | ${t.label} | KH ${E.vn(t.start)}-${E.vn(t.end)} | TT ${E.pct(t.p)} KH ${E.pct(E.planAt(t, S.now))} | dự báo xong ${E.vn(S.F.get(t.code).ef)} | dự trữ ${S.fl.get(t.code)} ngày | trước: ${t.pre.map(p => p.code + p.type + (p.lag ? "+" + p.lag : "")).join(", ") || "không"}`;
    const T = `Bạn là kỹ sư quản lý tiến độ xây dựng. Phân tích hạng mục ${model.name}, ngày ${E.vn(S.now)}.
Kế hoạch xong ${E.vn(S.planFin)}, dự báo xong ${E.vn(S.fin)}.

CÔNG TÁC CHƯA XONG
${o.map(f).join("\n")}

CẢNH BÁO PHẦN MỀM ĐÃ TÌM
${S.alerts.map(a => "- " + a.title + ". " + a.text).join("\n")}

NHẬT KÝ GẦN NHẤT
${S.diaries.slice(0, 7).map(x => E.vn(x.d) + " (" + (x.workers[model.code] ?? "?") + " công nhân): " + x.lines.filter(l => l.hm === model.code).map(l => l.text).join("; ")).join("\n")}

Yêu cầu: (1) chỉ ra xung đột hoặc sai trình tự mà danh sách trên còn thiếu, (2) xếp 5 việc cần xử lý trước nhất và lý do, (3) đề xuất cách rút ngắn đường găng, (4) nêu số liệu nào có vẻ sai cần kiểm tra lại. Chỉ dùng số liệu ở trên, chỗ nào suy đoán thì ghi rõ.`;
    await PC.ai(T); toast("Đã chép số liệu. Dán (Ctrl+V) vào khung chat Claude vừa mở.", 6000);
  };
  PC.onTd(async () => { try { await load(true); toast("File tiến độ vừa đổi, đã cập nhật mô hình"); } catch (e) { toast("Chưa đọc được file tiến độ vừa đổi, vẫn giữ số liệu cũ", 6000); } });

  setMode("tt"); setLv(null); V.home(); await load(); window.TD3D = { S, V, setDay, selTask, load };
})().catch(e => { const t = document.getElementById("toast"); t.textContent = "Lỗi: " + e.message; t.classList.add("on"); console.error(e); });
