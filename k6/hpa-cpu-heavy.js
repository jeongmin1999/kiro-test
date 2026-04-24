import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://localhost:8080";
const CPU_SECONDS = __ENV.CPU_SECONDS || "0.5";

export const options = {
  scenarios: {
    hpa_cpu_burst: {
      executor: "ramping-vus",
      startVUs: 2,
      stages: [
        { duration: "2m", target: 5 },
        { duration: "3m", target: 20 },
        { duration: "5m", target: 40 },
        { duration: "3m", target: 20 },
        { duration: "2m", target: 0 },
      ],
      gracefulRampDown: "30s",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<3000", "p(99)<5000"],
    checks: ["rate>0.95"],
  },
};

export default function () {
  const res = http.get(`${BASE_URL}/api/cpu-heavy?seconds=${CPU_SECONDS}`, {
    tags: { scenario: "hpa-cpu-heavy" },
  });

  check(res, {
    "status is 200": (r) => r.status === 200,
    "response has iterations": (r) => r.json("iterations") > 0,
  });

  sleep(0.2);
}
