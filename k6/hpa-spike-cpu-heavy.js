import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://localhost:8080";
const CPU_SECONDS = __ENV.CPU_SECONDS || "0.5";

export const options = {
  scenarios: {
    sudden_spike: {
      executor: "ramping-vus",
      startVUs: 2,
      stages: [
        { duration: "30s", target: 2 },
        { duration: "15s", target: 60 },
        { duration: "30s", target: 60 },
        { duration: "15s", target: 2 },
        { duration: "30s", target: 2 },
        { duration: "15s", target: 0 },
      ],
      gracefulRampDown: "10s",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.10"],
    http_req_duration: ["p(95)<5000", "p(99)<8000"],
    checks: ["rate>0.90"],
  },
};

export default function () {
  const res = http.get(`${BASE_URL}/api/cpu-heavy?seconds=${CPU_SECONDS}`, {
    tags: { scenario: "hpa-spike-cpu-heavy" },
  });

  check(res, {
    "status is 200": (r) => r.status === 200,
    "response has iterations": (r) => r.json("iterations") > 0,
  });

  sleep(0.1);
}
