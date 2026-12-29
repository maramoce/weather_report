// Đưa bản web lên Vercel: node deploy.mjs (đã `npx vercel login` trước đó).
// Vercel chuyển tiếp /api sang máy chủ trên Render nên không cần cấu hình CORS.
import { execSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import process from "process";
import { fileURLToPath, URL } from "url";

const project = "weather-report-mienbac";
const api = "https://weather-report-apiuvicorn-api-app-host-0.onrender.com";
// Build ra ngoài repository, chỉ file đã build được gửi lên.
const out = path.join(os.tmpdir(), project);
const run = (command, cwd, env) =>
  execSync(command, {
    cwd,
    stdio: "inherit",
    env: { ...process.env, ...env },
  });

run(
  `npx vite build --outDir "${out}" --emptyOutDir`,
  fileURLToPath(new URL(".", import.meta.url)),
  { VITE_API_BASE_URL: "/api", VITE_REQUEST_TIMEOUT_MS: "90000" },
);
fs.writeFileSync(
  path.join(out, "vercel.json"),
  JSON.stringify({
    rewrites: [
      { source: "/api/:path*", destination: `${api}/:path*` },
      { source: "/(.*)", destination: "/index.html" },
    ],
  }),
);
run(`npx vercel link --yes --project ${project}`, out);
run("npx vercel deploy --prod --yes", out);
