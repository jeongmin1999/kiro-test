# K6 Load Test Scripts for KEDA

## KEDA Prometheus Scaling Test

### 사용법

```bash
# 1. 서비스 URL 확인
export SERVICE_URL="http://$(kubectl get svc traffic-lab-traffic-lab -n traffic-lab -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')"

# 2. URL이 제대로 설정되었는지 확인
echo $SERVICE_URL

# 3. 테스트 실행
k6 run k6/keda-prometheus-scaling.js --env BASE_URL=${SERVICE_URL}
```

### 테스트 시나리오

이 스크립트는 KEDA의 Prometheus 기반 스케일링을 테스트합니다:

```
0-2분:   5 → 10 RPS   (워밍업)
2-5분:   10 → 30 RPS  (부하 증가 - KEDA 스케일 업 시작)
5-8분:   30 → 50 RPS  (높은 부하 - 더 많은 Pod 생성)
8-10분:  50 → 20 RPS  (부하 감소)
10-12분: 20 → 5 RPS   (쿨다운 - KEDA 스케일 다운)
```

### 예상 결과

KEDA ScaledObject 설정 (threshold: 10 RPS per pod):

- **0-2분**: Pod 2개 유지 (minReplicas)
- **2-5분**: Pod 3-4개로 증가 (RPS > 10/pod)
- **5-8분**: Pod 5-6개로 증가 (RPS > 10/pod)
- **8-12분**: Pod 점진적 감소 → 2개로 복귀

### 실시간 모니터링

테스트 실행 중 다른 터미널에서:

```bash
# Pod 및 KEDA 상태 모니터링
watch -n 2 'kubectl get scaledobject,pods -n traffic-lab'

# KEDA ScaledObject 상세 정보
kubectl describe scaledobject traffic-lab-keda-scaler -n traffic-lab

# Prometheus 쿼리 확인 (현재 RPS per pod)
# Grafana → Explore → Prometheus 데이터소스에서:
# sum(rate(http_requests_total{namespace="traffic-lab"}[1m])) / count(kube_pod_info{namespace="traffic-lab"}) or vector(0)
```

### Grafana 대시보드

테스트 결과를 시각화하려면:

1. Grafana 접속: `http://[GRAFANA-URL]`
2. 대시보드: **KEDA vs HPA Scaling Comparison**
3. 확인 항목:
   - Replica Count (KEDA)
   - Request Rate (RPS)
   - Pod Status
   - KEDA Scaler Status

### 간단한 테스트

빠른 동작 확인용:

```bash
k6 run k6/simple-load-test.js --env BASE_URL=${SERVICE_URL}
```

### 문제 해결

**에러: "unsupported protocol scheme"**
- BASE_URL에 `http://` 접두사가 없는 경우 발생
- 해결: `export SERVICE_URL="http://[로드밸런서-URL]"`

**에러: "no such host"**
- LoadBalancer DNS가 아직 전파되지 않음
- 해결: 1-2분 대기 후 재시도

**Pod가 스케일되지 않음**
- KEDA ScaledObject 상태 확인: `kubectl get scaledobject -n traffic-lab`
- Prometheus 메트릭 확인: Grafana에서 쿼리 실행
- Threshold 확인: `values-keda-prometheus.yaml`에서 threshold 값 확인
