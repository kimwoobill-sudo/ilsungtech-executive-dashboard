# IL-SUNG TECH · Executive Dashboard

Tổng quan mở ở Lũy kế tháng. Doanh thu thực lấy từ GMES qua hàm production. Chi phí, giờ công và ST nhập trên máy lưu riêng theo tài khoản trong trình duyệt. Các khoản chi phí cố định và Viettech phân bổ theo lịch làm việc quản trị; mặc định thứ Hai đến thứ Bảy, nghỉ Chủ nhật. Lợi nhuận thực chỉ dùng chi phí đã nhập và doanh thu có đủ giá.

Các màn có nhãn Mô phỏng sử dụng dữ liệu minh họa. Không đưa dữ liệu nhân viên, file Excel nội bộ hoặc khóa riêng vào mã nguồn. Không dùng thiết bị chung để nhập thông tin lương. Đăng xuất không xóa dữ liệu nhập trên máy.

## Cập nhật giao diện

Giữ tên hàm toàn cục của executive.js để các nút trong mẫu giao diện hoạt động. Chạy từ thư mục gốc khi đã cài esbuild và @supabase/supabase-js. Các lệnh ghi vào docs bên dưới dành cho bản phát hành đã được duyệt; khi phát triển dùng thư mục build riêng ở phần Cloud.

```sh
esbuild src/operations.js --minify-whitespace --outfile=docs/operations.js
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


## Kiến trúc và phát triển trên Cloud

Luồng dữ liệu: trình duyệt → Supabase Auth (Google OAuth/PKCE) → Edge Function `production` → Next ERP (ERPNext). Frontend được phục vụ tĩnh từ `docs/`; ERP credential chỉ được đọc ở Edge Function.

| Thành phần | Vai trò |
| --- | --- |
| `src/executive.js` | Giao diện điều hành, mô phỏng, chi phí, lịch làm việc, ST, nhập Excel và trình chiếu |
| `src/app.js` | Supabase session, Google Login, gọi báo cáo, tích hợp dữ liệu thực |
| `src/production.mjs` | Tính toán và kiểm tra dữ liệu sản xuất |
| `src/operations.js` | Factory Action Center và liên kết nghiệp vụ |
| `supabase/functions/production/index.ts` | Xác thực, allowlist email, kiểm tra tham số, đọc API ERP |
| `tests/*.mjs` | Bộ test Node cho sản xuất, lịch, lương, forecast, line và operations |

Lưu ý cập nhật so với mô tả đầu tài liệu: lịch làm việc hiện lấy từ cấu hình quản trị theo tháng; mặc định thứ Hai đến thứ Bảy, nghỉ Chủ nhật (`working()`), không còn mặc định chỉ thứ Hai đến thứ Sáu. Số mục hiển thị phụ thuộc quyền; ST nằm trong Quản trị.

### Build và test không ghi đè bản hiện tại

Cloud hiện dùng Node 24, Python 3, esbuild 0.28.2 và `@supabase/supabase-js` 2.120.1. Công cụ được cài ngoài checkout; không có package manifest/lockfile của dự án. Các lệnh sau chỉ ghi vào thư mục build riêng:

```sh
cd /workspace/ilsungtech-executive-dashboard
mkdir -p /workspace/dashboard-tools /workspace/dashboard-build
npm install --prefix /workspace/dashboard-tools --cache /workspace/.npm-cache --no-audit --no-fund --save-exact esbuild@0.28.2 @supabase/supabase-js@2.120.1 playwright-core@1.66.1
cp -a docs/. /workspace/dashboard-build/
/workspace/dashboard-tools/node_modules/.bin/esbuild src/operations.js --minify-whitespace --outfile=/workspace/dashboard-build/operations.js
/workspace/dashboard-tools/node_modules/.bin/esbuild src/executive.js --minify-whitespace --outfile=/workspace/dashboard-build/executive.js
NODE_PATH=/workspace/dashboard-tools/node_modules /workspace/dashboard-tools/node_modules/.bin/esbuild src/app.js --bundle --minify --outfile=/workspace/dashboard-build/app.js
node --test tests/*.mjs
```

Kiểm tra cổng trước khi chạy server nội bộ:

```sh
python3 -m http.server 3000 --bind 127.0.0.1 --directory /workspace/dashboard-build
```

Server này dành cho kiểm tra trong Cloud, không phải link truy cập từ điện thoại. Khi cần xem trên Web/Mobile, yêu cầu Codex cấu hình preview có xác thực; không dùng địa chỉ localhost trên điện thoại. Server phải khởi động lại sau khi môi trường được khôi phục. Đăng nhập thật trên preview cần OAuth redirect và CORS tương ứng trong môi trường thử nghiệm; không tự thêm preview vào production.

### Tiếp tục trên ChatGPT Web và Mobile

1. Trong Settings → Codex Cloud → Environments, mở môi trường `ilsungtech-executive-dashboard`, môi trường đã có phiên bản publish mới được xác nhận. Khi đổi thiết lập, review/save rồi publish bản cập nhật; máy đang chạy không tự chuyển sang phiên bản mới.
2. Mở Codex trong ChatGPT Web hoặc giao diện Mobile có hỗ trợ Cloud task, dùng cùng tài khoản/workspace, chọn repository và Cloud Environment này. Nếu ứng dụng Mobile không có bộ chọn Cloud, dùng trình duyệt Web được hỗ trợ. Kết nối GitHub cần còn hiệu lực; laptop không cần bật sau khi mã đã push.
3. Bắt đầu task bằng: “Đọc README.md và PROJECT_STATUS.md, kiểm tra git status và origin/main, tiếp tục công việc …; không deploy production.” Dùng checkout sẵn có; mỗi task đã được cô lập, không cần tạo worktree.
4. Yêu cầu báo cáo diff, build/test và preview nếu cần. Lưu công việc bằng commit trên nhánh phát triển và push/PR khi đã xác nhận; không dựa vào chat hoặc một phiên máy Cloud để lưu mã lâu dài. Merge/push main có thể kích hoạt GitHub Pages, nên cần phê duyệt trước.
5. Kiểm tra task mới khôi phục được công cụ, chạy lại build/test và khởi động server. Đây là bước xác nhận tái sử dụng thực tế, chưa được thực hiện trong lần kiểm tra này.

Mã chưa commit/chưa push trên laptop không tự xuất hiện trong Cloud. Dữ liệu chi phí/ST nhập trong dashboard nằm trong localStorage theo tài khoản và trình duyệt; không tự đồng bộ giữa laptop, Web, Mobile hay GitHub. Không đưa dữ liệu lương/Excel nội bộ vào repository để chuyển thiết bị.

### Bảo mật và kiểm tra tích hợp

- `docs/config.json` chứa URL Supabase và publishable key dùng công khai ở trình duyệt; không đặt ERP key/secret, Supabase secret key hoặc service_role trong frontend, Git, chat hay log.
- `ERP_KEY`, `ERP_SECRET`, `APPROVED_EMAILS`, `DASHBOARD_ORIGIN` thuộc cấu hình server-side của Edge Function. `SUPABASE_URL` và `SUPABASE_ANON_KEY` được function sử dụng để kiểm tra user; không sao chép credential từ production sang Cloud.
- `verify_jwt = false` trong Supabase config: function tự kiểm tra Bearer token qua Auth API, Google identity/email verified và allowlist trước khi đọc ERP. Cần kiểm chứng hành vi trên deployment; đọc mã nguồn chưa xác nhận cấu hình đang chạy.
- Sau khi mở network cho Supabase, kiểm tra `/auth/v1/settings` bằng publishable key, Google provider, Site URL/redirect và callback trong Google Cloud. Không đăng nhập hoặc thay đổi cấu hình production tự động.
- Trên staging với tài khoản được phép: kiểm tra thiếu token → 401 khi Origin hợp lệ; Origin sai/email ngoài allowlist → 403; ngày/tham số sai → 400; dữ liệu production/revenue/forecast khớp Next ERP. Chưa có session được cấp phép thì không tuyên bố đã kiểm thử end-to-end.
- Nếu phát hiện secret trong Git, cần thu hồi/rotate và xử lý lịch sử có phê duyệt; chỉ xóa ở commit mới không đủ.

Xem [PROJECT_STATUS.md](PROJECT_STATUS.md) để biết bằng chứng, giới hạn kiểm tra và công việc tiếp theo.


### Nhánh operations đang review

[Draft PR #1](https://github.com/kimwoobill-sudo/ilsungtech-executive-dashboard/pull/1) dùng nhánh `codex/operations-live-data`, base `main`. Chọn nhánh này khi tiếp tục công việc trên Cloud; không mặc định coi mã trên main đã có thay đổi của PR.

PR bổ sung API Pending Loss/Manpower và chế độ đọc riêng “NextERP · Thử nghiệm” trong hai màn hình. Mặc định vẫn dùng dữ liệu nhập trên trình duyệt; nút chọn nguồn không sửa dữ liệu đã lưu. Pending Loss API hiển thị USD riêng với số lượng, không cộng vào EA nhập tay. Nhân lực hiển thị snapshot và cảnh báo khi thiếu/lỗi định biên. Chưa xác minh schema/đơn vị với ERP thật; chưa merge hoặc deploy production. Bộ test Node hiện có 46 test, cùng kiểm tra Chromium giả lập ở 1440px và 390px.


Kiểm tra giao diện operations với dữ liệu giả lập (không đăng nhập hoặc gọi ERP thật), sau khi build và chạy server nội bộ theo hướng dẫn trên:

```sh
NODE_PATH=/workspace/dashboard-tools/node_modules node scripts/check-operations-ui.cjs
```

Script dùng Chromium tại `/usr/bin/chromium`; có thể đặt `CHROMIUM_PATH` và `DASHBOARD_TEST_URL` cho môi trường khác. Kiểm tra nguồn nhập tay/NextERP, USD và giá trị 0, cảnh báo thiếu định biên, lỗi API, dữ liệu nhãn chứa HTML được hiển thị như văn bản, dữ liệu localStorage được giữ nguyên và dashboard khóa khi đăng xuất. Đây là kiểm tra với fixture, không phải xác nhận số liệu production.


### Hoàn thiện thiết kế báo cáo operations

- Pending Loss: bộ chọn nguồn có trạng thái đang chọn; thanh ngày báo cáo, thẻ tổng hợp USD, công thức cân đối, top 6 mã có giá trị tồn dương, diễn biến theo kỳ khi ERP có dữ liệu, tìm kiếm mã/tên/model và lọc loại vật tư.
- Nhân lực: thẻ có mặt/nghỉ/active/định biên/tỷ lệ có mặt, cảnh báo nguồn, biểu đồ có mặt theo bộ phận và chi tiết lọc theo ca. Không suy ra định biên từng bộ phận từ định biên tổng.
- Tìm kiếm không phân biệt dấu tiếng Việt; bộ lọc chỉ tác động bảng chi tiết, không thay đổi tổng báo cáo hoặc gọi lại API. Trạng thái rỗng, không tìm thấy, tải và lỗi được phân biệt.
- `docs/operations-live.css` chứa style riêng, được liên kết trong index.html. Bảng cuộn nội bộ, tiêu đề bảng giữ vị trí, focus bàn phím rõ; mục điều hướng mobile tự cuộn vào vùng nhìn thấy.
- Không thêm forecast hoặc lịch sản xuất giả vào báo cáo thật. Các biểu đồ chỉ trình bày trường có trong response; schema và số liệu vẫn cần đối chiếu staging.


### Chất lượng theo line

Màn hình Chất lượng mặc định dùng dữ liệu nhập trên trình duyệt. Có tìm line không phân biệt dấu tiếng Việt, lọc line vượt ngưỡng OQC hoặc Loss, trạng thái từng line và cảnh báo line thiếu cơ sở số kiểm. Bộ lọc chỉ tác động bảng chi tiết; không làm thay đổi tổng và biểu đồ. Ngưỡng bằng kế hoạch được coi là trong ngưỡng, chỉ lớn hơn mới cảnh báo.

OQC tổng dùng số lỗi / số kiểm. Khi có line chỉ nhập tỷ lệ nhưng thiếu số kiểm, tổng có thể hiện dấu —; không dùng trung bình các tỷ lệ thay thế. Màu biểu đồ OQC xét theo ngưỡng OQC, độc lập với Loss. Ngày chưa có dữ liệu có hướng dẫn phù hợp quyền; nút nhập OQC chỉ xuất hiện cho quản trị viên.

### Thử nghiệm NextERP cho Chất lượng

Trong bản build phát triển, chọn Chất lượng → NextERP · Thử nghiệm để đọc `report=quality` theo ngày. Sau xác thực, Edge Function trả 501 nếu thiếu cấu hình hợp lệ. Chưa xác nhận phương thức OQC thật. Chỉ cấu hình `ERP_OQC_METHOD` phía server trên staging sau khi xác minh phương thức chỉ đọc thuộc `ilsungtech_erp`, quyền và ngày nghiệp vụ.

Hợp đồng đề xuất cho GET với tham số `date` là `message.date` trùng ngày yêu cầu và `message.rows` có một dòng mỗi line gồm `line`, `inspected` (số sản phẩm kiểm), `defective` (số sản phẩm lỗi, không phải số lần phát hiện lỗi). OQC ngày bằng tổng sản phẩm lỗi chia tổng sản phẩm kiểm. Chưa kiểm hiển thị —. Không suy ra Material Loss từ OQC. Nếu nguồn có cấu trúc khác, cần điều chỉnh bộ chuyển đổi và kiểm thử trước khi bật.

### Đối chiếu ba màn NextERP

Chọn ngày và bấm **Cập nhật**. Chất lượng, Pending Loss và Nhân lực dùng chung ngày đã yêu cầu cho đến khi đăng xuất hoặc tải lại trang. **Hôm nay** quay về ngày sản xuất hiện tại. Ngày nhập tay vẫn độc lập.

OQC so sánh tỷ lệ từng line với kế hoạch tháng lưu trên trình duyệt (mặc định 0,3%). Line chưa kiểm có trạng thái riêng. Tìm kiếm và lọc áp dụng trước khi chia trang 50 dòng. **Xóa bộ lọc** trở về trang đầu và giữ nguyên tổng báo cáo.

Khi tìm kiếm hoặc chọn bộ lọc, **Tổng sau lọc** tính trên mọi trang khớp điều kiện. OQC dùng tổng số lỗi chia tổng số kiểm. Tỷ lệ có mặt dùng tổng có mặt chia tổng có mặt và nghỉ. Pending Loss chỉ cộng số tiền tồn theo mã, không cộng số lượng khác đơn vị. Các thẻ đầu trang giữ số liệu toàn báo cáo.

**Sắp xếp** áp dụng trước khi chia trang, theo OQC, giá trị tồn hoặc số người có mặt. Line chưa kiểm luôn ở cuối khi sắp xếp theo OQC. **Xóa bộ lọc** cũng khôi phục thứ tự NextERP.

### Xem bản phát triển

[Ảnh desktop và mobile với dữ liệu giả lập](review/README.md). GitHub Pages chạy từ main. Push nhánh phát triển không cập nhật trang đang dùng. Để tạo lại ảnh từ bản build riêng đang chạy cục bộ, dùng `NODE_PATH=/workspace/dashboard-tools/node_modules DASHBOARD_SCREENSHOT_DIR=review node scripts/check-dashboard-pages.cjs`. Script chặn yêu cầu ra ngoài, giả lập Auth và báo cáo ngay trong Chromium.

## Báo cáo vận hành trên website

- Chất lượng hiển thị OQC của các line được lọc theo tổng số lỗi và số kiểm. Không lấy trung bình các tỷ lệ.
- Pending Loss nhập tay tính bằng EA. Tìm mã và lọc trạng thái theo ngày chốt. Mã hết tồn được xếp vào Đã xử lý dù từng có kế hoạch quá hạn.
- Nhân lực cho phép tìm bộ phận và lọc thiếu, đủ hoặc dư người theo số có mặt so với định biên. Tỷ lệ đi làm dùng tổng có mặt chia tổng Active.
- Các tổng ở đầu trang giữ nguyên khi lọc. Dữ liệu nhập tay nằm trong trình duyệt theo tài khoản. Tài khoản quản trị có thể nhập XLSX và kiểm tra trước khi lưu.
- Nút NextERP thử nghiệm chỉ xuất hiện nếu báo cáo sản xuất trả về tên báo cáo trong `operationsReports`. Edge Function cũ không cung cấp trường này. Bản web hoạt động độc lập với việc cập nhật Edge Function. OQC cần thêm phương thức hợp lệ phía server.
