from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.database.database import get_db
from app.models.models import Client as ClientModel, Account, AccountType
from app.schemas.schemas import ClientOut, ClientCreate
from app.services.ledger_service import get_client_ledger
from typing import List
import logging

logger = logging.getLogger("dhanapp.clients")
router = APIRouter(prefix="/clients", tags=["Clients"])


async def _compute_balance(client_id: int, db: AsyncSession):
    """Compute balance from the double-entry ledger."""
    entries = await get_client_ledger(client_id, db)
    total_debit = sum(e["debit"] for e in entries)
    total_credit = sum(e["credit"] for e in entries)
    balance = total_debit - total_credit
    return {
        "balance": balance,
        "total_debit": total_debit,
        "total_credit": total_credit,
        "status": "Outstanding" if balance > 0 else "Settled",
    }


@router.post("", response_model=ClientOut)
async def create_client(client: ClientCreate, db: AsyncSession = Depends(get_db)):
    try:
        logger.info(f"Attempting to create client: {client.model_dump()}")
        
        # Check if client with same name already exists to provide better error
        existing_client_result = await db.execute(select(ClientModel).where(ClientModel.name == client.name))
        if existing_client_result.scalars().first():
             raise HTTPException(status_code=400, detail=f"A client with the name '{client.name}' already exists.")

        # 1. Create the Client Ledger Account first
        # We append the phone number to the account name to ensure uniqueness even if names match
        account_name = f"Client: {client.name} ({client.phone})"
        
        new_account = Account(
            name=account_name,
            type=AccountType.ASSET, # Clients are Assets (Accounts Receivable)
            description=f"Automated ledger account for client {client.name}"
        )
        db.add(new_account)
        await db.flush() # Get the account ID
        
        # 2. Create the Client and link the account
        db_client = ClientModel(**client.model_dump(), account_id=new_account.id)
        db.add(db_client)
        await db.commit()
        await db.refresh(db_client)
        
        logger.info(f"SUCCESS: Client created with ID {db_client.id}")
        return {**db_client.__dict__, "balance": 0.0, "status": "Settled"}
        
    except Exception as e:
        logger.error(f"CRITICAL ERROR in create_client: {str(e)}", exc_info=True)
        print(f"FAILED TO SAVE CLIENT: {e}") # Print to terminal for immediate visibility
        await db.rollback()
        raise HTTPException(
            status_code=500, 
            detail=f"Database insertion failed: {str(e)}"
        )


@router.get("", response_model=List[ClientOut])
async def list_clients(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(ClientModel))
    clients = result.scalars().all()

    clients_with_balance = []
    for client in clients:
        balance_info = await _compute_balance(client.id, db)
        clients_with_balance.append({**client.__dict__, **balance_info})
    return clients_with_balance


@router.get("/{client_id}", response_model=ClientOut)
async def get_client(client_id: int, db: AsyncSession = Depends(get_db)):
    client = await db.get(ClientModel, client_id)
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    balance_info = await _compute_balance(client_id, db)
    return {**client.__dict__, **balance_info}


@router.delete("/{client_id}")
async def delete_client(client_id: int, db: AsyncSession = Depends(get_db)):
    from sqlalchemy.exc import IntegrityError
    client = await db.get(ClientModel, client_id)
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    try:
        await db.delete(client)
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Cannot delete client because they have active samples, invoices, or payments linked to them.")
    except Exception as e:
        await db.rollback()
        logger.error(f"Failed to delete client: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to delete client: {str(e)}")
        
    logger.info(f"Client deleted: id={client_id}")
    return {"message": "Client deleted"}
