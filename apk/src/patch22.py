# patch22 (15/12/2026): tab Dự án quản lý NHIỀU nhà thầu / gói thầu.
# - Danh sách nhà thầu lưu localStorage "nk-pkgs" [{id, pkg, contractor, bdh, contract, contractDate, items, area, start, finish}],
#   nhà thầu đang chọn ở "nk-pkg-cur". Lần đầu tự tạo từ thông tin cũ trong "nk-proj".
# - PJget() = thông tin chung + nhà thầu đang chọn (lệnh AI, file Excel, báo cáo tuần dùng nhà thầu đang chọn).
# - PJsave() vẫn ghi đủ vào "nk-proj" (giữ tương thích) và ghi phần gói thầu vào nhà thầu đang chọn.
main = rep(main, '''function PJget() { let o = {}; try { o = JSON.parse(localStorage.getItem("nk-proj") || "{}"); } catch (e) {} return Object.assign({}, PJ_DEF, o); }
function PJsave(o) { try { localStorage.setItem("nk-proj", JSON.stringify(o)); } catch (e) {} }''',
'''const PKG_KEYS = ["pkg", "contractor", "bdh", "contract", "contractDate", "items", "area", "start", "finish"];
function PJraw() { let o = {}; try { o = JSON.parse(localStorage.getItem("nk-proj") || "{}"); } catch (e) {} return o; }
function PKlist() {
  try { const a = JSON.parse(localStorage.getItem("nk-pkgs") || "null"); if (Array.isArray(a) && a.length) return a; } catch (e) {}
  const b = Object.assign({}, PJ_DEF, PJraw()), p = { id: "g1" }; PKG_KEYS.forEach(k => { p[k] = b[k]; }); return [p];
}
function PKsaveList(a) { try { localStorage.setItem("nk-pkgs", JSON.stringify(a)); } catch (e) {} }
function PKcur() { const a = PKlist(), id = localStorage.getItem("nk-pkg-cur"); return a.find(x => x.id === id) || a[0]; }
function PKsetCur(id) { try { localStorage.setItem("nk-pkg-cur", id); } catch (e) {} }
function PJget() { const c = Object.assign({}, PKcur()); delete c.id; return Object.assign({}, PJ_DEF, PJraw(), c); }
function PJsave(o) {
  const a = PKlist(), cur = PKcur(), i = Math.max(0, a.findIndex(x => x.id === cur.id)), p = Object.assign({}, a[i]);
  PKG_KEYS.forEach(k => { if (k in o) p[k] = o[k]; }); a[i] = p; PKsaveList(a); PKsetCur(p.id);
  const r = Object.assign({}, o); delete r.id;
  try { localStorage.setItem("nk-proj", JSON.stringify(r)); } catch (e) {}
}''')
body = rep(body, '''<section id="proj" class="proj" hidden>
''', '''<section id="proj" class="proj" hidden>
  <div class="pjcard"><h4>Nhà thầu / gói thầu</h4>
    <div id="pk_list" class="pklist" role="radiogroup" aria-label="Chọn nhà thầu"></div>
    <div class="pj2"><button class="pjadd" id="pk_add" type="button">+ Thêm nhà thầu</button><button class="pjadd pkdel" id="pk_del" type="button">Xóa nhà thầu này</button></div>
    <p class="pjnote pkn">Chọn nhà thầu đang lập nhật ký. Gói thầu, khu vực, hạng mục, hợp đồng, nhà thầu và tiến độ bên dưới là của nhà thầu đang chọn; lệnh gửi AI và file Excel dùng nhà thầu này.</p>
  </div>
''')
head = rep(head, '</style>', '''.pklist{display:flex;flex-direction:column;gap:8px;margin-top:10px}
.pk{display:flex;align-items:center;gap:10px;text-align:left;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:12px;padding:9px 12px;font:15px Roboto,sans-serif;cursor:pointer;width:100%}
.pk i{flex:none;width:18px;height:18px;border-radius:50%;border:2px solid var(--mute);box-sizing:border-box}
.pk.on{border-color:var(--blue);background:light-dark(#eef4ff,#1b2838)}.pk.on i{border:5px solid var(--blue)}
.pk span{display:flex;flex-direction:column;min-width:0}.pk b{font-weight:500;overflow:hidden;text-overflow:ellipsis}
.pk small{color:var(--mute);font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pjadd.pkdel{border-color:#c0392b;color:#c0392b}.pjadd.pkdel[disabled]{opacity:.35}
.pkn{margin:10px 2px 0!important}
</style>''')
main = rep(main, '''function pjFill() {
  const o = PJget();''', '''function pkUI() {
  const box = $("pk_list"); if (!box) return; box.textContent = "";
  const a = PKlist(), cur = PKcur();
  a.forEach((p, i) => {
    const b = el("button", "pk" + (p.id === cur.id ? " on" : "")); b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(p.id === cur.id));
    const t = el("span"); t.append(el("b", null, p.contractor || "Nhà thầu " + (i + 1)), el("small", null, [p.pkg, (p.items || []).map(x => x[0]).filter(Boolean).join(", ")].filter(Boolean).join(" · ") || "Chưa nhập gói thầu"));
    b.append(el("i"), t);
    b.onclick = () => { if (p.id === cur.id) return; PKsetCur(p.id); const o = PJget(); try { localStorage.setItem("nk-proj", JSON.stringify(o)); } catch (e) {} pjFill(); applyProf(); toast("Đang lập nhật ký cho " + (p.contractor || "nhà thầu " + (i + 1)) + "."); };
    box.append(b);
  });
  $("pk_del").disabled = a.length < 2;
}
function pjFill() {
  pkUI();
  const o = PJget();''')
main = rep(main, '''  PJsave(o); pjDays(o); applyProf();
''', '''  PJsave(o); pjDays(o); applyProf(); pkUI();
''')
main = rep(main, '''$("pj_reset").onclick =''', '''$("pk_add").onclick = () => {
  pjCollect();
  const a = PKlist(), id = "g" + Date.now().toString(36);
  a.push({ id, pkg: "", contractor: "", bdh: "", contract: "", contractDate: "", items: [["", ""]], area: "", start: "", finish: "" });
  PKsaveList(a); PKsetCur(id); try { localStorage.setItem("nk-proj", JSON.stringify(PJget())); } catch (e) {}
  pjFill(); applyProf(); $("pj_contractor").scrollIntoView({ block: "center" }); $("pj_contractor").focus();
  toast("Đã thêm nhà thầu mới. Nhập tên nhà thầu, gói thầu, hạng mục và hợp đồng.");
};
$("pk_del").onclick = () => {
  const a = PKlist(); if (a.length < 2) return;
  const cur = PKcur(), name = cur.contractor || "nhà thầu này";
  if (!window.confirm("Xóa " + name + " khỏi danh sách? Các file nhật ký đã xuất vẫn giữ nguyên.")) return;
  const b = a.filter(x => x.id !== cur.id); PKsaveList(b); PKsetCur(b[0].id);
  try { localStorage.setItem("nk-proj", JSON.stringify(PJget())); } catch (e) {}
  pjFill(); applyProf(); toast("Đã xóa " + name + ".");
};
$("pj_reset").onclick =''')
main = rep(main, '''$("pj_reset").onclick = () => { try { localStorage.removeItem("nk-proj"); } catch (e) {} pjFill();''',
'''$("pj_reset").onclick = () => { try { localStorage.removeItem("nk-proj"); const a = PKlist(), cur = PKcur(), i = a.findIndex(x => x.id === cur.id), p = { id: cur.id }; PKG_KEYS.forEach(k => { p[k] = PJ_DEF[k]; }); a[i] = p; PKsaveList(a); } catch (e) {} pjFill();''')
