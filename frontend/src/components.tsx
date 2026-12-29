import { useId } from "react";
import type { ReactNode } from "react";
import {
  ArrowRight,
  ChevronDown,
  Droplet,
  Info,
  RefreshCw,
} from "lucide-react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Link } from "react-router-dom";
import type { Forecast, RainLevel, Week } from "./domain";
import {
  dateLabel,
  dayName,
  fullDate,
  number,
  rainLevel,
  rainText,
  temperatureColor,
} from "./domain";

export function Panel({
  title,
  children,
  action,
  className = "",
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={"panel " + className}>
      <div className="section-heading">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="notice">
      <Info size={18} aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}
export function ResourceState({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error?: string;
  retry: () => void;
}) {
  return loading ? (
    <div className="state" role="status">
      <span className="spinner" aria-hidden="true" />
      Đang tải dữ liệu…
    </div>
  ) : error ? (
    <div className="state is-error" role="alert">
      <h2>Chưa tải được dữ liệu</h2>
      <p>{error}</p>
      <button className="button" onClick={retry}>
        <RefreshCw size={16} aria-hidden="true" />
        Thử lại
      </button>
    </div>
  ) : null;
}

export function Icon({
  name,
  size = 32,
  className = "",
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  return (
    <img
      className={"weather-icon " + className}
      src={`/icons/${name}.svg`}
      width={size}
      height={size}
      alt=""
    />
  );
}
const rainIcons: Record<RainLevel, string> = {
  clear: "mostly-clear-day",
  possible: "partly-cloudy-day-rain",
  likely: "overcast-rain",
};
export const RainIcon = ({ day, size }: { day: Forecast; size?: number }) => (
  <Icon name={rainIcons[rainLevel(day)]} size={size} />
);

const weekScale = (week: Week) => {
  const lo = Math.min(...week.forecast.map((r) => r.min_temp));
  const hi = Math.max(...week.forecast.map((r) => r.max_temp));
  const range = hi - lo || 1;
  return (r: Forecast) => ({
    from: ((r.min_temp - lo) / range) * 100,
    span: ((r.max_temp - r.min_temp) / range) * 100,
  });
};
const rangeLabel = (r: Forecast) =>
  `Từ ${number(r.min_temp)} đến ${number(r.max_temp)} độ C`;

// Seven columns on one shared scale: the strip reads as a chart of the week.
export function WeekStrip({ week }: { week: Week }) {
  const place = weekScale(week);
  return (
    <ol className="forecast-list week-strip">
      {week.forecast.map((r, i) => {
        const { from, span } = place(r);
        return (
          <li className="forecast-row" key={r.date}>
            <strong className="strip-day">
              {i === 0 && <span className="strip-long">Ngày </span>}
              {i === 0 ? "mai" : dayName(r.date, i)}
            </strong>
            <small>{dateLabel(r.date)}</small>
            <RainIcon day={r} size={48} />
            <div className="strip-scale" role="img" aria-label={rangeLabel(r)}>
              <div
                className="strip-range"
                style={{ bottom: `${from}%`, height: `${span}%` }}
              >
                <b>{number(r.max_temp)}°</b>
                <i
                  style={{
                    background: `linear-gradient(to top, ${temperatureColor(r.min_temp)}, ${temperatureColor(r.max_temp)})`,
                  }}
                />
                <span>{number(r.min_temp)}°</span>
              </div>
            </div>
            <span className="strip-rain">
              <Droplet size={14} aria-hidden="true" />
              {number(r.rain_probability, 0)}%
            </span>
          </li>
        );
      })}
    </ol>
  );
}
export function ForecastList({ week }: { week: Week }) {
  const place = weekScale(week);
  return (
    <ol className="forecast-list week-rows">
      {week.forecast.map((r, i) => {
        const { from, span } = place(r);
        return (
          <li className="forecast-row" key={r.date}>
            <div className="day-name">
              <strong>{dayName(r.date, i)}</strong>
              <small>{dateLabel(r.date)}</small>
            </div>
            <RainIcon day={r} size={44} />
            <div className="row-rain">
              <strong>{number(r.rain_probability)}%</strong>
              <small>{rainText[rainLevel(r)]}</small>
            </div>
            <span className="low">{number(r.min_temp)}°</span>
            <div className="range-track" role="img" aria-label={rangeLabel(r)}>
              <span
                style={{
                  left: `${from}%`,
                  width: `${span}%`,
                  background: `linear-gradient(to right, ${temperatureColor(r.min_temp)}, ${temperatureColor(r.max_temp)})`,
                }}
              />
            </div>
            <strong className="high">{number(r.max_temp)}°</strong>
          </li>
        );
      })}
    </ol>
  );
}
export function ForecastTable({ rows }: { rows: Forecast[] }) {
  return (
    <div
      className="table-scroll"
      tabIndex={0}
      role="region"
      aria-label="Bảng dự báo có thể cuộn"
    >
      <table>
        <caption>Dự báo từ mô hình · nhiệt độ °C, xác suất mưa %</caption>
        <thead>
          <tr>
            <th>Ngày</th>
            <th>Cao nhất</th>
            <th>Thấp nhất</th>
            <th>Xác suất mưa</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.date}>
              <th scope="row">{fullDate(r.date)}</th>
              <td>{number(r.max_temp)}°</td>
              <td>{number(r.min_temp)}°</td>
              <td>{number(r.rain_probability)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Details({
  summary,
  children,
  onToggle,
}: {
  summary: string;
  children: ReactNode;
  onToggle?: (open: boolean) => void;
}) {
  return (
    <details onToggle={(e) => onToggle?.(e.currentTarget.open)}>
      <summary>
        {summary}
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      {children}
    </details>
  );
}

// Round steps, so gridlines fall on 12, 14, 16 and not on 12, 15, 18, 22.
function niceTicks(rows: Row[], series: Series[]) {
  const values = rows.flatMap((r) => series.map((s) => Number(r[s.key])));
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const step = [1, 2, 5, 10, 20].find((n) => (hi - lo) / n <= 5.5) ?? 50;
  const from = Math.floor((lo - step * 0.35) / step) * step;
  const count = Math.ceil((hi + step * 0.35 - from) / step);
  return Array.from({ length: count + 1 }, (_, i) => from + i * step);
}
const warm = "#e0592a";
const cool = "#1f73d6";
type Row = Record<string, unknown>;
type Series = { key: string; name: string };
function ChartTip({
  active,
  payload,
  label,
  unit,
  series,
}: {
  active?: boolean;
  payload?: readonly { payload?: Row }[];
  label?: ReactNode;
  unit: string;
  series: Series[];
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="chart-tip">
      <p>{(row.title as string) ?? label}</p>
      {series.map((s, i) => (
        <div key={s.key}>
          <i
            style={{ background: series.length > 1 && !i ? warm : cool }}
            aria-hidden="true"
          />
          {s.name}
          <strong>
            {number(Number(row[s.key]))} {unit}
          </strong>
        </div>
      ))}
    </div>
  );
}
export function Chart({
  rows,
  series,
  unit = "°C",
  bar = false,
  labels = false,
  max,
}: {
  rows: Row[];
  series: Series[];
  unit?: string;
  bar?: boolean;
  labels?: boolean;
  max?: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const animate = !(
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true
  );
  const pair = series.length > 1;
  const color = (i: number) => (pair && !i ? warm : cool);
  const motion = {
    isAnimationActive: animate,
    animationDuration: 450,
    animationEasing: "ease-out" as const,
  };
  const points = rows.length < 15;
  const ticks = bar ? undefined : niceTicks(rows, series);
  return (
    <div>
      <div className="legend" hidden={series.length === 1 && Boolean(bar)}>
        {series.map((s, i) => (
          <span key={s.key}>
            <i
              className={bar ? "is-bar" : pair && i ? "is-dashed" : ""}
              style={{ color: color(i) }}
            />
            {s.name}
          </span>
        ))}
      </div>
      <div
        className="chart"
        role="group"
        aria-label={`Biểu đồ ${series.map((s) => s.name).join(", ")} (${unit})`}
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart
            data={rows}
            accessibilityLayer
            id={id}
            margin={{ top: labels ? 26 : 10, right: 12, bottom: 0, left: 0 }}
          >
            <defs>
              <linearGradient id={id + "band"} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#f59a4a" stopOpacity={0.42} />
                <stop offset="0.5" stopColor="#8fc7ee" stopOpacity={0.28} />
                <stop offset="1" stopColor="#2f86e8" stopOpacity={0.3} />
              </linearGradient>
              <linearGradient id={id + "area"} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={cool} stopOpacity={0.3} />
                <stop offset="1" stopColor={cool} stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id={id + "bar"} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#1c68cf" />
                <stop offset="1" stopColor="#6db8f5" />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#e4edf6" />
            <XAxis
              dataKey="label"
              minTickGap={rows.length <= 12 ? 4 : 24}
              tickMargin={10}
              height={34}
              tickLine={false}
              axisLine={false}
              padding={bar ? undefined : { left: 14, right: 14 }}
            />
            <YAxis
              width={unit === "mm" ? 62 : 52}
              tickLine={false}
              axisLine={false}
              tickCount={5}
              ticks={ticks}
              tickFormatter={(v: number) =>
                `${number(v, 0)}${unit === "°C" ? "°" : unit === "%" ? "%" : " " + unit}`
              }
              domain={bar ? [0, max ?? "auto"] : [ticks![0], ticks!.at(-1)!]}
              allowDecimals={false}
            />
            <Tooltip
              cursor={
                bar
                  ? { fill: "#1f73d6", fillOpacity: 0.07, radius: 10 }
                  : { stroke: "#9dbbd8", strokeWidth: 1.5 }
              }
              content={(props) => (
                <ChartTip
                  active={props.active}
                  payload={props.payload as readonly { payload?: Row }[]}
                  label={props.label}
                  unit={unit}
                  series={series}
                />
              )}
              wrapperStyle={{ outline: "none", zIndex: 5 }}
            />
            {bar ? (
              <Bar
                dataKey={series[0].key}
                fill={`url(#${id}bar)`}
                radius={points ? [10, 10, 3, 3] : [4, 4, 0, 0]}
                maxBarSize={44}
                {...motion}
              >
                {labels && (
                  <LabelList
                    dataKey={series[0].key}
                    position="top"
                    offset={8}
                    fill="#0b2440"
                    fontWeight={600}
                    formatter={(v) => `${number(Number(v))}${unit}`}
                  />
                )}
              </Bar>
            ) : (
              <Area
                type="monotone"
                dataKey={
                  pair
                    ? (r: Row) => [
                        Number(r[series[1].key]),
                        Number(r[series[0].key]),
                      ]
                    : series[0].key
                }
                stroke="none"
                fill={`url(#${id}${pair ? "band" : "area"})`}
                activeDot={false}
                {...motion}
              />
            )}
            {!bar &&
              series.map((s, i) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  stroke={color(i)}
                  strokeWidth={points ? 3 : 2}
                  strokeLinecap="round"
                  strokeDasharray={pair && i ? "7 6" : undefined}
                  dot={
                    points
                      ? {
                          r: 4.5,
                          fill: "#fff",
                          stroke: color(i),
                          strokeWidth: 2.5,
                          strokeDasharray: "0",
                        }
                      : false
                  }
                  activeDot={{
                    r: 6.5,
                    fill: color(i),
                    stroke: "#fff",
                    strokeWidth: 3,
                  }}
                  {...motion}
                >
                  {labels && (
                    <LabelList
                      dataKey={s.key}
                      position={pair && i ? "bottom" : "top"}
                      offset={12}
                      fill="#0b2440"
                      fontWeight={600}
                      formatter={(v) => `${number(Number(v))}°`}
                    />
                  )}
                </Line>
              ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
export function WeekChart({ week }: { week: Week }) {
  return (
    <>
      <Chart
        labels
        rows={week.forecast.map((r) => ({
          ...r,
          label: dateLabel(r.date),
          title: fullDate(r.date),
        }))}
        series={[
          { key: "max_temp", name: "Cao nhất" },
          { key: "min_temp", name: "Thấp nhất" },
        ]}
      />
      <Details summary="Xem bảng số liệu">
        <ForecastTable rows={week.forecast} />
      </Details>
    </>
  );
}
export function MoreLink({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  return (
    <Link className="text-link" to={to}>
      {children}
      <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}
