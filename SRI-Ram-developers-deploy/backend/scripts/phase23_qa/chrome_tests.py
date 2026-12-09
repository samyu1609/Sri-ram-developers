"""Phase 23 Part 2 - Chromium UI pass at 6 widths with screenshots, console/network/overflow capture. NOT YET RUN.

Prereqs (run yourself): QA backend on the QA DB, and the built frontend served with /api proxied to it, e.g.
  python -m backend.scripts.phase23_qa.serve_qa --scenario full        # (not written: use uvicorn after bind_qa_db, see README note)
  cd frontend && npm ci && npx tsc && npx vite build && npx vite preview --port 4173   # proxy: see vite.config.ts
  python -m backend.scripts.phase23_qa.chrome_tests --scenario small --base http://localhost:4173
This is Playwright Chromium, NOT the branded Chrome desktop app. Screenshots -> backend/qa/phase23/screenshots/ (Git-ignore it).
"""
import argparse, csv, json, re
from backend.scripts.phase23_qa.common import QA_DIR, Recorder, scenario_paths

WIDTHS = [360, 390, 768, 1024, 1440, 1920]
PAGES = {"ADMIN": ["/admin/dashboard", "/admin/leaders", "/admin/member-registrations", "/admin/portfolio", "/admin/payments", "/admin/reports"],
         "STAFF": ["/staff/dashboard"],
         "LEADER": ["/leader/dashboard", "/leader/members", "/leader/portfolio"],
         "MEMBER": ["/member/dashboard"]}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--scenario", default="small"); ap.add_argument("--base", default="http://localhost:4173"); a = ap.parse_args()
    _, creds = scenario_paths(a.scenario)
    rows = list(csv.DictReader(open(creds, encoding="utf-8")))
    shots = QA_DIR / "screenshots"; shots.mkdir(parents=True, exist_ok=True)
    from playwright.sync_api import sync_playwright
    rec = Recorder("phase23-chrome", meta={"base": a.base, "browser": "playwright-chromium"})
    with sync_playwright() as pw:
        br = pw.chromium.launch(headless=True)
        rec.meta["chromium_version"] = br.version
        for role, paths in PAGES.items():
            row = next((r for r in rows if r["role"] == role), None)
            if not row:
                continue
            for w in WIDTHS:
                ctx = br.new_context(viewport={"width": w, "height": 900}); page = ctx.new_page()
                errs, bad = [], []
                page.on("console", lambda m: errs.append(m.text[:200]) if m.type == "error" else None)
                page.on("response", lambda r: bad.append(f"{r.status} {r.url[-80:]}") if r.status >= 400 and "/api/" in r.url else None)
                page.goto(f"{a.base}/auth/login"); page.wait_for_load_state("networkidle")
                page.locator('[aria-label="Choose role portal"] button', has_text=re.compile(role, re.I)).first.click()
                page.locator('input[autocomplete="username"]').fill(row["login_id"])
                page.locator('input[autocomplete="current-password"]').fill(row["password"])
                page.locator('button[type="submit"]').click()
                try:
                    page.wait_for_url(re.compile(r"/(admin|staff|leader|member)/"), timeout=15000)
                except Exception:
                    rec.add(f"{role}-{w}-login", f"{role} UI login at {w}px", "FAIL", f"url={page.url}"); ctx.close(); continue
                for pth in paths:
                    errs.clear(); bad.clear()
                    page.goto(a.base + pth); page.wait_for_load_state("networkidle")
                    overflow = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
                    name = f"{role}_{pth.strip('/').replace('/', '-')}_{w}.png"
                    page.screenshot(path=str(shots / name), full_page=True)
                    ok = overflow <= 1 and not errs and not bad
                    rec.add(f"{role}{pth}@{w}", f"{role} {pth} at {w}px", "PASS" if ok else "FAIL",
                            f"overflow={overflow}px console_errors={errs[:2]} api_4xx5xx={bad[:2]} shot={name}")
                ctx.close()
        br.close()
    print(rec.counts(), rec.save("chrome_" + a.scenario))
    print("NOTE: PASS here means no horizontal overflow / console error / failed API call. Visual quality still needs a human look at the screenshots.")

if __name__ == "__main__":
    main()
