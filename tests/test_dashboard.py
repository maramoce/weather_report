"""Streamlit smoke checks and a UI/API prediction parity check."""

import unittest
from pathlib import Path

from fastapi.testclient import TestClient
from streamlit.testing.v1 import AppTest

import api
from forecast_service import default_input, vietnam_today

# Absolute: newer Streamlit resolves relative paths against the test file.
APP = str(Path(__file__).resolve().parents[1] / "app.py")


class DashboardTests(unittest.TestCase):
    def test_every_page_renders(self):
        app = AppTest.from_file(APP, default_timeout=45).run()
        self.assertFalse(app.exception)
        for page in ("Predict Tomorrow", "7-Day Forecast", "Province Analysis", "Model Performance", "About Project"):
            with self.subTest(page=page):
                app.sidebar.radio[0].set_value(page).run(timeout=45)
                self.assertFalse(app.exception, [item.message for item in app.exception])
                self.assertFalse(app.error)

    def test_dashboard_matches_api_with_identical_input(self):
        app = AppTest.from_file(APP, default_timeout=45).run()
        app.sidebar.radio[0].set_value("Predict Tomorrow").run(timeout=45)
        self.assertFalse(app.exception)
        province = api.get_provinces()["provinces"][0]
        body = default_input(api.model_df, province, vietnam_today())
        response = TestClient(api.app).post("/predict/tomorrow", json=body)
        self.assertEqual(response.status_code, 200)
        expected = response.json()
        app.button[0].click().run(timeout=45)
        self.assertFalse(app.exception)
        metric = {item.label: item.value for item in app.metric}
        self.assertIn(f"{expected['max_temp']:.2f}", metric["Predicted max temperature"])
        self.assertIn(f"{expected['min_temp']:.2f}", metric["Predicted min temperature"])
        self.assertEqual(metric["Rain probability"], f"{expected['rain_probability']:.2f}%")


if __name__ == "__main__":
    unittest.main()
