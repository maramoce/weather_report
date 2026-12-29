# Weather Forecast ML App

A machine learning weather forecasting project for Northern Vietnam.

This project predicts next-day maximum temperature, minimum temperature, and rainfall probability using historical weather data. It runs as a React web app and as an Android app that shares its forecasting screens, both backed by a FastAPI service. A Streamlit dashboard is kept for internal analysis.

## Demo

Web app:

```text
https://weather-report-mienbac.vercel.app
```

Android APK (version 1.1.1, Android 8.0 or later):

```text
https://github.com/maramoce/weather_report/releases/tag/v1.1.1
```

- The hosted API sleeps when idle, so the first screen can take about a minute to
  load.
- The interface is in Vietnamese. Results are model estimates, not an official
  weather bulletin.
- Android: the app needs a network connection. Uninstall version 1.0.0 first,
  because the two builds are signed with different keys.

| Screen | Web | Android |
| --- | --- | --- |
| Overview, tomorrow, 7 days, province analysis | yes | yes |
| Model comparison, about | yes | no |

Repository:

```text
https://github.com/maramoce/weather_report
```

## Main Features

- Predict next-day maximum temperature
- Predict next-day minimum temperature
- Predict rainfall probability
- Support weather prediction by province
- Use trained machine learning models for prediction
- Web app (React) for desktop and mobile browsers
- Android APK for forecasting, built from the same interface
- Include a Python-based app/API for model testing and deployment

## Dataset

The project uses historical weather data from Northern Vietnam.

The original data is hourly weather data. It is processed into daily province-level weather records before training the models.

The packaged data covers 2021-01-01 to 2025-12-31 for 24 provinces. Ha Noi only
covers 2022-01-01 to 2025-05-31.

Main weather features include:

- Maximum temperature
- Minimum temperature
- Average temperature
- Rainfall
- Humidity
- Wind speed
- Cloud cover
- Surface pressure
- Mean sea level pressure

## Data Preprocessing

The preprocessing pipeline includes:

- Cleaning column names and data types
- Converting hourly weather data into daily records
- Converting temperature, rainfall, pressure, and cloud cover units
- Calculating wind speed from wind components
- Calculating humidity from temperature and dewpoint temperature
- Handling missing values
- Creating time-based features
- Creating lag features
- Creating rolling average features
- Creating next-day prediction targets

## Feature Engineering

The project creates additional features to improve model performance.

Time features:

- year
- month
- day
- dayofyear

Seasonal features:

- month_sin
- month_cos
- dayofyear_sin
- dayofyear_cos

Lag features:

- temperature_lag1
- temperature_lag3
- rain_lag1
- humidity_lag7
- pressure_lag14

Rolling features:

- temperature_rolling3
- temperature_rolling7
- rain_rolling7
- humidity_rolling14

## Machine Learning Models

The project includes both regression and classification tasks.

Temperature prediction:

- Ridge Regression
- Random Forest Regressor
- Hist Gradient Boosting Regressor

Rainfall prediction:

- Logistic Regression
- Random Forest Classifier
- Hist Gradient Boosting Classifier

Best selected models:

```text
Max temperature: Hist Gradient Boosting Regressor
Min temperature: Ridge Regression
Rain prediction: Hist Gradient Boosting Classifier
```

## Model Evaluation

The dataset is split by time to reduce data leakage.

```text
Train: 2021 - 2023
Validation: 2024
Test: 2025
```

Regression metrics:

- MAE
- RMSE
- R2 Score

Classification metrics:

- Accuracy
- Precision
- Recall
- F1-score
- ROC-AUC

## Tech Stack

- Python
- pandas
- numpy
- scikit-learn
- joblib
- FastAPI
- Streamlit
- Plotly
- React, TypeScript, Vite
- Capacitor (Android)

## Project Structure

```text
weather_report/
├── api.py                 FastAPI adapter
├── app.py                 Streamlit dashboard
├── forecast_service.py    shared inference and validation
├── lag_features.py        lag/rolling features for recursive forecasts
├── reporting.py           history and model reports
├── frontend/              React + TypeScript + Vite web app
├── mobile/                Android app (Capacitor) built from frontend/
├── scripts/               start.ps1 and stop.ps1
├── tests/                 Python tests
├── data/processed/        daily_weather.csv.gz, weather_model_data.csv.gz
└── models/                trained model artifacts
```

## Key Learning Outcomes

Through this project, I practiced:

- Processing hourly weather data
- Building daily weather features
- Creating lag and rolling features for time-series prediction
- Training regression and classification models
- Evaluating models with suitable metrics
- Saving and loading machine learning models
- Building a demo application around trained models
- Packaging the final product as an Android APK

## Future Improvements

Possible improvements:

- Add real-time weather API input
- Sign the Android app with a release key
- Keep the hosted API awake, or show results offline
- Add more provinces and longer historical data
- Add feature importance visualization
- Improve the 7-day forecasting method
- Add model explainability

## Quick start on Windows

Needs Python 3.13 and Node.js. The first run creates `.venv`, installs the locked
packages, builds the web app and starts both servers on 127.0.0.1:

```powershell
.\scripts\start.ps1
```

Open http://127.0.0.1:4173 (API documentation: http://127.0.0.1:8000/docs). If a
port is taken, pick others with `.\scripts\start.ps1 -ApiPort 8780 -WebPort 4180`.
`-NoBuild` reuses the existing build; only use it with the same `-ApiPort`,
because the API address is baked into the build. Stop with:

```powershell
.\scripts\stop.ps1
```

Server logs are in `.tmp/run/`.

## Local development (NV02)

Use Python 3.13. The saved estimators were serialized with scikit-learn 1.8.0;
`requirements.txt` pins the direct packages and `requirements.lock` records the
complete tested environment. On Windows:

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.lock
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe -m uvicorn api:app --host 127.0.0.1 --port 8000
```

In a separate terminal, start the dashboard:

```powershell
.\.venv\Scripts\python.exe -m streamlit run app.py
```

If creating the venv reports an `ensurepip` error, the system Python's pip can
bootstrap pip into the existing venv with
`py -3.13 -m pip --python .venv install pip==26.2.2`.

`forecast_service.py` owns reference selection, validation, feature ordering and
inference. `lag_features.py` updates the original lag/rolling feature definitions
for recursive predictions. `api.py` and `app.py` are adapters of this service.
The API exposes `/provinces`, `/default-input`, `/predict/tomorrow` and
`/predict/7days`; interactive documentation is available at `/docs`.

### Meaning and limits of a forecast

No live weather API is connected. The default input is a **historical seasonal
reference**, identified by `reference_date` and `input_source` in API responses.
It is not an observation of today's weather. A user can enter today's conditions
for the next-day prediction. Passing `/default-input` unchanged to
`/predict/tomorrow` preserves its historical source label; edited values must
use `input_source: "user_supplied"`. Dates are based on the
`Asia/Ho_Chi_Minh` timezone.

The 7-day output is a recursive scenario, not a validated 7-day forecast. The
rain classifier predicts occurrence and probability, not rainfall quantity; when
it predicts rain, subsequent steps assume 1 mm solely to construct the next
input row. The package has no training/evaluation pipeline with which to
produce credible multi-day accuracy metrics. The existing model result artifact
contains historical train/validation/test metrics; NV02 did not retrain or
re-evaluate the models.

Accepted input ranges are the same in the API and the web form; anything outside
them returns 422:

| Field | Range |
| --- | --- |
| `max_temp`, `min_temp` | -20 to 50 °C, and `min_temp` not above `max_temp` |
| `rain` | 0 to 1000 mm |
| `humidity`, `cloud` | 0 to 100 % |
| `wind` | 0 to 75 m/s |
| `pressure` | 500 to 1100 hPa |
| `mean_sea_level_pressure` | 900 to 1100 hPa |

A request also returns 422 if the two temperature models disagree and the
predicted minimum comes out above the maximum. The values are never swapped or
clamped.

The API keeps the 7-day result per province and day in memory and compresses
large responses. Restart it after replacing data or model files.

Native API clients do not need browser CORS. To permit a browser frontend,
set `WEATHER_CORS_ORIGINS` to a comma-separated list of exact origins, for
example `http://localhost:3000`. The API rejects a wildcard origin.

### Provenance and publication

The processed CSV and pickle artifacts are tracked in this repository, but
their upstream data provider, acquisition terms, training code, and artifact
provenance are not documented here. The checkout contains no `LICENSE` file
and the README does not grant a code, data, or model license. Confirm ownership
and distribution rights with the repository/data owner before republishing the
code, bundled datasets, models, or APK. A public GitHub repository alone does
not establish those rights.


## Web frontend (NV04)

React + TypeScript + Vite đã có trong `frontend/`, dùng FastAPI thật cho cả
25 tỉnh. Streamlit tiếp tục phục vụ phân tích nội bộ. Xem
[frontend/README.md](frontend/README.md) để chạy backend, frontend và kiểm thử,
app Android ở [mobile/README.md](mobile/README.md).

API bổ sung: `GET /history?province=...&start=YYYY-MM-DD&end=YYYY-MM-DD`
trả quan trắc ngày, thống kê và trung bình theo tháng trong khoảng lọc;
`GET /models` trả chỉ số có sẵn từ artifact (NaN được biểu diễn bằng null).
Các endpoint NV02 giữ nguyên. Tham số ngày sai hoặc khoảng ngày đảo ngược
trả 422; khoảng không có dữ liệu trả 200 với danh sách rỗng và summary null.
