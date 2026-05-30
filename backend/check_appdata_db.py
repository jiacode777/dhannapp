import asyncio
import os
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy import select
from app.models.models import Sample, Client, Account

async def check_db():
    app_data = os.getenv('APPDATA')
    db_path = os.path.join(app_data, "Dhanapp", "lab_management.db")
    print(f"Checking DB at: {db_path}")
    
    engine = create_async_engine(f"sqlite+aiosqlite:///{db_path}")
    Session = async_sessionmaker(bind=engine, class_=AsyncSession)
    
    async with Session() as db:
        samples = await db.execute(select(Sample))
        print("SAMPLES:", [s.sample_id for s in samples.scalars().all()])
        
        clients = await db.execute(select(Client))
        print("CLIENTS:", [c.name for c in clients.scalars().all()])

if __name__ == "__main__":
    asyncio.run(check_db())
