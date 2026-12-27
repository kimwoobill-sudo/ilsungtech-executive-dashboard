# Quy tắc tài chính của Executive Dashboard

## Chi phí theo ngày và kỳ

- Tổng quan Ngày và Tuần dùng chi phí theo ngày làm việc. Mỗi ngày trong tuần phải khớp khi mở riêng ngày đó. Ghi nhận lương thời vụ cả sau ngày 25 và suất ăn cả sau ngày 20. Với dữ liệu suất ăn nhập theo ngày, nếu thiếu sau ngày 20 thì dùng ngày làm việc có số liệu gần nhất trong kỳ suất ăn và ghi ngày tham chiếu.
- Lũy kế tháng và Forecast tháng dùng kỳ kế toán. CT và SV theo tháng dương lịch, thời vụ từ ngày 26 tháng trước đến hết 25 tháng này, suất ăn từ ngày 21 tháng trước đến hết 20 tháng này. Áp dụng lịch làm việc Quản trị. Bảo hiểm chỉ cộng một lần.
- Lương dự báo ưu tiên dữ liệu đã nhập. Khi thiếu, dùng mức ngày làm việc gần nhất đã nhập trước tuần đang tính, không nhân theo sản lượng.

## Doanh thu và lợi nhuận

- Doanh thu điều chỉnh bằng doanh thu sản xuất cộng chuyển kỳ và trừ tiền phế theo ngày ghi nhận. Lợi nhuận bằng doanh thu điều chỉnh trừ tổng chi phí. Biên lợi nhuận bằng lợi nhuận chia doanh thu dương. Hiển thị lỗ bằng số âm.
- Trên Tổng quan và Revenue Simulation, nếu GMES báo thiếu giá một phần nhưng có doanh thu sản xuất dương và tổng chi phí hợp lệ, vẫn hiển thị lợi nhuận, biên và biểu đồ 08 theo doanh thu đã ghi nhận. Gắn nhãn Tạm tính và số EA thiếu giá. Không thay dữ liệu lỗi bằng số 0. Không hiển thị tỷ trọng khi doanh thu không dương.
- Ví dụ kiểm thử ngày 25/12, với 617,70 triệu doanh thu và 575,97 triệu chi phí, lãi tạm tính là 41,73 triệu, biên 6,76%. Đây là số làm tròn từ ảnh, không phải dữ liệu mặc định.

## Dự báo BCD

- Lấy BCD xác nhận của IL SUNG TECH trên Vendor Demand Share. Nếu tuần chưa tải, dùng tuần đã tải gần nhất, ưu tiên tuần trước khi cách đều.
- Phần còn lại bằng BCD cả tuần trừ kế hoạch GMES đã có, thấp nhất bằng 0. Phân bổ theo model và tỷ trọng ngày BCD cho những ngày làm việc chưa có kế hoạch. Chia đều nếu thiếu tỷ trọng. Trừ theo kế hoạch trước khi thay bằng thực tế.
- Ngày sản xuất đã kết thúc dùng GMES. Ngày đang sản xuất dùng kế hoạch cả ngày đến khi sản lượng thực tế vượt kế hoạch. Ngày tương lai dùng kế hoạch hoặc phần BCD còn lại.
- Giá ưu tiên theo dòng Production Plan, sau đó tra cùng model tại ngày gần nhất không sau ngày dự báo trong các tuần đã tải cùng năm. Nếu nhiều giá cùng ngày, tính bình quân theo EA có giá. Bỏ khoảng trắng và không phân biệt hoa thường, giữ riêng MAIN và SUB.
- Khi chưa có giá, dùng ST từ BCD hoặc Quản trị (phút/EA) nhân đơn giá gia công theo năm sản xuất (VND/phút). Thiếu dữ liệu thì giữ đủ EA và chi phí, cộng doanh thu phần đã có giá, chỉ rõ model, EA và thông tin cần bổ sung.
- Khi máy chủ có phiên bản mới hơn bản nháp, dùng dữ liệu máy chủ, giữ riêng bản nháp cũ. Kiểm tra lại khi quay về ứng dụng hoặc kết nối lại.

## Kiểm tra khi thay đổi

Chạy trong Bash từ thư mục gốc dự án.

```bash
node --test tests/{finance-sync,forecast,simulation-cycles,calendar,labor,tower}.test.mjs
```
