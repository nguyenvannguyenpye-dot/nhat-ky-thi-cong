// Trang Tổng quan; trang Báo cáo nằm ở bao-cao.js. Số liệu lấy từ S đã tính sẵn, không tính lại quy tắc.
window.Trang = function ({ S, model, HM, COL, act, HS, toast, go }) {
  const E = window.Engine, h = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), p1 = x => (x * 100).toFixed(1).replace(".", ",") + "%";
  const TT = [["done", "Hoàn thành"], ["doing", "Đang làm đúng kế hoạch"], ["risk", "Nguy cơ chậm"], ["late", "Trễ hạn, quá hạn"], ["todo", "Chưa đến hạn"]], stt = t => E.status(t, t.p, S.now), of = k => S.tasks.filter(t => stt(t).k === k);
  const groups = () => { const G = new Map(); for (const t of S.tasks) (G.get(t.group) || G.set(t.group, []).get(t.group)).push(t); return [...G].map(([g, L]) => ({ g, L, p: E.overall(L, t => t.p), kh: E.overall(L, t => E.planAt(t, S.now)), end: Math.max(...L.map(t => t.end)), ef: Math.max(...L.map(t => S.F.get(t.code).ef)) })); };
  const curve = (W, H) => window.Curve(E, COL, { W, H, d0: S.d0, d1: S.d1, now: S.now, first: S.hist.length ? S.hist[0].d : S.now, curve: S.curve, day: S.now }).html.replace(' role="slider" tabindex="0"', ' role="img"');
  const late = () => S.fin - S.planFin;

  function tq(P) {
    const n = Object.fromEntries(TT.map(x => [x[0], of(x[0]).length])), nk = S.diaries[0], sap = S.tasks.filter(t => t.p <= 0 && t.start >= S.now && t.start <= S.now + 7).sort((a, b) => a.start - b.start);
    const ic = n => `<svg class="i"><use href="#i-${n}"/></svg>`, hd = (n, t, r) => `<h2>${ic(n)}<span>${t}</span>${r || ""}</h2>`, IC = { done: "tich", doing: "lich", risk: "canhbao", late: "dongho", todo: "lich" };
    const nhan = a => { const s = /^(Quá hạn|Trễ hạn|Nguy cơ|Sai trình tự|Chồng mặt bằng)/.exec(a.title), t = s ? s[0] : { nhanluc: "Nhân lực", nhatky: "Nhật ký", kehoach: "Kế hoạch" }[a.kind] || "Lưu ý", d = a.lv === 3 ? "late" : "risk"; return `<em class="nhan ${d}">${ic(a.kind === "tre" ? "dongho" : "canhbao")}${t}</em>`; };
    const T = E.overall(S.tasks, t => t.p), K = E.overall(S.tasks, t => E.planAt(t, S.now)), cham = late() > 0;
    P.innerHTML = `<div class="luoi"><section class="the c12 dem">${TT.map(x => `<button data-st="${x[0]}" class="m-${x[0]}">${ic(IC[x[0]])}<b>${n[x[0]]}</b><span>${x[1]}</span></button>`).join("")}</section>
      <section class="the c8">${hd("cot", "Kế hoạch, thực tế và dự báo", '<small class="cg"><i class="k"></i>Kế hoạch<i class="t"></i>Thực tế<i class="d"></i>Dự báo</small>')}<div id="qC"></div></section>
      <section class="the c4 db">${hd("dich", "Dự báo hoàn thành")}<div class="kv"><span>Kế hoạch</span><b>${E.vn(S.planFin)}</b><span>Dự báo</span><b class="${cham ? "do" : "xanh"}">${E.vn(S.fin)}${cham ? `, chậm ${late()} ngày` : ""}</b><span>Thực tế / kế hoạch hôm nay</span><b>${p1(T)} / ${p1(K)}</b></div><button class="big" data-db="1">Xem nguyên nhân và hướng xử lý${ic("phai")}</button></section>
      <section class="the c6">${hd("lop", "Tiến độ theo khu vực", '<small class="cg"><i class="v"></i>Mức kế hoạch hôm nay</small>')}${groups().map(x => `<div class="nh"><span title="${h(x.g)}">${h(x.g)}</span><span class="pb" style="--c:${COL[E.rate(x.p, x.kh)] || COL.doing}"><i style="width:${x.p * 100}%"></i><u style="left:calc(${x.kh * 100}% - 2px)"></u></span><b>${E.pct(x.p)}</b></div>`).join("")}</section>
      <section class="the c6 xl">${hd("canhbao", "Cần xử lý trước", S.alerts.length > 5 ? `<button class="tc" data-ds="A">Xem cả ${S.alerts.length} cảnh báo</button>` : "")}${S.alerts.slice(0, 5).map((a, i) => `<button class="vx" data-al="${i}" title="${h(a.text)}">${nhan(a)}<span><b>${h(a.title)}</b><span>${h(a.text)}</span></span>${ic("phai")}</button>`).join("") || '<div class="mut">Không có cảnh báo.</div>'}</section>
      <section class="the c6">${hd("lich", "Bắt đầu trong 7 ngày tới")}${sap.map(t => `<button class="vx" data-c="${t.code}"><span><b>${h(t.label)}</b><span>${E.vn(t.start, false)} đến ${E.vn(t.end)}</span></span>${ic("phai")}</button>`).join("") || '<div class="mut">Không có công tác nào bắt đầu trong 7 ngày tới.</div>'}</section>
      <section class="the c6">${hd("bang", `Nhật ký gần nhất${nk ? ` (${E.vn(nk.d)})` : ""}`)}${nk ? (nk.workers && nk.workers[HM] != null ? `<div class="mut">${nk.workers[HM]} công nhân</div>` : "") + (nk.lines.filter(l => l.hm === HM).map(l => `<div class="al">${h(l.text)}</div>`).join("") || `<div class="mut">Nhật ký ngày này không ghi việc của ${h(HM)}.</div>`) : '<div class="mut">Chưa có nhật ký.</div>'}</section></div>`;
    const c = P.querySelector("#qC"); c.innerHTML = curve(Math.max(420, c.clientWidth), 150); const on = (s, f) => P.querySelectorAll(s).forEach(b => b.onclick = () => f(b.dataset));
    on("[data-st]", d => go.loc(d.st)); on("[data-db]", () => go.db()); on("[data-al]", d => go.al(+d.al)); on("[data-ds]", d => go.ds(d.ds)); on("[data-c]", d => go.task(d.c));
  }

  const BC = window.BaoCao({ S, model, HM, COL, act, HS, toast }); return { tq, bc: BC.trang, BC };
};
