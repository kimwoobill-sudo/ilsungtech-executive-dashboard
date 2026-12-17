# IL-SUNG TECH · Executive Dashboard

Tổng quan mở ở Lũy kế tháng. Doanh thu thực lấy từ GMES qua hàm production. Chi phí, giờ công và ST nhập trên máy lưu riêng theo tài khoản trong trình duyệt. Các khoản chi phí cố định và Viettech phân bổ theo ngày trong tuần từ thứ Hai đến thứ Sáu. Lợi nhuận thực chỉ dùng chi phí đã nhập và doanh thu có đủ giá.

Các màn có nhãn Mô phỏng sử dụng dữ liệu minh họa. Không đưa dữ liệu nhân viên, file Excel nội bộ hoặc khóa riêng vào mã nguồn. Không dùng thiết bị chung để nhập thông tin lương. Đăng xuất không xóa dữ liệu nhập trên máy.

## Cập nhật giao diện

Giữ tên hàm toàn cục của executive.js để các nút trong mẫu giao diện hoạt động. Chạy từ thư mục gốc khi đã cài esbuild và @supabase/supabase-js.

```sh
esbuild src/executive.js --minify-whitespace --outfile=docs/executive.js
esbuild src/app.js --bundle --minify --outfile=docs/app.js
node --test tests/*.mjs
```

Kiểm tra đăng nhập, chín mục điều hướng, sáu bộ lọc thời gian, chế độ mô phỏng, nhập Excel, trình chiếu và đăng xuất trước khi xuất bản.

GitHub Pages dùng main, thư mục /docs. Chỉ đưa mã giao diện và cấu hình công khai vào docs.

## Supabase
- Tạo dự án riêng. Chỉ bật Google, tắt đăng nhập email và anonymous. Trong Google Cloud OAuth Web client, dùng Callback URL từ Google provider của Supabase.
- Site URL và Redirect URL dùng chính xác https://kimwoobill-sudo.github.io/ilsungtech-executive-dashboard/
- Trong Edge Function Secrets đặt DASHBOARD_ORIGIN bằng https://kimwoobill-sudo.github.io và APPROVED_EMAILS bằng danh sách email được duyệt, phân cách bằng dấu phẩy.
- ERP_KEY và ERP_SECRET chỉ đặt trong Edge Function Secrets. Dùng tài khoản ERPNext riêng chỉ đọc báo cáo của nhà máy.
- Chạy supabase functions deploy production --project-ref PROJECT_REF từ thư mục gốc. Hàm tự xác thực qua Auth API trước khi đọc ERP. Danh sách email giới hạn quyền xem dữ liệu. Để giới hạn cả việc tạo tài khoản cần thêm Before User Created hook.
- Điền url và publishableKey công khai vào docs/config.json sau khi kiểm tra quyền. Không dùng secret key hoặc service_role.
- Kiểm tra phiên thiếu token bị từ chối, Google ngoài danh sách nhận 403 và tài khoản được duyệt khớp Production Progress cùng ngày, tất cả ca.
