import calendar
import csv
import io
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response

from app.api.routes_dashboard import _aggregate_for_dates, _vehicle_cfg_from_dict
from app.core.security import AuthenticatedUser, get_current_user
from app.services.assistant_service import InMemoryRateLimiter
from app.services.pdf_service import EXACT_DISCLAIMER, generate_monthly_pdf
from app.services.repository import repo

router = APIRouter(prefix="/api/reports", tags=["reports"])
pdf_rate_limiter = InMemoryRateLimiter(max_requests=15, window_seconds=3600)


def _build_month_report_data(user_id: str, email: str, month: str) -> dict:
    year, mon = map(int, month.split("-"))
    last_day = calendar.monthrange(year, mon)[1]
    start_date = f"{month}-01"
    end_date = f"{month}-{last_day:02d}"

    profile = repo.get_or_create_profile(user_id, email)
    vehicle_cfg = _vehicle_cfg_from_dict(repo.get_or_create_vehicle(user_id))
    earnings = repo.list_earnings(user_id)
    expenses = repo.list_expenses(user_id)
    sessions = repo.list_sessions(user_id)

    agg = _aggregate_for_dates(
        earnings=earnings,
        expenses=expenses,
        sessions=sessions,
        vehicle_cfg=vehicle_cfg,
        start_date=start_date,
        end_date=end_date,
    )

    e_in = [r for r in earnings if start_date <= r["record_date"] <= end_date]
    x_in = [r for r in expenses if start_date <= r["expense_date"] <= end_date]
    s_in = [r for r in sessions if start_date <= r["session_date"] <= end_date]

    incentives_paise = sum(r["incentives_paise"] for r in e_in)
    bonuses_paise = sum(r["bonuses_paise"] for r in e_in)
    includes_demo = (
        any(r.get("is_demo") for r in e_in)
        or any(r.get("is_demo") for r in x_in)
        or any(r.get("is_demo") for r in s_in)
    )

    return {
        "rider_name": profile.get("full_name") or email or "Delivery Partner",
        "report_month": month,
        "start_date": start_date,
        "end_date": end_date,
        "incentives_paise": incentives_paise,
        "bonuses_paise": bonuses_paise,
        "includes_demo": includes_demo,
        "disclaimer": EXACT_DISCLAIMER,
        **agg,
    }


@router.get("/preview")
def preview_monthly_report(
    month: str = Query(pattern=r"^\d{4}-\d{2}$"),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    return _build_month_report_data(current_user.user_id, current_user.email, month)


@router.get("/download")
def download_monthly_report(
    month: str = Query(pattern=r"^\d{4}-\d{2}$"),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    if not pdf_rate_limiter.allow(current_user.user_id):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many PDF downloads. Please wait a little while.",
        )
    report_data = _build_month_report_data(current_user.user_id, current_user.email, month)
    pdf_bytes = generate_monthly_pdf(report_data)

    repo.create_monthly_report(
        current_user.user_id,
        {
            "report_month": month,
            "total_gross_paise": report_data["summary"]["gross_paise"],
            "total_expenses_paise": report_data["summary"]["total_expenses_paise"],
            "operating_profit_paise": report_data["summary"]["operating_profit_paise"],
            "net_hourly_paise": report_data["summary"]["net_hourly_paise"],
            "includes_demo": report_data["includes_demo"],
        },
    )

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="KamaiSetu_Report_{month}.pdf"'
        },
    )


@router.get("/history")
def list_report_history(current_user: AuthenticatedUser = Depends(get_current_user)):
    return {"reports": repo.list_monthly_reports(current_user.user_id)}


@router.get("/weekly")
def get_weekly_summary(current_user: AuthenticatedUser = Depends(get_current_user)):
    """Weekly summary matching /api/dashboard?period=weekly."""
    today = datetime.now().date()
    start_d = today - timedelta(days=6)
    start_date = start_d.isoformat()
    end_date = today.isoformat()

    profile = repo.get_or_create_profile(current_user.user_id, current_user.email)
    vehicle_cfg = _vehicle_cfg_from_dict(repo.get_or_create_vehicle(current_user.user_id))
    earnings = repo.list_earnings(current_user.user_id)
    expenses = repo.list_expenses(current_user.user_id)
    sessions = repo.list_sessions(current_user.user_id)

    agg = _aggregate_for_dates(
        earnings=earnings,
        expenses=expenses,
        sessions=sessions,
        vehicle_cfg=vehicle_cfg,
        start_date=start_date,
        end_date=end_date,
    )
    return {
        "rider_name": profile.get("full_name") or current_user.email or "Delivery Partner",
        "start_date": start_date,
        "end_date": end_date,
        "disclaimer": EXACT_DISCLAIMER,
        **agg,
    }


@router.get("/csv")
def export_csv_report(
    month: str = Query(pattern=r"^\d{4}-\d{2}$"),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Export monthly financial summary as CSV matching dashboard/PDF totals."""
    data = _build_month_report_data(current_user.user_id, current_user.email, month)
    s = data["summary"]

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["KamaiSetu Monthly Summary", data["report_month"]])
    writer.writerow(["Rider", data["rider_name"]])
    writer.writerow(["Metric", "Amount (INR)"])
    writer.writerow(["Gross Earnings", f"{s['gross_paise'] / 100:.2f}"])
    writer.writerow(["Fuel / EV Charging", f"{s['energy_paise'] / 100:.2f}"])
    writer.writerow(["Maintenance", f"{s['maintenance_paise'] / 100:.2f}"])
    writer.writerow(["Mobile Data", f"{s['data_paise'] / 100:.2f}"])
    writer.writerow(["Other Expenses", f"{s['other_expenses_paise'] / 100:.2f}"])
    writer.writerow(["Total Expenses", f"{s['total_expenses_paise'] / 100:.2f}"])
    writer.writerow(["Estimated Operating Profit", f"{s['operating_profit_paise'] / 100:.2f}"])
    writer.writerow(["Total Working Hours", f"{round(data['online_minutes'] / 60.0, 1)}"])
    writer.writerow(["Disclaimer", EXACT_DISCLAIMER])

    return Response(
        content=buf.getvalue().encode("utf-8"),
        media_type="text/csv",
        headers={
            "Content-Disposition": f'attachment; filename="KamaiSetu_Report_{month}.csv"'
        },
    )
