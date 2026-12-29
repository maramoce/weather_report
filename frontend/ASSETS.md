# Tài nguyên hình ảnh, biểu tượng và phông chữ

Tất cả được lưu trong `frontend/public/`, ứng dụng không tải gì từ bên thứ ba khi chạy.

| Tài nguyên | Nguồn | Giấy phép | Đã chỉnh gì |
|---|---|---|---|
| `sky/*.webp` | [Poly Haven](https://polyhaven.com/hdris/skies): golden_gate_hills, rosendal_plains_2, overcast_soil_puresky, evening_road_01_puresky, citrus_orchard_puresky, clarens_midday. Tác giả: Dimitrios Savva, Jarod Guest, Sergej Majboroda | [CC0](https://polyhaven.com/license) | Dựng góc nhìn phối cảnh từ ảnh toàn cảnh và chỉnh màu bằng [design/sky/render.py](../design/sky/render.py) |
| `icons/*.svg` | [Meteocons](https://github.com/basmilius/meteocons) của Bas Milius, gói `@meteocons/svg` 0.1.0, kiểu fill | MIT (`icons/Meteocons-MIT.txt`) | Bỏ chuyển động lặp, dựng lại nét mưa, cắt viền, đổi màu áp kế, gió và viền nhiệt kế bằng [design/icons/build.mjs](../design/icons/build.mjs) |
| `fonts/lexend-*` | [Lexend](https://github.com/googlefonts/lexend) | OFL 1.1 (`fonts/Lexend-OFL.txt`) | Không |
| `fonts/be-vietnam-pro-*` | [Be Vietnam Pro](https://github.com/bettergui/BeVietnamPro) | OFL 1.1 (`fonts/BeVietnamPro-OFL.txt`) | Không |
| `mark.svg` | Vẽ riêng cho dự án | Theo dự án | |

Biểu tượng nút và điều hướng dùng `lucide-react` (ISC), đã có sẵn trong dự án.

Ảnh trời không chụp ở tỉnh đang xem. Ứng dụng chọn ảnh theo xác suất mưa của mô hình
và luôn ghi "Ảnh trời minh họa" trên ảnh.
