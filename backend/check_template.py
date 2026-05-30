import asyncio
from app.database.database import SessionLocal
from app.models.models import SystemSetting
from sqlalchemy import select

async def get_config():
    async with SessionLocal() as db:
        r = await db.execute(select(SystemSetting).filter(SystemSetting.key == "invoice_template_config"))
        s = r.scalars().first()
        print(s.value if s else "None")

if __name__ == "__main__":
    asyncio.run(get_config())
