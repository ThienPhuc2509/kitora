const entry = (id,title,description,category='data',icon='table',tags=[]) => ({id,title,description,category,icon,tags,accept:category==='data'?['spreadsheet','csv','json','text']:id==='qr-read'?['image']:[]});
export const toolDefinitions = [
 entry('data-view','Xem và sửa bảng Excel','Mở XLSX, chọn sheet, sửa từng ô và xuất lại bảng.','data','table',['excel','xlsx','chỉnh sửa','bảng tính']),
 entry('data-excel-csv','Excel sang CSV','Đọc sheet XLSX và xuất CSV UTF-8 có bảo vệ công thức.','data','table',['xlsx','csv']),
 entry('data-csv-excel','CSV sang Excel','Đọc dấu phân cách, giữ mã có số 0 đầu và xuất XLSX.','data','table',['csv','xlsx']),
 entry('data-excel-json','Excel sang JSON','Chuyển sheet Excel thành mảng đối tượng JSON.','data','table',['xlsx','json']),
 entry('data-json-excel','JSON sang Excel','Chuyển mảng đối tượng hoặc mảng hàng thành XLSX.','data','table',['json','xlsx']),
 entry('data-csv-json','CSV sang JSON','Biến CSV hoặc TSV thành dữ liệu JSON có tên cột.','data','table',['csv','json','tsv']),
 entry('data-json-csv','JSON sang CSV','Hợp nhất khóa của các đối tượng rồi xuất CSV an toàn.','data','table',['json','csv']),
 entry('data-merge','Gộp nhiều bảng','Ghép hàng từ nhiều file hoặc sheet, khớp cột theo tiêu đề.','data','table',['excel','gộp','sheet']),
 entry('data-dedupe','Xóa dòng trùng','Chọn một hoặc nhiều cột làm khóa; giữ bản đầu và tách bản trùng.','data','table',['trùng lặp','excel']),
 entry('data-compare','Đối chiếu hai danh sách','Giữ nguyên danh sách gốc, tìm dòng bổ sung, trùng, thiếu và khóa trống.','data','table',['BHXH','nhân sự','đối chiếu','excel']),
 entry('data-filter','Lọc dòng theo điều kiện','Lọc chữ, ô trống hoặc so sánh số theo cột đã chọn.','data','filter',['excel','lọc']),
 entry('data-sort','Sắp xếp bảng','Sắp xếp theo chữ tiếng Việt hoặc theo số, tăng hay giảm.','data','table',['excel','sắp xếp']),
 entry('data-columns','Chọn và đổi thứ tự cột','Giữ những cột cần thiết và sắp xếp theo thứ tự riêng.','data','table',['excel','cột']),
 entry('data-transpose','Đổi hàng thành cột','Chuyển vị toàn bộ bảng, bao gồm hàng tiêu đề.','data','table',['transpose','excel']),
 entry('data-split-column','Tách một cột','Tách nội dung bằng dấu phân cách thành nhiều cột.','data','table',['excel','tách cột']),
 entry('data-join-columns','Ghép nội dung cột','Nối nhiều cột theo thứ tự đã chọn, giữ nguyên cột nguồn.','data','table',['excel','nối cột']),
 entry('data-fill','Điền ô trống','Điền một giá trị hoặc lấy giá trị của dòng phía trên.','data','table',['excel','ô trống']),
 entry('data-trim','Chuẩn hóa khoảng trắng','Xóa khoảng trắng đầu cuối và tùy chọn gộp khoảng trắng.','data','table',['excel','làm sạch']),
 entry('data-replace','Tìm thay trong bảng','Thay văn bản chính xác trong một cột hoặc toàn bảng.','data','table',['excel','thay thế']),
 entry('data-statistics','Thống kê một cột','Tính tổng, trung bình, trung vị, độ lệch chuẩn và số ô không hợp lệ.','data','chart',['excel','thống kê']),
 entry('data-frequency','Đếm tần suất','Đếm số lần xuất hiện của từng giá trị trong cột.','data','chart',['excel','tần suất']),
 entry('data-pivot','Bảng tổng hợp','Nhóm theo một cột, đếm dòng hoặc tính tổng và trung bình.','data','table',['pivot','excel']),
 entry('data-chart','Vẽ biểu đồ từ bảng','Vẽ biểu đồ cột hoặc đường và tải SVG sắc nét.','data','chart',['excel','chart','biểu đồ']),
 entry('data-markdown','Bảng sang Markdown','Chuyển bảng thành Markdown để dán vào tài liệu.','data','table',['markdown','bảng']),
 entry('data-clean-empty','Bỏ hàng cột trống','Loại những hàng hoặc cột không có dữ liệu.','data','table',['excel','làm sạch']),
 entry('data-number','Đánh số thứ tự','Thêm cột số thứ tự với điểm bắt đầu và bước nhảy.','data','table',['excel','số thứ tự']),
 entry('data-split-file','Chia bảng thành nhiều file','Chia số dòng theo lô, lặp lại tiêu đề và tải ZIP các file XLSX.','data','table',['excel','chia file']),
 entry('data-sheets-to-files','Tách sheet Excel','Xuất từng sheet của một workbook thành file XLSX trong ZIP.','data','table',['excel','sheet','zip']),
 entry('qr-general','Tạo mã QR','Mã QR cho văn bản hoặc đường dẫn, xuất PNG và SVG.','qr','qr',['url','qr']),
 entry('qr-wifi','QR kết nối Wi-Fi','Tạo QR từ tên mạng, mật khẩu và loại bảo mật.','qr','wifi',['wifi','qr']),
 entry('qr-vcard','QR danh thiếp','Lưu tên, điện thoại, email và công ty dưới dạng vCard.','qr','qr',['vcard','danh bạ']),
 entry('qr-email','QR soạn email','Tạo mã để mở email với người nhận, tiêu đề và nội dung.','qr','mail',['email','qr']),
 entry('qr-sms','QR soạn tin nhắn','Tạo mã mở trình soạn SMS; không gửi tin nhắn.','qr','qr',['sms','qr']),
 entry('qr-vietqr','QR chuyển khoản VietQR','Tạo nội dung chuyển khoản NAPAS tại máy, có mã kiểm CRC.','qr','qr',['vietqr','ngân hàng','napas']),
 entry('qr-read','Đọc QR từ ảnh','Đọc nội dung mã QR trong ảnh ngay trên thiết bị.','qr','scan',['qr','quét']),
 entry('biz-invoice','Phiếu tính tiền nội bộ','Lập bảng hàng, chiết khấu và thuế do bạn nhập; xuất Word hoặc in.','business','receipt',['hóa đơn','nội bộ','word']),
 entry('biz-quote','Tạo báo giá','Lập báo giá có hàng hóa, điều khoản và ngày hiệu lực.','business','receipt',['báo giá','word']),
 entry('biz-receipt','Phiếu thu nội bộ','Lập phiếu ghi nhận khoản thu để lưu hồ sơ nội bộ.','business','receipt',['phiếu thu','word'])
];

export async function mountTool(id,host,context,initialFiles=[]) {
 if(id.startsWith('data-')) return (await import('./data-tables.js')).mountDataTool(id,host,context,initialFiles);
 if(id.startsWith('qr-')) return (await import('./data-qr.js')).mountQrTool(id,host,context,initialFiles);
 if(id.startsWith('biz-')) return (await import('./data-documents.js')).mountBusinessTool(id,host,context);
 throw new Error('Công cụ chưa được nhận diện.');
}
