// Ngăn "Ảnh": duyệt phần trăm đề nghị từ ảnh hiện trường, xem ảnh theo ngày và theo cấu kiện.
window.AnhUI = function ({ S, model, HM, HS, elName, toast, chon, chonKhoi, xong }) {
  const E = window.Engine, A = window.Anh, $ = id => document.getElementById(id), h = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const TIN = { cao: "Khá chắc", vua: "Ước lượng", thap: "Cần kiểm tra lại" }, nho = new Map(); let F = [], hong = [];
  async function nap() { try { const r = await PC.anhList(HM); F = r.files.sort((a, b) => a.ngay < b.ngay ? 1 : -1); hong = r.hong; } catch (e) { F = []; toast("Chưa đọc được ảnh hiện trường: " + e.message, 6000); } }
  const cho = () => S.tasks.length ? A.cho(F, S.tasks, HS.db.anh, A.xacNhan(model.xacNhan, HS.db.anh)) : { muc: [], thao: [] }, dem = () => { const c = cho(); return c.muc.length + c.thao.length; };
  const url = (ngay, i) => { const k = ngay + "|" + i; if (!nho.has(k)) nho.set(k, PC.anhImg(HM, ngay, i).then(b => b ? URL.createObjectURL(new Blob([b], { type: "image/jpeg" })) : null).catch(() => null)); return nho.get(k); };
  const hinh = (f, L) => `<div class="ah">${L.filter(i => f.anh[i] && f.anh[i].co).map(i => `<button data-ai="${f.ngay}|${i}" title="${h(f.anh[i].kv || f.anh[i].ten || "")}"><img alt="${h(f.anh[i].kv || "Ảnh hiện trường " + E.vn(A.day(f.ngay)))}"></button>`).join("")}</div>`;
  function bind(R) { R.querySelectorAll("[data-ai]").forEach(b => { const [n, i] = b.dataset.ai.split("|"); url(n, i).then(u => { if (u) b.firstChild.src = u; else b.remove(); }); b.onclick = e => { e.stopPropagation(); mo(n, +i); }; }); }
  async function mo(ngay, i) {
    const f = F.find(x => x.ngay === ngay), L = f.anh.map((a, j) => j).filter(j => f.anh[j].co), D = $("dlg"), a = f.anh[i], k = L.indexOf(i); D.className = "anhto";
    D.innerHTML = `<img src="${await url(ngay, i)}" alt=""><div class="end"><span>${E.vn(A.day(ngay))}${a.gio ? " " + h(a.gio) : ""}${a.kv ? ". " + h(a.kv) : ""}</span><button id="aT"${k ? "" : " disabled"}>Ảnh trước</button><button id="aS"${k < L.length - 1 ? "" : " disabled"}>Ảnh sau</button><button class="pri" id="aD">Đóng</button></div>`;
    $("aT").onclick = () => mo(ngay, L[k - 1]); $("aS").onclick = () => mo(ngay, L[k + 1]); $("aD").onclick = () => D.close(); D.onclose = () => { D.className = ""; D.onclose = null; }; if (!D.open) D.showModal();
  }
  // ảnh có mặt khối này, ngày mới trước
  function khoi(id) { const L = F.map(f => [f, f.anh.map((a, i) => i).filter(i => f.anh[i].co && (f.anh[i].el || []).includes(id))]).filter(x => x[1].length).slice(0, 5); return L.length ? "<h3>Ảnh hiện trường</h3>" + L.map(([f, I]) => `<div class="mut">${E.vn(A.day(f.ngay))}</div>${hinh(f, I)}`).join("") : ""; }

  async function ghi(doi, bao) { const db = HS.db.anh, cu = { duyet: db.duyet, xn: db.xn }; doi(db); if (await HS.luuAnh()) { xong(); toast(bao); } else Object.assign(db, cu); }
  function left(Fl, L) {
    const c = cho(), D = HS.db.anh.duyet, da = S.tasks.filter(t => t.anh); Fl.innerHTML = "";
    let o = c.muc.length + c.thao.length ? `<p class="lg">Số đề nghị là Claude ước lượng từ ảnh. Duyệt xong mô hình mới đổi, file tiến độ giữ nguyên.</p>` : "";
    o += c.muc.map(({ m, t, d, f }, i) => `<div class="dn"><button class="tt" data-ch="${i}"><b>${h(t.label)}</b><span class="mut">${t.code} · ảnh ngày ${E.vn(d, false)} <em class="tin ${["cao", "thap"].includes(m.tin) ? m.tin : ""}">${TIN[m.tin] || TIN.vua}</em></span></button><div class="so"><span>Đang ghi <b>${E.pct(t.p)}</b></span><label>Đề nghị <input type="number" min="0" max="100" step="1" value="${Math.round(m.deNghi * 100)}" aria-label="Phần trăm duyệt cho ${h(t.label)}">%</label></div>${m.ly ? `<p>${h(m.ly)}</p>` : ""}${hinh(f, m.anh || [])}<div class="nut"><button class="pri" data-dy="${i}">Duyệt</button><button data-bo="${i}">Bỏ qua</button></div></div>`).join("");
    o += c.thao.map(({ x, d, f }, i) => { const e = model.elements.find(q => q.id === x.el), b = e && (e.buoc || []).find(q => q.k === x.k); return b ? `<div class="dn"><button class="tt" data-ck="${h(x.el)}"><b>${h(b.n)}: ${h(e.name)}</b><span class="mut">Ảnh ngày ${E.vn(d, false)} cho thấy đã tháo</span></button>${x.nd ? `<p>${h(x.nd)}</p>` : ""}${hinh(f, x.anh || [])}<div class="nut"><button class="pri" data-td="${i}">Đã tháo</button><button data-tb="${i}">Chưa tháo</button></div></div>` : ""; }).join("");
    if (!o) o = `<p class="empty">${F.length ? "Không còn mục nào chờ duyệt." : "Chưa có ảnh hiện trường. Bỏ ảnh vào thư mục ẢNH TIẾN ĐỘ 3D trên Drive, Claude đọc lúc 8 giờ và 10 giờ sáng rồi gửi đề nghị về đây."}</p>`;
    if (hong.length) o += `<p class="lg">Không đọc được: ${h(hong.join(", "))}</p>`;
    if (da.length) o += `<div class="gh">Đang theo ảnh đã duyệt (${da.length})</div>` + da.map(t => `<div class="dn"><button class="tt" data-cc="${t.code}"><b>${h(t.label)}</b><span class="mut">${E.pct(t.p)}, duyệt theo ảnh ${E.vn(t.anh.d, false)}. File ghi ${E.pct(t.pf)}, khi file ghi số mới thì theo file</span></button><div class="nut"><button data-hd="${t.code}">Bỏ, theo file</button></div></div>`).join("");
    for (const f of F.slice(0, 14)) { const I = f.anh.map((a, i) => i).filter(i => f.anh[i].co); o += `<div class="gh">Ảnh ngày ${E.vn(A.day(f.ngay))} (${I.length})</div><div class="dn">${hinh(f, I)}${(f.ghi || []).map(g => `<p>${h(g)}</p>`).join("")}</div>`; }
    L.innerHTML = o; bind(L); const on = (k, fn) => L.querySelectorAll(`[data-${k}]`).forEach(b => b.onclick = () => fn(b.dataset[k], b));
    on("ch", i => { const { m } = c.muc[i]; chon(m.ma, m.el); }); on("ck", chonKhoi); on("cc", k => chon(k));
    on("dy", (i, b) => { const { m, t, d } = c.muc[i], v = b.closest(".dn").querySelector("input").value, p = +v / 100; if (v === "" || !(p >= 0 && p <= 1)) return toast("Anh nhập phần trăm từ 0 đến 100"); ghi(q => { q.duyet = [...q.duyet.filter(a => !(a.ma === m.ma && a.d === d)), { ma: m.ma, d, p, file: t.pf, luc: new Date().toISOString() }]; }, `Đã duyệt ${t.code}: ${E.pct(p)}`); });
    on("bo", i => { const { m, d } = c.muc[i]; ghi(q => { q.duyet = [...q.duyet, { ma: m.ma, d, bo: 1 }]; }, "Đã bỏ qua đề nghị này"); });
    on("td", i => { const { x, d } = c.thao[i]; ghi(q => { q.xn = [...q.xn.filter(a => !(a.el === x.el && a.k === x.k)), { el: x.el, k: x.k, d, uoc: x.uoc ? 1 : 0, nd: "Ảnh hiện trường " + E.vn(d) }]; }, "Đã ghi nhận tháo"); });
    on("tb", i => { const { x, d } = c.thao[i]; ghi(q => { q.duyet = [...q.duyet, { xn: x.el + "|" + x.k, d, bo: 1 }]; }, "Đã giữ nguyên, chưa tháo"); });
    on("hd", k => ghi(q => { q.duyet = q.duyet.map(a => a.ma === k && a.p != null ? { ma: k, d: a.d, bo: 1 } : a); }, `${k} trở lại theo file tiến độ`));
  }
  return { nap, dem, left, khoi, bind, cho };
};
