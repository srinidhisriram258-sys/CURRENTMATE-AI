import re
from datetime import date, timedelta
from pathlib import Path
from typing import Any
from PIL import Image
from pypdf import PdfReader


def extract_bill_fields(file_path: Path, content_type: str) -> dict[str, Any]:
    """
    Lightweight local extraction for uploaded PDF/JPG/PNG bills.
    - For PDFs: extracts embedded text using pypdf and parses common TNPDCL/TNEB patterns.
    - For JPG/PNG: inspects image dimensions/metadata cleanly without heavy GPU/ML OCR models,
      and provides structured editable defaults for user verification.
    """
    ext = file_path.suffix.lower()
    raw_text = ""
    confidence_note = ""

    if ext == ".pdf" or "pdf" in (content_type or "").lower():
        try:
            reader = PdfReader(str(file_path))
            pages_text = [page.extract_text() or "" for page in reader.pages[:5]]
            raw_text = "\n".join(pages_text).strip()
            if raw_text:
                confidence_note = "Extracted text from PDF using lightweight local parser. Please verify all fields below."
            else:
                confidence_note = "Scanned/image-only PDF detected (no embedded text layer). Please verify or enter meter readings manually."
        except Exception as exc:
            confidence_note = f"PDF text parsing fallback ({exc}). Please verify or enter readings manually."
    else:
        try:
            with Image.open(file_path) as img:
                w, h = img.size
                fmt = img.format or ext.upper().lstrip(".")
                raw_text = f"Image Bill Uploaded ({fmt}, {w}x{h}px)"
                confidence_note = (
                    f"Image ({fmt} {w}x{h}) stored securely. Lightweight mode skips heavy local OCR models — "
                    "please review and confirm the meter readings and bill amount."
                )
        except Exception as exc:
            confidence_note = f"Image uploaded ({exc}). Please verify bill fields manually."

    # Regex parsing for TNPDCL / TNEB / Indian electricity bill text
    units_match = re.search(r"(?:units|consumption|kwh)\s*[:\-]?\s*(\d+(?:\.\d+)?)", raw_text, re.IGNORECASE)
    amount_match = re.search(r"(?:total\s*amount|net\s*amount|bill\s*amount|rs\.?|₹)\s*[:\-]?\s*(\d+(?:,\d+)*(?:\.\d+)?)", raw_text, re.IGNORECASE)
    prev_match = re.search(r"(?:prev(?:ious)?\s*reading|initial\s*reading)\s*[:\-]?\s*(\d+(?:\.\d+)?)", raw_text, re.IGNORECASE)
    curr_match = re.search(r"(?:curr(?:ent)?\s*reading|final\s*reading|present\s*reading)\s*[:\-]?\s*(\d+(?:\.\d+)?)", raw_text, re.IGNORECASE)
    bill_no_match = re.search(r"(?:bill\s*no\.?|receipt\s*no\.?|invoice)\s*[:\-]?\s*([A-Z0-9\-\/]{4,24})", raw_text, re.IGNORECASE)

    prev_reading = float(prev_match.group(1)) if prev_match else 0.0
    curr_reading = float(curr_match.group(1)) if curr_match else 0.0
    units = float(units_match.group(1)) if units_match else (max(0.0, curr_reading - prev_reading) if curr_reading > prev_reading else 0.0)
    amount_str = amount_match.group(1).replace(",", "") if amount_match else "0"
    bill_amount = float(amount_str) if amount_str else 0.0

    today = date.today()
    return {
        "bill_number": bill_no_match.group(1) if bill_no_match else f"UPLOAD-{today.strftime('%Y%m%d')}",
        "billing_period_start": (today - timedelta(days=60)).isoformat(),
        "billing_period_end": today.isoformat(),
        "previous_meter_reading": prev_reading,
        "current_meter_reading": curr_reading,
        "units_consumed": units,
        "bill_amount": bill_amount,
        "ocr_raw_text": raw_text[:2000] if raw_text else None,
        "ocr_confidence_note": confidence_note,
    }
