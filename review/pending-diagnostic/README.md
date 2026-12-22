# Pending Loss — xác định lỗi thực tế

Đây là bản chẩn đoán, chưa phải xác nhận đã khôi phục số Pending Loss trên ERP thật.
index.ts và index.txt có nội dung giống nhau; đã gộp mọi module nội bộ.

1. Mở index.txt bằng trình soạn thảo văn bản và copy toàn bộ.
2. Supabase → Edge Functions → production → Code → index.ts.
3. Bấm vùng mã, Ctrl+A → Ctrl+V để thay toàn bộ, rồi Deploy updates.
4. Dashboard: Ctrl+Shift+R → Tổng quan → Ngày → 21/12/2026 → Cập nhật.
5. Gửi mã PENDING_... hiển thị trong ô Biến động Material Loss, kèm dòng Kỳ ERP nếu có.

Phân biệt các lỗi: period, ngày bắt đầu/kết thúc, chi tiết mã, USD, cân đối tổng,
HTTP từ ERP và timeout. Giữ nguyên điều kiện xác thực, số liệu tiền và kiểm tra cân đối.
Không cần gửi Headers/token/cookie/mật khẩu hoặc mở F12.

Cú pháp và các test backend đã kiểm tra trên chính bản gộp; chưa tự deploy Supabase
vì workspace không có kết nối triển khai. Giao diện hiển thị mã lỗi cần bản Pages mới.
