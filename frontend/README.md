# Frontend Weather Report

Ứng dụng React/TypeScript dùng API thật. Không chứa kết quả dự báo mẫu hoặc artifact pickle.

## Chạy cục bộ

Cách nhanh nhất trên Windows: `.\scripts\start.ps1` ở thư mục gốc (xem README gốc).
Để phát triển với hot reload:

1. Từ thư mục dự án, mở PowerShell cho API:

```powershell
$env:WEATHER_CORS_ORIGINS='http://127.0.0.1:5173,http://127.0.0.1:4173'
.\.venv\Scripts\python.exe -m uvicorn api:app --host 127.0.0.1 --port 8000
```

2. Mở terminal khác:

```powershell
cd frontend
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Mở http://127.0.0.1:5173. Giữ cùng hostname với origin CORS. Nếu đổi cổng hoặc dùng localhost, cập nhật origin API và VITE_API_BASE_URL. Biến VITE_ được nhúng lúc build; không đặt secrets trong đó.

## Production cục bộ

```powershell
npm run build
npm run preview
```

Mở http://127.0.0.1:4173. Khi dùng static host thực tế, cấu hình fallback các URL frontend về index.html; API chạy ở service riêng, HTTPS cùng origin hoặc allowlist cụ thể. Không public artifact khi quyền sử dụng chưa xác nhận. Vite preview chỉ dùng kiểm tra bản build cục bộ, không phải production server.

## Đưa lên Vercel

```powershell
npx vercel login
node deploy.mjs
```

Bản đang chạy: https://weather-report-mienbac.vercel.app. Script build với `VITE_API_BASE_URL=/api` và Vercel chuyển tiếp `/api` sang máy chủ trên Render, nên không cần cấu hình CORS.

## Kiểm tra

```powershell
npm run lint
npm test
npm run build
npm run test:e2e
```

E2E cần API cổng 8000 và preview cổng 4173 chạy trước (`.\scripts\start.ps1`). Cài trình duyệt một lần bằng `npx playwright install chromium firefox webkit`. Chọn trình duyệt bằng biến `E2E_BROWSER` (mặc định chromium); đổi địa chỉ bằng `E2E_BASE_URL`, `E2E_API_URL`; ảnh và kết quả ghi vào `E2E_REPORT_DIR` (mặc định `reports/e2e/`, đã nằm trong .gitignore). Trên WebKit, test bàn phím đặt focus thẳng vào liên kết bỏ qua điều hướng vì Safari mặc định không Tab tới liên kết. Tests dùng FastAPI thật; chỉ ca mất kết nối chủ động chặn request rồi thử lại. Fixture trong unit test chỉ kiểm tra component, không đi vào bản production.

## Cấu trúc

- src/App.tsx: router, navigation, chọn tỉnh chia sẻ và lưu localStorage.
- src/pages.tsx: sáu trang dùng resource API; form dự báo, bộ lọc thời gian. Bản Android (`VITE_TARGET=app`) ẩn trang Mô hình ML và Giới thiệu.
- src/Sky.tsx: khối mở đầu với ảnh trời minh họa, hạt mưa (có nút dừng), chọn ảnh theo xác suất mưa.
- src/ProvincePicker.tsx: ô tìm tỉnh không dấu, dùng được hoàn toàn bằng bàn phím.
- src/components.tsx: panel, trạng thái, chart, bảng, dải nhiệt độ 7 ngày.
- src/api.ts: fetch, timeout, error và resource lifecycle chống response cũ ghi đè.
- src/domain.ts: TypeScript schema, định dạng tiếng Việt và validation.
- src/styles.css, src/fonts.css: token màu, chữ, responsive desktop/tablet/mobile, chuyển động và focus states.
- e2e/app.spec.ts: luồng E2E, ảnh và kiểm tra axe.

Nguồn và giấy phép của ảnh, icon, phông chữ: [ASSETS.md](ASSETS.md). React, Recharts, Vite và các gói khác có license trong package metadata. Mọi tài nguyên phục vụ tại chỗ, không dùng CDN.
