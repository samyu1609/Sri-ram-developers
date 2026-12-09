"""Phase 23 Part 2 - DB constraints and backup/restore (item 18), on a COPY of the QA DB. NOT YET RUN.
  python -m backend.scripts.phase23_qa.db_checks --scenario small
Never touches the source DB: copies to <name>.work.sqlite3 (deleted afterwards) and uses sqlite3's online backup API.
PostgreSQL pg_dump/pg_restore is NOT covered here.
"""
import argparse, shutil, sqlite3
from backend.scripts.phase23_qa.common import QA_DIR, Recorder, bind_qa_db, scenario_paths


def q(con, sql, *p):
    return con.execute(sql, p).fetchall()


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--scenario", default="small"); a = ap.parse_args()
    src, _ = scenario_paths(a.scenario); bind_qa_db(src, must_exist=True)
    work, restored = QA_DIR / f"phase23_{a.scenario}.work.sqlite3", QA_DIR / f"phase23_{a.scenario}.restored.sqlite3"
    for p in (work, restored):
        if p.exists(): p.unlink()
    shutil.copyfile(src, work)
    rec = Recorder("phase23-db", meta={"scenario": a.scenario, "engine": "sqlite"})
    con = sqlite3.connect(work); con.execute("PRAGMA foreign_keys=ON")
    rec.check("18-int", "integrity_check", q(con, "PRAGMA integrity_check")[0][0] == "ok")
    rec.check("18-fk", "foreign_key_check returns 0 rows", q(con, "PRAGMA foreign_key_check") == [])
    def must_fail(id, title, sql, *p):
        try:
            con.execute(sql, p); con.rollback(); rec.add(id, title, "FAIL", "statement was ACCEPTED")
        except sqlite3.IntegrityError as e:
            con.rollback(); rec.add(id, title, "PASS", f"rejected: {str(e)[:100]}")
    uid = q(con, "SELECT id, email, phone, login_id FROM users WHERE login_id LIKE 'MB-%' LIMIT 1")[0]
    cols = [r[1] for r in q(con, "PRAGMA table_info(users)")]
    must_fail("18-dup-email", "duplicate users.email rejected", "UPDATE users SET email=? WHERE id<>? AND id=(SELECT id FROM users WHERE id<>? LIMIT 1)", uid[1], uid[0], uid[0])
    must_fail("18-dup-login", "duplicate users.login_id rejected", "UPDATE users SET login_id=? WHERE id=(SELECT id FROM users WHERE id<>? LIMIT 1)", uid[3], uid[0])
    if "phone" in cols:
        must_fail("18-dup-phone", "duplicate users.phone rejected", "UPDATE users SET phone=? WHERE id=(SELECT id FROM users WHERE id<>? LIMIT 1)", uid[2], uid[0])
    must_fail("18-fk-orphan", "orphan member_registrations.leader_account_id rejected", "UPDATE member_registrations SET leader_account_id='00000000000000000000000000000000' WHERE rowid=1")
    must_fail("18-qa-marker", "qa_only_marker CHECK rejects non-QA value", "INSERT INTO qa_only_marker VALUES ('PROD','x')")
    # backup -> restore -> compare
    counts = lambda c: {t: q(c, f'SELECT COUNT(*) FROM "{t}"')[0][0] for (t,) in q(c, "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")}
    before = counts(con)
    dst = sqlite3.connect(restored); con.backup(dst); dst.close(); con.close()
    r = sqlite3.connect(restored); after = counts(r)
    rec.check("18-backup", "online backup restored: every table row count identical", before == after, f"{len(before)} tables")
    rec.check("18-restored-int", "restored copy passes integrity_check", q(r, "PRAGMA integrity_check")[0][0] == "ok"); r.close()
    for p in (work, restored): p.unlink()
    rec.add("18-pg", "PostgreSQL migration / pg_dump restore", "NOT TESTED", "no PostgreSQL in sandbox")
    print(rec.counts(), rec.save("db_" + a.scenario))

if __name__ == "__main__":
    main()
