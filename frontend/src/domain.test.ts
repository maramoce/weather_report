import { describe, it, expect } from "vitest";
import {
  validateInput,
  provinceName,
  fields,
  weekly,
  shown,
  submitted,
  matchProvinces,
  rainLevel,
  temperatureColor,
  dayName,
} from "./domain";

const valid = () =>
  Object.fromEntries(
    fields.map(([key]) => [
      key,
      key === "pressure" || key === "mean_sea_level_pressure"
        ? "1010"
        : key === "max_temp"
          ? "30"
          : key === "min_temp"
            ? "20"
            : "5",
    ]),
  );
describe("validation", () => {
  it("accepts physical input", () =>
    expect(validateInput(valid())).toEqual({}));
  it.each([
    ["humidity", "101"],
    ["rain", "-1"],
    ["wind", "-1"],
    ["cloud", "-1"],
    ["pressure", "0"],
    ["max_temp", "Infinity"],
    ["rain", ""],
    ["min_temp", "35"],
  ])("rejects %s = %s", (key, value) => {
    expect(
      Object.keys(validateInput({ ...valid(), [key]: value })).length,
    ).toBeGreaterThan(0);
  });
});
it("rejects values outside physical limits", () => {
  expect(
    Object.keys(validateInput({ ...valid(), max_temp: "1000000000" })),
  ).toContain("max_temp");
});
it("groups a long series by week: means, but rain totals", () => {
  const rows = Array.from({ length: 10 }, (_, i) => ({
    date: `2025-01-${String(i + 1).padStart(2, "0")}`,
    max: i,
    min: 0,
    rain: 1,
    humidi: 50,
    wind: 1,
    cloud: 1,
    pressure: 1000,
  }));
  const result = weekly(rows);
  expect(result.map((r) => [r.date, r.max, r.rain])).toEqual([
    ["2025-01-01", 3, 7],
    ["2025-01-08", 8, 3],
  ]);
});
it("shows rounded defaults but submits the exact reference value", () => {
  expect(shown(21.35240000000005)).toBe("21.35");
  expect(shown(0.0009536743)).toBe("0");
  expect(submitted("21.35", 21.35240000000005)).toBe(21.35240000000005);
  expect(submitted("0", 0.0009536743)).toBe(0.0009536743);
  expect(submitted("22", 21.35240000000005)).toBe(22);
});
it("maps Vietnamese names without changing API ids", () =>
  expect(provinceName("Ha Noi")).toBe("Hà Nội"));

it("finds provinces without diacritics, by any part of the name", () => {
  const all = ["Bac Giang", "Cao Bang", "Dien Bien", "Ha Noi"];
  expect(matchProvinces(all, "")).toEqual(all);
  expect(matchProvinces(all, "điện")).toEqual(["Dien Bien"]);
  expect(matchProvinces(all, "DIEN")).toEqual(["Dien Bien"]);
  expect(matchProvinces(all, "zzz")).toEqual([]);
});
it("picks the sky from the model's rain probability", () => {
  const day = (rain_probability: number, will_rain = false) => ({
    date: "2026-12-31",
    max_temp: 20,
    min_temp: 14,
    will_rain,
    rain_probability,
  });
  expect(rainLevel(day(19.9))).toBe("clear");
  expect(rainLevel(day(20))).toBe("possible");
  expect(rainLevel(day(50))).toBe("likely");
  expect(rainLevel(day(45, true))).toBe("likely");
});
it("gives one temperature one colour on every chart", () => {
  expect(temperatureColor(20)).toBe(temperatureColor(20));
  expect(temperatureColor(-50)).toBe(temperatureColor(0));
  expect(temperatureColor(35)).not.toBe(temperatureColor(15));
});

describe("dayName", () => {
  it("gọi thứ giống nhau trên mọi trình duyệt", () => {
    expect(dayName("2026-12-31", 0)).toBe("Ngày mai");
    expect(dayName("2027-01-01", 1)).toBe("Thứ 6");
    expect(dayName("2027-01-03", 3)).toBe("CN");
  });
});
