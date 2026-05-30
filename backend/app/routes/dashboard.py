from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, case
from app.database.database import get_db
from app.models.models import Transaction, Account, AccountType, Sample
from app.schemas.schemas import DashboardOut

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/", response_model=DashboardOut)
async def get_dashboard_stats(db: AsyncSession = Depends(get_db)):
    # 1. Total Invoiced (Sum of transactions credited to 'Sales' account)
    # Actually, easier: Sum of all transactions where credit_account name is 'Sales'
    sales_query = select(func.sum(Transaction.amount)).join(
        Account, Transaction.credit_account_id == Account.id
    ).where(Account.name == "Sales")
    total_invoiced = (await db.execute(sales_query)).scalar() or 0.0

    # 2. Total Collected (Sum of all transactions where debit_account starts with 'Bank')
    bank_query = select(func.sum(Transaction.amount)).join(
        Account, Transaction.debit_account_id == Account.id
    ).where(Account.name.like("Bank%"))
    total_collected = (await db.execute(bank_query)).scalar() or 0.0

    # 3. Total Receivable (Total Invoiced - Total Collected)
    total_receivable = total_invoiced - total_collected

    # 4. Clients with Dues (Count clients with positive balance in their Asset accounts)
    # We look for accounts of type ASSET that have 'Client:' in their name
    client_accounts_subquery = (
        select(
            Account.id,
            func.sum(case((Transaction.debit_account_id == Account.id, Transaction.amount), else_=0)).label("debits"),
            func.sum(case((Transaction.credit_account_id == Account.id, Transaction.amount), else_=0)).label("credits")
        )
        .join(Transaction, (Transaction.debit_account_id == Account.id) | (Transaction.credit_account_id == Account.id))
        .where(Account.name.like("Client:%"))
        .group_by(Account.id)
        .subquery()
    )
    
    dues_count_query = select(func.count()).select_from(client_accounts_subquery).where(
        client_accounts_subquery.c.debits > client_accounts_subquery.c.credits
    )
    clients_with_dues = (await db.execute(dues_count_query)).scalar() or 0

    return {
        "total_receivable": total_receivable,
        "total_collected": total_collected,
        "total_invoiced": total_invoiced,
        "clients_with_dues": clients_with_dues
    }

@router.get("/recent")
async def get_recent_activity(db: AsyncSession = Depends(get_db)):
    query = select(Sample).order_by(Sample.created_at.desc()).limit(5)
    result = await db.execute(query)
    samples = result.scalars().all()
    return samples
