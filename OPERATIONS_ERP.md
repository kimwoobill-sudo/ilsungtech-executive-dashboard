# Thiết kế báo cáo tự động từ NextERP

## Căn cứ và phạm vi

Đối chiếu bố cục trong commit `fafe647` và các hàm quality, pending, people trước commit `ab3ca78`. Chưa có bản xuất cuộc trò chuyện local để xác nhận mọi chi tiết. Các phép tính dựa trên số liệu sinh ngẫu nhiên, tỷ lệ cố định hoặc ví dụ trong bản mẫu không được dùng để điền báo cáo thật.

## Luồng đọc

1. Sau khi Supabase xác minh phiên, Google identity và email được duyệt, báo cáo production trả `operationsReports`. Trình duyệt chỉ đọc báo cáo được công bố. Nguồn cũ thiếu trường này hiển thị thông báo chưa kết nối.
2. Khi mở màn hình hoặc thay ngày, trình duyệt gửi GET tới Edge Function production với `date=YYYY-MM-DD` và `report=quality|pending|manpower`. Ngày mặc định đổi lúc 08:00 Việt Nam. Cần xác nhận ngày nghiệp vụ mỗi nguồn khi đối chiếu. Không dùng giá trị nhập tay hoặc bản ghi ngày khác để thay số thiếu. Nếu OQC chưa có tỷ lệ hôm trước, đọc thêm đúng ngày trước để so sánh.
3. Tổng quan chỉ đọc báo cáo hỗ trợ cho ngày chốt. OQC lũy kế dùng mtdRate từ ERP. Working và Pending Loss EA là số chốt. Không cộng USD vào EA. Các tỷ lệ theo kỳ thiếu mẫu số phù hợp được để trống.
4. ERP_KEY, ERP_SECRET và phương thức OQC ở phía server. Trình duyệt không được chọn tên phương thức. Không chuyển hồ sơ cá nhân hoặc toàn bộ chứng từ sang giao diện.

## Phương thức có trong mã

| Báo cáo | Phương thức | Phạm vi |
|---|---|---|
| Chất lượng | ERP_OQC_METHOD thuộc ilsungtech_erp | date, chỉ bật sau khi xác nhận phương thức chỉ đọc. message.date và rows gồm line, inspected, defective, previous tùy chọn. Mỗi line một dòng, defective là số sản phẩm lỗi. |
| Pending Loss | ilsungtech_erp.api.unplan_loss.get_unplan_loss | period=custom, date đầu tháng, to_date ngày chốt. Các trường tiền theo operations.mjs. Nếu thiếu currency thì không gắn nhãn USD trên giao diện. |
| Nhân lực | ilsungtech_erp.api.weekly_manpower_entry.get_manpower_entry_matrix | snapshot_date. Working và Off theo department, employment_type, shift. Active hiện tính bằng Working + Off, cần kiểm chứng cách tính và tránh trùng người. |
| Định biên | ilsungtech_erp.api.standard_manpower.get_standard_manpower_view | plan_date. Chỉ hiện tổng nếu không thiếu line/ca. Không phân bổ tổng xuống từng bộ phận. |

## Trường tổng hợp đề xuất, chưa xác nhận trên NextERP

Mỗi response có thể bổ sung `message.dashboard`. Các trường dưới đây là hợp đồng đề xuất để nối adapter với nguồn thực. Thiếu trường phải để trống. Tỷ lệ biểu diễn theo phần trăm, ví dụ 0.3 tương ứng 0,3%.

- Chất lượng dùng goal, lossGoal, lossRate, mtdRate, previousRate, priorMtdRate. Các mảng models, hours, scrapModels có label, rate, previous. daily gồm date, rate, scrap và model tùy chọn, bỏ model cho toàn nhà máy. So sánh OQC ngày trước theo giờ, model, line, cảnh báo khi tăng ít nhất 0,05 điểm phần trăm.
- Pending Loss dùng ea gồm opening, issued, reduced, current, forecast, goal. Forecast do ERP cung cấp. lossModels dùng label, rate, previous. Từng dòng message.codes cần unit, idle_days và plans là danh sách ngày có kế hoạch. Chỉ dùng mã có đơn vị EA cho hai bảng xếp hạng số lượng. Thiếu plans là chưa biết, mảng rỗng là không có kế hoạch. Lịch phải phủ đủ tháng trước và tháng sau.
- Nhân lực dùng attendanceGoal, staffing gồm date, department, working, target theo ngày và bộ phận. tenure gồm type và buckets theo 5 khoảng dưới 7 ngày, 7 ngày đến dưới 1 tháng, 1 đến dưới 3 tháng, 3 đến dưới 12 tháng, từ 1 năm. hires gồm type, today, week, month. Dữ liệu nhân sự chỉ dùng số tổng hợp.

## Điều kiện phát hành

Đối chiếu phương thức, quyền đọc, đơn vị, ngày, quy tắc tính và các trường tùy chọn với trả lời thực đã ẩn thông tin nhạy cảm. Cập nhật adapter nếu schema khác. Kiểm tra staging với tài khoản được duyệt và bị từ chối. Xác minh sản xuất, doanh thu và forecast cũ vẫn hoạt động. Triển khai Edge Function trước, xác minh operationsReports và kết quả ba báo cáo, sau đó mới đưa bundle giao diện sang main/docs. Không đưa token vào repo, chat hoặc frontend.

## Kiểm tra trực tiếp từ máy chủ ERP

Chạy trên máy chủ tin cậy đã có biến môi trường ERP_KEY và ERP_SECRET của tài khoản chỉ đọc. ERP_OQC_METHOD phải là tên phương thức đã được xác nhận. Không chuyển các khóa này sang Cloud hoặc frontend. Dùng Node 24 và chọn ngày đã có số liệu trên cả ba báo cáo.

```sh
node scripts/check-nexterp.mjs 2026-01-15
```

Script dùng chung reader.mjs với Edge Function, gọi POST đọc báo cáo OQC gốc và GET cho các nguồn còn lại, không theo chuyển hướng, không lưu phản hồi. Đầu ra JSON chỉ gồm trạng thái và danh sách trường cần kiểm tra. Mã thoát 0 khi tất cả nhóm được kiểm tra đều có dữ liệu, 1 khi cần kiểm tra thêm.

- `missing_server_credentials` cho biết máy chạy lệnh thiếu cấu hình. Không suy ra trạng thái máy chủ khác.
- `method_not_configured` cho biết phương thức OQC chưa được đặt hoặc tên không hợp lệ.
- `partial` cho biết báo cáo đọc được nhưng còn nhóm chỉ số trống hoặc thiếu. Một ngày không phát sinh có thể dẫn đến trạng thái này. Hãy đối chiếu với ngày có dữ liệu.
- `http_403` cho biết API từ chối yêu cầu. `invalid_report` và `transport_or_schema_error` yêu cầu kiểm tra phản hồi hoặc kết nối tại máy chủ.
- `ok` xác nhận các kiểm tra cấu trúc đã đạt. Vẫn cần đối chiếu số liệu và kiểm thử phiên Google qua Supabase trước khi phát hành.

## OQC Dashboard gốc

Ảnh Network xác nhận `ilsungtech_erp.il_sung_tech_erp.page.oqc_dashboard.oqc_dashboard.get_report` dùng POST form URL-encoded, period=day, date theo ngày chọn, team/line/model/group là chuỗi JSON `[]` và refresh=0. Khi ERP_OQC_METHOD trùng tên này, check-nexterp kiểm tra kỳ và chỉ xuất tên trường thuộc danh sách cho phép ở rows[0], hourly[0], trend[0], previous. Trạng thái mapping_pending giữ báo cáo gốc ngoài danh sách khả dụng cho website đến khi xác minh cách tính lượt lỗi, sản lượng và Scrap. Không áp dụng quy tắc số sản phẩm lỗi của hợp đồng thử nghiệm cho lượt lỗi.
