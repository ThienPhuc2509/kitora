# Kitora

Bộ công cụ web đa năng (tên mới dự kiến cho PhucKit).

## Trạng thái triển khai

**Đang chuẩn bị GitHub Pages.** Repository này hiện chỉ có cấu hình triển khai; **chưa có mã nguồn đầy đủ của PhucKit**, vì vậy chưa có website chức năng nào được xác nhận là chạy tại GitHub Pages. Website PhucKit hiện tại không bị ảnh hưởng.

## Đưa nguồn PhucKit vào Kitora

1. Xuất toàn bộ source code hiện tại của PhucKit (bao gồm `package.json`, `package-lock.json`, `src/`, `public/`, và `index.html`).
2. Đưa mã nguồn vào nhánh `main` của repository này, **sau khi rà soát và loại bỏ secret/token và dữ liệu người dân**.
3. Thay tên/logo/metadata thành **Kitora**; giữ nguyên công cụ có thật, **không bổ sung lại YouTube**.
4. Đảm bảo dự án build bằng Vite (`npm run build` xuất thư mục `dist/`). Nếu dùng công cụ build khác, cần sửa workflow.
5. Đặt base path thành `/kitora/`. Kiểm tra thêm các đường dẫn hardcode, model OCR/AI, WebAssembly, service worker, PWA manifest và phạm vi cache.
6. Trong **Settings → Pages → Build and deployment**, chọn **GitHub Actions**.
7. Kiểm tra đường dẫn sau khi Actions chạy thành công: https://thienphuc2509.github.io/kitora/

## Công cụ cần xác minh sau khi chuyển

- PDF/OCR tiếng Việt và tải Word/Excel
- Đối chiếu Excel, giữ số 0 đầu
- Xóa nền AI (tải mô hình lần đầu, cọ chỉnh sửa và xuất PNG)
- Chỉnh sửa ảnh, video/âm thanh trên trình duyệt
- Dùng offline sau khi cache hoàn tất
- Responsive trên điện thoại

GitHub Pages chỉ phục vụ website tĩnh, không chạy trực tiếp dịch vụ Python/Node.js phía server.

> Lưu ý: Các tên miền thương mại và nhãn hiệu Kitora cần kiểm tra độc lập trước khi quảng bá công khai.
