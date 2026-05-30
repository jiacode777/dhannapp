import asyncio
from app.database.database import SessionLocal
from app.models.models import Sample, Client, Account
from sqlalchemy import select

async def check_db():
    async with SessionLocal() as db:
        samples = await db.execute(select(Sample))
        print("SAMPLES:", [s.sample_id for s in samples.scalars().all()])
        
        clients = await db.execute(select(Client))
        print("CLIENTS:", [c.name for c in clients.scalars().all()])
        
        accounts = await db.execute(select(Account))
        print("ACCOUNTS:", [a.name for a in accounts.scalars().all()])

if __name__ == "__main__":
    asyncio.run(check_db())
