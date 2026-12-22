# Trạng thái dự án IL-SUNG TECH Executive Dashboard

Mốc kiểm tra: 2026-12-18 UTC (đồng hồ Cloud). Đây là báo cáo kiểm tra phát triển, không phải xác nhận phát hành production.

## Git và đồng bộ

- Nhánh phát triển: `codex/operations-live-data`; commit từ laptop `22d99e558cf33d9828aa456818e10312052129d5` đã push lên GitHub và được fetch vào Cloud.
- [Draft PR #1](https://github.com/kimwoobill-sudo/ilsungtech-executive-dashboard/pull/1) đang mở, base `main`. Không merge hoặc deploy production.
- Chủ dự án đã đối chiếu hai thư mục trên laptop. Các diff đã xem cho thấy website thiếu hỗ trợ operations API có trong checkout; ba module nguồn khác chỉ thêm dòng trống. README/config Supabase và các file chung trong docs không khác sau khi bỏ qua khoảng trắng/dòng trống. Website thiếu một số asset đã build và license. Giữ cả hai thư mục, không chép đè hoặc xóa.
- Kết quả so sánh test đầy đủ trên laptop chưa được cung cấp trọn vẹn; ảnh đã xem xác nhận ba test chỉ khác dòng trống. Không tuyên bố đã kiểm kê mọi file ignored hoặc mọi thư mục trên laptop.
- Cloud bổ sung test hồi quy, kiểm tra định biên âm/tổng nhân lực an toàn và cảnh báo riêng cho lỗi API định biên. Tài liệu này được đưa vào cùng nhánh PR để lưu trên GitHub.

## Cloud Environment

- Đã đọc lại bản nháp revision 2 thành công: có install_script, start_skill và allowlist Supabase `etfzeockfzcmhpqvenah.supabase.co`.
- Environment status hiện xác nhận phiên bản publish mới khác source version của instance đang chạy. Ảnh giao diện người dùng cũng hiển thị Environment published. Máy trong cuộc trò chuyện này vẫn dùng source cũ, custom allowed_hosts rỗng; publish không tự cập nhật instance cũ.
- Bộ công cụ, cache và build nằm ngoài checkout tại `/workspace/dashboard-tools`, `/workspace/.npm-cache`, `/workspace/dashboard-build`; test/build đã chạy trên máy hiện tại.
- Chưa tạo task mới để xác nhận snapshot khôi phục. Cần chọn môi trường đã publish rồi thử build/test/start trong task mới trước khi kết luận tái sử dụng đã được kiểm chứng.

## Chức năng hiện có trong mã

- Tổng quan mặc định lũy kế tháng, sáu bộ lọc thời gian; báo cáo ngày/tháng và so sánh cùng giờ sản xuất.
- Tích hợp production, revenue, forecast từ Next ERP qua Supabase function; kiểm tra dữ liệu và phân nhóm model/line.
- Revenue Simulation được phân biệt với dữ liệu thực; Factory Action Center có liên kết nghiệp vụ.
- Quản trị chi phí/lương/bảo hiểm, lịch làm việc theo tháng, ST theo ngày hiệu lực và nhập Excel; lưu local theo tài khoản.
- Nhập chất lượng, Pending Loss và nhân lực theo ngày với validation; trình chiếu TV và xuất báo cáo.
- Google OAuth PKCE, session trong sessionStorage, khóa dashboard khi chưa xác thực; function kiểm tra Google identity và email allowlist.

Các mục trên được xác nhận từ mã nguồn/test; chưa chạy đầy đủ giao diện có đăng nhập. Quyền quản trị giao diện không thay thế quyền server-side.

## Kết quả kiểm tra

| Kiểm tra | Kết quả |
| --- | --- |
| Build executive.js và bundle app.js | Đạt; output ghi ngoài checkout |
| Node test suite | 30 đạt, 0 lỗi, 0 bỏ qua trên Cloud; 15 test cũ cũng đã đạt trên laptop |
| Website trong Chromium headless | HTTP 200; kiểm tra operations với fixture ở 1440px/390px đạt, không pageerror; kiểm tra khóa khi logout và giữ dữ liệu nhập tay |
| Dữ liệu thực trên website | Chưa đạt xác minh; UI báo không tải được báo cáo do kết nối ngoài bị chặn |
| Supabase Auth settings | Proxy CONNECT 403; chưa tới được dịch vụ |
| Next ERP `/api/method/ping` | Proxy CONNECT 403; chưa chứng minh ERP hoạt động hay lỗi |
| Google Login end-to-end | Chưa kiểm tra; thiếu kết nối, approved session và staging redirect phù hợp |
| ERP production/revenue/forecast thực | Chưa kiểm tra; không có session/credential server được xác minh |
| Bundle Edge Function | esbuild chuyển đổi/bundle thành công; không thay thế Deno type check |
| Route với dependency giả lập | Đạt: định biên hợp lệ, API định biên lỗi, thiếu định biên, định biên âm, thiếu token |
| Production deploy | Không thực hiện |

Cloud không có các biến ERP/Supabase liên quan trong process và không có secret binding được khai báo; điều này không chứng minh secrets của Edge Function production bị thiếu. Trình duyệt gọi Supabase; Supabase mới gọi ERP, nên Cloud không cần ERP secret cho phát triển frontend.

## Kiểm tra secret

Trong lần kiểm tra ban đầu đã quét 29 commit reachable trong các ref local (repository không shallow), 132 blob duy nhất: không thấy private key, GitHub token, AWS access ID, Supabase secret/service_role JWT hoặc literal ERP_KEY/ERP_SECRET theo các mẫu đã kiểm tra. Không in giá trị credential ra báo cáo. Publishable key trong docs/config.json là cấu hình công khai có chủ đích.

Đây là kiểm tra theo mẫu, không bảo đảm tuyệt đối mọi secret đều được nhận diện; không bao phủ file chỉ có trên laptop, ref GitHub không được fetch hoặc cấu hình runtime production. `.env*`, node_modules và Excel `.xlsx` đã được ignore. Không thêm credential trong thay đổi tài liệu này.

## API operations trong Draft PR

- Thêm `report=pending` (lũy kế từ đầu tháng) và `report=manpower` theo snapshot_date, dùng cơ chế xác thực hiện có trước khi truy cập ERP.
- Frontend reader kiểm tra ngày response, bỏ cache theo ngày khi request có filter và giữ giá trị 0/0%.
- `tests/operations-api.test.mjs` có 6 test mới cho cân đối Pending Loss, giá trị không hữu hạn, ngày sai, attendance, định biên thiếu/0/âm, count không hợp lệ và tổng vượt giới hạn số nguyên an toàn.
- Định biên âm bị từ chối; số FTE thập phân vẫn được giữ vì chưa xác minh ERP yêu cầu số nguyên. Lỗi tải API định biên có cảnh báo khác với chưa đủ lịch định biên; không đưa chi tiết lỗi hoặc credential vào response.
- Hai màn hình có nút chọn nguồn “Nhập trên trình duyệt” (mặc định) và “NextERP · Thử nghiệm”. Chế độ NextERP gọi report tương ứng, hiển thị ngày/nguồn/cảnh báo và lỗi riêng. Không dùng dữ liệu nhập tay để thay thế API lỗi; không sửa localStorage. Pending Loss USD không được cộng vào EA. Đã kiểm tra với fixture, chưa xác minh dữ liệu live.
- Thêm 7 test renderer cho USD/0, retry/lỗi, response sai ngày/đơn vị, thiếu định biên, đổi ngày và response đến sau khi rời trang. Script Chromium `scripts/check-operations-ui.cjs` kiểm tra hai viewport, nhãn HTML không thực thi, chuyển nguồn, giữ dữ liệu nhập tay và logout.
- Chưa áp đặt khóa duy nhất cho dòng nhân lực khi chưa có hợp đồng ERP xác nhận department/type/shift là định danh đủ. Chưa xác minh đơn vị USD và schema thực tế với ERP.

## Công việc tiếp theo

1. Review Draft PR #1, giữ ở trạng thái draft đến khi các điểm tích hợp đã được xử lý. Không merge/push main hoặc deploy production khi chưa được duyệt.
2. Mở task mới bằng Cloud Environment đã publish để kiểm chứng khôi phục. Allowlist Supabase đã lưu nhưng instance cũ vẫn chặn; chưa xác minh kết nối từ instance dùng phiên bản mới.
3. Chuẩn bị staging Supabase/Google OAuth và tài khoản test được duyệt; giữ credential server-side. Không sao chép ERP secrets vào Cloud/frontend.
4. Khi network đã mở, xác minh settings, callback/redirect, Google login/logout, email được duyệt/bị từ chối và đối chiếu production/revenue/forecast/pending/manpower với ERP. Xác nhận USD, semantics định biên, dòng trùng và schema; không sửa production để thử.
5. Review thiết kế UI đã bổ sung với người dùng trên staging. Đối chiếu số liệu/đơn vị trước khi chuyển nguồn mặc định; không trộn USD với EA hoặc dữ liệu nhập tay.
6. Kiểm thử navigation theo quyền, thời gian, mô phỏng, nhập Excel, trình chiếu, logout và mobile. Các test payload và route giả lập chưa thay thế các kiểm tra này.
7. Cân nhắc manifest/lockfile dự án, CI build/test/secret scan và staging workflow. Dữ liệu localStorage vẫn chưa đồng bộ giữa thiết bị.

Hướng dẫn thao tác Web/Mobile và kiến trúc nằm trong README.md. Mã đã push có thể được phát triển trên Cloud mà không cần bật laptop; tiến trình server phải khởi động lại sau restore. Đã xác nhận có phiên bản publish mới; việc khôi phục trong task mới chưa được xác minh.


## Phần thiết kế đã bổ sung

- Pending Loss có biểu đồ top mã tồn dương, công thức cân đối và bảng kỳ do ERP trả về; không tự lấp giá trị tồn còn thiếu.
- Nhân lực có biểu đồ số người có mặt tổng hợp theo bộ phận; không coi đây là định biên từng bộ phận.
- Bảng chi tiết có tìm kiếm tiếng Việt không dấu và lọc loại vật tư/ca, số dòng phù hợp và thông báo khi không có kết quả. Thẻ tổng hợp vẫn thể hiện toàn bộ snapshot.
- Stylesheet riêng cho operations: thanh ngày, nhóm chọn nguồn, thẻ KPI, cảnh báo, empty/error/loading, focus bàn phím, bảng cuộn và layout mobile. Navigation mobile giữ mục đang chọn trong khung nhìn.
- Chromium đã kiểm tra desktop 1440px và mobile 390px với fixture, gồm filter kết hợp search, không tràn trang ngang, dữ liệu nhập tay không đổi và logout; ảnh kiểm tra chỉ chứa dữ liệu giả lập.
- Các phần chưa hoàn tất phụ thuộc tích hợp: xác minh Google Login/ERP thật, schema chất lượng tự động, dữ liệu định biên chi tiết và kiểm chứng restore ở task mới. Không thêm API không được xác nhận hoặc dữ liệu mẫu vào chế độ thật.


## Hoàn thiện màn hình Chất lượng

- Thêm trạng thái thiếu SL kiểm, cảnh báo dữ liệu chưa đủ cơ sở và bảng line tìm kiếm không dấu/kết hợp lọc vượt ngưỡng. Giữ nguyên cách tính OQC có trọng số theo số kiểm.
- Sửa lỗi màu biểu đồ OQC sử dụng nhầm tỷ lệ Loss làm cờ cảnh báo. Màu giờ chỉ phụ thuộc ngưỡng OQC; Chromium kiểm tra cả hai trường hợp trong/vượt ngưỡng.
- Thiết kế toolbar ngày, nguồn dữ liệu, notice, badge và bảng cuộn cho desktop/mobile. Ngày rỗng có hướng dẫn theo quyền; quản trị có đường vào nhập OQC, người xem không có nút nhập.
- Thêm 2 test Node cho lọc và cơ sở tính tổng; script Chromium kiểm tra quality trên 1440px/390px, trạng thái rỗng và đường vào editor bằng fixture.
- Bước build src/operations.js vào thư mục disposable đã được thực thi và lưu vào install_script/start_skill trong bản nháp Cloud. Đây là cập nhật draft mới sau lần publish gần nhất, không tự áp dụng vào snapshot đã publish.
- Chưa thêm API OQC chưa xác minh, chưa deploy và chưa ghi đè bundle đã xuất bản trong docs.

## Kiểm tra lại trên nhánh operations sau ff7d0e4

- Máy mới truy cập được Supabase Auth settings (HTTP 200, Google và email bật, anonymous tắt) và NextERP ping (HTTP 200, pong). Email đang bật khác hướng dẫn chỉ dùng Google. Không thay đổi cấu hình. Chưa xác minh OAuth, quyền báo cáo, phiên bản ERP hay số liệu thật.
- Cài lại công cụ theo README ngoài checkout, build riêng và khởi động server nội bộ thành công. Chưa xác nhận cache công cụ được khôi phục tự động.
- Đã thêm lựa chọn OQC NextERP theo hợp đồng đề xuất trong README, mặc định chưa cấu hình. Pending Loss từ chối đơn vị khác USD nếu nguồn chỉ rõ đơn vị, kiểm tra ngày đầu tháng và số liệu chi tiết. Nếu thiếu đơn vị vẫn dùng giả định USD cũ, cần đối chiếu staging. Nhân sự kiểm tra tổng có mặt, nghỉ và active so với chi tiết.
- 36 test Node đạt, gồm route OQC với Auth và ERP giả lập. Chromium 1440px và 390px đạt với fixture. Bundle Edge Function đạt, chưa kiểm tra kiểu bằng Deno. Không thay đổi bundle docs hoặc deploy.

## Kiểm thử bổ sung sau b9dfa50

- Supabase Auth settings trả 200 và NextERP ping trả pong. Chưa đối chiếu báo cáo bằng tài khoản được duyệt.
- Kiểm thử Edge Function với Auth và ERP giả lập cho Pending Loss và Nhân sự bao gồm kiểm tra Origin, email, ngày, tham số kỳ, đơn vị tiền tệ và tình huống không tải được định biên.
- Khi ERP không cung cấp currency, giao diện cảnh báo USD là giả định. Tỷ lệ có mặt được đối chiếu với tổng có mặt và nghỉ, cho phép sai số làm tròn 0,005 điểm phần trăm.
- 38 test Node đạt. Deno 2.9.9 kiểm tra kiểu index.ts đạt. Build riêng và Chromium 1440px/390px với fixture đạt. Không deploy.

## Cập nhật web sau 25691f9

- Giữ ngày yêu cầu giữa ba báo cáo NextERP trong phiên, thêm nút Hôm nay, bộ lọc trạng thái OQC theo kế hoạch tháng trên trình duyệt, phân trang và xóa bộ lọc. Thông báo riêng cho HTTP 401 và 403.
- Build riêng, 41 test Node và Chromium 1440px/390px đạt với dữ liệu giả lập, gồm kiểm tra đổi tài khoản sau đăng xuất. Chưa có phiên staging để đối chiếu dữ liệu thật. Không deploy.

## Đối chiếu sau lọc

Đã bổ sung tổng theo tập dòng khớp và sắp xếp tăng/giảm trên ba màn NextERP. Build riêng, 43 kiểm thử Node và Chromium 1440px/390px đạt với fixture. Chưa kiểm chứng số liệu thật hoặc thay đổi production.

## Ba màn điều hành

- Khi thiếu dữ liệu nhập tay, hiển thị ngưỡng và dấu —, cho phép mở ngày gần nhất đã lưu trước ngày chọn kể cả tháng trước hoặc thử NextERP cùng ngày.
- Sản xuất hiển thị tiến độ theo output và target ngày, số EA còn thiếu hoặc vượt và giờ có sản lượng cao nhất trong dữ liệu nhận được.
- Nhân lực nhập tay phân biệt thiếu theo từng bộ phận trước bù trừ và thiếu ròng toàn bộ.
- 44 test Node và hai script Chromium ở 1440px, 390px đạt. Ảnh trong review dùng fixture. Chưa xác minh báo cáo thật hoặc phát hành lên GitHub Pages.

## Bản phát hành giao diện sau 61e67b2

Chủ dự án cho phép deploy khi kiểm thử đạt. Bản build trong docs đã cập nhật mã và phiên bản URL tài nguyên. GitHub Pages lấy từ main/docs. Trạng thái phát hành xác minh qua GitHub Pages API.

46 test Node và Deno check đạt. Hai script Chromium kiểm tra trên build docs tại 1440px và 390px với Auth và báo cáo giả lập, gồm máy chủ cũ, lọc trạng thái, đọc XLSX, xem trước và lưu OQC trên trình duyệt. Supabase Auth settings trả 200 và NextERP ping trả pong. Chưa có quyền triển khai Supabase trong Cloud hoặc phiên Google được duyệt để đối chiếu dữ liệu thật. Chưa triển khai Edge Function. Không hiển thị nút đọc báo cáo mà máy chủ chưa công bố.

## Tiếp theo sau bản phát hành 2e0dbf8

Yêu cầu mới thay thế hướng chọn nguồn và nhập tay ở các phần lịch sử bên trên. Nhánh phát triển chỉ đọc NextERP cho Chất lượng, Pending Loss và Nhân lực, bỏ tab nhập và chỉ số liên quan nhập tay. Dữ liệu cũ được giữ nguyên. Bố cục tham khảo fafe647, chưa đọc được nội dung phiên chat local. Xem OPERATIONS_ERP.md và review/README.md.

47 kiểm thử Node, Deno check và hai script Chromium trên desktop và mobile đạt với dữ liệu giả lập. Chưa xác minh schema NextERP thực và chưa phát hành bản chỉ đọc. Cần quyền triển khai Edge Function cùng nguồn OQC hợp lệ trước khi thay giao diện đang chạy.

## Kiểm tra nguồn và tự tải báo cáo sau 88731a4

- Supabase Auth settings trả 200, NextERP ping trả pong, Edge Function trả 401 khi thiếu phiên. Chưa đọc số liệu thực. Kiểm tra ở Cloud trả missing_server_credentials. Xem OPERATIONS_ERP.md để chạy kiểm tra trên máy chủ đã có quyền.
- Đã dùng chung mã đọc NextERP giữa Edge Function và công cụ kiểm tra. Ba màn tự cập nhật ngày hiện tại sau 5 phút, giữ bộ lọc và ngày lịch sử khi đang xem.
- 51 kiểm thử Node, Deno check và hai script Chromium 1440px/390px đạt. Dữ liệu kiểm thử giả lập. Chưa phát hành lên production.

## OQC gốc sau 068625b

Ảnh DevTools đã xác nhận phương thức, tham số POST và các trường chính. Đã nối bộ đọc vào Edge Function và giao diện, thay trạng thái mapping_pending cho phương thức OQC gốc. Kết quả đối chiếu tỷ lệ theo ảnh khớp sau làm tròn. Đã kiểm thử với 57 test Node, Deno check và Chromium 1440px/390px trên dữ liệu giả lập. Kiểm tra trực tiếp tại Cloud vẫn trả missing_server_credentials. Chưa triển khai lên production. Xem OPERATIONS_ERP.md để xác nhận mục tiêu và Scrap.

## Quy tắc kế toán đã xác nhận
Chi phí chỉ gồm lương và bảo hiểm, suất ăn, chi phí cố định.
Lương gồm chính thức, hướng nghiệp, thời vụ, người nước ngoài và Viettech.
Material Loss/Pending Loss được theo dõi riêng, không cộng vào chi phí kế toán
và không xuất hiện trong cơ cấu chi phí/doanh thu. Không có nhóm chi phí khác.

## Biến động nhân sự
Biểu đồ vào mới và nghỉ việc chỉ thống kê nhân viên chính thức.
Nguồn nghỉ việc do HR cập nhật tại Employee Separation
(/desk/tenure/employee-separation). Không suy ra số nghỉ việc từ biến động Active.
Chủ dự án xác nhận tính theo ngày nghỉ thực tế. Không tính hồ sơ chờ nghỉ chưa
đến ngày hiệu lực. Link nguồn có boarding_status=Pending, không dùng riêng trạng
thái này để kết luận nhân viên đã nghỉ. Cần kết nối trường ngày nghỉ thực tế.

## Kỳ ghi nhận Revenue Simulation
CT/SV, doanh thu và chi phí cố định theo tháng dương lịch.
Lương thời vụ của tháng M ghi nhận từ 26 tháng M-1 đến 25 tháng M.
Suất ăn của tháng M ghi nhận từ 21 tháng M-1 đến 20 tháng M.
Bảng tuần mở rộng sang các tuần trước tháng để thể hiện chi phí đầu kỳ.
Không đưa doanh thu tháng trước vào các tuần chỉ có chi phí chuyển kỳ.
Mô phỏng hòa vốn ban đầu coi Lương & BH và suất ăn là biến phí, chi phí cố định
là định phí. Người xem có thể sửa giả định, đây không phải phân loại kế toán mới.

## Rear dùng chung model
Theo xác nhận của chủ dự án, Rear dùng chung được gom toàn bộ giá trị mỗi mã
vào một model đại diện, ưu tiên model có Block 3. Nếu không có Block 3 thì dùng
model đầu tiên nguồn ERP trả về. Không nhân tổng tiền cho từng model dùng chung.
Biểu đồ có bảng đối chiếu mã, danh sách model và model đại diện.

## Chuẩn hóa Pending Rear và heatmap
Pending Rear tiếp tục gom model đại diện về model chính, ví dụ S741 Block 3
và S741 cùng thuộc S741. Cộng cả số lượng và USD của mỗi mã đúng một lần.
Top 7 chỉ hiển thị biểu đồ với code/model/USD, không kèm bảng chi tiết.
Nguồn phát sinh model/ngày được chủ dự án chỉ định là
https://next.il-sungtech.com/desk/stock/material-request-report.
Nguồn này hiện yêu cầu đăng nhập trong môi trường trợ lý, chưa xác minh API/schema.
Không suy diễn việc đã kết nối nguồn này từ URL màn hình.

## Pending Loss — nguồn Dương và heatmap
Chủ dự án xác nhận Top 7 mã Dương xếp theo Dương kho — Giá trị USD trong
tab Cuối kỳ của Material Request Report, không phải mã Pending có qty > 0.
Đã dừng hiển thị tập Pending thay thế để tránh nhầm dữ liệu đối chiếu.
Heatmap mới là Loss phát sinh theo line/ngày, cần nguồn Unplan có line.
Chưa xác minh API/schema của tab Cuối kỳ và nguồn Unplan theo line/ngày vì
trang ERP yêu cầu đăng nhập. Không điền 0 hoặc phân bổ từ model để thay thế.
Màn Pending vẽ snapshot chính trước, số so sánh tải nền, lịch sử tải khi cuộn
đến cơ cấu/heatmap và ưu tiên ngày gần nhất.

## Đính chính nguồn Còn dương
Xác nhận mới nhất của chủ dự án: tab Pending_loss → Kho dương trừ vào loss,
cột Còn dương sau khi trừ phiếu Unplan. Thay thế cách hiểu trước về tab Cuối kỳ.
Cần dùng số lượng còn lại và giá trị USD tương ứng của cùng mã. Chưa xác minh
trường API, không dùng codes.remaining_qty của Pending làm số kho còn dương.

## Pending Loss loading and overview rounding
- Initial mount/date selection now respects authenticated in-memory report cache (15 minutes); explicit Update still forces a fresh request.
- Historical detail requests respect cache; removed unused previous-date requests and stop scheduling when view detached.
- Preserve rendered Pending cards while refreshing. Pending summary amounts round to whole numbers; underlying values unchanged.
- Freshness shows source/cache wait and chart-render duration separately. No authenticated live ERP timing available in workspace.
- Server reader still sends ERP refresh=1 on actual network requests; no server deployment performed in this change.
- Browser check-loss passes desktop/mobile, including cache flag, rounding and early render with delayed comparisons. Legacy operations-live unit suite remains incompatible with current chart DOM/old expectations (7 failures).

## Follow-up Daily loss / remaining surplus
- Owner confirms ERP Daily loss → Day includes issued USD by model and line. Missing dashboard integration must not be described as missing ERP data.
- Fixed daily-saving chart's history trigger: observe its own panel, not only lower structure/heatmap panels. Desktop/mobile regression asserts daily-saving values load from this panel.
- Live report redirects to login without ERP session; Cloud browser control also failed requirements/native input. No report response/schema obtained.
- Heatmap and top remaining warehouse surplus remain unconnected. Need custom ERP source (unplan_loss.py and Material Request Report client) or authenticated report response; do not invent fields or values.

## Overview vs Revenue Simulation accounting reconciliation
- Root cause in source: Simulation used TV 26(previous)–25(current), meals 21(previous)–20(current), plus TV registered extras; Tower/Overview used calendar-only costsFor.
- Extracted accountingPeriodCosts shared by Simulation weekly ledger and accountingCosts range wrapper. Overview, cost breakdown, and forecast use shared accounting cycles. Calendar revenue unchanged.
- Regression checks assert overview matches Simulation total cost, TV and meal totals for Dec01–21 and whole month, including extra TV pay and uploaded base precedence. No authenticated live amounts reproduced.
- Passed simulation-cycle test, desktop/mobile Simulation, TV 1366/1920 and dashboard 1440/390/320/430.

## Forecast priority approved by owner
- No separate closing-date marker. Owner confirms actual ERP data is authoritative per day, including current day; no blanket yesterday cutoff.
- Forecast combines reconciled actual GMES daily quantity/amount with planner quantities for days lacking actuals. Missing planner weeks retain previous same-weekday nearest-week fallback. Future amounts use GMES weighted average unit price as before.
- Shared actualRevenueRows now supplies both actual ledger and forecast, with reconciliation and known-zero preservation; missing actual quantity is not silently repriced as forecast.
- Existing uploaded wages retain precedence; only missing wage bases are projected. Accounting cycles unchanged.
- Applied same blend to Revenue Simulation, classic forecast overview and Tower margin forecast.
- Passed forecast + accounting cycle tests (5), Simulation desktop/mobile, dashboard widths1440/390/320/430, TV1366/1920. Live ERP amounts not verified without authenticated access.

## Temporary wage forecast rule approved by owner
- Missing CT/SV/TV daily wages now repeat the latest uploaded working-day wage before the target week's Monday (W52 example: Dec19 from W51). If the immediately preceding week has no upload, the latest earlier uploaded working day remains the reference; if none, missing stays null.
- Removed production-ratio scaling. Working-day forecast pay is not reduced just because planned output drops or is zero. Nonworking days follow saved calendar. Existing uploaded wages, including zero, retain priority.
- Actual ERP revenue and planner/W53 fallback rules unchanged; fixed costs, foreign wages, insurance, Viettech, extra-pay allocation and TV/meal cycles unchanged.
- Removed redundant payroll-reference ERP quantity requests; the wage reference no longer needs output quantities.
- Regression covers W52 reference Dec19, partial Dec21 upload excluded as a reference for the same week, different planned volumes, off days, explicit zero upload and missing reference. Passed six unit tests, Simulation1440/390 and dashboard1440/390/320/430.

## Overview month cutoff selected date
- Fixed Tower month bounds: first day of selected month through selected date (previously through month-end capped at today, ignoring selected day).
- Clicking Month resets anchor to current production date; changing its date input then updates summary, source requests, costs and displayed range to that cutoff. Existing payroll/meal accounting cycles retained.
- Passed Tower9 unit tests including Dec19, historical month, month-first-day, leap-year selection; dashboard1440/390/320/430 checks changed revenue request/value/description and Month reset to today using mocked revenue.

## Line Confirm per-shift correction
- Owner confirmed Dec21 plans: A20000, C15495, combined35495. Old endpoint returned one scalar (20000 observed) and hourly calculation spread it over1220min, wrongly treating it as both-shift total.
- Backend index.ts now requests production_dashboard.get_dashboard separately with shift Day/Night; returns lineConfirmByShift A/C and their summed lineConfirm. Source dates/nonnegative finite amounts validated; either source failure rejects full response.
- Hourly UI requires confirmed per-shift values; never derives a 50/50 split from scalar legacy response. Each shift independently uses610min excluding breaks; All joins A thenC. Legend shows both shift plans. Missing split hides curve with explicit message.
- Tests: A18h18033, A19h20000, C07h15495, All07h35495; off-shift zero, invalid split, unavailable Night;12 unit tests and browser widths1440/390/320/430 passed.
- Frontend may be deployed via Pages, but Supabase function index.ts must also be updated. Workspace has no Supabase deployment CLI/token connection. Actual ERP Day/Night-filtered returned figures not verified live; owner should verify legend A20000/C15495 after function update. No hardcoded production plans.

## Supabase paste/bundle deployment recovery
- Owner reported deploy bundler parse error at index.ts:3:3 (`}`), before deployment. Repository source parses and passes backend tests; actual editor contents unavailable.
- Prepared review/production-deploy/index.ts and identical index.txt as a self-contained esbuild ESM bundle with no local imports. Full-file replacement instructions in README. No frontend rebuild required for this recovery.
- node --check and backend Line Confirm test passed against the exact bundled artifact via PRODUCTION_TEST_ENTRY; source production + endpoint12 tests pass as well. Live Supabase deployment remains user-operated.

## Single-day overview and production-wide shift selection
- Single-point margin/ST/OQC line charts now render as bars with visible numeric/% labels; missing values remain missing. Pending snapshot shares cached reads, retries once for same selected date on transient failure and reports source load failure accurately (not nonexistent data). No live ERP response verified in this workspace.
- Replaced ST-only selector with production-wide All/Day/Night selection. Scoped current, comparison, daily/monthly output, model/line/cutoff and ST detail reads use the selected shift. Daily progress uses A or C plan, summed plan for All. Hour chart shift buttons also synchronize selector and all production panels.
- Weekly planner values are explicitly two-shift only; per-shift views do not display two-shift plan bars/remaining totals as shift-specific. Actual weekly/monthly production still follows selected shift.
- Plan labels positioned above planned and actual points with extra top clearance; SVG regression checks separation. Removed irrelevant other-shift alert/heatmap columns in selected-shift views. Stale async render responses guarded by shift revision.
- Tests:21 production/Tower/LineConfirm units; new single-day overview test1440/390 verifies chart data and Pending retry; dashboard1440/390/320/430 verifies All/Day/Night outputs/ST/progress/model/line and SVG labels; Simulation/Loss1440/390 and TV1366/1920 passed.
- Frontend-only release; existing deployed per-shift backend is sufficient. No new Supabase deployment required.

## Pending Loss source failure diagnosis (unresolved live)
- Owner screenshot confirms ERP Pending_loss Day2026-12-21 has current58.58K USD, opening60.91K, issued1.99K, saving4.31K (rounded). Dashboard still fails; do not infer source absence.
- Verified source calls period=closing and requires month-start from_date, selected to_date, codes and balanced totals. UI screenshot is Day. This is a mismatch to investigate, not confirmed root cause; no period/amount/validation bypass introduced.
- Opened ERP via native Cloud browser; reaches Login. Browser plugin requirements failed, native app.typeCharacters works for navigation. No authenticated ERP response available.
- Added safe backend error codes PENDING_PERIOD/START_DATE/END_DATE/CODES/CURRENCY/BALANCE/TIMEOUT/HTTP_xxx/SCHEMA; only valid dates/allowlisted period metadata and error code returned/logged after existing auth.
- Frontend propagates safe codes and shows human-readable reason + source date window in the failing loss panel. Existing generic502 masked the root before this change.
- review/pending-diagnostic/index.txt is a single-file bundle to copy into Supabase production index.ts. Deployment requires owner; workspace has no Supabase deployment connection.
- Backend19 tests pass, exact bundle diagnostic tests pass, browser day overview1440/390 tests check visible error reason and Pending retry, dashboard1440/390/320/430 passes. Live Pending Loss remains unresolved until deployed diagnostic code is observed.

## Confirmed Pending END_DATE mismatch / bounded-request candidate
- Owner's deployed diagnostic shows requested2026-12-21 vs returned2026-12-01→2026-12-22, PENDING_END_DATE. This confirms a date-window mismatch, not why ERP chose22 (default/latest vs ignored args vs boundary semantics unverified).
- Added explicit from_date=month01 and to_date=selected date to existing closing request, retaining date, refresh1 and all strict response date/balance checks. ERP custom signature/source remains unavailable; this is a bounded-request candidate requiring live validation, not a verified recovery.
- review/pending-date-fix/index.txt is a new single-file backend bundle for owner deployment. If same mismatch persists, inspect actual ERP request contract; do not loosen validation or re-label22 as21.
-21 backend/API/window tests pass; bundled pending diagnostic and Line Confirm tests pass. No frontend change or data hardcoding.

## Owner-approved current Pending Loss overview card
- Owner explicitly changed only overview card07 to current Pending Loss, independent of selected finance/production date. Example historical selection21/12 should show current22/12 snapshot, clearly labelled.
- Tower now requests pendingDate from current Vietnam calendar day (UTC+7), not selected range end or production-day cutoff. Existing backend strict response-window validation remains unchanged; no relabelling mismatched snapshots and no hardcoded22/12.
- Note states Pending Loss hiện tại · Lũy kế tháng đến <validated pending.date>. Failure message uses the requested current date as well. Other reports/range filters and Pending Loss module unchanged.
- Frontend-only. Browser test1440/390 selects historical cutoff and verifies all Pending requests use calendar today while revenue requests follow selected cutoff, checks actual-date label and diagnostic failures. Dashboard1440/390/320/430 and Tower9 tests pass.

## Production heatmap pinned Line / overview OQC loading
- Production heatmap first th column now sticky left with opaque white background, stacking and separate table borders; horizontal and vertical scrolling preserved. Browser verifies line x stays fixed while data cells move at1440/390/320/430.
- Root OQC wait in overview: sequential per-day reads for missing dates, unused history returned by those reads, and render gated on full period completion.
- Per-view report promise cache deduplicates reads shared by widgets. OQC reuses allowlisted aggregate daily rows from each response, prioritizes newest missing dates, limits history/monthly fetch concurrency to2 and avoids already-covered dates. Weighted ng/output aggregation unchanged; missing counters never averaged/imputed.
- Progressive render shows complete buckets immediately, labels historical loading progress, fills remaining buckets in background. Existing charts destroyed before redraw; stale view guards retained. Fetch timeout timers cleared on settlement.
- New check-oqc-loading.cjs gates history to prove first partial chart appears before history resolves, checks exact weighted final values, no duplicate dates, max2 concurrent calls and5 report calls for a21-day rolling-history fixture (old path15). Desktop/mobile pass.
- Single-day overview1440/390, dashboard1440/390/320/430, Tower9 units pass. Frontend-only release; no Supabase update required. Actual authenticated ERP response latency not measured here.

## Quality screen progressive loading / monthly model heatmap
- Native ng/output quality screen no longer waits for the month's per-day history and previous-planned-day comparison before rendering selected-day cards/Paretos. Initial/date reads respect15-minute authenticated cache; explicit Update still forces fresh selected-day data. Two background history workers share per-date requests with comparison and stop scheduling after revision/navigation.
- Selected-day figures/Paretos stay fixed. Trend totals and Scrap reuse source daily history; A/C history fills from each actual daily snapshot. Prior-day card fills asynchronously when planned comparison is available.
- Removed generic header zoom buttons only from the two qualityTrend panels; series toggles remain. OQC/Scrap horizontal plots follow latest dates on initial render and preserve a user-scrolled position during enrichment. No extra vertical scrolling for trend SVG.
- Added model/day OQC heatmap: entire selected month columns, source models' ng/output weighted totals per day, sticky model column/header, missing/no-output/future cells remain —. Loads model history through available current production date or month end for historical months; daily trend/cards remain cut off at selected day. Historical-month test verifies Nov30 data even when selectedNov19.
- Frontend-only, no new backend parameters/deployment. Initial backend report latency remains dependent on ERP; authenticated timings not measured.
- New check-quality.cjs at1440/390 proves selected cards render while historical reads are held, cache flagfalse, no duplicate grids/extra zoom buttons, auto-scrolllatest, monthly dates/ratio2%, future blanks and changedmonth. Dashboard1440/390/320/430, Loss1440/390, overviewday1440/390,23 nativeOQC/API units passed.
