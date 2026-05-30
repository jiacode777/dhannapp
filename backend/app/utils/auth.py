import bcrypt
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.models import User, UserRole
import logging

logger = logging.getLogger("dhanapp.auth")

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))

async def create_user(username: str, password: str, db: AsyncSession, role: UserRole = UserRole.STAFF):
    hashed = hash_password(password)
    user = User(username=username, hashed_password=hashed, role=role)
    db.add(user)
    await db.commit()
    await db.refresh(user)
    logger.info(f"User created: {username} role={role.value}")
    return user

async def get_user_by_username(username: str, db: AsyncSession):
    result = await db.execute(select(User).where(User.username == username))
    return result.scalars().first()

async def ensure_admin_exists(db: AsyncSession):
    """
    Called on startup — creates the default admin account if no users exist.
    """
    result = await db.execute(select(User))
    if not result.scalars().first():
        logger.info("No users found — creating default admin (admin/admin123)")
        await create_user("admin", "admin123", db, role=UserRole.ADMIN)
