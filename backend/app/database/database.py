from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from pydantic_settings import BaseSettings, SettingsConfigDict
import os
import json
import platform

def get_config():
    config_path = "config.json"
    if os.path.exists(config_path):
        with open(config_path, "r") as f:
            return json.load(f)
    return {}

def get_db_path():
    config = get_config()
    db_name = "lab_management.db"
    
    if platform.system() == "Windows":
        app_data = os.getenv('APPDATA')
        base_dir = os.path.join(app_data, "Dhanapp")
    else:
        base_dir = os.path.expanduser("~/.dhanapp")
    
    if os.path.exists(db_name):
        return os.path.abspath(db_name)
    
    if "db_path" in config:
        target_path = config["db_path"]
    else:
        target_path = os.path.join(base_dir, db_name)
        
    os.makedirs(os.path.dirname(target_path), exist_ok=True)
    
    # --- RESTORE LOGIC ---
    restore_file = os.path.join(os.path.dirname(target_path), "restore_pending.db")
    if os.path.exists(restore_file):
        try:
            import shutil
            # Ensure target directory exists
            os.makedirs(os.path.dirname(target_path), exist_ok=True)
            # Remove old DB and move restore file
            if os.path.exists(target_path):
                os.remove(target_path)
            shutil.move(restore_file, target_path)
            print(f"Database RESTORED from {restore_file}")
        except Exception as e:
            print(f"Restore failed: {e}")
            
    return target_path

class Settings(BaseSettings):
    PROJECT_NAME: str = "Lab Management API"
    DATABASE_URL: str = f"sqlite+aiosqlite:///{get_db_path()}"
    PORT: int = get_config().get("port", 8000)
    
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()

# Async Engine Setup
engine = create_async_engine(settings.DATABASE_URL, echo=True)

# Session factory
SessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

from sqlalchemy import MetaData

naming_convention = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s"
}

class Base(DeclarativeBase):
    metadata = MetaData(naming_convention=naming_convention)

async def get_db():
    async with SessionLocal() as session:
        yield session
