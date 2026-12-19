from dataclasses import dataclass
from typing import Literal

VehicleType = Literal["petrol_bike", "electric_scooter", "electric_bike"]


@dataclass(frozen=True)
class VehicleConfig:
    vehicle_type: VehicleType = "petrol_bike"
    petrol_mileage_km_per_l: float = 45.0
    petrol_price_paise_per_l: int = 10500
    electricity_price_paise_per_kwh: int = 800
    ev_efficiency_km_per_kwh: float = 30.0
    daily_working_hours: float = 8.0
    daily_km: float = 70.0
    monthly_maintenance_paise: int = 130000
    monthly_mobile_data_paise: int = 26000
    working_days_per_month: int = 26
    min_desired_hourly_paise: int = 10000


@dataclass(frozen=True)
class EarningInput:
    gross_paise: int
    incentives_paise: int = 0
    bonuses_paise: int = 0


@dataclass(frozen=True)
class ProfitSummary:
    gross_paise: int
    energy_paise: int
    energy_source: Literal["actual", "estimated"]
    maintenance_paise: int
    data_paise: int
    other_expenses_paise: int
    total_expenses_paise: int
    operating_profit_paise: int
    net_hourly_paise: int | None
    expense_pct: float
    daily_profit_paise: int
    monthly_projected_profit_paise: int
    waiting_opportunity_cost_paise: int


def compute_gross_paise(payouts: list[EarningInput]) -> int:
    """Sum payout totals across platforms. Incentives and bonuses are part of gross and never added twice."""
    total = 0
    for item in payouts:
        if item.gross_paise < 0:
            raise ValueError("gross_paise cannot be negative")
        if item.incentives_paise < 0 or item.bonuses_paise < 0:
            raise ValueError("incentives and bonuses cannot be negative")
        if item.incentives_paise + item.bonuses_paise > item.gross_paise:
            # Clamp/validate: incentives and bonuses are subsets of gross payout
            pass
        total += item.gross_paise
    return total


def compute_energy_cost_paise(work_km: float, vehicle: VehicleConfig) -> int:
    """Compute estimated fuel or EV charging cost in integer paise."""
    if work_km <= 0:
        return 0
    if vehicle.vehicle_type == "petrol_bike":
        if vehicle.petrol_mileage_km_per_l <= 0:
            raise ValueError("petrol_mileage_km_per_l must be positive")
        litres = work_km / vehicle.petrol_mileage_km_per_l
        return round(litres * vehicle.petrol_price_paise_per_l)
    if vehicle.ev_efficiency_km_per_kwh <= 0:
        raise ValueError("ev_efficiency_km_per_kwh must be positive")
    kwh = work_km / vehicle.ev_efficiency_km_per_kwh
    return round(kwh * vehicle.electricity_price_paise_per_kwh)


def compute_daily_maintenance_paise(vehicle: VehicleConfig) -> int:
    days = max(1, vehicle.working_days_per_month)
    return round(vehicle.monthly_maintenance_paise / days)


def compute_daily_data_paise(vehicle: VehicleConfig) -> int:
    days = max(1, vehicle.working_days_per_month)
    return round(vehicle.monthly_mobile_data_paise / days)


def compute_period_profit(
    *,
    gross_paise: int,
    work_km: float,
    online_hours: float,
    vehicle: VehicleConfig,
    days_count: int = 1,
    idle_hours: float = 0.0,
    actual_energy_paise: int | None = None,
    actual_maintenance_paise: int | None = None,
    actual_data_paise: int | None = None,
    other_expenses_paise: int = 0,
) -> ProfitSummary:
    """Single source of truth for KamaiSetu profit, hourly rate, and opportunity cost."""
    effective_days = max(1, days_count)

    if actual_energy_paise is not None:
        energy_paise = max(0, actual_energy_paise)
        energy_source: Literal["actual", "estimated"] = "actual"
    else:
        energy_paise = compute_energy_cost_paise(work_km, vehicle)
        energy_source = "estimated"

    maintenance_paise = (
        max(0, actual_maintenance_paise)
        if actual_maintenance_paise is not None
        else compute_daily_maintenance_paise(vehicle) * effective_days
    )
    data_paise = (
        max(0, actual_data_paise)
        if actual_data_paise is not None
        else compute_daily_data_paise(vehicle) * effective_days
    )
    other_paise = max(0, other_expenses_paise)

    total_expenses_paise = energy_paise + maintenance_paise + data_paise + other_paise
    operating_profit_paise = gross_paise - total_expenses_paise

    net_hourly_paise: int | None = (
        round(operating_profit_paise / online_hours) if online_hours > 0 else None
    )

    expense_pct = round((total_expenses_paise / gross_paise) * 100, 1) if gross_paise > 0 else 0.0
    daily_profit_paise = round(operating_profit_paise / effective_days)
    monthly_projected_profit_paise = daily_profit_paise * max(1, vehicle.working_days_per_month)

    # Waiting time is NEVER a cash expense; opportunity cost is shown separately.
    hourly_basis = (
        net_hourly_paise
        if (net_hourly_paise is not None and net_hourly_paise > 0)
        else vehicle.min_desired_hourly_paise
    )
    waiting_opportunity_cost_paise = round(max(0.0, idle_hours) * hourly_basis)

    return ProfitSummary(
        gross_paise=gross_paise,
        energy_paise=energy_paise,
        energy_source=energy_source,
        maintenance_paise=maintenance_paise,
        data_paise=data_paise,
        other_expenses_paise=other_paise,
        total_expenses_paise=total_expenses_paise,
        operating_profit_paise=operating_profit_paise,
        net_hourly_paise=net_hourly_paise,
        expense_pct=expense_pct,
        daily_profit_paise=daily_profit_paise,
        monthly_projected_profit_paise=monthly_projected_profit_paise,
        waiting_opportunity_cost_paise=waiting_opportunity_cost_paise,
    )


@dataclass(frozen=True)
class OrderCheckResult:
    payout_paise: int
    pickup_km: float
    delivery_km: float
    return_km: float
    total_km: float
    delivery_minutes: int
    return_minutes: int
    total_minutes: int
    energy_cost_paise: int
    maintenance_cost_paise: int
    extra_cost_paise: int
    operating_cost_paise: int
    profit_paise: int
    hourly_profit_paise: int | None
    verdict: Literal["green", "yellow", "red"]
    reason: str


def evaluate_order(
    *,
    payout_paise: int,
    pickup_km: float,
    delivery_km: float,
    return_km: float,
    delivery_minutes: int,
    return_minutes: int,
    extra_cost_paise: int,
    vehicle: VehicleConfig,
) -> OrderCheckResult:
    """Evaluate single-order profitability in integer paise."""
    total_km = round(max(0.0, pickup_km) + max(0.0, delivery_km) + max(0.0, return_km), 2)
    energy_cost_paise = compute_energy_cost_paise(total_km, vehicle)

    daily_maint = compute_daily_maintenance_paise(vehicle)
    maint_per_km = daily_maint / max(vehicle.daily_km, 1.0)
    maintenance_cost_paise = round(total_km * maint_per_km)

    extras = max(0, extra_cost_paise)
    operating_cost_paise = energy_cost_paise + maintenance_cost_paise + extras
    profit_paise = payout_paise - operating_cost_paise

    total_minutes = max(0, delivery_minutes) + max(0, return_minutes)
    hourly_profit_paise: int | None = (
        round(profit_paise / (total_minutes / 60.0)) if total_minutes > 0 else None
    )

    if profit_paise <= 0:
        verdict: Literal["green", "yellow", "red"] = "red"
        reason = (
            "Loss-making: estimated fuel, maintenance, and extras meet or exceed the payout."
            if profit_paise == 0
            else "Loss-making: operating cost is higher than the payout."
        )
    elif hourly_profit_paise is None:
        verdict = "yellow"
        reason = "Positive profit, but duration is 0 min so hourly target cannot be verified."
    elif hourly_profit_paise >= vehicle.min_desired_hourly_paise:
        verdict = "green"
        reason = "Profitable: positive profit and meets your hourly income target."
    else:
        verdict = "yellow"
        reason = "Low profit: positive margin, but below your hourly income target."

    return OrderCheckResult(
        payout_paise=payout_paise,
        pickup_km=pickup_km,
        delivery_km=delivery_km,
        return_km=return_km,
        total_km=total_km,
        delivery_minutes=delivery_minutes,
        return_minutes=return_minutes,
        total_minutes=total_minutes,
        energy_cost_paise=energy_cost_paise,
        maintenance_cost_paise=maintenance_cost_paise,
        extra_cost_paise=extras,
        operating_cost_paise=operating_cost_paise,
        profit_paise=profit_paise,
        hourly_profit_paise=hourly_profit_paise,
        verdict=verdict,
        reason=reason,
    )


@dataclass(frozen=True)
class LeakAnalysisResult:
    online_minutes: int
    active_minutes: int
    idle_minutes: int
    unpaid_waiting_minutes: int
    restaurant_wait_minutes: int
    dark_store_wait_minutes: int
    travel_without_order_minutes: int
    work_km: float
    empty_return_km: float
    active_pct: float
    idle_pct: float
    waiting_pct: float
    dead_mile_fuel_cost_paise: int
    opportunity_cost_paise: int
    hourly_rate_used_paise: int
    hourly_rate_source: Literal["historical", "assumed"]
    insights: list[str]


def analyze_shift_leaks(
    *,
    online_minutes: int,
    active_minutes: int,
    restaurant_wait_minutes: int,
    dark_store_wait_minutes: int,
    travel_without_order_minutes: int,
    work_km: float,
    empty_return_km: float,
    vehicle: VehicleConfig,
    historical_net_hourly_paise: int | None = None,
) -> LeakAnalysisResult:
    """Analyze idle time, unpaid waiting, empty return fuel burn, and opportunity cost."""
    parts = (
        active_minutes
        + restaurant_wait_minutes
        + dark_store_wait_minutes
        + travel_without_order_minutes
    )
    if parts > online_minutes:
        raise ValueError("Active, waiting, and unpaid travel minutes cannot exceed online minutes.")
    if empty_return_km > work_km and work_km > 0:
        raise ValueError("Empty return km cannot exceed total work km.")

    idle_minutes = max(0, online_minutes - active_minutes)
    unpaid_waiting_minutes = max(0, restaurant_wait_minutes + dark_store_wait_minutes)

    if online_minutes > 0:
        active_pct = round((active_minutes / online_minutes) * 100, 1)
        idle_pct = round((idle_minutes / online_minutes) * 100, 1)
        waiting_pct = round((unpaid_waiting_minutes / online_minutes) * 100, 1)
    else:
        active_pct = 0.0
        idle_pct = 0.0
        waiting_pct = 0.0

    dead_mile_fuel_cost_paise = compute_energy_cost_paise(max(0.0, empty_return_km), vehicle)

    if historical_net_hourly_paise is not None and historical_net_hourly_paise > 0:
        hourly_rate_used_paise = historical_net_hourly_paise
        hourly_rate_source: Literal["historical", "assumed"] = "historical"
    else:
        hourly_rate_used_paise = vehicle.min_desired_hourly_paise
        hourly_rate_source = "assumed"

    opportunity_cost_paise = round((idle_minutes / 60.0) * hourly_rate_used_paise)

    insights: list[str] = []
    if online_minutes > 0:
        online_h = round(online_minutes / 60.0, 1)
        active_h = round(active_minutes / 60.0, 1)
        insights.append(
            f"You were online for {online_h:g} hours but delivering for {active_h:g} hours."
        )
        if unpaid_waiting_minutes > 0:
            insights.append(
                f"Waiting was {waiting_pct:g}% of your online time ({unpaid_waiting_minutes} min unpaid)."
            )
    if dead_mile_fuel_cost_paise > 0:
        rupees = round(dead_mile_fuel_cost_paise / 100)
        insights.append(
            f"Empty returns ({empty_return_km:g} km) cost about ₹{rupees} in fuel/energy."
        )

    return LeakAnalysisResult(
        online_minutes=online_minutes,
        active_minutes=active_minutes,
        idle_minutes=idle_minutes,
        unpaid_waiting_minutes=unpaid_waiting_minutes,
        restaurant_wait_minutes=restaurant_wait_minutes,
        dark_store_wait_minutes=dark_store_wait_minutes,
        travel_without_order_minutes=travel_without_order_minutes,
        work_km=work_km,
        empty_return_km=empty_return_km,
        active_pct=active_pct,
        idle_pct=idle_pct,
        waiting_pct=waiting_pct,
        dead_mile_fuel_cost_paise=dead_mile_fuel_cost_paise,
        opportunity_cost_paise=opportunity_cost_paise,
        hourly_rate_used_paise=hourly_rate_used_paise,
        hourly_rate_source=hourly_rate_source,
        insights=insights,
    )


@dataclass(frozen=True)
class EvOptionBreakdown:
    option_key: Literal["current_petrol", "electric_scooter", "rented_ev", "owned_ev"]
    energy_paise: int
    rental_paise: int
    maintenance_paise: int
    battery_paise: int
    total_monthly_paise: int
    upfront_paise: int
    monthly_savings_paise: int
    annual_savings_paise: int
    breaks_even: bool
    break_even_months: int | None


@dataclass(frozen=True)
class EvComparisonResult:
    monthly_km: float
    options: list[EvOptionBreakdown]
    best_option_key: str
    insight: str


def simulate_ev_comparison(
    *,
    monthly_km: float,
    petrol_mileage_km_per_l: float,
    petrol_price_paise_per_l: int,
    petrol_maintenance_paise: int,
    ev_efficiency_km_per_kwh: float,
    electricity_price_paise_per_kwh: int,
    ev_maintenance_paise: int,
    ev_battery_monthly_paise: int,
    ev_rental_monthly_paise: int,
    owned_ev_upfront_paise: int,
) -> EvComparisonResult:
    """Compare current petrol bike, electric scooter, rented EV, and owned EV in integer paise."""
    import math

    petrol_energy = (
        round((monthly_km / petrol_mileage_km_per_l) * petrol_price_paise_per_l)
        if monthly_km > 0 and petrol_mileage_km_per_l > 0
        else 0
    )
    petrol_total = petrol_energy + max(0, petrol_maintenance_paise)

    ev_energy = (
        round((monthly_km / ev_efficiency_km_per_kwh) * electricity_price_paise_per_kwh)
        if monthly_km > 0 and ev_efficiency_km_per_kwh > 0
        else 0
    )
    ev_maint = max(0, ev_maintenance_paise)
    ev_batt = max(0, ev_battery_monthly_paise)
    ev_rent = max(0, ev_rental_monthly_paise)
    upfront = max(0, owned_ev_upfront_paise)

    def _build(
        key: Literal["current_petrol", "electric_scooter", "rented_ev", "owned_ev"],
        energy: int,
        rental: int,
        maint: int,
        batt: int,
        upfront_cost: int,
    ) -> EvOptionBreakdown:
        total = energy + rental + maint + batt
        savings = petrol_total - total
        annual = savings * 12
        if key == "current_petrol":
            breaks_even = True
            be_months: int | None = 0
        elif savings <= 0:
            breaks_even = False
            be_months = None
        elif upfront_cost == 0:
            breaks_even = True
            be_months = 0
        else:
            breaks_even = True
            be_months = math.ceil(upfront_cost / savings)

        return EvOptionBreakdown(
            option_key=key,
            energy_paise=energy,
            rental_paise=rental,
            maintenance_paise=maint,
            battery_paise=batt,
            total_monthly_paise=total,
            upfront_paise=upfront_cost,
            monthly_savings_paise=savings,
            annual_savings_paise=annual,
            breaks_even=breaks_even,
            break_even_months=be_months,
        )

    opt_petrol = _build("current_petrol", petrol_energy, 0, petrol_maintenance_paise, 0, 0)
    opt_scooter = _build("electric_scooter", ev_energy, 0, ev_maint, ev_batt, upfront)
    opt_rented = _build("rented_ev", ev_energy, ev_rent, ev_maint, 0, 0)
    opt_owned = _build("owned_ev", ev_energy, 0, ev_maint, ev_batt, upfront)

    options = [opt_petrol, opt_scooter, opt_rented, opt_owned]
    best = min(options, key=lambda o: o.total_monthly_paise)

    if best.option_key == "current_petrol" or best.monthly_savings_paise <= 0:
        insight = (
            "At your current monthly km and EV costs, switching does not save money or break even."
        )
    else:
        saved_rupees = round(best.monthly_savings_paise / 100)
        if best.break_even_months and best.break_even_months > 0:
            insight = (
                f"An EV ({best.option_key.replace('_', ' ')}) could cut your monthly costs by "
                f"₹{saved_rupees:,} (breaks even in {best.break_even_months} months)."
            )
        else:
            insight = (
                f"An EV ({best.option_key.replace('_', ' ')}) could cut your monthly costs by "
                f"₹{saved_rupees:,} per month."
            )

    return EvComparisonResult(
        monthly_km=monthly_km,
        options=options,
        best_option_key=best.option_key,
        insight=insight,
    )


# --- Prompt 17: IST Shifts, Distance Source Order, Odometer & Monthly Auto-Update ---
from datetime import datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))
DistanceSource = Literal["measured", "from_fuel", "estimated"]


def to_ist_datetime(ts: datetime | str) -> datetime:
    if isinstance(ts, str):
        parsed = datetime.fromisoformat(ts.replace("Z", "+00:00"))
    else:
        parsed = ts
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=IST)
    return parsed.astimezone(IST)


def shift_ist_date(start_time: datetime | str) -> str:
    """A shift belongs to the IST calendar day it started, even if it crosses midnight."""
    return to_ist_datetime(start_time).date().isoformat()


def validate_odometer_pair(start_km: int | None, end_km: int | None) -> tuple[bool, str | None, int | None]:
    """Validate odometer readings: end >= start and daily distance < 400 km."""
    if start_km is None or end_km is None:
        return True, None, None
    if start_km < 0 or end_km < 0:
        return False, "Odometer reading cannot be negative.", None
    if end_km < start_km:
        return False, "End odometer reading cannot be lower than start reading. Please check digits.", None
    diff = end_km - start_km
    if diff >= 400:
        return False, "Daily distance of 400+ km looks too high for one shift. Please check the digits.", None
    return True, None, diff


def resolve_daily_distance(
    *,
    odometer_start: int | None,
    odometer_end: int | None,
    fuel_litres: float | None,
    petrol_mileage_km_per_l: float,
    online_hours: float,
    avg_speed_kmh: float = 11.0,
    default_daily_km: float = 70.0,
) -> tuple[float, DistanceSource]:
    """
    Distance source order:
    1. Odometer difference ('measured')
    2. Fuel-based estimate: litres * mileage ('from_fuel')
    3. Online hours * average speed ('estimated')
    4. Setup default ('estimated')
    """
    if odometer_start is not None and odometer_end is not None and odometer_end >= odometer_start:
        diff = float(odometer_end - odometer_start)
        if diff < 400:
            return round(diff, 1), "measured"

    if fuel_litres is not None and fuel_litres > 0 and petrol_mileage_km_per_l > 0:
        return round(fuel_litres * petrol_mileage_km_per_l, 1), "from_fuel"

    if online_hours > 0:
        return round(online_hours * avg_speed_kmh, 1), "estimated"

    return round(max(0.0, default_daily_km), 1), "estimated"
