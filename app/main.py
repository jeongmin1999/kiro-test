import asyncio
import math
import os
import socket
import time
import uuid
from contextlib import asynccontextmanager
from typing import Callable

from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.responses import JSONResponse, PlainTextResponse
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Gauge, Histogram, generate_latest


APP_NAME = os.getenv("APP_NAME", "traffic-lab-api")
APP_VERSION = os.getenv("APP_VERSION", "v1")
APP_PORT = int(os.getenv("PORT", "8080"))
STARTUP_DELAY_SECONDS = float(os.getenv("APP_STARTUP_DELAY_SECONDS", "0"))
SHUTDOWN_DRAIN_SECONDS = float(os.getenv("APP_SHUTDOWN_DRAIN_SECONDS", "10"))
DEFAULT_CPU_SECONDS = float(os.getenv("APP_DEFAULT_CPU_SECONDS", "0.3"))
DEFAULT_SLEEP_MS = int(os.getenv("APP_DEFAULT_SLEEP_MS", "300"))


class AppState:
    def __init__(self) -> None:
        self.ready = False
        self.shutdown_started = False
        self.hostname = socket.gethostname()
        self.started_at = time.time()


state = AppState()


REQUEST_COUNT = Counter(
    "traffic_lab_http_requests_total",
    "Total HTTP requests handled by the app.",
    ["method", "path", "status"],
)
REQUEST_LATENCY = Histogram(
    "traffic_lab_http_request_duration_seconds",
    "HTTP request latency in seconds.",
    ["method", "path"],
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10),
)
IN_PROGRESS = Gauge(
    "traffic_lab_in_progress_requests",
    "Number of requests currently being processed.",
    ["method", "path"],
)
READINESS = Gauge(
    "traffic_lab_readiness_state",
    "Application readiness state. 1 means ready, 0 means not ready.",
)
INFO = Gauge(
    "traffic_lab_app_info",
    "Static app metadata.",
    ["app_name", "version", "hostname"],
)


def update_readiness_metric() -> None:
    READINESS.set(1 if state.ready and not state.shutdown_started else 0)


def cpu_burn(seconds: float) -> dict[str, float | int]:
    started = time.perf_counter()
    iterations = 0
    value = 0.0001
    while time.perf_counter() - started < seconds:
        value = math.sqrt(value + 123.456789)
        iterations += 1

    return {
        "target_seconds": seconds,
        "elapsed_seconds": round(time.perf_counter() - started, 4),
        "iterations": iterations,
    }


@asynccontextmanager
async def lifespan(_: FastAPI):
    INFO.labels(APP_NAME, APP_VERSION, state.hostname).set(1)
    state.ready = False
    state.shutdown_started = False
    update_readiness_metric()

    if STARTUP_DELAY_SECONDS > 0:
        await asyncio.sleep(STARTUP_DELAY_SECONDS)

    state.ready = True
    update_readiness_metric()

    yield

    state.shutdown_started = True
    state.ready = False
    update_readiness_metric()

    if SHUTDOWN_DRAIN_SECONDS > 0:
        await asyncio.sleep(SHUTDOWN_DRAIN_SECONDS)


app = FastAPI(title=APP_NAME, version=APP_VERSION, lifespan=lifespan)


@app.middleware("http")
async def metrics_middleware(request: Request, call_next: Callable) -> Response:
    path = request.url.path
    method = request.method
    started = time.perf_counter()
    IN_PROGRESS.labels(method, path).inc()

    try:
        response = await call_next(request)
    except Exception:
        REQUEST_COUNT.labels(method, path, "500").inc()
        REQUEST_LATENCY.labels(method, path).observe(time.perf_counter() - started)
        raise
    finally:
        IN_PROGRESS.labels(method, path).dec()

    REQUEST_COUNT.labels(method, path, str(response.status_code)).inc()
    REQUEST_LATENCY.labels(method, path).observe(time.perf_counter() - started)
    response.headers["X-App-Version"] = APP_VERSION
    response.headers["X-App-Hostname"] = state.hostname
    return response


@app.get("/")
async def root() -> dict[str, str]:
    return {
        "message": "traffic-lab-api",
        "version": APP_VERSION,
        "hostname": state.hostname,
    }


@app.get("/healthz")
async def healthz() -> dict[str, str]:
    return {"status": "ok", "version": APP_VERSION}


@app.get("/ready")
async def ready() -> JSONResponse:
    ready_now = state.ready and not state.shutdown_started
    status_code = 200 if ready_now else 503
    return JSONResponse(
        status_code=status_code,
        content={
            "ready": ready_now,
            "shutdown_started": state.shutdown_started,
            "version": APP_VERSION,
        },
    )


@app.get("/metrics")
async def metrics() -> PlainTextResponse:
    return PlainTextResponse(generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.get("/api/hello")
async def hello(request: Request) -> dict[str, str]:
    request_id = request.headers.get("x-request-id", str(uuid.uuid4()))
    return {
        "message": "hello from traffic-lab-api",
        "version": APP_VERSION,
        "hostname": state.hostname,
        "request_id": request_id,
    }


@app.get("/api/sleep")
async def sleep_endpoint(ms: int = Query(DEFAULT_SLEEP_MS, ge=0, le=30000)) -> dict[str, float | int | str]:
    started = time.perf_counter()
    await asyncio.sleep(ms / 1000)
    return {
        "slept_ms": ms,
        "elapsed_ms": round((time.perf_counter() - started) * 1000, 2),
        "version": APP_VERSION,
    }


@app.get("/api/cpu-heavy")
async def cpu_heavy(seconds: float = Query(DEFAULT_CPU_SECONDS, ge=0.05, le=10.0)) -> dict[str, float | int | str]:
    result = await asyncio.to_thread(cpu_burn, seconds)
    result["version"] = APP_VERSION
    return result


@app.get("/api/error")
async def error_endpoint(status_code: int = Query(500, ge=400, le=599)) -> None:
    raise HTTPException(status_code=status_code, detail=f"intentional error from {APP_VERSION}")


@app.post("/admin/readiness")
async def set_readiness(ready: bool = Query(...)) -> dict[str, bool | str]:
    state.ready = ready
    update_readiness_metric()
    return {"ready": state.ready, "version": APP_VERSION}


@app.get("/api/status")
async def status() -> dict[str, str | float | bool]:
    return {
        "app_name": APP_NAME,
        "version": APP_VERSION,
        "hostname": state.hostname,
        "ready": state.ready,
        "shutdown_started": state.shutdown_started,
        "uptime_seconds": round(time.time() - state.started_at, 2),
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host="0.0.0.0", port=APP_PORT)
