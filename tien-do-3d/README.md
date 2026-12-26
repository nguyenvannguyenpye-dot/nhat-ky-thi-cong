# Tiến độ 3D (bản máy tính Windows)

Mô hình 3D của công trình tô màu theo tiến độ thực tế, so với tiến độ được duyệt. Electron + three.js, chạy ngoại tuyến.

- `app/engine.js`: đọc file tiến độ, quan hệ trước – sau, dự báo, dự trữ, cảnh báo (theo quy tắc, không gọi AI).
- `app/view.js`: khung nhìn 3D. `app/app.js`: giao diện. `app/xlsx.js`: đọc .xlsx.
- `app/site.html`, `app/site.js`: mặt bằng tổng thể nhiều hạng mục, đọc `TMB*.json` (ảnh mặt bằng, vùng nhà, số liệu kèm sẵn). `app/curve.js`: biểu đồ dùng chung.
- Khối 3D chỉ hiện phần đã làm tới ngày đang xem; nút "Phần chưa làm" hiện mờ phần còn lại.
- `app/data/` KHÔNG nằm trong kho vì kho công khai: cần `<mã>.model.json` (khối 3D gắn mã công tác) và `seed.json` (số liệu kèm sẵn, có thể bỏ). Bộ cài không chứa thư mục này: phần mềm tự tìm `HM*.json` trong Tải xuống, Desktop, hoặc hỏi chọn file. `test/HM99.model.json` là nhà giả để thử.

```
npm install
npm run bundle   # đóng gói three.js
npm test
npm start
npm run build    # ra dist/TienDo3D-CaiDat.exe và dist/TienDo3D-ChayNgay.exe
```
