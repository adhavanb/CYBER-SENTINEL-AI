"""Authentication, one-time admin bootstrap, and RBAC officer account management."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone
import time

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import (
    bearer_scheme,
    create_access_token,
    decode_access_token,
    get_current_user,
    hash_password,
    needs_rehash,
    require_roles,
    verify_password,
)
from app.database.session import get_db
from app.models.entities import RevokedToken, User
from app.repositories.investigation_repo import append_audit_log
from app.schemas.investigation import (
    AuthBootstrapRequest,
    AuthLoginRequest,
    AuthStatusResponse,
    AuthTokenResponse,
    UserCreateRequest,
    UserOut,
)

router = APIRouter(prefix="/auth", tags=["Authentication & RBAC"])

_LOGIN_RATE_LIMIT_PER_MIN = 10
_LOCKOUT_THRESHOLD = 5
_LOCKOUT_DURATION_SECONDS = 15 * 60

_rate_limit_buckets: dict[str, list[float]] = defaultdict(list)
_failed_login_counts: dict[str, int] = defaultdict(int)
_locked_until: dict[str, float] = {}


def reset_auth_security_state() -> None:
    """Clear in-memory rate-limit and lockout state (for isolated tests)."""
    _rate_limit_buckets.clear()
    _failed_login_counts.clear()
    _locked_until.clear()


def _to_user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        district=user.district,
        badge_number=user.badge_number,
        is_active=user.is_active,
    )


@router.get("/status", response_model=AuthStatusResponse)
def auth_status(db: Session = Depends(get_db)) -> AuthStatusResponse:
    count = int(db.execute(select(func.count(User.id))).scalar_one())
    return AuthStatusResponse(bootstrap_required=count == 0, user_count=count)


@router.post("/bootstrap", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def bootstrap_first_admin(
    payload: AuthBootstrapRequest,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    """One-time atomic admin account claim; permanently locks once any user exists."""
    existing_count = int(db.execute(select(func.count(User.id))).scalar_one())
    if existing_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Administrator account has already been initialized. Sign in with /api/v1/auth/login.",
        )

    raw_id = (payload.email or payload.identifier or "").strip()
    email_norm = raw_id.lower()
    admin = User(
        email=email_norm,
        full_name=payload.full_name.strip(),
        district=payload.district.strip(),
        role="admin",
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    db.add(admin)
    db.flush()
    append_audit_log(
        db,
        user=admin,
        action="Initial administrator account bootstrapped",
        target=email_norm,
        result="Success",
    )
    db.commit()

    token, expires_in = create_access_token(
        subject=admin.id,
        email=admin.email,
        full_name=admin.full_name,
        role=admin.role,
    )
    return AuthTokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=_to_user_out(admin),
    )


@router.post("/login", response_model=AuthTokenResponse)
def login(
    payload: AuthLoginRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    raw_id = (payload.email or payload.identifier or "").strip()
    email_norm = raw_id.lower()
    client_ip = request.client.host if request.client else "unknown"
    rate_key = f"{client_ip}:{email_norm}"
    now_ts = time.monotonic()

    # 1. Per-IP + identifier rate limiting
    recent = [t for t in _rate_limit_buckets[rate_key] if now_ts - t < 60.0]
    _rate_limit_buckets[rate_key] = recent
    if len(recent) >= _LOGIN_RATE_LIMIT_PER_MIN:
        append_audit_log(
            db,
            user=None,
            action="auth.login.rate_limited",
            target=email_norm,
            result="Error",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Please try again later.",
            headers={"Retry-After": "60"},
        )
    _rate_limit_buckets[rate_key].append(now_ts)

    # 2. Account lockout check
    lock_expiry = _locked_until.get(email_norm)
    if lock_expiry is not None and now_ts < lock_expiry:
        append_audit_log(
            db,
            user=None,
            action="auth.login.locked",
            target=email_norm,
            result="Error",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account temporarily locked due to repeated failed attempts.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if lock_expiry is not None and now_ts >= lock_expiry:
        _locked_until.pop(email_norm, None)
        _failed_login_counts.pop(email_norm, None)

    user = db.execute(
        select(User).where(
            (User.email == email_norm) | (func.lower(User.badge_number) == email_norm)
        )
    ).scalar_one_or_none()
    if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
        _failed_login_counts[email_norm] += 1
        if _failed_login_counts[email_norm] >= _LOCKOUT_THRESHOLD:
            _locked_until[email_norm] = now_ts + _LOCKOUT_DURATION_SECONDS
        append_audit_log(
            db,
            user=None,
            action="Failed officer sign-in attempt",
            target=email_norm,
            result="Error",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Successful login: reset lockout counters & rehash legacy scrypt if needed
    _failed_login_counts.pop(email_norm, None)
    _locked_until.pop(email_norm, None)
    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(payload.password)

    append_audit_log(
        db,
        user=user,
        action="Officer signed in (JWT issued)",
        target=user.email,
        result="Success",
    )
    db.commit()
    token, expires_in = create_access_token(
        subject=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
    )
    return AuthTokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=_to_user_out(user),
    )


@router.post("/logout")
def logout(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Revoke the current Bearer JWT by persisting its jti in revoked_tokens."""
    if credentials is not None:
        claims = decode_access_token(credentials.credentials)
        jti = claims.get("jti")
        exp_ts = claims.get("exp")
        if jti:
            existing = db.execute(
                select(RevokedToken).where(RevokedToken.jti == str(jti))
            ).scalar_one_or_none()
            if existing is None:
                expires_at = (
                    datetime.fromtimestamp(int(exp_ts), tz=timezone.utc)
                    if exp_ts
                    else datetime.now(timezone.utc) + timedelta(hours=1)
                )
                db.add(
                    RevokedToken(
                        jti=str(jti),
                        officer_id=current_user.id,
                        expires_at=expires_at,
                    )
                )
    append_audit_log(
        db,
        user=current_user,
        action="Officer signed out (JWT revoked)",
        target=current_user.email,
        result="Success",
    )
    db.commit()
    return {"status": "logged_out"}


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)) -> UserOut:
    return _to_user_out(current_user)


@router.post(
    "/users",
    response_model=UserOut,
    status_code=status.HTTP_201_CREATED,
)
def create_officer_account(
    payload: UserCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
) -> UserOut:
    raw_id = (payload.email or payload.identifier or "").strip()
    email_norm = raw_id.lower()
    existing = db.execute(select(User).where(User.email == email_norm)).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Officer email '{email_norm}' is already registered.",
        )

    officer = User(
        email=email_norm,
        full_name=payload.full_name.strip(),
        role=payload.role,
        district=payload.district.strip(),
        badge_number=payload.badge_number,
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    db.add(officer)
    db.flush()
    append_audit_log(
        db,
        user=current_user,
        action=f"Officer account created (role={officer.role})",
        target=officer.email,
        result="Success",
    )
    db.commit()
    return _to_user_out(officer)


@router.get("/users", response_model=list[UserOut])
def list_officer_accounts(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
) -> list[UserOut]:
    users = db.execute(select(User).order_by(User.created_at.desc())).scalars().all()
    return [_to_user_out(u) for u in users]
