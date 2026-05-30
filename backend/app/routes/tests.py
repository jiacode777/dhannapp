from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.database.database import get_db
from app.models.models import Test
from app.schemas.schemas import TestOut, TestCreate
from typing import List

router = APIRouter(prefix="/tests", tags=["Tests"])

@router.get("", response_model=List[TestOut])
async def list_tests(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Test))
    return result.scalars().all()

@router.post("", response_model=TestOut)
async def create_test(test_data: TestCreate, db: AsyncSession = Depends(get_db)):
    db_test = Test(**test_data.model_dump())
    db.add(db_test)
    await db.commit()
    await db.refresh(db_test)
    return db_test
