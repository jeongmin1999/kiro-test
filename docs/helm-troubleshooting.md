# Helm 트러블슈팅 가이드

## YAML 파싱 에러 해결

### 에러: `could not find expected ':'`

**증상:**
```
Error: UPGRADE FAILED: YAML parse error on traffic-lab/templates/keda-scaledobject.yaml: 
error converting YAML to JSON: yaml: line 53: could not find expected ':'
```

**원인:**
- YAML 파일에서 멀티라인 문자열 처리 오류
- Prometheus 쿼리 같은 긴 문자열을 잘못 포맷팅

**해결 방법:**

#### 잘못된 예시 ❌
```yaml
query: |
  sum(rate(traffic_lab_http_requests_total{namespace="traffic-lab"}[1m])) / 
  count(kube_pod_info{namespace="traffic-lab"})
```

#### 올바른 예시 ✅
```yaml
query: >-
  sum(rate(traffic_lab_http_requests_total{namespace="traffic-lab"}[1m])) / 
  count(kube_pod_info{namespace="traffic-lab"})
```

**YAML 멀티라인 문자열 연산자:**
- `|` : 줄바꿈 유지 (literal)
- `>` : 줄바꿈을 공백으로 변환 (folded)
- `>-` : 줄바꿈을 공백으로 변환하고 마지막 줄바꿈 제거 (권장)
- `|-` : 줄바꿈 유지하고 마지막 줄바꿈 제거

---

## Helm 템플릿 검증

### 로컬에서 템플릿 검증

```bash
# 템플릿 렌더링 테스트 (실제 배포 없이)
helm template traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-prometheus.yaml \
  --debug

# 특정 리소스만 확인
helm template traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-prometheus.yaml \
  --show-only templates/keda-scaledobject.yaml

# YAML 구문 검증
helm lint ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-prometheus.yaml
```

### 배포 전 Dry-run

```bash
# Dry-run으로 배포 시뮬레이션
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-prometheus.yaml \
  -n traffic-lab \
  --dry-run --debug
```

---

## 일반적인 Helm 에러

### 1. Release already exists

**증상:**
```
Error: INSTALLATION FAILED: cannot re-use a name that is still in use
```

**해결:**
```bash
# 기존 릴리스 확인
helm list -n traffic-lab

# 릴리스 삭제
helm uninstall traffic-lab -n traffic-lab

# 또는 upgrade 사용 (권장)
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values.yaml \
  -n traffic-lab
```

### 2. Namespace not found

**증상:**
```
Error: namespaces "traffic-lab" not found
```

**해결:**
```bash
# 네임스페이스 생성
kubectl create namespace traffic-lab

# 또는 Helm에서 자동 생성
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values.yaml \
  -n traffic-lab \
  --create-namespace
```

### 3. Invalid value type

**증상:**
```
Error: values don't meet the specifications of the schema(s)
```

**해결:**
```bash
# values 파일 구문 확인
cat helm/traffic-lab/values-keda-prometheus.yaml | yq eval '.'

# 또는 Python으로 검증
python3 -c "import yaml; yaml.safe_load(open('helm/traffic-lab/values-keda-prometheus.yaml'))"
```

### 4. Template rendering error

**증상:**
```
Error: template: traffic-lab/templates/deployment.yaml:10:14: 
executing "traffic-lab/templates/deployment.yaml" at <.Values.image.repository>: 
nil pointer evaluating interface {}.repository
```

**해결:**
```bash
# values 파일에 필수 값이 있는지 확인
grep -A 5 "image:" helm/traffic-lab/values-keda-prometheus.yaml

# 기본 values.yaml과 비교
diff helm/traffic-lab/values.yaml helm/traffic-lab/values-keda-prometheus.yaml
```

---

## KEDA 관련 에러

### 1. ScaledObject validation failed

**증상:**
```
Error: admission webhook "vscaledobject.kb.io" denied the request: 
ScaledObject.keda.sh "traffic-lab-api" is invalid
```

**해결:**
```bash
# KEDA가 설치되어 있는지 확인
kubectl get pods -n keda

# KEDA CRD 확인
kubectl get crd scaledobjects.keda.sh

# KEDA 재설치
helm uninstall keda -n keda
helm install keda kedacore/keda --namespace keda --create-namespace
```

### 2. Prometheus trigger error

**증상:**
```
Error: failed to get metrics from prometheus: 
connection refused
```

**해결:**
```bash
# Prometheus 서비스 확인
kubectl get svc -n monitoring | grep prometheus

# Prometheus 접속 테스트
kubectl run -it --rm debug --image=curlimages/curl --restart=Never -- \
  curl http://prometheus-kube-prometheus-prometheus.monitoring.svc.cluster.local:9090/-/healthy

# ServiceMonitor 확인
kubectl get servicemonitor -n traffic-lab
```

### 3. Query syntax error

**증상:**
```
Error: failed to execute prometheus query: 
parse error at char 10: unexpected character
```

**해결:**
```bash
# Prometheus UI에서 쿼리 테스트
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090

# 브라우저에서 http://localhost:9090
# 쿼리 직접 테스트:
sum(rate(traffic_lab_http_requests_total{namespace="traffic-lab",path=~"/api/.*"}[1m])) / 
count(kube_pod_info{namespace="traffic-lab",pod=~"traffic-lab-api.*"})
```

---

## 디버깅 팁

### 1. Helm 릴리스 상태 확인

```bash
# 릴리스 목록
helm list -n traffic-lab

# 릴리스 상태
helm status traffic-lab -n traffic-lab

# 릴리스 히스토리
helm history traffic-lab -n traffic-lab

# 특정 리비전으로 롤백
helm rollback traffic-lab 1 -n traffic-lab
```

### 2. 배포된 리소스 확인

```bash
# Helm으로 배포된 모든 리소스 확인
helm get manifest traffic-lab -n traffic-lab

# 특정 리소스만 확인
helm get manifest traffic-lab -n traffic-lab | grep -A 20 "kind: ScaledObject"

# Values 확인
helm get values traffic-lab -n traffic-lab
```

### 3. Kubernetes 이벤트 확인

```bash
# 네임스페이스 이벤트
kubectl get events -n traffic-lab --sort-by='.lastTimestamp'

# ScaledObject 이벤트
kubectl describe scaledobject traffic-lab-api -n traffic-lab

# Pod 이벤트
kubectl describe pod -n traffic-lab -l app=traffic-lab-api
```

---

## 빠른 수정 체크리스트

배포 실패 시 다음 순서로 확인:

1. **YAML 구문 확인**
   ```bash
   helm lint ./helm/traffic-lab -f helm/traffic-lab/values-keda-prometheus.yaml
   ```

2. **템플릿 렌더링 확인**
   ```bash
   helm template traffic-lab ./helm/traffic-lab -f helm/traffic-lab/values-keda-prometheus.yaml --debug
   ```

3. **Dry-run 테스트**
   ```bash
   helm upgrade --install traffic-lab ./helm/traffic-lab \
     -f helm/traffic-lab/values-keda-prometheus.yaml \
     -n traffic-lab --dry-run --debug
   ```

4. **실제 배포**
   ```bash
   helm upgrade --install traffic-lab ./helm/traffic-lab \
     -f helm/traffic-lab/values-keda-prometheus.yaml \
     -n traffic-lab --create-namespace
   ```

5. **배포 후 확인**
   ```bash
   kubectl get all,scaledobject -n traffic-lab
   kubectl describe scaledobject traffic-lab-api -n traffic-lab
   ```

---

## 참고 자료

- [Helm 공식 문서](https://helm.sh/docs/)
- [YAML 멀티라인 가이드](https://yaml-multiline.info/)
- [KEDA 트러블슈팅](https://keda.sh/docs/latest/troubleshooting/)

---

**작성일**: 2026-04-29  
**버전**: 1.0.0
