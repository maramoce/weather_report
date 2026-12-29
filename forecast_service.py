"""Shared inference for the Streamlit dashboard and FastAPI adapter.

The packaged models predict the next day from a row describing the input day.
Historical observations are used as a seasonal reference, never as a claim
about the current weather. Multi-day forecasts are recursive scenarios.
"""

from datetime import date, datetime, timedelta
from math import isfinite
from pathlib import Path
from zoneinfo import ZoneInfo

import joblib
import numpy as np
import pandas as pd

from lag_features import HISTORY_DAYS, WEATHER_COLS, advance_history, get_history, recompute_lag_rolling_features


BASE_DIR = Path(__file__).resolve().parent
MODEL_DATA_PATH = BASE_DIR / "data/processed/weather_model_data.csv.gz"
DAILY_DATA_PATH = BASE_DIR / "data/processed/daily_weather.csv.gz"
MODEL_PATHS = (
    BASE_DIR / "models/max_temp_model.pkl",
    BASE_DIR / "models/min_temp_model.pkl",
    BASE_DIR / "models/rain_model.pkl",
)
RESULT_PATH = BASE_DIR / "models/model_results.pkl"
TARGET_COLS = {"target_max_next_day", "target_min_next_day", "target_rain_next_day", "will_rain_tomorrow"}
INPUT_TO_DATA = {
    "max_temp": "max", "min_temp": "min", "rain": "rain", "humidity": "humidi",
    "wind": "wind", "cloud": "cloud", "pressure": "pressure",
    "mean_sea_level_pressure": "mean_sea_level_pressure",
}


# Physical plausibility limits, well outside every value in the packaged data.
# Keep in step with `limits` in frontend/src/domain.ts.
INPUT_LIMITS = {
    "max_temp": (-20, 50), "min_temp": (-20, 50), "rain": (0, 1000), "humidity": (0, 100),
    "wind": (0, 75), "cloud": (0, 100), "pressure": (500, 1100),
    "mean_sea_level_pressure": (900, 1100),
}
INPUT_LABELS = {
    "max_temp": "Nhiệt độ cao nhất", "min_temp": "Nhiệt độ thấp nhất", "rain": "Lượng mưa",
    "humidity": "Độ ẩm", "wind": "Tốc độ gió", "cloud": "Độ che phủ mây",
    "pressure": "Áp suất", "mean_sea_level_pressure": "Áp suất mực biển",
}


class ForecastError(ValueError):
    """Invalid user input or unavailable historical context."""


class DataError(RuntimeError):
    """A packaged dataset or model does not meet the inference contract."""


def vietnam_now() -> datetime:
    return datetime.now(ZoneInfo("Asia/Ho_Chi_Minh"))


def vietnam_today() -> date:
    return vietnam_now().date()


def load_data():
    model_df = pd.read_csv(MODEL_DATA_PATH, parse_dates=["date"])
    daily_df = pd.read_csv(DAILY_DATA_PATH, parse_dates=["date"])
    return model_df, daily_df


def load_models():
    # Pickle can execute code. Load only the fixed, repository-owned artifacts.
    return tuple(joblib.load(path) for path in MODEL_PATHS)


def provinces(model_df):
    return sorted(model_df["province"].dropna().unique().tolist())


def reference_row(model_df, province: str, input_date: date):
    if province not in provinces(model_df):
        raise ForecastError(f"Không tìm thấy tỉnh: {province}")
    rows = model_df.loc[
        model_df["province"].eq(province)
        & model_df["date"].le(pd.Timestamp(input_date))
    ].sort_values("date")
    if rows.empty or rows["date"].isna().any() or rows.duplicated("date").any():
        raise DataError(f"Dữ liệu lịch sử của {province} không hợp lệ")
    month_day = rows.loc[(rows["date"].dt.month == input_date.month) & (rows["date"].dt.day == input_date.day)]
    if not month_day.empty:
        selected = month_day.iloc[-1]
    else:
        same_month = rows.loc[rows["date"].dt.month == input_date.month].copy()
        if same_month.empty:
            raise DataError(f"Không có dữ liệu cùng mùa cho {province}")
        same_month["day_distance"] = (same_month["date"].dt.day - input_date.day).abs()
        selected = same_month.sort_values(["day_distance", "date"], ascending=[True, False]).iloc[0]
    return selected.drop(labels="day_distance", errors="ignore").copy()


def default_input(model_df, province: str, input_date: date | None = None):
    input_date = input_date or vietnam_today()
    row = reference_row(model_df, province, input_date)
    return {
        "province": province,
        **{name: float(row[column]) for name, column in INPUT_TO_DATA.items()},
        "reference_date": row["date"].date().isoformat(),
        "input_date": input_date.isoformat(),
        "input_source": "historical_seasonal_reference",
    }


def validate_observation(observation):
    values = {}
    for name in INPUT_TO_DATA:
        if name not in observation or isinstance(observation[name], bool):
            raise ForecastError(f"Thiếu hoặc sai kiểu dữ liệu: {name}")
        try:
            value = float(observation[name])
        except (TypeError, ValueError) as exc:
            raise ForecastError(f"Giá trị không hợp lệ: {name}") from exc
        if not isfinite(value):
            raise ForecastError(f"Giá trị phải hữu hạn: {name}")
        values[name] = value
    for name, (low, high) in INPUT_LIMITS.items():
        if not low <= values[name] <= high:
            raise ForecastError(f"{INPUT_LABELS[name]} phải nằm trong khoảng {low} đến {high}")
    if values["min_temp"] > values["max_temp"]:
        raise ForecastError("Nhiệt độ tối thiểu không được cao hơn nhiệt độ tối đa")
    return values


def update_time_features(row, input_date: date):
    row = row.copy()
    day = pd.Timestamp(input_date)
    row["date"] = day
    row["year"], row["month"], row["day"], row["dayofyear"] = day.year, day.month, day.day, day.dayofyear
    row["month_sin"] = np.sin(2 * np.pi * day.month / 12)
    row["month_cos"] = np.cos(2 * np.pi * day.month / 12)
    row["dayofyear_sin"] = np.sin(2 * np.pi * day.dayofyear / 365)
    row["dayofyear_cos"] = np.cos(2 * np.pi * day.dayofyear / 365)
    return row


def prepare_input(model_df, province, observation=None, input_date=None):
    input_date = input_date or vietnam_today()
    original = reference_row(model_df, province, input_date)
    reference_date = original["date"].date()
    if observation is None:
        observation = default_input(model_df, province, input_date)
    values = validate_observation(observation)
    row = update_time_features(original, input_date)
    for name, column in INPUT_TO_DATA.items():
        row[column] = values[name]
    row["temp_mean"] = (values["max_temp"] + values["min_temp"]) / 2
    row["temp_range"] = values["max_temp"] - values["min_temp"]
    history = get_history(model_df, province, pd.Timestamp(reference_date))
    if len(history) < HISTORY_DAYS or history[WEATHER_COLS].isna().any().any():
        raise DataError(f"Thiếu {HISTORY_DAYS} ngày lịch sử hợp lệ cho {province}")
    history_dates = model_df.loc[
        model_df["province"].eq(province) & model_df["date"].lt(pd.Timestamp(reference_date)), "date"
    ].sort_values().tail(HISTORY_DAYS)
    expected_dates = pd.date_range(end=pd.Timestamp(reference_date) - timedelta(days=1), periods=HISTORY_DAYS)
    if not history_dates.reset_index(drop=True).equals(pd.Series(expected_dates)):
        raise DataError(f"Dữ liệu lịch sử của {province} không liên tục theo ngày")
    return row, history, reference_date


def model_input(row, model):
    names = list(getattr(model, "feature_names_in_", []))
    if not names:
        raise DataError("Mô hình không có metadata thứ tự đặc trưng")
    missing = set(names) - set(row.index)
    if missing:
        raise DataError(f"Thiếu đặc trưng mô hình: {', '.join(sorted(missing))}")
    if any(name in TARGET_COLS or name == "date" for name in names):
        raise DataError("Schema mô hình chứa cột mục tiêu hoặc ngày thô")
    X = row[names].to_frame().T
    if X.isna().any().any():
        raise DataError("Đặc trưng mô hình chứa giá trị trống")
    for name in names:
        if name != "province":
            try:
                finite = isfinite(float(row[name]))
            except (TypeError, ValueError) as exc:
                raise DataError(f"Đặc trưng mô hình không phải số: {name}") from exc
            if not finite:
                raise DataError(f"Đặc trưng mô hình không hữu hạn: {name}")
    return X


def predict_one_day(row, models):
    max_model, min_model, rain_model = models
    maximum = float(max_model.predict(model_input(row, max_model))[0])
    minimum = float(min_model.predict(model_input(row, min_model))[0])
    rain = bool(rain_model.predict(model_input(row, rain_model))[0])
    probability = float(rain_model.predict_proba(model_input(row, rain_model))[0][1])
    if not all(isfinite(value) for value in (maximum, minimum, probability)):
        raise DataError("Mô hình trả về giá trị không hữu hạn")
    if not 0 <= probability <= 1:
        raise DataError("Mô hình trả về xác suất ngoài khoảng 0–1")
    if maximum < minimum:
        # Never swap or clamp: that would present numbers the models did not produce.
        raise ForecastError(
            "Mô hình cho nhiệt độ thấp nhất cao hơn cao nhất với đầu vào này nên không có "
            "dự báo đáng tin cậy. Hãy điều chỉnh đầu vào gần với điều kiện thực tế hơn."
        )
    return maximum, minimum, rain, probability


def forecast_tomorrow(model_df, models, province, observation=None, input_date=None):
    input_date = input_date or vietnam_today()
    source = "historical_seasonal_reference" if observation is None else observation.get("input_source", "user_supplied")
    if source == "historical_seasonal_reference" and observation is not None:
        defaults = default_input(model_df, province, input_date)
        if any(observation.get(name) != defaults[name] for name in INPUT_TO_DATA):
            raise ForecastError(
                "Đầu vào không còn khớp dữ liệu lịch sử của hôm nay. Tải lại trang rồi thử lại."
            )
    row, _, reference_date = prepare_input(model_df, province, observation, input_date)
    maximum, minimum, rain, probability = predict_one_day(row, models)
    return {
        "province": province, "date": (input_date + timedelta(days=1)).isoformat(),
        "max_temp": round(maximum, 2), "min_temp": round(minimum, 2),
        "will_rain": rain, "rain_probability": round(probability * 100, 2),
        "input_date": input_date.isoformat(), "reference_date": reference_date.isoformat(),
        "input_source": source,
    }


def forecast_7_days(model_df, models, province, input_date=None):
    input_date = input_date or vietnam_today()
    row, history, reference_date = prepare_input(model_df, province, input_date=input_date)
    results = []
    for offset in range(1, 8):
        maximum, minimum, rain, probability = predict_one_day(row, models)
        results.append({
            "date": (input_date + timedelta(days=offset)).isoformat(),
            "max_temp": round(maximum, 2), "min_temp": round(minimum, 2),
            "will_rain": rain, "rain_probability": round(probability * 100, 2),
        })
        history = advance_history(history, row)
        row = row.copy()
        row["max"], row["min"] = maximum, minimum
        row["temp_mean"], row["temp_range"] = (maximum + minimum) / 2, maximum - minimum
        # The classifier predicts occurrence, not rainfall amount. This 1 mm
        # scenario assumption is solely an input to subsequent recursive days.
        row["rain"] = 1.0 if rain else 0.0
        row = update_time_features(row, input_date + timedelta(days=offset))
        row = recompute_lag_rolling_features(row, history)
    return {
        "province": province, "forecast": results, "input_date": input_date.isoformat(),
        "reference_date": reference_date.isoformat(),
        "input_source": "historical_seasonal_reference",
        "method_note": "Dự báo lặp; ngày có mưa dùng giả định 1 mm cho đầu vào ngày kế tiếp, không phải lượng mưa dự báo.",
    }
