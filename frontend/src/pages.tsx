import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { ArrowRight, Database, RotateCcw, Calendar } from "lucide-react";
import { Link } from "react-router-dom";
import { useResource, request } from "./api";
import {
  dateLabel,
  fields,
  fullDate,
  longDate,
  number,
  provinceName,
  rainLevel,
  rainText,
  shown,
  submitted,
  validateInput,
  weekly,
  WEEKLY_THRESHOLD,
} from "./domain";
import type {
  DayForecast,
  Field,
  History,
  ModelReport,
  Observation,
  Week,
} from "./domain";
import {
  Chart,
  Details,
  ForecastList,
  Icon,
  MoreLink,
  Panel,
  RainIcon,
  ResourceState,
  WeekChart,
  WeekStrip,
} from "./components";
import { Hero, SkyPhoto } from "./Sky";
const query = (province: string) => `province=${encodeURIComponent(province)}`;

// Android để trống ô ngày chưa chọn, không có chữ gợi ý như trình duyệt máy tính.
function DateInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const hint = /Android/i.test(navigator.userAgent);
  return (
    <span className={hint ? "date-field android" : "date-field"}>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && !value && (
        <span className="date-hint" aria-hidden="true">
          dd/mm/yyyy <Calendar size={16} />
        </span>
      )}
    </span>
  );
}

export function Overview({ province }: { province: string }) {
  const resource = useResource<Week>("/predict/7days?" + query(province));
  const d = resource.data?.forecast[0];
  if (!d || !resource.data)
    return (
      <>
        <Hero scene="week" title="Tổng quan" variant="overview">
          <div className="hero-wait">
            <ResourceState {...resource} />
          </div>
        </Hero>
      </>
    );
  const level = rainLevel(d);
  return (
    <>
      <Hero scene={level} title="Tổng quan" variant="overview">
        <div className="now">
          <div className="now-main">
            <p className="now-place">{provinceName(province)}</p>
            <p className="now-date">Dự báo cho ngày mai, {longDate(d.date)}</p>
            <div className="now-reading">
              <div className="temperature">
                {number(d.max_temp)}
                <span>°</span>
              </div>
              <div className="now-side">
                <RainIcon day={d} size={104} />
                <p>
                  <strong>{rainText[level]}</strong>
                  Xác suất {number(d.rain_probability)}%
                </p>
              </div>
            </div>
            <p className="now-range">
              Cao nhất <strong>{number(d.max_temp)} °C</strong>
              <span aria-hidden="true" />
              Thấp nhất <strong>{number(d.min_temp)} °C</strong>
            </p>
            <Link className="button on-sky now-action" to="/ngay-mai">
              Tự nhập điều kiện
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <section className="glass strip-panel" aria-label="Bảy ngày phía trước">
          <WeekStrip week={resource.data} />
        </section>
      </Hero>
      <div className="sheet">
        <div className="wrap">
          <Panel
            title="Đường nhiệt độ 7 ngày"
            action={<MoreLink to="/bay-ngay">Chi tiết</MoreLink>}
          >
            <WeekChart week={resource.data} />
          </Panel>
        </div>
      </div>
    </>
  );
}
export function Tomorrow({ province }: { province: string }) {
  const defaults = useResource<Observation>(
    "/default-input?" + query(province),
  );
  return (
    <>
      <Hero
        scene="tomorrow"
        title="Dự báo ngày mai"
        description={`Nhập điều kiện một ngày ở ${provinceName(province)} để dự báo ngày kế tiếp`}
      />
      <div className="wrap lift">
        <ResourceState {...defaults} />
        {defaults.data && (
          <PredictionForm
            key={province + defaults.data.reference_date}
            initial={defaults.data}
          />
        )}
      </div>
    </>
  );
}
const groups: { title: string; icon: string; keys: Field[] }[] = [
  {
    title: "Nhiệt độ",
    icon: "thermometer",
    keys: ["max_temp", "min_temp"],
  },
  { title: "Mưa và ẩm", icon: "raindrop", keys: ["rain", "humidity"] },
  { title: "Gió và mây", icon: "wind", keys: ["wind", "cloud"] },
  {
    title: "Khí áp",
    icon: "barometer",
    keys: ["pressure", "mean_sea_level_pressure"],
  },
];
function PredictionForm({ initial }: { initial: Observation }) {
  const original = () =>
    Object.fromEntries(
      fields.map(([key]) => [key, shown(initial[key])]),
    ) as Record<Field, string>;
  const [values, setValues] = useState(original);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [result, setResult] = useState<DayForecast>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const errorRef = useRef<HTMLDivElement>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = validateInput(values);
    setErrors(found);
    setResult(undefined);
    setError("");
    if (Object.keys(found).length) {
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }
    setPending(true);
    try {
      const sent = Object.fromEntries(
        fields.map(([k]) => [k, submitted(values[k], initial[k])]),
      ) as Record<Field, number>;
      const body = {
        ...initial,
        ...sent,
        input_source: fields.every(([k]) => sent[k] === initial[k])
          ? "historical_seasonal_reference"
          : "user_supplied",
      };
      setResult(
        await request<DayForecast>("/predict/tomorrow", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  }
  const level = result && rainLevel(result);
  const field = (key: Field) => {
    const [, label, unit] = fields.find(([name]) => name === key)!;
    return (
      <label key={key} htmlFor={key}>
        {label}
        <span className="input-unit">
          <input
            id={key}
            name={key}
            type="number"
            step="any"
            value={values[key]}
            disabled={pending}
            aria-invalid={!!errors[key]}
            aria-describedby={errors[key] ? `${key}-error` : undefined}
            onChange={(e) => {
              setValues({ ...values, [key]: e.target.value });
              setResult(undefined);
            }}
          />
          <span>{unit}</span>
        </span>
        {errors[key] && (
          <small className="field-error" id={`${key}-error`}>
            {errors[key]}
          </small>
        )}
      </label>
    );
  };
  return (
    <div className="form-layout">
      <Panel title="Điều kiện đầu vào">
        <p className="muted">Các ô đã điền sẵn, bạn có thể sửa theo ý mình.</p>
        <form onSubmit={submit} noValidate>
          <div
            ref={errorRef}
            tabIndex={-1}
            role={Object.keys(errors).length ? "alert" : undefined}
          >
            {Object.keys(errors).length > 0 && (
              <div className="error-summary">
                <strong>Kiểm tra các trường sau</strong>
                {Object.entries(errors).map(([k, v]) => (
                  <a key={k} href={"#" + k}>
                    {fields.find(([name]) => name === k)?.[1]}: {v}
                  </a>
                ))}
              </div>
            )}
          </div>
          <div className="form-grid">
            {groups.map((group) => (
              <fieldset key={group.title}>
                <legend>
                  <Icon name={group.icon} size={32} />
                  {group.title}
                </legend>
                {group.keys.map(field)}
              </fieldset>
            ))}
          </div>
          <div className="actions">
            <button className="button primary" disabled={pending} type="submit">
              {pending ? "Đang dự báo…" : "Dự báo ngày mai"}
              {pending ? (
                <span className="spinner" aria-hidden="true" />
              ) : (
                <ArrowRight size={18} aria-hidden="true" />
              )}
            </button>
            <button
              className="button"
              type="button"
              disabled={pending}
              onClick={() => {
                setValues(original());
                setErrors({});
                setResult(undefined);
                setError("");
              }}
            >
              <RotateCcw size={16} aria-hidden="true" />
              Đặt lại đầu vào
            </button>
          </div>
          {error && (
            <div className="error" role="alert">
              <p>{error}</p>
              <span>Nhấn “Dự báo ngày mai” để thử lại.</span>
            </div>
          )}
        </form>
      </Panel>
      <section
        className={
          "result-panel " + (result ? `has-result scene-${level}` : "")
        }
        aria-live="polite"
        aria-busy={pending}
      >
        <SkyPhoto
          scene={level ?? "week"}
          sizes="(max-width: 900px) 100vw, 900px"
        />
        {result && level ? (
          <div className="result-body" key={result.max_temp}>
            <div>
              <p className="result-kind">Kết quả dự báo</p>
              <h2>{longDate(result.date)}</h2>
            </div>
            <div className="result-reading">
              <RainIcon day={result} size={112} />
              <div className="temperature">
                {number(result.max_temp)}
                <span>°</span>
              </div>
            </div>
            <dl className="result-facts">
              <div>
                <dt>Cao nhất</dt>
                <dd>{number(result.max_temp)} °C</dd>
              </div>
              <div>
                <dt>Thấp nhất</dt>
                <dd>{number(result.min_temp)} °C</dd>
              </div>
              <div>
                <dt>Xác suất mưa</dt>
                <dd>{number(result.rain_probability)}%</dd>
              </div>
            </dl>
          </div>
        ) : (
          <div className="result-empty">
            {pending ? (
              <span className="spinner" aria-hidden="true" />
            ) : (
              <Icon name="thermometer" size={72} />
            )}
            <h2>{pending ? "Đang tính toán" : "Bản dự báo của bạn"}</h2>
            <p>
              Nhiệt độ cao nhất, thấp nhất và xác suất mưa của ngày kế tiếp sẽ
              hiện ở đây.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
export function SevenDays({ province }: { province: string }) {
  const resource = useResource<Week>("/predict/7days?" + query(province));
  return (
    <>
      <Hero
        scene="week"
        title="Dự báo 7 ngày"
        description={
          resource.data
            ? `${provinceName(province)}, từ ${dateLabel(resource.data.forecast[0].date)} đến ${dateLabel(resource.data.forecast[6].date)}`
            : "Nhiệt độ và khả năng mưa trong bảy ngày tới"
        }
      />
      <div className="wrap lift">
        <ResourceState {...resource} />
        {resource.data && (
          <>
            <div className="grid-week">
              <Panel title="Khoảng nhiệt độ theo ngày" className="week-panel">
                <ForecastList week={resource.data} />
              </Panel>
              <Panel title="Xác suất mưa">
                <Chart
                  rows={resource.data.forecast.map((r) => ({
                    ...r,
                    label: dateLabel(r.date),
                    title: fullDate(r.date),
                  }))}
                  series={[{ key: "rain_probability", name: "Xác suất mưa" }]}
                  unit="%"
                  max={100}
                  labels
                  bar
                />
              </Panel>
            </div>
            <Panel title="Xu hướng nhiệt độ">
              <WeekChart week={resource.data} />
            </Panel>
          </>
        )}
      </div>
    </>
  );
}
export function Analysis({ province }: { province: string }) {
  const [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [applied, setApplied] = useState({ start: "", end: "" }),
    [message, setMessage] = useState("");
  const [metric, setMetric] = useState("temperature");
  const [tableOpen, setTableOpen] = useState(false);
  const path =
    "/history?" +
    query(province) +
    (applied.start ? "&start=" + applied.start : "") +
    (applied.end ? "&end=" + applied.end : "");
  const resource = useResource<History>(path);
  const data = resource.data;
  const grouped = (data?.observations.length ?? 0) > WEEKLY_THRESHOLD;
  const series =
    metric === "temperature"
      ? [
          { key: "max", name: "Cao nhất" },
          { key: "min", name: "Thấp nhất" },
        ]
      : metric === "rain"
        ? [{ key: "rain", name: "Lượng mưa" }]
        : [{ key: "humidi", name: "Độ ẩm" }];
  const unit = metric === "temperature" ? "°C" : metric === "rain" ? "mm" : "%";
  return (
    <>
      <Hero
        scene="history"
        title="Phân tích tỉnh"
        description={
          data
            ? `Nhiệt độ, lượng mưa và độ ẩm ở ${provinceName(province)}`
            : "Nhiệt độ, lượng mưa và độ ẩm theo ngày"
        }
      />
      <div className="wrap lift">
        <section className="panel filter-panel">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (start && end && start > end) {
                setMessage("Ngày bắt đầu không được sau ngày kết thúc.");
                return;
              }
              setMessage("");
              setApplied({ start, end });
            }}
          >
            <label>
              Từ ngày
              <DateInput value={start} onChange={setStart} />
            </label>
            <label>
              Đến ngày
              <DateInput value={end} onChange={setEnd} />
            </label>
            <button className="button primary">Lọc</button>
            <button
              className="button"
              type="button"
              onClick={() => {
                setStart("");
                setEnd("");
                setApplied({ start: "", end: "" });
                setMessage("");
              }}
            >
              Toàn bộ thời gian
            </button>
          </form>
          {message && (
            <p role="alert" className="error">
              {message}
            </p>
          )}
        </section>
        <ResourceState {...resource} />
        {data && (
          <>
            {!data.summary ? (
              <div className="state" role="status">
                <Database size={36} aria-hidden="true" />
                <h2>Không có kết quả trong khoảng này</h2>
                <p>
                  Chọn ngày trong khoảng {fullDate(data.available.start)} đến{" "}
                  {fullDate(data.available.end)}.
                </p>
              </div>
            ) : (
              <>
                <dl className="summary-strip">
                  {(
                    [
                      [
                        "thermometer-warmer",
                        "Nhiệt độ cao nhất TB",
                        data.summary.max_mean,
                        "°C",
                      ],
                      [
                        "thermometer-colder",
                        "Nhiệt độ thấp nhất TB",
                        data.summary.min_mean,
                        "°C",
                      ],
                      [
                        "raindrop",
                        "Tổng lượng mưa",
                        data.summary.rain_total,
                        "mm",
                      ],
                      [
                        "humidity",
                        "Độ ẩm trung bình",
                        data.summary.humidity_mean,
                        "%",
                      ],
                    ] as const
                  ).map(([icon, label, value, u]) => (
                    <div key={label}>
                      <dt>
                        <Icon name={icon} size={56} />
                        {label}
                      </dt>
                      <dd>
                        {number(value, value >= 1000 ? 0 : 1)}{" "}
                        <small>{u}</small>
                      </dd>
                    </div>
                  ))}
                </dl>
                <Panel
                  title={
                    grouped ? "Diễn biến theo tuần" : "Diễn biến theo thời gian"
                  }
                  action={
                    <label className="chart-selector">
                      Chỉ số
                      <select
                        value={metric}
                        onChange={(e) => setMetric(e.target.value)}
                      >
                        <option value="temperature">Nhiệt độ</option>
                        <option value="rain">Lượng mưa</option>
                        <option value="humidity">Độ ẩm</option>
                      </select>
                    </label>
                  }
                >
                  {grouped && (
                    <p className="muted">Mỗi điểm trên biểu đồ là một tuần.</p>
                  )}
                  <Chart
                    rows={(grouped
                      ? weekly(data.observations)
                      : data.observations
                    ).map((r) => ({
                      ...r,
                      label: fullDate(r.date),
                      title: (grouped ? "Tuần từ " : "") + fullDate(r.date),
                    }))}
                    series={series}
                    unit={unit}
                    bar={metric === "rain"}
                  />
                  <Details
                    summary={`Bảng theo ngày (${data.summary.count} ngày)`}
                    onToggle={setTableOpen}
                  >
                    <div
                      className="table-scroll bounded"
                      tabIndex={0}
                      role="region"
                      aria-label="Bảng theo ngày"
                    >
                      <table>
                        <caption>
                          Số liệu theo ngày trong khoảng đã chọn
                        </caption>
                        <thead>
                          <tr>
                            <th>Ngày</th>
                            <th>Cao nhất °C</th>
                            <th>Thấp nhất °C</th>
                            <th>Mưa mm</th>
                            <th>Ẩm %</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(tableOpen ? data.observations : []).map((r) => (
                            <tr key={r.date}>
                              <th scope="row">{fullDate(r.date)}</th>
                              <td>{number(r.max)}</td>
                              <td>{number(r.min)}</td>
                              <td>{number(r.rain)}</td>
                              <td>{number(r.humidi)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Details>
                </Panel>
                <Panel title="Nhịp thời tiết theo mùa">
                  <p className="muted">
                    Trung bình theo tháng trong khoảng đã lọc; không phải tổng
                    lượng mưa tháng.
                  </p>
                  <Chart
                    rows={data.monthly.map((r) => ({
                      ...r,
                      label: "T" + r.month,
                      title: "Tháng " + r.month,
                    }))}
                    series={series}
                    unit={unit}
                    bar={metric === "rain"}
                  />
                </Panel>
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}
const metricNames: Record<string, string> = {
  mae: "MAE",
  rmse: "RMSE",
  r2: "R²",
  accuracy: "Accuracy",
  precision: "Precision",
  recall: "Recall",
  f1: "F1-score",
  roc_auc: "ROC-AUC",
};
const targetKey: Record<string, string> = {
  target_max_next_day: "max_temperature",
  target_min_next_day: "min_temperature",
};
export function Models() {
  const resource = useResource<ModelReport>("/models");
  const [split, setSplit] = useState("test");
  return (
    <>
      <Hero
        scene="models"
        title="Mô hình ML"
        description="Các thuật toán đang dùng và độ chính xác trên tập kiểm tra"
      />
      <div className="wrap lift">
        <ResourceState {...resource} />
        {resource.data && (
          <>
            <section
              className="panel model-grid"
              aria-label="Mô hình đang dùng"
            >
              {(
                [
                  [
                    "max_temperature",
                    "Nhiệt độ cao nhất",
                    "thermometer-warmer",
                  ],
                  [
                    "min_temperature",
                    "Nhiệt độ thấp nhất",
                    "thermometer-colder",
                  ],
                  ["rain", "Khả năng có mưa", "umbrella"],
                ] as const
              ).map(([key, title, icon]) => {
                const name = resource.data!.best_models[key];
                const row = resource.data!.results.find(
                  (r) =>
                    r.split === "test" &&
                    r.model === name &&
                    (targetKey[String(r.target)] ?? "rain") === key,
                );
                const [main, second] =
                  key === "rain" ? ["roc_auc", "f1"] : ["mae", "r2"];
                return (
                  <div key={key}>
                    <Icon name={icon} size={64} />
                    <h2>{title}</h2>
                    <h3>{name}</h3>
                    {typeof row?.[main] === "number" && (
                      <p className="model-score">
                        <strong>
                          {number(row[main], 2, 2)}
                          {main === "mae" && <small> °C</small>}
                        </strong>
                        {main === "mae"
                          ? "Sai số tuyệt đối trung bình (MAE)"
                          : "ROC-AUC, phân biệt ngày mưa và không mưa"}
                      </p>
                    )}
                    {typeof row?.[second] === "number" && (
                      <p className="model-second">
                        {metricNames[second]} {number(row[second], 2, 2)} trên
                        tập kiểm tra
                      </p>
                    )}
                  </div>
                );
              })}
            </section>
            <Panel
              title="So sánh kết quả đánh giá"
              action={
                <label className="chart-selector">
                  Tập đánh giá
                  <select
                    value={split}
                    onChange={(e) => setSplit(e.target.value)}
                  >
                    <option value="test">Kiểm tra</option>
                    <option value="validation">Xác thực</option>
                    <option value="train">Huấn luyện</option>
                  </select>
                </label>
              }
            >
              <div
                className="table-scroll"
                tabIndex={0}
                role="region"
                aria-label="Chỉ số mô hình"
              >
                <table>
                  <caption>Dấu — nghĩa là không áp dụng</caption>
                  <thead>
                    <tr>
                      <th>Mô hình / mục tiêu</th>
                      {Object.values(metricNames).map((m) => (
                        <th key={m}>{m}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {resource.data.results
                      .filter((r) => r.split === split)
                      .map((r, i) => (
                        <tr
                          key={i}
                          className={
                            r.model ===
                            resource.data!.best_models[
                              targetKey[String(r.target)] ?? "rain"
                            ]
                              ? "is-used"
                              : undefined
                          }
                        >
                          <th scope="row">
                            {r.model}
                            {r.model ===
                              resource.data!.best_models[
                                targetKey[String(r.target)] ?? "rain"
                              ] && <span className="in-use">Đang dùng</span>}
                            <small>
                              {r.target === "target_max_next_day"
                                ? "Nhiệt độ cao nhất"
                                : r.target === "target_min_next_day"
                                  ? "Nhiệt độ thấp nhất"
                                  : "Mưa ngày mai"}
                            </small>
                          </th>
                          {Object.keys(metricNames).map((k) => (
                            <td key={k}>
                              {typeof r[k] === "number"
                                ? number(r[k], 3, 3)
                                : "—"}
                            </td>
                          ))}
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </Panel>
            <Panel title="Đọc các chỉ số">
              <dl className="definitions">
                <dt>MAE / RMSE (°C)</dt>
                <dd>
                  Sai lệch tuyệt đối / căn sai số bình phương trung bình. Giá
                  trị nhỏ hơn tốt hơn; RMSE nhạy với sai số lớn.
                </dd>
                <dt>R²</dt>
                <dd>
                  Mức giải thích biến thiên so với mô hình trung bình; gần 1
                  thường tốt hơn, có thể âm.
                </dd>
                <dt>Precision / Recall</dt>
                <dd>
                  Tỷ lệ dự đoán mưa đúng trong các dự đoán mưa / tỷ lệ nhận ra
                  những ngày thật sự có mưa.
                </dd>
                <dt>F1-score / ROC-AUC</dt>
                <dd>
                  F1 cân bằng precision và recall. ROC-AUC đo khả năng phân biệt
                  hai lớp qua các ngưỡng. Không phải xác suất đúng của từng bản
                  dự báo.
                </dd>
                <dt>Accuracy</dt>
                <dd>
                  Tỷ lệ phân loại đúng; cần đọc cùng các chỉ số khác khi lớp
                  không cân bằng.
                </dd>
              </dl>
            </Panel>
          </>
        )}
      </div>
    </>
  );
}
export function About() {
  return (
    <>
      <Hero scene="about" title="Giới thiệu" variant="about">
        <div className="about-intro">
          <p className="about-lead">Dự báo thời&nbsp;tiết miền&nbsp;Bắc</p>
          <p>
            Weather Report ước lượng nhiệt độ cao nhất, thấp nhất và khả năng
            mưa cho 25 tỉnh bằng các mô hình Machine Learning.
          </p>
        </div>
      </Hero>
      <div className="sheet">
        <div className="wrap">
          <div className="grid-wide">
            <Panel title="Tính năng">
              <dl className="facts">
                <div>
                  <dt>Ngày mai</dt>
                  <dd>Dự báo từ điều kiện thời tiết bạn nhập</dd>
                </div>
                <div>
                  <dt>7 ngày</dt>
                  <dd>Xu hướng nhiệt độ và khả năng mưa</dd>
                </div>
                <div>
                  <dt>Phân tích</dt>
                  <dd>Nhiệt độ, lượng mưa, độ ẩm theo tỉnh</dd>
                </div>
              </dl>
            </Panel>
            <Panel title="Công nghệ">
              <dl className="facts">
                <div>
                  <dt>Giao diện</dt>
                  <dd>React, TypeScript</dd>
                </div>
                <div>
                  <dt>Máy chủ</dt>
                  <dd>FastAPI</dd>
                </div>
                <div>
                  <dt>Mô hình</dt>
                  <dd>scikit-learn</dd>
                </div>
              </dl>
              <p>
                <a
                  href="https://github.com/maramoce/weather_report"
                  target="_blank"
                  rel="noreferrer"
                >
                  Mã nguồn trên GitHub
                </a>
              </p>
            </Panel>
          </div>
        </div>
      </div>
    </>
  );
}
