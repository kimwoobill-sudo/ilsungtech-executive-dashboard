# Thiết kế báo cáo tự động từ NextERP

## Căn cứ và phạm vi

Đối chiếu bố cục trong commit `fafe647` và các hàm quality, pending, people trước commit `ab3ca78`. Chưa có bản xuất cuộc trò chuyện local để xác nhận mọi chi tiết. Các phép tính dựa trên số liệu sinh ngẫu nhiên, tỷ lệ cố định hoặc ví dụ trong bản mẫu không được dùng để điền báo cáo thật.

## Luồng đọc

1. Sau khi Supabase xác minh phiên, Google identity và email được duyệt, báo cáo production trả `operationsReports`. Trình duyệt chỉ đọc báo cáo được công bố. Nguồn cũ thiếu trường này hiển thị thông báo chưa kết nối.
2. Khi mở màn hình hoặc thay ngày, trình duyệt gửi GET tới Edge Function production với `date=YYYY-MM-DD` và `report=quality|pending|manpower`. Ngày mặc định đổi lúc 08:00 Việt Nam. Cần xác nhận ngày nghiệp vụ mỗi nguồn khi đối chiếu. Không dùng giá trị nhập tay hoặc bản ghi ngày khác để thay số thiếu. OQC gốc dùng previous trong cùng phản hồi.
3. Tổng quan chỉ đọc báo cáo hỗ trợ cho ngày chốt. OQC lũy kế chỉ hiển thị khi đủ dữ liệu tháng. Working và Pending Loss EA là số chốt. Không cộng USD vào EA. Các tỷ lệ theo kỳ thiếu mẫu số phù hợp được để trống.
4. ERP_KEY, ERP_SECRET và phương thức OQC ở phía server. Trình duyệt không được chọn tên phương thức. Không chuyển hồ sơ cá nhân hoặc toàn bộ chứng từ sang giao diện.

## Phương thức có trong mã

| Báo cáo | Phương thức | Phạm vi |
|---|---|---|
| Chất lượng | ERP_OQC_METHOD thuộc ilsungtech_erp | OQC Dashboard gốc dùng POST theo hợp đồng bên dưới. Phương thức thử nghiệm cũ dùng GET theo date với inspected và defective. |
| Pending Loss | ilsungtech_erp.api.unplan_loss.get_unplan_loss | POST form period=closing, date ngày chốt, line và model là chuỗi JSON `[]`, refresh=0. Các trường tiền theo operations.mjs. Nếu thiếu currency thì không gắn nhãn USD trên giao diện. |
| Nhân lực | ilsungtech_erp.api.weekly_manpower_entry.get_manpower_entry_matrix | snapshot_date. Working và Off theo department, employment_type, shift. Active hiện tính bằng Working + Off, cần kiểm chứng cách tính và tránh trùng người. |
| Định biên | ilsungtech_erp.api.standard_manpower.get_standard_manpower_view | plan_date. Chỉ hiện tổng nếu không thiếu line/ca. Không phân bổ tổng xuống từng bộ phận. |

## Trường tổng hợp đề xuất, chưa xác nhận trên NextERP

Mỗi response có thể bổ sung `message.dashboard`. Các trường dưới đây là hợp đồng đề xuất để nối adapter với nguồn thực. Thiếu trường phải để trống. Tỷ lệ biểu diễn theo phần trăm, ví dụ 0.3 tương ứng 0,3%.

- Chỉ với phương thức thử nghiệm cũ, Chất lượng dùng goal, lossGoal, lossRate, mtdRate, previousRate, priorMtdRate. Các mảng models, hours, scrapModels có label, rate, previous. daily gồm date, rate, scrap và model tùy chọn, bỏ model cho toàn nhà máy. So sánh OQC ngày trước theo giờ, model, line, cảnh báo khi tăng ít nhất 0,05 điểm phần trăm.
- Pending Loss dùng ea gồm opening, issued, reduced, current, forecast, goal. Forecast do ERP cung cấp. lossModels dùng label, rate, previous. Từng dòng message.codes cần unit, idle_days và plans là danh sách ngày có kế hoạch. Chỉ dùng mã có đơn vị EA cho hai bảng xếp hạng số lượng. Thiếu plans là chưa biết, mảng rỗng là không có kế hoạch. Lịch phải phủ đủ tháng trước và tháng sau.
- Nhân lực dùng attendanceGoal, staffing gồm date, department, working, target theo ngày và bộ phận. tenure gồm type và buckets theo 5 khoảng dưới 7 ngày, 7 ngày đến dưới 1 tháng, 1 đến dưới 3 tháng, 3 đến dưới 12 tháng, từ 1 năm. hires gồm type, today, week, month. Dữ liệu nhân sự chỉ dùng số tổng hợp.

## Điều kiện phát hành

Đối chiếu phương thức, quyền đọc, đơn vị, ngày, quy tắc tính và các trường tùy chọn với trả lời thực đã ẩn thông tin nhạy cảm. Cập nhật adapter nếu schema khác. Kiểm tra staging với tài khoản được duyệt và bị từ chối. Xác minh sản xuất, doanh thu và forecast cũ vẫn hoạt động. Triển khai Edge Function trước, xác minh operationsReports và kết quả ba báo cáo, sau đó mới đưa bundle giao diện sang main/docs. Không đưa token vào repo, chat hoặc frontend.

## Kiểm tra trực tiếp từ máy chủ ERP

Chạy trên máy chủ tin cậy đã có biến môi trường ERP_KEY và ERP_SECRET của tài khoản chỉ đọc. ERP_OQC_METHOD phải là tên phương thức đã được xác nhận. Không chuyển các khóa này sang Cloud hoặc frontend. Dùng Node 24 và chọn ngày đã có số liệu trên cả ba báo cáo.

```sh
node scripts/check-nexterp.mjs 2026-01-15
```

Script dùng chung reader.mjs với Edge Function, gọi POST đọc báo cáo OQC gốc và Pending Loss, GET cho Nhân lực, không theo chuyển hướng, không lưu phản hồi. Đầu ra JSON chỉ gồm trạng thái và danh sách trường cần kiểm tra. Mã thoát 0 khi tất cả nhóm được kiểm tra đều có dữ liệu, 1 khi cần kiểm tra thêm.

- `missing_server_credentials` cho biết máy chạy lệnh thiếu cấu hình. Không suy ra trạng thái máy chủ khác.
- `method_not_configured` cho biết phương thức OQC chưa được đặt hoặc tên không hợp lệ.
- `partial` cho biết báo cáo đọc được nhưng còn nhóm chỉ số trống hoặc thiếu. Một ngày không phát sinh có thể dẫn đến trạng thái này. Hãy đối chiếu với ngày có dữ liệu.
- `http_403` cho biết API từ chối yêu cầu. `invalid_report` và `transport_or_schema_error` yêu cầu kiểm tra phản hồi hoặc kết nối tại máy chủ.
- `ok` xác nhận các kiểm tra cấu trúc đã đạt. Vẫn cần đối chiếu số liệu và kiểm thử phiên Google qua Supabase trước khi phát hành.

## OQC Dashboard gốc

Giá trị ERP_OQC_METHOD cho bộ đọc gốc là `ilsungtech_erp.il_sung_tech_erp.page.oqc_dashboard.oqc_dashboard.get_report`. Phương thức được chọn trên server. POST dạng form với period=day, date là ngày chọn, team/line/model/group là chuỗi JSON `[]`, refresh=0. Không dùng cookie của người xem để gọi ERP.

- Kiểm tra period, from_date, to_date và ngày từng dòng. Cộng output, ng, scrap theo ca, line và model. OQC là 100 × tổng lượt lỗi / tổng Output. Một sản phẩm có thể có nhiều lượt lỗi. Dấu — khi không có mẫu số. Không dùng số lượt khớp mng thay cho tổng ng. Tách số lượt khớp qua match_status, ưu tiên mng của ngày khi khớp tổng.
- Chỉ so sánh previous khi previous_from và previous_to đúng ngày trước. Chỉ tính tỷ lệ theo nhóm khi nhóm có ng và out. hourly dùng key, ng, out. trend dùng key theo ngày, has, ng, out, scrap. Không coi 14 ngày là lũy kế nếu thiếu ngày từ đầu tháng.
- Ưu tiên target do ERP trả cho ngày nếu tổng trùng. Nếu thiếu, tính mục tiêu có trọng số theo Output khi mọi dòng có sản lượng đều có mục tiêu hợp lệ. Tạm tính tỷ lệ Scrap bằng 100 × scrap / Output. Cần xác nhận hai quy tắc này và cấu trúc previous.by_line, previous.by_model với máy chủ thực.
- Không lưu JSON doanh nghiệp trong Git. Ảnh review và các test dùng số liệu giả lập. Kiểm tra với ngày có cả ca, dòng không khớp và ngày thiếu mục tiêu trước khi phát hành.

## Quy tắc Forecast tháng đã chốt

Forecast tháng dùng sản lượng và doanh thu kế hoạch toàn tháng theo Plan Date. Không thay các ngày đã qua bằng thực tế GMES hoặc produced_qty/prod_revenue. Ngày không có Production Plan tính 0, không cộng thêm BCD vào doanh thu Forecast tháng. Lũy kế tháng dùng cùng nguồn doanh thu kế hoạch từ đầu tháng đến D−1. Chi phí lũy kế giữ nguyên cách tính hiện tại, không dùng ước tính lương của Forecast.

Doanh thu điều chỉnh bằng doanh thu kế hoạch toàn tháng cộng chuyển từ tháng trước, trừ tiền phế, mỗi khoản một lần theo cấu hình hiện có. Không ghi cứng số tiền điều chỉnh vào mã nguồn.

Đối chiếu tháng 12/2026 gồm 1.894 dòng, 951.602 chiếc, doanh thu kế hoạch 14.936.911.077 VND. Với chuyển kỳ 154.773.000 VND và phế 60.000.000 VND, kết quả là 15.031.684.077 VND.

Đối chiếu ngày 31/12/2026, kế hoạch 01–30/12 là 14.330.440.037 VND. Cộng chuyển kỳ 154.773.000 VND và trừ phế 60.000.000 VND, doanh thu lũy kế điều chỉnh là 14.425.213.037 VND. Forecast cả tháng là 15.031.684.077 VND. Chênh doanh thu đúng kế hoạch ngày 31/12 là 606.471.040 VND.

Tổng quan khi chọn Tháng cũng dùng doanh thu kế hoạch theo Plan Date đến D−1, giống Lũy kế kế hoạch. Phần tài chính theo ngày/tuần/quý/năm/tùy chọn giữ nguồn hiện tại. Chi phí và các chỉ số sản xuất vẫn giữ cách tính và nguồn hiện tại.

## Prebuild tiềm năng

Tổng quan Tháng, Lũy kế kế hoạch và Forecast tháng hiển thị riêng phần vượt kế hoạch đến D−1. Cùng khoảng ngày từ đầu tháng đến ngày chốt, lấy max(0, doanh thu thực tế GMES − doanh thu kế hoạch), trước chuyển kỳ và tiền phế. Khi thiếu giá ghi Tạm tính, khi lỗi nguồn ghi chưa đủ dữ liệu thay vì 0.

Không tự cộng chỉ tiêu này vào doanh thu, lợi nhuận hoặc Forecast. Chưa xác nhận tồn kho, chất lượng, hàng đã xuất hay khách hàng nhận sớm. Forecast cảnh báo phần prebuild có thể đã nằm trong kế hoạch những ngày còn lại. Cần đối chiếu PO để xác định phần xuất thêm ngoài Forecast.

## Trình chiếu Tổng quan

Trình chiếu Tổng quan dùng một màn hình cố định gồm KPI, Prebuild, 8 biểu đồ và cảnh báo quản trị. Bố cục 3 cột × 3 hàng cho biểu đồ/cảnh báo tự co theo chiều cao viewport. Không luân phiên 3 slide. Nút Thoát phục hồi bố cục thông thường. Các task khác giữ trình chiếu hiện tại. Kiểm tra Chromium ở 1366×768 và 1920×1080, gồm Prebuild và canvas của cả 8 biểu đồ, không cuộn trang.

## Biểu đồ Tổng quan tháng theo 5 tuần gần nhất

Khi chọn Tháng, biểu đồ dùng 5 tuần ISO liên tiếp gần nhất kết thúc ở D−1 của kỳ chọn, thay vì các tuần tương lai trong tháng. Tuần hiện tại chỉ lấy các ngày đã chốt. Khi qua tuần mới, bỏ tuần cũ nhất. Nhãn có năm ISO và ngày đầu tuần để phân biệt W53/W01. KPI và Prebuild vẫn tính trong tháng đang chọn.

Tài chính từng tuần đọc kế hoạch riêng, chia truy vấn khi qua ranh giới tháng. Chi phí tuần giữ công thức hiện tại. Các biểu đồ sản xuất, ST, nhân lực và OQC dùng cùng các mốc tuần. Nếu ERP thiếu dữ liệu, giữ giá trị thiếu, không tự gán 0. Cửa sổ lịch hiện tại cố định 5 tuần, chưa tìm lùi xa hơn để thay thế một tuần hoàn toàn thiếu dữ liệu ERP.

## BCD tương lai trong Forecast — quy tắc hiện hành

Forecast giữ Production Plan của ngày đã chốt. Từ hôm nay đến cuối tháng, ngày có Production Plan dùng kế hoạch đã nhập, phần chưa lên kế hoạch dùng BCD. Tuần có Confirm dùng đúng tuần đó. Nếu chưa chốt, dùng Confirm gần nhất trước tuần đích, bỏ qua Forecast và tuần sau. Nhân tổng EA nguồn với số ngày làm việc tuần đích chia cho số ngày làm việc tuần nguồn theo lịch Quản trị, giữ ST và đơn giá nguồn. Trừ Production Plan toàn tuần khỏi BCD để tránh cộng trùng. BCD có EA thập phân được làm tròn lũy kế theo model, giữ tổng tuần bằng tổng EA làm tròn.

Lũy kế kế hoạch, Tổng quan tháng và Prebuild vẫn đọc Production Plan đến D−1, không bổ sung BCD vào số đã chốt. Chi phí giữ nguyên.

Triển khai thay đổi cần cả frontend docs/executive.js và Supabase production Edge Function do bộ chọn tuần BCD và bộ đọc EA nằm ở server. Token deploy dùng SUPABASE_ACCESS_TOKEN trong Secrets của môi trường Codex, không lưu trong repo hoặc Secrets của Edge Function.
