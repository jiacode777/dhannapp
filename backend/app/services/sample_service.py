from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from fastapi import HTTPException, status
from app.models.models import Sample, SampleStatus

# Status Flow Mapping
STATUS_ORDER = [
    SampleStatus.RECEIVED,
    SampleStatus.TESTING,
    SampleStatus.REPORT_READY,
    SampleStatus.DELIVERED
]

async def update_sample_status(db: AsyncSession, sample_id: int, new_status: SampleStatus) -> Sample:
    # Fetch sample
    result = await db.execute(select(Sample).where(Sample.id == sample_id))
    sample = result.scalars().first()
    
    if not sample:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sample {sample_id} not found"
        )

    # Validate transition
    try:
        current_idx = STATUS_ORDER.index(sample.status)
        new_idx = STATUS_ORDER.index(new_status)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid status provided"
        )

    if new_idx <= current_idx:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot transition backwards or to the same status (Current: {sample.status.value})"
        )

    if new_idx != current_idx + 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid transition. You must go from {sample.status.value} to {STATUS_ORDER[current_idx + 1].value}"
        )

    # Update status
    sample.status = new_status
    await db.commit()
    await db.refresh(sample)
    return sample
