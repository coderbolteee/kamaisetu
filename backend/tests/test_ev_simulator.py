from fastapi.testclient import TestClient

from app.core.calc_engine import simulate_ev_comparison
from app.main import app


def test_ev_simulator_saving_case() -> None:
    # 2250 km/mo: petrol = 50L * ₹105 = ₹5250 + ₹1500 maint = ₹6750/mo
    # Owned EV: 75 kWh * ₹8 = ₹600 + ₹500 maint + ₹700 battery = ₹1800/mo -> saves ₹4950/mo
    res = simulate_ev_comparison(
        monthly_km=2250.0,
        petrol_mileage_km_per_l=45.0,
        petrol_price_paise_per_l=10500,
        petrol_maintenance_paise=150000,
        ev_efficiency_km_per_kwh=30.0,
        electricity_price_paise_per_kwh=800,
        ev_maintenance_paise=50000,
        ev_battery_monthly_paise=70000,
        ev_rental_monthly_paise=450000,
        owned_ev_upfront_paise=4950000,  # ₹49,500 -> breaks even in 10 months
    )
    owned = next(o for o in res.options if o.option_key == "owned_ev")
    assert owned.monthly_savings_paise == 495000
    assert owned.annual_savings_paise == 495000 * 12
    assert owned.breaks_even is True
    assert owned.break_even_months == 10
    assert "cut your monthly costs" in res.insight


def test_ev_simulator_non_saving_case() -> None:
    # Low km (450 km): petrol = 10L * ₹100 = ₹1000 + ₹500 maint = ₹1500/mo
    # Rented EV = ₹4500 rental + ₹120 charging + ₹500 maint = ₹5120/mo (more expensive!)
    # Owned EV = ₹120 charging + ₹1000 maint + ₹1000 battery = ₹2120/mo (more expensive!)
    res = simulate_ev_comparison(
        monthly_km=450.0,
        petrol_mileage_km_per_l=45.0,
        petrol_price_paise_per_l=10000,
        petrol_maintenance_paise=50000,
        ev_efficiency_km_per_kwh=30.0,
        electricity_price_paise_per_kwh=800,
        ev_maintenance_paise=100000,
        ev_battery_monthly_paise=100000,
        ev_rental_monthly_paise=450000,
        owned_ev_upfront_paise=4500000,
    )
    owned = next(o for o in res.options if o.option_key == "owned_ev")
    rented = next(o for o in res.options if o.option_key == "rented_ev")
    assert owned.monthly_savings_paise < 0
    assert owned.breaks_even is False
    assert owned.break_even_months is None
    assert rented.breaks_even is False
    assert "does not save money or break even" in res.insight


def test_ev_simulator_api_endpoint() -> None:
    client = TestClient(app)
    resp = client.post("/api/ev-simulator/compare", json={"monthly_km": 2000})
    assert resp.status_code == 200
    data = resp.json()["result"]
    assert len(data["options"]) == 4
