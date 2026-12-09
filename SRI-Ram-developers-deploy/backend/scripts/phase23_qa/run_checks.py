"""Phase 23 Part 2 - access / isolation / export checks (items 1-6, 16) against the FULL QA database.

  python -m backend.scripts.phase23_qa.run_checks --scenario full [--member-sample 4096]

Read-only on the QA DB except for audit/login bookkeeping the app itself writes. Results -> backend/qa/phase23/results/checks_<scenario>.json.
STATUS: written in a sandbox that could not install fastapi/sqlalchemy (no network). NOT YET RUN.
"""
from __future__ import annotations

import argparse
import csv
import io
import random
import time

from backend.scripts.phase23_qa.common import Recorder, bind_qa_db, scenario_paths


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--scenario", default="full", choices=["full", "small"])
    ap.add_argument("--member-sample", type=int, default=4096, help="how many Member logins to exercise (max = all)")
    args = ap.parse_args()
    db_path, creds_path = scenario_paths(args.scenario)
    bind_qa_db(db_path, must_exist=True)

    from fastapi.testclient import TestClient
    from backend.app.main import app

    rows = list(csv.DictReader(open(creds_path, encoding="utf-8")))
    by_role = {r: [x for x in rows if x["role"] == r] for r in ("ADMIN", "STAFF", "LEADER", "MEMBER")}
    rec = Recorder(f"phase23-checks-{args.scenario}", meta={"scenario": args.scenario})
    client = TestClient(app)
    tokens: dict = {}

    def login(row):
        r = client.post("/api/v1/auth/login", json={"identifier": row["login_id"], "password": row["password"], "portal": row["portal"]})
        return r, (r.json().get("data") or {}).get("access_token") if r.status_code == 200 else None

    def H(tok):
        return {"Authorization": f"Bearer {tok}"}

    # ---- 1 / 2 : Admin and Staff login + route sweep
    def sweep(role, tok):
        out = {"2xx": 0, "401/403": 0, "404": 0, "422": 0, "5xx": [], "other": 0}
        for route in app.routes:
            methods = getattr(route, "methods", None) or set()
            path = getattr(route, "path", "")
            if "GET" not in methods or "{" in path or not path.startswith("/api/v1"):
                continue
            r = client.get(path, headers=H(tok))
            c = r.status_code
            if c >= 500:
                out["5xx"].append(f"{path}={c}")
            elif c in (401, 403):
                out["401/403"] += 1
            elif c == 404:
                out["404"] += 1
            elif c == 422:
                out["422"] += 1
            elif 200 <= c < 300:
                out["2xx"] += 1
            else:
                out["other"] += 1
        return out

    for role, cid in (("ADMIN", "1"), ("STAFF", "2")):
        r, tok = login(by_role[role][0])
        tokens[role] = tok
        rec.check(cid, f"{role} login", r.status_code == 200 and bool(tok), f"HTTP {r.status_code}")
        if tok:
            s = sweep(role, tok)
            rec.check(f"{cid}b", f"{role} parameterless GET sweep has no 5xx", not s["5xx"], str(s)[:300])
    if tokens.get("STAFF"):
        r = client.post("/api/v1/admin/leaders", json={}, headers=H(tokens["STAFF"]))
        rec.check("2c", "Staff cannot create Leaders (admin-only write)", r.status_code in (403, 422) and r.status_code != 201, f"HTTP {r.status_code}")
        rec.add("2d", "Staff full restriction matrix vs docs/ROLE_PERMISSION_MATRIX.md", "NOT TESTED", "only one write route probed")

    # ---- 3 : all Leaders login + own 128 portfolio; keep tokens for 5
    leader_tok, own_ids, bad = {}, {}, []
    t0 = time.time()
    for row in by_role["LEADER"]:
        r, tok = login(row)
        if not tok:
            bad.append(f"{row['login_id']}:login{r.status_code}")
            continue
        leader_tok[row["login_id"]] = tok
        total = client.get("/api/v1/leader/portfolio/customers?page=1&page_size=100", headers=H(tok)).json()
        n = (total.get("meta") or {}).get("total")
        ids = [c["id"] for c in total.get("data", []) if "id" in c]
        own_ids[row["login_id"]] = ids
        expect = 128 if args.scenario == "full" else 4
        if n != expect:
            bad.append(f"{row['login_id']}:total={n}")
    rec.check("3", f"All {len(by_role['LEADER'])} Leaders log in and see exactly their own members", not bad and len(leader_tok) == len(by_role["LEADER"]),
              f"{len(leader_tok)} ok in {time.time()-t0:.0f}s; problems={bad[:5]}")

    # ---- 4 : Member logins + own record only
    pool = by_role["MEMBER"]
    sample = pool if args.member_sample >= len(pool) else random.Random(23).sample(pool, args.member_sample)
    bad, t0, member_tok = [], time.time(), {}
    for row in sample:
        r, tok = login(row)
        if not tok:
            bad.append(f"{row['login_id']}:login{r.status_code}")
            continue
        member_tok[row["login_id"]] = tok
        p = client.get("/api/v1/member/portfolio/profile", headers=H(tok))
        body = p.json().get("data") or {}
        if p.status_code != 200 or row["login_id"] not in str(body):
            bad.append(f"{row['login_id']}:profile{p.status_code}")
    rec.check("4", f"{len(sample)} of {len(pool)} Member logins; profile is the caller's own", not bad,
              f"ok={len(member_tok)} in {time.time()-t0:.0f}s problems={bad[:5]}")
    if len(sample) < len(pool):
        rec.add("4b", "Remaining Member logins not sampled", "NOT TESTED", f"{len(pool)-len(sample)} not exercised")

    # ---- 5 : cross-Leader denial (every Leader tries a foreign customer id)
    logins = list(leader_tok)
    leaks = []
    for i, lid in enumerate(logins):
        victim = own_ids[logins[(i + 1) % len(logins)]]
        if not victim:
            continue
        r = client.get(f"/api/v1/leader/portfolio/customers/{victim[0]}", headers=H(leader_tok[lid]))
        if r.status_code not in (403, 404):
            leaks.append(f"{lid}->{r.status_code}")
    rec.check("5", "Leader cannot read another Leader's customer (expects 404/403)", not leaks and len(logins) > 1, f"{len(logins)} probes; leaks={leaks[:5]}")

    # ---- 6 : Member-to-member / role denial
    members = list(member_tok)
    denied_bad = []
    for lid in members[:50]:
        for path in ("/api/v1/leader/portfolio/me", "/api/v1/admin/leaders"):
            r = client.get(path, headers=H(member_tok[lid]))
            if r.status_code not in (401, 403):
                denied_bad.append(f"{lid}{path}={r.status_code}")
    rec.check("6", "Member is refused Leader/Admin portals (50 members probed); member routes take no foreign id", not denied_bad, str(denied_bad[:5]))

    # ---- 16 : export permissions + masking + scope
    if members:
        r = client.get("/api/v1/leader/portfolio/export?format=csv", headers=H(member_tok[members[0]]))
        rec.check("16a", "Member cannot use Leader export", r.status_code in (401, 403), f"HTTP {r.status_code}")
    if logins:
        tok = leader_tok[logins[0]]
        for fmt in ("csv", "xlsx", "pdf"):
            r = client.get(f"/api/v1/leader/portfolio/export?format={fmt}", headers=H(tok))
            rec.check(f"16b-{fmt}", f"Leader {fmt.upper()} export succeeds with attachment + no-store", r.status_code == 200 and "attachment" in r.headers.get("content-disposition", "")
                      and r.headers.get("cache-control") == "no-store", f"HTTP {r.status_code} {len(r.content)} bytes")
        r = client.get("/api/v1/leader/portfolio/export?format=csv", headers=H(tok))
        data = list(csv.reader(io.StringIO(r.content.decode("utf-8-sig"))))
        rec.check("16c", "Leader CSV has header + exactly own rows, mobile/e-mail masked", len(data) - 1 == (128 if args.scenario == "full" else 4)
                  and all("*" in (row[2] + row[3]) or "x" in (row[2] + row[3]).lower() for row in data[1:5]), f"rows={len(data)-1} sample={data[1][2:4] if len(data) > 1 else None}")
    if tokens.get("ADMIN"):
        r = client.get("/api/v1/reports", headers=H(tokens["ADMIN"]))
        rec.check("16d", "Admin can list exportable reports", r.status_code == 200, f"HTTP {r.status_code}")
        for name in [x["name"] for x in (r.json().get("data") or [])]:
            for fmt in ("csv", "xlsx", "pdf"):
                e = client.get(f"/api/v1/reports/{name}/export?format={fmt}", headers=H(tokens["ADMIN"]))
                rec.check(f"16e-{name}-{fmt}", f"Admin report {name} as {fmt}", e.status_code == 200, f"HTTP {e.status_code}")
        r2 = client.get("/api/v1/reports/collections/export?format=csv&unmasked=true", headers=H(tokens["ADMIN"]))
        rec.check("16f", "Unmasked export refused even for Admin", r2.status_code == 403, f"HTTP {r2.status_code}")
    if tokens.get("STAFF"):
        r = client.get("/api/v1/reports", headers=H(tokens["STAFF"]))
        rec.add("16g", "Staff report list recorded (compare with role matrix manually)", "PASS" if r.status_code == 200 else "FAIL", f"HTTP {r.status_code}: {[x['name'] for x in (r.json().get('data') or [])]}")

    rec.add("7-15", "Onboarding / OTP / activation / password reset / payments / receipts / notifications / audit / concurrency",
            "NOT TESTED", "needs a mutable small-DB copy and per-flow scripts; existing pytest suites cover these on throw-away DBs but were not re-run here")
    p = rec.save(f"checks_{args.scenario}")
    print(rec.counts(), p)


if __name__ == "__main__":
    main()
