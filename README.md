# RAMRIL WEATHER

**RAMRIL STUDIO** — Website thời tiết tự vận hành theo phong cách **Cyber Graphic / Aggressive Techwear / Angular Futuristic**, xây dựng bằng HTML5, CSS3 và JavaScript thuần (ES Modules), triển khai trực tiếp trên **GitHub Pages** (không backend, không API key).

## Tính năng chính

- **Thời tiết địa phương mặc định:** Tân Long, Cần Thơ, Việt Nam (`9°31′29″N · 105°40′17″E` ≈ `9.5247, 105.6714`, đối chiếu từ Wikipedia tiếng Việt `Tân Long, Cần Thơ`).
- **Thông số trực tiếp:** Nhiệt độ hiện tại, trạng thái thời tiết (WMO), nhiệt độ cảm nhận, cao nhất/thấp nhất trong ngày, độ ẩm, tốc độ & hướng gió, UV Index, khả năng mưa và thời điểm cập nhật (`Asia/Ho_Chi_Minh`).
- **Dự báo theo giờ (24h):** Thanh cuộn ngang tối ưu cho màn hình cảm ứng Android.
- **Thời tiết ba miền Việt Nam:**
  - **Northern Vietnam:** Hà Nội (`21.0278, 105.8342`), Hải Phòng (`20.8449, 106.6881`), Hạ Long (`20.9101, 107.1839`).
  - **Central Vietnam:** Huế (`16.4498, 107.5624`), Đà Nẵng (`16.0544, 108.2022`), Nha Trang (`12.2388, 109.1967`).
  - **Southern Vietnam:** TP. Hồ Chí Minh (`10.8231, 106.6297`), Cần Thơ (`10.0452, 105.7469`), Vũng Tàu (`10.4114, 107.1362`).
  - Công thức trung bình: `Tổng nhiệt độ / Số thành phố có dữ liệu hợp lệ` (không tính dữ liệu thiếu/lỗi thành `0`).
  - Ghi rõ đây là giá trị trung bình của nhóm thành phố đại diện, không phải nhiệt độ chính thức của toàn miền.
- **Thông tin Mặt trời:** Bình minh (Sunrise), hoàng hôn (Sunset) và thanh tiến trình ban ngày.
- **Tự động vận hành:**
  - Tự động tải dữ liệu khi mở trang.
  - Tự động làm mới mỗi **20 phút** khi tab đang mở.
  - Khi quay lại tab (`visibilitychange`) hoặc có mạng trở lại (`online`), tự động cập nhật nếu dữ liệu cũ hơn 10 phút hoặc đang ở trạng thái lỗi/ngoại tuyến.
  - Cache bằng `localStorage` để hiển thị nhanh và giữ dữ liệu khi mất mạng.
  - Trạng thái rõ ràng: `LOADING`, `LIVE`, `CACHED`, `OFFLINE`, `ERROR` + nút `RETRY`.
  - Cô lập lỗi: một thành phố hoặc một API lỗi không làm sập toàn bộ website (dùng `Promise.allSettled` + fallback từng thành phố).

## Cấu trúc dự án

```text
RAMRIL-WEATHER/
├── index.html
├── README.md
├── css/
│   ├── style.css
│   ├── responsive.css
│   └── animations.css
├── js/
│   ├── app.js
│   ├── weather-api.js
│   ├── forecast.js
│   ├── regions.js
│   ├── cache.js
│   └── utils.js
└── assets/
    ├── icons/
    │   └── favicon.svg
    └── fonts/
```

## Triển khai lên GitHub Pages

1. Tạo repository mới trên GitHub (ví dụ: `ramril-weather`).
2. Tải toàn bộ nội dung trong thư mục `RAMRIL-WEATHER/` lên nhánh `main` (đảm bảo `index.html` nằm ở thư mục gốc repo).
3. Vào **Settings → Pages → Build and deployment**: chọn `Deploy from a branch`, branch `main`, folder `/ (root)`, rồi nhấn **Save**.
4. Mở URL GitHub Pages (`https://<username>.github.io/ramril-weather/`). Website tự lấy dữ liệu từ Open-Meteo mà không cần cấu hình thêm.

> **Lưu ý kỹ thuật:** GitHub Pages là hosting tĩnh; trình duyệt không thể chạy JavaScript liên tục khi người dùng đã đóng tab. Vì vậy hệ thống được thiết kế để tự đồng bộ lại ngay khi mở lại trang, quay lại tab hoặc khôi phục kết nối mạng.

## Nguồn dữ liệu

- **API:** [Open-Meteo Weather Forecast API](https://open-meteo.com/) (miễn phí cho mục đích phi thương mại, không cần API key, giấy phép CC BY 4.0).
- **Múi giờ:** `Asia/Ho_Chi_Minh` (UTC+07:00).
- Thay đổi nguồn API: chỉnh sửa duy nhất module `js/weather-api.js`.
