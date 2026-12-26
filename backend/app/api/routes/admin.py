from datetime import datetime
from math import ceil
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.api.routes.auth import get_current_user
from app.db.session import get_db
from app.models.auth import User

router = APIRouter(prefix="/admin", tags=["admin"])

ADMIN_ROLES = {"admin", "super_admin", "barangay_captain"}
ELEVATED_ROLES = {"admin", "super_admin"}


class OfficialReviewItem(BaseModel):
    id: int
    barangay_id: int
    first_name: str
    middle_name: str | None
    last_name: str
    mobile_number: str
    email: str
    role: str
    status: str
    created_at: datetime


class OfficialDecisionRequest(BaseModel):
    decision: Literal["approve", "reject"]
    role: str | None = None


class OfficialDecisionResponse(BaseModel):
    id: int
    email: str
    role: str
    status: str
    message: str


class ResidentListItem(BaseModel):
    id: int
    barangay_id: int
    first_name: str
    middle_name: str | None
    last_name: str
    mobile_number: str
    email: str
    role: str
    status: str
    created_at: datetime


class PaginatedResidentsResponse(BaseModel):
    barangay_id: int | None
    page: int
    page_size: int
    total: int
    total_pages: int
    items: list[ResidentListItem]


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if (current_user.role or "").lower() not in ADMIN_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin or Barangay Captain privileges are required.",
        )
    return current_user


@router.get("/officials/pending", response_model=list[OfficialReviewItem])
def list_pending_officials(
    barangay_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
) -> list[OfficialReviewItem]:
    query = db.query(User).filter(
        User.status == "pending",
        User.role != "admin",
    )

    if admin_user.role != "super_admin":
        query = query.filter(User.barangay_id == admin_user.barangay_id)
    elif barangay_id is not None:
        query = query.filter(User.barangay_id == barangay_id)

    pending_users = query.order_by(User.created_at.desc()).all()
    return [
        OfficialReviewItem(
            id=u.id,
            barangay_id=u.barangay_id,
            first_name=u.first_name,
            middle_name=u.middle_name,
            last_name=u.last_name,
            mobile_number=u.mobile_number,
            email=u.email,
            role=u.role,
            status=u.status,
            created_at=u.created_at,
        )
        for u in pending_users
    ]


@router.patch("/officials/{user_id}/review", response_model=OfficialDecisionResponse)
def review_official(
    user_id: int,
    payload: OfficialDecisionRequest,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
) -> OfficialDecisionResponse:
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User account not found.",
        )

    if admin_user.role != "super_admin" and target.barangay_id != admin_user.barangay_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only review officials within your own barangay.",
        )

    if payload.role:
        requested_role = payload.role.strip().lower()
        if requested_role in ELEVATED_ROLES and admin_user.role != "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only a super admin can assign admin or super_admin roles.",
            )
        target.role = requested_role

    if payload.decision == "approve":
        target.status = "active"
        message = "Official account approved and activated."
    else:
        target.status = "rejected"
        message = "Official account registration rejected."

    db.add(target)
    db.commit()
    db.refresh(target)

    return OfficialDecisionResponse(
        id=target.id,
        email=target.email,
        role=target.role,
        status=target.status,
        message=message,
    )


@router.get("/residents", response_model=PaginatedResidentsResponse)
def list_residents(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=100),
    role: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    barangay_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
) -> PaginatedResidentsResponse:
    query = db.query(User).filter(User.role != "admin")

    if admin_user.role != "super_admin":
        effective_barangay_id: int | None = admin_user.barangay_id
        query = query.filter(User.barangay_id == admin_user.barangay_id)
    else:
        effective_barangay_id = barangay_id
        if barangay_id is not None:
            query = query.filter(User.barangay_id == barangay_id)

    if role:
        query = query.filter(User.role == role.strip().lower())
    if status_filter:
        query = query.filter(User.status == status_filter.strip().lower())
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                User.first_name.ilike(pattern),
                User.last_name.ilike(pattern),
                User.email.ilike(pattern),
                User.mobile_number.ilike(pattern),
            )
        )

    total = query.with_entities(func.count(User.id)).scalar() or 0
    rows = (
        query.order_by(User.last_name.asc(), User.first_name.asc(), User.id.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return PaginatedResidentsResponse(
        barangay_id=effective_barangay_id,
        page=page,
        page_size=page_size,
        total=total,
        total_pages=ceil(total / page_size) if total else 0,
        items=[
            ResidentListItem(
                id=u.id,
                barangay_id=u.barangay_id,
                first_name=u.first_name,
                middle_name=u.middle_name,
                last_name=u.last_name,
                mobile_number=u.mobile_number,
                email=u.email,
                role=u.role,
                status=u.status,
                created_at=u.created_at,
            )
            for u in rows
        ],
    )