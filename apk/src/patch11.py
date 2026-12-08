# APK 08/12 13:47: báo cáo bị hiểu nhầm là kết quả AI. Nguyên nhân: app chép LỆNH (có mẫu JSON "ngay": ...) vào bộ nhớ tạm;
# bàn phím gợi ý dán mục vừa chép, nên ô chat nhận cả lệnh -> looksJSON() (quá lỏng) coi là kết quả AI -> báo lỗi.
# Sửa: chỉ coi là kết quả AI khi đọc ra được JSON thật có ngày/data; lệnh dán nhầm thì lấy lại phần báo cáo trong đó.
main=rep(main,'const looksJSON = t => /\\{[\\s\\S]*"(ngay|data|loai)"\\s*:/.test(t);','''const PROMPT_HEAD = "Bạn là trợ lý lập NHẬT KÝ THI CÔNG";
const isPrompt = t => String(t || "").includes(PROMPT_HEAD);
function reportFromPrompt(t) {
  const k = t.indexOf("TIN NHẮN MỚI CỦA NGƯỜI DÙNG"); if (k < 0) return "";
  return t.slice(t.indexOf("\\n", k) + 1).replace(/^--- tin \\d+ ---\\s*$/gm, "").trim();
}
const looksJSON = t => {
  if (!t || isPrompt(t) || !/\\{[\\s\\S]*"(ngay|data|loai)"\\s*:/.test(t)) return false;
  const j = findJSON(t);
  return !!(j && typeof j === "object" && (j.ngay || j.data || j.loai));
};''')
main=rep(main,'''  if (looksJSON(t)) { S.awaitClip = 0; save(); setWanted(false); handleResult(t); return; }
  push({ role: "me", kind: "text", text: t });''','''  if (looksJSON(t)) { S.awaitClip = 0; save(); setWanted(false); handleResult(t); return; }
  if (isPrompt(t)) {
    const r = reportFromPrompt(t);
    if (!r) { toast("Đây là lệnh gửi AI, không phải báo cáo. Hãy dán báo cáo của nhà thầu."); return; }
    t = r; toast("Ô chat nhận nhầm lệnh gửi AI, app đã lấy lại phần báo cáo bên trong.");
  }
  push({ role: "me", kind: "text", text: t });''')
main=rep(main,'async function send() {\n  const t = msg.value.trim();','async function send() {\n  let t = msg.value.trim();')
main=rep(main,'''  if (isPrompt(t)) {
    const r = reportFromPrompt(t);''','''  if (!isPrompt(t) && /^\\s*(```|\\{)/.test(t)) { handleResult(t); return; }
  if (isPrompt(t)) {
    const r = reportFromPrompt(t);''')
# mọi tin Nguyện tự gửi đều hiện thành bong bóng trong chat (kể cả khi dán kết quả AI)
main=rep(main,'''  if (looksJSON(t)) { S.awaitClip = 0; save(); setWanted(false); handleResult(t); return; }
  if (!isPrompt(t) && /^\\s*(```|\\{)/.test(t)) { handleResult(t); return; }''','''  const meShort = s => push({ role: "me", kind: "text", text: s.length > 300 ? "📋 Kết quả AI dán vào (" + s.length + " ký tự)" : s });
  if (looksJSON(t)) { meShort(t); S.awaitClip = 0; save(); setWanted(false); handleResult(t); return; }
  if (!isPrompt(t) && /^\\s*(```|\\{)/.test(t)) { meShort(t); handleResult(t); return; }''')
