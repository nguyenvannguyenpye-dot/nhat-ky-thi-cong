(async function () {
  const E = window.Engine, $ = id => document.getElementById(id), h = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const COL = { done: "#23a05a", doing: "#2f7fd0", risk: "#ec8a1c", late: "#cf3f30", todo: "#9aa7b4" }, LVC = { 3: COL.late, 2: COL.risk, 1: "#8295a9" };
  const KIND = { tre: "Chậm hạn", trinhtu: "Sai trình tự", matbang: "Chồng mặt bằng", nhatky: "Lệch nhật ký", nguyco: "Nguy cơ", kehoach: "Kế hoạch", anh: "Số đo và file", nhanluc: "Nhân lực" };
  let toastT; const toast = (t, ms) => { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove("on"), ms || 3500); };
  const S = { phu: [], nk: {}, tasks: [], hist: [], diaries: [], now: E.today(), d: E.today(), mode: "tt", tab: "A", side: null, page: "td", quiet: false, vl: true, rt: "td", kind: null, q: "", sel: null, code: null, src: null };
  const NGAM = /[?&]ngam=1/.test(location.search);   // cửa sổ ngầm chỉ để trả lời Claude: không vẽ 3D, không ghi gì
  let model, V, HM, HS, G, TR, AN, SU, KU, CC, CX, by = new Map(), elOf = new Map();

  const { model: M, sua: SUA, seed, list: MODELS, site: SITE } = await PC.model(); model = M; S.sua = SUA || { nk: [], dung: [], da: [] };
  if (!model) {
    const D = $("dlg"); D.innerHTML = '<h2>Chọn file mô hình 3D</h2><p>Mô hình của công trình là một file riêng, tên dạng <b>HM08.model.json</b>. Tải file đó về thư mục Tải xuống rồi bấm Tìm lại, hoặc bấm Chọn file.</p><p id="mE" role="alert" style="color:var(--late)"></p><div class="end"><button id="mR">Tìm lại</button><button class="pri" id="mP">Chọn file</button></div>';
    $("mR").onclick = () => location.reload(); $("mP").onclick = async () => { const r = await PC.pickModel(); if (r && r.ok) PC.nav(r.code); else if (r) $("mE").textContent = r.err; }; D.addEventListener("cancel", e => e.preventDefault()); D.showModal(); window.TD3D = { empty: true }; return;
  }
  $("prj").textContent = model.name; $("ten").textContent = "Tiến độ 3D – " + model.code; $("bSite").hidden = !SITE; $("bSite").onclick = () => PC.nav(null);
  if (MODELS.length > 1) { const m = $("selM"); m.hidden = false; $("prj").hidden = true; m.innerHTML = MODELS.map(x => `<option value="${h(x.code)}"${x.code === model.code ? " selected" : ""}>${h(x.name)}</option>`).join(""); m.onchange = () => PC.nav(m.value); }
  document.title = "Tiến độ 3D – " + model.code;
  const ghepMa = () => { elOf = new Map(); for (const e of model.elements) for (const c of [...e.stages, ...(e.finish || [])]) if (!elOf.has(c)) elOf.set(c, e.id); }; ghepMa();
  HM = model.hm || model.code; const flat = !model.elements.length; $("no3d").hidden = !flat; if (flat) document.body.classList.add("flat");
  G = window.Gantt({ host: $("gantt"), E, COL, onSel: c => S.page === "ct" ? selTask(c, true) : selTask(c, true, null, $("right").hidden), onOpen: c => { selTask(c, true); }, onDay: d => { stop(); setDay(d); } });
  V = flat || NGAM ? Object.fromEntries("nhip vatLieu xemBuoc chiTiet buoc draw render home set mode levels ghost boom select hot focus pick zoom keo pins capNhat phan caoDo caoDoHien diem veDo tay tayBat tayT pxM diBo dangDi dangCo chup".split(" ").map(k => [k, () => null])) : window.View3D($("cv"), model, { troi: true, vatLieu: true });
  HS = window.HoSoUI({ S, model, HM, act: (t, d) => act(t, d), elName: id => { const e = model.elements.find(x => x.id === id); return e ? e.name + (e.level && !e.name.toLowerCase().includes(e.level.toLowerCase()) ? ", " + e.level.toLowerCase() : "") : id; }, toast, selTask: (c, f, rt) => { S.rt = rt || "hs"; selTask(c, f); }, selHm, recalc: () => { compute(); paint(); }, refresh: () => { S.pt = window.PhanTich.make({ tasks: S.tasks, now: S.now, hist: S.hist, diaries: S.diaries, db: HS.db }); HS.compute(); paint3d(); paintLeft(); if (S.code) paintRight(); paintPage(); } });
  AN = window.AnhUI({ S, model, HM, HS, elName: id => { const e = model.elements.find(x => x.id === id); return e ? e.name : id; }, toast, chon: (c, el) => selTask(c, true, el), chonKhoi: id => { selEl(id); V.focus(id); }, xong: () => { theoAnh(); compute(); paint(); } });
  TR = window.Trang({ S, model, HM, COL, act: (t, d) => act(t, d), HS, toast, go: { task: c => { setPage("td"); selTask(c, true); }, db: () => { setPage("td"); selDb(); }, al: i => { setPage("td"); side("A", true); $("list").querySelector(`[data-i="${i}"]`).click(); }, ds: k => { setPage("td"); side(k, true); }, loc: k => { setDay(S.now); $("gQ").value = ""; $("gS").value = k; G.filter("", k); setPage("ct"); } } });

  SU = window.SuaUI({ S, model, HM, HS, V, toast, ap: apSua, elState, hien: () => paintRight(), dong: () => clear() }); SU.khiTat(() => suaMode(false)); S.nhipO = (e, d) => nhipO(e, d, "tt");
  S.moKhoi = (id, k) => { const e = model.elements.find(x => x.id === id); if (!e) return; if (S.lv && !S.lv.has(e.level)) setLv(null); selEl(id); S.phan = k || null; S.phanEl = id; V.focus(id); paintRight(); };
  CC = S.cc = window.CongCu3D({ S, model, HM, HS, V, toast, setMode: m => setMode(m), setDay: d => setDay(d), setLv: l => setLv(l), tatSua: () => suaMode(false), thoiXem: () => xem(null), tatTach: () => { stop(); if ($("bX").getAttribute("aria-pressed") === "true") $("bX").click(); } }); S.moc = CC.moc; S.boChon = () => clear();
  CX = flat || NGAM ? { dat() {}, bam() {}, k: () => null, dong: () => false } : window.CheDoUI({ S, model, HM, V, CC, toast, setMode: m => setMode(m), suaMode: b => suaMode(b), stop: () => stop(), tatTach: () => { xem(null); if ($("bX").getAttribute("aria-pressed") === "true") $("bX").click(); }, moSua: (e, c) => { suaMode(true); S.dc = { el: e.id, pt: c.pt, manh: c.manh, nhip: null }; const p = window.Sua.phan(e, model.grid).find(q => q.i.includes(c.manh)); S.moKhoi(e.id, p && p.k); } });
  KU = window.KhoiLuongUI({ S, model, HM, HS, toast, veLai: () => { paintPage(); if (S.code) paintRight(); }, moMa: c => { setPage("td"); S.rt = "kl"; selTask(c, true); } });
  // khối vừa sửa: thay trong danh sách đang dùng (giữ nguyên mảng vì nhiều nơi cùng trỏ tới), vẽ lại đúng khối đó rồi tính lại số
  function apSua(r) {
    xem(null); const M = new Map(r.doi.map(e => [e.id, e])), X = new Set(r.xoa); S.sua = r.sua; for (let i = model.elements.length - 1; i >= 0; i--) { const id = model.elements[i].id; if (X.has(id)) model.elements.splice(i, 1); else if (M.has(id)) { model.elements[i] = M.get(id); M.delete(id); } } model.elements.push(...M.values());
    window.Nhip.gan(model, S.tasks, E.nfc); ghepMa(); if (r.doi.length || r.xoa.length) V.capNhat(r.doi, r.xoa); if (S.sel && X.has(S.sel)) { S.sel = S.code = null; S.phan = null; V.select(null); G.select(null); } else if (S.sel) V.select(model.elements.some(e => e.id === S.sel) ? S.sel : null); compute(); paint(); if (S.sm) paintRight();
  }
  function suaMode(b) { if (b) CC.thoi(); if (b && flat) return toast("Hạng mục này chưa có mô hình 3D"); if (b && S.mode !== "tt") setMode("tt"); xem(null); SU.bat(b); document.body.classList.toggle("sua", b); $("bSua").setAttribute("aria-pressed", b); S.quiet = false; if (b && S.d > S.now) setDay(S.now); if (S.sm || S.code) paintRight(); else $("right").hidden = true; }
  $("bSua").onclick = () => S.curve && suaMode(!S.sm);

  // ---------- nạp dữ liệu ----------
  function mergeHist(list) { const m = new Map(); for (const x of list) if (x && x.d) m.set(x.d, { d: x.d, pct: Object.assign({}, (m.get(x.d) || {}).pct, x.pct) }); return [...m.values()].sort((a, b) => a.d - b.d); }
  // Mô hình bản cũ không có số liệu từng bước: nói rõ thay vì lặng lẽ không vẽ cốp pha, cốt thép
  const cu = model.elements.length > 0 && !model.elements.some(e => e.buoc);
  const baoCu = () => { if (cu) toast(`File mô hình ${model.code} đang dùng là bản cũ, chưa có cốp pha, cốt thép. Tải file ${model.code}.model.json mới rồi vào Nguồn dữ liệu, bấm Thêm hoặc đổi file.`, 12000); };
  async function load(quiet) {
    const truoc = S.tasks; let quaOs = false, td = null, err = null, tasks = null, date = null, holidays = []; S.now = E.today();
    try { td = await PC.td(); if (td) { const wb = Xlsx.load(td.data), ws = Xlsx.sheet(wb, /^Tiến độ/i); if (!ws) throw new Error('File không có sheet "Tiến độ"'); tasks = E.parseSchedule(ws.rows()).tasks; date = Math.min(E.toDay(td.date), S.now); const nn = Xlsx.sheet(wb, /^Ngày nghỉ/i); if (nn) holidays = nn.rows().map(r => E.toDay(r[0])).filter(Boolean); if (!tasks.some(t => t.hm === HM)) { tasks = null; if (!(seed && seed.giaDinh)) td = await PC.os(); else td = null; if (td) { quaOs = true; tasks = E.parseOS(Xlsx.sheet(Xlsx.load(td.data), /^03/).rows()); date = Math.min(E.toDay(td.date), S.now); } if (!tasks || !tasks.some(t => t.hm === HM)) { if (seed) tasks = null; else throw new Error("File không có công tác " + HM); }; } } }
    catch (e) { if (quiet) throw e; err = "Chưa đọc được file tiến độ: " + e.message; tasks = null; }
    const seedDay = seed ? E.toDay(seed.date) : null;
    if (seed && (!tasks || (!td.picked && date < seedDay))) { const m = new Map((tasks || []).map(t => [t.code, t])); if (!tasks || seed.tasks.length) { tasks = JSON.parse(JSON.stringify(seed.tasks)); date = seedDay; holidays = (seed.holidays || []).map(E.toDay); S.src = { seed: true, old: m.size && td ? td.name : null, gd: !!seed.giaDinh }; } } else S.src = { name: td && td.name, os: quaOs };
    if (!tasks) { $("list").innerHTML = '<p class="empty">' + h(err || "Chưa thấy file tiến độ. Bấm “Nguồn dữ liệu” để chọn.") + "</p>"; return; }
    // tỷ trọng theo cột "Tổng thời gian" của bảng giám sát, giống báo cáo tuần
    let os = null; try { const f = await PC.os(); if (f) { os = E.parseOS(Xlsx.sheet(Xlsx.load(f.data), /^03/).rows()); const d = Math.min(E.toDay(f.date), S.now); if (!quaOs && !S.src.gd && (S.src.seed ? d > date : td && f.ms > td.ms) && E.theoOs(tasks, os)) { date = Math.max(date, d); if (S.src.seed) S.src = { name: f.name }; else S.src.name += ", " + f.name; } } } catch (e) { /* không đọc được thì lấy tỷ trọng kèm mô hình */ } E.setW(tasks, (!S.src.gd && os) || (seed && seed.tasks));
    const own = (await PC.get("lich-su")) || [], snap = { d: date, pct: Object.fromEntries(tasks.map(t => [t.code, t.p])) };
    S.hist = mergeHist([...((seed && seed.history) || []).map(x => ({ d: E.toDay(x.date), pct: x.pct })), ...own, snap]);
    if (!S.src.seed) await PC.set("lich-su", mergeHist([...own, snap]));
    S.tasks = E.addRules(tasks.filter(t => t.hm === HM), model.rules); by = new Map(S.tasks.map(t => [t.code, t])); window.Nhip.gan(model, S.tasks, E.nfc); ghepMa(); S.date = date; S.holidays = holidays; S.err = err; const nhom = new Map(); if (model.elements.length) for (const t of tasks) if (t.hm !== HM) (nhom.get(t.hm) || nhom.set(t.hm, []).get(t.hm)).push(t); S.phu = S.src.os ? [] : [...nhom].slice(0, 2).map(([hm, L]) => ({ hm, tasks: L }));
    await loadNk(); await HS.load(); await KU.nap(); if (!flat) { await CC.nap(); napTang(); } await TR.BC.nap(); S.hist0 = S.hist; await AN.nap(); theoAnh(); compute(); if (!quiet) S.d = S.now; paint(); if (err) toast(err, 7000); else if (!quiet) baoCu(); return truoc.length ? E.doiPct(truoc, S.tasks) : null;
  }
  async function loadNk() {
    const cache = (await PC.get("nhat-ky")) || {}, L = await PC.nkList().catch(() => ({ files: [] })), out = {}, by2 = new Map();
    for (const x of (seed && seed.diaries) || []) by2.set(x.d, x);
    S.nk = { dir: L.dir, mat: L.mat, drive: L.driveMat, coDrive: L.coDrive, la: L.la || [], loi: [] };
    // thư mục đã chọn đang mất (rút USB, đổi tên): giữ số đã đọc lần trước, không để báo cáo trống
    const mat = L.mat || L.driveMat; if (mat) for (const x of Object.values(cache)) if (x.d) by2.set(x.d, Object.assign({}, x, { file: null }));
    for (const f of L.files.slice(0, 400)) { const k = f.name + "|" + f.mtime + "|3"; try { const x = out[k] = cache[k] || E.parseDiary(Xlsx.load(await PC.nkRead(f.name))[0].rows()); x.file = f.name; x.mt = f.mtime; x.d = E.toDay(f.iso); by2.set(x.d, x); } catch (e) { S.nk.loi.push(f.name); } }
    S.diaries = [...by2.values()].sort((a, b) => b.d - a.d); if (L.files.length) await PC.set("nhat-ky", mat ? Object.assign({}, cache, out) : out);
  }
  // chỉ đọc lại nhật ký, giữ nguyên ngày và trang đang xem
  S.napNk = async () => { if (!S.curve) return; const n = S.diaries.length; await loadNk(); compute(); paint(); return S.diaries.length - n; };
  // kế hoạch ván khuôn dầm sàn bắt đầu khi cột bên dưới chưa đổ xong: không đủ chỗ dựng giáo
  function chongNgay() { const da = new Set(); for (const e of model.elements) for (const b of e.buoc || []) { const k = b.doi + b.c, c = by.get(b.doi), s = by.get(b.c); if (!b.doi || b.k !== "giao" || da.has(k) || !c || !s) continue; da.add(k); if (s.start > c.end) continue; S.alerts.push({ lv: 1, kind: "kehoach", code: s.code, title: "Kế hoạch chồng ngày: " + s.label, text: `${s.code} bắt đầu ${E.vn(s.start)}, trong khi ${c.code} "${c.label}" đổ xong ${E.vn(c.end)}. Cột đổ sau 24 giờ mới tháo cốp pha rồi mới dựng giáo, nên sớm nhất là ${E.vn(c.end + 1)}.${s.p >= .9995 ? " Công tác này đã làm xong, chỉ cần sửa lại ngày trong file." : ""}`, codes: [c.code], n: 0 }); } }
  // % trong file ghi bước sau chạy trước bước phải xong trước nó (thép trước ván khuôn...), mô hình giữ đúng trình tự nên phải nói rõ vì sao hình khác số
  function saiBuoc() { const N = {}; for (const e of model.elements) for (const [b, a, c] of S.B.tt.vuot(e, S.now)) { const t = by.get(b.c), i = e.buoc.indexOf(b), tr = e.buoc.slice(0, i).reverse().find(x => !x.sau && x.k !== "lap"); if (!t || !tr || tr.c === b.c || t.p >= .9995 || a - c < .05 || N[b.c]) continue; N[b.c] = 1; S.alerts.push({ lv: 2, kind: "trinhtu", code: t.code, title: "Sai trình tự: " + t.label, text: `${e.name}: file ghi bước "${b.n}" đạt ${E.pct(a)}, nhưng bước phải làm trước là "${tr.n}" mới cho phép tới ${E.pct(c)}. Mô hình 3D chỉ hiện phần đúng trình tự, số % trong file giữ nguyên.`, codes: [tr.c], n: 0 }); } }
  // số % đã duyệt từ ảnh hiện trường thay cho số trong file, tới khi file ghi số mới
  function theoAnh() { S.hist = window.Anh.ap(S.tasks, S.hist0, HS.db.anh); }
  // file ghi sàn đã đổ mà cột bên dưới chưa đủ 100%: mô hình coi cột đỡ sàn là xong, phải báo để kiểm tra lại số
  function cotThieu() { for (const e of model.elements) { const s = by.get(e.xk); if (!s || !(s.p > 0)) continue; const L = e.stages.map(c => by.get(c)).filter(t => t && t.p < .9995); if (!L.length) continue; S.alerts.push({ lv: 1, kind: "trinhtu", code: L[0].code, title: "Sàn đã đổ, cột chưa đủ 100%: " + e.name, text: `${s.code} "${s.label}" đã đạt ${E.pct(s.p)}, còn ${L.map(t => `${t.code} mới ${E.pct(t.p)}`).join(", ")}. Mô hình coi các cột đỡ sàn là đã đổ, đã tháo cốp pha${e.pv ? "; phần còn lại là đoạn cột phía trên sàn" : ". Kiểm tra lại số % của cột trong file"}.`, codes: [s.code], n: 0 }); } }
  const tuongCua = c => model.elements.filter(e => e.nhip && e.stages.includes(c));
  // so khối lượng đo được (ảnh đã duyệt, số nhập trên 3D) với % trong file, lệch quá 5% thì báo
  function soDo() {
    for (const t of S.tasks) {
      const x = window.Sua.tong(model, t.code, S.now, S.DD), k = x && window.Sua.soSanh(x, t.p), tuong = x && tuongCua(t.code).length > 0; if (!x || k === "khop" || (k === "thieu" && !tuong)) continue;
      const tay = S.sua.nk.some(o => o.t === "kl" && !o.bo && model.elements.some(e => (e.id === o.el || e.tach === o.el) && (e.buoc || []).some(b => b.c === t.code && (o.nh ? b.k === "xay" : b.k === o.k)))), ng = tay ? "số đo trên 3D" : "ảnh", cho = tuong ? "nhịp" : "khối", a = E.pct(x.lo), b = E.pct(x.hi);
      const nd = { cao: `File ghi ${E.pct(t.p)}, ${ng} cho thấy nhiều nhất ${b}${x.nc ? ` kể cả ${x.nc} ${cho} chưa đo đều xong` : ""}. Số trong file cao hơn thực tế.`, thap: `File ghi ${E.pct(t.p)}, ${ng} cho thấy đã làm ít nhất ${a}. Số trong file thấp hơn thực tế.`, thieu: `File ghi ${E.pct(t.p)}, ${ng} mới thấy ${a}. Phần chênh đang tạm đặt ở ${x.nc} nhịp chưa đo, tô mờ trên mô hình. Cần chụp thêm hoặc nhập các nhịp này để biết số đúng.` }[k];
      S.alerts.push({ lv: k === "thieu" ? 1 : 2, kind: "anh", code: t.code, title: (k === "thieu" ? "Chưa đo đủ: " : tay ? "Số đo trên 3D và file lệch nhau: " : "Ảnh và file lệch nhau: ") + t.label, text: nd, codes: [], n: 0 });
    }
  }
  // tường chỉ xây được khi đã tháo giáo của tầng đó. Ảnh cho thấy xây rồi thì vẫn hiện, chỉ báo
  function chuaGiao() { for (const e of model.elements) { const g = e.giao && model.elements.find(x => x.id === e.giao), t = by.get(e.stages[0]), b = g && (g.buoc || []).find(x => x.k === "thao"), s = b && by.get(b.sau); if (!t || !s || t.p >= .9995 || S.B.tt.state(g, S.now).thao >= 1) continue; if (t.p > 0) S.alerts.push({ lv: 2, kind: "trinhtu", code: t.code, title: "Xây tường khi giáo chưa tháo: " + t.label, text: `File ghi ${t.code} đạt ${E.pct(t.p)}, nhưng chưa xác nhận tháo giáo ${g.name.toLowerCase()}. Kiểm tra lại, đã tháo thì bấm xác nhận ở mục Các bước của khối đó.`, codes: [s.code], n: 0 }); else { const u = by.get((g.buoc.find(x => x.k === "thaoch") || {}).tang), som = Math.max(s.end + b.ngay, u ? u.end : 0) + 1; if (t.start < som) S.alerts.push({ lv: 1, kind: "kehoach", code: t.code, title: "Kế hoạch xây tường quá sớm: " + t.label, text: `${t.code} bắt đầu ${E.vn(t.start)}. Muốn xây phải tháo ván khuôn, giáo ${g.name.toLowerCase()} trước: ${s.code} đổ xong ${E.vn(s.end)}, chờ ${b.ngay} ngày${u ? `, và ${u.code} "${u.label}" phải đổ xong (kế hoạch ${E.vn(u.end)})` : ""}. Sớm nhất là ${E.vn(som)}, hoặc sớm hơn nếu có kết quả nén mẫu đạt.`, codes: [s.code], n: 0 }); } } }
  // hình của từng nhịp tường tại một ngày: thực tế theo ảnh và file, kế hoạch theo ngày
  function nhipO(e, d, m) { const c = e.stages[0], p = c && by.has(c) ? x => fB[m](c, x) : m === "kh" ? x => S.B.kh.state(e, x).xay || 0 : () => 0; return window.Nhip.tinh(e, p, d, m === "tt" ? { now: S.now, do: S.nh } : null); }
  function compute() {
    if (S.tasks.length && S.tasks[0].tam && !document.querySelector("#pm")) { const K = S.tasks.map(t => window.phanViec(t).k), i = document.createElement("span"); i.id = "pm"; const mong = K.includes("mong") && K.every(k => k === "mong" || k === "cb"), n = S.tasks.filter(t => t.trong && t.end <= S.now).length; i.textContent = [mong && "Mới có tiến độ phần móng", n && `${n} công tác qua hạn chưa ghi %`].filter(Boolean).join(" · "); if (i.textContent) document.querySelector("nav").appendChild(i); }
    HS.linkNk();
    S.F = E.forecast(S.tasks, S.now); S.fl = E.floats(S.tasks, S.now); S.fin = E.finishOf(S.tasks, S.F); S.planFin = Math.max(...S.tasks.map(t => t.end));
    S.DD = window.Sua.doDac(model, S.sua.nk, HS.db.anh); S.nh = S.DD.nh; S.d0 = Math.min(...S.tasks.map(t => t.start)) - 2; S.d1 = Math.max(S.fin, S.planFin, ...model.elements.flatMap(e => (e.buoc || []).filter(b => b.kh && !b.c && by.has(b.kh.sau)).map(b => by.get(b.kh.sau).end + b.kh.ngay + b.kh.dai))) + 4; S.B = { tt: Buoc.make(fB.tt, S.d0, S.d1, { xn: S.DD.xn, dat: S.DD.co ? S.DD.dat : null, now: S.now }), kh: Buoc.make(fB.kh, S.d0, S.d1) };
    const r = E.detect({ tasks: S.tasks, now: S.now, F: S.F, fl: S.fl, diaries: S.diaries, space: model.space, holidays: S.holidays }); S.alerts = r.alerts; chongNgay(); saiBuoc(); cotThieu(); soDo(); chuaGiao(); S.seen = r.seen; HS.compute();
    S.pt = window.PhanTich.make({ tasks: S.tasks, now: S.now, hist: S.hist, diaries: S.diaries, db: HS.db }); for (const x of S.phu) { x.F = E.forecast(x.tasks, S.now); x.pt = window.PhanTich.make({ tasks: x.tasks, now: S.now, hist: S.hist, diaries: S.diaries, db: null }); }
    S.curve = [];
    for (let d = S.d0; d <= S.d1; d++) S.curve.push([d, E.overall(S.tasks, t => E.planAt(t, d)), E.overall(S.tasks, t => act(t, d))]);
  }
  const act = (t, d) => E.actualAt(t, d, S.hist, S.now, S.F);
  // các bước thi công: đổi % của mã công tác sang % của từng bước
  const fB = { tt: (c, d) => by.has(c) ? act(by.get(c), d) : 0, kh: (c, d) => by.has(c) ? E.planAt(by.get(c), d) : 0 }, buocNay = m => { const q = new Map(), d = S.d; return { state: e => { if (!q.has(e.id)) q.set(e.id, S.B[m].state(e, d)); return q.get(e.id); }, f: c => fB[m](c, d) }; };
  function elState(e, d, mode) {
    if (!e.stages.length && !(e.finish || []).length) { const L = (e.buoc || []).filter(b => !("sau" in b)), q = mode === "kh" && L.length ? S.B.kh.state(e, d) : null, p = q ? L.reduce((a, b) => a + q[b.k], 0) / L.length : e.nhip ? nhipO(e, d, mode).v / window.Nhip.so(e).T : 0; return { k: p >= .9995 && q ? "done" : p > 0 ? "doing" : "todo", p }; } const L = [...e.stages, ...(e.finish || [])].map(c => by.get(c)).filter(Boolean), core = (e.stages.length ? e.stages : e.finish || []).map(c => by.get(c)).filter(Boolean), f0 = mode === "kh" ? E.planAt : act, xk = mode !== "kh" && e.xk && by.has(e.xk) && act(by.get(e.xk), d) > 0, [v0, v1] = e.pv || [0, 1], f = (t, d) => !e.stages.includes(t.code) ? f0(t, d) : xk ? 1 : Math.max(0, Math.min(1, (f0(t, d) - v0) / (v1 - v0)));   // pv: khối chỉ ứng với một đoạn % của mã; xk: sàn trên đã đổ thì cột coi như xong
    let a = 0, b = 0; for (const t of core) { a += t.w * f(t, d); b += t.w; } const p = b ? a / b : 0; if (mode === "kh") return { k: p >= .9995 ? "done" : p > 0 ? "doing" : "todo", p };
    if (S.hsv) return { k: p > 0 ? HS.color(e, L.map(t => ({ t, p: f(t, d) })), d) : "todo", p }; const ks = L.map(t => E.status(t, f(t, d), d).k), k = ks.includes("late") ? "late" : ks.includes("risk") ? "risk" : ks.every(x => x === "done") ? "done" : ks.includes("doing") || ks.includes("done") ? "doing" : "todo"; return { k, p };
  }

  // ---------- vẽ ----------
  function paint3d() { const bq = { tt: buocNay("tt"), kh: buocNay("kh") }; V.buoc(bq); for (const e of model.elements) for (const m of ["tt", "kh"]) { const n = e.nhip ? nhipO(e, S.d, m) : null; if (n) V.nhip(m, e.id, n); V.set(m, e.id, Object.assign(elState(e, S.d, m), { nv: n ? n.v : 0, b: !!e.buoc && Object.values(bq[m].state(e)).some(x => x > 0) })); } V.pins(HS.X.pins(S.d)); V.draw(); }
  const p1 = x => (x * 100).toFixed(1).replace(".", ",") + "%";
  function paintTop() {
    const tt = E.overall(S.tasks, t => t.p), kh = E.overall(S.tasks, t => E.planAt(t, S.now)), late = S.fin - S.planFin; $("kTT").textContent = p1(tt); $("kKH").textContent = p1(kh); $("kKX").textContent = E.vn(S.planFin);
    $("bDB").onclick = selDb; $("kDB").innerHTML = E.vn(S.fin) + (late > 0 ? `<small>+${late} ngày</small>` : ""); $("bDB").classList.toggle("kip", late <= 0); const old = S.now - S.date;
    $("src").textContent = S.src.gd ? "Tiến độ giả định, chưa có kế hoạch chính thức" : `Số liệu ngày ${E.vn(S.date)}` + (S.src.seed ? " (kèm sẵn trong phần mềm)" : "") + (old > 1 ? ` · đã ${old} ngày chưa cập nhật` : "") + (S.diaries[0] ? ` · nhật ký tới ${E.vn(S.diaries[0].d, false)}` : ""); $("src").title = S.src.name || "";
  }
  function paintDate() {
    const c = S.curve[S.d - S.d0];
    $("rg").value = S.d; $("rg").style.setProperty("--v", (S.d - S.d0) / (S.d1 - S.d0) * 100 + "%"); $("rg").setAttribute("aria-valuetext", E.vn(S.d)); if (document.activeElement !== $("dP")) $("dP").value = E.iso(S.d);
    $("tgL").textContent = S.mode === "kh" ? `Kế hoạch ${p1(c[1])}` : `${S.d > S.now ? "Dự báo" : S.hist[0] && S.d < S.hist[0].d ? "Tạm tính theo kế hoạch" : "Thực tế"} ${p1(c[2])}`; $("tgR").textContent = `Kế hoạch ${p1(c[1])}`; $("tgR").hidden = $("split").hidden = S.mode !== "ss";
  }
  function setDay(d) { S.d = Math.max(S.d0, Math.min(S.d1, Math.round(d))); paintDate(); G.day(S.d, true); paint3d(); if (S.sel && !drag) paintRight(); }
  function paintLeft() {
    $("nA").textContent = S.alerts.length ? "(" + S.alerts.length + ")" : ""; { const n = AN.dem(); $("nP").textContent = n ? "(" + n + ")" : ""; } for (const [b, k] of [["tA", "A"], ["tT", "T"], ["tH", "H"], ["tP", "P"]]) $(b).setAttribute("aria-expanded", S.side === k); $("nH").textContent = HS.count() ? "(" + HS.count() + ")" : ""; const F = $("flt"), L = $("list"); if (S.tab === "H") return HS.left(F, L); if (S.tab === "P") return AN.left(F, L);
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
  function selTask(c, focus, idKhoi, im) { S.quiet = !!im; G.select(c, true); if (typeof idKhoi !== "string") idKhoi = null; const id = idKhoi || elOf.get(c);   // một mã có thể thuộc nhiều khối: chạm khối nào thì mở đúng khối đó
    if (id !== S.sel) { xem(null); if (focus) S.pt3 = null; } S.code = c; S.sel = id || "?"; V.select(id || null); if (id && focus) { if (S.lv && !S.lv.has(model.elements.find(e => e.id === id).level)) setLv(null); V.focus(id); } paintRight(); if (S.tab === "T") $("list").querySelectorAll(".it").forEach(b => b.classList.toggle("on", b.dataset.c === c)); }
  function selEl(id, pt) { if (pt) S.pt3 = pt; const e = model.elements.find(x => x.id === id), L = [...e.stages, ...(e.finish || [])].map(c => by.get(c)).filter(Boolean), t = L.find(t => E.status(t, act(t, S.d), S.d).k === "late") || L.find(t => act(t, S.d) < .9995) || L[L.length - 1]; if (t) selTask(t.code, false, id); else { xem(null); S.quiet = false; G.select(null); S.code = "@el"; S.sel = id; V.select(id); paintRight(); } }
  function selHm() { xem(null); S.quiet = false; G.select(null); S.code = S.sel = "@"; V.select(null); paintRight(); if (S.tab === "H") paintLeft(); }
  function selDb() { xem(null); S.quiet = false; G.select(null); S.code = S.sel = "@db"; V.select(null); paintRight(); }
  function clear() { xem(null); S.sel = S.code = null; S.al = -1; S.phan = null; V.select(null); G.select(null); nutCk(); if (S.sm) paintRight(); else $("right").hidden = true; paintLeft(); }
  // ---------- xem từng bước ----------
  function xem(i, moi) {
    const box = $("xb"); if (i == null) { if (!box.hidden) { box.hidden = true; document.body.classList.remove("xem"); V.xemBuoc(null); S.xi = null; } return; }
    const e = model.elements.find(x => x.id === S.sel); if (!e || !e.buoc) return; const n = e.buoc.length; i = Math.max(0, Math.min(n - 1, i)); if (S.mode === "ss") setMode("tt"); if (!V.xemBuoc(e.id, i, moi ? S.pt3 : null)) return; S.xi = i; box.hidden = false; document.body.classList.add("xem");
    box.innerHTML = `<button data-x="${i - 1}"${i ? "" : " disabled"} aria-label="Bước trước">‹</button><div><b>Bước ${i + 1}/${n}: ${h(e.buoc[i].n)}</b><span>Cốp pha, giáo, mái đào là minh họa, không dùng để thi công</span></div><button data-x="${i + 1}"${i < n - 1 ? "" : " disabled"} aria-label="Bước sau">›</button><button data-x="">Thoát</button>`;
    box.querySelectorAll("button").forEach(b => b.onclick = () => { xem(b.dataset.x === "" ? null : +b.dataset.x); if (S.rt === "bu") paintRight(); });
  }
  function buocBody(e) {
    const q = S.B.tt.state(e, S.d), dg = Buoc.dang(e, q), xn = S.DD.xn; return `<h3>Trình tự thi công (${E.vn(S.d, false)})</h3>` + e.buoc.map((b, i) => { const p = q[b.k], [x, y] = S.B.tt.ngay(b, e), k = p >= .9995 ? "done" : p > 0 ? "doing" : "todo"; return `<button class="st${S.xi === i ? " on" : ""}" data-b="${i}" style="--c:${COL[k]}"><span class="n"><b>${i + 1}. ${h(b.n)}</b><i style="color:${COL[k]}">${k === "done" ? "Xong" : k === "doing" ? E.pct(p) : "Chưa"}</i></span><span class="mut">${S.B.tt.chuaXn(e, b) ? "Chờ xác nhận" : x == null ? "Chưa có ngày" : x === y || y == null ? E.vn(x, false) : `${E.vn(x, false)} đến ${E.vn(y, false)}`} · ${b.sau ? `sau ${b.sau} ${b.ngay} ngày` : b.c || `chưa có mã${b.kh ? `, kế hoạch tạm xếp sau ${b.kh.sau}` : ""}`}${i === dg && k === "doing" ? " · đang làm" : ""}</span></button>${S.B.tt.canXn(e, b) && (p > 0 || S.B.tt.chuaXn(e, b)) ? thaoNut(e, b, xn(e.id, b.k), p) : ""}`; }).join("") + '<p class="mut">Bấm vào một bước để xem trên mô hình. Nhiều bước chung một mã thì ngày được chia theo trình tự, là ước tính.</p>';
  }
  // ván khuôn, giáo dầm sàn không tự tháo theo số ngày: chỉ tháo khi có xác nhận
  const thaoNut = (e, b, c, p) => c ? `<div class="xnt">Đã xác nhận tháo ${c.uoc ? "trước ngày" : "từ"} ${E.vn(c.d)}${c.nd ? ". " + h(c.nd) : ""} <button class="lk" data-hx="${b.k}">Bỏ xác nhận</button></div>` : p > 0 ? "" : `<div class="xnt cho">Chưa xác nhận tháo nên mô hình vẫn giữ nguyên. <button class="lk" data-tx="${b.k}">Đã tháo từ ${E.vn(Math.min(S.d, S.now), false)}</button></div>`;
  async function xnThao(e, k, huy) { const A = HS.db.anh, cu = A.xn, el = e.tach || e.id; A.xn = [...A.xn.filter(x => !(x.el === el && x.k === k)), huy ? { el, k, huy: 1, d: S.now } : { el, k, d: Math.min(S.d, S.now), nd: "Xác nhận trong phần mềm" }]; if (await HS.luuAnh()) { compute(); paint(); toast(huy ? "Đã bỏ xác nhận, mô hình hiện lại phần chưa tháo" : "Đã ghi nhận tháo"); } else A.xn = cu; }
  // từng nhịp tường: chiều cao đang hiện, nguồn số, sửa được
  function nhipBody(e) {
    if (!e || !e.nhip) return ""; const D = nhipO(e, S.d, "tt"), m = v => (Math.round(v * 100) / 100).toFixed(2), O = e.nhip.map((b, i) => { const r = S.nh(e.id, b.id).filter(x => x.d <= S.d).pop(); return { b, i, r, cao: D.H[i] < b.z0 ? 0 : D.F[i] >= window.Nhip.so(e).V[i] - 1e-6 ? b.z1 - b.z0 : D.H[i] - b.z0 }; });
    const row = ({ b, i, r, cao }) => `<label class="nh${S.nhS === b.id ? " on" : ""}"><span>${h(b.ten)}<small>${r ? h(r.nd || "Đã xác nhận") + (D.K[i] ? ", đã khóa đỉnh" : "") : D.M[i] ? "Chưa có ảnh, tạm theo file" : S.d > S.now ? "Dự báo" : "Chưa có ảnh"}</small></span><input type="number" min="0" max="${m(b.z1 - b.z0)}" step="0.05" value="${m(cao)}" data-nh="${b.id}" aria-label="Chiều cao đã xây, ${h(b.ten)}"> m</label>`;
    const chon = O.filter(x => x.b.id === S.nhS), xay = O.filter(x => x.b.id !== S.nhS && x.cao > 0), con = O.filter(x => x.b.id !== S.nhS && !(x.cao > 0)), T = window.Nhip.so(e).T, l = window.Nhip.lech([e], 0, S.d, S.nh);
    return `<h3>Từng nhịp tường</h3><p class="mut" style="margin:0 0 6px">${l ? `Đã đo ${l.n}/${e.nhip.length} nhịp, xây được ${E.pct(l.lo)} khối lượng tường.` : "Chưa có ảnh, số đo nào cho tường này."} Mô hình đang hiện ${E.pct(D.v / T)}. Bấm vào nhịp trên mô hình rồi sửa chiều cao nếu khác thực tế.</p>${chon.map(row).join("")}${xay.map(row).join("")}${con.length ? `<details><summary>${con.length} nhịp chưa xây</summary>${con.map(row).join("")}</details>` : ""}`;
  }
  function nhipGan(R, e) { R.querySelectorAll("[data-nh]").forEach(q => q.onchange = async () => {
    const b = e.nhip.find(x => x.id === q.dataset.nh), v = +q.value, d = Math.min(S.d, S.now); if (q.value === "" || !(v >= 0 && v <= b.z1 - b.z0 + .01)) { toast(`Chiều cao phải từ 0 đến ${(b.z1 - b.z0).toFixed(2).replace(".", ",")} m`); return paintRight(); }
    S.nhS = b.id; await SU.gui({ t: "kl", el: e.id, nh: b.id, d, cao: Math.min(v, b.z1 - b.z0), khoa: 0 }, `Đã ghi ${b.ten}: ${v.toFixed(2).replace(".", ",")} m`); }); }
  let nDelay = 7;
  function paintRight() {
    const R = $("right"), t = by.get(S.code), top = R.scrollTop; nutCk(); if (S.sm && S.page === "td") return SU.ve(R); if (S.quiet) { R.hidden = true; return; } if (S.code === "@db") { R.hidden = false; R.innerHTML = '<button id="x" aria-label="Đóng">×</button>' + HS.X.why(); $("x").onclick = clear; HS.X.bind(R); R.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { S.rt = "td"; selTask(b.dataset.go, true); }); R.scrollTop = top; return; } if (S.code === "@") { R.hidden = false; R.innerHTML = '<button id="x" aria-label="Đóng">×</button>' + HS.hmBody(); $("x").onclick = clear; HS.bind(R); return; } if (S.code === "@el") { const e = model.elements.find(x => x.id === S.sel), m = [...new Set((e.buoc || []).map(b => b.c).filter(c => c && by.has(c)))].join(", "); R.hidden = false; R.innerHTML = `<button id="x" aria-label="Đóng">×</button><h2>${h(e.name)}</h2><div class="mut">${h(e.level)}${e.note ? ". " + h(e.note) : ""}</div><div class="al" style="margin-top:10px"><b>Chưa có mã${m ? " cho một số bước" : ""}</b>${m ? `Phần đã có mã tính theo ${h(m)}. Bước chưa có mã` : "File tiến độ chưa có công tác này nên"} chưa tính vào phần trăm, khung Thực tế để là chưa làm. Khung Kế hoạch tạm xếp theo trình tự thi công, không phải ngày được duyệt.${e.maGoi ? ` Mã gợi ý: ${h(e.maGoi)}.` : ""} Thêm mã vào file, phần mềm tự gắn theo tên công tác.</div>${CC.the(e, S.dc && S.dc.el === e.id ? S.dc : null)}${e.buoc ? buocBody(e) : ""}${nhipBody(e)}${AN.khoi(e.id)}`; $("x").onclick = clear; R.querySelectorAll("[data-b]").forEach(b => b.onclick = () => { xem(+b.dataset.b, S.xi == null); paintRight(); }); AN.bind(R); CC.gan(R); nhipGan(R, e); R.scrollTop = top; return; } if (!t) return; R.hidden = false; const e = model.elements.find(x => x.id === S.sel), L = e ? [...e.stages, ...(e.finish || [])].map(c => by.get(c)).filter(Boolean) : [t], s = E.status(t, act(t, S.d), S.d), f = S.F.get(t.code), fl = S.fl.get(t.code);
    const link = p => p.src === "rule" ? "quy tắc kỹ thuật" : ({ FS: "xong rồi mới làm", SS: "gối đầu từ lúc bắt đầu", FF: "cùng kết thúc", SF: "bắt đầu rồi mới kết thúc" }[p.type] || p.type) + (p.lag ? ` +${p.lag} ngày` : "");
    const mini = (x, p) => { const k = E.status(x, x.p, S.now); return `<button class="st" data-c="${x.code}"><span class="n"><b>${h(x.label)}</b><i style="color:${COL[k.k]}">${E.pct(x.p)}</i></span><span class="mut">${x.code} · ${link(p)}</span></button>`; };
    const pre = t.pre.map(p => [by.get(p.code), p]).filter(x => x[0]), suc = E.successors(S.tasks, t.code), als = S.alerts.filter(a => a.code === t.code), nk = S.diaries.filter(x => x.d <= S.d).flatMap(x => x.lines.filter(l => l.hm === t.hm && E.codesOf(l, [t]).length).map(l => [x.d, l.text, x.file])).slice(0, 6);
    const head = `<button id="x" aria-label="Đóng">×</button><h2>${h(e ? e.name : t.label)}</h2><div class="mut">${e ? h(e.level) + (e.note ? ". " + h(e.note) : "") : flat ? t.code : "Công tác này không có khối trên mô hình"}</div><div class="tabs rt" role="tablist">${[["td", "Tiến độ"], ...(e && e.buoc ? [["bu", "Các bước"]] : []), ["hs", "Hồ sơ"], ["kl", "Khối lượng"], ["ls", "Lịch sử"]].map(x => `<button role="tab" data-t="${x[0]}" aria-selected="${S.rt === x[0]}">${x[1]}</button>`).join("")}</div>`;
    const pick = e && L.length > 1 ? `<select id="pk" aria-label="Chọn công tác">${L.map(x => `<option value="${x.code}"${x === t ? " selected" : ""}>${h(x.name)}</option>`).join("")}</select>` : "", tabs = () => { R.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { S.rt = b.dataset.t; paintRight(); R.scrollTop = 0; }); $("x").onclick = clear; if ($("pk")) $("pk").onchange = ev => { S.code = ev.target.value; paintRight(); }; };
    if (S.rt === "bu" && (!e || !e.buoc)) S.rt = "td"; if (S.rt === "bu") { R.innerHTML = head + buocBody(e); tabs(); R.querySelectorAll("[data-b]").forEach(b => b.onclick = () => { xem(+b.dataset.b, S.xi == null); paintRight(); }); R.querySelectorAll("[data-tx]").forEach(b => b.onclick = () => xnThao(e, b.dataset.tx)); R.querySelectorAll("[data-hx]").forEach(b => b.onclick = () => xnThao(e, b.dataset.hx, true)); R.scrollTop = top; return; }
    if (S.rt !== "td") { R.innerHTML = head + pick + (S.rt === "hs" ? HS.body(t, e, L) : S.rt === "kl" ? KU.viec(t) + HS.X.volBody(t) : HS.history(t, e, L)); tabs(); HS.bind(R, t, e, L); KU.gan(R); R.scrollTop = top; return; }
    R.innerHTML = head + `${e ? CC.the(e, S.dc && S.dc.el === e.id ? S.dc : null) : ""}
      <h3>Các công tác của khối này (${E.vn(S.d, false)})</h3>${L.map(x => { const p = act(x, S.d), k = E.status(x, p, S.d); return `<button class="st${x.code === t.code ? " on" : ""}" data-c="${x.code}" style="--c:${COL[k.k]}"><span class="n"><b>${h(x.name)}</b><i>${E.pct(p)}</i></span><span class="pb" style="display:block"><i style="width:${p * 100}%"></i><u style="left:calc(${E.planAt(x, S.d) * 100}% - 1px)" title="Kế hoạch"></u></span><span class="mut">${k.text}${x.anh ? `. ${E.pct(x.p)} theo ảnh duyệt ${E.vn(x.anh.d, false)}, file ghi ${E.pct(x.pf)}` : ""}</span></button>`; }).join("")}<div class="mut" style="margin-top:5px">Vạch đứng là mức kế hoạch.</div>
      <h3>${h(t.label)}</h3><div class="kv"><span>Mã</span><b>${t.code}</b><span>Trạng thái</span><b style="color:${COL[s.k]}">${s.text}</b><span>Kế hoạch</span><b>${E.vn(t.start, false)} đến ${E.vn(t.end)}</b>${t.p < .9995 ? `<span>Dự báo xong</span><b>${E.vn(f.ef)}</b><span>Dự trữ</span><b>${fl === 0 ? "Găng, trễ là lùi ngày xong" : fl >= 128 ? "Nhiều" : fl + " ngày"}</b>` : ""}</div>
      ${nhipBody(e)}
      ${e ? AN.khoi(e.id) : ""}
      ${als.length ? `<h3>Cảnh báo</h3>` + als.map(a => `<div class="al"><b>${h(a.title.split(":")[0])}</b>${h(a.text)}</div>`).join("") : ""}
      ${HS.X.whyTask(t)}
      ${t.p < .9995 ? `<h3>Nếu trễ thêm</h3><div class="imp"><input type="range" min="1" max="30" value="${nDelay}" id="sl" aria-label="Số ngày trễ thêm"><b id="sn"></b></div><div class="res" id="rs"></div>` : ""}
      ${pre.length ? "<h3>Phải làm trước</h3>" + pre.map(x => mini(x[0], x[1])).join("") : ""}${suc.length ? "<h3>Công tác phía sau</h3>" + suc.map(x => mini(x.t, x.link)).join("") : ""}
      ${nk.length ? "<h3>Nhật ký có ghi</h3>" + nk.map(x => `<div class="al"><b>${E.vn(x[0])}</b>${h(x[1])}${x[2] ? ` <button class="lk" data-nkp="${h(x[2])}" data-d="${x[0]}">Ảnh ngày này</button>` : ""}</div>`).join("") : ""}`;
    tabs(); AN.bind(R); CC.gan(R); nhipGan(R, e); HS.X.bind(R, t); R.querySelectorAll("[data-nkp]").forEach(b => b.onclick = () => HS.X.photos(b.dataset.nkp, +b.dataset.d, t)); R.querySelectorAll(".st").forEach(b => b.onclick = () => selTask(b.dataset.c, elOf.get(b.dataset.c) !== S.sel));
    const sl = $("sl"); if (sl) { const run = () => { nDelay = +sl.value; $("sn").textContent = nDelay + " ngày"; const r = E.impact(S.tasks, S.now, t.code, nDelay); $("rs").innerHTML = `<div><span>Ngày hoàn thành ${HM}</span><b>${r.after > r.before ? E.vn(r.after) + " (+" + (r.after - r.before) + ")" : "<span style=\"color:var(--ink)\">không đổi</span>"}</b></div>` + r.list.map(x => `<div><span>${h(x.t.label)}</span><b>+${x.shift} ngày</b></div>`).join(""); }; sl.oninput = run; run(); }
  }
  function paint() { paintTop(); const g = $("rg"); g.min = S.d0; g.max = S.d1; $("dP").min = E.iso(S.d0); $("dP").max = E.iso(S.d1); G.set({ tasks: S.tasks, name: model.name, F: S.F, fl: S.fl, d0: S.d0, d1: S.d1, now: S.now, day: S.d, act, hol: new Set(S.holidays) }); setDay(S.d); paintPage(); paintLeft(); if (/^@/.test(S.code || "") || by.has(S.code)) paintRight(); }

  // ---------- trang, ngăn kéo, danh mục ----------
  function paintPage() { if (!S.curve) return; const P = $("page"); if (S.page === "tq") TR.tq(P); else if (S.page === "bc") TR.bc(P); else if (S.page === "kl") KU.trang(P); }
  function setPage(k) {
    if (S.page === k && document.body.dataset.page === k && S.curve && k !== "td") return; CC.thoi(); CX.dat(null); tat(); stop(); xem(null); S.page = k; document.body.dataset.page = k; document.body.classList.remove("rong"); $("cF").setAttribute("aria-pressed", false); $("nav").querySelectorAll("button").forEach(b => b.setAttribute("aria-selected", b.dataset.g === k)); $("page").hidden = !/^(tq|bc|kl)$/.test(k); if (k !== "td" && S.sm) { S.sm = false; suaMode(false); }
    S.tab = k === "hs" ? "H" : S.side || "A"; $("left").hidden = k !== "hs" && !S.side; $("gh").querySelector(".gt span").textContent = k === "ct" ? "Bảng công tác" : "Tiến độ tổng thể"; if (k !== "ct" && ($("gQ").value || $("gS").value)) { $("gQ").value = $("gS").value = ""; G.filter("", ""); } G.wide(k === "ct"); if (!S.curve) return;
    if (k === "hs") { $("flt").innerHTML = ""; paintLeft(); if (!by.has(S.code)) selHm(); else { S.rt = "hs"; S.quiet = false; paintRight(); } } else { $("flt").innerHTML = ""; paintLeft(); if (S.code) { if (k === "ct" && S.code[0] === "@") clear(); else paintRight(); } paintPage(); }
  }
  function side(k, mo) { S.side = S.side === k && !mo ? null : k; S.tab = S.side || S.tab; $("left").hidden = !S.side; $("flt").innerHTML = ""; paintLeft(); }
  const DD = [["bLv", "lv"], ["bHT", "mHT"], ["ckL", "ckM"], ["bCC", "mCC"]]; $("mCC").addEventListener("click", () => tat());
  function tat(giu) { let n = 0; for (const [b, m] of DD) if (m !== giu && !$(m).hidden) { $(m).hidden = true; $(b).setAttribute("aria-expanded", false); n++; } return n; }
  for (const [b, m] of DD) $(b).onclick = () => { tat(m); const o = $(m).hidden; if (o && m === "ckM") dsCk(); $(m).hidden = !o; $(b).setAttribute("aria-expanded", o); };
  document.addEventListener("pointerdown", e => { if (!e.target.closest(".dd,#ck")) tat(); });
  function nutCk() { const e = model.elements.find(x => x.id === S.sel); $("ckO").lastElementChild.textContent = e ? "Chi tiết: " + e.name : "Chi tiết cấu kiện"; }
  function dsCk() { $("ckM").innerHTML = LV.map(l => `<div class="mt">${h(l)}</div>` + model.elements.filter(e => e.level === l).map(e => `<button data-e="${h(e.id)}"${e.id === S.sel ? ' aria-pressed="true"' : ""}>${h(e.name)}</button>`).join("")).join(""); $("ckM").querySelectorAll("button").forEach(b => b.onclick = () => { tat(); selEl(b.dataset.e); V.focus(b.dataset.e); }); }
  $("ckO").onclick = () => { if (S.sel && by.has(S.code)) { S.quiet = !$("right").hidden; paintRight(); } else $("ckL").click(); };
  $("nav").querySelectorAll("button").forEach(b => b.onclick = () => setPage(b.dataset.g));
  $("cX").onclick = $("cK").onclick = e => { const k = e.currentTarget.id === "cK"; V.keo(k); $("cK").setAttribute("aria-pressed", k); $("cX").setAttribute("aria-pressed", !k); }; $("cT").onclick = () => V.zoom(.8); $("cB").onclick = () => V.zoom(1.25);
  $("cF").onclick = () => { const o = document.body.classList.toggle("rong"); $("cF").setAttribute("aria-pressed", o); };
  $("gZ").querySelectorAll("button").forEach(b => b.onclick = () => G.zoom(+b.dataset.z)); $("gG").onclick = () => { const o = $("gG").getAttribute("aria-pressed") !== "true"; $("gG").setAttribute("aria-pressed", o); G.gang(o); }; $("gQ").oninput = $("gS").onchange = () => G.filter($("gQ").value, $("gS").value);
  { const k = $("keo"), g = $("gp"), cao = v => g.style.setProperty("--gh", Math.max(90, Math.min(g.parentElement.clientHeight - 200, v)) + "px"); k.onpointerdown = e => { const y = e.clientY, c = g.offsetHeight; k.setPointerCapture(e.pointerId); k.onpointermove = v => cao(c + y - v.clientY); k.onpointerup = k.onpointercancel = () => { k.onpointermove = null; }; }; k.onkeydown = e => { const n = { ArrowUp: 30, ArrowDown: -30 }[e.key]; if (n) { e.preventDefault(); cao(g.offsetHeight + n); } }; }

  // ---------- điều khiển ----------
  const press = (box, f) => box.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", f(b)));
  function legend() { const K = S.hsv && S.mode !== "kh" ? [[COL.done, "Xong, đủ biên bản nghiệm thu"], [COL.doing, "Đang làm"], [COL.risk, "Có việc chờ xử lý"], [COL.late, "Xong, chưa nhập biên bản nghiệm thu"]] : S.vl && !S.hsv ? [["#b9b6ae", "Bê tông"], ["#b5583a", "Gạch xây"], ["#c9c5ba", "Tô trát"], ["#f7f5ee", "Sơn"], ["#7c786f", "Đá hộc"], ["#80462f", "Cốt thép"], ["#d9b27a", "Ván khuôn"], ["#9fa9b1", "Giáo"], ["#5b7f9c", "Thép, tôn"], S.mode === "kh" ? ["vienx", "Viền xanh: đang làm"] : ["vien", "Viền đỏ: đang trễ"]] : S.mode === "kh" ? [["#8295a9", "Đã xong theo kế hoạch"], [COL.doing, "Đang làm theo kế hoạch"]] : [[COL.done, "Xong"], [COL.doing, "Đang làm đúng kế hoạch"], [COL.risk, "Nguy cơ chậm"], [COL.late, "Trễ hạn, quá hạn"], ...($("bG").getAttribute("aria-pressed") === "true" ? [["#c3ccd5", "Chưa làm"]] : [])]; const f = L => L.map(x => `<span><i style="${x[0].startsWith("vien") ? "box-shadow:inset 0 0 0 2px " + (x[0] === "vien" ? "#c0301f" : "#1f78d1") : "background:" + x[0]}"></i>${x[1]}</span>`).join(""); $("legend").innerHTML = f(K); $("legR").innerHTML = f(S.vl && !S.hsv ? [["vienx", "Viền xanh: đang làm theo kế hoạch"]] : [["#8295a9", "Đã xong"], [COL.doing, "Đang làm"]]); $("legR").hidden = S.mode !== "ss"; $("legend").classList.toggle("half", S.mode === "ss"); }
  function toVl() { V.vatLieu(S.vl && !S.hsv); press($("mVL"), b => !!b.dataset.v === (S.vl && !S.hsv)); legend(); }
  $("mVL").querySelectorAll("button").forEach(b => b.onclick = () => { S.vl = !!b.dataset.v; if (S.hsv) { S.hsv = false; $("bH").setAttribute("aria-pressed", false); paint3d(); } toVl(); });
  function setMode(m) { const was = S.mode; if (m === "ss") xem(null); S.mode = m; press($("mode"), b => b.dataset.m === m); V.mode(m); toVl(); if (S.curve) paintDate(); if ((was === "ss") !== (m === "ss")) V.home(); }
  function setLv(s) { xem(null); S.lv = s; press($("lv"), b => s ? s.has(b.dataset.l) : !b.dataset.l); $("lvN").textContent = s ? LV.filter(l => s.has(l)).join(", ") : "Tất cả"; V.levels(s); }
  const LV = [...new Set(model.elements.map(e => e.level))], ord = ["Móng", ...model.levels.map(l => l[0])]; LV.sort((a, b) => (ord.indexOf(a) + 99) % 99 - (ord.indexOf(b) + 99) % 99);
  $("lv").title = "Giữ Ctrl để chọn nhiều tầng"; $("lv").innerHTML = ["", ...LV].map(l => `<button data-l="${h(l)}"><span>${h(l || "Tất cả")}</span><small></small></button>`).join(""); const napTang = () => $("lv").querySelectorAll("button").forEach(b => b.lastChild.textContent = CC.caoTang(b.dataset.l));
  $("lv").querySelectorAll("button").forEach(b => b.onclick = ev => { const l = b.dataset.l; if (!ev.ctrlKey) tat(); if (!l) return setLv(null); const s = new Set(ev.ctrlKey && S.lv ? S.lv : []); s.has(l) ? s.delete(l) : s.add(l); setLv(s.size ? s : null); });
  $("mode").querySelectorAll("button").forEach(b => b.onclick = () => setMode(b.dataset.m));
  $("bX").onclick = () => { const o = $("bX").getAttribute("aria-pressed") !== "true"; $("bX").setAttribute("aria-pressed", o); V.boom(o); }; $("bV").onclick = $("cN").onclick = () => { tat(); xem(null); V.home(); };
  $("bG").onclick = () => { const o = $("bG").getAttribute("aria-pressed") !== "true"; $("bG").setAttribute("aria-pressed", o); V.ghost(o); legend(); };
  $("bC").onclick = () => { const o = $("bC").getAttribute("aria-pressed") !== "true"; $("bC").setAttribute("aria-pressed", o); V.chiTiet(o); if (o) baoCu(); };
  $("bH").onclick = () => { S.hsv = !S.hsv; $("bH").setAttribute("aria-pressed", S.hsv); toVl(); paint3d(); };
  const aim = on => { S.aim = on; $("bL").setAttribute("aria-pressed", on); document.body.classList.toggle("aim", on); }; $("bL").onclick = () => { tat(); if (S.mode !== "tt") setMode("tt"); aim(!S.aim); if (S.aim) toast("Chạm vào chỗ có lỗi trên mô hình. Bấm Esc để thôi.", 5000); };
  for (const [b, k] of [["tA", "A"], ["tT", "T"], ["tH", "H"], ["tP", "P"]]) $(b).onclick = () => side(k);
  let drag = false, timer = null;
  const nutChay = b => { $("play").innerHTML = `<svg class="i"><use href="#i-${b ? "nghi" : "chay"}"/></svg>`; $("play").title = b ? "Tạm dừng" : "Chạy theo thời gian"; $("play").setAttribute("aria-label", $("play").title); };
  function stop() { if (!timer) return; clearInterval(timer); timer = null; nutChay(false); }
  $("rg").oninput = () => { stop(); drag = true; setDay(+$("rg").value); }; $("rg").onchange = () => { drag = false; if (S.sel) paintRight(); };
  $("dP").onchange = () => { const d = E.toDay($("dP").value); if (d && S.curve) { stop(); setDay(d); } };
  $("play").onclick = () => { if (timer) return stop(); if (!S.curve) return; if (S.d >= S.d1) setDay(S.d0); chay(); };
  function chay() { clearInterval(timer); nutChay(true); timer = setInterval(() => { if (S.d >= S.d1) return stop(); setDay(S.d + 1); }, 90 / +$("sp").value); } $("sp").onchange = () => { if (timer) chay(); };
  $("now").onclick = () => { stop(); if (S.curve) setDay(S.now); };
  const cv = $("cv"), tip = $("tip"); let dn = null; cv.addEventListener("pointerdown", e => { if (CC.ban()) return; dn = [e.clientX, e.clientY]; tip.style.display = "none"; });
  cv.addEventListener("pointerup", e => { if (!dn || e.button || Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 5) { dn = null; return; } dn = null; const p = S.curve && V.pick(e); S.dc = p && p.pt ? { el: p.e.id, pt: p.pt, manh: p.manh, nhip: p.nhip } : null; if (p && p.pin && !S.aim) { const r = HS.db.recs.find(x => x.id === p.pin); S.rt = "hs"; selEl(p.e.id); if (r) HS.form(r); return; } if (S.aim) { if (!p || !p.pt) return; aim(false); S.rt = "hs"; selEl(p.e.id); HS.X.newLoi(p.e, p.pt, S.code); return; } if (CX.k()) return CX.bam(p); if (S.xi != null) return; if (S.sm) SU.bam(p); S.nhS = p && p.nhip; if (p && p.nhip) S.rt = "td"; p ? selEl(p.e.id, p.pt) : clear(); });
  let mv = 0; cv.addEventListener("pointermove", e => { if (e.buttons || mv || !S.curve) return; mv = requestAnimationFrame(() => { mv = 0; const p = V.pick(e); V.hot(p ? p.e.id : null); cv.style.cursor = p ? "pointer" : ""; if (!p) { tip.style.display = "none"; return; } const s = CX.k() ? { p: 0 } : elState(p.e, S.d, p.m), r = cv.getBoundingClientRect(); const pr = p.pin && HS.db.recs.find(x => x.id === p.pin); tip.textContent = pr ? `Lỗi${pr.no ? " " + pr.no : ""}: ${pr.title}` : `${p.e.name}${p.nhip ? ", " + p.e.nhip.find(b => b.id === p.nhip).ten.toLowerCase() : ""}${S.sm ? "" : `: ${E.pct(s.p)}`}`; if (CX.k() && !pr) tip.textContent = CX.chu(p); tip.style.display = "block"; tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 220) + "px"; tip.style.top = e.clientY - r.top + 14 + "px"; }); });
  cv.addEventListener("pointerleave", () => { tip.style.display = "none"; V.hot(null); });
  addEventListener("keydown", e => { if (CC.phimXuong(e)) return; if (S.sm && (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) { e.preventDefault(); SU.boCuoi(); } if (e.key === "Escape" && !$("dlg").open) tat() ? 0 : CX.dong() ? 0 : document.body.classList.contains("rong") ? $("cF").click() : S.aim ? aim(false) : S.xi != null ? (xem(null), paintRight()) : S.sm && !S.sel ? suaMode(false) : clear(); });

  const bao = (n, t) => S.err || toast(n == null ? t : n ? `${t}: ${n} công tác đổi %` : t + ": % trong file giống lần trước, không có công tác nào đổi", 6000);
  $("bSrc").onclick = async () => {
    const nguon = (x, t) => x ? `${h(x.f)}. Lưu lúc ${E.luc(x.ms)}${x.luu ? ", bản lưu trong máy của file Drive" : x.drive ? ", lấy từ Drive" : ""}` : t; const c = await PC.cfg(), D = $("dlg"); D.innerHTML = `<h2>Nguồn dữ liệu</h2>
      <div class="row"><div>File tiến độ<span>${nguon(c.td, "Chưa thấy trên máy, đang dùng số liệu kèm sẵn")}</span></div><button data-p="tdFile">Chọn file</button></div>
      <div class="row"><div>Bảng giám sát chung (OS)<span>${nguon(c.os, "Chưa thấy trên máy")}. File nào lưu sau thì lấy % theo file đó</span></div><button data-p="osFile">Chọn file</button></div>
      <div class="row"><div>Thư mục Google Drive<span>${c.driveDir ? h(c.driveDir) + (c.driveMat ? ". Đang mất kết nối, phần mềm dùng bản đã lưu trong máy" : ". Có file mới hơn thì tự lấy") : "Chưa chọn. Cần cài Google Drive cho máy tính, rồi chọn thư mục chứa file tiến độ, nhật ký"}</span></div><button data-p="driveDir">Chọn thư mục</button></div>
      <div class="row"><div>Thư mục nhật ký<span>${c.diaryMat ? `Không thấy thư mục đã chọn: ${h(c.diaryMat)}` : h(c.diaryDir || "Chưa thấy trên máy")}${S.diaries[0] ? `. Mới nhất ${E.vn(S.diaries[0].d)}` : ""}</span></div><button data-p="diaryDir">Chọn thư mục</button></div>
      <div class="row"><div>Lịch sử % thực tế<span>${S.hist.map(x => E.vn(x.d, false)).slice(-8).join(", ") || "Chưa có"}. Mỗi lần file tiến độ đổi, phần mềm lưu thêm một mốc.</span></div></div>
      <div class="row"><div>Thư mục lưu hồ sơ<span>${h(c.hsDir)}</span></div><button id="dH">Mở</button><button data-p="hsDir">Đổi</button></div>
      <div class="row"><div>Bảng định danh, cao độ<span>${CC.dd().co ? h(CC.dd().file) + ". " + h(CC.dd().nguon) : `Chưa thấy file ${h(HM)}_soat-ho-so_cao-do_dinh-danh.json`}</span></div></div>
      <div class="row"><div>Phần mềm Tiến độ 3D<span>Bản ${h(c.version || "")}</span></div></div>
      ${await KetNoi.dong()}
      <div class="row"><div>Mẫu biên bản Word<span>${h(HS.forms())}</span></div></div>
      <div class="row"><div>Mô hình 3D<span>${model.version ? "Bản " + h(model.version) + (cu ? " (cũ, chưa có các bước thi công)" : "") + ". " : ""}${h(model.source || "")}</span></div><button id="dM">Thêm hoặc đổi file</button></div><div class="end"><button id="dA">Tự tìm lại</button><button id="dR">Nạp lại</button><button class="pri" id="dC">Đóng</button></div>`;
    D.querySelectorAll("[data-p]").forEach(b => b.onclick = async () => { if (await PC.pick(b.dataset.p)) { D.close(); bao(await load(), "Đã đọc xong"); } }); $("dA").onclick = async () => { await PC.auto(); D.close(); await load(); }; $("dR").onclick = async () => { D.close(); bao(await load(), "Đã nạp lại"); }; $("dC").onclick = () => D.close(); KetNoi.gan(D, toast); $("dH").onclick = () => PC.hsOpen(HM); $("dM").onclick = async () => { const r = await PC.pickModel(); if (r && r.ok) PC.nav(r.code); else if (r) { D.close(); toast(r.err, 6000); } }; D.showModal();
  };
  $("bDT").onclick = () => S.curve && HS.X.phone();
  $("bAI").onclick = async () => {
    if (!S.curve) return; const o = S.tasks.filter(t => t.p < .9995), f = t => `${t.code} | ${t.label} | KH ${E.vn(t.start)}-${E.vn(t.end)} | TT ${E.pct(t.p)} KH ${E.pct(E.planAt(t, S.now))} | dự báo xong ${E.vn(S.F.get(t.code).ef)} | dự trữ ${S.fl.get(t.code)} ngày | trước: ${t.pre.map(p => p.code + p.type + (p.lag ? "+" + p.lag : "")).join(", ") || "không"}`;
    const T = `Bạn là kỹ sư quản lý tiến độ xây dựng. Phân tích hạng mục ${model.name}, ngày ${E.vn(S.now)}.
Kế hoạch xong ${E.vn(S.planFin)}, dự báo xong ${E.vn(S.fin)}.

CÔNG TÁC CHƯA XONG
${o.map(f).join("\n")}

CẢNH BÁO PHẦN MỀM ĐÃ TÌM
${S.alerts.map(a => "- " + a.title + ". " + a.text).join("\n")}

NGUYÊN NHÂN VÀ HƯỚNG XỬ LÝ PHẦN MỀM GỢI Ý
${HS.X.aiText()}

NHẬT KÝ GẦN NHẤT
${S.diaries.slice(0, 7).map(x => E.vn(x.d) + " (" + (x.workers[HM] ?? "?") + " công nhân): " + x.lines.filter(l => l.hm === HM).map(l => l.text).join("; ")).join("\n")}

Yêu cầu: (1) chỉ ra xung đột hoặc sai trình tự mà danh sách trên còn thiếu, (2) xếp 5 việc cần xử lý trước nhất và lý do, (3) đề xuất cách rút ngắn đường găng, (4) nhận xét các hướng xử lý phần mềm gợi ý, hướng nào nên bỏ, (5) nêu số liệu nào có vẻ sai cần kiểm tra lại. Chỉ dùng số liệu ở trên, chỗ nào suy đoán thì ghi rõ.`;
    await PC.ai(T); toast("Đã chép số liệu. Dán (Ctrl+V) vào khung chat Claude vừa mở.", 6000);
  };
  PC.onAnh(async () => { try { await AN.nap(); paintLeft(); const n = AN.dem(); toast(n ? `Vừa nhận ảnh hiện trường, có ${n} mục chờ duyệt. Bấm nút Ảnh để xem.` : "Vừa nhận ảnh hiện trường mới", 7000); } catch (e) { toast("Chưa đọc được file ảnh vừa nhận: " + e.message, 6000); } });
  PC.onNk(async () => { try { const n = await S.napNk(); if (n != null) toast(n > 0 ? `Vừa nhận ${n} nhật ký mới, đã cập nhật` : "Thư mục nhật ký vừa thay đổi, đã cập nhật"); } catch (e) { toast("Chưa đọc được nhật ký vừa đổi: " + e.message, 6000); } });
  PC.onTd(async () => { try { bao(await load(true), "Đã nạp file vừa đổi"); } catch (e) { toast("Chưa đọc được file tiến độ vừa đổi, vẫn giữ số liệu cũ", 6000); } });

  // Claude chỉ được đổi cách xem trên màn hình: khung nhìn, ngày, khối đang chọn
  function dieuKhien(a) {
    if (!S.curve) throw new Error("Chưa có số liệu tiến độ của " + HM); const d = window.TroLy.ngay(a.ngay, null), t = a.ma ? by.get(String(a.ma).trim().toUpperCase()) : null, e = a.cau_kien ? model.elements.find(x => x.id === a.cau_kien) : null;
    if (a.ma && !t) throw new Error(`Không có mã "${a.ma}" trong ${HM}`); if (a.cau_kien && !e) throw new Error(`Không có cấu kiện "${a.cau_kien}" trong ${HM}`); if (d != null && (d < S.d0 || d > S.d1)) throw new Error(`Ngày phải từ ${E.vn(S.d0)} đến ${E.vn(S.d1)}`);
    stop(); CC.thoi(); setPage("td"); if (a.khung) setMode({ thuc_te: "tt", ke_hoach: "kh", so_sanh: "ss" }[a.khung] || S.mode); if (d != null) setDay(d); if (e) { if (S.lv && !S.lv.has(e.level)) setLv(null); selEl(e.id); V.focus(e.id); } else if (t) selTask(t.code, true); else if (a.toan_canh) { clear(); V.home(); }
    return { hang_muc: HM, ngay_dang_xem: E.vn(S.d), khung: { tt: "Thực tế", kh: "Kế hoạch", ss: "So sánh" }[S.mode], dang_chon: S.sel && S.sel !== "?" ? (model.elements.find(x => x.id === S.sel) || {}).name : t ? "Công việc này không có khối trên mô hình" : undefined };
  }
  PC.cfg().then(c => { $("ban").textContent = "Phần mềm bản " + c.version; }).catch(() => {});
  setPage("td"); setMode("tt"); setLv(null); V.home(); await load(); window.TD3D = { S, V, HS, G, setPage, setDay, selTask, selEl, selHm, load, ma: model.code, hoi: window.TroLy.hm({ S, model, HM, act, KIND, elState, HS, PT: window.PhanTich, B: () => S.B.tt, nhipO: (e, d) => nhipO(e, d, "tt"), KU, dd: () => CC.dd(), anh: () => PC.anhList(HM) }), dieuKhien, ghi: async (ten, a) => { if (!S.curve) throw new Error("Chưa có số liệu tiến độ của " + HM); if (flat) throw new Error("Hạng mục này chưa có mô hình 3D"); stop(); CC.thoi(); CX.dat(null); setPage("td"); if (S.mode !== "tt") setMode("tt"); setDay(S.now); return SU.ghi(ten, a); }, SU, KU, CC, CX, suaMode };
  if (!NGAM && S.sua.loi) toast(S.sua.loi, 12000); else if (!NGAM && S.sua.dung.length) toast(`Mô hình có bản mới, ${S.sua.dung.length} chỗ anh đã sửa bị đụng. Bấm Chỉnh sửa để chọn giữ hay lấy theo bản mới.`, 12000);
})().catch(e => { const t = document.getElementById("toast"); t.textContent = "Lỗi: " + e.message; t.classList.add("on"); console.error(e); });
