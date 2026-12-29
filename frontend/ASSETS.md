# Image, icon and font licences

All assets are stored in `frontend/public/`; nothing is loaded from third parties
at run time.

| Asset | Source | Licence | Changes |
|---|---|---|---|
| `sky/*.webp` | [Poly Haven](https://polyhaven.com/hdris/skies): golden_gate_hills, rosendal_plains_2, overcast_soil_puresky, evening_road_01_puresky, citrus_orchard_puresky, clarens_midday, by Dimitrios Savva, Jarod Guest and Sergej Majboroda | [CC0](https://polyhaven.com/license) | Perspective views rendered and colour graded with [design/sky/render.py](../design/sky/render.py) |
| `icons/*.svg` | [Meteocons](https://github.com/basmilius/meteocons) by Bas Milius, `@meteocons/svg` 0.1.0, fill style | MIT (`icons/Meteocons-MIT.txt`) | Loop animation removed, rain strokes redrawn, edges trimmed and some colours changed with [design/icons/build.mjs](../design/icons/build.mjs) |
| `fonts/lexend-*` | [Lexend](https://github.com/googlefonts/lexend) | OFL 1.1 (`fonts/Lexend-OFL.txt`) | None |
| `fonts/be-vietnam-pro-*` | [Be Vietnam Pro](https://github.com/bettergui/BeVietnamPro) | OFL 1.1 (`fonts/BeVietnamPro-OFL.txt`) | None |
| `mark.svg` | Drawn for this project | Project | |

Button and navigation icons come from `lucide-react` (ISC).
