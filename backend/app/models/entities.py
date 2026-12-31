from datetime import datetime
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database.session import Base


class Consumer(Base):
    __tablename__ = "consumers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    service_connection_number = Column(String(40), unique=True, nullable=False, index=True)
    mobile_number = Column(String(20), nullable=False)
    email = Column(String(160), unique=True, nullable=True, index=True)
    password_hash = Column(String(256), nullable=False)
    category = Column(String(40), nullable=False, default="LT-IA-DOMESTIC")  # LT-IA-DOMESTIC | LT-V-COMMERCIAL
    sanctioned_load_kw = Column(Float, nullable=False, default=2.0)
    location = Column(String(160), nullable=False, default="Chennai, Tamil Nadu")
    district = Column(String(80), nullable=False, default="Chennai")
    billing_cycle_days = Column(Integer, nullable=False, default=60)
    is_demo = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    usage_records = relationship("UsageRecord", back_populates="consumer", cascade="all, delete-orphan")
    bills = relationship("Bill", back_populates="consumer", cascade="all, delete-orphan")
    forecasts = relationship("ForecastHistory", back_populates="consumer", cascade="all, delete-orphan")
    budgets = relationship("Budget", back_populates="consumer", cascade="all, delete-orphan")


class UsageRecord(Base):
    __tablename__ = "usage_records"

    id = Column(Integer, primary_key=True, index=True)
    consumer_id = Column(Integer, ForeignKey("consumers.id"), nullable=False, index=True)
    record_date = Column(Date, nullable=False, index=True)
    previous_reading = Column(Float, nullable=True)
    current_reading = Column(Float, nullable=True)
    units_consumed = Column(Float, nullable=False)
    source = Column(String(40), nullable=False, default="manual")  # manual | meter_reading | demo_seed | bill_import
    notes = Column(String(255), nullable=True)
    is_demo = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    consumer = relationship("Consumer", back_populates="usage_records")


class Bill(Base):
    __tablename__ = "bills"

    id = Column(Integer, primary_key=True, index=True)
    consumer_id = Column(Integer, ForeignKey("consumers.id"), nullable=False, index=True)
    bill_number = Column(String(64), nullable=True)
    billing_period_start = Column(Date, nullable=False)
    billing_period_end = Column(Date, nullable=False)
    previous_meter_reading = Column(Float, nullable=False)
    current_meter_reading = Column(Float, nullable=False)
    units_consumed = Column(Float, nullable=False)
    bill_amount = Column(Float, nullable=False)
    subsidy_amount = Column(Float, nullable=False, default=0.0)
    fixed_charges = Column(Float, nullable=False, default=0.0)
    electricity_tax = Column(Float, nullable=False, default=0.0)
    source_type = Column(String(30), nullable=False, default="manual")  # manual | pdf_upload | image_upload | demo_seed
    file_name = Column(String(255), nullable=True)
    file_path = Column(String(500), nullable=True)
    ocr_raw_text = Column(Text, nullable=True)
    ocr_confidence_note = Column(String(255), nullable=True)
    is_verified = Column(Boolean, nullable=False, default=True)
    is_demo = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    consumer = relationship("Consumer", back_populates="bills")


class ForecastHistory(Base):
    __tablename__ = "forecast_history"

    id = Column(Integer, primary_key=True, index=True)
    consumer_id = Column(Integer, ForeignKey("consumers.id"), nullable=False, index=True)
    cycle_start = Column(Date, nullable=False)
    cycle_end = Column(Date, nullable=False)
    days_elapsed = Column(Integer, nullable=False)
    days_remaining = Column(Integer, nullable=False)
    units_so_far = Column(Float, nullable=False)
    daily_average_units = Column(Float, nullable=False)
    predicted_cycle_units = Column(Float, nullable=False)
    estimated_bill_amount = Column(Float, nullable=False)
    algorithm_name = Column(String(80), nullable=False, default="transparent_daily_average_v1")
    explanation = Column(Text, nullable=False)
    is_demo = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    consumer = relationship("Consumer", back_populates="forecasts")


class Budget(Base):
    __tablename__ = "budgets"

    id = Column(Integer, primary_key=True, index=True)
    consumer_id = Column(Integer, ForeignKey("consumers.id"), nullable=False, index=True)
    cycle_label = Column(String(60), nullable=False, default="Current Bimonthly Cycle")
    budget_amount_inr = Column(Float, nullable=False, default=1800.0)
    unit_threshold = Column(Float, nullable=False, default=450.0)
    alert_at_percent = Column(Float, nullable=False, default=80.0)
    alerts_enabled = Column(Boolean, nullable=False, default=True)
    is_demo = Column(Boolean, nullable=False, default=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    consumer = relationship("Consumer", back_populates="budgets")


class TariffConfig(Base):
    __tablename__ = "tariff_configs"

    id = Column(Integer, primary_key=True, index=True)
    version_code = Column(String(64), unique=True, nullable=False, index=True)
    category = Column(String(40), nullable=False, index=True)  # LT-IA-DOMESTIC | LT-V-COMMERCIAL
    title = Column(String(160), nullable=False)
    effective_from = Column(Date, nullable=False)
    source_reference = Column(String(255), nullable=False)
    is_official_verified = Column(Boolean, nullable=False, default=True)
    disclaimer_label = Column(String(160), nullable=False, default="DEMO ESTIMATE")
    slabs_json = Column(Text, nullable=False)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
