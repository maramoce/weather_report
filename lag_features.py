"""
Đặc trưng lag và rolling cho dự báo nhiều ngày, dùng chung cho app.py và api.py.

Định nghĩa khớp với dữ liệu train (weather_model_data.csv.gz):
- {col}_lag{k}     : giá trị của k ngày trước
- {col}_rolling{w} : trung bình w ngày liền trước, không tính ngày hiện tại
"""

import pandas as pd

WEATHER_COLS = [
    "max", "min", "temp_mean", "temp_range",
    "wind", "rain", "humidi", "cloud", "pressure", "mean_sea_level_pressure",
]

LAGS = [1, 2, 3, 7, 14]
WINDOWS = [3, 7, 14]
HISTORY_DAYS = max(LAGS + WINDOWS)


def get_history(df, province, reference_date):
    """Lấy các ngày liền trước ngày tham chiếu của một tỉnh, cũ nhất đứng đầu."""
    past = df[(df["province"] == province) & (df["date"] < reference_date)]
    return past.sort_values("date")[WEATHER_COLS].tail(HISTORY_DAYS)


def advance_history(history, row):
    """Đưa ngày trong row vào lịch sử và bỏ ngày cũ nhất."""
    day = pd.DataFrame([row[WEATHER_COLS].to_dict()])
    return pd.concat([history, day], ignore_index=True).tail(HISTORY_DAYS)


def recompute_lag_rolling_features(row, history):
    """Tính lại lag và rolling của row từ các ngày đứng trước nó."""
    row = row.copy()

    for col in WEATHER_COLS:
        values = history[col].astype(float)

        for lag in LAGS:
            name = f"{col}_lag{lag}"
            if name in row.index:
                row[name] = values.iloc[-lag]

        for window in WINDOWS:
            name = f"{col}_rolling{window}"
            if name in row.index:
                row[name] = values.iloc[-window:].mean()

    return row
