# DentCare Mobile

Ứng dụng React Native + Expo SDK 57 + TypeScript, dùng cùng dentcare-api với admin và website khách hàng. Các luồng chính dùng màn hình native, không mở website hay WebView thay thế.

## Chạy trên điện thoại bằng Expo Go

1. Máy tính và điện thoại cùng Wi-Fi. Cài [Expo Go tương thích SDK 57](https://expo.dev/go).
2. Tại `D:\DATN`, chạy `powershell -File scripts/start-system.ps1 -SkipWorker` nếu các server chưa chạy. Script dùng MySQL dentcare_db; không seed/reset/sync database.
3. Chạy ipconfig trên máy tính để lấy IPv4 Wi-Fi hiện tại; trong Expo Go mở exp://<IPv4>:19006. Không dùng địa chỉ IP lưu từ phiên cũ.
4. Đăng nhập bằng tài khoản khách hàng hiện có trong MySQL hoặc tự đăng ký tài khoản của bạn.

Khi IP Wi-Fi thay đổi, dùng `ipconfig` để xem IPv4 rồi thay IP trong đường dẫn Expo Go. API mặc định tự lấy host từ Metro và gọi cổng 5000. Không dùng localhost làm địa chỉ dentcare-api trên điện thoại thật.

Nếu muốn tự chạy Metro ở terminal để xem QR, khi cổng 19006 đang trống:

```powershell
cd D:\DATN\dentcare-mobile
npx expo start --lan --port 19006
```

Nếu dentcare-api ở máy khác, tạo `.env` từ `.env.example`, đặt `EXPO_PUBLIC_API_URL=http://<IP-backend>:5000/api`, rồi khởi động lại Metro. `EXPO_PUBLIC_*` là cấu hình công khai, không đặt mật khẩu/JWT secret trong đó.

Kiểm tra kết nối từ trình duyệt điện thoại: `http://<IPv4>:5000/api/health` phải trả `status: OK`. Nếu không truy cập được, kiểm tra cùng Wi-Fi và quyền mạng Private của Node.js trong Windows Firewall. Không cần tắt firewall. Chế độ tunnel của Expo không tự tunnel backend.

Hướng dẫn nền tảng: [Expo – Start developing](https://docs.expo.dev/get-started/start-developing/).

## Màn hình đã có

- Khám phá, danh sách/tìm kiếm/chi tiết dịch vụ và bác sĩ.
- Đăng ký, đăng nhập, đăng xuất; lưu phiên và tự làm mới access token.
- Hồ sơ cá nhân: tên, điện thoại, ngày sinh, giới tính, địa chỉ.
- Đặt lịch: dịch vụ, bác sĩ, ngày native, giờ trống, nội dung tư vấn.
- Lịch hẹn riêng, chi tiết, lọc/phân trang; xác nhận hủy theo quyền/nghiệp vụ backend.
- Bệnh án, điều trị và đơn thuốc: tên thuốc, liều dùng, số ngày/số lượng, hướng dẫn của bác sĩ.
- Hóa đơn, chi tiết dịch vụ/thuốc, giảm giá, đã trả/còn phải trả, trạng thái thanh toán.
- Thông báo, phân trang, đánh dấu từng thông báo/tất cả đã đọc.

Thanh toán là xem khoản thu đã được phòng khám ghi nhận. Backend chưa có cổng thanh toán online; app không giả lập giao dịch ngân hàng. Thông báo hiện dùng API trong app, chưa có push notification khi app đóng.

## Kiến trúc

- `App.tsx`: shell, tab/stack điều hướng, nút quay lại Android, chặn màn hình riêng khi chưa đăng nhập.
- `src/auth.tsx`: phiên đăng nhập và hồ sơ hiện tại.
- `src/api.ts`: API dùng chung dentcare-api, timeout, refresh token một lần cho các request đồng thời, xử lý hết phiên.
- `src/storage.ts`: SecureStore trên Android/iOS. `storage.web.ts`: sessionStorage cho bản xem trước web.
- `src/types.ts`: cấu trúc response API, không truy cập database trực tiếp.
- `src/hooks.ts`, `components.tsx`, `ui.tsx`: tải dữ liệu, loading/error/empty/retry, định dạng, UI dùng chung.
- `src/DateField.tsx`: date picker native; `.web.tsx`: trường ngày cho kiểm thử trình duyệt.
- `src/screens/*`: các luồng nghiệp vụ tách theo chức năng.

Backend luôn quyết định quyền sở hữu; không dựa vào bộ lọc trên client để bảo vệ dữ liệu. Hồ sơ khám chỉ đọc; khách hàng không tự sửa chẩn đoán hoặc đơn thuốc.

## Kiểm tra

```powershell
npm run typecheck
npx expo install --check
npx expo export --platform all --output-dir dist
npm audit
```

Tại root: node scripts/main-system-browser.cjs kiểm tra mobile web preview gọi dentcare-api chính. Chạy npm test trong dentcare-api để kiểm tra API/ownership trên database riêng. Kiểm tra thiết bị thật vẫn cần Expo Go.

Override `xcode > uuid` lên nhánh 11.1.1 xử lý advisory npm trong công cụ tạo project Xcode. Đã kiểm tra `generateUuid()` vẫn trả mã Xcode 24 ký tự và bundle Android/iOS/web thành công; không hạ Expo SDK.

## Giới hạn kiểm chứng

Đã kiểm tra thao tác qua React Native Web và export bundle Android/iOS. Chưa có điện thoại/emulator kết nối để xác minh runtime native, SecureStore, bàn phím và date picker trên thiết bị thật. Bundle Hermes không phải APK/IPA; chưa ký hoặc phát hành lên store. Xem báo cáo mới nhất ở `../PROJECT_FINAL_REPORT.md`.

## Đồng bộ nhiều thiết bị
Web và Mobile dùng API/MySQL chung. Phiên mới tách theo thiết bị; đăng xuất một thiết bị không thu hồi thiết bị khác. Danh sách tải lại khi app trở lại foreground hoặc web được focus. Trình duyệt điện thoại lấy API hostname trang hiện tại, cổng 5000. Thiết bị thật cần kiểm chứng trực tiếp.

Khi xem Mobile Web qua IP LAN: đặt CLIENT_MOBILE_URL=http://<IP>:19006 trong môi trường chạy API, rồi khởi động lại API; origin phải khớp chính xác. Native không chịu giới hạn CORS của trình duyệt. Không đặt secret trong EXPO_PUBLIC_*.

## Giao diện bệnh nhân và Android Emulator

App có 5 tab bệnh nhân. Xem hướng dẫn chạy mới tại [DentCare Patient Mobile](../BaoCao/DENTCARE_PATIENT_MOBILE_20261113.md). Không mở menu nghiệp vụ nhân viên trong app này. Giữ nguyên Backend API và database hiện hành; thử thao tác ghi trên DEMO riêng.
