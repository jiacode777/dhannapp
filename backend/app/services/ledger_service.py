from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from fastapi import HTTPException
from app.models.models import Client, Invoice, Payment, Account, Transaction, AccountType, InvoiceStatus, SystemSetting
from app.utils.backup import increment_invoice_counter
from typing import Optional
import logging
import json
from datetime import datetime
from app.schemas.schemas import InvoiceConfig, InvoiceTemplateConfig

logger = logging.getLogger("dhanapp.ledger")

async def get_or_create_account(name: str, account_type: AccountType, db: AsyncSession):
    result = await db.execute(select(Account).where(Account.name == name))
    account = result.scalars().first()
    if not account:
        account = Account(name=name, type=account_type)
        db.add(account)
        await db.flush()
        logger.info(f"Created new account: '{name}' ({account_type.value})")
    return account

async def get_invoice_config(db: AsyncSession) -> InvoiceConfig:
    result = await db.execute(select(SystemSetting).where(SystemSetting.key == "invoice_config"))
    setting = result.scalars().first()
    if setting:
        return InvoiceConfig(**json.loads(setting.value))
    return InvoiceConfig()

async def update_invoice_config(config: InvoiceConfig, db: AsyncSession):
    result = await db.execute(select(SystemSetting).where(SystemSetting.key == "invoice_config"))
    setting = result.scalars().first()
    if not setting:
        setting = SystemSetting(key="invoice_config", value=config.model_dump_json())
        db.add(setting)
    else:
        setting.value = config.model_dump_json()
    await db.flush()

async def get_template_config(db: AsyncSession) -> InvoiceTemplateConfig:
    result = await db.execute(select(SystemSetting).where(SystemSetting.key == "invoice_template_config"))
    setting = result.scalars().first()
    if setting:
        try:
            return InvoiceTemplateConfig(**json.loads(setting.value))
        except Exception:
            pass
    return InvoiceTemplateConfig()

async def update_template_config(config: InvoiceTemplateConfig, db: AsyncSession):
    result = await db.execute(select(SystemSetting).where(SystemSetting.key == "invoice_template_config"))
    setting = result.scalars().first()
    if not setting:
        setting = SystemSetting(key="invoice_template_config", value=config.model_dump_json())
        db.add(setting)
    else:
        setting.value = config.model_dump_json()
    await db.flush()

async def create_invoice_with_ledger(
    client_id: int, 
    amount: float, 
    db: AsyncSession, 
    sample_id: Optional[int] = None,
    recipient_name: Optional[str] = None,
    recipient_phone: Optional[str] = None,
    recipient_address: Optional[str] = None,
    invoice_id: Optional[str] = None,
    created_at: Optional[datetime] = None
):
    """
    CRASH-SAFE: All operations happen inside a single atomic transaction.
    """
    client = await db.get(Client, client_id)
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")

    logger.info(f"Creating invoice for client={client_id} amount={amount}")

    try:
        # --- Accounts setup (inside transaction) ---
        sales_account = await get_or_create_account("Sales", AccountType.INCOME, db)

        if not client.account_id:
            client_account = await get_or_create_account(
                f"Client: {client.name}", AccountType.ASSET, db
            )
            client.account_id = client_account.id
        else:
            client_account = await db.get(Account, client.account_id)

        # --- Generate or Validate invoice ID ---
        if invoice_id:
            # Mode B: Manual Override
            # Check for duplicates
            duplicate = await db.execute(select(Invoice).where(Invoice.invoice_id == invoice_id))
            if duplicate.scalars().first():
                raise HTTPException(status_code=400, detail=f"Duplicate invoice number: {invoice_id}")
            invoice_id_str = invoice_id
        else:
            # Mode A: Auto
            config = await get_invoice_config(db)
            
            # Smart Format System
            num_str = str(config.current).zfill(config.padding)
            invoice_id_str = config.format.replace("{prefix}", config.prefix).replace("{number}", num_str)
            
            # Check for duplicates (even in auto mode, just to be safe)
            duplicate = await db.execute(select(Invoice).where(Invoice.invoice_id == invoice_id_str))
            if duplicate.scalars().first():
                 # If duplicate, maybe it was manually entered before? 
                 # We could try to find the next available number, but for now let's just error
                 raise HTTPException(status_code=400, detail=f"Auto-generated duplicate invoice number: {invoice_id_str}. Please update settings.")

            # Increment counter
            config.current += 1
            await update_invoice_config(config, db)

        new_invoice = Invoice(
            invoice_id=invoice_id_str,
            client_id=client_id,
            sample_id=sample_id,
            amount=amount,
            status=InvoiceStatus.UNPAID,
            recipient_name=recipient_name,
            recipient_phone=recipient_phone,
            recipient_address=recipient_address,
            created_at=created_at or datetime.utcnow()
        )
        db.add(new_invoice)
        await db.flush()  # Get the invoice PK before creating the transaction

        # --- Double-entry journal entry (same transaction) ---
        journal = Transaction(
            debit_account_id=client_account.id,
            credit_account_id=sales_account.id,
            amount=amount,
            description=f"Sales Invoice {invoice_id_str}",
            invoice_id=new_invoice.id,
            date=new_invoice.created_at # Match transaction date with invoice date
        )
        db.add(journal)

        # Single atomic commit — if this fails, EVERYTHING rolls back
        await db.commit()
        await db.refresh(new_invoice)

        logger.info(f"Invoice created: {invoice_id_str} (id={new_invoice.id})")
        increment_invoice_counter()  # Trigger backup every 10 invoices
        return new_invoice

    except HTTPException:
        await db.rollback()
        raise
    except Exception as e:
        await db.rollback()
        logger.error(f"Invoice creation failed — rolled back. Error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Transaction failed and was rolled back: {str(e)}")


async def add_payment_with_ledger(
    client_id: int, amount: float, method: str, db: AsyncSession, invoice_id: Optional[int] = None
):
    """
    CRASH-SAFE: Atomic double-entry payment.
    Debit Bank/Cash Account (Asset) / Credit Client Account (reduces receivable)
    Now also updates Invoice status if invoice_id is provided.
    """
    client = await db.get(Client, client_id)
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")

    logger.info(f"Processing payment for client={client_id} amount={amount} method={method} invoice_id={invoice_id}")

    try:
        bank_account = await get_or_create_account(f"Bank: {method}", AccountType.ASSET, db)

        if not client.account_id:
            client_account = await get_or_create_account(
                f"Client: {client.name}", AccountType.ASSET, db
            )
            client.account_id = client_account.id
        else:
            client_account = await db.get(Account, client.account_id)

        count = (await db.execute(select(func.count(Payment.id)))).scalar() or 0
        payment_id_str = f"PAY-{(count + 1):03d}"

        new_payment = Payment(
            payment_id=payment_id_str,
            client_id=client_id,
            invoice_id=invoice_id,
            amount=amount,
            method=method,
        )
        db.add(new_payment)
        await db.flush()

        # Update Invoice Status if linked
        if invoice_id:
            invoice = await db.get(Invoice, invoice_id)
            if invoice:
                # Basic status logic: If payment >= amount, mark as Paid. 
                # (Ideally we should check sum of all payments, but this is a good start)
                if amount >= invoice.amount:
                    invoice.status = InvoiceStatus.PAID
                else:
                    invoice.status = InvoiceStatus.PARTIAL
                logger.info(f"Updated invoice {invoice.invoice_id} status to {invoice.status.value}")

        journal = Transaction(
            debit_account_id=bank_account.id,
            credit_account_id=client_account.id,
            amount=amount,
            description=f"Payment Received {payment_id_str} via {method}",
            payment_id=new_payment.id,
            invoice_id=invoice_id # Link transaction to invoice as well
        )
        db.add(journal)

        await db.commit()
        await db.refresh(new_payment)

        logger.info(f"Payment recorded: {payment_id_str} (id={new_payment.id})")
        return new_payment

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        logger.error(f"Payment failed — rolled back. Error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Transaction failed and was rolled back: {str(e)}")


async def get_client_ledger(client_id: int, db: AsyncSession):
    client = await db.get(Client, client_id)
    if not client or not client.account_id:
        return []

    query = (
        select(Transaction)
        .where(
            (Transaction.debit_account_id == client.account_id)
            | (Transaction.credit_account_id == client.account_id)
        )
        .order_by(Transaction.date.asc())
    )

    result = await db.execute(query)
    transactions = result.scalars().all()

    history = []
    balance = 0.0
    for tx in transactions:
        is_debit = tx.debit_account_id == client.account_id
        balance += tx.amount if is_debit else -tx.amount
        history.append(
            {
                "id": tx.id,
                "date": tx.date,
                "description": tx.description,
                "debit": tx.amount if is_debit else 0,
                "credit": tx.amount if not is_debit else 0,
                "balance": balance,
            }
        )
    return history
