"""Phase 23 Part 2 - API latency with 4,096 Members (item 17). NOT YET RUN (sandbox had no fastapi/sqlalchemy).
  python -m backend.scripts.phase23_qa.perf --scenario full
In-process TestClient timings (no network, SQLite): relative numbers only, NOT a production benchmark.
"""
import argparse, csv, statistics, time
from backend.scripts.phase23_qa.common import Recorder, bind_qa_db, scenario_paths

BUDGET_S = {"login": 1.0, "list": 1.5, "dashboard": 2.0, "export_csv": 5.0, "export_pdf": 10.0, "report": 5.0}  # provisional targets, not client SLAs


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--scenario", default="full"); ap.add_argument("--runs", type=int, default=5)
    a = ap.parse_args()
    db, creds = scenario_paths(a.scenario); bind_qa_db(db, must_exist=True)
    from fastapi.testclient import TestClient
    from backend.app.main import app
    rows = list(csv.DictReader(open(creds, encoding="utf-8")))
    pick = lambda role: next(r for r in rows if r["role"] == role)
    c = TestClient(app); rec = Recorder("phase23-performance", meta={"scenario": a.scenario, "runs": a.runs})

    def timed(fn):
        ts = []
        for _ in range(a.runs):
            t = time.perf_counter(); r = fn(); ts.append(time.perf_counter() - t)
        return r, statistics.median(ts), max(ts)

    def tok(role):
        r = pick(role); x = c.post("/api/v1/auth/login", json={"identifier": r["login_id"], "password": r["password"], "portal": r["portal"]})
        return {"Authorization": "Bearer " + x.json()["data"]["access_token"]}

    lr = pick("MEMBER")
    r, med, mx = timed(lambda: c.post("/api/v1/auth/login", json={"identifier": lr["login_id"], "password": lr["password"], "portal": lr["portal"]}))
    rec.check("17-login", "Member login (Argon2)", r.status_code == 200 and med <= BUDGET_S["login"], f"median {med:.3f}s max {mx:.3f}s")
    A, L = tok("ADMIN"), tok("LEADER")
    cases = [("list", "Leader customer list (page 1/100)", "/api/v1/leader/portfolio/customers?page=1&page_size=100", L),
             ("list", "Leader customer list (page 2/50)", "/api/v1/leader/portfolio/customers?page=2&page_size=50", L),
             ("dashboard", "Admin dashboard", "/api/v1/dashboard/admin", A),
             ("dashboard", "Leader dashboard", "/api/v1/dashboard/leader", L),
             ("export_csv", "Leader CSV export (128 rows)", "/api/v1/leader/portfolio/export?format=csv", L),
             ("export_pdf", "Leader PDF export (128 rows)", "/api/v1/leader/portfolio/export?format=pdf", L)]
    for i, (k, title, path, h) in enumerate(cases):
        r, med, mx = timed(lambda: c.get(path, headers=h))
        rec.check(f"17-{i}", title, r.status_code == 200 and med <= BUDGET_S[k], f"HTTP {r.status_code} median {med:.3f}s max {mx:.3f}s budget {BUDGET_S[k]}s")
    rec.add("17-admin-4096", "Admin list/export across all 4,096 members", "NOT TESTED", "no admin all-member list endpoint was identified in Part 1; add the route here once confirmed")
    rec.add("17-payments", "Finance reports at scale", "NOT TESTED", "payments table is empty in the seeded data")
    print(rec.counts(), rec.save("performance_" + a.scenario))

if __name__ == "__main__":
    main()
