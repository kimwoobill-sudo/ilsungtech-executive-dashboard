# Pending Loss — truyền rõ khoảng ngày

Bằng chứng live: yêu cầu ngày21/12/2026 nhưng ERP trả from_date01/12/2026,
to_date22/12/2026 (PENDING_END_DATE).

Bản này bổ sung from_date=ngày01 tháng đã chọn và to_date=ngày đã chọn vào yêu cầu
closing hiện có, giữ date và refresh1. Giữ nguyên kiểm tra ngày trả về và cân đối tiền.
Chưa có quyền đọc mã nguồn/signature custom ERP hoặc phiên ERP đã xác thực,
nên chưa xác minh API có nhận các tham số khoảng ngày này hay không.

1. Copy toàn bộ index.txt vào Supabase → Edge Functions → production → Code → index.ts.
2. Deploy updates.
3. Dashboard → chọn21/12/2026 → Cập nhật.
4. Nếu còn lỗi, gửi lại mã và Kỳ ERP. Không dùng số22/12 gắn nhãn21/12.

Đã kiểm tra cú pháp và test trên bản gộp; không chứa giá trị secret và không đổi Line Confirm.
Không có thay đổi frontend trong bản này.
