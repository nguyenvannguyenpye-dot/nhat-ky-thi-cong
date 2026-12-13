# Nhật ký thi công – bản máy tính Windows (Electron)

Dùng chung giao diện và mã với app điện thoại (`apk/www/index.html`), thêm phần máy tính trong `desktop.js`:
- Tự lưu nhật ký vào `D:\THE ANAM\8. NHẬT KÝ THI CÔNG` (đổi được trong ⚙) và thư mục Google Drive đồng bộ (nếu chọn). Ổ D chưa sẵn sàng thì giữ bản chờ và tự lưu bù.
- Tự lấy ảnh đúng ngày báo cáo từ thư mục ảnh (theo giờ chụp EXIF).
- Đọc thư mục nhật ký vào thư viện cho tab Báo cáo tuần.
- Tab Báo cáo tháng (`monthly.js`) theo mẫu báo cáo giám sát thi công tháng HM08, HM09 (6 sheet). Tự đọc file tiến độ BAI XEP PROJECT OS trong Google Drive trên máy, lưu mốc % thực tế từng công tác (kv `tdtask`).
- Chạm thẻ file mở bằng Excel; nút chuyển tiếp mở thư mục chứa file; nút tải về = Lưu thành…

Dựng: `python3 make-desktop.py` (ghi `app/`), `npm start` để chạy thử, GitHub Actions `desktop.yml` dựng file .exe (release `desktop-latest`).
