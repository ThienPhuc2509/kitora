# Kitora · Bộ công cụ xử lý tài liệu và media

Website tĩnh triển khai từ bản xuất PhucKit 2.3, đổi thương hiệu Kitora, giữ các mô-đun xử lý trong trình duyệt (PDF/OCR/Excel/ảnh/media/xóa nền AI). Không có công cụ tải YouTube.

## GitHub Pages

Mã website nằm trong `docs/` và được xuất bản bởi `.github/workflows/deploy.yml`. Không cần Node/Vite; toàn bộ assets đã được đóng gói.

**Bật Pages một lần:** Repository → Settings → Pages → Build and deployment → Source: **GitHub Actions**. Sau khi push, mở Actions → `Deploy Kitora to GitHub Pages` để xem tiến độ. Địa chỉ dự kiến là `https://thienphuc2509.github.io/kitora/`.

## Cập nhật từ Windows

1. Cài **Git for Windows** từ https://git-scm.com/downloads/win (nếu chưa có).
2. Giải nén `Kitora-GitHub-Pages.zip` ra thư mục trên máy.
3. Chạy `TRIEN-KHAI-KITORA.cmd` trong thư mục đó. Lần đầu Git có thể yêu cầu đăng nhập GitHub trong trình duyệt. Script tạo bản sao tạm của repository, chép nội dung vào `docs/` và push lên `main`; không xóa repository khác.
4. Vào Settings → Pages chọn GitHub Actions nếu chưa bật.

Có thể dùng GitHub Desktop: clone repository `ThienPhuc2509/kitora`, sao chép `docs/` và `.github/workflows/deploy.yml` từ bộ ZIP vào thư mục clone, Commit và Push.

## Chú ý

- Chức năng web chạy hoàn toàn trên trình duyệt. Chế độ PaddleOCR/Qwen nâng cao yêu cầu cài thêm `companion/` trên máy và **không chạy qua GitHub Pages**.
- Xóa nền AI tự tải model khi dùng; offline cần trình duyệt cho phép cache đủ tài nguyên.
- Các file media lớn bị giới hạn bởi RAM thiết bị.
- Công cụ xử lý thông tin nhạy cảm tại thiết bị, nhưng nên kiểm tra network requests và bảo mật trước khi sử dụng dữ liệu thật.
- `docs/downloads/kitora-local.zip` là gói chạy máy tính tự chứa và có mã nguồn companion.
