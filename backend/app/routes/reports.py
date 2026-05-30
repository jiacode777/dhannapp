from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession
from app.database.database import get_db
from app.services.report_service import get_trial_balance, get_profit_loss, get_balance_sheet
import pandas as pd
import io

router = APIRouter(prefix="/reports", tags=["Reports"])

@router.get("/trial-balance")
async def trial_balance(db: AsyncSession = Depends(get_db)):
    return await get_trial_balance(db)

@router.get("/profit-loss")
async def profit_loss(db: AsyncSession = Depends(get_db)):
    return await get_profit_loss(db)

@router.get("/balance-sheet")
async def balance_sheet(db: AsyncSession = Depends(get_db)):
    return await get_balance_sheet(db)

@router.get("/export/excel")
async def export_excel(db: AsyncSession = Depends(get_db)):
    # Fetch data
    tb_data = await get_trial_balance(db)
    pl_data = await get_profit_loss(db)
    bs_data = await get_balance_sheet(db)
    
    # Create DataFrames
    df_tb = pd.DataFrame(tb_data)
    df_pl = pd.DataFrame([pl_data])
    df_bs = pd.DataFrame([bs_data])
    
    # Write to Excel in memory
    output = io.BytesIO()
    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        df_tb.to_excel(writer, sheet_name='Trial Balance', index=False)
        df_pl.to_excel(writer, sheet_name='Profit & Loss', index=False)
        df_bs.to_excel(writer, sheet_name='Balance Sheet', index=False)
    
    output.seek(0)
    
    return Response(
        content=output.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=financial_report.xlsx"}
    )
