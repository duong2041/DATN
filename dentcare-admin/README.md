# DentCare Admin

React/Vite, dùng API http://localhost:5000/api (có thể đặt VITE_API_URL).

    npm ci
    npm run dev
    npm run lint
    npm run build

URL http://localhost:3003, strictPort. Khởi động toàn hệ thống bằng scripts/start-system.ps1 tại root. Backend cần CLIENT_ADMIN_URL=http://localhost:3003.

Các trang: Dashboard, lịch hẹn, bệnh nhân, bệnh án, hóa đơn, nhân viên, thuốc, dịch vụ/chuyên khoa, lịch làm việc, báo cáo và thông báo. Quyền truy cập được kiểm tra ở cả giao diện lẫn backend.

Build chuẩn ở dist. Cấu hình Vite chính là vite.config.js; kiểm thử trình duyệt dùng scripts/portal-browser.cjs. Kiểm thử menu bằng node scripts/main-system-browser.cjs từ root; kiểm thử API/CRUD bằng npm test trong dentcare-api trên database riêng.
