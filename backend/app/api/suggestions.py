from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models.db import Suggestion, User
from app.api.deps import get_current_user, require_admin

VALID_MODULES = {
    "Dashboard",
    "Datasets",
    "Training Wizard",
    "Models",
    "Learn / Guides",
    "Feature Requests",
}

router = APIRouter(prefix="/suggestions", tags=["suggestions"])


class SuggestionCreate(BaseModel):
    author: str = Field(max_length=60)
    module: str = Field(max_length=100)
    body: str = Field(max_length=4000)


@router.post("")
async def create_suggestion(
    payload: SuggestionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not payload.author.strip():
        raise HTTPException(status_code=400, detail="Author is required")
    if payload.module not in VALID_MODULES:
        raise HTTPException(status_code=400, detail=f"Invalid module: {payload.module}")
    if not payload.body.strip():
        raise HTTPException(status_code=400, detail="Body is required")

    suggestion = Suggestion(
        author=payload.author.strip(),
        module=payload.module,
        body=payload.body.strip(),
    )
    db.add(suggestion)
    await db.flush()
    return {"ok": True, "id": suggestion.id}


@router.get("")
async def list_suggestions(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    result = await db.execute(
        select(Suggestion).order_by(Suggestion.created_at.desc())
    )
    rows = result.scalars().all()
    return [
        {
            "id": s.id,
            "author": s.author,
            "module": s.module,
            "body": s.body,
            "status": s.status,
            "created_at": s.created_at.isoformat() if s.created_at else None,
        }
        for s in rows
    ]
