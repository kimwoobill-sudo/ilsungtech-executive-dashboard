# Quy tắc tài chính của Executive Dashboard

## Mốc chốt tháng

Ngày D là ngày sản xuất hiện tại, đổi lúc 08:00 giờ Việt Nam. Tổng quan Tháng, Revenue Simulation Lũy kế thực tế và Doanh thu sản xuất Lũy kế tháng chốt đồng thời đến hết D−1. Ngày đã qua được chọn vẫn tính đến hết ngày chọn. Tháng đã kết thúc tính trọn tháng khi xem lũy kế tháng. Ngày đầu tháng hiển thị chưa có ngày đã chốt. Forecast tháng giữ nguyên toàn tháng. Ngày và Tuần giữ nguyên cách theo dõi trong ngày.

## Chi phí theo ngày và kỳ

- Tổng quan Ngày và Tuần dùng chi phí theo ngày làm việc. Mỗi ngày trong tuần phải khớp khi mở riêng ngày đó. Ghi nhận lương thời vụ cả sau ngày 25 và suất ăn cả sau ngày 20. Với dữ liệu suất ăn nhập theo ngày, nếu thiếu sau ngày 20 thì dùng ngày làm việc có số liệu gần nhất trong kỳ suất ăn và ghi ngày tham chiếu.
- Lũy kế tháng và Forecast tháng dùng kỳ kế toán. CT và SV theo tháng dương lịch, thời vụ từ ngày 26 tháng trước đến hết 25 tháng này, suất ăn từ ngày 21 tháng trước đến hết 20 tháng này. Áp dụng lịch làm việc Quản trị. Bảo hiểm chỉ cộng một lần.
- Lương dự báo ưu tiên dữ liệu đã nhập. Khi thiếu, dùng mức ngày làm việc gần nhất đã nhập trước ngày đang tính, kể cả trong cùng tuần, không nhân theo sản lượng.
- Lịch có ba loại ngày gồm đi làm, nghỉ và lễ hưởng lương. Ngày lễ nằm ngoài số ngày phân bổ và không làm mốc dự báo. Lương CT lễ do Quản trị nhập theo ngày, SV và TV mặc định 0. Nếu có bản ghi lương ngày thì dùng toàn bộ bản ghi đó thay dự toán lễ, kể cả số 0. Không cộng lại tiền lễ trong phát sinh tháng.
- Bảng tuần hiển thị riêng lương ngày trước phát sinh và phát sinh phân bổ cho từng nhóm có phát sinh. Hai dòng chi tiết đã nằm trong tổng lương.
- Đối chiếu dự báo chi phí lương theo ngày dùng cùng số liệu với bảng tuần. Hiển thị ngày tham chiếu, lương ngày và phát sinh phân bổ theo từng nhóm CT, SV, TV. Tổng ba nhóm chưa gồm Viettech, lương người nước ngoài và bảo hiểm.
- Viettech tính trọn tuần ISO cho tháng có ít nhất 4 ngày lịch của tuần (tháng chứa thứ Năm). Chỉ phân bổ cho ngày làm việc thuộc tháng đó. Nếu không có ngày làm việc thì ghi toàn bộ vào thứ Năm. W53 năm 2026 thuộc tháng 12, tháng 01/2027 chỉ tính W01–W04. Giờ máy vẫn theo ngày thực tế.
- Forecast lương TV áp dụng ngày làm việc gần nhất đã nhập trước ngày cần tính cả cho phần từ 26 đến cuối tháng trước. Không ghi đè số đã nhập, kể cả số 0.

## Doanh thu và lợi nhuận

- Doanh thu điều chỉnh bằng doanh thu sản xuất cộng chuyển kỳ và trừ tiền phế theo ngày ghi nhận. Lợi nhuận bằng doanh thu điều chỉnh trừ tổng chi phí. Biên lợi nhuận bằng lợi nhuận chia doanh thu dương. Hiển thị lỗ bằng số âm.
- Trên Tổng quan và Revenue Simulation, nếu GMES báo thiếu giá một phần nhưng có doanh thu sản xuất dương và tổng chi phí hợp lệ, vẫn hiển thị lợi nhuận, biên và biểu đồ 08 theo doanh thu đã ghi nhận. Gắn nhãn Tạm tính và số EA thiếu giá. Không thay dữ liệu lỗi bằng số 0. Không hiển thị tỷ trọng khi doanh thu không dương.
- Forecast tháng hiển thị lợi nhuận và biên tạm tính khi đã có doanh thu và tổng chi phí hợp lệ nhưng còn thiếu khoản chi. Liệt kê chi phí thiếu theo ngày, tuần hoặc tháng để đối chiếu.
- Ví dụ kiểm thử ngày 25/12, với 617,70 triệu doanh thu và 575,97 triệu chi phí, lãi tạm tính là 41,73 triệu, biên 6,76%. Đây là số làm tròn từ ảnh, không phải dữ liệu mặc định.

## Dự báo BCD

- Lấy Confirm Plan của IL SUNG TECH trên Vendor Demand Share cho chính tuần dự báo. Nếu chưa có, lấy tuần đã xác nhận gần nhất trước tuần dự báo, kể cả khi giao năm. Không lấy tuần sau hoặc ưu tiên tuần hiện tại. Nếu chưa có tuần phù hợp, để trống phần thiếu BCD. Giữ kế hoạch GMES của tuần đích.
- Ví dụ tháng 01/2027, khi W53 và W01 đã chốt thì W02–W04 dùng BCD W01 (04/01). Khi W02 chốt, W03–W04 chuyển sang BCD W02 (11/01) nếu chưa có xác nhận riêng.
- Phần còn lại bằng BCD cả tuần trừ kế hoạch GMES đã có, thấp nhất bằng 0. Chia Remain theo tỷ lệ số ngày làm việc chưa có kế hoạch của mỗi tháng trên cả tuần. Trong từng tháng phân bổ theo trọng số ngày BCD của model, chia đều nếu thiếu trọng số. Làm tròn lũy kế để bảo toàn EA. W53 từ 28/12/2026 đến 03/01/2027 chỉ tính 28–31/12 vào tháng 12. Nếu có 6 ngày làm việc và chưa có GMES, tỷ lệ tháng 12 là 4/6, tháng 1 là 2/6. Tính lại theo lịch thực tế khi có ngày nghỉ hoặc ngày đã lập kế hoạch. Trừ theo kế hoạch trước khi thay bằng thực tế.
- Ngày sản xuất đã kết thúc dùng GMES. Ngày đang sản xuất dùng kế hoạch cả ngày đến khi sản lượng thực tế vượt kế hoạch. Ngày tương lai dùng kế hoạch hoặc phần BCD còn lại.
- Chỉ với ngày đã lập kế hoạch GMES, giá ưu tiên theo dòng Production Plan, sau đó tra cùng model tại ngày gần nhất không sau ngày dự báo trong các tuần đã tải cùng năm. Nếu nhiều giá cùng ngày, tính bình quân theo EA có giá. Bỏ khoảng trắng và không phân biệt hoa thường, giữ riêng MAIN và SUB.
- Riêng Remain BCD dùng ST từng model × đơn giá gia công của tuần nguồn trên Vendor Demand Share, kể cả khi tuần giao năm. Không lấy giá Production Plan hoặc giá bình quân tuần cho phần này. Nếu thiếu ST hoặc đơn giá tuần, bổ sung trường thiếu từ Quản trị theo ngày hiệu lực ST và năm sản xuất. Với dòng GMES thiếu cả giá trực tiếp và tham chiếu, dùng ST × đơn giá Quản trị. Thiếu dữ liệu thì giữ đủ EA và chi phí, cộng doanh thu phần đã có giá, chỉ rõ model, EA và thông tin cần bổ sung.
- Khi máy chủ có phiên bản mới hơn bản nháp, dùng dữ liệu máy chủ, giữ riêng bản nháp cũ. Kiểm tra lại khi quay về ứng dụng hoặc kết nối lại.

## Kiểm tra khi thay đổi

Chạy trong Bash từ thư mục gốc dự án.

```bash
node --test tests/{finance-sync,forecast,simulation-cycles,calendar,labor,tower}.test.mjs
```

### Phân tích sản xuất
- Giờ chuẩn = Σ (ST phút/EA có hiệu lực trong ngày × EA thực tế từng model) / 60. Giữ nguyên độ chính xác khi tính, hiển thị ST với hai chữ số thập phân.
- Viettech lưu theo tuần ISO dưới dạng [chi phí, số máy auto, giờ/máy/ngày]. Chỉ số đầu dùng để phân bổ chi phí. Giờ auto cộng một lần mỗi ngày làm việc theo lịch, kể cả tuần giao tháng. Bản cũ chỉ có chi phí thì MH tạm tính theo giờ nhân công và cảnh báo thiếu auto.
- MH = tổng giờ chuẩn / tổng (giờ thường + OT + giờ auto) của các ngày có đủ giờ và ST. Không lấy trung bình các tỷ lệ ngày. Nếu thiếu ST, ghi rõ model.
- Giá bán theo ngày = doanh thu sản xuất GMES / EA có giá. Tổng doanh thu tuần chỉ cộng các ngày thuộc khoảng đã chọn, không gồm chuyển kỳ hay trừ phế.

### BCD chi tiết theo ngày, cập nhật theo yêu cầu mới
- Ưu tiên sản lượng BCD từng model, từng ngày từ dự báo bán hàng của tuần đã cập nhật. Giữ nguyên ngày có sản lượng bằng 0.
- Khi BCD chi tiết cộng đúng tổng tuần, dùng trực tiếp từng ngày. Không chia bình quân tổng tuần và không phân bổ lại giữa các tháng.
- Ví dụ W53 năm 2026 chỉ cộng các ngày 28–31/12 vào tháng 12. Sản lượng ngày 01–03/01 thuộc tháng 1.
- Ngày đã có kế hoạch GMES tiếp tục dùng kế hoạch đó. Ngày đã kết thúc dùng thực tế, ngày đang chạy dùng mức lớn hơn giữa thực tế và kế hoạch.
- Nhánh dữ liệu BCD chỉ có tổng tuần vẫn là dữ liệu dự phòng. Cần đối chiếu API với màn Input BCD trước khi xác nhận số forecast thực tế.

### Thực tế trong Forecast
- Cộng Production Q’ty (produced_qty) và Doanh thu sản xuất (prod_revenue) theo Plan Date của Production Plan. Giữ PO Completed và TECO kể cả khi kế hoạch bằng 0. Loại chứng từ hủy. Dòng thiếu giá vẫn tính EA và báo thiếu giá.
- Chỉ tính ngày thuộc kỳ đã chọn. Ngày đã kết thúc không có sản lượng ghi nhận 0. Ngày đang chạy giữ quy tắc so sánh với kế hoạch. Không thay bằng Actual Production theo ca.

- Dưới KPI Forecast tháng, nếu tháng kế tiếp có doanh thu chuyển từ tháng trước thì hiển thị khoản dự kiến chuyển tháng sau và lợi nhuận dự kiến sau khi trừ khoản này. Đây là thông tin đối chiếu bổ sung, không trừ lại vào KPI hoặc bảng tuần. Áp dụng cả giao năm, hiển thị số âm khi chuyển kỳ lớn hơn lợi nhuận.

## Cập nhật phạm vi tháng theo Plan Date
Lũy kế tháng lấy sản lượng đã làm của các PO có Plan Date trong tháng, bao gồm prebuild cho ngày kế hoạch cuối tháng. Forecast giữ toàn bộ kế hoạch chưa hoàn thành trong tháng, kể cả ngày kế hoạch đã qua. Sản lượng vượt kế hoạch giữ theo từng PO. Loại PO có Plan Date tháng sau khỏi tháng hiện tại. Báo cáo doanh thu Ngày tiếp tục dùng ngày thực sản xuất.

## Đính chính nguồn lũy kế tháng
Tổng quan Tháng và Lũy kế thực tế dùng get_revenue_report, cùng chốt D−1. Forecast dùng chính doanh thu này cho các ngày đã chốt, cộng kế hoạch của ngày hiện tại và ngày còn lại. Không thay doanh thu đã ghi nhận bằng số produced_qty/prod_revenue của danh sách Production Plan. Quy tắc này thay thế phần chuyển nguồn lũy kế sang danh sách Production Plan nêu trước đó.

- Quản trị lưu ca đi ngày theo tuần ISO. Ca còn lại đi đêm. Lịch áp dụng từ tuần được chọn đến tuần có thiết lập tiếp theo, giữ lịch sử giao năm. Tuần chưa có lịch trước đó mặc định A ngày và C đêm. Không tự đảo ca sau hai tuần nếu chưa lưu lịch mới.
