import asyncio
import json
import logging
from sqlalchemy import select
from app.database.database import get_db, Base, engine
from app.services.ledger_service import update_invoice_config, get_invoice_config
from app.schemas.schemas import InvoiceConfig

async def test_invoice_config():
    try:
        # Create a session generator
        db_gen = get_db()
        db = await anext(db_gen)

        config = InvoiceConfig(prefix="TST", start=1, current=1, format="{prefix}-{number}", padding=3)
        await update_invoice_config(config, db)
        await db.commit()
        
        # Verify
        config_after = await get_invoice_config(db)
        print("CONFIG AFTER:", config_after)
        print("Success!")
    except Exception as e:
        print("ERROR:", e)

asyncio.run(test_invoice_config())
