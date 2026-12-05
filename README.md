# Dashboard Chi phí NVL & Doanh thu – Tiệm Cà Phê A+

Trang web xem chi phí nguyên vật liệu, doanh thu, hủy hàng, hao hụt, nhập – xuất – tồn của 3 chi nhánh (TVD, HHT, KADO) và kho tổng. Trang chạy hoàn toàn trên trình duyệt, không cần máy chủ hay đăng nhập.

## Cấu trúc thư mục

```
cafe-aplus-dashboard/
├── index.html              Khung trang (3 trang: Chi nhánh, Nhập – Xuất – Tồn, Kho tổng)
├── css/style.css           Giao diện (màu quán, chữ, bố cục)
├── js/
│   ├── data.js             Số liệu (do script tạo ra, đừng sửa tay)
│   ├── core.js             Bộ chạy: giữ bộ lọc và vẽ lại khi đổi lựa chọn
│   ├── tinh-toan.js        Công thức tính các chỉ số (giống file Power BI)
│   └── ve-bieu-do.js       Vẽ ô số, biểu đồ, bảng; xử lý nút bấm
├── assets/logo.jpg         Logo quán
└── tools/cap_nhat_du_lieu.py   Script cập nhật số liệu từ file Excel
```

## Mở trên máy

- Cách nhanh: bấm đúp `index.html` để mở bằng trình duyệt (cần có mạng để tải thư viện vẽ biểu đồ và phông chữ).
- Trong VS Code: cài extension **Live Server**, bấm chuột phải vào `index.html` → **Open with Live Server**. Sửa file nào trang tự tải lại.

## Cập nhật số liệu hằng tháng

1. Mở Terminal trong VS Code (menu **Terminal → New Terminal**).
2. Cài thư viện (chỉ làm lần đầu):
   ```
   pip install pandas openpyxl
   ```
3. Chạy script với file Excel mới:
   ```
   python tools/cap_nhat_du_lieu.py "C:\duong\dan\DATA_A_2026.xlsx"
   ```
   Nếu ngày trong file đang ghi nhầm năm (ví dụ ghi 2025 nhưng thực tế là 2026), thêm `--doi-nam 2026`:
   ```
   python tools/cap_nhat_du_lieu.py "DATA_A_2026.xlsx" --doi-nam 2026
   ```
4. Mở lại `index.html` để xem. Nếu đang dùng GitHub Pages thì commit và push lên là trang tự cập nhật.

File Excel phải giữ đúng tên sheet và tên cột như hiện tại (Doanh thu, Thông tin NVL, Kiểm hàng, Kiểm hàng kho, Chênh lệch kho, Xuất kho tổng, Nhập kho tổng, Nhập CN, Xuất nhập nội bộ, Hủy hàng, Hao hụt, Xuất bán).

## Đưa lên GitHub Pages (từ VS Code)

1. Mở thư mục dự án trong VS Code.
2. Bấm biểu tượng **Source Control** (thanh bên trái) → **Publish to GitHub** → chọn **Publish to GitHub public repository**. VS Code sẽ hỏi đăng nhập GitHub lần đầu.
3. Lên github.com, mở repo vừa tạo → **Settings → Pages** → Branch chọn **main**, thư mục **/ (root)** → **Save**.
4. Đợi 1–2 phút, trang có ở `https://<tên-tài-khoản>.github.io/<tên-repo>/`.

Lần sau cập nhật: chạy script → trong Source Control bấm **Commit** → **Sync Changes**.

> Lưu ý: repo công khai thì ai cũng xem được toàn bộ số liệu trong `js/data.js`. Trang đã gắn thẻ yêu cầu Google không đưa vào kết quả tìm kiếm, nhưng ai có link vẫn mở được.

## Cách tính chính

- **Chi phí NVL** = Xuất bán + Hủy hàng − Hao hụt (không tính Dụng cụ, Decor, Tiêu hao). Hao hụt âm là thiếu kho nên làm tăng chi phí.
- **Dụng cụ, Decor, Tiêu hao** = Nhập CN + Xuất kho tổng của 3 loại này.
- **Tổng chi phí** = Chi phí NVL + Dụng cụ, Decor, Tiêu hao.
- **Tỷ lệ**: Tổng chi phí / Doanh thu, Chi phí NVL / Doanh thu, Xuất bán / Doanh thu, Hủy hàng / Xuất bán, Hao hụt / Xuất bán.
- **Tồn đầu / cuối tháng** = sheet Kiểm hàng ở ngày kiểm đầu và cuối tháng.
- **Nhập (Nhập – Xuất – Tồn)** = hàng từ kho tổng + mua tại chi nhánh + chuyển nội bộ. **Đầu ra** = Xuất bán + Hủy + Hao hụt.
