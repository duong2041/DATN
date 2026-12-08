# DentCare

DentCare là hệ thống quản lý phòng khám nha khoa cho đồ án tốt nghiệp. Phạm vi gồm tra cứu và đặt lịch, tiếp nhận, khám và lập bệnh án, tái khám, hóa đơn, thu tiền, báo cáo và quản trị quyền.

## Kiến trúc và cấu trúc

| Thư mục | Công nghệ và trách nhiệm |
|---|---|
| dentcare-api | Node.js, Express, Sequelize, MySQL 8. REST API, JWT, RBAC, model và nghiệp vụ. |
| dentcare-web | React/Vite. Website công khai, tài khoản, lịch hẹn, bệnh án, hóa đơn và tái khám. |
| dentcare-admin | React/Vite. Cổng bác sĩ, thu ngân và trang nội bộ theo quyền. |
| dentcare-mobile | Expo SDK 57, React Native, TypeScript. Cổng bệnh nhân và lịch làm việc bác sĩ. |
| scripts | Khởi động Windows và công cụ kiểm tra. |
| database | SQL schema mới và hướng dẫn khởi tạo của gói bàn giao. |

Khách hàng đặt và theo dõi lịch. Lễ tân chuyển trạng thái xác nhận và tiếp nhận. Bác sĩ khám, hoàn thành bệnh án và có thể lập chỉ định tái khám. Thu ngân lập hóa đơn từ bệnh án đủ điều kiện và ghi nhận thanh toán. Chủ phòng khám xem báo cáo, quản lý phòng khám điều phối lịch, nhân sự quản lý nhân viên, điều dưỡng có quyền đọc theo phân công. System Admin quản lý tài khoản, vai trò và vận hành kỹ thuật.

## Yêu cầu và cài đặt

- Môi trường kiểm tra là Windows, Node.js 24.14.0, npm 11.9.0, MySQL Server 8.0.
- Cài bằng `npm ci` lần lượt trong dentcare-api, dentcare-web, dentcare-admin và dentcare-mobile. Dự án dùng lockfile riêng cho mỗi ứng dụng.
- Sao chép `dentcare-api/.env.example` thành `dentcare-api/.env`. Điền thông tin kết nối, tạo hai JWT secret khác nhau. Worker nhắc hẹn, SMTP thật, cổng PayOS và push mặc định tắt trong mẫu.
- Mobile dùng `EXPO_PUBLIC_API_URL` nếu cần chỉ định API, ví dụ `http://192.168.1.10:5000/api` với IP LAN thực tế. Chỉ dùng biến này cho URL công khai.

## Cơ sở dữ liệu

**Máy mới phục vụ demo.** Tạo database rỗng `dentcare_db` trên MySQL cục bộ, charset utf8mb4 và collation utf8mb4_0900_as_cs. Nhập `database/schema.sql` bằng MySQL Workbench với database này được chọn. Từ dentcare-api, đặt biến môi trường `DENTCARE_DEMO_PASSWORD` bằng mật khẩu mẫu do người cài tự chọn, rồi chạy `node seeders/handover-demo.cjs --empty-local-demo`. Seed chỉ nhận database cục bộ, yêu cầu đủ 35 bảng rỗng và tạo các tài khoản `<role>@dentcare.example`. Các role dùng để demo gồm admin, owner, clinic_manager, hr_manager, dentist, nurse, receptionist, cashier, customer. Mật khẩu là giá trị người cài vừa đặt. Xóa biến khỏi phiên shell sau khi seed. Không chia sẻ tài khoản mẫu ở môi trường công khai.

**Máy đang có dữ liệu.** Giữ cấu hình hiện tại, không import schema và không chạy seed. SQL lịch sử ở thư mục gốc của workspace cũ chỉ có 16 bảng. Khi cần phục hồi hãy xác minh dump trong một schema mới trước, rồi dùng quy trình khôi phục được quản trị viên duyệt. Thư mục bản sao lưu vận hành nằm ngoài gói nộp.

## Khởi chạy

- API, tại dentcare-api chạy `npm start` (cổng 5000). Kiểm tra `/api/health` trả đúng MySQL và tên database.
- Website chạy `npm run dev` trong dentcare-web (cổng 3001). Admin chạy `npm run dev -- --port 3003 --strictPort` trong dentcare-admin. Khi API ở máy/cổng khác, cấu hình proxy theo vite.config.js.
- Mobile chạy `npm run web` để mở preview cổng 19006 hoặc `npm start` rồi mở Expo Go tương thích trên cùng Wi-Fi. Dùng IP LAN của API với thiết bị thật.
- Điểm vào gốc `npm run dev` trên Windows dùng script start-system.ps1. Script có thể khởi động **worker email riêng** nếu .env đang bật email. Để demo cô lập, dùng .env mẫu với tất cả kênh email tắt.

## Kiểm thử và build

- API chạy `npm test` trong dentcare-api. Xem [hướng dẫn test](dentcare-api/tests/README.md). Test tạo schema và principal MySQL riêng, yêu cầu quyền bootstrap tương ứng. Browser test dùng Edge, các cổng 3301/3303 và preview mobile 19006. Giữ các cổng này trống trước khi khởi chạy test.
- Admin chạy `npm run lint` và `npm run build`. Web chạy `npm run build`.
- Mobile chạy `npm run typecheck` và `npx expo export --platform web`. Việc export chỉ kiểm tra bản web được đóng gói.
- Khi triển khai, phục vụ Web và Admin qua HTTPS với SPA fallback, chuyển tiếp /api và tài nguyên cần thiết tới backend. Cấu hình CORS đúng origin và giữ secret ở backend. Cần lưu bền thư mục upload, sao lưu MySQL và xử lý worker như dịch vụ riêng. Tài liệu này mô tả cách chạy cục bộ, chưa xác minh triển khai hosting.

## Giới hạn

Đặt lại mật khẩu qua OTP đã có API, giao diện chưa đầy đủ. Mô phỏng thanh toán chỉ dùng để minh họa. PayOS có tích hợp tại quầy, cần cấu hình nhà cung cấp và kiểm chứng giao dịch riêng. Nhắc đến hạn cần worker đang chạy. Push ngoài ứng dụng chưa bật trong cấu hình mẫu. Trang cơ sở vật chất đọc nội dung tĩnh. Xem [báo cáo Use Case](BAO_CAO_PHAN_TICH_USE_CASE_DENTCARE.md) để tra luồng, vai trò và trạng thái từng chức năng.
