import http from "k6/http";
import { check, sleep } from "k6";
import { Counter, Trend } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL || "http://localhost:8080";
const CPU_SECONDS = __ENV.CPU_SECONDS || "0.5";
const TEST_NAME = __ENV.TEST_NAME || "keda-cpu-test";

// Custom metrics for comparison
const scalingEvents = new Counter("scaling_events");
const podCount = new Trend("pod_count");
const responseTime = new Trend("response_time_ms");

export const options = {
  scenarios: {
    keda_cpu_scaling: {
      executor: "ramping-vus",
      startVUs: 2,
      stages: [
        // Warm-up phase
        { duration: "1m", target: 5 },
        
        // Gradual increase to test KEDA's scaling behavior
        { duration: "2m", target: 15 },
        { duration: "2m", target: 30 },
        
        // Spike to test rapid scaling
        { duration: "30s", target: 60 },
        { duration: "3m", target: 60 },
        
        // Scale down test
        { duration: "2m", target: 30 },
        { duration: "2m", target: 10 },
        { duration: "1m", target: 0 },
      ],
      gracefulRampDown: "30s",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<3000", "p(99)<5000"],
    checks: ["rate>0.95"],
    response_time_ms: ["p(95)<3000"],
  },
  tags: {
    test_name: TEST_NAME,
    scaling_type: "keda",
  },
};

export default function () {
  const startTime = Date.now();
  
  const res = http.get(`${BASE_URL}/api/cpu-heavy?seconds=${CPU_SECONDS}`, {
    tags: { 
      scenario: "keda-cpu-comparison",
      test_name: TEST_NAME,
    },
  });

  const duration = Date.now() - startTime;
  responseTime.add(duration);

  check(res, {
    "status is 200": (r) => r.status === 200,
    "response has iterations": (r) => r.json("iterations") > 0,
    "response time < 3s": () => duration < 3000,
  });

  // Extract pod information from response headers
  const hostname = res.headers["X-App-Hostname"];
  if (hostname) {
    // Track unique pods (simplified - in real scenario, query Kubernetes API)
    console.log(`Request handled by: ${hostname}`);
  }

  sleep(0.3);
}

export function handleSummary(data) {
  return {
    [`results/keda-${TEST_NAME}-summary.json`]: JSON.stringify(data, null, 2),
    stdout: `
╔════════════════════════════════════════════════════════════════╗
║           KEDA vs HPA Comparison Test Results                 ║
╠════════════════════════════════════════════════════════════════╣
║ Test Name: ${TEST_NAME.padEnd(50)} ║
║ Total Requests: ${String(data.metrics.http_reqs.values.count).padEnd(43)} ║
║ Failed Requests: ${String(data.metrics.http_req_failed.values.passes).padEnd(42)} ║
║ Avg Response Time: ${String(data.metrics.http_req_duration.values.avg.toFixed(2)).padEnd(38)} ms ║
║ P95 Response Time: ${String(data.metrics.http_req_duration.values["p(95)"].toFixed(2)).padEnd(38)} ms ║
║ P99 Response Time: ${String(data.metrics.http_req_duration.values["p(99)"].toFixed(2)).padEnd(38)} ms ║
╚════════════════════════════════════════════════════════════════╝
    `,
  };
}
