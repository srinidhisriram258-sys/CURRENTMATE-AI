from typing import Any
from sqlalchemy.orm import Session

from app.models.entities import Bill, Budget, Consumer, UsageRecord
from app.providers.tnpdcl_provider import get_provider_status_summary
from app.schemas.schemas import BudgetStatusOut
from app.services.forecast_service import run_transparent_forecast
from app.services.savings_service import generate_savings_recommendations
from app.services.tariff_engine import calculate_tn_bill


def build_budget_status(db: Session, consumer: Consumer, forecast=None) -> BudgetStatusOut:
    if forecast is None:
        forecast = run_transparent_forecast(db, consumer, save_history=False)

    budget = (
        db.query(Budget)
        .filter(Budget.consumer_id == consumer.id)
        .order_by(Budget.updated_at.desc())
        .first()
    )
    if not budget:
        budget = Budget(
            consumer_id=consumer.id,
            cycle_label="Current Bimonthly Cycle",
            budget_amount_inr=1800.0,
            unit_threshold=480.0,
            alert_at_percent=80.0,
            alerts_enabled=True,
            is_demo=consumer.is_demo,
        )
        db.add(budget)
        db.commit()
        db.refresh(budget)

    current_bill = calculate_tn_bill(
        units=forecast.units_so_far,
        category=consumer.category,
        sanctioned_load_kw=consumer.sanctioned_load_kw,
        billing_cycle_days=consumer.billing_cycle_days,
        db=db,
    )
    current_spend = current_bill.total_estimated_bill_inr
    projected_spend = forecast.estimated_bill.total_estimated_bill_inr

    used_pct = round((current_spend / budget.budget_amount_inr) * 100.0, 1) if budget.budget_amount_inr > 0 else 0.0
    proj_pct = round((projected_spend / budget.budget_amount_inr) * 100.0, 1) if budget.budget_amount_inr > 0 else 0.0

    alerts: list[dict[str, str]] = []
    status = "on_track"

    if budget.alerts_enabled:
        if projected_spend > budget.budget_amount_inr:
            status = "overspending"
            over_amt = round(projected_spend - budget.budget_amount_inr, 2)
            alerts.append({
                "severity": "critical",
                "title": "Projected Budget Overspend",
                "message": f"Projected bill (₹{projected_spend:.0f}) exceeds your ₹{budget.budget_amount_inr:.0f} budget by ₹{over_amt:.0f}.",
            })
        elif proj_pct >= budget.alert_at_percent or used_pct >= budget.alert_at_percent:
            status = "warning"
            alerts.append({
                "severity": "warning",
                "title": "Approaching Budget Limit",
                "message": f"Projected spend is at {proj_pct:.1f}% of your ₹{budget.budget_amount_inr:.0f} budget.",
            })

        if forecast.predicted_cycle_units > budget.unit_threshold:
            if status == "on_track":
                status = "warning"
            alerts.append({
                "severity": "warning",
                "title": "Unit Threshold Alert",
                "message": f"Projected consumption ({forecast.predicted_cycle_units:.0f} kWh) exceeds your {budget.unit_threshold:.0f} kWh threshold.",
            })

        if consumer.category == "LT-IA-DOMESTIC" and 450 <= forecast.predicted_cycle_units <= 525:
            alerts.append({
                "severity": "info",
                "title": "500-Unit Subsidy Cliff Watch",
                "message": "Stay at or below 500 units to keep 200 free subsidized units under TN LT-IA.",
            })

    return BudgetStatusOut(
        cycle_label=budget.cycle_label,
        budget_amount_inr=budget.budget_amount_inr,
        unit_threshold=budget.unit_threshold,
        alert_at_percent=budget.alert_at_percent,
        alerts_enabled=budget.alerts_enabled,
        current_estimated_spend_inr=current_spend,
        projected_spend_inr=projected_spend,
        budget_used_percent=used_pct,
        projected_budget_percent=proj_pct,
        current_units=forecast.units_so_far,
        projected_units=forecast.predicted_cycle_units,
        status=status,
        alerts=alerts,
        is_demo=budget.is_demo,
    )


def get_dashboard_payload(db: Session, consumer: Consumer) -> dict[str, Any]:
    forecast = run_transparent_forecast(db, consumer, save_history=False)
    budget_status = build_budget_status(db, consumer, forecast=forecast)
    savings = generate_savings_recommendations(db, consumer)

    recent_usage = (
        db.query(UsageRecord)
        .filter(UsageRecord.consumer_id == consumer.id)
        .order_by(UsageRecord.record_date.desc())
        .limit(30)
        .all()
    )
    recent_usage_chronological = list(reversed(recent_usage))

    bills = (
        db.query(Bill)
        .filter(Bill.consumer_id == consumer.id, Bill.is_verified == True, Bill.units_consumed > 0)  # noqa: E712
        .order_by(Bill.billing_period_end.desc())
        .limit(6)
        .all()
    )
    bills_chronological = list(reversed(bills))
    prev_bill = bills[0] if bills else None

    insights = [
        {
            "id": "insight-forecast",
            "title": "Transparent Cycle Projection",
            "detail": forecast.explanation,
            "badge": "Forecast",
        },
        {
            "id": "insight-tariff",
            "title": "Active Tariff & Subsidy Status",
            "detail": (
                f"Estimated ₹{forecast.estimated_bill.total_estimated_bill_inr:.2f} "
                f"(Govt Subsidy: ₹{forecast.estimated_bill.government_subsidy_inr:.2f}) "
                f"under {forecast.estimated_bill.tariff_version}."
            ),
            "badge": "DEMO ESTIMATE",
        },
    ]
    if savings.recommendations:
        top_rec = savings.recommendations[0]
        insights.append({
            "id": "insight-top-saving",
            "title": top_rec.title,
            "detail": f"{top_rec.description} Potential savings: ₹{top_rec.estimated_bimonthly_savings_inr:.0f}/cycle.",
            "badge": "AI Savings",
        })

    return {
        "is_demo_data": consumer.is_demo,
        "consumer": {
            "id": consumer.id,
            "name": consumer.name,
            "service_connection_number": consumer.service_connection_number,
            "category": consumer.category,
            "location": consumer.location,
            "sanctioned_load_kw": consumer.sanctioned_load_kw,
            "billing_cycle_days": consumer.billing_cycle_days,
        },
        "kpis": {
            "units_consumed_so_far": forecast.units_so_far,
            "predicted_cycle_units": forecast.predicted_cycle_units,
            "estimated_bill_inr": forecast.estimated_bill.total_estimated_bill_inr,
            "daily_average_units": forecast.daily_average_units,
            "previous_bill_units": prev_bill.units_consumed if prev_bill else None,
            "previous_bill_amount_inr": prev_bill.bill_amount if prev_bill else None,
            "delta_vs_previous_percent": forecast.delta_vs_previous_percent,
            "days_elapsed": forecast.days_elapsed,
            "days_remaining": forecast.days_remaining,
            "calculation_label": forecast.estimated_bill.calculation_label,
        },
        "forecast": forecast.model_dump(),
        "budget": budget_status.model_dump(),
        "usage_chart": [
            {
                "date": r.record_date.isoformat(),
                "units": r.units_consumed,
                "source": r.source,
            }
            for r in recent_usage_chronological
        ],
        "bill_comparison_chart": [
            {
                "period": f"{b.billing_period_end.strftime('%b %Y')}",
                "units": b.units_consumed,
                "amount": b.bill_amount,
                "is_demo": b.is_demo,
            }
            for b in bills_chronological
        ],
        "insights": insights,
        "provider_status": get_provider_status_summary(),
    }
