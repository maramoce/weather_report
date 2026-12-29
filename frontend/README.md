# Web app

React and TypeScript client of the Weather Report API. The same code is packaged
as the [Android app](../mobile/README.md).

## Development

The quickest way to run everything on Windows is `.\scripts\start.ps1` from the
repository root. For hot reload, start the API from the repository root:

```powershell
$env:WEATHER_CORS_ORIGINS='http://127.0.0.1:5173,http://127.0.0.1:4173'
.\.venv\Scripts\python.exe -m uvicorn api:app --host 127.0.0.1 --port 8000
```

Then, in a second terminal:

```powershell
cd frontend
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open <http://127.0.0.1:5173>. `VITE_API_BASE_URL` sets the API address. Variables
starting with `VITE_` are embedded in the build, so they must not hold secrets.

## Build

```powershell
npm run build
npm run preview
```

A static host must serve `index.html` for every application route.

## Deployment

The public build runs at <https://weather-report-mienbac.vercel.app>. To deploy
a new version:

```powershell
npx vercel login
node deploy.mjs
```

The script builds with `VITE_API_BASE_URL=/api`, and Vercel forwards `/api` to
the hosted API, so no CORS configuration is needed.

## Testing

```powershell
npm run lint
npm test
npm run test:e2e
```

End-to-end tests use the real API on port 8000 and a preview server on port 4173.
Install the browsers once with `npx playwright install chromium firefox webkit`.

| Variable | Purpose |
| --- | --- |
| `E2E_BROWSER` | `chromium` (default), `firefox` or `webkit` |
| `E2E_BASE_URL`, `E2E_API_URL` | Addresses under test |
| `E2E_REPORT_DIR` | Screenshots and results (default `reports/e2e/`) |

## Source layout

| File | Content |
| --- | --- |
| `src/App.tsx` | Routes, navigation and the selected province |
| `src/pages.tsx` | The six pages. The Android build (`VITE_TARGET=app`) omits the model and about pages |
| `src/Sky.tsx` | Header scene, chosen from the rain probability |
| `src/ProvincePicker.tsx` | Accent-insensitive, keyboard-accessible province search |
| `src/components.tsx` | Panels, request states, charts and tables |
| `src/api.ts` | Requests, timeouts and protection against stale responses |
| `src/domain.ts` | API types, Vietnamese formatting and validation |
| `e2e/app.spec.ts` | End-to-end and accessibility checks |

Image, icon and font licences are listed in [ASSETS.md](ASSETS.md). All assets
are served locally.
