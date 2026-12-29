"""Contract and regression checks for the packaged data, models, API and UI."""

import math
import unittest
from datetime import date, timedelta

import pandas as pd
from fastapi.testclient import TestClient
from unittest.mock import patch

import api
from forecast_service import (
    DataError, ForecastError, default_input, forecast_7_days, forecast_tomorrow,
    load_data, load_models, model_input, predict_one_day, prepare_input, provinces,
    validate_observation, BASE_DIR, INPUT_LIMITS, INPUT_TO_DATA,
)


def fake_models(maximum, minimum, probability):
    """Stand-ins with the real feature schema and chosen outputs."""
    names = load_models()[0].feature_names_in_

    class Model:
        feature_names_in_ = names

        def __init__(self, value):
            self.value = value

        def predict(self, _):
            return [self.value]

        def predict_proba(self, _):
            return [[1 - probability, probability]]

    return Model(maximum), Model(minimum), Model(False)


class ForecastTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.model_df, cls.daily_df = load_data()
        cls.models = load_models()
        cls.client = TestClient(api.app)
        cls.province = provinces(cls.model_df)[0]
        cls.today = date(2026, 12, 29)

    def test_all_25_provinces_have_reference_and_history(self):
        names = provinces(self.model_df)
        self.assertEqual(len(names), 25)
        for province in names:
            with self.subTest(province=province):
                row, history, reference_date = prepare_input(self.model_df, province, input_date=self.today)
                self.assertEqual(len(history), 14)
                self.assertLess(reference_date, self.today)
                self.assertFalse(row.isna().any())
                self.assertEqual(default_input(self.model_df, province, self.today)["input_source"], "historical_seasonal_reference")

    def test_model_load_and_feature_order(self):
        expected = [name for name in self.model_df if name not in {
            "date", "target_max_next_day", "target_min_next_day", "target_rain_next_day", "will_rain_tomorrow",
        }]
        row, _, _ = prepare_input(self.model_df, self.province, input_date=self.today)
        for model in self.models:
            with self.subTest(model=type(model).__name__):
                self.assertEqual(list(model.feature_names_in_), expected)
                self.assertEqual(list(model_input(row, model)), expected)

    def test_lag_and_rolling_match_packaged_history(self):
        for province in provinces(self.model_df):
            rows = self.model_df.loc[self.model_df.province.eq(province)].sort_values("date").reset_index(drop=True)
            sample = rows.iloc[30]
            with self.subTest(province=province):
                self.assertAlmostEqual(sample["max_lag1"], rows.iloc[29]["max"])
                self.assertAlmostEqual(sample["rain_lag14"], rows.iloc[16]["rain"])
                self.assertAlmostEqual(sample["humidi_rolling3"], rows.iloc[27:30]["humidi"].mean())

    def test_tomorrow_and_7days(self):
        tomorrow = forecast_tomorrow(self.model_df, self.models, self.province, input_date=self.today)
        week = forecast_7_days(self.model_df, self.models, self.province, input_date=self.today)
        self.assertEqual(len(week["forecast"]), 7)
        self.assertEqual(week["forecast"][0], {key: tomorrow[key] for key in week["forecast"][0]})
        for offset, item in enumerate(week["forecast"], 1):
            self.assertEqual(item["date"], (self.today + timedelta(days=offset)).isoformat())
            self.assertTrue(0 <= item["rain_probability"] <= 100)
            self.assertTrue(math.isfinite(item["max_temp"]))

    def test_api_service_same_observation(self):
        defaults = default_input(self.model_df, self.province, self.today)
        expected = forecast_tomorrow(self.model_df, self.models, self.province, defaults, self.today)
        with patch("forecast_service.vietnam_today", return_value=self.today), patch(
            "api.vietnam_today", return_value=self.today
        ):
            response = self.client.post("/predict/tomorrow", json=defaults)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), expected)
            week = self.client.get("/predict/7days", params={"province": self.province})
            self.assertEqual(week.status_code, 200)
            self.assertEqual(week.json(), forecast_7_days(self.model_df, self.models, self.province, self.today))
        self.assertEqual(defaults["reference_date"], expected["reference_date"])

    def test_api_validation_and_provinces(self):
        self.assertEqual(len(self.client.get("/provinces").json()["provinces"]), 25)
        self.assertNotIn("*", api.allowed_origins)
        self.assertEqual(self.client.get("/default-input", params={"province": "not-a-province"}).status_code, 404)
        self.assertEqual(self.client.post("/predict/tomorrow", json={}).status_code, 422)
        body = self.client.get("/default-input", params={"province": self.province}).json()
        for change in ({"rain": -1}, {"humidity": 101}, {"cloud": -1}, {"min_temp": body["max_temp"] + 1}, {"pressure": 0}):
            with self.subTest(change=change):
                self.assertEqual(self.client.post("/predict/tomorrow", json={**body, **change}).status_code, 422)
        self.assertEqual(self.client.post("/predict/tomorrow", json={**body, "rain": body["rain"] + 1}).status_code, 422)
        for value in (float("nan"), float("inf"), float("-inf")):
            with self.subTest(value=value):
                with self.assertRaises(ForecastError):
                    validate_observation({**body, "rain": value})
                self.assertEqual(self.client.post("/predict/tomorrow", json={**body, "rain": str(value)}).status_code, 422)

    def test_month_end_year_end_and_leap_day(self):
        for input_date, expected in [
            (date(2024, 2, 28), "2024-02-29"),
            (date(2025, 1, 31), "2025-02-01"),
            (date(2026, 12, 31), "2027-01-01"),
        ]:
            with self.subTest(input_date=input_date):
                result = forecast_tomorrow(self.model_df, self.models, self.province, input_date=input_date)
                self.assertEqual(result["date"], expected)
                self.assertLessEqual(result["reference_date"], input_date.isoformat())

    def test_missing_history_and_schema_errors(self):
        short = self.model_df.loc[self.model_df.province.eq(self.province)].head(5)
        with self.assertRaises(DataError):
            prepare_input(short, self.province, input_date=self.today)
        reference_date = default_input(self.model_df, self.province, self.today)["reference_date"]
        missing_day = pd.Timestamp(reference_date) - timedelta(days=3)
        gap = self.model_df.loc[~(self.model_df.province.eq(self.province) & self.model_df.date.eq(missing_day))]
        with self.assertRaises(DataError):
            prepare_input(gap, self.province, input_date=self.today)
        row, _, _ = prepare_input(self.model_df, self.province, input_date=self.today)
        with self.assertRaises(DataError):
            model_input(row.drop("max_lag1"), self.models[0])

    def test_implausible_inputs_are_rejected_not_extrapolated(self):
        body = default_input(self.model_df, self.province, self.today)
        body["input_source"] = "user_supplied"
        for change in ({"max_temp": 1e9}, {"max_temp": 1e308, "min_temp": 1e308}, {"min_temp": -21},
                       {"rain": 1001}, {"wind": 76}, {"pressure": 1}, {"mean_sea_level_pressure": 5000}):
            with self.subTest(change=change):
                response = self.client.post("/predict/tomorrow", json={**body, **change})
                self.assertEqual(response.status_code, 422)

    def test_packaged_data_is_inside_input_limits(self):
        for name, column in INPUT_TO_DATA.items():
            low, high = INPUT_LIMITS[name]
            with self.subTest(name=name):
                self.assertGreaterEqual(self.daily_df[column].min(), low)
                self.assertLessEqual(self.daily_df[column].max(), high)

    def test_frontend_uses_the_same_input_limits(self):
        source = (BASE_DIR / "frontend/src/domain.ts").read_text(encoding="utf-8")
        for name, (low, high) in INPUT_LIMITS.items():
            with self.subTest(name=name):
                self.assertRegex(source, rf"\b{name}: \[{low}, {high}\]")

    def test_inverted_temperatures_and_bad_probability_are_refused(self):
        row, _, _ = prepare_input(self.model_df, self.province, input_date=self.today)
        for models, error in (
            (fake_models(10.0, 20.0, 0.5), ForecastError),
            (fake_models(30.0, 20.0, 1.5), DataError),
            (fake_models(30.0, 20.0, -0.1), DataError),
            (fake_models(float("nan"), 20.0, 0.5), DataError),
        ):
            with self.assertRaises(error):
                predict_one_day(row, models)
        with patch.object(api, "models", fake_models(10.0, 20.0, 0.5)):
            response = self.client.get("/predict/7days", params={"province": self.province})
        self.assertEqual(response.status_code, 422)
        self.assertIn("thấp nhất cao hơn cao nhất", response.json()["detail"])

    def test_repeated_week_requests_reuse_the_result_per_day(self):
        api._week.cache_clear()
        params = {"province": self.province}
        with patch("api.vietnam_today", return_value=self.today):
            first = self.client.get("/predict/7days", params=params).json()
            second = self.client.get("/predict/7days", params=params).json()
        with patch("api.vietnam_today", return_value=self.today + timedelta(days=1)):
            next_day = self.client.get("/predict/7days", params=params).json()
        self.assertEqual(first, second)
        self.assertNotEqual(first["input_date"], next_day["input_date"])
        self.assertEqual((api._week.cache_info().hits, api._week.cache_info().misses), (1, 2))
        self.assertEqual(first, forecast_7_days(self.model_df, self.models, self.province, self.today))

    def test_large_responses_are_compressed(self):
        response = self.client.get("/history", params={"province": self.province}, headers={"Accept-Encoding": "gzip"})
        self.assertEqual(response.headers.get("content-encoding"), "gzip")

    def test_daily_data_month_is_derived_for_analysis(self):
        self.assertNotIn("month", self.daily_df.columns)
        days = self.daily_df.loc[self.daily_df.province.eq(self.province)].copy()
        days["month"] = days["date"].dt.month
        self.assertEqual(len(days.groupby("month").mean(numeric_only=True)), 12)


if __name__ == "__main__":
    unittest.main()
