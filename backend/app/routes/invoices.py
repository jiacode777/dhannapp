from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.database.database import get_db
from app.models.models import Invoice, Sample
from app.schemas.schemas import InvoiceOut, InvoiceCreate
from app.services.ledger_service import create_invoice_with_ledger
from sqlalchemy.orm import joinedload
from typing import List

router = APIRouter(prefix="/invoices", tags=["Invoices"])

async def map_invoice_to_out(db_invoice: Invoice, db: AsyncSession) -> dict:
    # Safely get client name without triggering lazy load
    from app.models.models import Client, Sample, Test
    client_name = "Unknown"
    if db_invoice.client_id:
        client = await db.get(Client, db_invoice.client_id)
        if client:
            client_name = client.name
    
    items = []
    if db_invoice.sample_id:
        result = await db.execute(
            select(Sample).options(selectinload(Sample.tests)).where(Sample.id == db_invoice.sample_id)
        )
        sample = result.scalars().first()
        if sample:
            items = [{"name": t.name, "price": t.price} for t in sample.tests]

    return {
        "id": db_invoice.id,
        "invoice_id": db_invoice.invoice_id,
        "client_id": db_invoice.client_id,
        "sample_id": db_invoice.sample_id,
        "amount": db_invoice.amount,
        "status": db_invoice.status,
        "created_at": db_invoice.created_at,
        "client_name": client_name,
        "recipient_name": db_invoice.recipient_name,
        "recipient_phone": db_invoice.recipient_phone,
        "recipient_address": db_invoice.recipient_address,
        "items": items
    }

@router.post("", response_model=InvoiceOut)
async def create_invoice(invoice_data: InvoiceCreate, db: AsyncSession = Depends(get_db)):
    try:
        print(f"Attempting to create invoice for client {invoice_data.client_id} (amount: {invoice_data.amount})")
        db_invoice = await create_invoice_with_ledger(
            client_id=invoice_data.client_id,
            amount=invoice_data.amount,
            db=db,
            sample_id=invoice_data.sample_id,
            recipient_name=invoice_data.recipient_name,
            recipient_phone=invoice_data.recipient_phone,
            recipient_address=invoice_data.recipient_address,
            invoice_id=invoice_data.invoice_id,
            created_at=invoice_data.created_at
        )
        print(f"SUCCESS: Invoice created {db_invoice.invoice_id}")
        return await map_invoice_to_out(db_invoice, db)
    except Exception as e:
        print(f"ERROR creating invoice: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("", response_model=List[InvoiceOut])
async def list_invoices(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Invoice).options(joinedload(Invoice.client))
    )
    invoices = result.scalars().all()
    return [await map_invoice_to_out(inv, db) for inv in invoices]

@router.get("/{id}", response_model=InvoiceOut)
async def get_invoice(id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Invoice).options(joinedload(Invoice.client)).where(Invoice.id == id)
    )
    db_invoice = result.scalars().first()
    if not db_invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return await map_invoice_to_out(db_invoice, db)

# Removed legacy PDF generation in favor of custom templates.

