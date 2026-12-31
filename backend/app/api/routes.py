from datetime import date
from pathlib import Path
import uuid
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_active_consumer
from app.core.config import settings
from app.core.security import create_access_token, hash_password, verify_password
from app.database.session import get_db
from app.models.entities import Bill, Budget, Consumer, TariffConfig, UsageRecord
from app.providers.tnpdcl_provider import get_provider_status_summary
from app.schemas.schemas import (
    AuthResponse,
    BillEstimateRequest,
    BillEstimateResponse,
    BillManualCreate,
    BillOut,
    BillUploadResponse,
    BillVerifyRequest,
    BudgetStatusOut,
    BudgetUpsert,
    ConsumerProfileOut,
    ConsumerProfileUpdate,
    ForecastRequest,
    ForecastResponse,
    LoginRequest,
    RegisterRequest,
    SavingsResponse,
    UsageCreate,
    UsageRecordOut,
)
from app.services.dashboard_service import build_budget_status, get_dashboard_payload
from app.services.forecast_service import run_transparent_forecast
from app.services.ocr_service import extract_bill_fields
from app.services.savings_service import generate_savings_recommendations
from app.services.tariff_engine import calculate_tn_bill

router = APIRouter(prefix="/api/v1")


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    consumer_count = db.query(Consumer).count()
    tariff_count = db.query(TariffConfig).count()
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "database": "connected",
        "consumers": consumer_count,
        "tariff_configs": tariff_count,
    }


# --- Authentication (Password + Signed Token; never service connection number alone) ---
@router.post("/auth/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    ident = payload.identifier.strip().lower()
    consumer = (
        db.query(Consumer)
        .filter((Consumer.email == ident) | (Consumer.mobile_number == payload.identifier.strip()))
        .first()
    )
    if not consumer or not verify_password(payload.password, consumer.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/mobile or password.",
        )
    token = create_access_token(str(consumer.id), {"category": consumer.category, "is_demo": consumer.is_demo})
    return AuthResponse(access_token=token, consumer=ConsumerProfileOut.model_validate(consumer))


@router.post("/auth/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email_norm = payload.email.strip().lower()
    if db.query(Consumer).filter(Consumer.email == email_norm).first():
        raise HTTPException(status_code=400, detail="An account with this email already exists.")
    if db.query(Consumer).filter(Consumer.service_connection_number == payload.service_connection_number.strip()).first():
        raise HTTPException(status_code=400, detail="This service connection number is already registered.")

    consumer = Consumer(
        name=payload.name.strip(),
        service_connection_number=payload.service_connection_number.strip(),
        mobile_number=payload.mobile_number.strip(),
        email=email_norm,
        password_hash=hash_password(payload.password),
        category=payload.category,
        sanctioned_load_kw=payload.sanctioned_load_kw,
        location=payload.location.strip(),
        district=payload.district.strip(),
        billing_cycle_days=payload.billing_cycle_days,
        is_demo=False,
    )
    db.add(consumer)
    db.commit()
    db.refresh(consumer)
    token = create_access_token(str(consumer.id), {"category": consumer.category, "is_demo": False})
    return AuthResponse(access_token=token, consumer=ConsumerProfileOut.model_validate(consumer))


# --- Consumer Profile ---
@router.get("/consumer/profile", response_model=ConsumerProfileOut)
def get_consumer_profile(consumer: Consumer = Depends(get_active_consumer)):
    return ConsumerProfileOut.model_validate(consumer)


@router.put("/consumer/profile", response_model=ConsumerProfileOut)
def update_consumer_profile(
    payload: ConsumerProfileUpdate,
    consumer: Consumer = Depends(get_active_consumer),
    db: Session = Depends(get_db),
):
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(consumer, field, value)
    db.commit()
    db.refresh(consumer)
    return ConsumerProfileOut.model_validate(consumer)


# --- Dashboard ---
@router.get("/dashboard")
def get_dashboard(
    consumer: Consumer = Depends(get_active_consumer),
    db: Session = Depends(get_db),
):
    return get_dashboard_payload(db, consumer)


# --- Usage Tracking ---
@router.post("/usage", response_model=UsageRecordOut, status_code=status.HTTP_201_CREATED)
def create_usage_record(
    payload: UsageCreate,
    consumer: Consumer = Depends(get_active_consumer),
    db: Session = Depends(get_db),
):
    units = payload.units_consumed
    if units is None:
        if payload.previous_reading is not None and payload.current_reading is not None:
            if payload.current_reading < payload.previous_reading:
                raise HTTPException(status_code=400, detail="Current meter reading cannot be less than previous reading.")
            units = round(payload.current_reading - payload.previous_reading, 2)
        else:
            raise HTTPException(status_code=400, detail="Provide units_consumed or both previous_reading and current_reading.")

    record = UsageRecord(
        consumer_id=consumer.id,
        record_date=payload.record_date,
        previous_reading=payload.previous_reading,
        current_reading=payload.current_reading,
        units_consumed=units,
        source=payload.source,
        notes=payload.notes,
        is_demo=False,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return UsageRecordOut.model_validate(record)


@router.get("/usage/history", response_model=list[UsageRecordOut])
def get_usage_history(
    limit: int = 60,
    consumer: Consumer = Depends(get_active_consumer),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(UsageRecord)
        .filter(UsageRecord.consumer_id == consumer.id)
        .order_by(UsageRecord.record_date.desc())
        .limit(min(limit, 365))
        .all()
    )
    return [UsageRecordOut.model_validate(r) for r in rows]


# --- AI Usage Forecast ---
@router.post("/usage/forecast", response_model=ForecastResponse)
def forecast_usage(
    payload: ForecastRequest = ForecastRequest(),
    consumer: Consumer = Depends(get_active_consumer),
    db: Session = Depends(get_db),
):
    return run_transparent_forecast(
        db=db,
        consumer=consumer,
        cycle_start=payload.cycle_start,
        cycle_end=payload.cycle_end,
        override_units_so_far=payload.current_cycle_units,
        save_history=True,
    )


# --- Bills Management & Upload ---
@router.get("/bills", response_model=list[BillOut])
def list_bills(
    consumer: Consumer = Depends(get_active_consumer),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Bill)
        .filter(Bill.consumer_id == consumer.id)
        .order_by(Bill.billing_period_end.desc())
        .all()
    )
    return [BillOut.model_validate(b) for b in rows]


@router.post("/bills/manual", response_model=BillOut, status_code=status.HTTP_201_CREATED)
def create_manual_bill(
    payload: BillManualCreate,
    consumer: Consumer = Depends(get_active_consumer),
    db: Session = Depends(get_db),
):
    if payload.current_meter_reading < payload.previous_meter_reading:
        raise HTTPException(status_code=400, detail="Current meter reading cannot be less than previous meter reading.")
    if payload.billing_period_end < payload.billing_period_start:
        raise HTTPException(status_code=400, detail="Billing period end date cannot be before start date.")

    units = payload.units_consumed
    if units is None:
        units = round(payload.current_meter_reading - payload.previous_meter_reading, 2)

    est = calculate_tn_bill(
        units=units,
        category=consumer.category,
        sanctioned_load_kw=consumer.sanctioned_load_kw,
        billing_cycle_days=max(30, (payload.billing_period_end - payload.billing_period_start).days + 1),
        db=db,
    )
    bill_amt = payload.bill_amount if payload.bill_amount is not None else est.total_estimated_bill_inr

    bill = Bill(
        consumer_id=consumer.id,
        bill_number=payload.bill_number or f"MAN-{date.today().strftime('%Y%m%d')}",
        billing_period_start=payload.billing_period_start,
        billing_period_end=payload.billing_period_end,
        previous_meter_reading=payload.previous_meter_reading,
        current_meter_reading=payload.current_meter_reading,
        units_consumed=units,
        bill_amount=bill_amt,
        subsidy_amount=est.government_subsidy_inr,
        fixed_charges=est.fixed_charges_inr,
        electricity_tax=est.electricity_tax_inr,
        source_type="manual",
        is_verified=payload.is_verified,
        is_demo=False,
    )
    db.add(bill)
    db.commit()
    db.refresh(bill)
    return BillOut.model_validate(bill)


@router.post("/bills/upload", response_model=BillUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_bill(
    file: UploadFile = File(...),
    consumer: Consumer = Depends(get_active_consumer),
    db: Session = Depends(get_db),
):
    allowed_exts = {".pdf", ".jpg", ".jpeg", ".png"}
    orig_name = file.filename or "bill_upload"
    ext = Path(orig_name).suffix.lower()
    if ext not in allowed_exts:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file format. Please upload a PDF, JPG, or PNG electricity bill.",
        )

    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    content = await file.read(max_bytes + 1)
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File size exceeds {settings.MAX_UPLOAD_MB} MB limit.",
        )

    # Validate file magic bytes to prevent spoofed file extensions
    is_valid_magic = (
        (ext == ".pdf" and content.startswith(b"%PDF"))
        or (ext in {".jpg", ".jpeg"} and content.startswith(b"\xff\xd8\xff"))
        or (ext == ".png" and content.startswith(b"\x89PNG\r\n\x1a\n"))
    )
    if not is_valid_magic:
        raise HTTPException(
            status_code=400,
            detail="File content does not match its PDF/JPG/PNG extension.",
        )

    safe_name = f"{uuid.uuid4().hex}{ext}"
    dest_path = Path(settings.UPLOAD_DIR) / safe_name
    dest_path.write_bytes(content)

    extracted = extract_bill_fields(dest_path, file.content_type or "")
    units = float(extracted.get("units_consumed") or 0.0)
    est = calculate_tn_bill(units=units, category=consumer.category, sanctioned_load_kw=consumer.sanctioned_load_kw, db=db)
    bill_amount = float(extracted.get("bill_amount") or est.total_estimated_bill_inr)

    bill = Bill(
        consumer_id=consumer.id,
        bill_number=extracted.get("bill_number"),
        billing_period_start=date.fromisoformat(extracted["billing_period_start"]),
        billing_period_end=date.fromisoformat(extracted["billing_period_end"]),
        previous_meter_reading=float(extracted.get("previous_meter_reading") or 0.0),
        current_meter_reading=float(extracted.get("current_meter_reading") or 0.0),
        units_consumed=units,
        bill_amount=bill_amount,
        subsidy_amount=est.government_subsidy_inr,
        fixed_charges=est.fixed_charges_inr,
        electricity_tax=est.electricity_tax_inr,
        source_type="pdf_upload" if ext == ".pdf" else "image_upload",
        file_name=orig_name,
        file_path=str(dest_path),
        ocr_raw_text=extracted.get("ocr_raw_text"),
        ocr_confidence_note=extracted.get("ocr_confidence_note"),
        is_verified=False,
        is_demo=False,
    )
    db.add(bill)
    db.commit()
    db.refresh(bill)

    return BillUploadResponse(
        bill=BillOut.model_validate(bill),
        extracted_fields=extracted,
        verification_required=True,
        message="Bill uploaded and parsed. Please verify the extracted fields below.",
    )


@router.put("/bills/{bill_id}/verify", response_model=BillOut)
def verify_uploaded_bill(
    bill_id: int,
    payload: BillVerifyRequest,
    consumer: Consumer = Depends(get_active_consumer),
    db: Session = Depends(get_db),
):
    bill = db.query(Bill).filter(Bill.id == bill_id, Bill.consumer_id == consumer.id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(bill, field, value)

    if bill.current_meter_reading < bill.previous_meter_reading:
        raise HTTPException(status_code=400, detail="Current meter reading cannot be less than previous reading.")

    db.commit()
    db.refresh(bill)
    return BillOut.model_validate(bill)


# --- Tamil Nadu Tariff Estimator ---
@router.post("/bills/estimate", response_model=BillEstimateResponse)
def estimate_bill(payload: BillEstimateRequest, db: Session = Depends(get_db)):
    return calculate_tn_bill(
        units=payload.units,
        category=payload.category,
        sanctioned_load_kw=payload.sanctioned_load_kw,
        billing_cycle_days=payload.billing_cycle_days,
        db=db,
    )


@router.get("/tariffs")
def list_tariff_configs(db: Session = Depends(get_db)):
    rows = db.query(TariffConfig).order_by(TariffConfig.category.asc()).all()
    return [
        {
            "version_code": r.version_code,
            "category": r.category,
            "title": r.title,
            "effective_from": r.effective_from.isoformat(),
            "source_reference": r.source_reference,
            "is_official_verified": r.is_official_verified,
            "disclaimer_label": r.disclaimer_label,
            "is_active": r.is_active,
        }
        for r in rows
    ]


# --- AI Savings Advisor ---
@router.get("/savings/recommendations", response_model=SavingsResponse)
def get_savings_recommendations(
    consumer: Consumer = Depends(get_active_consumer),
    db: Session = Depends(get_db),
):
    return generate_savings_recommendations(db, consumer)


# --- Budget Alerts ---
@router.get("/budget", response_model=BudgetStatusOut)
def get_budget_status(
    consumer: Consumer = Depends(get_active_consumer),
    db: Session = Depends(get_db),
):
    return build_budget_status(db, consumer)


@router.post("/budget", response_model=BudgetStatusOut)
def upsert_budget(
    payload: BudgetUpsert,
    consumer: Consumer = Depends(get_active_consumer),
    db: Session = Depends(get_db),
):
    budget = (
        db.query(Budget)
        .filter(Budget.consumer_id == consumer.id)
        .order_by(Budget.updated_at.desc())
        .first()
    )
    if budget:
        budget.cycle_label = payload.cycle_label
        budget.budget_amount_inr = payload.budget_amount_inr
        budget.unit_threshold = payload.unit_threshold
        budget.alert_at_percent = payload.alert_at_percent
        budget.alerts_enabled = payload.alerts_enabled
        budget.is_demo = False
    else:
        budget = Budget(
            consumer_id=consumer.id,
            cycle_label=payload.cycle_label,
            budget_amount_inr=payload.budget_amount_inr,
            unit_threshold=payload.unit_threshold,
            alert_at_percent=payload.alert_at_percent,
            alerts_enabled=payload.alerts_enabled,
            is_demo=False,
        )
        db.add(budget)
    db.commit()
    return build_budget_status(db, consumer)


# --- TNPDCL Provider Architecture ---
@router.get("/providers/tnpdcl/status")
def tnpdcl_provider_status():
    return get_provider_status_summary()
