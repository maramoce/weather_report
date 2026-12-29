// Build giao diện web cho app Android: node build-web.mjs [địa chỉ API]
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const api =
  process.argv[2] ??
  "https://weather-report-apiuvicorn-api-app-host-0.onrender.com";
execSync("npx vite build --outDir ../mobile/www --emptyOutDir", {
  cwd: fileURLToPath(new URL("../frontend/", import.meta.url)),
  env: {
    ...process.env,
    VITE_API_BASE_URL: api,
    VITE_REQUEST_TIMEOUT_MS: "90000",
    VITE_TARGET: "app",
  },
  stdio: "inherit",
});
