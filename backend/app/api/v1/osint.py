"""OSINT enrichment API routes backed by local SpiderFoot (passive, no-API-key allowlist)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.core.security import get_current_user, require_roles
from app.models.entities import User
from app.services.osint_service import (
    check_spiderfoot_status,
    enqueue_osint_domain,
    get_cached_osint_result,
    get_osint_queue_status,
    run_osint_enrichment,
)

router = APIRouter(prefix="/osint", tags=["OSINT Enrichment"])


class OsintEnrichRequest(BaseModel):
    complaint_id: str | None = Field(default=None, max_length=128)
    domain: str = Field(..., min_length=1, max_length=255)
    rescan: bool = False


@router.get("/status")
def osint_status(_: User = Depends(get_current_user)) -> dict:
    return check_spiderfoot_status()


@router.get("/result")
def osint_cached_result(
    domain: str = Query(..., min_length=1, max_length=255),
    _: User = Depends(get_current_user),
) -> dict:
    return get_cached_osint_result(domain)


@router.get("/queue")
def osint_queue_status(_: User = Depends(get_current_user)) -> dict:
    return get_osint_queue_status()


@router.post("/queue")
def osint_queue_add(
    payload: OsintEnrichRequest,
    _: User = Depends(require_roles("admin", "approver", "investigator")),
) -> dict:
    return enqueue_osint_domain(
        payload.domain,
        complaint_id=payload.complaint_id,
        rescan=payload.rescan,
    )


@router.post("/enrich")
def osint_enrich(
    payload: OsintEnrichRequest,
    _: User = Depends(require_roles("admin", "approver", "investigator")),
) -> dict:
    return run_osint_enrichment(payload.domain, rescan=payload.rescan)
