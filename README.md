# Kitora

Ứng dụng công cụ trực tuyến, được chuyển từ bản xuất PhucKit 2.3. GitHub Pages phục vụ ứng dụng tĩnh trong thư mục `docs/`.

## Trạng thái
**Đã sẵn sàng cấu hình Pages, nhưng vẫn cần đưa bộ website vào `docs/`.** Sau khi đẩy mã từ gói `Kitora-GitHub-Pages-Complete.zip`, workflow GitHub Actions này sẽ triển khai toàn bộ trang.

## Triển khai
1. Tải, giải nén gói `Kitora-GitHub-Pages-Complete.zip` đã được cung cấp trong ChatGPT.
2. Trên Windows có Git, chạy `TRIEN-KHAI-KITORA.cmd`; xác thực GitHub nếu Git yêu cầu. Hoặc clone repo với GitHub Desktop, sao chép toàn bộ thư mục `docs/` và workflow rồi Commit/Push.
3. Mở **Settings → Pages → Build and deployment → GitHub Actions**.
4. Xem workflow **Deploy Kitora to GitHub Pages** trong tab Actions.
5. Mở https://thienphuc2509.github.io/kitora/ sau khi triển khai thành công.

## Công cụ
PDF/OCR tiếng Việt, Excel, ảnh, video/âm thanh, QR, và **Xóa nền AI** trong trình duyệt. Không có công cụ YouTube. Trọng số AI cần tải khi sử dụng; Python/PaddleOCR/Qwen chỉ chạy qua bản cài trên máy, không chạy trên GitHub Pages.

**Lưu ý:** Trước khi sử dụng thông tin nhạy cảm, hãy kiểm tra cài đặt bảo mật và các yêu cầu gửi dữ liệu qua mạng.
