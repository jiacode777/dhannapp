import asyncio
from app.database.database import SessionLocal
from app.models.models import Sample, Client, Account
from sqlalchemy import select

async def check_db():
    async with SessionLocal() as db:
        samples_res = await db.execute(select(Sample))
        samples = samples_res.scalars().all()
        print("SAMPLES LIST:")
        for s in samples:
            print(f"ID: {s.id}, SampleID: {s.sample_id}, Name: {s.sample_name}, ClientID: {s.client_id}")

if __name__ == "__main__":
    asyncio.run(check_db())
