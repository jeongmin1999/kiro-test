import http from "k6/http";
import { check, sleep } from "k6";
import { Counter } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL || "http://localhost:8080";
const REQUEST_TIMEOUT = __ENV.REQUEST_TIMEOUT || "10s";

export const versionChanges = new Counter("app_version_changes");
export const errorResponses = new Counter("app_error_responses");

let previousVersion = null;

export const options = {
  scenarios: {
    sustained_traffic: {
      executor: "constant-vus",
      vus: 20,
      duration: "15m",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.03"],
    http_req_duration: ["p(95)<1200", "p(99)<2500"],
    checks: ["rate>0.97"],
  },
};

export default function () {
  const res = http.get(`${BASE_URL}/api/hello`, {
    timeout: REQUEST_TIMEOUT,
    tags: { scenario: "rollout-and-rollback" },
  });

  const currentVersion = res.headers["X-App-Version"] || "unknown";

  if (previousVersion !== null && previousVersion !== currentVersion) {
    versionChanges.add(1, {
      from: previousVersion,
      to: currentVersion,
    });
  }

  previousVersion = currentVersion;

  if (res.status >= 500) {
    errorResponses.add(1, { version: currentVersion });
  }

  check(res, {
    "status under 500": (r) => r.status < 500,
    "version header exists": (r) => !!r.headers["X-App-Version"],
  });

  sleep(0.3);
}
