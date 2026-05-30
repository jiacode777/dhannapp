from fastapi import FastAPI, Request, status, Depends
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from starlette.exceptions import HTTPException as StarletteHTTPException
from app.database.database import settings, get_db
from app.routes import clients, samples, tests, invoices, payments, dashboard, ledger, auth, reports, system
from typing import List
import logging

import os

# Setup logging
os.makedirs("logs", exist_ok=True)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[
        logging.FileHandler("logs/app.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("dhanapp")

app = FastAPI(title=settings.PROJECT_NAME)

# CORS Setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from sqlalchemy import text

# --- Global Error Handlers ---

@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    if exc.status_code == 404:
        return JSONResponse(
            status_code=status.HTTP_404_NOT_FOUND,
            content={"error": "Not found", "detail": exc.detail}
        )
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": "Error", "detail": exc.detail}
    )

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "error": "Validation error",
            "detail": str(exc.errors())
        }
    )

@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    logger.error(f"Internal Server Error: {str(exc)}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"error": "Server error"}
    )

from app.database.database import engine, Base, SessionLocal
from app.utils.auth import ensure_admin_exists

@app.on_event("startup")
async def startup():
    logger.info("Starting Dhanapp Lab Management API...")
    # Create all tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Database tables verified/created.")
    # Seed default admin if no users exist
    async with SessionLocal() as db:
        await ensure_admin_exists(db)
    logger.info("Startup complete.")

@app.on_event("shutdown")
async def shutdown():
    from app.utils.backup import trigger_backup
    logger.info("Shutdown detected — triggering final database backup...")
    trigger_backup()
    logger.info("Backup complete. Goodbye.")

@app.get("/health")
async def health(db = Depends(get_db)):
    try:
        await db.execute(text("SELECT 1"))
        return {"status": "ok", "db": "connected"}
    except Exception as e:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "error", "db": "disconnected", "detail": str(e)}
        )


@app.get("/")
async def root():
    return {"message": "Welcome to Lab Management API", "status": "running"}

from app.routes import clients, samples, tests, invoices, payments, dashboard, ledger, auth, reports, system

# Register All Routers
app.include_router(dashboard.router, prefix="/api/v1")
app.include_router(auth.router, prefix="/api/v1")
app.include_router(clients.router, prefix="/api/v1")
app.include_router(samples.router, prefix="/api/v1")
app.include_router(tests.router, prefix="/api/v1")
app.include_router(invoices.router, prefix="/api/v1")
app.include_router(payments.router, prefix="/api/v1")
app.include_router(ledger.router, prefix="/api/v1")
app.include_router(reports.router, prefix="/api/v1")
app.include_router(system.router, prefix="/api/v1")
