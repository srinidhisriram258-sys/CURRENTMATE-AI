from pathlib import Path
import os
import sys
import io
import uuid

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))
os.environ["DATABASE_URL"] = f"sqlite:///{(BACKEND_DIR / 'test_currentmate.db').as_posix()}"

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402
from app.database.init_db import init_database  # noqa: E402
from app.database.session import SessionLocal  # noqa: E402


def _setup_db():
    db = SessionLocal()
    try:
        init_database(db)
    finally:
        db.close()


_setup_db()
client = TestClient(app)


def test_health_and_tariffs_metadata():
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["database"] == "connected"

    tariffs = client.get("/api/v1/tariffs")
    assert tariffs.status_code == 200
    active_codes = {t["version_code"] for t in tariffs.json() if t["is_active"]}
    assert "TNERC-SM-TO-7-2026-LT1A" in active_codes
    assert "TNERC-SM-TO-7-2026-LTV" in active_codes


def test_tariff_domestic_multiple_values():
    # 100 units -> Free (0.0)
    r100 = client.post("/api/v1/bills/estimate", json={"units": 100, "category": "LT-IA-DOMESTIC", "sanctioned_load_kw": 2.0, "billing_cycle_days": 60})
    assert r100.status_code == 200
    assert r100.json()["total_estimated_bill_inr"] == 0.0
    assert r100.json()["government_subsidy_inr"] == 495.0

    # 250 units -> 0-100: 0, 101-200: 235, 201-250: 50*4.70=235 => 470.0
    r250 = client.post("/api/v1/bills/estimate", json={"units": 250, "category": "LT-IA-DOMESTIC", "sanctioned_load_kw": 2.0, "billing_cycle_days": 60})
    assert r250.status_code == 200
    assert r250.json()["total_estimated_bill_inr"] == 470.0
    assert r250.json()["fixed_charges_inr"] == 0.0
    assert r250.json()["electricity_tax_inr"] == 0.0

    # 460 units -> 1553.0, subsidy 826.0, cliff warning present
    r460 = client.post("/api/v1/bills/estimate", json={"units": 460, "category": "LT-IA-DOMESTIC", "sanctioned_load_kw": 3.0, "billing_cycle_days": 60})
    assert r460.status_code == 200
    assert r460.json()["total_estimated_bill_inr"] == 1553.0
    assert r460.json()["government_subsidy_inr"] == 826.0
    assert r460.json()["cliff_warning"] is not None

    # 550 units -> 2460.0
    r550 = client.post("/api/v1/bills/estimate", json={"units": 550, "category": "LT-IA-DOMESTIC", "sanctioned_load_kw": 3.0, "billing_cycle_days": 60})
    assert r550.status_code == 200
    assert r550.json()["total_estimated_bill_inr"] == 2460.0
    assert r550.json()["calculation_label"] == "DEMO ESTIMATE"


def test_tariff_commercial_ltv_460_units_3kw_60days():
    res = client.post(
        "/api/v1/bills/estimate",
        json={"units": 460, "category": "LT-V-COMMERCIAL", "sanctioned_load_kw": 3.0, "billing_cycle_days": 60},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["tariff_version"] == "TNERC-SM-TO-7-2026-LTV"
    assert data["calculation_label"] == "DEMO ESTIMATE"
    assert data["energy_charges_net_inr"] == 4807.0
    assert data["fixed_charges_inr"] == 660.0
    assert data["electricity_tax_inr"] == 240.35
    assert data["total_estimated_bill_inr"] == 5707.35
    assert data["tax_rate_percent"] == 5.0
    assert "2003" in data["tax_source"]
    assert "2026" in data["tax_effective_date"]


def test_dashboard_and_forecast_and_invalid_inputs():
    dash = client.get("/api/v1/dashboard")
    assert dash.status_code == 200
    d = dash.json()
    assert "kpis" in d
    assert "usage_chart" in d
    assert "bill_comparison_chart" in d
    assert d["kpis"]["calculation_label"] == "DEMO ESTIMATE"

    fc = client.post("/api/v1/usage/forecast", json={"current_cycle_units": 240})
    assert fc.status_code == 200
    fc_data = fc.json()
    assert fc_data["units_so_far"] == 240.0
    assert fc_data["predicted_cycle_units"] >= 240.0
    assert len(fc_data["methodology_steps"]) >= 4

    # Invalid negative forecast input
    bad_fc = client.post("/api/v1/usage/forecast", json={"current_cycle_units": -15})
    assert bad_fc.status_code == 422


def test_bills_upload_pdf_jpg_png_invalid_and_manual_verify():
    # 1. Invalid file extension rejected
    bad_file = client.post(
        "/api/v1/bills/upload",
        files={"file": ("malware.txt", io.BytesIO(b"hello"), "text/plain")},
    )
    assert bad_file.status_code == 400

    # 1b. Spoofed PDF extension (text content with .pdf extension) rejected
    spoof_pdf = client.post(
        "/api/v1/bills/upload",
        files={"file": ("fake.pdf", io.BytesIO(b"not-a-real-pdf"), "application/pdf")},
    )
    assert spoof_pdf.status_code == 400

    # 2. PNG upload
    png_bytes = (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
        b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc`\x00\x00"
        b"\x00\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
    )
    up_png = client.post("/api/v1/bills/upload", files={"file": ("bill.png", io.BytesIO(png_bytes), "image/png")})
    assert up_png.status_code == 201
    bill_id = up_png.json()["bill"]["id"]

    # 3. JPG upload (minimal valid JPEG header via Pillow)
    from PIL import Image
    jpg_buf = io.BytesIO()
    Image.new("RGB", (10, 10), color="white").save(jpg_buf, format="JPEG")
    jpg_buf.seek(0)
    up_jpg = client.post("/api/v1/bills/upload", files={"file": ("bill.jpg", jpg_buf, "image/jpeg")})
    assert up_jpg.status_code == 201

    # 4. PDF upload (minimal valid PDF)
    minimal_pdf = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"
    up_pdf = client.post("/api/v1/bills/upload", files={"file": ("bill.pdf", io.BytesIO(minimal_pdf), "application/pdf")})
    assert up_pdf.status_code == 201

    # 5. Verify extracted bill fields
    ver = client.put(
        f"/api/v1/bills/{bill_id}/verify",
        json={
            "bill_number": "QA-VERIFIED-001",
            "previous_meter_reading": 15446.0,
            "current_meter_reading": 15846.0,
            "units_consumed": 400.0,
            "bill_amount": 1175.0,
            "is_verified": True,
        },
    )
    assert ver.status_code == 200
    assert ver.json()["is_verified"] is True
    assert ver.json()["bill_number"] == "QA-VERIFIED-001"

    # 6. Manual bill entry validation (current < previous rejected)
    bad_man = client.post(
        "/api/v1/bills/manual",
        json={
            "billing_period_start": "2026-10-01",
            "billing_period_end": "2026-11-30",
            "previous_meter_reading": 500,
            "current_meter_reading": 400,
        },
    )
    assert bad_man.status_code == 400


def test_usage_budget_savings_and_auth_security():
    # Register a fresh consumer to verify isolated persistence + auth security
    uid = uuid.uuid4().hex[:6]
    email = f"qa_{uid}@currentmate.in"
    sc_no = f"09-QA-{uid}"
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "name": "QA Tester",
            "service_connection_number": sc_no,
            "mobile_number": "9840099999",
            "email": email,
            "password": "StrongPassword123",
            "category": "LT-IA-DOMESTIC",
            "sanctioned_load_kw": 3.0,
            "location": "Velachery, Chennai",
            "district": "Chennai",
            "billing_cycle_days": 60,
        },
    )
    assert reg.status_code == 201
    reg_data = reg.json()
    token = reg_data["access_token"]
    # Sensitive info protection: password_hash must never be returned
    assert "password_hash" not in reg_data["consumer"]
    assert "password" not in reg_data["consumer"]

    # Wrong password rejected
    bad_login = client.post("/api/v1/auth/login", json={"identifier": email, "password": "wrong"})
    assert bad_login.status_code == 401

    # Service connection number alone cannot authenticate
    sc_login = client.post("/api/v1/auth/login", json={"identifier": sc_no, "password": "StrongPassword123"})
    assert sc_login.status_code == 401

    # Valid login
    good_login = client.post("/api/v1/auth/login", json={"identifier": email, "password": "StrongPassword123"})
    assert good_login.status_code == 200
    headers = {"Authorization": f"Bearer {token}"}

    # Profile edit
    upd = client.put("/api/v1/consumer/profile", json={"location": "Adyar, Chennai"}, headers=headers)
    assert upd.status_code == 200
    assert upd.json()["location"] == "Adyar, Chennai"

    # Set low budget, add usage, verify overspending alert & savings recommendations
    b = client.post(
        "/api/v1/budget",
        json={
            "cycle_label": "QA Cycle",
            "budget_amount_inr": 500,
            "unit_threshold": 200,
            "alert_at_percent": 80,
            "alerts_enabled": True,
        },
        headers=headers,
    )
    assert b.status_code == 200

    u = client.post(
        "/api/v1/usage",
        json={"record_date": "2026-12-30", "units_consumed": 250.0, "notes": "QA high usage"},
        headers=headers,
    )
    assert u.status_code == 201

    b_after = client.get("/api/v1/budget", headers=headers)
    assert b_after.status_code == 200
    assert b_after.json()["status"] in ("warning", "overspending")
    assert len(b_after.json()["alerts"]) >= 1

    sav = client.get("/api/v1/savings/recommendations", headers=headers)
    assert sav.status_code == 200
    assert len(sav.json()["recommendations"]) >= 3
