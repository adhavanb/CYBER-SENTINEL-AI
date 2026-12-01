"""Authentication, one-time admin bootstrap, and RBAC officer account management."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    require_roles,
    verify_password,
)
from app.database.session import get_db
from app.models.entities import User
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

    email_norm = payload.email.strip().lower()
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
def login(payload: AuthLoginRequest, db: Session = Depends(get_db)) -> AuthTokenResponse:
    email_norm = payload.email.strip().lower()
    user = db.execute(select(User).where(User.email == email_norm)).scalar_one_or_none()
    if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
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
    email_norm = payload.email.strip().lower()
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
