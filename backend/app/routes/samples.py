from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from app.database.database import get_db
from app.models.models import Sample, Client, Test, SampleStatus
from app.schemas.schemas import SampleCreate, SampleOut
from app.services.sample_service import update_sample_status
from typing import List

router = APIRouter(prefix="/samples", tags=["Samples"])

@router.post("", response_model=SampleOut)
async def create_sample(sample_data: SampleCreate, db: AsyncSession = Depends(get_db)):
    try:
        print(f"Attempting to create sample: {sample_data.sample_name} for client {sample_data.client_id}")
        
        # Verify client exists
        client_result = await db.execute(select(Client).where(Client.id == sample_data.client_id))
        if not client_result.scalars().first():
            print(f"ERROR: Client {sample_data.client_id} not found")
            raise HTTPException(status_code=404, detail="Client not found")

        # Generate Sample ID (S-001) based on MAX ID to prevent collisions after deletions
        max_id_result = await db.execute(select(func.max(Sample.id)))
        max_id = max_id_result.scalar() or 0
        sample_id_str = f"S-{(max_id + 1):03d}"

        # Fetch tests to link
        tests_result = await db.execute(select(Test).where(Test.id.in_(sample_data.test_ids)))
        db_tests = tests_result.scalars().all()
        if len(db_tests) != len(sample_data.test_ids):
            print(f"ERROR: Invalid test IDs {sample_data.test_ids}")
            raise HTTPException(status_code=400, detail="One or more Test IDs are invalid")

        # Create Sample
        db_sample = Sample(
            sample_id=sample_id_str,
            client_id=sample_data.client_id,
            sample_name=sample_data.sample_name,
            status=sample_data.status,
            tests=db_tests
        )
        
        db.add(db_sample)
        await db.commit()
        await db.refresh(db_sample)
        
        # Reload with tests for response_model
        result = await db.execute(
            select(Sample).options(selectinload(Sample.tests)).where(Sample.id == db_sample.id)
        )
        print(f"SUCCESS: Sample created {sample_id_str}")
        return result.scalars().first()
    except Exception as e:
        print(f"CRITICAL ERROR in create_sample: {e}")
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("", response_model=List[SampleOut])
async def list_samples(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Sample).options(selectinload(Sample.tests))
    )
    return result.scalars().all()

@router.get("/{id}", response_model=SampleOut)
async def get_sample(id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Sample).options(selectinload(Sample.tests)).where(Sample.id == id)
    )
    db_sample = result.scalars().first()
    if not db_sample:
        raise HTTPException(status_code=404, detail="Sample not found")
    return db_sample

@router.put("/{id}/status", response_model=SampleOut)
async def update_status(id: int, new_status: SampleStatus, db: AsyncSession = Depends(get_db)):
    return await update_sample_status(db, id, new_status)

@router.delete("/{id}")
async def delete_sample(id: int, db: AsyncSession = Depends(get_db)):
    db_sample = await db.get(Sample, id)
    if not db_sample:
        raise HTTPException(status_code=404, detail="Sample not found")
    await db.delete(db_sample)
    await db.commit()
    return {"message": "Sample deleted"}
