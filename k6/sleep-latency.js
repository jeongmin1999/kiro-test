import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://localhost:8080";
const SLEEP_MS = __ENV.SLEEP_MS || "300";

export const options = {
  scenarios: {
    latency_test: {
      executor: "constant-arrival-rate",
      rate: 15,
      timeUnit: "1s",
      duration: "10m",
      preAllocatedVUs: 20,
      maxVUs: 60,
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.02"],
    http_req_duration: ["p(95)<1500", "p(99)<2500"],
    checks: ["rate>0.98"],
  },
};

export default function () {
  const res = http.get(`${BASE_URL}/api/sleep?ms=${SLEEP_MS}`, {
    tags: { scenario: "sleep-latency" },
  });

  check(res, {
    "status is 200": (r) => r.status === 200,
    "elapsed_ms present": (r) => r.json("elapsed_ms") >= 0,
  });

  sleep(0.2);
}
