from sqlalchemy.orm import Session

from app.models.entities import Bill, Consumer
from app.schemas.schemas import SavingsRecommendation, SavingsResponse
from app.services.forecast_service import run_transparent_forecast
from app.services.tariff_engine import calculate_tn_bill


def generate_savings_recommendations(db: Session, consumer: Consumer) -> SavingsResponse:
    """Rule-based transparent energy-saving advisor tailored to Tamil Nadu tariff slabs."""
    forecast = run_transparent_forecast(db, consumer, save_history=False)
    projected_units = forecast.predicted_cycle_units
    daily_avg = forecast.daily_average_units

    prev_bill = (
        db.query(Bill)
        .filter(Bill.consumer_id == consumer.id, Bill.is_verified == True, Bill.units_consumed > 0)  # noqa: E712
        .order_by(Bill.billing_period_end.desc())
        .first()
    )
    prev_units = prev_bill.units_consumed if prev_bill else None

    high_consumption = (
        projected_units > 450
        or (prev_units is not None and projected_units > prev_units * 1.12)
        or (consumer.category == "LT-V-COMMERCIAL" and projected_units > 350)
    )

    recs: list[SavingsRecommendation] = []
    marginal_rate = 6.30 if projected_units <= 500 else 8.40
    if consumer.category == "LT-V-COMMERCIAL":
        marginal_rate = 10.45

    if consumer.category == "LT-IA-DOMESTIC" and 430 <= projected_units <= 560:
        cliff_bill_500 = calculate_tn_bill(500, consumer.category, consumer.sanctioned_load_kw, 60, db)
        cliff_bill_510 = calculate_tn_bill(510, consumer.category, consumer.sanctioned_load_kw, 60, db)
        cliff_savings = round(max(240.0, cliff_bill_510.total_estimated_bill_inr - cliff_bill_500.total_estimated_bill_inr), 2)
        recs.append(
            SavingsRecommendation(
                id="tn-500-unit-cliff",
                title="Avoid the 500-Unit Bi-Monthly Subsidy Cliff",
                category="Tariff Optimization",
                priority="high",
                description=(
                    f"Your projected usage ({projected_units:.0f} kWh) is near Tamil Nadu's 500-unit threshold. "
                    "Staying at or below 500 units preserves 200 free subsidized units instead of dropping to 100."
                ),
                estimated_monthly_units_saved=15.0,
                estimated_bimonthly_savings_inr=cliff_savings,
                action_steps=[
                    "Trim daily usage by ~1.0–1.5 kWh/day for the rest of the cycle.",
                    "Shift heavy laundry/ironing loads to off-peak morning hours.",
                ],
            )
        )

    recs.append(
        SavingsRecommendation(
            id="ac-26c-rule",
            title="Set Air Conditioner to 25°C–26°C with Ceiling Fan",
            category="Cooling Efficiency",
            priority="high" if daily_avg >= 6.5 else "medium",
            description=(
                "In Tamil Nadu's humid climate, raising AC setpoint from 21°C to 25°C–26°C paired with "
                "a ceiling fan cuts compressor runtime by ~18–24%."
            ),
            estimated_monthly_units_saved=28.0,
            estimated_bimonthly_savings_inr=round(56.0 * marginal_rate, 2),
            action_steps=[
                "Enable Sleep/Eco mode after midnight.",
                "Clean indoor AC mesh filters every 2 weeks.",
            ],
        )
    )

    recs.append(
        SavingsRecommendation(
            id="bldc-fans-led",
            title="Upgrade High-Runtime Ceiling Fans to BLDC Motors",
            category="Appliance Efficiency",
            priority="medium",
            description=(
                "Conventional induction fans draw ~75W vs ~28W for 5-star BLDC fans. Over 12 hours/day, "
                "two BLDC fans save ~34 kWh per bi-monthly cycle."
            ),
            estimated_monthly_units_saved=17.0,
            estimated_bimonthly_savings_inr=round(34.0 * marginal_rate, 2),
            action_steps=[
                "Prioritize bedroom and living room fans that run 10+ hours daily.",
                "Switch off fans and lights when rooms are unoccupied.",
            ],
        )
    )

    recs.append(
        SavingsRecommendation(
            id="standby-phantom-load",
            title="Eliminate Standby Phantom Loads & Water Heater Timers",
            category="Habit & Scheduling",
            priority="low",
            description=(
                "Set-top boxes, routers, microwave displays, and un-timed geysers quietly consume 0.6–1.0 kWh/day."
            ),
            estimated_monthly_units_saved=11.0,
            estimated_bimonthly_savings_inr=round(22.0 * marginal_rate, 2),
            action_steps=[
                "Use a smart strip or wall switch for TV/set-top/console cluster at night.",
                "Limit geyser runtime to 15 minutes before morning use.",
            ],
        )
    )

    total_savings_inr = round(sum(r.estimated_bimonthly_savings_inr for r in recs), 2)
    total_units_saved = round(sum(r.estimated_monthly_units_saved * 2 for r in recs), 1)

    return SavingsResponse(
        high_consumption_detected=high_consumption,
        current_daily_avg_units=daily_avg,
        projected_cycle_units=projected_units,
        previous_cycle_units=prev_units,
        total_potential_bimonthly_savings_inr=total_savings_inr,
        total_potential_units_saved=total_units_saved,
        recommendations=recs,
        disclaimer="Estimated savings are indicative based on typical Tamil Nadu household/commercial load profiles and configured TNERC slab rates.",
    )
