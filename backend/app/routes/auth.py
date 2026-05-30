from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.database.database import get_db
from app.schemas.schemas import UserLogin, UserOut
from app.utils.auth import create_user, get_user_by_username, verify_password
from app.models.models import UserRole
import logging

logger = logging.getLogger("dhanapp.auth")

router = APIRouter(prefix="/auth", tags=["Auth"])

@router.post("/login")
async def login(credentials: UserLogin, db: AsyncSession = Depends(get_db)):
    user = await get_user_by_username(credentials.username, db)
    if not user or not verify_password(credentials.password, user.hashed_password):
        logger.warning(f"Failed login attempt for user: {credentials.username}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    logger.info(f"Successful login: {user.username} (role={user.role.value})")
    return {
        "message": "Login successful",
        "username": user.username,
        "role": user.role.value
    }

@router.post("/register", response_model=UserOut)
async def register(
    credentials: UserLogin,
    role: UserRole = Query(default=UserRole.STAFF),
    db: AsyncSession = Depends(get_db)
):
    existing = await get_user_by_username(credentials.username, db)
    if existing:
        raise HTTPException(status_code=400, detail="Username already registered")
    user = await create_user(credentials.username, credentials.password, db, role=role)
    logger.info(f"New user registered: {user.username} (role={user.role.value})")
    return user
