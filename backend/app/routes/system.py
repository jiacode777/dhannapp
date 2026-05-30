from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
import os
import shutil
from sqlalchemy.ext.asyncio import AsyncSession
from app.database.database import get_db_path, get_db
from app.utils.backup import trigger_backup
from app.schemas.schemas import InvoiceConfig, InvoiceTemplateConfig
from app.services.ledger_service import get_invoice_config, update_invoice_config, get_template_config, update_template_config

router = APIRouter(prefix="/system", tags=["System"])

@router.get("/config/invoice", response_model=InvoiceConfig)
async def get_system_invoice_config(db: AsyncSession = Depends(get_db)):
    return await get_invoice_config(db)

@router.put("/config/invoice")
async def update_system_invoice_config(config: InvoiceConfig, db: AsyncSession = Depends(get_db)):
    try:
        await update_invoice_config(config, db)
        await db.commit()
        return {"message": "Invoice configuration updated"}
    except Exception as e:
        await db.rollback()
        import logging
        logging.getLogger("dhanapp").error(f"Failed to update invoice config: {e}", exc_info=True)
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/config/template", response_model=InvoiceTemplateConfig)
async def get_system_template_config(db: AsyncSession = Depends(get_db)):
    import logging
    logger = logging.getLogger("dhanapp.system")
    logger.info("Fetching template configuration from SQLite database...")
    print("Fetching template configuration from SQLite database...")
    res = await get_template_config(db)
    logger.info(f"Successfully retrieved template configuration. Image URL length: {len(res.template) if res.template else 0}. Mapped fields: {list(res.fields.keys()) if res.fields else []}")
    print(f"Successfully retrieved template configuration. Image URL length: {len(res.template) if res.template else 0}. Mapped fields: {list(res.fields.keys()) if res.fields else []}")
    return res

@router.put("/config/template")
async def update_system_template_config(config: InvoiceTemplateConfig, db: AsyncSession = Depends(get_db)):
    import logging
    logger = logging.getLogger("dhanapp.system")
    logger.info(f"Saving system template config. Image present: {config.template is not None}. Fields: {list(config.fields.keys()) if config.fields else []}")
    print(f"Saving system template config. Image present: {config.template is not None}. Fields: {list(config.fields.keys()) if config.fields else []}")
    try:
        await update_template_config(config, db)
        await db.commit()
        logger.info("Template configuration successfully saved and committed to the database.")
        print("Template configuration successfully saved and committed to the database.")
        return {"message": "Invoice template configuration updated"}
    except Exception as e:
        await db.rollback()
        logger.error(f"Failed to update template config: {e}", exc_info=True)
        print(f"ERROR: Failed to update template config in SQLite: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/backup")
async def manual_backup():
    trigger_backup()
    return {"message": "Backup triggered"}

@router.post("/restore")
async def restore_database(file: UploadFile = File(...)):
    if not file.filename.endswith(".db"):
        raise HTTPException(status_code=400, detail="Invalid file type. Please upload a .db file.")
        
    db_path = get_db_path()
    db_dir = os.path.dirname(db_path)
    restore_pending_path = os.path.join(db_dir, "restore_pending.db")
    
    try:
        with open(restore_pending_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        return {
            "message": "Database restore pending. Please RESTART the application to complete the restore.",
            "file": file.filename
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to upload restore file: {str(e)}")

@router.get("/backups")
async def list_backups():
    db_path = get_db_path()
    db_dir = os.path.dirname(db_path)
    backup_dir = os.path.join(db_dir, "backups")
    if not os.path.exists(backup_dir):
        return []
    return sorted(os.listdir(backup_dir), reverse=True)
