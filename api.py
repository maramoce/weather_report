"""FastAPI adapter for the shared Weather Report inference service."""

import os
from datetime import date
from functools import lru_cache
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from pydantic import BaseModel
from reporting import history_report, model_report

from forecast_service import (
    DataError, ForecastError, default_input, forecast_7_days, forecast_tomorrow,
    load_data, load_models, provinces, vietnam_today,
)


app = FastAPI(title="Weather Forecast API", description="Dự báo thời tiết miền Bắc Việt Nam bằng ML", version="1.1.0")

# Native clients do not need CORS. Browser origins must be explicitly allowed.
allowed_origins = [value.strip() for value in os.getenv("WEATHER_CORS_ORIGINS", "").split(",") if value.strip()]
if "*" in allowed_origins:
    raise RuntimeError("WEATHER_CORS_ORIGINS không chấp nhận wildcard")
if allowed_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )

app.add_middleware(GZipMiddleware, minimum_size=1000, compresslevel=4)

model_df, daily_df = load_data()
models = load_models()


# A 7-day forecast depends only on the province, the date and the loaded models,
# and data is read once at start-up, so repeating the work cannot change the result.
@lru_cache(maxsize=64)
def _week(province: str, day: date, loaded_models: tuple):
    return forecast_7_days(model_df, loaded_models, province, day)


class TodayInput(BaseModel):
    province: str
    max_temp: float
    min_temp: float
    rain: float
    humidity: float
    wind: float
    cloud: float
    pressure: float
    mean_sea_level_pressure: float
    input_source: Literal["historical_seasonal_reference", "user_supplied"] = "user_supplied"


def _check_province(province: str):
    if province not in provinces(model_df):
        raise HTTPException(status_code=404, detail=f"Không tìm thấy tỉnh: {province}")


def _run(callback):
    try:
        return callback()
    except ForecastError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except DataError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/")
def root():
    return {"message": "Weather Forecast API đang chạy!"}


@app.get("/provinces")
def get_provinces():
    return {"provinces": provinces(model_df)}


@app.get("/default-input")
def get_default_input(province: str):
    _check_province(province)
    return _run(lambda: default_input(model_df, province))


@app.post("/predict/tomorrow")
def predict_tomorrow(body: TodayInput):
    _check_province(body.province)
    return _run(lambda: forecast_tomorrow(model_df, models, body.province, body.model_dump()))


@app.get("/predict/7days")
def predict_7_days(province: str):
    _check_province(province)
    return _run(lambda: _week(province, vietnam_today(), models))


@app.get("/history")
def get_history_report(province: str, start: date | None = None, end: date | None = None):
    _check_province(province)
    return history_report(daily_df, province, start, end)


@app.get("/models")
def get_models_report():
    return model_report()
