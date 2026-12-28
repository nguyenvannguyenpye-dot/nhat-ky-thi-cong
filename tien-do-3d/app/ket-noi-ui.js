// Dòng "Kết nối với Claude" trong hộp Nguồn dữ liệu, dùng chung cho hai màn.
window.KetNoi = {
  async dong() { const k = await PC.knGet(); return `<div class="row"><div>Kết nối với Claude<span id="knT">${this.chu(k)}</span></div><button id="knB">${k.bat ? "Tắt" : "Bật"}</button><button id="knC">Cài vào Claude</button></div>`; },
  chu: k => !k.bat ? "Đang tắt, Claude không đọc được số liệu" : k.loi ? "Chưa mở được: " + k.loi.replace(/[&<>]/g, "") : `Đang bật, Claude chỉ đọc, không sửa số liệu. ${k.lan ? "Lần hỏi gần nhất " + window.Engine.luc(k.lan) : "Chưa có câu hỏi nào từ lúc mở phần mềm"}`,
  gan(D, toast) {
    const $ = id => D.querySelector("#" + id); $("knB").onclick = async () => { const k = await PC.knBat($("knB").textContent === "Bật"); $("knB").textContent = k.bat ? "Tắt" : "Bật"; $("knT").innerHTML = this.chu(k); };
    $("knC").onclick = async () => { const r = await PC.knCai(); toast(r.err ? "Chưa mở được file cài: " + r.err : `Đã lưu ${r.name} vào thư mục Tải xuống. Claude mở ra thì bấm Cài đặt (Install). Nếu không tự mở, vào Claude > Cài đặt > Extensions > Advanced settings > Install Extension rồi chọn file này.`, 15000); };
  }
};
