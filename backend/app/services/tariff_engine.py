import json
from datetime import date
from typing import Any, Optional
from sqlalchemy.orm import Session

from app.models.entities import TariffConfig
from app.schemas.schemas import BillEstimateResponse, SlabLineItem


DEFAULT_TARIFF_SLABS: dict[str, dict[str, Any]] = {
    "LT-IA-DOMESTIC": {
        "version_code": "TNERC-SM-TO-7-2026-LT1A",
        "title": "TNPDCL / TNERC LT-IA Domestic (Bi-Monthly) Tariff Order No. 7 of 2026",
        "effective_from": date(2026, 7, 1),
        "source_reference": "TNPDCL / TNERC Suo-Motu Tariff Order No. 7 of 2026 (Effective 01-07-2026, with TN Govt Subsidy)",
        "is_official_verified": True,
        "disclaimer_label": "DEMO ESTIMATE",
        "config": {
            "cycle_type": "bimonthly",
            "tier_le_500": [
                {"label": "0 - 100 units (Free)", "min": 0, "max": 100, "approved": 4.95, "payable": 0.00},
                {"label": "101 - 200 units", "min": 100, "max": 200, "approved": 4.95, "payable": 2.35},
                {"label": "201 - 400 units", "min": 200, "max": 400, "approved": 4.95, "payable": 4.70},
                {"label": "401 - 500 units", "min": 400, "max": 500, "approved": 6.65, "payable": 6.30},
            ],
            "tier_gt_500": [
                {"label": "0 - 100 units (Free)", "min": 0, "max": 100, "approved": 4.95, "payable": 0.00},
                {"label": "101 - 400 units", "min": 100, "max": 400, "approved": 4.95, "payable": 4.70},
                {"label": "401 - 500 units", "min": 400, "max": 500, "approved": 6.65, "payable": 6.30},
                {"label": "501 - 600 units", "min": 500, "max": 600, "approved": 8.40, "payable": 8.40},
                {"label": "601 - 800 units", "min": 600, "max": 800, "approved": 9.45, "payable": 9.45},
                {"label": "801 - 1000 units", "min": 800, "max": 1000, "approved": 10.50, "payable": 10.50},
                {"label": "Above 1000 units", "min": 1000, "max": None, "approved": 11.55, "payable": 11.55},
            ],
            "fixed_charge_per_kw_month": 0.0,
            "electricity_tax_rate": 0.0,
            "tax_source": "Exempted for LT-IA Domestic under TN Tax on Consumption or Sale of Electricity Act, 2003",
            "tax_effective_date": "2003-06-16",
        },
    },
    "LT-V-COMMERCIAL": {
        "version_code": "TNERC-SM-TO-7-2026-LTV",
        "title": "TNPDCL / TNERC LT-V Commercial (Bi-Monthly) Tariff Order No. 7 of 2026",
        "effective_from": date(2026, 7, 1),
        "source_reference": "TNPDCL / TNERC Suo-Motu Tariff Order No. 7 of 2026 (Effective 01-07-2026)",
        "is_official_verified": True,
        "disclaimer_label": "DEMO ESTIMATE",
        "config": {
            "cycle_type": "bimonthly",
            "le_100_rate": 6.65,
            "gt_100_flat_rate": 10.45,
            "fixed_charge_tiers_per_kw_month": [
                {"max_kw": 50, "rate": 110.0},
                {"max_kw": 112, "rate": 332.0},
                {"max_kw": None, "rate": 608.0},
            ],
            "electricity_tax_rate": 0.05,
            "tax_source": "Tamil Nadu Tax on Consumption or Sale of Electricity Act, 2003 (Section 3 — 5% ad valorem on energy charges)",
            "tax_effective_date": "2003-06-16 (continued under Tariff Order No. 7 of 2026, eff. 2026-07-01)",
        },
    },
}


def seed_tariff_configs(db: Session) -> None:
    """Ensure 2026 versioned tariff configurations are active in SQLite."""
    for category, meta in DEFAULT_TARIFF_SLABS.items():
        # Deactivate older tariff versions for this category so 2026 order takes precedence
        db.query(TariffConfig).filter(
            TariffConfig.category == category,
            TariffConfig.version_code != meta["version_code"],
        ).update({"is_active": False})

        existing = (
            db.query(TariffConfig)
            .filter(TariffConfig.version_code == meta["version_code"])
            .first()
        )
        if not existing:
            db.add(
                TariffConfig(
                    version_code=meta["version_code"],
                    category=category,
                    title=meta["title"],
                    effective_from=meta["effective_from"],
                    source_reference=meta["source_reference"],
                    is_official_verified=meta["is_official_verified"],
                    disclaimer_label=meta["disclaimer_label"],
                    slabs_json=json.dumps(meta["config"]),
                    is_active=True,
                )
            )
        else:
            existing.title = meta["title"]
            existing.effective_from = meta["effective_from"]
            existing.source_reference = meta["source_reference"]
            existing.slabs_json = json.dumps(meta["config"])
            existing.is_active = True
    db.commit()


def _get_active_tariff(db: Optional[Session], category: str) -> tuple[str, str, bool, str, dict[str, Any]]:
    norm_cat = category.upper().strip()
    if norm_cat not in DEFAULT_TARIFF_SLABS:
        norm_cat = "LT-IA-DOMESTIC"

    if db is not None:
        row = (
            db.query(TariffConfig)
            .filter(TariffConfig.category == norm_cat, TariffConfig.is_active == True)  # noqa: E712
            .order_by(TariffConfig.effective_from.desc())
            .first()
        )
        if row:
            return (
                row.version_code,
                row.title,
                row.is_official_verified,
                row.disclaimer_label,
                json.loads(row.slabs_json),
            )

    meta = DEFAULT_TARIFF_SLABS[norm_cat]
    return (
        meta["version_code"],
        meta["title"],
        meta["is_official_verified"],
        meta["disclaimer_label"],
        meta["config"],
    )


def calculate_tn_bill(
    units: float,
    category: str = "LT-IA-DOMESTIC",
    sanctioned_load_kw: float = 2.0,
    billing_cycle_days: int = 60,
    db: Optional[Session] = None,
) -> BillEstimateResponse:
    """
    Calculate Tamil Nadu electricity bill estimate using versioned TNERC slab rules.
    Always returns explicit DEMO ESTIMATE labelling so indicative calculations are never
    confused with official TNPDCL bills.
    """
    units = max(0.0, round(float(units), 2))
    norm_cat = category.upper().strip()
    if norm_cat not in ("LT-IA-DOMESTIC", "LT-V-COMMERCIAL"):
        norm_cat = "LT-IA-DOMESTIC"

    version_code, title, is_verified, label, cfg = _get_active_tariff(db, norm_cat)
    breakdown: list[SlabLineItem] = []
    gross_energy = 0.0
    net_energy = 0.0
    subsidy_total = 0.0
    fixed_charges = 0.0
    electricity_tax = 0.0
    cliff_warning: Optional[str] = None

    if norm_cat == "LT-IA-DOMESTIC":
        slabs = cfg["tier_le_500"] if units <= 500 else cfg["tier_gt_500"]
        for s in slabs:
            s_min = float(s["min"])
            s_max = float(s["max"]) if s["max"] is not None else float("inf")
            if units <= s_min:
                continue
            in_slab = min(units, s_max) - s_min
            if in_slab <= 0:
                continue
            approved = float(s["approved"])
            payable = float(s["payable"])
            subsidy_rate = max(0.0, round(approved - payable, 2))
            gross_amt = round(in_slab * approved, 2)
            net_amt = round(in_slab * payable, 2)
            sub_amt = round(gross_amt - net_amt, 2)

            gross_energy += gross_amt
            net_energy += net_amt
            subsidy_total += sub_amt
            breakdown.append(
                SlabLineItem(
                    slab_label=s["label"],
                    units_in_slab=round(in_slab, 2),
                    approved_rate_inr=approved,
                    subsidy_rate_inr=subsidy_rate,
                    payable_rate_inr=payable,
                    gross_amount_inr=gross_amt,
                    subsidy_amount_inr=sub_amt,
                    net_amount_inr=net_amt,
                )
            )

        if 450 <= units <= 500:
            cliff_warning = (
                "Approaching Tamil Nadu's 500-unit bi-monthly cliff: crossing 500 units reduces free "
                "subsidized units from 200 to 100 and increases the bill by ~₹243+ immediately."
            )
        elif 500 < units <= 540:
            cliff_warning = (
                "Just above the 500-unit bi-monthly threshold: trimming usage back to <=500 units "
                "can save ₹240+ in lost subsidy."
            )
    else:
        # LT-V Commercial: non-telescopic threshold + kW fixed charges + 5% electricity tax
        rate = float(cfg["le_100_rate"]) if units <= 100 else float(cfg["gt_100_flat_rate"])
        slab_label = "0 - 100 units (Commercial)" if units <= 100 else "Above 100 units (Flat Commercial Rate)"
        net_amt = round(units * rate, 2)
        gross_energy = net_amt
        net_energy = net_amt
        breakdown.append(
            SlabLineItem(
                slab_label=slab_label,
                units_in_slab=units,
                approved_rate_inr=rate,
                subsidy_rate_inr=0.0,
                payable_rate_inr=rate,
                gross_amount_inr=net_amt,
                subsidy_amount_inr=0.0,
                net_amount_inr=net_amt,
            )
        )
        months = max(1.0, round(billing_cycle_days / 30.0, 2))
        fixed_rate = 110.0
        for tier in cfg["fixed_charge_tiers_per_kw_month"]:
            if tier["max_kw"] is None or sanctioned_load_kw <= float(tier["max_kw"]):
                fixed_rate = float(tier["rate"])
                break
        fixed_charges = round(sanctioned_load_kw * fixed_rate * months, 2)
        electricity_tax = round(net_energy * float(cfg.get("electricity_tax_rate", 0.05)), 2)

    total_bill = round(net_energy + fixed_charges + electricity_tax, 2)
    eff_rate = round(total_bill / units, 2) if units > 0 else 0.0
    tax_rate_pct = round(float(cfg.get("electricity_tax_rate", 0.0)) * 100.0, 2)
    tax_source = str(cfg.get("tax_source", "TN Electricity Tax Notification"))
    tax_effective_date = str(cfg.get("tax_effective_date", "2026-07-01"))

    return BillEstimateResponse(
        units=units,
        category=norm_cat,
        tariff_version=version_code,
        tariff_title=title,
        calculation_label="DEMO ESTIMATE",
        is_official_verified=is_verified,
        disclaimer=(
            "DEMO ESTIMATE: Indicative calculation using TNPDCL / TNERC Suo-Motu Tariff Order No. 7 "
            "of 2026 (eff. 01-07-2026). Always verify ToD surcharges and final levies against your official TNPDCL bill."
        ),
        energy_charges_gross_inr=round(gross_energy, 2),
        government_subsidy_inr=round(subsidy_total, 2),
        energy_charges_net_inr=round(net_energy, 2),
        fixed_charges_inr=round(fixed_charges, 2),
        electricity_tax_inr=round(electricity_tax, 2),
        tax_rate_percent=tax_rate_pct,
        tax_source=tax_source,
        tax_effective_date=tax_effective_date,
        total_estimated_bill_inr=total_bill,
        effective_rate_per_unit_inr=eff_rate,
        cliff_warning=cliff_warning,
        slab_breakdown=breakdown,
    )
