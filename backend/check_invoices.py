import sqlite3
import os

db_path = r'c:\Users\ASUS\Desktop\dhanapp\backend\lab_management.db'
if not os.path.exists(db_path):
    print(f"DB not found at {db_path}")
else:
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM invoices")
    rows = cursor.fetchall()
    print("Invoices in DB:")
    for row in rows:
        print(row)
    conn.close()
