// Dòng "Kết nối với Claude" trong hộp Nguồn dữ liệu, dùng chung cho hai màn.
window.KetNoi = {
  async dong() { const k = await PC.knGet(); return `<div class="row"><div>Kết nối với Claude<span id="knT">${this.chu(k)}</span></div>${k.bat ? `<button id="knG" aria-pressed="${k.ghi !== false}">${k.ghi !== false ? "Tắt quyền sửa 3D" : "Cho sửa 3D"}</button>` : ""}<button id="knB">${k.bat ? "Tắt" : "Bật"}</button><button id="knC">Cài vào Claude</button></div>`; },
  chu: k => !k.bat ? "Đang tắt, Claude không đọc được số liệu" : k.loi ? "Chưa mở được: " + k.loi.replace(/[&<>]/g, "") : `Đang bật. ${k.ghi !== false ? "Claude đọc số liệu và sửa được mô hình 3D, không sửa file tiến độ" : "Claude chỉ đọc, không sửa mô hình"}. ${k.lan ? "Lần hỏi gần nhất " + window.Engine.luc(k.lan) : "Chưa có câu hỏi nào từ lúc mở phần mềm"}`,
  gan(D, toast) {
    const $ = id => D.querySelector("#" + id); if ($("knG")) $("knG").onclick = async () => { const k = await PC.knGhi($("knG").getAttribute("aria-pressed") !== "true"); $("knG").setAttribute("aria-pressed", k.ghi); $("knG").textContent = k.ghi ? "Tắt quyền sửa 3D" : "Cho sửa 3D"; $("knT").innerHTML = this.chu(k); }; $("knB").onclick = async () => { const k = await PC.knBat($("knB").textContent === "Bật"); $("knB").textContent = k.bat ? "Tắt" : "Bật"; if ($("knG")) $("knG").hidden = !k.bat; $("knT").innerHTML = this.chu(k); };
    $("knC").onclick = async () => { const r = await PC.knCai(); toast(r.err ? "Chưa mở được file cài: " + r.err : `Đã lưu ${r.name} vào thư mục Tải xuống. Claude mở ra thì bấm Cài đặt (Install). Nếu không tự mở, vào Claude > Settings > Desktop app > Extensions, bấm Manage rồi kéo thả file này vào.`, 15000); };
  }
};
