# Weather Report: Next-Day Weather Forecasting for Northern Vietnam

Weather Report estimates tomorrow's maximum temperature, minimum temperature
and probability of rain for 25 provinces in Northern Vietnam. The models are
scikit-learn pipelines trained on daily weather data from 2021 to 2025, served
by a FastAPI service and used from a React web app and an Android app.

## Demo

| Platform | Link |
| --- | --- |
| Web | <https://weather-report-mienbac.vercel.app> |
| Android 8.0 or later | [Latest APK](https://github.com/maramoce/weather_report/releases/latest) |

The interface is in Vietnamese. The first request can take about a minute while
the hosted API wakes up.

| Screen | Web | Android |
| --- | :---: | :---: |
| Overview, tomorrow, 7 days, province analysis | ✓ | ✓ |
| Model comparison, about | ✓ | |

## Architecture

```text
React web app ─────┐
                   ├── HTTPS ──> FastAPI ──> forecast_service ──> models + daily data
Android app ───────┘                              ▲
                              Streamlit dashboard ┘
```

The Android app is the web interface packaged with Capacitor. The API and the
Streamlit dashboard share one inference module.

## Data

| Property | Value |
| --- | --- |
| Provinces | 25 |
| Period | 2021-01-01 to 2025-12-31 (Ha Noi: 2022-01-01 to 2025-05-31) |
| Daily records | 45,071 |
| Modelling samples | 44,696 |

Daily province-level records are aggregated from hourly weather data. Each
record holds maximum, minimum and mean temperature (°C), temperature range,
rainfall (mm), relative humidity (%), wind speed (m/s), cloud cover (%), surface
and mean sea level pressure (hPa), latitude and longitude. A modelling sample
needs 14 preceding days and a following day.

## Method

### Problem definition

Using day *t* and the 14 days before it, predict for day *t + 1*:

- maximum temperature (regression);
- minimum temperature (regression);
- whether rainfall reaches at least 1 mm, with its probability
  (binary classification).

### Features (101)

| Group | Count | Content |
| --- | ---: | --- |
| Province | 1 | Categorical |
| Weather on day *t* | 10 | Temperature, rain, humidity, wind, cloud, pressure |
| Location | 2 | Latitude, longitude |
| Calendar | 8 | Year, month, day, day of year; sine and cosine of month and day of year |
| Lags | 50 | The 10 weather variables at 1, 2, 3, 7 and 14 days |
| Rolling means | 30 | The 10 weather variables over the previous 3, 7 and 14 days, excluding day *t* |

Numeric features are median-imputed and standardised; the province is one-hot
encoded. Both steps are part of each saved pipeline.

### Models and evaluation

The data is split by time, so no model is evaluated on days that precede its
training data:

| Split | Years | Samples |
| --- | --- | ---: |
| Train | 2021–2023 | 26,660 |
| Validation | 2024 | 9,150 |
| Test | 2025 | 8,886 |

Three algorithms are compared for each target. The deployed model has the lowest
validation RMSE (temperature) or the highest validation F1-score (rain). The
reference baseline is persistence: tomorrow is the same as today.

## Results

Test set (2025). The deployed models are in **bold**.

### Temperature (°C)

| Model | Max MAE | Max RMSE | Max R² | Min MAE | Min RMSE | Min R² |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Persistence | 1.821 | 2.493 | 0.794 | 1.026 | 1.490 | 0.926 |
| Ridge Regression | 1.508 | 1.967 | 0.872 | **0.917** | **1.262** | **0.947** |
| Random Forest | 1.524 | 1.981 | 0.870 | 0.938 | 1.314 | 0.942 |
| Hist Gradient Boosting | **1.447** | **1.877** | **0.883** | 0.914 | 1.277 | 0.945 |

### Rain (at least 1 mm; 52.9% of test days)

| Model | Accuracy | Precision | Recall | F1 | ROC-AUC |
| --- | ---: | ---: | ---: | ---: | ---: |
| Persistence | 0.762 | 0.776 | 0.773 | 0.775 | — |
| Logistic Regression | 0.771 | 0.816 | 0.733 | 0.772 | 0.864 |
| Random Forest | 0.763 | 0.790 | 0.752 | 0.771 | 0.855 |
| Hist Gradient Boosting | **0.777** | **0.793** | **0.782** | **0.787** | **0.867** |

Compared with persistence, the deployed models reduce the mean absolute error by
about 21% for maximum temperature and 11% for minimum temperature. The gain for
rain occurrence is small (F1 0.787 against 0.775).

## Seven-day forecast

The 7-day view applies the next-day models recursively: each predicted day
becomes the input of the next one. Rainfall is set to 1 mm after a predicted
rainy day and to 0 mm otherwise, and the variables without a model keep their
last known value. It is a scenario; its accuracy has not been evaluated.

## Limitations

- There is no live weather feed. By default the input is taken from the same
  calendar day in the most recent year of the data; users can enter current
  conditions for the next-day forecast.
- The rain model predicts occurrence, not amount.
- The preprocessing and training code and the raw hourly data are not part of
  this repository.
- Results are estimates, not an official weather bulletin.

## API

Interactive documentation is served at `/docs`.

| Endpoint | Description |
| --- | --- |
| `GET /provinces` | Supported provinces |
| `GET /default-input?province=` | Default input for a province, with its reference date |
| `POST /predict/tomorrow` | Next-day forecast from eight weather values |
| `GET /predict/7days?province=` | Seven-day scenario |
| `GET /history?province=&start=&end=` | Daily records, summary and monthly means |
| `GET /models` | Evaluation metrics of all candidate models |

Inputs of `/predict/tomorrow` are validated against these ranges:

| Field | Range |
| --- | --- |
| `max_temp`, `min_temp` | -20 to 50 °C, with `min_temp` not above `max_temp` |
| `rain` | 0 to 1000 mm |
| `humidity`, `cloud` | 0 to 100 % |
| `wind` | 0 to 75 m/s |
| `pressure` | 500 to 1100 hPa |
| `mean_sea_level_pressure` | 900 to 1100 hPa |

The API returns 422 for out-of-range input, and when the two temperature models
give a minimum above the maximum; predictions are never swapped or clamped.
Browser origins must be listed in `WEATHER_CORS_ORIGINS` (comma separated, no
wildcard).

## Getting started

Requirements: Python 3.13 and Node.js.

On Windows, one script creates the virtual environment, installs the locked
packages, builds the web app and starts both servers:

```powershell
.\scripts\start.ps1
```

The web app is then at <http://127.0.0.1:4173> and the API documentation at
<http://127.0.0.1:8000/docs>. Use `-ApiPort` and `-WebPort` to change ports, and
`.\scripts\stop.ps1` to stop.

To run the parts separately:

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.lock
.\.venv\Scripts\python.exe -m uvicorn api:app --host 127.0.0.1 --port 8000
```

```powershell
.\.venv\Scripts\python.exe -m streamlit run app.py
```

The models were saved with scikit-learn 1.8.0; `requirements.lock` records the
tested environment. See [frontend/README.md](frontend/README.md) for web
development and deployment, and [mobile/README.md](mobile/README.md) for the
Android build.

## Testing

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

```powershell
cd frontend
npm run lint
npm test
npm run test:e2e
```

End-to-end tests need the API and web servers running.

## Technology

| Layer | Tools |
| --- | --- |
| Modelling | Python, pandas, NumPy, scikit-learn, joblib |
| Service | FastAPI |
| Web | React, TypeScript, Vite, Recharts |
| Android | Capacitor |
| Dashboard | Streamlit, Plotly |
| Testing | unittest, Vitest, Playwright, axe |

## Project structure

```text
weather_report/
├── api.py                 FastAPI application
├── app.py                 Streamlit dashboard
├── forecast_service.py    input validation and inference
├── lag_features.py        lag and rolling features for recursive forecasts
├── reporting.py           history and model reports
├── data/processed/        daily records and modelling table
├── models/                trained pipelines and evaluation results
├── frontend/              React web app
├── mobile/                Android app
├── scripts/               start and stop scripts
└── tests/                 Python tests
```
