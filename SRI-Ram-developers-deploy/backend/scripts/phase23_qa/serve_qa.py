"""Serve the app (uvicorn) against a QA database only. NOT YET RUN.  python -m backend.scripts.phase23_qa.serve_qa --scenario small --port 8000"""
import argparse
from backend.scripts.phase23_qa.common import bind_qa_db, scenario_paths

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--scenario", default="small"); ap.add_argument("--port", type=int, default=8000); a = ap.parse_args()
    bind_qa_db(scenario_paths(a.scenario)[0], must_exist=True)
    import uvicorn
    uvicorn.run("backend.app.main:app", host="127.0.0.1", port=a.port)
