# Ảnh cơ sở vật chất DentCare

Ảnh thật đặt trong dentcare-web/public/images/facilities/.
Có thể dùng năm thư mục overview, reception, treatment, equipment, sterilization hoặc đặt ảnh trực tiếp ở thư mục gốc.

Mở dentcare-web/src/Facilities.jsx, tìm const areaPhotos.
Thêm nhiều thẻ <img> vào danh sách của khu vực tương ứng, ví dụ:
reception: [
  <img key="le-tan-1" src="/images/facilities/le-tan.jpg" alt="Khu vực lễ tân DentCare" />,
  <img key="le-tan-2" src="/images/facilities/reception/02-tiep-don.jpg" alt="Không gian tiếp đón DentCare" />,
],
Ảnh đầu tiên là ảnh bìa; mọi ảnh đều nằm trong gallery.
Mỗi ảnh có key riêng, src đúng tên file (phân biệt chữ hoa/thường khi triển khai), alt mô tả ảnh.
Các dòng ví dụ đang comment để không yêu cầu file ảnh chưa tồn tại. Chỉ bỏ // khi đã thêm ảnh thật.
Thêm ảnh vào thư mục chưa đủ: phải thêm thẻ img trong JSX.
Thay ảnh cùng tên hoặc cập nhật src trong JSX khi đổi tên file.
Khuyến nghị ảnh ngang 1600–2400 px, dung lượng dưới 1 MB.
Tiêu đề, mô tả và thứ tự khu vực nằm trong dentcare-web/src/data/facilities.js.
Dev tải lại khi sửa JSX; production cần npm run build và triển khai lại dist.
Không dùng Admin, database, API cơ sở vật chất hoặc upload.