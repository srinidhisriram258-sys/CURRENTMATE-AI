from datetime import date, datetime
from typing import Any, Optional
from pydantic import BaseModel, Field, field_validator


# --- Auth & Consumer ---
class LoginRequest(BaseModel):
    identifier: str = Field(..., min_length=3, description="Email or mobile number")
    password: str = Field(..., min_length=4)


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    service_connection_number: str = Field(..., min_length=5, max_length=40)
    mobile_number: str = Field(..., min_length=10, max_length=20)
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=6, max_length=128)
    category: str = Field(default="LT-IA-DOMESTIC")
    sanctioned_load_kw: float = Field(default=2.0, gt=0, le=500)
    location: str = Field(default="Chennai, Tamil Nadu", max_length=160)
    district: str = Field(default="Chennai", max_length=80)
    billing_cycle_days: int = Field(default=60, ge=30, le=62)


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    consumer: "ConsumerProfileOut"


class ConsumerProfileOut(BaseModel):
    id: int
    name: str
    service_connection_number: str
    mobile_number: str
    email: Optional[str] = None
    category: str
    sanctioned_load_kw: float
    location: str
    district: str
    billing_cycle_days: int
    is_demo: bool
    auth_note: str = "Authenticated via password + signed bearer token (service connection number alone is never accepted)."

    model_config = {"from_attributes": True}


class ConsumerProfileUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    mobile_number: Optional[str] = Field(default=None, min_length=10, max_length=20)
    category: Optional[str] = None
    sanctioned_load_kw: Optional[float] = Field(default=None, gt=0, le=500)
    location: Optional[str] = Field(default=None, max_length=160)
    district: Optional[str] = Field(default=None, max_length=80)
    billing_cycle_days: Optional[int] = Field(default=None, ge=30, le=62)


# --- Usage ---
class UsageCreate(BaseModel):
    record_date: date
    previous_reading: Optional[float] = Field(default=None, ge=0)
    current_reading: Optional[float] = Field(default=None, ge=0)
    units_consumed: Optional[float] = Field(default=None, ge=0)
    source: str = Field(default="manual")
    notes: Optional[str] = Field(default=None, max_length=255)

    @field_validator("units_consumed")
    @classmethod
    def check_units(cls, v: Optional[float]) -> Optional[float]:
        if v is not None and v > 50000:
            raise ValueError("Units consumed seems unrealistically high for a single entry.")
        return v


class UsageRecordOut(BaseModel):
    id: int
    record_date: date
    previous_reading: Optional[float] = None
    current_reading: Optional[float] = None
    units_consumed: float
    source: str
    notes: Optional[str] = None
    is_demo: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Tariff & Bill Estimation ---
class BillEstimateRequest(BaseModel):
    units: float = Field(..., ge=0, le=100000)
    category: str = Field(default="LT-IA-DOMESTIC")
    sanctioned_load_kw: float = Field(default=2.0, gt=0, le=500)
    billing_cycle_days: int = Field(default=60, ge=30, le=62)


class SlabLineItem(BaseModel):
    slab_label: str
    units_in_slab: float
    approved_rate_inr: float
    subsidy_rate_inr: float
    payable_rate_inr: float
    gross_amount_inr: float
    subsidy_amount_inr: float
    net_amount_inr: float


class BillEstimateResponse(BaseModel):
    units: float
    category: str
    tariff_version: str
    tariff_title: str
    calculation_label: str
    is_official_verified: bool
    disclaimer: str
    energy_charges_gross_inr: float
    government_subsidy_inr: float
    energy_charges_net_inr: float
    fixed_charges_inr: float
    electricity_tax_inr: float
    tax_rate_percent: float = 0.0
    tax_source: str = ""
    tax_effective_date: str = ""
    total_estimated_bill_inr: float
    effective_rate_per_unit_inr: float
    cliff_warning: Optional[str] = None
    slab_breakdown: list[SlabLineItem]


# --- Bills & Upload ---
class BillManualCreate(BaseModel):
    bill_number: Optional[str] = Field(default=None, max_length=64)
    billing_period_start: date
    billing_period_end: date
    previous_meter_reading: float = Field(..., ge=0)
    current_meter_reading: float = Field(..., ge=0)
    units_consumed: Optional[float] = Field(default=None, ge=0)
    bill_amount: Optional[float] = Field(default=None, ge=0)
    is_verified: bool = True


class BillVerifyRequest(BaseModel):
    bill_number: Optional[str] = None
    billing_period_start: Optional[date] = None
    billing_period_end: Optional[date] = None
    previous_meter_reading: Optional[float] = Field(default=None, ge=0)
    current_meter_reading: Optional[float] = Field(default=None, ge=0)
    units_consumed: Optional[float] = Field(default=None, ge=0)
    bill_amount: Optional[float] = Field(default=None, ge=0)
    is_verified: bool = True


class BillOut(BaseModel):
    id: int
    bill_number: Optional[str] = None
    billing_period_start: date
    billing_period_end: date
    previous_meter_reading: float
    current_meter_reading: float
    units_consumed: float
    bill_amount: float
    subsidy_amount: float
    fixed_charges: float
    electricity_tax: float
    source_type: str
    file_name: Optional[str] = None
    ocr_raw_text: Optional[str] = None
    ocr_confidence_note: Optional[str] = None
    is_verified: bool
    is_demo: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class BillUploadResponse(BaseModel):
    bill: BillOut
    extracted_fields: dict[str, Any]
    verification_required: bool
    message: str


# --- Forecast ---
class ForecastRequest(BaseModel):
    cycle_start: Optional[date] = None
    cycle_end: Optional[date] = None
    current_cycle_units: Optional[float] = Field(default=None, ge=0)


class ForecastResponse(BaseModel):
    cycle_start: date
    cycle_end: date
    days_elapsed: int
    days_remaining: int
    total_cycle_days: int
    units_so_far: float
    daily_average_units: float
    predicted_cycle_units: float
    previous_cycle_units: Optional[float] = None
    delta_vs_previous_percent: Optional[float] = None
    estimated_bill: BillEstimateResponse
    algorithm_name: str
    explanation: str
    methodology_steps: list[str]
    disclaimer: str


# --- Budget ---
class BudgetUpsert(BaseModel):
    cycle_label: str = Field(default="Current Bimonthly Cycle", max_length=60)
    budget_amount_inr: float = Field(..., gt=0, le=1000000)
    unit_threshold: float = Field(..., gt=0, le=100000)
    alert_at_percent: float = Field(default=80.0, ge=10, le=100)
    alerts_enabled: bool = True


class BudgetStatusOut(BaseModel):
    cycle_label: str
    budget_amount_inr: float
    unit_threshold: float
    alert_at_percent: float
    alerts_enabled: bool
    current_estimated_spend_inr: float
    projected_spend_inr: float
    budget_used_percent: float
    projected_budget_percent: float
    current_units: float
    projected_units: float
    status: str  # "on_track" | "warning" | "overspending"
    alerts: list[dict[str, str]]
    is_demo: bool


# --- Savings ---
class SavingsRecommendation(BaseModel):
    id: str
    title: str
    category: str
    priority: str  # "high" | "medium" | "low"
    description: str
    estimated_monthly_units_saved: float
    estimated_bimonthly_savings_inr: float
    action_steps: list[str]


class SavingsResponse(BaseModel):
    high_consumption_detected: bool
    current_daily_avg_units: float
    projected_cycle_units: float
    previous_cycle_units: Optional[float] = None
    total_potential_bimonthly_savings_inr: float
    total_potential_units_saved: float
    recommendations: list[SavingsRecommendation]
    disclaimer: str
