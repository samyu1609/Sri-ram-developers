import psycopg

passwords_to_try = ["", "postgres", "admin", "root", "123456", "password"]

for pwd in passwords_to_try:
    try:
        conn = psycopg.connect(
            host="localhost",
            port=5432,
            user="postgres",
            password=pwd,
            dbname="postgres",
            autocommit=True
        )
        print(f"SUCCESS connecting with password: '{pwd}'")
        cur = conn.cursor()
        cur.execute("SELECT datname FROM pg_database;")
        dbs = [row[0] for row in cur.fetchall()]
        print("Databases:", dbs)
        if "sriramcity_db" not in dbs:
            cur.execute("CREATE DATABASE sriramcity_db;")
            print("Created database sriramcity_db!")
        else:
            print("Database sriramcity_db already exists!")
        conn.close()
        break
    except Exception as e:
        print(f"Failed with password '{pwd}': {e}")

