import psycopg

conn = psycopg.connect("postgresql://postgres:@localhost:5432/sriramcity_db")
cur = conn.cursor()
cur.execute("""
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    ORDER BY table_name;
""")
tables = [r[0] for r in cur.fetchall()]
print(f"Total tables in sriramcity_db: {len(tables)}")
for t in tables:
    cur.execute(f"SELECT count(*) FROM {t}")
    cnt = cur.fetchone()[0]
    print(f"  - {t}: {cnt} rows")
conn.close()

