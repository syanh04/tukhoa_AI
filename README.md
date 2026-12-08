# SmartLocker AI — Hệ thống Tủ khóa Thông minh Đa vùng & IoT

Ứng dụng Web App, Kiosk cảm ứng, Trung tâm vận hành Admin và Backend API (Next.js 16 App Router + Prisma PostgreSQL + Giao thức phần cứng IoT) của **SmartLocker AI**.

- **Production 24/7:** https://smartlocker-ai.vercel.app

---

## 1. Hướng dẫn thiết lập nhanh khi chuyển sang máy tính mới

### Bước 1: Clone mã nguồn và cài đặt thư viện
```bash
git clone https://github.com/syanh04/tukhoa_AI.git
cd tukhoa_AI
pnpm install
```

### Bước 2: Đồng bộ biến môi trường Database (Neon PostgreSQL Singapore) từ Vercel
Không cần copy thủ công mật khẩu DB — chỉ cần đăng nhập tài khoản Vercel của dự án:
```bash
npm i -g vercel
vercel login
vercel link --yes --project smartlocker-ai
vercel env pull .env --environment=production --yes
```
*(Hoặc tạo file `.env` theo mẫu `.env.example` nếu dùng PostgreSQL riêng).*

### Bước 3: Khởi tạo Prisma Client và chạy máy chủ phát triển
```bash
npx prisma generate
pnpm dev
```
Mở trình duyệt tại: `http://localhost:3000`

---

## 2. Các lệnh cơ sở dữ liệu & Triển khai Production

- **Đồng bộ cấu trúc bảng lên PostgreSQL:** `pnpm db:push`
- **Nạp / khôi phục dữ liệu mẫu 8 trạm tủ (TP.HCM, Hà Nội - UTT, Đà Nẵng):** `pnpm db:seed`
- **Mở giao diện quản lý dữ liệu trực quan:** `pnpm db:studio`
- **Cập nhật bản mới lên `https://smartlocker-ai.vercel.app`:**
  ```bash
  vercel deploy --prod --yes
  ```

---

## 3. Tài khoản & Mã đơn kiểm thử

| Vai trò | Tài khoản / SĐT | Mật khẩu |
| --- | --- | --- |
| Thành viên (Gold) | `0901234118` (`lan.nguyen@gmail.com`) | `SmartLocker@2026` |
| Quản trị viên (Admin) | `0909000999` | `Admin@2026` |
| Mã đơn nhận hàng thử (`/receive`) | `TL-2058` | OTP hiển thị / xác thực trực tiếp |

---

## 4. Giao thức kết nối mạch điều khiển phần cứng (`ESP32 / STM32 / RS485`)

- **Poll hàng đợi mở khoá relay & cấu hình nhiệt độ khoang lạnh (`GET`):**
  `GET https://smartlocker-ai.vercel.app/api/hardware?lockerId=utt-hn`
  *(Danh sách `lockerId`: `utt-hn`, `cau-giay`, `hoan-kiem`, `sunrise`, `vincom`, `ben-thanh`, `da-nang-hc`, `da-nang-st`)*
- **Gửi sự kiện cảm biến thực tế từ tủ (`POST /api/hardware`):**
  - `QR_SCANNED`: Đầu đọc QR tại tủ quét mã gửi (`SL-DROP-...`) để kích hoạt mở khoang.
  - `DROP_OFF_CLOSED`: Cảm biến cửa báo khách gửi đã đặt hàng & đóng cửa (`RESERVED` -> `OCCUPIED`).
  - `PICKUP_DOOR_CLOSED`: Cảm biến cửa báo khách nhận đã lấy hàng & đóng cửa (`OPENING` -> `AVAILABLE`, cộng lại khoang trống theo thời gian thực).
  - `TEMPERATURE_TELEMETRY`: Gửi thông số nhiệt độ thực của khoang lạnh (`2–8°C`).
  - `CELL_FAULT`: Báo lỗi kẹt khoá hoặc cạy cửa bất thường về Admin.
