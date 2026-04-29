import http from "k6/http";
import { check, sleep } from "k6";
import { Counter, Trend, Rate } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL || "http://localhost:8080";
const TEST_NAME = __ENV.TEST_NAME || "keda-prometheus-test";

// Custom metrics
const requestRate = new Rate("request_rate");
const latencyTrend = new Trend("custom_latency");
const errorRate = new Rate("error_rate");

export const options = {
  scenarios: {
    // Scenario 1: Sustained high request rate
    high_request_rate: {
      executor: "constant-arrival-rate",
      rate: 50,  // 50 requests per second
      timeUnit: "1s",
      duration: "3m",
      preAllocatedVUs: 10,
      maxVUs: 100,
      startTime: "0s",
      tags: { scenario: "high_rate" },
    },
    
    // Scenario 2: Burst traffic pattern
    burst_traffic: {
      executor: "ramping-arrival-rate",
      startRate: 10,
      timeUnit: "1s",
      preAllocatedVUs: 10,
      maxVUs: 150,
      stages: [
        { duration: "1m", target: 20 },
        { duration: "30s", target: 100 },  // Sudden burst
        { duration: "2m", target: 100 },
        { duration: "1m", target: 20 },
        { duration: "30s", target: 5 },
      ],
      startTime: "3m",
      tags: { scenario: "burst" },
    },
    
    // Scenario 3: Latency-inducing load
    latency_test: {
      executor: "ramping-vus",
      startVUs: 5,
      stages: [
        { duration: "1m", target: 20 },
        { duration: "2m", target: 40 },
        { duration: "1m", target: 10 },
      ],
      startTime: "6m",
      tags: { scenario: "latency" },
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<2500", "p(99)<4000"],
    request_rate: ["rate>0.95"],
    error_rate: ["rate<0.05"],
  },
  tags: {
    test_name: TEST_NAME,
    scaling_type: "keda-prometheus",
  },
};

export default function () {
  const scenario = __ENV.SCENARIO || "mixed";
  
  // Mix of different endpoint calls to generate varied metrics
  const endpoints = [
    { path: "/api/hello", weight: 0.3 },
    { path: "/api/cpu-heavy?seconds=0.3", weight: 0.4 },
    { path: "/api/sleep?ms=200", weight: 0.2 },
    { path: "/api/status", weight: 0.1 },
  ];
  
  const rand = Math.random();
  let cumWeight = 0;
  let selectedEndpoint = endpoints[0].path;
  
  for (const endpoint of endpoints) {
    cumWeight += endpoint.weight;
    if (rand <= cumWeight) {
      selectedEndpoint = endpoint.path;
      break;
    }
  }
  
  const startTime = Date.now();
  const res = http.get(`${BASE_URL}${selectedEndpoint}`, {
    tags: { 
      endpoint: selectedEndpoint,
      test_name: TEST_NAME,
    },
  });
  
  const duration = Date.now() - startTime;
  latencyTrend.add(duration);
  requestRate.add(res.status === 200);
  errorRate.add(res.status !== 200);

  check(res, {
    "status is 200": (r) => r.status === 200,
    "has valid response": (r) => r.body.length > 0,
  });

  // Variable sleep based on scenario
  const sleepTime = scenario === "burst" ? 0.05 : 0.2;
  sleep(sleepTime);
}

export function handleSummary(data) {
  const summary = {
    test_name: TEST_NAME,
    timestamp: new Date().toISOString(),
    metrics: {
      total_requests: data.metrics.http_reqs.values.count,
      failed_requests: data.metrics.http_req_failed.values.passes,
      avg_duration: data.metrics.http_req_duration.values.avg,
      p95_duration: data.metrics.http_req_duration.values["p(95)"],
      p99_duration: data.metrics.http_req_duration.values["p(99)"],
      min_duration: data.metrics.http_req_duration.values.min,
      max_duration: data.metrics.http_req_duration.values.max,
    },
    scenarios: {},
  };

  // Extract per-scenario metrics
  for (const [name, scenario] of Object.entries(data.root_group.groups)) {
    if (scenario.checks) {
      summary.scenarios[name] = {
        checks_passed: scenario.checks.passes || 0,
        checks_failed: scenario.checks.fails || 0,
      };
    }
  }

  return {
    [`results/keda-prometheus-${TEST_NAME}-summary.json`]: JSON.stringify(summary, null, 2),
    stdout: JSON.stringify(summary, null, 2),
  };
}
