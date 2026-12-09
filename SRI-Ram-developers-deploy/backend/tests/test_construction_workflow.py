from fastapi.testclient import TestClient
from backend.app.main import app


def test_construction_routes_require_auth():
    client = TestClient(app)
    res = client.get("/api/v1/construction/projects")
    assert res.status_code in (401, 403)
    res_post = client.post(
        "/api/v1/construction/projects",
        json={
            "buyer_id": "00000000-0000-0000-0000-000000000001",
            "plot_id": "00000000-0000-0000-0000-000000000002",
            "requirements": "2BHK villa construction",
        },
    )
    assert res_post.status_code in (401, 403)
