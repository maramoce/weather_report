"""Read-only presentation of packaged historical observations and model results."""
from datetime import date
import json
from functools import lru_cache

import joblib
import pandas as pd
from fastapi import HTTPException

from forecast_service import RESULT_PATH

UNITS = {"max": "°C", "min": "°C", "rain": "mm", "humidi": "%", "wind": "m/s", "cloud": "%", "pressure": "hPa"}


def history_report(daily_df, province: str, start: date | None, end: date | None):
    rows = daily_df.loc[daily_df.province.eq(province)].sort_values("date").copy()
    if rows.empty:
        raise HTTPException(404, "Không tìm thấy tỉnh")
    available = {"start": rows.date.min().date().isoformat(), "end": rows.date.max().date().isoformat()}
    start = start or rows.date.min().date()
    end = end or rows.date.max().date()
    if start > end:
        raise HTTPException(422, "Ngày bắt đầu không được sau ngày kết thúc")
    rows = rows.loc[rows.date.between(pd.Timestamp(start), pd.Timestamp(end))]
    columns = ["date", *UNITS]
    observations = rows[columns].copy()
    observations["date"] = observations.date.dt.strftime("%Y-%m-%d")
    summary = None if rows.empty else {
        "count": len(rows), "max_mean": float(rows["max"].mean()), "min_mean": float(rows["min"].mean()),
        "rain_total": float(rows.rain.sum()), "humidity_mean": float(rows.humidi.mean()),
    }
    monthly = rows.assign(month=rows.date.dt.month).groupby("month")[list(UNITS)].mean().reset_index()
    return {"province": province, "source": "historical_observations", "available": available,
            "start": start.isoformat(), "end": end.isoformat(), "units": UNITS,
            "summary": summary, "observations": observations.to_dict("records"),
            "monthly": monthly.to_dict("records"),
            "units_note": "Đơn vị theo quy ước README và dữ liệu đã xử lý; nguồn dữ liệu gốc chưa được xác nhận."}


@lru_cache(maxsize=1)
def model_report():
    # Fixed tracked path only; never accepts a user-supplied pickle.
    package = joblib.load(RESULT_PATH)
    records = json.loads(package["results"].to_json(orient="records"))
    return {"source": "packaged_evaluation_artifact", "best_models": package["best_models"], "results": records,
            "split_note": "README mô tả train 2021–2023, validation 2024, test 2025. Thiếu pipeline để tái tạo.",
            "provenance_note": "Nguồn dữ liệu, giấy phép mã nguồn và quyền phân phối mô hình chưa được xác nhận."}
