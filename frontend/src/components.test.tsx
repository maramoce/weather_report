import { it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ResourceState, ForecastList } from "./components";
import type { Week } from "./domain";
it("exposes a usable retry after network error", async () => {
  let retries = 0;
  render(
    <ResourceState
      loading={false}
      error="Không thể kết nối"
      retry={() => retries++}
    />,
  );
  expect(screen.getByRole("alert")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(retries).toBe(1);
});
it("announces loading", () => {
  render(<ResourceState loading retry={() => {}} />);
  expect(screen.getByRole("status")).toHaveTextContent("Đang tải");
});
it("labels temperature ranges and probability", () => {
  const week = {
    forecast: [
      {
        date: "2025-01-01",
        min_temp: 10,
        max_temp: 20,
        rain_probability: 30,
        will_rain: false,
      },
    ],
  } as Week;
  render(<ForecastList week={week} />);
  expect(screen.getByLabelText("Từ 10 đến 20 độ C")).toBeInTheDocument();
  expect(screen.getByText("30%")).toBeInTheDocument();
});
