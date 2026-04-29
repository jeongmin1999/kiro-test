# K6 스크립트 변경 사항

## 변경 날짜
2026-04-29

## 변경 이유
- HPA 전용 테스트 파일 제거 (KEDA 테스트만 유지)
- K6 실행 시 발생하는 에러 수정
- 스크립트 단순화 및 안정성 향상

## 제거된 파일
- `hpa-cpu-heavy.js` (HPA 전용)
- `hpa-spike-cpu-heavy.js` (HPA 전용)
- `baseline-hello.js` (HPA 전용)
- `sleep-latency.js` (HPA 전용)
- `rollout-and-rollback.js` (HPA 전용)

## 유지된 파일
- `keda-prometheus-scaling.js` (완전히 재작성)
- `simple-load-test.js` (백업용)
- `README.md` (업데이트됨)

## 주요 변경 사항

### 1. `keda-prometheus-scaling.js` 완전 재작성

**이전 문제점:**
```
TypeError: Cannot read property 'toFixed' of undefined or null
at handleSummary (file:///root/k8s-toyproject/k6/keda-prometheus-scaling.js:148:49(206))
```

**원인:**
- `handleSummary` 함수에서 메트릭 값이 없을 때 `toFixed()` 호출
- 복잡한 시나리오 설정 (gradual_ramp + spike_test)
- 불필요한 커스텀 메트릭 (Counter 사용하지 않음)

**해결 방법:**
- 안전한 메트릭 추출 (null/undefined 체크)
- 단순화된 시나리오 (gradual_load 하나만)
- 필요한 메트릭만 사용 (Rate, Trend)
- 간단하고 명확한 handleSummary 구현

### 2. 새로운 스크립트 특징

**시나리오:**
```javascript
{
  executor: "ramping-arrival-rate",
  stages: [
    { duration: "2m", target: 10 },   // 워밍업
    { duration: "3m", target: 30 },   // KEDA 스케일 업
    { duration: "3m", target: 50 },   // 높은 부하
    { duration: "2m", target: 20 },   // 감소
    { duration: "2m", target: 5 },    // 쿨다운
  ]
}
```

**엔드포인트:**
- `/api/hello` - 가벼운 요청
- `/api/cpu-heavy?seconds=0.3` - CPU 부하
- `/api/sleep?ms=200` - 지연 시뮬레이션

**메트릭:**
- `success_rate` - 성공률 추적
- `request_latency` - 응답 시간 추적
- 기본 HTTP 메트릭 (duration, failed, etc.)

**Thresholds:**
- `http_req_failed: rate<0.1` - 에러율 10% 미만
- `http_req_duration: p(95)<3000` - 95% 요청 3초 이내
- `success_rate: rate>0.9` - 성공률 90% 이상

### 3. 안전한 handleSummary 구현

```javascript
export function handleSummary(data) {
  const metrics = data.metrics || {};
  
  // 안전한 메트릭 추출 (null/undefined 방지)
  const totalReqs = metrics.http_reqs?.values?.count || 0;
  const failedReqs = metrics.http_req_failed?.values?.passes || 0;
  const avgDuration = metrics.http_req_duration?.values?.avg || 0;
  const p95Duration = metrics.http_req_duration?.values?.["p(95)"] || 0;
  const successRateValue = metrics.success_rate?.values?.rate || 0;
  
  // 안전한 퍼센트 계산
  const successPercent = (successRateValue * 100).toFixed(2);
  
  // 간단한 콘솔 출력
  console.log("\n" + "=".repeat(60));
  console.log("KEDA Prometheus Scaling Test - Summary");
  console.log("=".repeat(60));
  console.log(`Total Requests:     ${totalReqs}`);
  console.log(`Failed Requests:    ${failedReqs}`);
  console.log(`Success Rate:       ${successPercent}%`);
  console.log(`Avg Response Time:  ${avgDuration.toFixed(2)} ms`);
  console.log(`P95 Response Time:  ${p95Duration.toFixed(2)} ms`);
  console.log("=".repeat(60) + "\n");
  
  return { "stdout": "" };
}
```

## 사용 방법

### 기본 실행
```bash
export SERVICE_URL="http://$(kubectl get svc traffic-lab-traffic-lab -n traffic-lab -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')"
k6 run k6/keda-prometheus-scaling.js --env BASE_URL=${SERVICE_URL}
```

### 모니터링
```bash
watch -n 2 'kubectl get scaledobject,pods -n traffic-lab'
```

## 예상 결과

- **에러 없이 실행 완료** ✓
- **KEDA가 RPS 기반으로 Pod 스케일링** ✓
- **명확한 테스트 결과 출력** ✓

## 테스트 체크리스트

- [ ] K6 스크립트가 에러 없이 실행됨
- [ ] KEDA ScaledObject가 READY=True 상태
- [ ] RPS가 threshold(10) 초과 시 Pod 증가
- [ ] 부하 감소 시 Pod 감소 (cooldown 후)
- [ ] Grafana 대시보드에서 메트릭 확인 가능
