# APK 09/12 tối: tab "Thông tin dự án" (theo bảng Thông tin chung của Ban QLDA) + hướng dẫn sử dụng mới.
# Thông tin dự án lưu localStorage "nk-proj"; dùng cho lệnh gửi AI (tên đơn vị, hạng mục, nhà thầu, người báo cáo),
# dòng đầu file Excel, chân "Người báo cáo", và (tùy chọn) bảng THÔNG TIN CHUNG ở đầu file nhật ký.
PJ_DEF = '''{ unit: "Ban Quản lý dự án Bãi Xép", project: "Khu du lịch biển Bãi Xép", pkg: "Thi công kết cấu và hoàn thiện thô HM08&09",
  items: [["HM08", "BOH / Nhà phụ trợ"], ["HM09", "Ballroom / Trung tâm hội nghị"]], contract: "08/2026/HĐXD/SV-GT", contractDate: "2026-05-22", area: "HM08&09",
  contractor: "Công ty Gia Tiến", bdh: "BĐH thi công HM08&09", owner: "", consultant: "", designer: "",
  refs: "Hợp đồng, quy chuẩn, tiêu chuẩn, hồ sơ thiết kế, chỉ dẫn kỹ thuật, biện pháp thi công và các tài liệu khác liên quan.",
  start: "", finish: "", reporter: "Nguyễn Văn Nguyện", role: "", inExcel: false }'''
# --- lớp dữ liệu (đặt sớm, trước mọi chỗ dùng)
main=rep(main,'const $ = id => document.getElementById(id);','''const $ = id => document.getElementById(id);
const PJ_DEF = '''+PJ_DEF+''';
function PJget() { let o = {}; try { o = JSON.parse(localStorage.getItem("nk-proj") || "{}"); } catch (e) {} return Object.assign({}, PJ_DEF, o); }
function PJsave(o) { try { localStorage.setItem("nk-proj", JSON.stringify(o)); } catch (e) {} }
function projSubText() { let p = {}; try { p = JSON.parse(localStorage.getItem("nk-prof") || "{}"); } catch (e) {} return p.sub != null && p.sub !== "" ? p.sub : PJget().unit; }''')
main=rep(main,'const PROF_DEF = { name: "Nhật ký thi công", sub: "Ban QLDA Bãi Xép" };','const PROF_DEF = { name: "Nhật ký thi công", get sub() { return PJget().unit; } };')
main=rep(main,'const profName = () => PROF.name || PROF_DEF.name, profSub = () => PROF.sub != null ? PROF.sub : PROF_DEF.sub;','const profName = () => PROF.name || PROF_DEF.name, profSub = () => PROF.sub ? PROF.sub : PROF_DEF.sub;')
# --- lệnh gửi AI dùng thông tin dự án
main=rep(main,'''function buildPrompt(texts) {
  const now = new Date();
  let p = RULES + ''','''function projBlock() {
  const j = PJget(), it = (j.items || []).filter(x => x[0]);
  const L = [];
  if (j.project) L.push("- Dự án: " + j.project);
  if (j.pkg) L.push("- Gói thầu: " + j.pkg);
  if (j.contractor) L.push("- Nhà thầu thi công: " + j.contractor + (j.bdh ? " (" + j.bdh + ")" : ""));
  if (it.length) L.push("- Mã hạng mục hợp lệ: " + it.map(x => x[0] + (x[1] ? " (" + x[1] + ")" : "")).join("; ") + ". Viết mã hạng mục đúng như danh sách này.");
  return L.length ? "\\n\\nTHÔNG TIN DỰ ÁN (chỉ để chuẩn hóa, không tự thêm vào nhật ký):\\n" + L.join("\\n") : "";
}
function buildPrompt(texts) {
  const now = new Date(), PJ = PJget();
  let p = RULES.replace("giám sát Ban QLDA Bãi Xép", "giám sát " + (PJ.unit || "Ban QLDA")).replace('mặc định "Nguyễn Văn Nguyện"', 'mặc định "' + (PJ.reporter || "Nguyễn Văn Nguyện") + '"') + projBlock() + ''')
main=rep(main,'    nguoi_bao_cao: d.nguoi_bao_cao ? str(d.nguoi_bao_cao) : "Nguyễn Văn Nguyện"','    nguoi_bao_cao: d.nguoi_bao_cao ? str(d.nguoi_bao_cao) : (PJget().reporter || "Nguyễn Văn Nguyện")')
main=rep(main,'  const wb = buildNhatKy(ExcelJS, d, ps);','  const PJ = PJget(); const wb = buildNhatKy(ExcelJS, Object.assign({}, d, { _pj: PJ }), ps);')
# --- file Excel: dòng đầu, người báo cáo (+ chức vụ), bảng Thông tin chung (tùy chọn)
builder_old_rep='  const reporter = d.nguoi_bao_cao || "Nguyễn Văn Nguyện";'
builder=rep(builder,builder_old_rep,'''  const PJ = d._pj || {};
  const reporter = (d.nguoi_bao_cao || PJ.reporter || "Nguyễn Văn Nguyện") + (PJ.role ? " – " + PJ.role : "");''')
builder=rep(builder,'''    put(ws, `A1:${leftEnd}1`, "BAN QLDA BÃI XÉP",''','''    put(ws, `A1:${leftEnd}1`, String(PJ.unit || "BAN QLDA BÃI XÉP").toUpperCase(),''')
builder=rep(builder,'''  header(ws, "BÁO CÁO THI CÔNG HÀNG NGÀY", "E", "F", dateVal, 6);
  let r = 5;''','''  header(ws, "BÁO CÁO THI CÔNG HÀNG NGÀY", "E", "F", dateVal, 6);
  let r = 5;
  if (PJ.inExcel) {
    height(ws, r, 7); r++; height(ws, r, 21);
    put(ws, `A${r}:F${r}`, "THÔNG TIN CHUNG", { font: F(10.5, true, WHITE), bg: BAN, border: null }); r++;
    const cd = PJ.contractDate ? PJ.contractDate.split("-").reverse().join(".") : "";
    const pairs = [["Dự án", PJ.project, "Gói thầu", PJ.pkg],
      ["Hạng mục", (PJ.items || []).filter(x => x[0]).map(x => x[0] + (x[1] ? " – " + x[1] : "")).join("\\n"), "Hợp đồng", [PJ.contract, cd && "ngày " + cd].filter(Boolean).join(", ")],
      ["Khu vực", PJ.area, "Nhà thầu", PJ.contractor]];
    for (const [l1, v1, l2, v2] of pairs) {
      if (!v1 && !v2) continue;
      height(ws, r, Math.max(fit(v1, 30), fit(v2, 22)));
      put(ws, `A${r}`, l1 + ":", { font: F(10, true), bg: LBL });
      put(ws, `B${r}:C${r}`, v1 || "");
      put(ws, `D${r}`, l2 + ":", { font: F(10, true), bg: LBL });
      put(ws, `E${r}:F${r}`, v2 || "");
      r++;
    }
  }''')
# --- giao diện: thanh tab + trang Thông tin dự án
body=rep(body,'<div id="log" aria-live="polite"></div>','''<nav class="tabs" role="tablist"><button id="tabLog" role="tab" class="on" aria-selected="true">Nhật ký</button><button id="tabProj" role="tab" aria-selected="false">Thông tin dự án</button></nav>
<section id="proj" class="proj" hidden>
  <div class="pjcard"><h4>Thông tin chung</h4>
    <label>Đơn vị quản lý <small>(dòng đầu file nhật ký)</small><input id="pj_unit"></label>
    <label>Dự án<input id="pj_project"></label>
    <label>Gói thầu<textarea id="pj_pkg" rows="2"></textarea></label>
    <label>Khu vực<input id="pj_area"></label>
  </div>
  <div class="pjcard"><h4>Hạng mục</h4>
    <div id="pj_items"></div>
    <button class="pjadd" id="pj_add" type="button">+ Thêm hạng mục</button>
  </div>
  <div class="pjcard"><h4>Hợp đồng và các bên</h4>
    <div class="pj2"><label>Số hợp đồng<input id="pj_contract"></label><label>Ngày ký<input id="pj_contractDate" type="date"></label></div>
    <label>Nhà thầu thi công<input id="pj_contractor"></label>
    <label>Ban điều hành thi công<input id="pj_bdh"></label>
    <label>Chủ đầu tư<input id="pj_owner" placeholder="Không bắt buộc"></label>
    <label>Tư vấn giám sát<input id="pj_consultant" placeholder="Không bắt buộc"></label>
    <label>Tư vấn thiết kế<input id="pj_designer" placeholder="Không bắt buộc"></label>
    <label>Căn cứ<textarea id="pj_refs" rows="3"></textarea></label>
  </div>
  <div class="pjcard"><h4>Tiến độ hợp đồng</h4>
    <div class="pj2"><label>Ngày khởi công<input id="pj_start" type="date"></label><label>Ngày hoàn thành<input id="pj_finish" type="date"></label></div>
    <p class="pjdays" id="pj_days"></p>
  </div>
  <div class="pjcard"><h4>Người lập nhật ký</h4>
    <div class="pj2"><label>Họ tên<input id="pj_reporter"></label><label>Chức vụ<input id="pj_role" placeholder="VD: Giám sát"></label></div>
    <label class="pjchk"><input type="checkbox" id="pj_inExcel"><span>Đưa bảng <b>Thông tin chung</b> vào đầu file nhật ký Excel</span></label>
  </div>
  <p class="pjnote" id="pj_saved">Thông tin tự lưu trên máy khi bạn nhập. App dùng các thông tin này khi soạn lệnh gửi AI và khi xuất file Excel.</p>
  <button class="btn o pjreset" id="pj_reset" type="button">Khôi phục thông tin mặc định</button>
</section>
<div id="log" aria-live="polite"></div>''')
head=rep(head,'</style>','''.tabs{display:flex;background:var(--bar);border-bottom:1px solid var(--line);flex:none}
.tabs button{flex:1;border:0;background:none;color:var(--mute);font:500 14.5px Roboto,sans-serif;padding:10px 6px;border-bottom:2.5px solid transparent;cursor:pointer}
.tabs button.on{color:var(--blue);border-bottom-color:var(--blue)}
.app.pjmode #log,.app.pjmode #queue,.app.pjmode #tray,.app.pjmode footer{display:none!important}
.proj{flex:1;overflow-y:auto;padding:12px 12px 24px;-webkit-overflow-scrolling:touch}.proj[hidden]{display:none}
.pjcard{background:var(--bar);border:1px solid var(--line);border-radius:14px;padding:4px 14px 12px;margin-bottom:12px}
.pjcard h4{margin:10px 0 4px;font-size:13px;letter-spacing:.04em;text-transform:uppercase;color:#1D4971}
.pjcard label{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--mute);margin-top:10px}
.pjcard label small{font-size:11.5px;opacity:.85}
.pjcard input,.pjcard textarea{font:15px Roboto,sans-serif;padding:9px 11px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);resize:vertical;min-width:0}
.pjcard input:focus,.pjcard textarea:focus{outline:2px solid var(--blue);border-color:transparent}
.pj2{display:grid;grid-template-columns:1fr 1fr;gap:0 10px}
.pjit{display:grid;grid-template-columns:92px 1fr 36px;gap:8px;align-items:center;margin-top:8px}
.pjit input{padding:8px 10px}.pjit button{width:36px;height:36px;border:0;border-radius:50%;background:none;color:var(--mute);font-size:20px;cursor:pointer}
.pjadd{margin-top:10px;border:1px dashed var(--blue);background:none;color:var(--blue);border-radius:10px;padding:8px 12px;font:500 14px Roboto,sans-serif;cursor:pointer;width:100%}
.pjchk{flex-direction:row!important;align-items:center;gap:10px!important;color:var(--ink)!important;font-size:14px!important;margin-top:14px!important}
.pjchk input{width:20px;height:20px;accent-color:var(--blue)}
.pjdays{margin:8px 0 0;font-size:14px;color:var(--ink)}.pjdays:empty{display:none}
.pjnote{font-size:13px;color:var(--mute);margin:4px 4px 10px}.pjreset{width:100%}
header button.av{color:var(--navy);background:#fff}
.help ol{padding-left:20px;margin:6px 0}.help li{margin:7px 0}.help h4{margin:14px 0 2px;font-size:14px;color:#1D4971}
</style>''')
main=rep(main,'$("aiBtn").onclick = aiMenu;','''$("aiBtn").onclick = aiMenu;
// ---- tab Thông tin dự án
const PJ_KEYS = ["unit", "project", "pkg", "area", "contract", "contractDate", "contractor", "bdh", "owner", "consultant", "designer", "refs", "start", "finish", "reporter", "role"];
function pjItemsUI(items) {
  const box = $("pj_items"); box.textContent = "";
  items.forEach((it, i) => {
    const row = el("div", "pjit"); const a = el("input"); a.value = it[0]; a.placeholder = "Mã"; a.setAttribute("aria-label", "Mã hạng mục");
    const b = el("input"); b.value = it[1]; b.placeholder = "Tên hạng mục (không bắt buộc)"; b.setAttribute("aria-label", "Tên hạng mục");
    const x = el("button", null, "×"); x.type = "button"; x.setAttribute("aria-label", "Xóa hạng mục");
    a.oninput = b.oninput = pjCollect; x.onclick = () => { const o = PJget(); o.items.splice(i, 1); PJsave(o); pjFill(); };
    row.append(a, b, x); box.append(row);
  });
}
function pjDays(o) {
  const t = $("pj_days"); t.textContent = "";
  if (!o.start) return;
  const day = s => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  const n = new Date(), today = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
  const k = Math.floor((today - day(o.start)) / 864e5) + 1;
  let s = k >= 1 ? "Hôm nay là ngày thứ " + k + " kể từ khởi công" : "Còn " + (1 - k) + " ngày nữa khởi công";
  if (o.finish) { const left = Math.floor((day(o.finish) - today) / 864e5); s += left >= 0 ? " · còn " + left + " ngày đến hạn hoàn thành." : " · đã quá hạn " + (-left) + " ngày."; }
  t.textContent = s;
}
function pjFill() {
  const o = PJget();
  for (const k of PJ_KEYS) $("pj_" + k).value = o[k] || "";
  $("pj_inExcel").checked = !!o.inExcel; pjItemsUI(o.items || []); pjDays(o);
}
let pjT = null;
function pjCollect() {
  const o = PJget();
  for (const k of PJ_KEYS) o[k] = $("pj_" + k).value.trim();
  o.inExcel = $("pj_inExcel").checked;
  o.items = [...document.querySelectorAll("#pj_items .pjit")].map(r => { const i = r.querySelectorAll("input"); return [i[0].value.trim().toUpperCase().replace(/\\s+/g, ""), i[1].value.trim()]; });
  PJsave(o); pjDays(o); applyProf();
  $("pj_saved").textContent = "✓ Đã lưu trên máy. App dùng các thông tin này khi soạn lệnh gửi AI và khi xuất file Excel.";
  clearTimeout(pjT); pjT = setTimeout(() => { $("pj_saved").textContent = "Thông tin tự lưu trên máy khi bạn nhập. App dùng các thông tin này khi soạn lệnh gửi AI và khi xuất file Excel."; }, 2500);
}
for (const k of PJ_KEYS) $("pj_" + k).addEventListener("input", pjCollect);
$("pj_inExcel").onchange = pjCollect;
$("pj_add").onclick = () => { pjCollect(); const o = PJget(); o.items.push(["", ""]); PJsave(o); pjFill(); const ins = document.querySelectorAll("#pj_items .pjit input"); ins[ins.length - 2].focus(); };
$("pj_reset").onclick = () => { try { localStorage.removeItem("nk-proj"); } catch (e) {} pjFill(); applyProf(); toast("Đã khôi phục thông tin mặc định."); };
function setTab(t) {
  const pj = t === "proj";
  $("tabLog").classList.toggle("on", !pj); $("tabProj").classList.toggle("on", pj);
  $("tabLog").setAttribute("aria-selected", String(!pj)); $("tabProj").setAttribute("aria-selected", String(pj));
  $("proj").hidden = !pj; document.querySelector(".app").classList.toggle("pjmode", pj);
  if (pj) { pjFill(); $("proj").scrollTop = 0; } else render();
}
$("tabLog").onclick = () => setTab("log"); $("tabProj").onclick = () => setTab("proj");
window.PJtab = setTab;''')
main=rep(main,'''window.nkBack = () => {''','''window.nkBack = () => {
  if (!$("proj").hidden && $("pv").hidden && !document.querySelector(".sheet.on")) { setTab("log"); return true; }''')
# --- hướng dẫn sử dụng mới
import re as _re
new_help='''<div class="sheet help" id="help" role="dialog" aria-modal="true" aria-labelledby="hh"><div>
  <h3 id="hh">Hướng dẫn sử dụng</h3>
  <h4>Lần đầu</h4>
  <ol>
    <li>Mở tab <b>Thông tin dự án</b>, kiểm tra đơn vị quản lý, dự án, gói thầu, hạng mục, hợp đồng, nhà thầu và người lập nhật ký. App tự lưu khi nhập.</li>
    <li>Chạm nút chọn AI ở trên cùng (ví dụ <b>Gemini ▾</b>), chọn Gemini, Claude hoặc ChatGPT. App mở luôn app AI đó.</li>
    <li>App hỏi bật <b>bong bóng chat nổi</b>: bấm <b>Bật</b>, bật công tắc <b>Hiển thị trên ứng dụng khác</b>. Nếu công tắc bị mờ: bấm <b>Mở thông tin ứng dụng</b> → dấu <b>⋮</b> → <b>Cho phép cài đặt bị hạn chế</b>, rồi bật lại.</li>
  </ol>
  <h4>Hằng ngày</h4>
  <ol>
    <li>Dán báo cáo của nhà thầu vào ô <b>Tin nhắn</b> rồi gửi. App chép lệnh và mở app AI; bấm gửi trong app AI.</li>
    <li>AI trả lời xong, bấm <b>Sao chép</b> ở khối mã, rồi chạm <b>bong bóng nổi</b> để quay lại. App tự nhận kết quả (hoặc bấm <b>Dán</b> trên thanh chờ).</li>
    <li>Gửi ảnh hiện trường bằng biểu tượng ảnh (tối đa 6 ảnh, xếp theo giờ chụp) hoặc bấm <b>Không ảnh</b>: app xuất file nhật ký Excel ngay trên máy.</li>
    <li>Chạm thẻ file để mở bằng Excel, WPS…; <b>Xem nhanh</b> để xem ngay trong app; nút <b>↪</b> chuyển tiếp qua Zalo, Drive…; nút <b>↓</b> lưu vào Documents.</li>
    <li>Cần sửa thì nhắn tiếp, ví dụ “HM09 là 18 người”: app gửi lệnh đính chính sang AI. Đổi ảnh sau khi có file: <b>Xem / đổi ảnh</b> → <b>Cập nhật file</b>.</li>
    <li>Sang ngày khác bấm dấu <b>+</b> để bắt đầu báo cáo mới.</li>
  </ol>
  <h4>Mẹo</h4>
  <ol>
    <li>Chạm ảnh đại diện để đổi ảnh; chạm tiêu đề để đổi tên hiển thị.</li>
    <li>Kéo bong bóng nổi xuống đáy màn hình để tắt; bật lại trong nút chọn AI.</li>
    <li>Muốn app tự đọc báo cáo không cần chuyển app: nút chọn AI → <b>Tự đọc bằng khóa API…</b></li>
  </ol>
  <p style="color:var(--mute);font-size:13px">App miễn phí: tạo file, gán ảnh và xuất Excel chạy ngay trên điện thoại, không cần mạng. Chỉ bước đọc báo cáo là dùng app AI bạn chọn.</p>
  <button class="btn" id="helpClose">Đã hiểu</button>
</div></div>'''
body2=_re.sub(r'<div class="sheet" id="help".*?</div></div>', lambda m: new_help, body, count=1, flags=_re.S)
assert body2!=body and 'Hướng dẫn sử dụng' in body2
body=body2
