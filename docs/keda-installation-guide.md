# KEDA 설치 및 설정 가이드

## 📋 목차
1. [KEDA 설치](#keda-설치)
2. [Prometheus 연동](#prometheus-연동)
3. [검증 및 테스트](#검증-및-테스트)
4. [HPA에서 KEDA로 전환](#hpa에서-keda로-전환)

---

## KEDA 설치

### 사전 요구사항
- Kubernetes 클러스터 (v1.23+)
- kubectl 설치 및 클러스터 접근 권한
- Helm 3.x 설치

### 1. Helm을 사용한 KEDA 설치

```bash
# KEDA Helm 저장소 추가
helm repo add kedacore https://kedacore.github.io/charts
helm repo update

# KEDA 네임스페이스 생성
kubectl create namespace keda

# KEDA 설치
helm install keda kedacore/keda \
  --namespace keda \
  --version 2.14.0 \
  --set prometheus.metricServer.enabled=true \
  --set prometheus.operator.enabled=true \
  --set prometheus.operator.prometheusRules.enabled=true

# 설치 확인
kubectl get pods -n keda
```

**예상 출력:**
```
NAME                                      READY   STATUS    RESTARTS   AGE
keda-admission-webhooks-xxx               1/1     Running   0          30s
keda-operator-xxx                         1/1     Running   0          30s
keda-operator-metrics-apiserver-xxx       1/1     Running   0          30s
```

### 2. KEDA CRD 확인

```bash
# KEDA Custom Resource Definitions 확인
kubectl get crd | grep keda

# 예상 출력:
# scaledobjects.keda.sh
# scaledjobs.keda.sh
# triggerauthentications.keda.sh
# clustertriggerauthentications.keda.sh
```

### 3. KEDA 버전 확인

```bash
kubectl get deployment keda-operator -n keda -o jsonpath='{.spec.template.spec.containers[0].image}'
```

---

## Prometheus 연동

### 1. Prometheus Operator 설치 (이미 설치되어 있지 않은 경우)

```bash
# Prometheus Operator Helm 저장소 추가
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update

# Prometheus Stack 설치
helm install prometheus prometheus-community/kube-prometheus-stack \
  --namespace monitoring \
  --create-namespace \
  --set prometheus.prometheusSpec.serviceMonitorSelectorNilUsesHelmValues=false \
  --set prometheus.prometheusSpec.podMonitorSelectorNilUsesHelmValues=false

# 설치 확인
kubectl get pods -n monitoring
```

### 2. Prometheus 서비스 확인

```bash
# Prometheus 서비스 URL 확인
kubectl get svc -n monitoring | grep prometheus

# 예상 출력:
# prometheus-kube-prometheus-prometheus   ClusterIP   10.x.x.x   <none>   9090/TCP
```

### 3. ServiceMonitor 레이블 확인

```bash
# Prometheus가 감지할 ServiceMonitor 레이블 확인
kubectl get prometheus -n monitoring -o yaml | grep serviceMonitorSelector -A 5

# 일반적으로 release: prometheus 레이블 필요
```

---

## 검증 및 테스트

### 1. KEDA Operator 로그 확인

```bash
# KEDA Operator 로그 실시간 확인
kubectl logs -n keda -l app=keda-operator -f

# 정상 작동 시 출력 예시:
# {"level":"info","ts":"...","msg":"Starting KEDA Operator"}
# {"level":"info","ts":"...","msg":"Watching ScaledObjects"}
```

### 2. 간단한 ScaledObject 테스트

```bash
# 테스트용 Deployment 생성
kubectl create deployment nginx --image=nginx --replicas=1

# 테스트용 ScaledObject 생성
cat <<EOF | kubectl apply -f -
apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata:
  name: nginx-scaledobject
spec:
  scaleTargetRef:
    name: nginx
  minReplicaCount: 1
  maxReplicaCount: 5
  triggers:
  - type: cpu
    metricType: Utilization
    metadata:
      value: "50"
EOF

# ScaledObject 확인
kubectl get scaledobject
kubectl describe scaledobject nginx-scaledobject

# KEDA가 생성한 HPA 확인
kubectl get hpa

# 테스트 리소스 삭제
kubectl delete scaledobject nginx-scaledobject
kubectl delete deployment nginx
```

### 3. Prometheus 메트릭 확인

```bash
# Prometheus UI 접속
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090

# 브라우저에서 http://localhost:9090 접속 후 쿼리 테스트:
# keda_scaler_active
# keda_scaler_errors_total
# keda_scaled_object_errors
```

---

## HPA에서 KEDA로 전환

### 방법 1: Helm Values 파일 전환

```bash
# 현재 HPA 설정 확인
kubectl get hpa -n traffic-lab

# HPA 배포 (기존)
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values.yaml

# KEDA로 전환 (HPA 자동 비활성화)
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-cpu.yaml

# 전환 확인
kubectl get scaledobject -n traffic-lab
kubectl get hpa -n traffic-lab  # KEDA가 관리하는 HPA 표시
```

### 방법 2: 수동 전환

```bash
# 1. 기존 HPA 삭제
kubectl delete hpa traffic-lab-api -n traffic-lab

# 2. KEDA ScaledObject 생성
kubectl apply -f - <<EOF
apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata:
  name: traffic-lab-api
  namespace: traffic-lab
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: traffic-lab-api
  minReplicaCount: 2
  maxReplicaCount: 10
  pollingInterval: 15
  cooldownPeriod: 60
  triggers:
  - type: cpu
    metricType: Utilization
    metadata:
      value: "70"
EOF

# 3. 전환 확인
kubectl get scaledobject,hpa -n traffic-lab
```

### 전환 시 주의사항

1. **다운타임 최소화**
   - HPA 삭제 전 KEDA ScaledObject 먼저 생성
   - 또는 Helm으로 원자적 전환

2. **메트릭 연속성**
   - 전환 중 메트릭 수집 중단 가능
   - 모니터링 대시보드 확인

3. **레플리카 수 유지**
   - 전환 시 현재 레플리카 수 확인
   - minReplicaCount 적절히 설정

---

## 다양한 KEDA 설정 예시

### CPU 기반 스케일링

```bash
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-cpu.yaml
```

**설정 내용:**
- CPU 사용률 70% 기준
- Min: 2, Max: 10 replicas
- Polling: 15초, Cooldown: 60초

### Prometheus 기반 스케일링

```bash
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-prometheus.yaml
```

**설정 내용:**
- 요청률 기반 (RPS per pod > 10)
- Prometheus 쿼리 사용
- Min: 2, Max: 12 replicas

### 멀티 트리거 스케일링

```bash
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-multi.yaml
```

**설정 내용:**
- CPU 75% + Memory 80% + Latency p95 > 1.5s
- 가장 높은 값 기준 스케일링
- Min: 2, Max: 15 replicas

---

## 전환 검증 체크리스트

- [ ] KEDA Operator 정상 작동 확인
- [ ] ScaledObject 생성 확인
- [ ] KEDA가 관리하는 HPA 생성 확인
- [ ] 기존 HPA 삭제 확인
- [ ] 레플리카 수 정상 유지 확인
- [ ] 메트릭 수집 정상 확인
- [ ] Grafana 대시보드 정상 표시 확인
- [ ] 부하 테스트로 스케일링 동작 확인

---

## 롤백 방법

KEDA에서 다시 HPA로 돌아가려면:

```bash
# KEDA 설정 비활성화하고 HPA 활성화
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values.yaml

# 또는 수동으로
kubectl delete scaledobject traffic-lab-api -n traffic-lab
kubectl apply -f helm/traffic-lab/templates/hpa.yaml
```

---

## 트러블슈팅

### KEDA Operator가 시작되지 않을 때

```bash
# Operator 로그 확인
kubectl logs -n keda -l app=keda-operator

# 일반적인 원인:
# - Metrics Server 미설치
# - RBAC 권한 부족
# - CRD 설치 실패
```

### ScaledObject가 작동하지 않을 때

```bash
# ScaledObject 상태 확인
kubectl describe scaledobject <name> -n <namespace>

# Events 섹션에서 오류 확인
# 일반적인 원인:
# - Deployment 이름 불일치
# - 메트릭 수집 실패
# - Trigger 설정 오류
```

### Prometheus 메트릭을 찾을 수 없을 때

```bash
# Prometheus 쿼리 직접 테스트
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090

# ServiceMonitor 확인
kubectl get servicemonitor -n traffic-lab
kubectl describe servicemonitor traffic-lab-api -n traffic-lab

# Prometheus Target 확인
# http://localhost:9090/targets
```

---

## 참고 자료

- [KEDA 공식 문서](https://keda.sh/docs/)
- [KEDA Helm Chart](https://github.com/kedacore/charts)
- [KEDA Scalers](https://keda.sh/docs/latest/scalers/)
- [Prometheus Scaler](https://keda.sh/docs/latest/scalers/prometheus/)

---

**작성일**: 2026-04-29  
**버전**: 1.0.0
