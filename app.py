import joblib
import pandas as pd
import plotly.express as px
import streamlit as st

from forecast_service import (
    RESULT_PATH,
    DataError, ForecastError, default_input, forecast_7_days, forecast_tomorrow,
    load_data, load_models as load_artifact_models, vietnam_now,
)


@st.cache_data
def load_weather_data():
    return load_data()


@st.cache_resource
def load_models():
    return load_artifact_models()


@st.cache_data
def load_model_results():
    if not RESULT_PATH.exists():
        return None
    result_package = joblib.load(RESULT_PATH)
    if isinstance(result_package, dict) and "results" in result_package:
        return result_package
    return None


def format_date(value):
    return pd.to_datetime(value).strftime("%d/%m/%Y")


def show_plot(fig):
    st.plotly_chart(
        fig,
        width="stretch",
        config={"displayModeBar": False},
    )


def inject_css():
    st.markdown(
        """
        <style>
        .main {
            background-color: #f7f9fc;
        }

        .hero {
            padding: 24px 28px;
            border-radius: 12px;
            background: #15568c;
            color: white;
            margin-bottom: 24px;
        }

        .hero h1 {
            font-size: 32px;
            margin-bottom: 6px;
        }

        .hero p {
            font-size: 16px;
            margin-bottom: 8px;
            opacity: 0.95;
        }

        .date-pill {
            display: inline-block;
            padding: 8px 12px;
            border-radius: 10px;
            background: rgba(255,255,255,0.16);
            font-size: 14px;
            margin-top: 4px;
        }

        .section-title {
            font-size: 25px;
            font-weight: 700;
            color: #111827;
            margin-top: 10px;
            margin-bottom: 6px;
        }

        .section-note {
            font-size: 15px;
            color: #4b5563;
            margin-bottom: 18px;
        }

        div[data-testid="metric-container"] {
            background: white;
            border: 1px solid #e5e7eb;
            border-radius: 16px;
            padding: 14px;
            box-shadow: 0 4px 14px rgba(0,0,0,0.04);
        }
        </style>
        """,
        unsafe_allow_html=True,
    )


def render_header():
    now = vietnam_now()

    st.markdown(
        f"""
        <div class="hero">
            <h1>Weather Forecasting ML App</h1>
            <p>Machine learning dashboard for Northern Vietnam weather forecasting.</p>
            <div class="date-pill">
                Today: {now.strftime("%d/%m/%Y")} | Current time: {now.strftime("%H:%M")}
            </div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def show_overview(model_df, daily_df):
    st.markdown('<div class="section-title">Dataset Overview</div>', unsafe_allow_html=True)
    st.markdown(
        '<div class="section-note">Overview of the processed weather dataset used for model training.</div>',
        unsafe_allow_html=True,
    )

    col1, col2, col3, col4 = st.columns(4)

    with col1:
        st.metric("Model rows", f"{len(model_df):,}")

    with col2:
        st.metric("Daily rows", f"{len(daily_df):,}")

    with col3:
        st.metric("Provinces", model_df["province"].nunique())

    with col4:
        st.metric(
            "Date range",
            f"{model_df['date'].dt.year.min()} - {model_df['date'].dt.year.max()}",
        )

    st.subheader("Sample model-ready data")
    st.dataframe(model_df.head(20), width="stretch")

    left, right = st.columns(2)

    with left:
        temp_by_province = (
            daily_df.groupby("province")[["max", "min"]]
            .mean()
            .reset_index()
            .sort_values("max", ascending=False)
        )

        fig = px.bar(
            temp_by_province,
            x="province",
            y=["max", "min"],
            barmode="group",
            title="Average Temperature by Province",
        )
        show_plot(fig)

    with right:
        rain_by_province = (
            daily_df.groupby("province")["rain"]
            .mean()
            .reset_index()
            .sort_values("rain", ascending=False)
        )

        fig = px.bar(
            rain_by_province,
            x="province",
            y="rain",
            title="Average Rainfall by Province",
        )
        show_plot(fig)



def show_predict_tomorrow(model_df, max_model, min_model, rain_model):
    st.markdown('<div class="section-title">Predict Tomorrow</div>', unsafe_allow_html=True)
    st.markdown('<div class="section-note">Predict next-day maximum temperature, minimum temperature, and rainfall probability.</div>', unsafe_allow_html=True)
    selected_province = st.selectbox("Select province", sorted(model_df["province"].unique()))
    today = vietnam_now().date()
    try:
        defaults = default_input(model_df, selected_province, today)
    except (ForecastError, DataError) as exc:
        st.error(str(exc))
        return
    st.info(f"Hôm nay là {format_date(today)}. Đầu vào mặc định lấy từ dữ liệu quan trắc lịch sử cùng mùa của {selected_province}: {format_date(defaults['reference_date'])}; đây không phải thời tiết hiện tại.")
    st.subheader("Input weather conditions")
    fields = [
        ("max_temp", "Current max temperature"), ("min_temp", "Current min temperature"),
        ("rain", "Current rainfall"), ("humidity", "Current humidity"),
        ("wind", "Current wind speed"), ("cloud", "Current cloud cover"),
        ("pressure", "Current pressure"), ("mean_sea_level_pressure", "Mean sea level pressure"),
    ]
    observation = {"province": selected_province}
    for group in (fields[:4], fields[4:]):
        for column, (name, label) in zip(st.columns(4), group):
            with column:
                observation[name] = st.number_input(label, value=defaults[name], step=0.1)
    observation["input_source"] = (
        "historical_seasonal_reference"
        if all(observation[name] == defaults[name] for name, _ in fields)
        else "user_supplied"
    )
    if st.button("Predict tomorrow", width="stretch"):
        try:
            result = forecast_tomorrow(model_df, (max_model, min_model, rain_model), selected_province, observation, today)
        except (ForecastError, DataError) as exc:
            st.error(str(exc))
            return
        st.subheader(f"Prediction result for {format_date(result['date'])}")
        st.caption("Nguồn đầu vào: dữ liệu lịch sử cùng mùa" if result["input_source"] == "historical_seasonal_reference" else "Nguồn đầu vào: giá trị người dùng đã chỉnh sửa")
        for column, (label, value) in zip(st.columns(3), [
            ("Predicted max temperature", f"{result['max_temp']:.2f} °C"),
            ("Predicted min temperature", f"{result['min_temp']:.2f} °C"),
            ("Rain probability", f"{result['rain_probability']:.2f}%"),
        ]):
            with column:
                st.metric(label, value)
        if result["will_rain"]:
            st.warning("Prediction: Rain is likely.")
        else:
            st.success("Prediction: Rain is unlikely.")


def show_7_day_forecast(model_df, max_model, min_model, rain_model):
    st.markdown('<div class="section-title">7-Day Forecast</div>', unsafe_allow_html=True)
    st.markdown('<div class="section-note">Generate a simple iterative 7-day forecast using the trained models.</div>', unsafe_allow_html=True)
    selected_province = st.selectbox("Select province", sorted(model_df["province"].unique()))
    try:
        result = forecast_7_days(model_df, (max_model, min_model, rain_model), selected_province)
    except (ForecastError, DataError) as exc:
        st.error(str(exc))
        return
    st.info(f"Đầu vào ngày {format_date(result['input_date'])} lấy từ dữ liệu quan trắc lịch sử của {selected_province}: {format_date(result['reference_date'])}; không phải thời tiết hiện tại. {result['method_note']}")
    forecast_df = pd.DataFrame(result["forecast"])
    for column, (label, value) in zip(st.columns(3), [
        ("Average max temperature", f"{forecast_df['max_temp'].mean():.2f} °C"),
        ("Average min temperature", f"{forecast_df['min_temp'].mean():.2f} °C"),
        ("Rainy days", int(forecast_df['will_rain'].sum())),
    ]):
        with column:
            st.metric(label, value)
    display_df = forecast_df.rename(columns={
        "date": "Date", "max_temp": "Predicted Max Temp", "min_temp": "Predicted Min Temp",
        "rain_probability": "Rain Probability (%)", "will_rain": "Rain Status",
    }).copy()
    display_df["Date"] = pd.to_datetime(display_df["Date"]).dt.strftime("%d/%m/%Y")
    display_df["Rain Status"] = display_df["Rain Status"].map({True: "Rain", False: "No rain"})
    st.subheader("Forecast table")
    st.dataframe(display_df, width="stretch")
    left, right = st.columns(2)
    with left:
        fig = px.line(forecast_df, x="date", y=["max_temp", "min_temp"], markers=True, title=f"7-Day Temperature Forecast - {selected_province}")
        fig.update_layout(xaxis_title="Date", yaxis_title="Temperature (°C)", legend_title="Temperature")
        show_plot(fig)
    with right:
        fig = px.bar(forecast_df, x="date", y="rain_probability", title=f"7-Day Rain Probability - {selected_province}")
        fig.update_layout(xaxis_title="Date", yaxis_title="Rain probability (%)")
        show_plot(fig)


def show_province_analysis(daily_df):
    st.markdown('<div class="section-title">Province Analysis</div>', unsafe_allow_html=True)
    st.markdown(
        '<div class="section-note">Analyze temperature, rainfall, humidity, and pressure trends by province.</div>',
        unsafe_allow_html=True,
    )

    provinces = sorted(daily_df["province"].unique())

    selected_province = st.selectbox("Select province", provinces)

    province_df = daily_df[daily_df["province"] == selected_province].copy()
    province_df = province_df.sort_values("date")

    c1, c2, c3, c4 = st.columns(4)

    with c1:
        st.metric("Average max temp", f"{province_df['max'].mean():.2f} °C")

    with c2:
        st.metric("Average min temp", f"{province_df['min'].mean():.2f} °C")

    with c3:
        st.metric("Average rainfall", f"{province_df['rain'].mean():.2f} mm")

    with c4:
        st.metric("Average humidity", f"{province_df['humidi'].mean():.2f}%")

    fig = px.line(
        province_df,
        x="date",
        y=["max", "min"],
        title=f"Temperature Trend - {selected_province}",
    )
    show_plot(fig)

    fig = px.line(
        province_df,
        x="date",
        y="rain",
        title=f"Rainfall Trend - {selected_province}",
    )
    show_plot(fig)

    province_df["month"] = province_df["date"].dt.month
    monthly_df = (
        province_df.groupby("month")[["max", "min", "rain", "humidi"]]
        .mean()
        .reset_index()
    )

    left, right = st.columns(2)

    with left:
        fig = px.line(
            monthly_df,
            x="month",
            y=["max", "min"],
            markers=True,
            title=f"Monthly Temperature Pattern - {selected_province}",
        )
        show_plot(fig)

    with right:
        fig = px.bar(
            monthly_df,
            x="month",
            y="rain",
            title=f"Monthly Rainfall Pattern - {selected_province}",
        )
        show_plot(fig)


def show_model_performance():
    st.markdown('<div class="section-title">Model Performance</div>', unsafe_allow_html=True)
    st.markdown(
        '<div class="section-note">Compare model performance on train, validation, and test sets.</div>',
        unsafe_allow_html=True,
    )

    result_package = load_model_results()

    if result_package is None:
        st.warning("Model results were not found: models/model_results.pkl is missing or unreadable.")
        return

    results_df = result_package["results"]
    best_models = result_package["best_models"]

    st.subheader("Best models")

    c1, c2, c3 = st.columns(3)

    with c1:
        st.metric("Max temperature", best_models["max_temperature"])

    with c2:
        st.metric("Min temperature", best_models["min_temperature"])

    with c3:
        st.metric("Rain prediction", best_models["rain"])

    st.subheader("Full results")
    st.dataframe(results_df, width="stretch")

    regression_df = results_df[
        (results_df["task"] == "regression")
        & (results_df["split"] == "test")
    ].copy()

    if not regression_df.empty:
        fig = px.bar(
            regression_df,
            x="model",
            y="mae",
            color="target",
            barmode="group",
            title="Test MAE Comparison for Temperature Prediction",
        )
        show_plot(fig)

    rain_df = results_df[
        (results_df["task"] == "classification")
        & (results_df["split"] == "test")
    ].copy()

    if not rain_df.empty:
        fig = px.bar(
            rain_df,
            x="model",
            y="f1",
            title="Test F1-score Comparison for Rain Prediction",
        )
        show_plot(fig)


def show_about():
    st.markdown('<div class="section-title">About Project</div>', unsafe_allow_html=True)

    st.write(
        """
        This project is an end-to-end machine learning application for weather forecasting
        in Northern Vietnam.

        The workflow includes hourly weather data preprocessing, unit conversion,
        daily aggregation, feature engineering, time-based train/validation/test split,
        model training, model evaluation, model saving, and Streamlit app development.

        Main tasks:
        - Predict next-day maximum temperature
        - Predict next-day minimum temperature
        - Predict rainfall probability
        - Generate a simple 7-day forecast
        - Visualize weather trends by province
        - Compare machine learning model performance

        Technologies used:
        - Python
        - pandas
        - numpy
        - scikit-learn
        - Streamlit
        - Plotly
        - joblib
        """
    )


def main():
    st.set_page_config(
        page_title="Weather Forecasting ML App",
        page_icon="weather",
        layout="wide",
    )

    inject_css()
    render_header()

    model_df, daily_df = load_weather_data()
    max_model, min_model, rain_model = load_models()

    st.sidebar.title("Navigation")

    menu = st.sidebar.radio(
        "Go to",
        [
            "Overview",
            "Predict Tomorrow",
            "7-Day Forecast",
            "Province Analysis",
            "Model Performance",
            "About Project",
        ],
    )

    if menu == "Overview":
        show_overview(model_df, daily_df)

    elif menu == "Predict Tomorrow":
        show_predict_tomorrow(model_df, max_model, min_model, rain_model)

    elif menu == "7-Day Forecast":
        show_7_day_forecast(model_df, max_model, min_model, rain_model)

    elif menu == "Province Analysis":
        show_province_analysis(daily_df)

    elif menu == "Model Performance":
        show_model_performance()

    elif menu == "About Project":
        show_about()


if __name__ == "__main__":
    main()
