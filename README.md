# BƯỚC — Cửa hàng giày trực tuyến

Dự án mẫu thương mại điện tử giày gồm giao diện React, API Node.js/Express kết nối SQL Server và các notebook thử nghiệm machine learning.

## Bộ sưu tập Aero Drift

Mở đường dẫn gốc để xem màn hình chọn phối màu. Trên cơ sở dữ liệu mới, chạy `backend/database/seed-aero-drift.sql` sau `schema.sql` để thêm 12 mẫu BƯỚC Aero và 108 biến thể demo. Script bỏ qua mẫu đã tồn tại. Giá, tồn kho và mô tả phục vụ trình diễn. Mốc miễn phí giao hàng 1 triệu đồng là chỉ báo trên giao diện, API đặt hàng hiện tính tổng tiền sản phẩm.

- Bấm mũi tên, chọn ảnh thu nhỏ hoặc vuốt ngang để chuyển mẫu. Rê chuột lên đôi giày để xem hiệu ứng nghiêng nhẹ. Cuộn dọc đến danh mục, chọn nhóm giày hoặc **Gợi ý cho bạn**. Mỗi lần bấm **Xem thêm**, danh mục hiện tối đa 8 đôi tiếp theo. Nếu thiết bị bật giảm chuyển động, chọn **Bật hiệu ứng** để xem hoạt ảnh chuyển giày. Sau lần tương tác đầu tiên, trình chiếu tự động dừng.
- X mở hướng dẫn chọn size, Y đổi trạng thái yêu thích, B mở chọn size để thêm vào giỏ. Chọn ảnh lớn để xem chi tiết. Bấm thanh tổng tiền để mở giỏ.
- Chọn **Cửa hàng** hoặc nhấn Esc để cuộn tới phần mua sắm. Bấm logo **BƯỚC** để trở lại đầu trang. Khi chưa có dữ liệu Aero, website mở cửa hàng như trước.
- Ảnh WebP và phông chữ được lưu ở `frontend/public`. Phần cuối URL ảnh `#drift-01` đến `#drift-12` xác định vùng ảnh hiển thị. Nếu thay ảnh chính bằng URL khác, sản phẩm vẫn có trong danh mục nhưng rời bộ chọn Aero.

## Cấu trúc

- `backend/`: REST API và schema SQL Server.
- `frontend/`: giao diện React + Vite.
- `dataset/`: dữ liệu Online Shoppers và thông tin nguồn/license.
- `machine-learning/`: notebook baseline và recommender; script làm sạch dữ liệu Retailrocket.
- `docs/`: đặc tả yêu cầu và sơ đồ hệ thống.

## Chạy ứng dụng cục bộ

Trên Windows, sau khi đã cấu hình SQL Server và môi trường Python ở lần đầu, nhấp đúp **START-DO-AN.cmd** để chạy AI service, backend, frontend và mở trang cửa hàng. Có thể chạy `node run-local.cjs` từ thư mục gốc nếu muốn giữ trình duyệt hiện tại. Nhấn **Enter** hoặc **Ctrl+C** để dừng các dịch vụ.

### Backend và SQL Server

1. Tạo database `shoe_ecommerce` trên SQL Server và chạy `backend/database/schema.sql`.
2. Từ thư mục gốc, sao chép file cấu hình mẫu:

   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```

3. Điền thông tin đăng nhập SQL Server trong `backend\.env`. Có thể cấu hình `DB_INSTANCE` cho SQL Server Express hoặc dùng `DB_PORT` khi kết nối qua TCP.
4. Cài các dependency Python dùng cho AI service:

   ```powershell
   .\.venv\ml-runtime\Scripts\python.exe -m pip install -r machine-learning\requirements.txt
   ```

5. Chạy `START-DO-AN.cmd` hoặc `node run-local.cjs` từ thư mục gốc. Script kiểm tra SQL Server, sau đó chạy AI service tại `http://127.0.0.1:8000`, backend tại `http://127.0.0.1:5000` và frontend tại `http://127.0.0.1:5173`. Khi `AI_SERVICE_API_KEY` để trống trong `backend\.env`, script tạo khóa ngẫu nhiên chỉ dùng trong lần chạy đó và truyền khóa cho backend cùng AI service. Không đưa AI service lên mạng công khai.

Để chạy riêng backend bằng `npm run dev`, cần khởi động AI service trước trong terminal khác:

```powershell
$env:AI_SERVICE_API_KEY = "same-local-secret-as-backend"
Set-Location machine-learning
..\.venv\ml-runtime\Scripts\python.exe -m uvicorn ai_service:app --host 127.0.0.1 --port 8000
```

Sau đó cấu hình cùng `AI_SERVICE_API_KEY` và `AI_SERVICE_URL=http://127.0.0.1:8000` trong môi trường backend. API backend mặc định chạy tại `http://localhost:5000`; sản phẩm ở `/api/products`, hành vi ở `/api/behaviors`.

Với cơ sở dữ liệu đã tạo trước khi có bộ lọc danh mục, chạy lại `backend/database/schema.sql` bằng tài khoản có quyền `ALTER` để thêm trường `Products.Audience`. Các mẫu cũ có tiền tố “Giày nam ·” hoặc “Giày nữ ·” được phân nhóm trong lần nâng cấp đầu tiên. Chạy `backend/database/clean-product-names.sql` để bỏ tiền tố khỏi tên sản phẩm; đối tượng và loại giày vẫn được lưu riêng. `backend/database/classify-demo-product-audiences.sql` phân nhóm các mẫu demo chưa có giới tính cụ thể thành unisex; bộ lọc nam, nữ và unisex hiển thị đúng nhóm đã chọn. Có thể cập nhật trường **Đối tượng** trong trang quản trị.

### Phiên và sự kiện

Frontend giữ `sessionId` trong `sessionStorage` và bắt đầu phiên mới sau 30 phút không có hoạt động. Các màn hình mua sắm, lượt xem sản phẩm, tìm kiếm, thêm/bớt số lượng trong giỏ, yêu thích và lúc bắt đầu checkout được ghi vào `dbo.BehaviorEvents`; sự kiện của người đăng nhập được liên kết với `UserId`, còn khách chưa đăng nhập được theo dõi bằng mã phiên. Mỗi sự kiện có `clientEventId`; hàng đợi trong `sessionStorage` gửi lại khi mạng hồi phục và backend chống ghi trùng. Trigger ghi sự kiện `purchase` cấp đơn; gợi ý đọc thêm từng dòng hàng từ `Orders`/`OrderItems`, bỏ đơn hủy. `purchase` nghĩa là tạo đơn COD, không xác nhận đã thanh toán hay giao hàng.

Trang quản trị có dashboard sự kiện và điểm quan tâm ròng (tính cả bỏ giỏ/bỏ yêu thích); dữ liệu hành vi và điểm ML tự cập nhật mỗi 30 giây. Gợi ý nội dung dùng lượt xem, thích/bỏ thích, giỏ hàng và đơn hàng; với tài khoản đăng nhập, sở thích được tổng hợp từ 90 ngày gần nhất và phiên hiện tại, gồm nhóm giày, thương hiệu, đối tượng và mức giá tham khảo. Bộ phân loại Logistic Regression là một mục tiêu khác: dự đoán ý định từ lượt xem trang/sản phẩm, tìm kiếm và yêu thích trước tín hiệu đầu tiên; giỏ, checkout hoặc tạo đơn là nhãn, không phải đầu vào để tránh rò rỉ mục tiêu. Mô hình không nhận tên, email hay địa chỉ. Cần ít nhất 20 phiên đóng (3 tích cực, 10 tiêu cực); dưới ngưỡng dashboard báo thiếu dữ liệu. Điểm ML chưa hiệu chỉnh và chỉ mang tính thử nghiệm. API phân tích chỉ dành cho admin; AI service chỉ nhận request nội bộ có API key.

### Tài khoản và màn hình cửa hàng

Website có trang chi tiết sản phẩm, giỏ hàng, đăng ký/đăng nhập, thanh toán COD, xác nhận đơn, lịch sử đơn và quản trị sản phẩm/đơn hàng/hành vi khách hàng. Địa chỉ giao hàng được lưu làm địa chỉ mặc định sau khi đặt đơn thành công và tự điền cho lần sau. Người mua có thể hủy đơn đang `PENDING`; tồn kho được hoàn lại và sự kiện phiên được cập nhật trong cùng giao dịch SQL. Đăng ký tạo tài khoản `customer`; API quản trị yêu cầu tài khoản có `Role = 'admin'`. Hướng dẫn API và cấp quyền quản trị nằm trong `backend/API.md`.

### Frontend

Trang chi tiết hiển thị các ảnh sản phẩm theo thứ tự lưu trong SQL Server và phần giới thiệu bên dưới khu vực chọn giày. Quản trị viên có thể thêm nhiều URL ảnh trong mục **Ảnh sản phẩm và các góc chụp**. Cloud Runner 02, Everyday Court, Daily Form và Comfort Lane có bộ ảnh minh họa theo màu đóng gói trong `frontend/public/product-galleries/`. Các bộ minh họa này được dùng khi sản phẩm vẫn giữ ảnh mẫu ban đầu.

Trợ lý chọn giày trên trang chủ và trang chi tiết sử dụng giá bán, danh mục và tồn kho biến thể từ API sản phẩm. Trợ lý giữ các điều kiện trong cuộc trò chuyện, trả lời các câu hỏi thường gặp về COD và đơn hàng, đồng thời liên kết đến sản phẩm hoặc trang tài khoản. Bộ xử lý tiếng Việt chạy cục bộ theo quy tắc trong `frontend/src/shoeAssistant.js`.

Mở terminal khác tại `frontend\`, sao chép cấu hình API rồi chạy Vite:

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

`VITE_API_BASE_URL` mặc định trỏ tới `http://localhost:5000`.

### Kiểm thử và kiểm tra chất lượng

Chạy các kiểm tra tự động từ từng thư mục:

```powershell
Set-Location backend
npm test

Set-Location ..\frontend
npm test
npm run lint
npm run build

Set-Location ..\machine-learning
..\.venv\ml-runtime\Scripts\python.exe -m unittest discover -s tests -v
```

Các bài test hiện bao phủ kiểm tra payload/xác thực backend, bộ lọc catalog và các nhánh dữ liệu của mô hình ML. Chúng không thay thế kiểm thử đầu-cuối với tài khoản đăng nhập và cơ sở dữ liệu test riêng.

## Machine learning và dữ liệu

- Website có baseline gợi ý sản phẩm tại `GET /api/products/recommendations`. Khi
  có lịch sử, backend so khớp nhóm giày, đối tượng, thương hiệu và mức giá với
  lượt xem, thích/bỏ thích, giỏ hàng và đơn chưa hủy; thao tác bỏ làm giảm hạng
  các sản phẩm tương tự. Tài khoản đăng nhập dùng lịch sử 90 ngày và phiên hiện
  tại; khách vãng lai dùng phiên hiện tại. Trang chủ hiển thị tóm tắt sở thích
  suy đoán, không phải hồ sơ chắc chắn. Phiên mới dùng đánh giá catalog làm
  fallback. Đây là baseline content-based giải thích được, chưa phải mô hình đã
  huấn luyện trên dữ liệu khách thật. Click từ khối gợi ý ghi
  `source: "recommendation"`.
- `machine-learning/ai_service.py`: FastAPI nội bộ, gồm `/health`, `/v1/purchase-intent/train-and-score` và `/v1/purchase-intent/predict`. API huấn luyện nhận các đặc trưng phiên đã tổng hợp, lưu trọng số bằng joblib và tải lại trọng số để dự đoán. Backend gửi request có API key; không gửi tên, email hoặc địa chỉ khách hàng.
- `machine-learning/purchase_intent.py`: Logistic Regression dự đoán ý định từ lượt xem/tìm kiếm/yêu thích trước tín hiệu thêm giỏ, checkout hoặc tạo đơn COD. Nhãn tạo đơn không có nghĩa đã thanh toán. Cài dependency AI service vào môi trường Python:

  ```powershell
  python -m venv .venv\ml-runtime
  .venv\ml-runtime\Scripts\python.exe -m pip install -r machine-learning\requirements.txt
  ```

  Dashboard chỉ chấm các phiên hoạt động chưa có thêm giỏ/checkout. Mô hình được huấn luyện lại khi admin tải dashboard; kết quả không phải xác suất mua hàng đã hiệu chỉnh và sẽ không được trả nếu thiếu mẫu. Artifact được tạo tại lần huấn luyện đầu tiên đủ dữ liệu; artifact không được commit lên Git.
- `machine-learning/online_shoppers_baseline.ipynb`: baseline dự đoán ý định mua hàng.
- `machine-learning/retailrocket_recommendations.ipynb`: so sánh popularity với item-item recommender.
- `machine-learning/prepare_retailrocket.py`: làm sạch dữ liệu Retailrocket tải về từ Kaggle.

Các notebook UCI/Retailrocket dùng dataset công khai để đánh giá ngoại tuyến, không phải dữ liệu trực tiếp của khách hàng cửa hàng. Nguồn dữ liệu, license, hướng dẫn làm sạch và các lưu ý sử dụng nằm trong [dataset/README.md](dataset/README.md). File Retailrocket gốc và dữ liệu đã xử lý dung lượng lớn không được lưu trong Git.
