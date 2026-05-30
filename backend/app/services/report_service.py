from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, case
from app.models.models import Account, Transaction, AccountType
from typing import List, Dict, Any

async def get_trial_balance(db: AsyncSession):
    # Sum debits and credits for all accounts
    query = select(
        Account.name,
        Account.type,
        func.sum(case((Transaction.debit_account_id == Account.id, Transaction.amount), else_=0)).label("debit"),
        func.sum(case((Transaction.credit_account_id == Account.id, Transaction.amount), else_=0)).label("credit")
    ).outerjoin(
        Transaction, (Transaction.debit_account_id == Account.id) | (Transaction.credit_account_id == Account.id)
    ).group_by(Account.id)
    
    result = await db.execute(query)
    rows = result.all()
    
    return [
        {
            "account": row.name,
            "type": row.type.value,
            "debit": row.debit or 0.0,
            "credit": row.credit or 0.0,
            "balance": (row.debit or 0.0) - (row.credit or 0.0)
        } for row in rows
    ]

async def get_profit_loss(db: AsyncSession):
    # Revenue (Income)
    revenue_query = select(func.sum(Transaction.amount)).join(
        Account, Transaction.credit_account_id == Account.id
    ).where(Account.type == AccountType.INCOME)
    revenue = (await db.execute(revenue_query)).scalar() or 0.0
    
    # Expenses
    expense_query = select(func.sum(Transaction.amount)).join(
        Account, Transaction.debit_account_id == Account.id
    ).where(Account.type == AccountType.EXPENSE)
    expenses = (await db.execute(expense_query)).scalar() or 0.0
    
    return {
        "revenue": revenue,
        "expenses": expenses,
        "net_profit": revenue - expenses
    }

async def get_balance_sheet(db: AsyncSession):
    # Assets
    assets_query = select(
        func.sum(case((Transaction.debit_account_id == Account.id, Transaction.amount), else_=0)) -
        func.sum(case((Transaction.credit_account_id == Account.id, Transaction.amount), else_=0))
    ).select_from(Account).join(
        Transaction, (Transaction.debit_account_id == Account.id) | (Transaction.credit_account_id == Account.id)
    ).where(Account.type == AccountType.ASSET)
    assets = (await db.execute(assets_query)).scalar() or 0.0
    
    # Liabilities
    liabilities_query = select(
        func.sum(case((Transaction.credit_account_id == Account.id, Transaction.amount), else_=0)) -
        func.sum(case((Transaction.debit_account_id == Account.id, Transaction.amount), else_=0))
    ).select_from(Account).join(
        Transaction, (Transaction.debit_account_id == Account.id) | (Transaction.credit_account_id == Account.id)
    ).where(Account.type == AccountType.LIABILITY)
    liabilities = (await db.execute(liabilities_query)).scalar() or 0.0
    
    # Equity
    equity_query = select(
        func.sum(case((Transaction.credit_account_id == Account.id, Transaction.amount), else_=0)) -
        func.sum(case((Transaction.debit_account_id == Account.id, Transaction.amount), else_=0))
    ).select_from(Account).join(
        Transaction, (Transaction.debit_account_id == Account.id) | (Transaction.credit_account_id == Account.id)
    ).where(Account.type == AccountType.EQUITY)
    equity = (await db.execute(equity_query)).scalar() or 0.0
    
    return {
        "assets": assets,
        "liabilities": liabilities,
        "equity": equity,
        "is_balanced": round(assets, 2) == round(liabilities + equity, 2)
    }
