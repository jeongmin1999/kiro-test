import http from "k6/http";
import { check, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";

// Ensure BASE_URL has http:// prefix
let BASE_URL = __ENV.BASE_URL || "http://localhost:8080";
if (BASE_URL && !BASE_URL.startsWith("http://") && !BASE_URL.startsWith("https://")) {
  BASE_URL = "http://" + BASE_URL;
}

// Custom metrics
const successRate = new Rate("success_rate");
const latency = new Trend("request_latency");

export const options = {
  scenarios: {
    // Gradual load increase to test KEDA scaling
    gradual_load: {
      executor: "ramping-arrival-rate",
      startRate: 5,
      timeUnit: "1s",
      preAllocatedVUs: 10,
      maxVUs: 100,
      stages: [
        { duration: "2m", target: 10 },   // Warm up
        { duration: "3m", target: 30 },   // Increase load - KEDA should scale up
        { duration: "3m", target: 50 },   // Higher load - more pods
        { duration: "2m", target: 20 },   // Decrease load
        { duration: "2m", target: 5 },    // Cool down - KEDA should scale down
      ],
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.1"],        // Less than 10% errors
    http_req_duration: ["p(95)<3000"],    // 95% of requests under 3s
    success_rate: ["rate>0.9"],           // More than 90% success
  },
};

export default function () {
  // Simple mix of endpoints
  const endpoints = [
    "/api/hello",
    "/api/cpu-heavy?seconds=0.3",
    "/api/sleep?ms=200",
  ];
  
  const endpoint = endpoints[Math.floor(Math.random() * endpoints.length)];
  const url = `${BASE_URL}${endpoint}`;
  
  const startTime = Date.now();
  const res = http.get(url, { timeout: "10s" });
  const duration = Date.now() - startTime;
  
  // Record metrics
  const success = res.status === 200;
  successRate.add(success);
  latency.add(duration);
  
  // Check response
  check(res, {
    "status is 200": (r) => r.status === 200,
    "response time OK": () => duration < 5000,
  });
  
  sleep(0.1);
}

export function handleSummary(data) {
  const metrics = data.metrics || {};
  
  // Safely extract metric values
  const totalReqs = metrics.http_reqs?.values?.count || 0;
  const failedReqs = metrics.http_req_failed?.values?.passes || 0;
  const avgDuration = metrics.http_req_duration?.values?.avg || 0;
  const p95Duration = metrics.http_req_duration?.values?.["p(95)"] || 0;
  const successRateValue = metrics.success_rate?.values?.rate || 0;
  
  const successPercent = (successRateValue * 100).toFixed(2);
  
  console.log("\n" + "=".repeat(60));
  console.log("KEDA Prometheus Scaling Test - Summary");
  console.log("=".repeat(60));
  console.log(`Total Requests:     ${totalReqs}`);
  console.log(`Failed Requests:    ${failedReqs}`);
  console.log(`Success Rate:       ${successPercent}%`);
  console.log(`Avg Response Time:  ${avgDuration.toFixed(2)} ms`);
  console.log(`P95 Response Time:  ${p95Duration.toFixed(2)} ms`);
  console.log("=".repeat(60) + "\n");
  
  return {
    "stdout": "",  // Empty to avoid duplicate output
  };
}
