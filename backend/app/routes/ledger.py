from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from app.database.database import get_db
from app.schemas.schemas import LedgerEntryOut
from app.services.ledger_service import get_client_ledger
from app.models.models import Client
from app.utils.pdf_generator import generate_client_statement
from fastapi.responses import Response
from typing import List
import logging

logger = logging.getLogger("dhanapp.ledger")
router = APIRouter(tags=["Ledger"])


@router.get("/ledger/{client_id}", response_model=List[LedgerEntryOut])
async def client_ledger(client_id: int, db: AsyncSession = Depends(get_db)):
    logger.info(f"Fetching ledger for client_id={client_id}")
    return await get_client_ledger(client_id, db)


@router.get("/ledger/{client_id}/pdf")
async def download_ledger_pdf(client_id: int, db: AsyncSession = Depends(get_db)):
    """Generates and streams a PDF account statement for the client."""
    try:
        pdf_bytes = await generate_client_statement(client_id, db)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=statement_client_{client_id}.pdf"},
        )
    except Exception as e:
        logger.error(f"PDF generation failed for client_id={client_id}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {str(e)}")


@router.get("/clients/{client_id}/balance")
async def client_balance(client_id: int, db: AsyncSession = Depends(get_db)):
    """Compute balance from the double-entry ledger."""
    client = await db.get(Client, client_id)
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")

    entries = await get_client_ledger(client_id, db)
    total_debit = sum(e["debit"] for e in entries)
    total_credit = sum(e["credit"] for e in entries)
    balance = total_debit - total_credit

    return {
        "client_id": client_id,
        "client_name": client.name,
        "total_debit": total_debit,
        "total_credit": total_credit,
        "balance": balance,
        "status": "Outstanding" if balance > 0 else "Settled",
    }
