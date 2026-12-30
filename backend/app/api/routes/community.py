from datetime import datetime, timezone
from urllib.parse import urlparse
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.auth import User

router = APIRouter(prefix="/community", tags=["community"])

OFFICIAL_ROLES = {"admin", "official", "staff"}


def _is_official(user: User) -> bool:
    return (user.role or "").lower() in OFFICIAL_ROLES


def _sanitize_registration_url(url: str | None) -> str | None:
    if not url:
        return None
    cleaned = url.strip()
    if not cleaned:
        return None
    parsed = urlparse(cleaned)
    if parsed.scheme.lower() not in ("https", "http") or not parsed.netloc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="registration_url must be a valid http(s) URL.",
        )
    return cleaned


class CommunityEventOut(BaseModel):
    id: int
    barangay_id: int
    title: str
    category: str
    start_date: str
    end_date: str
    time_window: str
    venue: str
    purok_scope: str
    description: str
    registration_url: str | None = None
    is_published: bool = True


class CommunityEventCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=180)
    category: Literal["health", "ayuda", "youth", "env", "assembly"] = "assembly"
    start_date: str
    end_date: str
    time_window: str = Field("8:00 AM – 5:00 PM", max_length=80)
    venue: str = Field("Barangay Hall", max_length=150)
    purok_scope: str = Field("All Puroks", max_length=80)
    description: str = Field("", max_length=1500)
    registration_url: str | None = Field(None, max_length=500)
    is_published: bool = True


class CommunityProgramOut(BaseModel):
    id: int
    barangay_id: int
    title: str
    category: str
    status: str
    purok_scope: str
    schedule_text: str
    summary: str
    eligibility: str
    linked_date: str | None = None
    registration_url: str | None = None
    is_active: bool = True


class CommunityProgramCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=180)
    category: str = Field(..., min_length=2, max_length=80)
    status: Literal["open", "seasonal", "upcoming"] = "open"
    purok_scope: str = Field("All Puroks", max_length=80)
    schedule_text: str = Field(..., min_length=2, max_length=120)
    summary: str = Field(..., min_length=2, max_length=1500)
    eligibility: str = Field("All registered residents.", max_length=500)
    linked_date: str | None = None
    registration_url: str | None = Field(None, max_length=500)
    is_active: bool = True


class CommunityQaOut(BaseModel):
    id: int
    topic: str
    question: str
    official_reply: str | None = None
    is_pinned: bool = False
    flag_count: int = 0
    status: str = "published"
    created_at: str


class CommunityQaCreate(BaseModel):
    topic: str = Field("Events", min_length=2, max_length=50)
    question: str = Field(..., min_length=3, max_length=320)
    is_anonymous: bool = True


class CommunityQaReply(BaseModel):
    official_reply: str = Field(..., min_length=1, max_length=1000)
    is_pinned: bool | None = None


class CommunityQaModeration(BaseModel):
    status: Literal["published", "hidden", "flagged"]
    is_pinned: bool | None = None


def _resolve_barangay_id(current_user: User, barangay_id: int | None) -> int:
    target = barangay_id or current_user.barangay_id
    if not target:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing barangay context.",
        )
    if not _is_official(current_user) and current_user.barangay_id and target != current_user.barangay_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cross-barangay access denied.",
        )
    return int(target)


@router.get("/events", response_model=list[CommunityEventOut])
def list_community_events(
    barangay_id: int | None = Query(default=None),
    category: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[CommunityEventOut]:
    target_bgy = _resolve_barangay_id(current_user, barangay_id)
    sql = """
        SELECT id, barangay_id, title, category,
               to_char(start_date, 'YYYY-MM-DD') AS start_date,
               to_char(end_date, 'YYYY-MM-DD') AS end_date,
               time_window, venue, purok_scope, description,
               registration_url, is_published
        FROM community_events
        WHERE barangay_id = :barangay_id
          AND (:include_unpublished OR is_published = TRUE)
          AND (:category IS NULL OR category = :category)
        ORDER BY start_date ASC, id ASC
    """
    rows = db.execute(
        text(sql),
        {
            "barangay_id": target_bgy,
            "include_unpublished": _is_official(current_user),
            "category": category if category and category != "all" else None,
        },
    ).mappings().all()
    return [CommunityEventOut(**dict(r)) for r in rows]


@router.post("/events", response_model=CommunityEventOut, status_code=status.HTTP_201_CREATED)
def create_community_event(
    payload: CommunityEventCreate,
    barangay_id: int | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityEventOut:
    if not _is_official(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Officials only.")
    target_bgy = _resolve_barangay_id(current_user, barangay_id)
    safe_url = _sanitize_registration_url(payload.registration_url)

    row = db.execute(
        text(
            """
            INSERT INTO community_events (
                barangay_id, title, category, start_date, end_date,
                time_window, venue, purok_scope, description,
                registration_url, is_published, created_by
            )
            VALUES (
                :barangay_id, :title, :category, CAST(:start_date AS date), CAST(:end_date AS date),
                :time_window, :venue, :purok_scope, :description,
                :registration_url, :is_published, :created_by
            )
            RETURNING id, barangay_id, title, category,
                      to_char(start_date, 'YYYY-MM-DD') AS start_date,
                      to_char(end_date, 'YYYY-MM-DD') AS end_date,
                      time_window, venue, purok_scope, description,
                      registration_url, is_published
            """
        ),
        {
            "barangay_id": target_bgy,
            "title": payload.title.strip(),
            "category": payload.category,
            "start_date": payload.start_date,
            "end_date": payload.end_date,
            "time_window": payload.time_window.strip(),
            "venue": payload.venue.strip(),
            "purok_scope": payload.purok_scope.strip(),
            "description": payload.description.strip(),
            "registration_url": safe_url,
            "is_published": payload.is_published,
            "created_by": current_user.id,
        },
    ).mappings().first()
    db.commit()
    return CommunityEventOut(**dict(row))


@router.get("/programs", response_model=list[CommunityProgramOut])
def list_community_programs(
    barangay_id: int | None = Query(default=None),
    category: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[CommunityProgramOut]:
    target_bgy = _resolve_barangay_id(current_user, barangay_id)
    rows = db.execute(
        text(
            """
            SELECT id, barangay_id, title, category, status, purok_scope,
                   schedule_text, summary, eligibility,
                   to_char(linked_date, 'YYYY-MM-DD') AS linked_date,
                   registration_url, is_active
            FROM community_programs
            WHERE barangay_id = :barangay_id
              AND (:include_inactive OR is_active = TRUE)
              AND (:category IS NULL OR category = :category)
              AND (:status_filter IS NULL OR status = :status_filter)
            ORDER BY id ASC
            """
        ),
        {
            "barangay_id": target_bgy,
            "include_inactive": _is_official(current_user),
            "category": category if category and category != "all" else None,
            "status_filter": status_filter if status_filter and status_filter != "all" else None,
        },
    ).mappings().all()
    return [CommunityProgramOut(**dict(r)) for r in rows]


@router.post("/programs", response_model=CommunityProgramOut, status_code=status.HTTP_201_CREATED)
def create_community_program(
    payload: CommunityProgramCreate,
    barangay_id: int | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityProgramOut:
    if not _is_official(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Officials only.")
    target_bgy = _resolve_barangay_id(current_user, barangay_id)
    safe_url = _sanitize_registration_url(payload.registration_url)

    row = db.execute(
        text(
            """
            INSERT INTO community_programs (
                barangay_id, title, category, status, purok_scope,
                schedule_text, summary, eligibility, linked_date,
                registration_url, is_active, created_by
            )
            VALUES (
                :barangay_id, :title, :category, :status, :purok_scope,
                :schedule_text, :summary, :eligibility,
                CAST(:linked_date AS date), :registration_url, :is_active, :created_by
            )
            RETURNING id, barangay_id, title, category, status, purok_scope,
                      schedule_text, summary, eligibility,
                      to_char(linked_date, 'YYYY-MM-DD') AS linked_date,
                      registration_url, is_active
            """
        ),
        {
            "barangay_id": target_bgy,
            "title": payload.title.strip(),
            "category": payload.category.strip(),
            "status": payload.status,
            "purok_scope": payload.purok_scope.strip(),
            "schedule_text": payload.schedule_text.strip(),
            "summary": payload.summary.strip(),
            "eligibility": payload.eligibility.strip(),
            "linked_date": payload.linked_date or None,
            "registration_url": safe_url,
            "is_active": payload.is_active,
            "created_by": current_user.id,
        },
    ).mappings().first()
    db.commit()
    return CommunityProgramOut(**dict(row))


@router.get("/qa", response_model=list[CommunityQaOut])
def list_community_qa(
    barangay_id: int | None = Query(default=None),
    topic: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[CommunityQaOut]:
    target_bgy = _resolve_barangay_id(current_user, barangay_id)
    include_hidden = _is_official(current_user)
    rows = db.execute(
        text(
            """
            SELECT id, topic, question, official_reply, is_pinned, flag_count, status,
                   to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS created_at
            FROM community_qa_posts
            WHERE barangay_id = :barangay_id
              AND (:include_hidden OR status IN ('published', 'flagged'))
              AND (:topic IS NULL OR topic = :topic)
            ORDER BY is_pinned DESC, created_at DESC, id DESC
            """
        ),
        {
            "barangay_id": target_bgy,
            "include_hidden": include_hidden,
            "topic": topic if topic and topic != "all" else None,
        },
    ).mappings().all()
    return [CommunityQaOut(**dict(r)) for r in rows]


@router.post("/qa", response_model=CommunityQaOut, status_code=status.HTTP_201_CREATED)
def create_community_qa(
    payload: CommunityQaCreate,
    barangay_id: int | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityQaOut:
    target_bgy = _resolve_barangay_id(current_user, barangay_id)
    cleaned_q = payload.question.strip()
    if len(cleaned_q) < 3:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Question is too short.")

    # Stored internally only for anti-spam/audit; never returned in CommunityQaOut.
    row = db.execute(
        text(
            """
            INSERT INTO community_qa_posts (
                barangay_id, topic, question, author_user_id, status
            )
            VALUES (:barangay_id, :topic, :question, :author_user_id, 'published')
            RETURNING id, topic, question, official_reply, is_pinned, flag_count, status,
                      to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS created_at
            """
        ),
        {
            "barangay_id": target_bgy,
            "topic": payload.topic.strip(),
            "question": cleaned_q,
            "author_user_id": current_user.id,
        },
    ).mappings().first()
    db.commit()
    return CommunityQaOut(**dict(row))


@router.post("/qa/{post_id}/flag", response_model=CommunityQaOut)
def flag_community_qa(
    post_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityQaOut:
    row = db.execute(
        text(
            """
            UPDATE community_qa_posts
            SET flag_count = flag_count + 1,
                status = CASE WHEN status = 'published' THEN 'flagged' ELSE status END
            WHERE id = :post_id
              AND barangay_id = :barangay_id
            RETURNING id, topic, question, official_reply, is_pinned, flag_count, status,
                      to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS created_at
            """
        ),
        {"post_id": post_id, "barangay_id": current_user.barangay_id},
    ).mappings().first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Q&A post not found.")
    db.commit()
    return CommunityQaOut(**dict(row))


@router.patch("/qa/{post_id}/reply", response_model=CommunityQaOut)
def reply_community_qa(
    post_id: int,
    payload: CommunityQaReply,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityQaOut:
    if not _is_official(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Officials only.")

    now = datetime.now(timezone.utc)
    row = db.execute(
        text(
            """
            UPDATE community_qa_posts
            SET official_reply = :official_reply,
                replied_by = :replied_by,
                replied_at = :replied_at,
                is_pinned = COALESCE(:is_pinned, is_pinned),
                status = 'published'
            WHERE id = :post_id
              AND barangay_id = :barangay_id
            RETURNING id, topic, question, official_reply, is_pinned, flag_count, status,
                      to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS created_at
            """
        ),
        {
            "post_id": post_id,
            "barangay_id": current_user.barangay_id,
            "official_reply": payload.official_reply.strip(),
            "replied_by": current_user.id,
            "replied_at": now,
            "is_pinned": payload.is_pinned,
        },
    ).mappings().first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Q&A post not found.")
    db.commit()
    return CommunityQaOut(**dict(row))


@router.patch("/qa/{post_id}/moderate", response_model=CommunityQaOut)
def moderate_community_qa(
    post_id: int,
    payload: CommunityQaModeration,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityQaOut:
    if not _is_official(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Officials only.")

    row = db.execute(
        text(
            """
            UPDATE community_qa_posts
            SET status = :status,
                is_pinned = COALESCE(:is_pinned, is_pinned)
            WHERE id = :post_id
              AND barangay_id = :barangay_id
            RETURNING id, topic, question, official_reply, is_pinned, flag_count, status,
                      to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS created_at
            """
        ),
        {
            "post_id": post_id,
            "barangay_id": current_user.barangay_id,
            "status": payload.status,
            "is_pinned": payload.is_pinned,
        },
    ).mappings().first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Q&A post not found.")
    db.commit()
    return CommunityQaOut(**dict(row))