import sqlite3
c = sqlite3.connect(r"prisma\dev.db")
rows = c.execute(
    "select name from sqlite_master where type='table' and name like 'Transaction%'"
).fetchall()
print("tables:", rows)
c.close()
