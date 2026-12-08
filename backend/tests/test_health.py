from fastapi.testclient import TestClient

from backend.app.main import app


def test_the_api_answers():
    response = TestClient(app).get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
