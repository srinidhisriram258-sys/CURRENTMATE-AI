from datetime import date, timedelta
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.database.session import Base, engine
from app.models.entities import Bill, Budget, Consumer, UsageRecord
from app.services.tariff_engine import calculate_tn_bill, seed_tariff_configs


def init_database(db: Session) -> None:
    """Create tables and seed clearly labelled demo data if enabled and empty."""
    Base.metadata.create_all(bind=engine)
    seed_tariff_configs(db)

    if not settings.SEED_DEMO_DATA:
        return

    existing_consumer = db.query(Consumer).first()
    if existing_consumer:
        return

    demo_consumer = Consumer(
        name="Karthik Sundaram (Demo)",
        service_connection_number="09-245-012-1847",
        mobile_number="+91 98400 12345",
        email="demo@currentmate.in",
        password_hash=hash_password("DemoUser@2026"),
        category="LT-IA-DOMESTIC",
        sanctioned_load_kw=3.0,
        location="Adyar, Chennai, Tamil Nadu",
        district="Chennai",
        billing_cycle_days=60,
        is_demo=True,
    )
    db.add(demo_consumer)
    db.flush()

    today = date.today()
    # Seed 3 historical bi-monthly demo bills ending 32 days ago
    last_bill_end = today - timedelta(days=32)
    demo_bills_spec = [
        (last_bill_end - timedelta(days=179), last_bill_end - timedelta(days=120), 14120.0, 14532.0, 412.0, "TNPDCL-DEMO-2026-01"),
        (last_bill_end - timedelta(days=119), last_bill_end - timedelta(days=60), 14532.0, 15000.0, 468.0, "TNPDCL-DEMO-2026-02"),
        (last_bill_end - timedelta(days=59), last_bill_end, 15000.0, 15446.0, 446.0, "TNPDCL-DEMO-2026-03"),
    ]
    for start_d, end_d, prev_r, curr_r, units, bno in demo_bills_spec:
        est = calculate_tn_bill(units=units, category="LT-IA-DOMESTIC", sanctioned_load_kw=3.0, billing_cycle_days=60, db=db)
        db.add(
            Bill(
                consumer_id=demo_consumer.id,
                bill_number=bno,
                billing_period_start=start_d,
                billing_period_end=end_d,
                previous_meter_reading=prev_r,
                current_meter_reading=curr_r,
                units_consumed=units,
                bill_amount=est.total_estimated_bill_inr,
                subsidy_amount=est.government_subsidy_inr,
                fixed_charges=est.fixed_charges_inr,
                electricity_tax=est.electricity_tax_inr,
                source_type="demo_seed",
                ocr_confidence_note="Demo historical bill seeded for initial dashboard evaluation.",
                is_verified=True,
                is_demo=True,
            )
        )

    # Seed 31 days of daily usage in current cycle (since last_bill_end + 1)
    daily_pattern = [
        7.4, 7.8, 8.1, 7.5, 7.2, 8.6, 9.1,
        7.6, 7.9, 8.0, 7.4, 7.3, 8.8, 9.3,
        7.5, 7.7, 8.2, 7.9, 7.6, 8.9, 9.0,
        7.3, 7.8, 8.4, 8.1, 7.5, 8.7, 9.2,
        7.6, 8.0, 8.3,
    ]
    running_meter = 15446.0
    cycle_start = last_bill_end + timedelta(days=1)
    for idx, units in enumerate(daily_pattern):
        rec_date = cycle_start + timedelta(days=idx)
        if rec_date > today:
            break
        prev_m = running_meter
        running_meter = round(running_meter + units, 2)
        db.add(
            UsageRecord(
                consumer_id=demo_consumer.id,
                record_date=rec_date,
                previous_reading=prev_m,
                current_reading=running_meter,
                units_consumed=units,
                source="demo_seed",
                notes="Demo daily smart-meter sample",
                is_demo=True,
            )
        )

    db.add(
        Budget(
            consumer_id=demo_consumer.id,
            cycle_label="Current Bimonthly Cycle (Demo)",
            budget_amount_inr=1750.0,
            unit_threshold=480.0,
            alert_at_percent=80.0,
            alerts_enabled=True,
            is_demo=True,
        )
    )
    db.commit()
