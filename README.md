# Nhật ký thi công

App điện thoại kiểu Zalo: dán báo cáo thi công từ Zalo, AI (Gemini, GPT qua OpenRouter, hoặc Claude) sắp xếp theo mẫu Ban QLDA Bãi Xép, xuất file `Nhat-ky-thi-cong_DD-MM-YYYY.xlsx`.

- Khóa AI do người dùng nhập trong app, chỉ lưu trên điện thoại (localStorage). Kho này không chứa khóa nào.
- Mở được khi không có mạng nhờ service worker (`sw.js`).
- `exceljs.min.js`: ExcelJS 4.4.0 (MIT).
