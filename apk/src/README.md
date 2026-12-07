# Mã nguồn app Nhật ký thi công

- head.html, body.html, main.js, builder.js: mã gốc chung (bản artifact trong Claude dùng nguyên 4 file này).
- make.py + patch2.py: biến mã gốc thành bản APK miễn phí (soạn lệnh cho AI, dán kết quả, chia sẻ Android) và ghi ra ../www/index.html.

Sửa xong chạy `python3 apk/src/make.py`, commit, push lên main: GitHub Actions tự dựng APK và cập nhật release `apk-latest`.
