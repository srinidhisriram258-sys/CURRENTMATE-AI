from datetime import date, timedelta
from typing import Optional
from sqlalchemy.orm import Session

from app.models.entities import Bill, Consumer, ForecastHistory, UsageRecord
from app.schemas.schemas import ForecastResponse
from app.services.tariff_engine import calculate_tn_bill


def run_transparent_forecast(
    db: Session,
    consumer: Consumer,
    cycle_start: Optional[date] = None,
    cycle_end: Optional[date] = None,
    override_units_so_far: Optional[float] = None,
    save_history: bool = True,
) -> ForecastResponse:
    """
    Transparent daily-average forecasting algorithm.
    Does NOT invent AI accuracy or black-box confidence scores.
    """
    today = date.today()
    cycle_days = consumer.billing_cycle_days or 60

    if cycle_start is None:
        # Determine active cycle start from the latest bill end date or 30 days ago
        latest_bill = (
            db.query(Bill)
            .filter(Bill.consumer_id == consumer.id, Bill.is_verified == True)  # noqa: E712
            .order_by(Bill.billing_period_end.desc())
            .first()
        )
        if latest_bill and latest_bill.billing_period_end < today and (today - latest_bill.billing_period_end).days < cycle_days:
            cycle_start = latest_bill.billing_period_end + timedelta(days=1)
        else:
            cycle_start = today - timedelta(days=29)

    if cycle_end is None:
        cycle_end = cycle_start + timedelta(days=cycle_days - 1)

    total_cycle_days = max(1, (cycle_end - cycle_start).days + 1)
    days_elapsed = max(1, min(total_cycle_days, (today - cycle_start).days + 1))
    days_remaining = max(0, total_cycle_days - days_elapsed)

    # Fetch usage records within the current cycle
    records = (
        db.query(UsageRecord)
        .filter(
            UsageRecord.consumer_id == consumer.id,
            UsageRecord.record_date >= cycle_start,
            UsageRecord.record_date <= today,
        )
        .order_by(UsageRecord.record_date.asc())
        .all()
    )

    if override_units_so_far is not None:
        units_so_far = round(float(override_units_so_far), 2)
        data_basis = f"manual input of {units_so_far:.1f} kWh over {days_elapsed} elapsed days"
    elif records:
        units_so_far = round(sum(r.units_consumed for r in records), 2)
        data_basis = f"{len(records)} recorded usage entries totaling {units_so_far:.1f} kWh over {days_elapsed} elapsed days"
    else:
        units_so_far = 0.0
        data_basis = f"0 recorded usage entries in the current cycle ({days_elapsed} days elapsed)"

    daily_avg = round(units_so_far / days_elapsed, 2) if days_elapsed > 0 else 0.0
    predicted_cycle_units = round(units_so_far + (daily_avg * days_remaining), 2)

    # Previous bill comparison (only verified bills with positive units)
    prev_bill = (
        db.query(Bill)
        .filter(Bill.consumer_id == consumer.id, Bill.is_verified == True, Bill.units_consumed > 0)  # noqa: E712
        .order_by(Bill.billing_period_end.desc())
        .first()
    )
    previous_cycle_units = prev_bill.units_consumed if prev_bill else None
    delta_pct = None
    if previous_cycle_units and previous_cycle_units > 0:
        delta_pct = round(((predicted_cycle_units - previous_cycle_units) / previous_cycle_units) * 100.0, 1)

    estimated_bill = calculate_tn_bill(
        units=predicted_cycle_units,
        category=consumer.category,
        sanctioned_load_kw=consumer.sanctioned_load_kw,
        billing_cycle_days=total_cycle_days,
        db=db,
    )

    methodology_steps = [
        f"1. Cycle Window: {cycle_start.isoformat()} to {cycle_end.isoformat()} ({total_cycle_days} days; {days_elapsed} elapsed, {days_remaining} remaining).",
        f"2. Observed Usage: Aggregated {data_basis}.",
        f"3. Daily Average Rate: {units_so_far:.2f} kWh / {days_elapsed} days = {daily_avg:.2f} kWh/day.",
        f"4. Linear Projection: {units_so_far:.2f} kWh + ({daily_avg:.2f} kWh/day × {days_remaining} remaining days) = {predicted_cycle_units:.2f} kWh.",
        f"5. Tariff Mapping: Applied {estimated_bill.tariff_version} ({consumer.category}) → ₹{estimated_bill.total_estimated_bill_inr:.2f} (DEMO ESTIMATE).",
    ]

    comparison_note = ""
    if previous_cycle_units is not None and delta_pct is not None:
        direction = "higher" if delta_pct > 0 else "lower"
        comparison_note = (
            f" Compared to your previous recorded bill of {previous_cycle_units:.1f} kWh, "
            f"this projection is {abs(delta_pct):.1f}% {direction}."
        )

    explanation = (
        f"Based on {data_basis}, your current daily average is {daily_avg:.2f} kWh/day. "
        f"Projecting this steady daily rate across the remaining {days_remaining} days of your "
        f"{total_cycle_days}-day billing cycle yields {predicted_cycle_units:.1f} kWh.{comparison_note}"
    )

    if save_history:
        history = ForecastHistory(
            consumer_id=consumer.id,
            cycle_start=cycle_start,
            cycle_end=cycle_end,
            days_elapsed=days_elapsed,
            days_remaining=days_remaining,
            units_so_far=units_so_far,
            daily_average_units=daily_avg,
            predicted_cycle_units=predicted_cycle_units,
            estimated_bill_amount=estimated_bill.total_estimated_bill_inr,
            algorithm_name="transparent_daily_average_v1",
            explanation=explanation,
            is_demo=consumer.is_demo,
        )
        db.add(history)
        db.commit()

    return ForecastResponse(
        cycle_start=cycle_start,
        cycle_end=cycle_end,
        days_elapsed=days_elapsed,
        days_remaining=days_remaining,
        total_cycle_days=total_cycle_days,
        units_so_far=units_so_far,
        daily_average_units=daily_avg,
        predicted_cycle_units=predicted_cycle_units,
        previous_cycle_units=previous_cycle_units,
        delta_vs_previous_percent=delta_pct,
        estimated_bill=estimated_bill,
        algorithm_name="transparent_daily_average_v1",
        explanation=explanation,
        methodology_steps=methodology_steps,
        disclaimer="Transparent linear daily-average forecast. Actual usage may vary with weather, AC/appliance runtime, and tariff updates.",
    )
