# Kitora — thư viện và giấy phép

Giao diện Kitora được viết riêng cho Thiên Phúc. Không sao chép mã nguồn hoặc thương hiệu Takikit. Các bộ xử lý nguồn mở được sử dụng theo giấy phép tương ứng.

## Thư viện chạy trong trình duyệt

- **Tesseract.js 7.0.0** và **tesseract.js-core 7.0.0**: Apache-2.0. https://github.com/naptha/tesseract.js và https://github.com/naptha/tesseract.js-core
- **Tesseract OCR**, dữ liệu tiếng Việt/Anh: Apache-2.0. https://github.com/tesseract-ocr/tesseract và https://github.com/tesseract-ocr/tessdata_fast
- **PDF.js 5.6.205**: Apache-2.0. https://github.com/mozilla/pdf.js
- **pdf-lib 1.17.1**: MIT. https://github.com/Hopding/pdf-lib
- **@ffmpeg/ffmpeg 0.12.15**: MIT. https://github.com/ffmpegwasm/ffmpeg.wasm
- **@ffmpeg/core 0.12.10**, single-thread WASM build: GPL-2.0-or-later. https://github.com/ffmpegwasm/ffmpeg.wasm/tree/71aa99d37c02a7b4c435275ca9ef50e612f6efa1 — mã nguồn, Dockerfile và scripts build của core. FFmpeg và codec đi kèm giữ giấy phép upstream; bản WASM phân phối không sửa nội dung, chỉ nén gzip. Xem `extra-vendor/media/LICENSE-ffmpeg-core-GPL.txt` và `extra-vendor/media/SOURCES.md`.
- **JSZip 3.10.1**: MIT hoặc GPL-3.0; sử dụng theo MIT. https://github.com/Stuk/jszip
- **qrcode-generator 2.0.4**: MIT. https://github.com/kazuhikoarase/qrcode-generator
- **jsQR 1.4.0**: Apache-2.0. https://github.com/cozmo/jsQR
- **marked 18.4.0**: MIT. https://github.com/markedjs/marked
- **DOMPurify 3.5.1**: Apache-2.0 hoặc MPL-2.0; sử dụng theo Apache-2.0. https://github.com/cure53/DOMPurify
- **js-yaml 5.5.1**: MIT. https://github.com/nodeca/js-yaml
- **vietnamese-conversion 2.0.0**: MIT, dùng bảng mã và bổ sung sửa lỗi trong bộ chuyển đổi Kitora. https://www.npmjs.com/package/vietnamese-conversion

Các file LICENSE và ghi chú nguồn cụ thể được đặt trong thư mục `vendor` và `extra-vendor`. Xem `vendor/README.md`. Thư mục `vendor/assets.json` liệt kê toàn bộ tài nguyên và mã kiểm tra SHA-256 để tải offline.

Module xuất DOCX/XLSX và tiện ích văn bản được viết riêng, không cần dịch vụ bên ngoài. Chúng tạo ZIP và tài liệu OOXML trực tiếp trong trình duyệt.

## Bộ xóa nền AI tải trong trình duyệt

- **ISNet (DIS)**: Apache-2.0. Nguồn gốc: https://github.com/xuebinqin/DIS — bản ONNX q8: https://huggingface.co/Ko033/isnet-general-use-onnx .
- **ONNX Runtime Web 1.22.0**: MIT. https://github.com/microsoft/onnxruntime/tree/v1.22.0 .

Các phiên bản, URL nguồn, mã SHA-256 và giấy phép đầy đủ được lưu tại `optional-ai/background/`. Tệp mô hình được chia thành phần nhỏ để phân phối; nội dung được ghép nguyên vẹn trước suy luận. Ảnh người dùng không được tải lên máy chủ hoặc ghi vào cache.

## Bộ AI cài riêng

PaddleOCR, PaddlePaddle, Qwen3-VL, Ollama và các thư viện Python không được nhúng trọng số vào website. Người dùng cài chúng theo README của thư mục companion. Giấy phép, yêu cầu phần cứng và nguồn tải do dự án upstream quy định.

- https://github.com/PaddlePaddle/PaddleOCR
- https://github.com/PaddlePaddle/Paddle
- https://github.com/QwenLM/Qwen3-VL
- https://github.com/ollama/ollama

## Dữ liệu minh họa

“Phiếu đề nghị thanh toán” trong chức năng thử OCR được vẽ từ văn bản tổng hợp tại trình duyệt. Họ tên, mã tham chiếu và số tiền là dữ liệu minh họa, không phải hồ sơ được tải từ nguồn bên ngoài.
