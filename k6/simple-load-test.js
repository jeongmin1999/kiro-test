import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://localhost:8080";

export const options = {
  stages: [
    { duration: "1m", target: 10 },   // Ramp up to 10 users
    { duration: "3m", target: 30 },   // Stay at 30 users
    { duration: "2m", target: 50 },   // Ramp up to 50 users
    { duration: "2m", target: 10 },   // Ramp down
    { duration: "1m", target: 0 },    // Cool down
  ],
  thresholds: {
    http_req_failed: ["rate<0.1"],
    http_req_duration: ["p(95)<3000"],
  },
};

export default function () {
  // Random endpoint selection
  const endpoints = [
    "/api/hello",
    "/api/cpu-heavy?seconds=0.3",
    "/api/sleep?ms=200",
    "/api/status",
  ];
  
  const endpoint = endpoints[Math.floor(Math.random() * endpoints.length)];
  
  const res = http.get(`${BASE_URL}${endpoint}`, {
    timeout: "30s",
  });

  check(res, {
    "status is 200": (r) => r.status === 200,
    "response exists": (r) => r.body && r.body.length > 0,
  });

  sleep(1);
}

export function handleSummary(data) {
  const passed = data.metrics.checks ? data.metrics.checks.values.passes : 0;
  const failed = data.metrics.checks ? data.metrics.checks.values.fails : 0;
  const total = data.metrics.http_reqs ? data.metrics.http_reqs.values.count : 0;
  const failedReqs = data.metrics.http_req_failed ? data.metrics.http_req_failed.values.passes : 0;
  const avgDuration = data.metrics.http_req_duration ? data.metrics.http_req_duration.values.avg.toFixed(2) : 0;
  const p95Duration = data.metrics.http_req_duration ? data.metrics.http_req_duration.values["p(95)"].toFixed(2) : 0;

  return {
    stdout: `
╔═══════════════════════════════════════════════════╗
║         KEDA Load Test Results                    ║
╠═══════════════════════════════════════════════════╣
║ Total Requests:     ${String(total).padEnd(28)} ║
║ Failed Requests:    ${String(failedReqs).padEnd(28)} ║
║ Checks Passed:      ${String(passed).padEnd(28)} ║
║ Checks Failed:      ${String(failed).padEnd(28)} ║
║ Avg Response Time:  ${String(avgDuration).padEnd(23)} ms ║
║ P95 Response Time:  ${String(p95Duration).padEnd(23)} ms ║
╚═══════════════════════════════════════════════════╝
    `,
  };
}
