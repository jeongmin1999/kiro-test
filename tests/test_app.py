from fastapi.testclient import TestClient

import app.main as traffic_app


traffic_app.STARTUP_DELAY_SECONDS = 0
traffic_app.SHUTDOWN_DRAIN_SECONDS = 0
app = traffic_app.app


def test_health_and_readiness_endpoints() -> None:
    with TestClient(app) as client:
        health = client.get("/healthz")
        ready = client.get("/ready")

    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    assert ready.status_code == 200
    assert ready.json()["ready"] is True


def test_version_headers_and_payload() -> None:
    with TestClient(app) as client:
        response = client.get("/api/hello")

    assert response.status_code == 200
    assert response.headers["X-App-Version"] == "v1"
    assert response.json()["version"] == "v1"


def test_metrics_endpoint_exposes_prometheus_text() -> None:
    with TestClient(app) as client:
        response = client.get("/metrics")

    assert response.status_code == 200
    assert "traffic_lab_http_requests_total" in response.text
