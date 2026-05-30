import sqlite3
conn = sqlite3.connect('lab_management.db')
cursor = conn.cursor()

# Drop the partial table
cursor.execute("DROP TABLE IF EXISTS ledger_entries;")

# Check if columns were added to invoices
cursor.execute("PRAGMA table_info(invoices);")
cols = [row[1] for row in cursor.fetchall()]
if 'client_id' in cols:
    print("Found client_id in invoices, but SQLite doesn't support dropping columns easily. This is getting complicated.")

conn.commit()
conn.close()
