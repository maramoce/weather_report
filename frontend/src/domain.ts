export interface Forecast {
  date: string;
  max_temp: number;
  min_temp: number;
  will_rain: boolean;
  rain_probability: number;
}
export interface DayForecast extends Forecast {
  province: string;
  reference_date: string;
  input_source: string;
  input_date: string;
}
export interface Week {
  province: string;
  forecast: Forecast[];
  reference_date: string;
  input_date: string;
  method_note: string;
}
export const fields = [
  ["max_temp", "Nhiệt độ cao nhất", "°C"],
  ["min_temp", "Nhiệt độ thấp nhất", "°C"],
  ["rain", "Lượng mưa", "mm"],
  ["humidity", "Độ ẩm", "%"],
  ["wind", "Tốc độ gió", "m/s"],
  ["cloud", "Độ che phủ mây", "%"],
  ["pressure", "Áp suất", "hPa"],
  ["mean_sea_level_pressure", "Áp suất mực biển", "hPa"],
] as const;
export type Field = (typeof fields)[number][0];
export type Observation = Record<Field, number> & {
  province: string;
  reference_date?: string;
  input_source: string;
};
export interface HistoryRow {
  date: string;
  max: number;
  min: number;
  rain: number;
  humidi: number;
  wind: number;
  cloud: number;
  pressure: number;
}
export interface History {
  province: string;
  start: string;
  end: string;
  source: string;
  available: { start: string; end: string };
  observations: HistoryRow[];
  monthly: (Omit<HistoryRow, "date"> & { month: number })[];
  summary: null | {
    count: number;
    max_mean: number;
    min_mean: number;
    rain_total: number;
    humidity_mean: number;
  };
  units_note: string;
}
export interface ModelReport {
  source: string;
  best_models: Record<string, string>;
  results: Record<string, string | number | null>[];
  split_note: string;
  provenance_note: string;
}
export const number = (n: number, digits = 1, fixed = 0) =>
  n.toLocaleString("vi-VN", {
    maximumFractionDigits: digits,
    minimumFractionDigits: fixed,
  });
export const dateLabel = (s: string) =>
  new Date(s + "T12:00:00")
    .toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
    })
    .replace("-", "/");
export const fullDate = (s: string) =>
  new Date(s + "T12:00:00").toLocaleDateString("vi-VN");
export const longDate = (s: string) =>
  new Date(s + "T12:00:00").toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  });
// Không dùng toLocaleDateString: WebView Android ghi "Th 6", Chrome máy tính ghi "Thứ 6".
export const dayName = (s: string, index: number) => {
  if (index === 0) return "Ngày mai";
  const day = new Date(s + "T12:00:00").getDay();
  return day === 0 ? "CN" : `Thứ ${day + 1}`;
};
const names = [
  "Bắc Giang",
  "Bắc Kạn",
  "Bắc Ninh",
  "Cao Bằng",
  "Điện Biên",
  "Hà Giang",
  "Hà Nam",
  "Hà Nội",
  "Hà Tĩnh",
  "Hải Dương",
  "Hải Phòng",
  "Hòa Bình",
  "Hưng Yên",
  "Lai Châu",
  "Lạng Sơn",
  "Lào Cai",
  "Nam Định",
  "Nghệ An",
  "Ninh Bình",
  "Phú Thọ",
  "Quảng Ninh",
  "Sơn La",
  "Thái Bình",
  "Thái Nguyên",
  "Thanh Hóa",
  "Tuyên Quang",
  "Vĩnh Phúc",
  "Yên Bái",
];
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("Đ", "D")
    .replaceAll("đ", "d")
    .toLowerCase();
export const provinceName = (s: string) =>
  names.find((n) => normalize(n) === normalize(s)) || s;
export const matchProvinces = (provinces: string[], text: string) =>
  provinces.filter((p) =>
    normalize(provinceName(p)).includes(normalize(text.trim())),
  );
// The sky photo and the weather icon follow the model's rain probability only.
// The models do not predict cloud or sunshine, so the words speak of rain.
export type RainLevel = "clear" | "possible" | "likely";
export const rainLevel = (r: {
  will_rain: boolean;
  rain_probability: number;
}): RainLevel =>
  r.will_rain || r.rain_probability >= 50
    ? "likely"
    : r.rain_probability >= 20
      ? "possible"
      : "clear";
export const rainText: Record<RainLevel, string> = {
  clear: "Ít khả năng mưa",
  possible: "Có thể có mưa",
  likely: "Khả năng mưa cao",
};
// One temperature scale for every range bar in the app: same degree, same color.
const scale: [number, number[]][] = [
  [0, [84, 104, 214]],
  [10, [47, 134, 232]],
  [17, [46, 178, 214]],
  [21, [84, 200, 164]],
  [26, [250, 197, 74]],
  [32, [240, 127, 58]],
  [40, [205, 58, 58]],
];
export function temperatureColor(t: number) {
  const value = Math.min(40, Math.max(0, t));
  const i = Math.max(
    1,
    scale.findIndex(([limit]) => value <= limit),
  );
  const [a, from] = scale[i - 1];
  const [b, to] = scale[i];
  const k = (value - a) / (b - a);
  return `rgb(${from.map((c, n) => Math.round(c + (to[n] - c) * k)).join(" ")})`;
}
// Physical plausibility limits. Keep in step with INPUT_LIMITS in forecast_service.py.
export const limits: Record<Field, [number, number]> = {
  max_temp: [-20, 50],
  min_temp: [-20, 50],
  rain: [0, 1000],
  humidity: [0, 100],
  wind: [0, 75],
  cloud: [0, 100],
  pressure: [500, 1100],
  mean_sea_level_pressure: [900, 1100],
};
// Long daily series are unreadable as lines; group them by week for charts only.
export const WEEKLY_THRESHOLD = 180;
export function weekly(rows: HistoryRow[]): HistoryRow[] {
  const result: HistoryRow[] = [];
  for (let i = 0; i < rows.length; i += 7) {
    const group = rows.slice(i, i + 7);
    const mean = (key: Exclude<keyof HistoryRow, "date">) =>
      group.reduce((sum, row) => sum + row[key], 0) / group.length;
    result.push({
      date: group[0].date,
      max: mean("max"),
      min: mean("min"),
      rain: group.reduce((sum, row) => sum + row.rain, 0),
      humidi: mean("humidi"),
      wind: mean("wind"),
      cloud: mean("cloud"),
      pressure: mean("pressure"),
    });
  }
  return result;
}
// The form shows 2 decimals. An untouched field still sends the exact reference
// value, which the API needs to keep calling it a historical reference.
export const shown = (value: number) => String(Math.round(value * 100) / 100);
export const submitted = (text: string, original: number) =>
  text === shown(original) ? original : Number(text);
export function validateInput(
  values: Record<string, string>,
): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  for (const [key] of fields) {
    const n = Number(values[key]);
    if (!values[key]?.trim() || !Number.isFinite(n))
      errors[key] = "Nhập một số hữu hạn.";
    else if (n < limits[key][0] || n > limits[key][1])
      errors[key] =
        `Giá trị phải từ ${number(limits[key][0])} đến ${number(limits[key][1])}.`;
  }
  if (
    !errors.min_temp &&
    !errors.max_temp &&
    Number(values.min_temp) > Number(values.max_temp)
  )
    errors.min_temp = "Nhiệt độ thấp nhất phải nhỏ hơn hoặc bằng cao nhất.";
  return errors;
}
