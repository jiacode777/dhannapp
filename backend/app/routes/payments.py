from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.database.database import get_db
from app.models.models import Payment
from app.schemas.schemas import PaymentOut, PaymentCreate
from app.services.ledger_service import add_payment_with_ledger
from sqlalchemy.orm import joinedload
from typing import List

router = APIRouter(prefix="/payments", tags=["Payments"])

async def map_payment_to_out(db_payment: Payment, db: AsyncSession) -> dict:
    # Safely get client name without triggering lazy load
    from app.models.models import Client
    client_name = "Unknown"
    if db_payment.client_id:
        client = await db.get(Client, db_payment.client_id)
        if client:
            client_name = client.name
    
    return {
        "id": db_payment.id,
        "payment_id": db_payment.payment_id,
        "client_id": db_payment.client_id,
        "invoice_id": db_payment.invoice_id,
        "amount": db_payment.amount,
        "method": db_payment.method,
        "created_at": db_payment.created_at,
        "client_name": client_name
    }

@router.post("", response_model=PaymentOut)
async def create_payment(payment_data: PaymentCreate, db: AsyncSession = Depends(get_db)):
    try:
        print(f"Attempting to record payment: {payment_data.amount} for client {payment_data.client_id} (Invoice: {payment_data.invoice_id})")
        db_payment = await add_payment_with_ledger(
            client_id=payment_data.client_id,
            amount=payment_data.amount,
            method=payment_data.method,
            db=db,
            invoice_id=payment_data.invoice_id
        )
        print(f"SUCCESS: Payment recorded {db_payment.payment_id}")
        return await map_payment_to_out(db_payment, db)
    except Exception as e:
        print(f"ERROR recording payment: {e}")
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail=str(e))

@router.get("", response_model=List[PaymentOut])
async def list_all_payments(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Payment).options(joinedload(Payment.client)))
    payments = result.scalars().all()
    return [await map_payment_to_out(p, db) for p in payments]

@router.get("/{id}", response_model=PaymentOut)
async def get_payment(id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Payment).options(joinedload(Payment.client)).where(Payment.id == id)
    )
    db_payment = result.scalars().first()
    if not db_payment:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Payment not found")
    return await map_payment_to_out(db_payment, db)

