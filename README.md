# IL-SUNG TECH · Executive Dashboard

Tổng quan mở ở Lũy kế tháng. Doanh thu thực lấy từ GMES qua hàm production. Chi phí, giờ công và ST dùng bản trên máy cho đến khi Admin đồng bộ lần đầu. Các khoản chi phí cố định và Viettech phân bổ theo lịch làm việc quản trị; mặc định thứ Hai đến thứ Bảy, nghỉ Chủ nhật. Khi GMES thiếu giá một phần, Tổng quan hiển thị lợi nhuận tạm tính theo [quy tắc tài chính](FINANCE_RULES.md).

Các màn có nhãn Mô phỏng sử dụng dữ liệu minh họa. Không đưa dữ liệu nhân viên, file Excel nội bộ hoặc khóa riêng vào mã nguồn. Không dùng thiết bị chung để nhập thông tin lương. Đăng xuất không xóa dữ liệu nhập trên máy.

## Chất lượng, Pending Loss và Nhân lực

Trên nhánh phát triển, ba màn chỉ đọc NextERP. Báo cáo tự tải khi mở màn hình hoặc đổi ngày. Ngày chọn dùng chung trong phiên và được đặt lại khi đăng xuất. Không còn bộ chọn nhập tay, biểu mẫu XLSX hoặc ngưỡng nhập tay cho ba báo cáo. Dữ liệu cũ của người dùng vẫn được giữ trên máy. Tổng quan chỉ dùng trường ERP tương ứng và để trống chỉ số thiếu nguồn. Chế độ Mô phỏng riêng của Tổng quan không phải dữ liệu thực.

- [Ảnh kiểm thử giao diện](review/README.md)
- [Hợp đồng dữ liệu và kiểm tra trước khi phát hành](OPERATIONS_ERP.md)

## Cập nhật giao diện

Giữ tên hàm toàn cục của executive.js để các nút trong mẫu giao diện hoạt động. Chạy từ thư mục gốc khi đã cài esbuild và @supabase/supabase-js. Các lệnh ghi vào docs bên dưới dành cho bản phát hành đã được duyệt; khi phát triển dùng thư mục build riêng ở phần Cloud.

```sh
esbuild src/operations.js --minify-whitespace --outfile=docs/operations.js
esbuild src/executive.js --minify-whitespace --outfile=docs/executive.js
esbuild src/sync.js --minify-whitespace --outfile=docs/sync.js
esbuild src/tower.js --minify-whitespace --outfile=docs/tower.js
esbuild src/app.js --bundle --minify --outfile=docs/assets/app.js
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
| `src/operations.js` | Chỉ số NextERP cho Tổng quan |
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
NODE_PATH=/workspace/dashboard-tools/node_modules /workspace/dashboard-tools/node_modules/.bin/esbuild src/app.js --bundle --minify --outfile=/workspace/dashboard-build/assets/app.js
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



### Kiểm tra ba màn chỉ đọc

Sau khi chạy server nội bộ theo hướng dẫn trên, dùng Chromium với dữ liệu giả lập. Script đầu kiểm tra dịch vụ cũ, script thứ hai kiểm tra báo cáo mới. Có thể đặt DASHBOARD_SCREENSHOT_DIR để lưu ảnh.

```sh
NODE_PATH=/workspace/dashboard-tools/node_modules node scripts/check-dashboard-pages.cjs
NODE_PATH=/workspace/dashboard-tools/node_modules node scripts/check-operations-ui.cjs
```

### Tự cập nhật báo cáo NextERP

Ngày sản xuất hiện tại tự tải lại sau 5 phút, kiểm tra mỗi 30 giây và khi quay lại tab. Mốc đổi ngày là 08:00 Việt Nam. Khi xem ngày lịch sử, lọc, sắp xếp, phân trang sau trang đầu, phóng to hoặc trình chiếu, hệ thống tạm dừng tự tải. Nút Cập nhật tải ngay và đặt lại bộ lọc. Thời gian hiện trên thanh báo cáo là lúc trình duyệt nhận dữ liệu, có thể khác thời điểm ERP ghi nhận nghiệp vụ.
## Tổng quan trên điện thoại và PWA

Mở trang qua HTTPS hoặc localhost. Trong Tổng quan, chọn **Thêm → Cài ứng dụng**. Trên iPhone, mở trang bằng Safari, chọn Chia sẻ → Thêm vào Màn hình chính. Icon khởi động ở Tổng quan. Người dùng vẫn cần kết nối mạng và tài khoản được cấp quyền. Service worker chỉ trả trang thông báo khi mất mạng, không lưu dữ liệu ERP. Dữ liệu nhập trong trình duyệt có thể tách biệt giữa trình duyệt và ứng dụng đã cài.

Biểu đồ dùng bản UMD Chart.js 4.6.3 trong `docs/chart.js` và giấy phép đi kèm. Màn Tổng quan chỉ tải thư viện và truy vấn theo ca khi vùng biểu đồ tương ứng gần xuất hiện. Chi tiết số liệu mở bằng nút góc trên bên phải. Tuần xem theo ngày, tháng theo tuần ISO cắt tại biên tháng, quý và năm theo tháng. ST tuần lấy trung bình các ngày có ST. Total dùng ST All của ERP. Cơ cấu dùng Active theo loại lao động, ưu tiên trường structure của hàm production mới để tính cả ngày và đêm. Khi thiếu trường này, chú thích ghi phạm vi ca ERP trả về. Ngoài chính thức, hướng nghiệp và thời vụ ngắn hạn, các loại còn lại được tính vào thời vụ dài hạn. Số nhân lực là ảnh chụp tại ngày chốt. Loss là lũy kế từ đầu tháng tới ngày chốt, tính theo USD từ NextERP. Dữ liệu tiền không được suy từ số lượng EA.


## Đồng bộ Quản trị

Trong Supabase SQL Editor của dự án hiện tại, chạy tệp `supabase/migrations/202612200001_dashboard_sync.sql`. Chạy lại an toàn, không xóa phiên bản cũ. Tải lại Dashboard. Trên máy đã nhập dữ liệu, kiểm tra số mục, sao lưu, sau đó bấm **Đồng bộ dữ liệu lên máy chủ**. Chỉ dùng máy có bản đầy đủ cho lần đầu. Bản sao lưu JSON chứa thông tin tài chính nhạy cảm, lưu riêng và không đưa lên Git. Lịch sử máy chủ hỗ trợ khôi phục từ phiên bản trước bằng cách tạo phiên bản mới.

Mỗi lần sửa, lưu biểu mẫu rồi bấm Đồng bộ. Máy khác nhận thay đổi khi tải lại. Bản nháp xung đột phải đối chiếu riêng, không tự ghi đè. Bản gốc trên mỗi máy giữ nguyên, không tự hợp nhất. Ba báo cáo vận hành vẫn dùng NextERP.

Chỉ Admin Google hiện tại được ghi. Bảng ils_private.finance_readers mặc định trống. Chỉ cấp quyền bằng UUID trong Supabase cho người được phê duyệt đọc toàn bộ số liệu tài chính kể cả lương. Người xem thường không có quyền đọc kho. Không dùng khóa service_role trong trình duyệt.
