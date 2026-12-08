# DentCare — Website khách hàng

React/Vite, responsive điện thoại/máy tính. API mặc định /api; Vite proxy tới http://localhost:5000. Có thể đặt API_PROXY_TARGET hoặc VITE_API_URL khi triển khai.

    npm ci
    npm run dev
    npm run build

URL http://localhost:3001. Triển khai SPA cần fallback về index.html và proxy /api tới backend.

Trang chủ/giới thiệu, danh sách/chi tiết dịch vụ và bác sĩ, đăng ký/đăng nhập, hồ sơ cá nhân, đặt/hủy lịch, lịch hẹn, bệnh án/đơn thuốc, hóa đơn và thông báo. Các danh mục lấy từ API, dữ liệu riêng được dentcare-api lọc theo chủ sở hữu.

Lịch làm việc phải được Admin nhập thật. Nếu chưa có ca nhận khám, giao diện báo rõ; không tự tạo giờ giả. Khi đặt trùng, API từ chối và giao diện tải lại giờ trống. Giá là tham khảo, thanh toán do thu ngân ghi nhận.

Kiểm tra sau thay đổi: npm run build và bộ kiểm thử API dentcare-api; node scripts/main-system-browser.cjs từ root kiểm tra runtime chính. Xem PROJECT_FINAL_REPORT.md tại root cho kết quả mới nhất.
