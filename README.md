# IL-SUNG TECH · Executive Dashboard

Bản tích hợp báo cáo sản xuất theo ngày. Chưa bao gồm các màn mô phỏng khác.
GitHub Pages dùng main, thư mục /docs. Chỉ đưa mã giao diện và cấu hình công khai vào docs.

## Supabase
- Tạo dự án riêng. Chỉ bật Google, tắt đăng nhập email và anonymous. Trong Google Cloud OAuth Web client, dùng Callback URL từ Google provider của Supabase.
- Site URL và Redirect URL dùng chính xác https://kimwoobill-sudo.github.io/ilsungtech-executive-dashboard/
- Trong Edge Function Secrets đặt DASHBOARD_ORIGIN bằng https://kimwoobill-sudo.github.io và APPROVED_EMAILS bằng danh sách email được duyệt, phân cách bằng dấu phẩy.
- ERP_KEY và ERP_SECRET chỉ đặt trong Edge Function Secrets. Dùng tài khoản ERPNext riêng chỉ đọc báo cáo của nhà máy.
- Chạy supabase functions deploy production --project-ref PROJECT_REF từ thư mục gốc. Hàm tự xác thực qua Auth API trước khi đọc ERP. Danh sách email giới hạn quyền xem dữ liệu. Để giới hạn cả việc tạo tài khoản cần thêm Before User Created hook.
- Điền url và publishableKey công khai vào docs/config.json sau khi kiểm tra quyền. Không dùng secret key hoặc service_role.
- Kiểm tra phiên thiếu token bị từ chối, Google ngoài danh sách nhận 403 và tài khoản được duyệt khớp Production Progress cùng ngày, tất cả ca.
