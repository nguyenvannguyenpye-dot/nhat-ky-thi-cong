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

## Hồ sơ công trình

- `app/hoso.js`: danh mục loại hồ sơ, 8 bước từ bàn giao mặt bằng đến quyết toán, việc còn thiếu, lịch sử, lý lịch PDF, biên bản Word. `app/hoso-ui.js`: giao diện.
- Mỗi hồ sơ gắn với công tác (`codes`) và có thể chỉ cho một số cấu kiện (`els`). Không gắn công tác nào là hồ sơ chung của hạng mục.
- Dữ liệu ở `Documents/Hồ sơ Tiến độ 3D/<mã hạng mục>/ho-so.json` (đổi được trong Nguồn dữ liệu), file kèm được chép vào cùng thư mục, mỗi ngày có một bản trong `sao-luu`. Xóa hồ sơ thì file chuyển vào `da-xoa`.
- Hạng mục có tiến độ nhưng chưa có mô hình 3D vẫn mở được từ mặt bằng để quản lý công tác và hồ sơ.

## Chỉnh sửa trên 3D

- `app/sua.js`: mỗi lần sửa là một mục trong nhật ký, chạy lại lên mô hình gốc để ra mô hình đang dùng. Chỗ sửa nhận theo nội dung hình, nên nhận bản mô hình mới vẫn giữ được; bản mới đổi đúng chỗ đó thì báo để người dùng chọn.
- `sua-mo-hinh.js` (tiến trình chính): lưu ở `<hồ sơ>/<mã>/sua-mo-hinh.json`, sao lưu từng ngày, bản lưu riêng ở `ban-rieng`. File mô hình gốc không bị ghi đè; bản mô hình cũ giữ trong `mo-hinh/cu` của thư mục dữ liệu phần mềm.
- `app/sua-ui.js`: bảng Chỉnh sửa, và hàm `ghi` để Claude sửa thẳng vào mô hình đang mở (`ket-noi.js`, các công cụ khai báo `readOnlyHint: false` trong `ket-noi/cong-cu.js`). Tắt được quyền này trong Nguồn dữ liệu.
- Số nhập trên 3D chỉ để đối chiếu, % chính thức theo file tiến độ. Phần mềm không ghi vào file tiến độ, bảng giám sát.

Kéo chuột (`keo` trong `app/sua-ui.js`, tay cầm vẽ trong `app/view.js`): mũi tên để dời, ô trên mặt để đổi kích thước, bước 5 cm (Shift 1 cm), dính trục và cao độ tầng (Alt để không dính). Lần đổi kích thước ghi `mep: 1` thì chỉ mặt bị kéo dời đi, bề dày dầm, vách giữ nguyên; cốt thép, ván khuôn trong `kc` tính lại theo hình mới, giữ đường kính và khoảng cách.

## Chế độ xem (0.12)

- `app/che-do-3d.js`: chia nhóm khối, vẽ nét viền, X-quang, mặt cắt. `app/che-do-ui.js`: thanh Kết cấu, Xây thô, Hoàn thiện, X-quang, Cắt, Trong nhà và thẻ định danh (`S.theMau` dùng chung cho khung bên phải, đi bộ).
- Mô hình có thể kèm tiến độ giả định: `seed.giaDinh: true`. Khối có `ho`, `hoMo`, `hoDong`: khoét nền cỏ từ bước mở tới bước lấp. `kc.ho`: hố đào chung, `kc.gh`: giới hạn vùng đào.
- Đi bộ: lăn chuột giữa để tới, lui.

## Đo, đi bộ, định danh

- `app/cong-cu-3d.js`: giao diện đo, đi bộ, thẻ định danh, bảng cao độ. `app/do.js`: phép đo.
- `app/di-bo.js`: mặt sàn đứng được, tường cột chặn, leo bậc tới 45 cm, tính trên hình đang hiện theo ngày.
- `app/dinh-danh.js`: đọc `<mã>_..._dinh-danh.json` (`caoDo`, `cauKien`), để cạnh file tiến độ, trong Tải xuống, màn hình hoặc Drive. File này không nằm trong kho.

## Khối lượng

`app/khoi-luong.js`, `app/khoi-luong-ui.js`: đọc `<mã>_chia-khoi-luong*.xlsx` (một tờ có cột STT, Nội dung, Đơn vị, Mã công tác, Tỷ lệ; một tờ có STT, Nội dung, Đơn vị, Hợp đồng, Điều chỉnh, Đơn giá). File này không nằm trong kho. Số nhập tay và sổ phát sinh lưu trong `ho-so.json`.

## Mẫu biên bản Word

File riêng `MAU*.json` (không nằm trong kho) chứa các mẫu Word có ô dạng `{{TEN}}`. Phần mềm tự nhận file này như file mô hình, tách mẫu vào `Hồ sơ Tiến độ 3D/Mẫu biên bản` (sửa được bằng Word, file đã có không bị ghi đè) và điền số liệu khi bấm "Tạo biên bản theo mẫu dự án". Loại chưa có mẫu thì dùng mẫu kèm phần mềm. "Xem ví dụ" trong tab Hồ sơ mở bộ hồ sơ mẫu, không lưu vào hồ sơ thật.

## Khối lượng, lỗi hiện trường, phân tích dự báo (0.5.0)

- Khối lượng thiết kế và thực hiện nhập theo công tác (`vol` trong `ho-so.json`); nghiệm thu, thanh toán, phát sinh lấy từ hồ sơ đã ký (`kl`). Phần trăm chính thức vẫn theo file tiến độ, lệch từ 5% thì cảnh báo.
- `loi-doc.js` đọc file sao lưu Defect list và file chuyển của Chụp lỗi nhanh; `app/loi.js` tìm cấu kiện theo tên tầng, trục.
- `app/phan-tich.js` nêu nguyên nhân chậm và gợi ý bằng quy tắc cố định. Người dùng bấm Chốt mới thành quyết định.

## Nguồn số liệu và báo cáo (0.9.0)

- File tiến độ, bảng giám sát chung và nhật ký được tìm trên máy và trong thư mục Google Drive đã chọn (Drive cho máy tính). File lưu sau cùng được dùng; % của các mã trùng nhau lấy theo file lưu sau.
- File đọc được từ Drive có một bản trong `userData/ban-luu`, dùng khi Drive mất kết nối. Cứ 3 giây (Drive: khoảng 10 giây) phần mềm xem file có đổi không rồi tự nạp.
- Tỷ trọng công tác theo cột "Tổng thời gian" của bảng giám sát, % kế hoạch tính từ thứ Hai đến thứ Bảy, giống báo cáo tuần.
- `app/bao-cao.js`: báo cáo ngày, tuần, tháng, xuất PDF và Excel (ExcelJS) vào `<thư mục hồ sơ>/<mã>/xuat/Bao cao`. Chữ sửa tay lưu ở `userData/bao-cao-<mã>.json`.

## Trình tự và mặt bằng 3D (0.9.1)

- Hình 3D giữ đúng trình tự: giáo đạt 50% mới lắp ván khuôn dầm sàn, ván khuôn đạt 50% mới lắp thép và chỉ trên phần đã có ván khuôn, thép đủ mới đổ bê tông. % trong file không đổi; file ghi ngược thì có cảnh báo "Sai trình tự".
- Cây chống, giáo không nằm trong bê tông, chân tựa trên sàn thật (`test/buoc.test.js`). Đây là hình minh họa, không thay bản vẽ biện pháp.
- Bảng giám sát để trống cột Mã WBS thì đọc theo tiêu đề `BX-HMxx` phía trên. Dòng gạch đầu dòng là việc con. Hạng mục có nhiều ô % trống ở công tác đã qua hạn thì ghi "Chưa ghi đủ %" và không cộng vào số chung.
- Mặt bằng tổng thể 3D: khung Thực tế hiện khối lượng tới đúng phần đã làm, khung Hoàn thành hiện công trình khi xong. Hạng mục chưa có mô hình là khối minh họa dựng từ đường bao; số tầng ghi ở `tang`, `tangs` trong file mặt bằng.
- Đọc được lối tắt `.lnk` của Google Drive trên Windows.

## Vật liệu và ảnh hiện trường (0.9.2)

- Khối hiện theo vật liệu (bê tông, gạch, trát, thép, ván, giáo), nút **Vật liệu | Tiến độ** đổi cách tô. Vân vẽ bằng canvas trong `app/view.js`, không kèm file ảnh.
- `app/anh.js`, `app/anh-ui.js`: đọc file `ANH-YYYY-MM-DD.json` (cấu trúc ghi đầu file `app/anh.js`) trong thư mục Tải xuống, Màn hình, thư mục báo cáo tuần hoặc Drive. Số % chỉ đổi khi người dùng duyệt, lưu ở trường `anh` của `ho-so.json`, và hết hiệu lực khi file tiến độ ghi số mới.
- Ván khuôn, giáo dầm sàn (khối có bước `thaoch`) chỉ tháo khi có xác nhận: `xacNhan` trong mô hình, duyệt từ ảnh, hoặc nút trong thẻ Các bước. Kế hoạch vẫn tính theo số ngày.
- Mô hình: `xk` là mã đổ sàn tựa lên cột (sàn đã đổ thì cột coi như xong), `pv` là đoạn % của mã mà khối đó ứng với.
