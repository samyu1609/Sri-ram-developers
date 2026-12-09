import psycopg

conn = psycopg.connect("postgresql://postgres:@localhost:5432/sriramcity_db")
cur = conn.cursor()
cur.execute("SELECT id, email, phone, full_name, is_active FROM users;")
for r in cur.fetchall():
    print("User:", r)
cur.execute("SELECT id, name, display_name FROM roles;")
for r in cur.fetchall():
    print("Role:", r)
conn.close()

