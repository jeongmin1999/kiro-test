# KEDA 테스트 빠른 시작 가이드

## 1. KEDA 배포 (처음 한 번만)

```bash
# KEDA 설치 확인
kubectl get pods -n keda

# 없으면 설치
helm repo add kedacore https://kedacore.github.io/charts
helm repo update
helm install keda kedacore/keda --namespace keda --create-namespace
```

## 2. 애플리케이션 배포

```bash
# KEDA Prometheus 설정으로 배포
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-prometheus.yaml \
  -n traffic-lab --create-namespace

# 배포 확인
kubectl get pods,svc,scaledobject -n traffic-lab
```

**확인 사항:**
- Pod 2개 실행 중 (minReplicas)
- Service type: LoadBalancer
- ScaledObject READY: True

## 3. LoadBalancer URL 확인

```bash
# URL 가져오기
export SERVICE_URL="http://$(kubectl get svc traffic-lab-traffic-lab -n traffic-lab -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')"

# URL 확인
echo $SERVICE_URL

# 테스트 (200 OK 응답 확인)
curl $SERVICE_URL/api/hello
```

**주의:** LoadBalancer DNS 전파까지 1-2분 소요될 수 있음

## 4. K6 부하 테스트 실행

```bash
# 테스트 실행 (12분 소요)
k6 run k6/keda-prometheus-scaling.js --env BASE_URL=${SERVICE_URL}
```

**예상 출력:**
```
scenarios: (100.00%) 1 scenario, 100 max VUs, 12m30s max duration
* gradual_load: Up to 50 iterations/s for 12m0s over 5 stages
```

## 5. 실시간 모니터링

**다른 터미널에서:**

```bash
# Pod 및 KEDA 상태 모니터링
watch -n 2 'kubectl get scaledobject,pods -n traffic-lab'
```

**확인 사항:**
- `READY: True` - KEDA가 정상 작동 중
- `ACTIVE: True` - 현재 스케일링 중 (threshold 초과)
- `ACTIVE: False` - 대기 중 (threshold 미만)
- Pod 개수 변화 (2 → 3 → 4 → ... → 2)

## 6. 예상 스케일링 동작

| 시간 | RPS | 예상 Pod 수 | 설명 |
|------|-----|-------------|------|
| 0-2분 | 5-10 | 2 | 워밍업 (minReplicas) |
| 2-5분 | 10-30 | 3-4 | 스케일 업 시작 |
| 5-8분 | 30-50 | 5-6 | 높은 부하 |
| 8-10분 | 50-20 | 4-3 | 감소 시작 |
| 10-12분 | 20-5 | 2 | 쿨다운 (minReplicas) |

**계산 공식:**
```
필요한 Pod 수 = 총 RPS / threshold(10)
예: 30 RPS → 30/10 = 3 pods
```

## 7. Grafana 대시보드 확인

```bash
# Grafana 접속 정보 확인
kubectl get svc -n monitoring | grep grafana
```

**대시보드:**
1. Grafana 접속
2. **KEDA vs HPA Scaling Comparison** 대시보드 열기
3. 확인 항목:
   - Replica Count (KEDA) - Pod 개수 변화
   - Request Rate (RPS) - 초당 요청 수
   - KEDA Scaler Status - ACTIVE/READY 상태
   - Pod Status - Running/Pending/Terminating

## 8. 문제 해결

### Pod가 스케일되지 않음

```bash
# 1. KEDA ScaledObject 상태 확인
kubectl describe scaledobject traffic-lab-keda-scaler -n traffic-lab

# 2. Prometheus 메트릭 확인
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090

# 브라우저에서 http://localhost:9090 접속 후 쿼리 실행:
# sum(rate(traffic_lab_http_requests_total{namespace="traffic-lab",path=~"/api/.*"}[1m])) / count(kube_pod_info{namespace="traffic-lab"}) or vector(0)

# 3. ServiceMonitor 확인
kubectl get servicemonitor -n traffic-lab
```

### K6 에러: "unsupported protocol scheme"

```bash
# BASE_URL에 http:// 접두사 추가
export SERVICE_URL="http://a009660111dda44c6a3a080d3a3abf9a-1209517694.ap-northeast-2.elb.amazonaws.com"
```

### K6 에러: "no such host"

```bash
# LoadBalancer DNS 전파 대기 (1-2분)
# 또는 IP 직접 사용
kubectl get svc traffic-lab-traffic-lab -n traffic-lab
```

### Service가 ClusterIP로 변경됨

```bash
# values-keda-prometheus.yaml 확인
grep "type:" helm/traffic-lab/values-keda-prometheus.yaml

# LoadBalancer로 재배포
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-prometheus.yaml \
  -n traffic-lab
```

## 9. 정리 (테스트 완료 후)

```bash
# 애플리케이션 삭제
helm uninstall traffic-lab -n traffic-lab

# 네임스페이스 삭제
kubectl delete namespace traffic-lab

# KEDA 삭제 (선택사항)
helm uninstall keda -n keda
kubectl delete namespace keda
```

## 10. 추가 테스트 시나리오

### 더 높은 부하 테스트

`values-keda-prometheus.yaml` 수정:
```yaml
keda:
  maxReplicas: 20  # 10 → 20으로 증가
  triggers:
    prometheus:
      threshold: "5"  # 10 → 5로 감소 (더 민감하게)
```

### 더 빠른 스케일링

```yaml
keda:
  pollingInterval: 10  # 15 → 10초
  cooldownPeriod: 60   # 120 → 60초
  advanced:
    scaleDown:
      stabilizationWindowSeconds: 60  # 180 → 60초
```

## 참고 문서

- `README-for-beginner.md` - 전체 프로젝트 가이드
- `docs/keda-vs-hpa-comparison-guide.md` - KEDA vs HPA 비교
- `docs/keda-installation-guide.md` - KEDA 설치 상세 가이드
- `k6/README.md` - K6 테스트 상세 설명
- `k6/CHANGES.md` - K6 스크립트 변경 이력
