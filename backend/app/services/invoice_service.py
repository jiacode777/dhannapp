from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from fastapi import HTTPException, status
from app.models.models import Invoice, Sample, Test, sample_tests, InvoiceStatus
from typing import Optional

async def create_invoice(db: AsyncSession, sample_id: int) -> Invoice:
    # Check if invoice already exists
    existing_invoice = await db.execute(
        select(Invoice).where(Invoice.sample_id == sample_id)
    )
    if existing_invoice.scalars().first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invoice already exists for sample {sample_id}"
        )

    # Fetch sample and its tests
    query = (
        select(Sample)
        .where(Sample.id == sample_id)
    )
    result = await db.execute(query)
    sample = result.scalars().first()
    
    if not sample:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sample {sample_id} not found"
        )

    # Calculate total amount from linked tests
    # Note: Using join table to get tests
    tests_query = (
        select(Test.price)
        .join(sample_tests)
        .where(sample_tests.c.sample_id == sample_id)
    )
    tests_result = await db.execute(tests_query)
    prices = tests_result.scalars().all()
    
    if not prices:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot create invoice for sample with no tests"
        )
        
    total_amount = sum(prices)

    # Generate Invoice ID (INV-001 format)
    invoice_count_query = select(func.count(Invoice.id))
    invoice_count_result = await db.execute(invoice_count_query)
    count = invoice_count_result.scalar() or 0
    invoice_id_str = f"INV-{(count + 1):03d}"

    # Create Invoice
    new_invoice = Invoice(
        invoice_id=invoice_id_str,
        sample_id=sample_id,
        total_amount=total_amount,
        paid_amount=0.0,
        status=InvoiceStatus.UNPAID
    )

    db.add(new_invoice)
    await db.commit()
    await db.refresh(new_invoice)
    return new_invoice
