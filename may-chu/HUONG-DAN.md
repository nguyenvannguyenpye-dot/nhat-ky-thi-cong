# Dựng máy chủ AI riêng (Ollama) cho app Nhật ký thi công

Máy chủ chạy trên một máy tính Windows của bạn. App trên điện thoại gửi báo cáo về máy này, máy đọc bằng AI rồi trả kết quả. Miễn phí, không cần khóa API, dữ liệu không rời máy của bạn.

## Cần có
- Máy tính Windows 10/11 bật suốt khi cần dùng app, RAM từ 16 GB (có card đồ họa NVIDIA càng nhanh).
- Ổ đĩa trống khoảng 6 GB.

## Bước 1: Cài Ollama
1. Tải và cài từ https://ollama.com/download (bản Windows).
2. Mở **Command Prompt** (gõ `cmd` ở ô tìm kiếm), chạy:
   ```
   ollama pull qwen2.5:7b
   ```
   Đợi tải xong (khoảng 4,7 GB). Máy yếu (8 GB RAM) thì dùng `ollama pull qwen2.5:3b` (nhanh hơn, kém chính xác hơn).

## Bước 2: Cài Cloudflare Tunnel (để điện thoại ở công trường gọi được về máy)
1. Trong Command Prompt chạy: `winget install --id Cloudflare.cloudflared`
2. Đóng rồi mở lại Command Prompt.

## Bước 3: Chạy máy chủ
Nhấp đúp file `chay-may-chu.bat` (đi kèm hướng dẫn này). Cửa sổ hiện một dòng địa chỉ dạng:
```
https://ten-ngau-nhien.trycloudflare.com
```
Giữ cửa sổ này mở trong lúc dùng app.

## Bước 4: Nối app
Trong app: bấm **Chọn AI** → **Máy chủ riêng** → dán địa chỉ ở bước 3 → **Lưu và thử**. Thấy "Đã kết nối Máy chủ riêng" là xong. Ai có địa chỉ này cũng dùng được máy chủ của bạn, nên chỉ đưa cho người cần dùng.

## Lưu ý
- Địa chỉ `trycloudflare.com` **đổi mỗi lần chạy lại** file .bat. Khi đổi, dán lại địa chỉ mới trong app. Muốn địa chỉ cố định thì cần tài khoản Cloudflare và một tên miền riêng (tạo "named tunnel").
- Máy tắt, ngủ hoặc mất mạng thì app báo lỗi; khi đó chọn tạm Gemini trong app.
- Tắt chế độ ngủ của máy: Settings → System → Power → Sleep: Never.
- Máy không có card đồ họa: mỗi báo cáo mất khoảng 1–3 phút.
