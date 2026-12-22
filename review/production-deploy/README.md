# Supabase production — bản gộp một file

File index.ts và index.txt có nội dung giống nhau, đã gộp các module nội bộ.
Không chứa giá trị secret; tiếp tục sử dụng Secrets đã cấu hình trong Supabase.

1. Cancel hộp xác nhận deploy đang mở.
2. Tải index.txt, mở bằng trình soạn thảo văn bản, chọn toàn bộ và Copy.
3. Supabase → Edge Functions → production → Code → index.ts.
4. Bấm vào vùng mã của index.ts, Ctrl+A rồi Ctrl+V để thay toàn bộ nội dung.
5. Deploy updates. Khi thành công, tải lại dashboard và chọn ngày 21/12/2026.
6. Đối chiếu dữ liệu thực: ca A 20.000, ca C 15.495, tổng 35.495 EA theo số chủ dự án xác nhận.

Đã kiểm tra syntax và test backend cho bản gộp với dữ liệu giả lập, gồm lỗi thiếu một ca.
Chưa xác minh response Day/Night thực tế của ERP hoặc tự triển khai Supabase trong workspace này.
