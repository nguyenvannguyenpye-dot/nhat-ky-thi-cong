// Bảng tiến độ kiểu MS Project: bảng công tác bên trái, thanh thời gian bên phải, cuộn chung hàng.
window.Gantt = function ({ host, E, COL, onSel, onOpen, onDay, onNhom, onMo }) {
  const h = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), RH = 24, Z = [1.5, 2.2, 3.2, 4.6, 7, 11, 17, 26], DAY = 864e5;
  const LT = { FS: "", SS: "SS", FF: "FF", SF: "SF" }, p1 = x => (x * 100).toFixed(1).replace(".", ",") + "%";
  // cột: mã, tên, độ rộng, canh số, chỉ hiện ở trang Công tác
  const COLS = [["n", "STT", 42, 1], ["code", "Mã", 86], ["ten", "Tên công tác", 290], ["dur", "Số ngày", 54, 1], ["bd", "Bắt đầu", 92, 1], ["kt", "Kết thúc", 92, 1], ["kh", "% KH", 58, 1], ["tt", "% thực tế", 62, 1], ["db", "Dự báo xong", 92, 1], ["tr", "Việc trước", 96], ["ts", "Tình trạng", 190, 0, 1], ["dt", "Dự trữ (ngày)", 66, 1, 1]];
  host.innerHTML = '<div class="ga l"><div class="ghd"></div><div class="gbd" tabindex="0" role="listbox" aria-label="Danh sách công tác"></div></div><div class="gs"></div><div class="ga r"><div class="ghd"></div><div class="gbd"></div></div>';
  const [lh, lb] = host.children[0].children, [rh, rb] = host.children[2].children, fold = new Set(); let D = null, R = [], V = [], ppd = 0, fit = true, wide = false, moi = true, sel = null, gang = false, q = "", st = "", no = new Map();
  const X = d => (d - D.a) * ppd, cols = () => COLS.filter(c => (wide || !c[4]) && !(D && D.dong && /^(code|dur|tr)$/.test(c[0]))).map(c => D && D.dong && c[0] === "ten" ? ["ten", c[1], 250] : c);

  function model() {
    const G = new Map(); R = []; no = new Map(); for (const t of D.tasks) (G.get(t.group) || G.set(t.group, []).get(t.group)).push(t);
    const sum = (id, n, ten, L) => ({ id, n, ten, L, s: Math.min(...L.map(t => t.start)), e: Math.max(...L.map(t => t.end)), ef: Math.max(...L.map(t => D.F.get(t.code).ef)) });
    if (D.tasks.length) R.push(sum("*", 0, D.name, D.tasks)); for (const [g, L] of G) { R.push(sum("g:" + g, 1, g, L)); for (const t of L) R.push({ id: t.code, n: 2, t, g: "g:" + g, ten: t.name, s: t.start, e: t.end, ef: D.F.get(t.code).ef }); } if (moi && D.dong) { moi = false; for (const r of R) if (r.n === 1) fold.add(r.id); } if (moi) { moi = false; for (const r of R) if (r.n === 1 && r.L.every(t => t.p >= .9995) && R.some(o => o.n === 1 && o.L.some(t => t.p < .9995))) fold.add(r.id); } R.forEach((r, i) => { r.i = i + 1; no.set(r.id, i + 1); });
  }
  const val = (r, d) => r.id === "*" && D.tong && D.tong(d) ? D.tong(d) : r.t ? [E.planAt(r.t, d), D.act(r.t, d)] : [E.overall(r.L, t => E.planAt(t, d)), E.overall(r.L, t => D.act(t, d))];
  function visible() {
    const k = E.nfc(q).toLowerCase(), hit = r => (!k || (r.t.code + " " + r.t.label + " " + r.t.group).toLowerCase().includes(k)) && (!st || E.status(r.t, D.act(r.t, D.day), D.day).k === st);
    if (!k && !st) return R.filter(r => r.n === 0 || !fold.has("*") && (r.n === 1 || !fold.has(r.g))); const ok = new Set(R.filter(r => r.t && hit(r)).flatMap(r => [r.id, r.g])); return R.filter(r => ok.has(r.id));
  }
  function grid() { const C = cols(); host.style.setProperty("--gc", C.map(c => c[2] + "px").join(" ")); host.style.setProperty("--gw", C.reduce((a, c) => a + c[2], 0) + "px"); }
  const pre = t => t.pre.filter(p => p.src !== "rule" && no.has(p.code)).map(p => no.get(p.code) + LT[p.type] + (p.lag ? (LT[p.type] ? "" : "FS") + (p.lag > 0 ? "+" : "") + p.lag : "")).join("; ");
  function cell(r, k) {
    if (k === "n") return r.i; if (k === "code") return r.t ? r.t.code : ""; if (k === "ten") return `<span style="padding-left:${r.n * 13}px">${r.t ? "" : `<button class="tw" tabindex="-1" data-f="${h(r.id)}" aria-label="${fold.has(r.id) ? "Mở" : "Thu"} nhóm">${fold.has(r.id) ? "▶" : "▼"}</button>`}${h(r.ten)}</span>`;
    if (k === "dur") return r.t ? r.t.dur : r.e - r.s + 1; if (k === "bd") return E.vn(r.s); if (k === "kt") return E.vn(r.e); if (k === "tr") return r.t ? pre(r.t) : ""; if (k === "db") { const done = r.t ? r.t.p >= .9995 : r.L.every(t => t.p >= .9995); return done ? "Đã xong" : r.ef > r.e ? `<b class="st-late">${E.vn(r.ef)}</b>` : E.vn(r.ef); }
    if (k === "dt") { if (!r.t || r.t.p >= .9995) return ""; const f = D.fl.get(r.t.code); return f >= 128 ? "Nhiều" : f === 0 ? '<b class="st-late">0</b>' : f; } return "";
  }
  function left() {
    const C = cols(); grid(); lh.innerHTML = `<div class="gr">${C.map(c => `<span${c[3] ? ' class="so"' : ""}>${c[1]}<u data-c="${c[0]}"></u></span>`).join("")}</div>`;
    lb.innerHTML = V.map(r => `<div class="gr n${r.n}${r.id === sel ? " on" : ""}" role="option" aria-selected="${r.id === sel}" data-id="${h(r.id)}"${r.t ? ` title="${h(r.t.label)}"` : ""}>${C.map(c => `<span${c[3] ? ' class="so"' : ""}${/^(kh|tt|ts)$/.test(c[0]) ? ` data-v="${c[0]}"` : ""}>${cell(r, c[0])}</span>`).join("")}</div>`).join("") || '<p class="empty">Không có công tác nào khớp.</p>';
    for (let i = 0; i < V.length; i++) { V[i].el = lb.children[i]; V[i].v = {}; for (const s of V[i].el.querySelectorAll("[data-v]")) V[i].v[s.dataset.v] = s; }
  }
  function links(y) {
    let a = "", b = ""; for (const r of V) if (r.t) for (const p of r.t.pre) {
      const o = V[y.get(p.code)]; if (p.src === "rule" || !o) continue; const y0 = y.get(p.code) * RH + 11, y1 = y.get(r.id) * RH + 11, dn = y1 > y0 ? 1 : -1, x0 = /^F/.test(p.type) ? X(o.e + 1) : X(o.s), x1 = /S$/.test(p.type) ? X(r.s) : X(r.e + 1), on = sel && (r.id === sel || p.code === sel); let s;
      if (/S$/.test(p.type)) { const g = /^F/.test(p.type) ? x0 + 5 : Math.min(x0, x1) - 7; s = /^F/.test(p.type) && x1 >= x0 + 1 ? `M${x0} ${y0}H${x1 + 3}V${y1 - dn * 6}` : `M${x0} ${y0}H${g}V${y1 - dn * 12}H${x1 - 7}V${y1}H${x1 - 1}`; } else { const g = Math.max(x0, x1) + 7; s = `M${x0} ${y0}H${g}V${y1}H${x1 + 1}`; }
      const f = `<path class="lk${on ? 1 : 0}" marker-end="url(#mk${on ? 1 : 0})" d="${s}"/>`; on ? b += f : a += f;
    } return a + b;
  }
  function right() {
    const W = Math.ceil((D.b - D.a + 1) * ppd) + 70, H = Math.max(V.length * RH, 1), at = d => new Date(d * DAY); let hd = "", bg = "";
    for (let d = D.a; d <= D.b; d++) {
      const t = at(d), x = X(d), w = t.getUTCDay();
      if (t.getUTCDate() === 1 || d === D.a) { const nx = Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 1) / DAY, mw = (Math.min(nx, D.b + 1) - d) * ppd; hd += `<line x1="${x}" x2="${x}" y1="0" y2="44" stroke="#b6c4d3"/>` + (mw > 18 ? `<text x="${x + mw / 2}" y="15" text-anchor="middle" font-weight="600">T${t.getUTCMonth() + 1}${mw > 40 ? "/" + String(t.getUTCFullYear()).slice(2) : ""}</text>` : "") + (mw <= 40 && (d === D.a || t.getUTCMonth() === 0) ? `<text x="${x + 4}" y="37">${t.getUTCFullYear()}</text>` : ""); bg += `<line x1="${x}" x2="${x}" y1="0" y2="${H}" stroke="#d3dde7"/>`; }
      if (ppd >= 15) { hd += `<text x="${x + ppd / 2}" y="37" text-anchor="middle"${w === 0 ? ' style="fill:#c0301f"' : ""}>${t.getUTCDate()}</text>`; if (w === 0 || D.hol.has(d)) bg += `<rect x="${x}" y="0" width="${ppd}" height="${H}" fill="#eef2f6"/>`; }
      else if (w === 1 && ppd >= 3) { hd += `<line x1="${x}" x2="${x}" y1="22" y2="44" stroke="#c9d5e1"/><text x="${x + 3}" y="37">${t.getUTCDate()}</text>`; if (ppd >= 6) bg += `<rect x="${X(d - 1)}" y="0" width="${ppd}" height="${H}" fill="#eef2f6"/>`; }
    }
    rh.innerHTML = `<svg width="${W}" height="44"><line x1="0" x2="${W}" y1="22" y2="22" stroke="#c9d5e1"/>${hd}</svg><div class="vc"></div>`; const y = new Map(V.map((r, i) => [r.id, i]));
    for (let i = 1; i <= V.length; i++) bg += `<line x1="0" x2="${W}" y1="${i * RH - .5}" y2="${i * RH - .5}" stroke="#e6ecf2"/>`;
    const bar = (r, i) => {
      const x = X(r.s), w = Math.max(2, (r.e - r.s + 1) * ppd), t = i * RH, un = r.t ? r.t.p < .9995 : r.L.some(q => q.p < .9995), crit = gang && r.t && un && D.fl.get(r.id) === 0; let o = "";
      if (r.t) o = `<rect x="${x}" y="${t + 6}" width="${w}" height="10" rx="2" fill="${crit ? "#f3a79e" : "#9cc8f5"}"${crit ? ' stroke="#cf3f30"' : ""}/><rect class="pt" x="${x}" y="${t + 6}" width="0" height="10" rx="2" fill="#1f9a6a"/>`;
      else o = `<path d="M${x} ${t + 5}H${x + w}V${t + 17}L${x + w - 5} ${t + 12}H${x + 5}L${x} ${t + 17}Z" fill="${r.n ? "#5f7891" : "#2f7fd0"}"/><rect class="pt" x="${x}" y="${t + 6.500}" width="0" height="4" fill="#3fe0a4"/>`;
      if (un) { const a = X(Math.max(D.now, r.t ? D.F.get(r.id).es : D.now)), z = X(r.ef + 1); if (z > a) o += `<line x1="${a}" x2="${z}" y1="${t + 19.500}" y2="${t + 19.500}" stroke="#ec8a1c" stroke-width="2" stroke-dasharray="5 3"/>`; }
      const tx = Math.max(X(r.e + 1), un ? X(r.ef + 1) : 0) + 6; return `<g data-id="${h(r.id)}"><title>${h(r.ten)}: kế hoạch ${E.vn(r.s)} đến ${E.vn(r.e)}${un ? ", dự báo xong " + E.vn(r.ef) : ", đã xong"}</title><rect x="0" y="${t}" width="${W}" height="${RH}" fill="transparent"/>${o}<text class="pl" x="${tx}" y="${t + 16}"${r.n === 2 ? "" : ' font-weight="600"'}></text></g>`;
    };
    rb.innerHTML = `<svg width="${W}" height="${H}"><defs>${[["0", "#7f93a8"], ["1", "#14365c"]].map(m => `<marker id="mk${m[0]}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 8 4 0 8z" fill="${m[1]}"/></marker>`).join("")}</defs>${bg}<g>${V.map(bar).join("")}</g><g pointer-events="none">${links(y)}</g>${D.now >= D.a && D.now <= D.b ? `<line x1="${X(D.now + 1)}" x2="${X(D.now + 1)}" y1="0" y2="${H}" stroke="#cf3f30" stroke-dasharray="3 3"/>` : ""}</svg><div class="hr"></div><div class="vd" style="height:${H}px"></div>`;
    const g = rb.querySelectorAll("g[data-id]"); V.forEach((r, i) => { r.pt = g[i].querySelector(".pt"); r.pl = g[i].querySelector(".pl"); }); hr();
  }
  const hr = () => { const e = rb.querySelector(".hr"), i = V.findIndex(r => r.id === sel); if (!e) return; e.hidden = i < 0; e.style.top = i * RH + "px"; e.style.width = rb.scrollWidth + "px"; };
  function draw() { if (!D || !host.clientWidth) return; const w = rb.clientWidth - 72; if (fit && w > 50) ppd = Math.max(D.dong ? .6 : 1.5, w / (D.b - D.a + 1)); const s = [lb.scrollLeft, rb.scrollLeft, rb.scrollTop]; V = visible(); left(); right(); day(D.day); lb.scrollLeft = s[0]; rb.scrollLeft = s[1]; rb.scrollTop = lb.scrollTop = s[2]; rh.scrollLeft = rb.scrollLeft; lh.scrollLeft = lb.scrollLeft; }
  // đổi ngày đang xem: chỉ sửa số và độ dài thanh, không dựng lại bảng
  function day(d, theo) {
    if (!D) return; D.day = d; if (st && theo) { const n = visible(); if (n.length !== V.length || n.some((r, i) => r !== V[i])) return draw(); } if (!V.length || !V[0].v) return; for (const r of V) { const [a, b] = val(r, d); r.v.kh.textContent = r.n ? E.pct(a) : p1(a); r.v.tt.textContent = r.n ? E.pct(b) : p1(b); r.pt.setAttribute("width", Math.max(0, (r.e - r.s + 1) * ppd * b)); r.pl.textContent = r.n ? E.pct(b) : p1(b); if (r.t) { const s = E.status(r.t, b, d); r.v.tt.className = "so st-" + s.k; if (r.v.ts) { r.v.ts.textContent = s.text; r.v.ts.className = "st-" + s.k; } } }
    const x = X(d + 1), l = rb.querySelector(".vd"), c = rh.querySelector(".vc"); l.style.left = x - 1 + "px"; c.style.left = Math.max(38, x) + "px"; c.textContent = E.vn(d); if (theo && (x < rb.scrollLeft + 30 || x > rb.scrollLeft + rb.clientWidth - 30)) rb.scrollLeft = x - rb.clientWidth * .5;
  }
  function select(id, show) {
    if (id === sel && !show) return; sel = id; if (!D || !V.length) return; let r = V.find(q => q.id === id); if (id && !r && show) { const z = R.find(q => q.id === id); if (z && !q && !st) { fold.delete(z.g); fold.delete("*"); draw(); r = V.find(q => q.id === id); } }
    for (const o of V) if (o.el) { o.el.classList.toggle("on", o === r); o.el.setAttribute("aria-selected", o === r); } const g = rb.querySelector("svg>g:nth-of-type(2)"); if (g) g.innerHTML = links(new Map(V.map((q, i) => [q.id, i]))); hr();
    if (r && show) { const t = V.indexOf(r) * RH; if (t < rb.scrollTop || t > rb.scrollTop + rb.clientHeight - RH) rb.scrollTop = t - rb.clientHeight / 2; const x = X(r.s); if (x < rb.scrollLeft || x > rb.scrollLeft + rb.clientWidth - 40) rb.scrollLeft = x - 60; }
  }
  // ---------- điều khiển ----------
  const zoom = k => { if (!D) return; const m = (rb.scrollLeft + rb.clientWidth / 2) / ppd; if (!k) fit = true; else { const n = k > 0 ? Z.find(z => z > ppd * 1.05) : [...Z].reverse().find(z => z < ppd * .95); if (!n) return; fit = false; ppd = n; } draw(); if (k) rb.scrollLeft = m * ppd - rb.clientWidth / 2; };
  rb.onscroll = () => { lb.scrollTop = rb.scrollTop; rh.scrollLeft = rb.scrollLeft; }; lb.onscroll = () => { rb.scrollTop = lb.scrollTop; lh.scrollLeft = lb.scrollLeft; };
  lb.addEventListener("wheel", e => { if (!e.shiftKey && e.deltaY) { rb.scrollTop += e.deltaY; e.preventDefault(); } }, { passive: false }); rb.addEventListener("wheel", e => { if (e.ctrlKey) { e.preventDefault(); zoom(e.deltaY < 0 ? 1 : -1); } }, { passive: false });
  const idOf = e => { const x = e.target.closest("[data-id]"); return x && x.dataset.id; }, flip = id => { fold.has(id) ? fold.delete(id) : fold.add(id); draw(); };
  const click = e => { const f = e.target.closest("[data-f]"); if (f) return flip(f.dataset.f); const id = idOf(e), r = R.find(q => q.id === id); if (r && r.t) onSel(r.id); else if (r && r.n === 1 && onNhom) onNhom(r.ten); };
  const dbl = e => { const id = idOf(e), r = R.find(q => q.id === id); if (!r || e.target.closest("[data-f]")) return; r.t ? onOpen(r.id) : r.n === 1 && onMo ? onMo(r.ten) : flip(id); }; lb.onclick = rb.onclick = click; lb.ondblclick = rb.ondblclick = dbl;
  lb.onkeydown = e => { const T = V.filter(r => r.t), i = T.findIndex(r => r.id === sel), n = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 }[e.key]; if (n) { e.preventDefault(); const r = T[Math.max(0, Math.min(T.length - 1, i + n))]; if (r) { onSel(r.id); select(r.id, true); } } else if (e.key === "Enter" && i >= 0) onOpen(sel); };
  const keo = (el, f) => { el.onpointerdown = e => { const g = f(e); if (!g) return; e.preventDefault(); el.setPointerCapture(e.pointerId); el.onpointermove = g; el.onpointerup = el.onpointercancel = () => { el.onpointermove = el.onpointerup = el.onpointercancel = null; if (fit) draw(); }; }; };
  keo(rh, e => { if (!D) return; const g = v => onDay(Math.floor((v.clientX - rh.getBoundingClientRect().left + rh.scrollLeft) / ppd) + D.a); g(e); return g; });
  keo(host.children[1], e => { const x = e.clientX, w = host.children[0].offsetWidth; return v => { host.style.setProperty("--lw", Math.max(120, Math.min(host.clientWidth - 160, w + v.clientX - x)) + "px"); }; });
  keo(lh, e => { const c = COLS.find(q => q[0] === (e.target.dataset || {}).c), x = e.clientX; if (!c) return; const w = c[2]; return v => { c[2] = Math.max(34, w + v.clientX - x); grid(); }; });
  let ob = 0; new ResizeObserver(() => { cancelAnimationFrame(ob); ob = requestAnimationFrame(() => D && host.clientWidth && (fit || !V.length) && draw()); }).observe(host);
  return { set(o) { D = Object.assign({ hol: new Set() }, o, { a: o.d0, b: o.d1 }); model(); draw(); }, day, select, zoom, gang(b) { gang = b; draw(); }, wide(b) { if (wide !== b) { wide = b; host.style.setProperty("--lw", b ? "68%" : "46%"); draw(); if (D) day(D.day, true); } }, filter(a, b) { q = a; st = b; draw(); }, get state() { return { rows: V.length, ppd, sel }; } };
};
