from abc import ABC, abstractmethod
from typing import Any

from app.core.config import settings


class ElectricityProviderAdapter(ABC):
    """Abstract provider interface for Tamil Nadu electricity data sources."""

    @abstractmethod
    def get_status(self) -> dict[str, Any]:
        raise NotImplementedError

    @abstractmethod
    def supports_live_sync(self) -> bool:
        raise NotImplementedError


class ManualAndUploadProvider(ElectricityProviderAdapter):
    """Active provider: manual meter readings, manual bill entry, and PDF/image bill upload."""

    def supports_live_sync(self) -> bool:
        return True

    def get_status(self) -> dict[str, Any]:
        return {
            "provider_id": "manual_and_upload",
            "name": "Manual Entry & Bill Upload",
            "status": "active",
            "description": "Supports manual meter readings, manual bill entry, and PDF/JPG/PNG bill uploads with user verification.",
        }


class AuthorizedTNPDCLPartnerProvider(ElectricityProviderAdapter):
    """
    Future-ready adapter for an official, authorized TNPDCL partner/consumer API.
    Strictly does NOT scrape private customer portals or bypass CAPTCHA.
    Does NOT claim any unverified public TNPDCL API exists.
    """

    def supports_live_sync(self) -> bool:
        return bool(settings.TNPDCL_API_BASE_URL and settings.TNPDCL_CLIENT_ID)

    def get_status(self) -> dict[str, Any]:
        configured = self.supports_live_sync()
        return {
            "provider_id": "tnpdcl_authorized_api",
            "name": "TNPDCL Authorized API Adapter (Future)",
            "status": "configured" if configured else "standby_unconfigured",
            "configured": configured,
            "scraping_enabled": False,
            "captcha_bypass": False,
            "compliance_note": (
                "No unverified public TNPDCL API is claimed. Portal scraping and CAPTCHA bypassing are "
                "explicitly prohibited. Use Manual Entry or Bill Upload until an official authorized API key is configured."
            ),
        }


def get_provider_status_summary() -> dict[str, Any]:
    manual = ManualAndUploadProvider().get_status()
    tnpdcl = AuthorizedTNPDCLPartnerProvider().get_status()
    return {
        "active_mode": "manual_and_upload",
        "providers": [manual, tnpdcl],
    }
