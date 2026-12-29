# Ứng dụng Android

App Android đóng gói chính giao diện React trong `frontend/` bằng
[Capacitor](https://capacitorjs.com/), nên màn hình trong app giống bản web trên
điện thoại, trừ hai trang "Mô hình ML" và "Giới thiệu" chỉ có trên web. App
không chứa mô hình: nó gọi API FastAPI đang chạy trên Render và cần có mạng.

## Cài đặt

Tải file APK ở trang
[Releases](https://github.com/maramoce/weather_report/releases/latest) rồi mở
trên điện thoại Android 8.0 trở lên. Android sẽ hỏi cho phép cài ứng dụng từ
nguồn ngoài cửa hàng.

- Nếu máy đang có bản 1.0.0, hãy gỡ bản đó trước. Hai bản được ký bằng khóa
  khác nhau nên Android không cài đè được.
- Máy chủ miễn phí tạm ngủ khi không có người dùng. Lần mở đầu tiên có thể
  phải chờ khoảng một phút.

## Build lại

Cần Node.js, JDK 21 và Android SDK (`platforms;android-37.0`,
`build-tools;36.0.0`). Đặt `JAVA_HOME` và `ANDROID_HOME`, sau đó:

```powershell
cd frontend
npm ci
cd ..\mobile
npm ci
npm run web
npm run sync
cd android
.\gradlew.bat assembleDebug
```

APK nằm ở `mobile/android/app/build/outputs/apk/debug/app-debug.apk`.

`npm run web` mặc định dùng API trên Render. Muốn dùng máy chủ khác, chạy
`node build-web.mjs https://dia-chi-api`. Bản build cho app chờ phản hồi tối đa
90 giây, bản web giữ 30 giây.

`node icons.mjs` tạo lại icon và màn hình chờ từ `frontend/public/mark.svg`
(dùng Playwright của `frontend/`, cần `npx playwright install chromium` một
lần).

## Chữ ký

APK phát hành được ký bằng khóa debug của máy build. Khóa không nằm trong
repository. Muốn cập nhật đè lên bản đã cài thì phải build bằng đúng khóa đó.
