// Tạo bộ icon tĩnh từ Meteocons (MIT): bỏ chuyển động lặp, dựng lại nét mưa và gió,
// cắt sát viền để icon không bị nhỏ.
//   npm pack @meteocons/svg@0.1.0 && tar xzf meteocons-svg-0.1.0.tgz
//   node design/icons/build.mjs package/fill frontend/public/icons
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
const require = createRequire(
  new URL("../../frontend/package.json", import.meta.url),
);
const { chromium } = require("@playwright/test");
const [source, target] = process.argv.slice(2);
const names =
  "mostly-clear-day partly-cloudy-day-rain overcast-rain raindrop humidity barometer thermometer thermometer-warmer thermometer-colder wind umbrella".split(
    " ",
  );
const browser = await chromium.launch();
const page = await browser.newPage();
for (const name of names) {
  let svg = readFileSync(`${source}/${name}.svg`, "utf8")
    .replace(/<animate[^>]*\/>/g, "")
    .replace(/ stroke-dasharray="50"/g, "")
    .replace(/M52 83V95/, "M50 94V103")
    .replace(/M64 83V95/, "M64 97V109")
    .replace(/M76 83V95/, "M78 94V103")
    .replace(/(stroke-linecap="round") opacity="0"/g, "$1")
    .replaceAll("#0A5AD4", "#2f86f0");
  if (name === "wind") svg = svg.replaceAll("#E2E8F0", "#6fa8e2");
  // Mặt đồng hồ sáng để đọc được trên cả nền trắng lẫn nền tối.
  if (name === "barometer")
    svg = svg
      .replace('stop-color="#334155"', 'stop-color="#ffffff"')
      .replace('stop-color="#1E293B"', 'stop-color="#d5e6f8"')
      .replace('stroke="#1E293B"', 'stroke="#8fb4dc" stroke-width="3"');
  // Ống thủy tinh có viền rõ khi đặt trên nền xanh nhạt.
  if (name.startsWith("thermometer"))
    svg = svg.replace(/stroke="#(BFDBFE)"/g, 'stroke="#8fb4dc"');
  await page.setContent(svg);
  const box = await page.evaluate(() => {
    const root = document.querySelector("svg");
    root.querySelectorAll("[clip-path]").forEach((n) => {
      n.removeAttribute("clip-path");
    });
    const { x, y, width, height } = root.getBBox();
    const size = Math.max(width, height) + 8;
    return [x + width / 2 - size / 2, y + height / 2 - size / 2, size, size];
  });
  svg = svg.replace(
    'viewBox="0 0 128 128"',
    `viewBox="${box.map((n) => Math.round(n * 10) / 10).join(" ")}"`,
  );
  writeFileSync(`${target}/${name}.svg`, svg);
}
await browser.close();
