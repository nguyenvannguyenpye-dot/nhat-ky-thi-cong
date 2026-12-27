// Trang Tổng quan và trang Báo cáo. Số liệu lấy từ S đã tính sẵn, không tính lại quy tắc.
window.Trang = function ({ S, model, HM, COL, act, HS, toast, go }) {
  const E = window.Engine, h = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), p1 = x => (x * 100).toFixed(1).replace(".", ",") + "%";
  const TT = [["done", "Hoàn thành"], ["doing", "Đang làm đúng kế hoạch"], ["risk", "Nguy cơ chậm"], ["late", "Trễ hạn, quá hạn"], ["todo", "Chưa đến hạn"]], stt = t => E.status(t, t.p, S.now), of = k => S.tasks.filter(t => stt(t).k === k);
  const groups = () => { const G = new Map(); for (const t of S.tasks) (G.get(t.group) || G.set(t.group, []).get(t.group)).push(t); return [...G].map(([g, L]) => ({ g, L, p: E.overall(L, t => t.p), kh: E.overall(L, t => E.planAt(t, S.now)), end: Math.max(...L.map(t => t.end)), ef: Math.max(...L.map(t => S.F.get(t.code).ef)) })); };
  const curve = W => window.Curve(E, COL, { W, d0: S.d0, d1: S.d1, now: S.now, first: S.hist.length ? S.hist[0].d : S.now, curve: S.curve, day: S.now }).html.replace(' role="slider" tabindex="0"', ' role="img"');
  const late = () => S.fin - S.planFin;

  function tq(P) {
    const n = Object.fromEntries(TT.map(x => [x[0], of(x[0]).length])), nk = S.diaries[0], sap = S.tasks.filter(t => t.p <= 0 && t.start >= S.now && t.start <= S.now + 7).sort((a, b) => a.start - b.start);
    P.innerHTML = `<div class="luoi"><section class="the c12"><div class="dem">${TT.map(x => `<button data-st="${x[0]}" style="--c:${x[0] === "todo" ? "var(--mut)" : COL[x[0]]}"><b>${n[x[0]]}</b><span>${x[1]}</span></button>`).join("")}</div></section>
      <section class="the c8"><h2>Kế hoạch, thực tế và dự báo</h2><div id="qC"></div></section>
      <section class="the c4"><h2>Dự báo hoàn thành</h2><div class="kv"><span>Kế hoạch</span><b>${E.vn(S.planFin)}</b><span>Dự báo</span><b style="color:${late() > 0 ? COL.late : COL.done}">${E.vn(S.fin)}${late() > 0 ? `, chậm ${late()} ngày` : ""}</b><span>Thực tế / kế hoạch hôm nay</span><b>${p1(E.overall(S.tasks, t => t.p))} / ${p1(E.overall(S.tasks, t => E.planAt(t, S.now)))}</b></div><button class="big" data-db="1">Xem nguyên nhân và hướng xử lý</button></section>
      <section class="the c6"><h2>Tiến độ theo khu vực</h2>${groups().map(x => `<div class="nh"><span>${h(x.g)}</span><span class="pb" style="--c:${COL[E.rate(x.p, x.kh)] || COL.doing}"><i style="width:${x.p * 100}%"></i><u style="left:calc(${x.kh * 100}% - 1px)"></u></span><b>${E.pct(x.p)}</b></div>`).join("")}<div class="mut" style="margin-top:6px">Vạch đứng là mức kế hoạch hôm nay.</div></section>
      <section class="the c6"><h2>Cần xử lý trước</h2>${S.alerts.slice(0, 6).map((a, i) => `<button class="vx" data-al="${i}"><b>${h(a.title)}</b><span>${h(a.text)}</span></button>`).join("") || '<div class="mut">Không có cảnh báo.</div>'}${S.alerts.length > 6 ? `<button class="big" data-ds="A">Xem cả ${S.alerts.length} cảnh báo</button>` : ""}</section>
      <section class="the c6"><h2>Bắt đầu trong 7 ngày tới</h2>${sap.map(t => `<button class="vx" data-c="${t.code}"><b>${h(t.label)}</b><span>${E.vn(t.start, false)} đến ${E.vn(t.end)}</span></button>`).join("") || '<div class="mut">Không có công tác nào bắt đầu trong 7 ngày tới.</div>'}</section>
      <section class="the c6"><h2>Nhật ký gần nhất${nk ? ` (${E.vn(nk.d)})` : ""}</h2>${nk ? (nk.workers && nk.workers[HM] != null ? `<div class="mut">${nk.workers[HM]} công nhân</div>` : "") + (nk.lines.filter(l => l.hm === HM).map(l => `<div class="al">${h(l.text)}</div>`).join("") || `<div class="mut">Nhật ký ngày này không ghi việc của ${h(HM)}.</div>`) : '<div class="mut">Chưa có nhật ký.</div>'}</section></div>`;
    const c = P.querySelector("#qC"); c.innerHTML = curve(Math.max(420, c.clientWidth)); const on = (s, f) => P.querySelectorAll(s).forEach(b => b.onclick = () => f(b.dataset));
    on("[data-st]", d => go.loc(d.st)); on("[data-db]", () => go.db()); on("[data-al]", d => go.al(+d.al)); on("[data-ds]", d => go.ds(d.ds)); on("[data-c]", d => go.task(d.c));
  }

  // ---------- báo cáo ----------
  const CSS = `.bao{font:13px/1.45 "Segoe UI",Arial,sans-serif;color:#1c2b3a}.bao h1{font-size:21px;margin:0 0 2px;color:#14365c}.bao h2{font-size:15px;color:#14365c;margin:20px 0 6px}.bao table{border-collapse:collapse;width:100%;font-size:12px}.bao th{background:#e3ebf4;text-align:left}.bao th,.bao td{border:1px solid #c5d1de;padding:4px 7px;vertical-align:top}.bao .so{text-align:right;white-space:nowrap}.bao .ma{white-space:nowrap}.bao tr{break-inside:avoid}.bao h2{break-after:avoid}.bao p{margin:4px 0}.bao svg{width:100%;height:auto}.bao svg text{font-size:11px;fill:#5a6b7c}`;
  function html() {
    const tb = (H, R, none) => R.length ? `<table><thead><tr>${H.map(x => `<th>${x}</th>`).join("")}</tr></thead><tbody>${R.map(r => `<tr>${r.map((c, i) => `<td${/%|^Số/.test(H[i]) ? ' class="so"' : /^(Mã|Ngày)/.test(H[i]) ? ' class="ma"' : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p>${none}</p>`;
    const row = t => [t.code, h(t.label), E.vn(t.start), E.vn(t.end), E.pct(E.planAt(t, S.now)), E.pct(t.p), stt(t).text, E.vn(S.F.get(t.code).ef)], HD = ["Mã", "Công tác", "Ngày bắt đầu", "Ngày kết thúc", "% KH", "% thực tế", "Tình trạng", "Ngày xong dự báo"];
    const w0 = S.now - 7, moc = S.hist[0] && S.hist[0].d <= w0, W = moc ? S.tasks.map(t => [t, t.p - act(t, w0)]).filter(x => x[1] > .0005).sort((a, b) => b[1] - a[1]) : [], T = E.overall(S.tasks, t => t.p), K = E.overall(S.tasks, t => E.planAt(t, S.now)), sap = S.tasks.filter(t => t.p < .9995 && t.start <= S.now + 7 && t.end >= S.now).sort((a, b) => a.start - b.start), top = S.pt.top();
    return `<div class="bao"><h1>Báo cáo tiến độ ${h(model.name)}</h1><p>Đến ngày ${E.vn(S.now)}. Số liệu tiến độ ngày ${E.vn(S.date)}.</p>
      <h2>1. Tổng hợp</h2>${tb(["% kế hoạch", "% thực tế", "Ngày xong kế hoạch", "Ngày xong dự báo", "Số ngày chậm"], [[p1(K), p1(T), E.vn(S.planFin), E.vn(S.fin), late() > 0 ? late() : "Kịp"]])}<p>${TT.map(x => `${x[1]}: ${of(x[0]).length}`).join(". ")}.</p>${curve(1000)}
      <h2>2. Tiến độ theo khu vực</h2>${tb(["Khu vực", "% KH", "% thực tế", "Ngày xong kế hoạch", "Ngày xong dự báo"], groups().map(x => [h(x.g), E.pct(x.kh), E.pct(x.p), E.vn(x.end), x.p >= .9995 ? "Đã xong" : E.vn(x.ef)]))}
      <h2>3. Khối lượng tăng trong 7 ngày qua</h2>${moc ? tb(["Mã", "Công tác", "% tăng thêm", "% đạt được"], W.map(([t, v]) => [t.code, h(t.label), "+" + E.pct(v), E.pct(t.p)]), "Không có công tác nào tăng phần trăm.") : `<p>Chưa đủ số liệu 7 ngày để so.</p>`}
      <h2>4. Công tác trễ hạn, quá hạn</h2>${tb(HD, of("late").map(row), "Không có.")}<h2>5. Công tác có nguy cơ chậm</h2>${tb(HD, of("risk").map(row), "Không có.")}
      <h2>6. Nguyên nhân và hướng xử lý</h2>${tb(["Công tác", "Nguyên nhân", "Hướng xử lý gợi ý"], top.map(x => [h(x.t.label), x.causes.map(c => h(c.text)).join("<br>"), x.acts.map(a => h(a.text)).join("<br>")]), "Không có công tác nào đang chậm.")}<p>Phần này do phần mềm gợi ý theo quy tắc từ tiến độ, nhật ký và hồ sơ, cần người phụ trách xem lại.</p>
      <h2>7. Việc phải làm trong 7 ngày tới</h2>${tb(HD, sap.map(row), "Không có.")}</div>`;
  }
  function bc(P) {
    P.innerHTML = `<div class="bcb"><span class="mut">Báo cáo lập từ số liệu đang mở. Bấm Xuất PDF để lưu và gửi đi.</span><button class="pri" id="bcX">Xuất PDF</button></div><style>${CSS}</style><div class="to">${html()}</div>`;
    const b = P.querySelector("#bcX"); b.onclick = async () => { b.disabled = true; b.textContent = "Đang xuất…"; try { const x = await PC.hsExport(HM, `Bao cao tien do ${HM} ${E.iso(S.now)}`, `<!doctype html><html lang="vi"><meta charset="utf-8"><title>Báo cáo tiến độ</title><style>${CSS}</style><body>${html()}</body></html>`, [], `Bao cao tien do ${HM} ${E.iso(S.now)}.pdf`); toast("Đã xuất báo cáo vào " + x.dir, 7000); window.TD3D.bao = x; } catch (e) { toast("Chưa xuất được: " + e.message, 9000); } b.disabled = false; b.textContent = "Xuất PDF"; };
  }
  return { tq, bc };
};
