import os
import shutil
from datetime import datetime
from app.database.database import get_db_path

def trigger_backup():
    db_path = get_db_path()
    if not os.path.exists(db_path):
        return
        
    db_dir = os.path.dirname(db_path)
    backup_dir = os.path.join(db_dir, "backups")
    os.makedirs(backup_dir, exist_ok=True)
    
    timestamp = datetime.now().strftime("%Y-%m-%d_%H-%M-%S")
    backup_path = os.path.join(backup_dir, f"backup_{timestamp}.db")
    
    try:
        shutil.copy2(db_path, backup_path)
        print(f"Backup created at: {backup_path}")
        
        # Keep only last 10 backups
        backups = sorted([f for f in os.listdir(backup_dir) if f.endswith(".db")])
        if len(backups) > 10:
            for b in backups[:-10]:
                os.remove(os.path.join(backup_dir, b))
    except Exception as e:
        print(f"Backup failed: {e}")

# Global counter for invoice-based backups
invoice_counter = 0

def increment_invoice_counter():
    global invoice_counter
    invoice_counter += 1
    if invoice_counter >= 10:
        trigger_backup()
        invoice_counter = 0
