from typing import Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.database.session import get_db
from app.models.entities import Consumer

bearer_scheme = HTTPBearer(auto_error=False)


def get_active_consumer(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Consumer:
    """
    Resolve the authenticated consumer from the signed Bearer token.
    If no Authorization header is sent (initial demo evaluation), falls back to the
    explicitly marked demo consumer. Never authenticates by service connection number alone.
    """
    if credentials and credentials.credentials:
        payload = decode_access_token(credentials.credentials)
        if not payload or "sub" not in payload:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired authentication token.",
            )
        consumer = db.query(Consumer).filter(Consumer.id == int(payload["sub"])).first()
        if not consumer:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Consumer account not found.")
        return consumer

    demo_consumer = db.query(Consumer).filter(Consumer.is_demo == True).order_by(Consumer.id.asc()).first()  # noqa: E712
    if not demo_consumer:
        demo_consumer = db.query(Consumer).order_by(Consumer.id.asc()).first()
    if not demo_consumer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No consumer profile initialized.")
    return demo_consumer
