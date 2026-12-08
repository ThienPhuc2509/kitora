# PhucKit — các thành phần chạy trên thiết bị

Các thư viện và mô hình trong thư mục này được phục vụ cùng nguồn với ứng dụng.
Luồng OCR trình duyệt không gửi nội dung tài liệu đến dịch vụ bên ngoài.

| Thành phần | Phiên bản/nguồn | Giấy phép |
| --- | --- | --- |
| Tesseract.js | 7.0.0, https://github.com/naptha/tesseract.js | Apache-2.0 |
| Tesseract.js-core | 7.0.0, https://github.com/naptha/tesseract.js-core | Apache-2.0 |
| PDF.js | 5.6.205, https://github.com/mozilla/pdf.js | Apache-2.0 |
| pdf-lib | 1.17.1, https://github.com/Hopding/pdf-lib | MIT |
| Vietnamese LSTM fast model | https://github.com/tesseract-ocr/tessdata_fast/blob/main/vie.traineddata | Apache-2.0 |
| English LSTM fast model | Tesseract 5 distribution, https://github.com/tesseract-ocr/tessdata_fast | Apache-2.0 |

`assets.json` ghi kích thước và SHA-256 của từng tệp được lưu offline. Các giấy phép gốc nằm cạnh thành phần tương ứng. Tệp model tiếng Việt được lấy từ kho chính thức ngày 07/12/2026; SHA-256 trong manifest cố định đúng bản đã đóng gói.

Các tệp JavaScript lõi từ runtime được cung cấp với tên `*.wasm.js` theo bộ nạp của Tesseract.js 7, kèm tệp WASM riêng có cùng tên gốc. Nội dung lõi không sửa đổi. Worker nằm cùng thư mục, được khởi tạo trực tiếp bằng URL cùng nguồn; do đó đường dẫn tương đối tới WASM không phụ thuộc Blob URL. Luồng công việc sử dụng giao thức của worker trong phiên bản 7.0.0 đã cố định để có thể dừng worker ngay cả lúc mô hình đang tải.

## Giới hạn có chủ đích

- Nhận dạng OCR trên trình duyệt là Tesseract.js; đây không phải PaddleOCR-VL hay mô hình của ChatGPT.
- PDF được PDF.js kết xuất từng trang thành ảnh trước khi nhận dạng.
- Mỗi tệp tối đa 60 MB; mặc định tối đa 30 trang/lượt, hỗ trợ chọn khoảng trang.
- Cạnh ảnh xử lý tối đa 3.000 px, diện tích tối đa 7,5 triệu pixel để hạn chế áp lực bộ nhớ.
- Ảnh gốc và kết quả ở bộ nhớ của tab; cache offline chỉ chứa mã và mô hình.
- PDF được bảo vệ bằng mật khẩu cần mở khóa trước. TIFF và HEIC cần đổi định dạng. GIF chỉ dùng khung ảnh được trình duyệt giải mã ban đầu.
- Mức confidence là chỉ báo của OCR, không phải cam kết tỷ lệ chính xác. Không tự sửa tên riêng, mã định danh hoặc số liệu.

## Kiểm tra đã chạy

Nhận dạng một ảnh in tổng hợp tiếng Việt rõ nét bằng worker thật, cùng hai mô hình đi kèm: đọc đúng `Nguyễn Văn An`, `079012345678`, `07/12/2026`; confidence 95 và 35 từ. Đây là kiểm tra luồng thực thi trên một mẫu đơn giản, không phải đánh giá chất lượng trên hồ sơ thực tế.
