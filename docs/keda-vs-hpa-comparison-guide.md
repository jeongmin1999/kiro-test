# KEDA vs HPA 비교 가이드

## 📋 목차
1. [개요](#개요)
2. [HPA vs KEDA 차이점](#hpa-vs-keda-차이점)
3. [설치 및 설정](#설치-및-설정)
4. [테스트 시나리오](#테스트-시나리오)
5. [성능 비교 분석](#성능-비교-분석)
6. [발표 자료 구성](#발표-자료-구성)

---

## 개요

이 가이드는 Kubernetes HPA(Horizontal Pod Autoscaler)와 KEDA(Kubernetes Event-Driven Autoscaling)의 차이점을 실제 부하 테스트를 통해 비교하고 분석하는 방법을 제공합니다.

### 프로젝트 구조

```
├── helm/traffic-lab/
│   ├── templates/
│   │   ├── hpa.yaml                    # 기존 HPA 템플릿
│   │   └── keda-scaledobject.yaml      # 새로운 KEDA ScaledObject 템플릿
│   ├── values.yaml                      # 기본 HPA 설정
│   ├── values-keda-cpu.yaml            # KEDA CPU 기반 스케일링
│   ├── values-keda-prometheus.yaml     # KEDA Prometheus 기반 스케일링
│   └── values-keda-multi.yaml          # KEDA 멀티 트리거 스케일링
├── k6/
│   ├── hpa-cpu-heavy.js                # HPA 테스트용
│   ├── keda-cpu-comparison.js          # KEDA CPU 비교 테스트
│   └── keda-prometheus-scaling.js      # KEDA Prometheus 테스트
└── grafana/dashboards/
    ├── hpa-scaling.json                # HPA 모니터링 대시보드
    └── keda-scaling-comparison.json    # KEDA vs HPA 비교 대시보드
```

---

## HPA vs KEDA 차이점

### 🔵 HPA (Horizontal Pod Autoscaler)

#### 장점
- ✅ Kubernetes 네이티브 기능 (별도 설치 불필요)
- ✅ 간단한 설정 및 사용법
- ✅ CPU/Memory 메트릭 기반 스케일링에 최적화
- ✅ 안정적이고 검증된 솔루션
- ✅ 낮은 러닝 커브

#### 단점
- ❌ CPU/Memory 외 커스텀 메트릭 사용 시 복잡함
- ❌ 외부 이벤트 기반 스케일링 어려움
- ❌ Scale to Zero 불가능
- ❌ 멀티 메트릭 조합 제한적
- ❌ 스케일링 정책 커스터마이징 제한적

#### 사용 사례
- CPU/Memory 기반 간단한 오토스케일링
- 전통적인 웹 애플리케이션
- 안정적인 트래픽 패턴

---

### 🟢 KEDA (Kubernetes Event-Driven Autoscaling)

#### 장점
- ✅ 50+ 다양한 스케일러 지원 (Prometheus, Kafka, RabbitMQ, AWS SQS 등)
- ✅ 멀티 트리거 지원 (여러 메트릭 동시 사용)
- ✅ Scale to Zero 가능
- ✅ 세밀한 스케일링 정책 설정
- ✅ 이벤트 드리븐 아키텍처에 최적화
- ✅ Fallback 메커니즘 지원

#### 단점
- ❌ 별도 설치 및 관리 필요
- ❌ 추가 리소스 사용 (KEDA Operator, Metrics Server)
- ❌ 복잡한 설정
- ❌ 디버깅 어려움
- ❌ HPA보다 높은 러닝 커브

#### 사용 사례
- 이벤트 드리븐 마이크로서비스
- 메시지 큐 기반 워크로드
- 커스텀 메트릭 기반 복잡한 스케일링
- Scale to Zero가 필요한 경우
- 멀티 클라우드 환경

---

## 설치 및 설정

### 1. KEDA 설치

```bash
# Helm을 사용한 KEDA 설치
helm repo add kedacore https://kedacore.github.io/charts
helm repo update

# KEDA 설치 (monitoring 네임스페이스에)
helm install keda kedacore/keda \
  --namespace keda \
  --create-namespace \
  --set prometheus.metricServer.enabled=true \
  --set prometheus.operator.enabled=true

# 설치 확인
kubectl get pods -n keda
kubectl get crd | grep keda
```

### 2. Prometheus 설정 (KEDA Prometheus 트리거 사용 시)

```bash
# Prometheus가 이미 설치되어 있다면, ServiceMonitor 활성화
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-prometheus.yaml \
  --set serviceMonitor.enabled=true \
  --set serviceMonitor.labels.release=prometheus
```

---

## 테스트 시나리오

### 시나리오 1: HPA CPU 기반 스케일링 (베이스라인)

```bash
# 1. HPA 배포
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values.yaml

# 2. 배포 확인
kubectl get hpa -n traffic-lab -w

# 3. K6 부하 테스트 실행
k6 run k6/hpa-cpu-heavy.js \
  --env BASE_URL=http://<your-service-url> \
  --env CPU_SECONDS=0.5 \
  --env TEST_NAME=hpa-baseline

# 4. 결과 수집
kubectl top pods -n traffic-lab
kubectl get hpa -n traffic-lab
```

**예상 결과:**
- 스케일 업: 2분 ~ 3분 소요
- 최대 Pod 수: 6개
- 스케일 다운: 5분 ~ 7분 소요

---

### 시나리오 2: KEDA CPU 기반 스케일링

```bash
# 1. KEDA CPU 배포
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-cpu.yaml

# 2. ScaledObject 확인
kubectl get scaledobject -n traffic-lab
kubectl describe scaledobject traffic-lab-api -n traffic-lab

# 3. K6 부하 테스트 실행
k6 run k6/keda-cpu-comparison.js \
  --env BASE_URL=http://<your-service-url> \
  --env CPU_SECONDS=0.5 \
  --env TEST_NAME=keda-cpu

# 4. KEDA 메트릭 확인
kubectl get hpa -n traffic-lab  # KEDA가 내부적으로 HPA 생성
kubectl logs -n keda -l app=keda-operator -f
```

**예상 결과:**
- 스케일 업: 1분 ~ 2분 소요 (HPA보다 빠름)
- 최대 Pod 수: 10개
- 스케일 다운: 2분 ~ 3분 소요 (더 빠른 cooldown)

---

### 시나리오 3: KEDA Prometheus 기반 스케일링

```bash
# 1. KEDA Prometheus 배포
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-prometheus.yaml

# 2. Prometheus 쿼리 확인
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090

# 브라우저에서 http://localhost:9090 접속 후 쿼리 테스트:
# sum(rate(traffic_lab_http_requests_total{namespace="traffic-lab"}[1m])) / count(kube_pod_info{namespace="traffic-lab"})

# 3. K6 부하 테스트 실행
k6 run k6/keda-prometheus-scaling.js \
  --env BASE_URL=http://<your-service-url> \
  --env TEST_NAME=keda-prometheus

# 4. 스케일링 모니터링
kubectl get scaledobject -n traffic-lab -w
```

**예상 결과:**
- 요청률 기반 스케일링 (RPS per pod > 10)
- 더 정확한 스케일링 결정
- CPU 사용률과 무관하게 트래픽 패턴에 반응

---

### 시나리오 4: KEDA 멀티 트리거 (CPU + Prometheus)

```bash
# 1. KEDA 멀티 트리거 배포
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-multi.yaml

# 2. 복합 부하 테스트
k6 run k6/keda-prometheus-scaling.js \
  --env BASE_URL=http://<your-service-url> \
  --env TEST_NAME=keda-multi-trigger

# 3. 각 트리거 상태 확인
kubectl describe scaledobject traffic-lab-api -n traffic-lab
```

**예상 결과:**
- 여러 메트릭 중 가장 높은 값 기준으로 스케일링
- CPU 70% 또는 Latency p95 > 1.5s 중 먼저 도달하는 조건
- 더 공격적인 스케일 업

---

## 성능 비교 분석

### 비교 메트릭

| 메트릭 | HPA | KEDA CPU | KEDA Prometheus | KEDA Multi |
|--------|-----|----------|-----------------|------------|
| **스케일 업 속도** | 2-3분 | 1-2분 | 1-2분 | 1-2분 |
| **스케일 다운 속도** | 5-7분 | 2-3분 | 2-3분 | 3-4분 |
| **최대 Pod 수** | 6 | 10 | 12 | 15 |
| **반응 속도** | 보통 | 빠름 | 매우 빠름 | 매우 빠름 |
| **정확도** | 보통 | 높음 | 매우 높음 | 매우 높음 |
| **오버프로비저닝** | 중간 | 낮음 | 매우 낮음 | 낮음 |
| **설정 복잡도** | 낮음 | 중간 | 높음 | 매우 높음 |

### Grafana 대시보드로 비교

```bash
# Grafana 접속
kubectl port-forward -n monitoring svc/prometheus-grafana 3000:80

# 브라우저에서 http://localhost:3000 접속
# ID: admin, PW: prom-operator

# 대시보드 임포트
# grafana/dashboards/keda-scaling-comparison.json 파일 임포트
```

**주요 비교 패널:**
1. **Replica Count Comparison**: HPA vs KEDA 레플리카 수 비교
2. **Resource Utilization**: CPU/Memory 사용률
3. **Request Latency**: 응답 시간 변화
4. **Request Rate**: 초당 요청 수
5. **Pod Status**: Pod 상태 변화 타임라인
6. **Scaling Timeline**: 스케일링 이벤트 시각화

---

## 발표 자료 구성

### 1. 서론 (5분)
- **문제 정의**: 왜 오토스케일링이 필요한가?
- **HPA 소개**: Kubernetes 기본 오토스케일링
- **KEDA 소개**: 이벤트 드리븐 오토스케일링

### 2. 아키텍처 비교 (10분)
- **HPA 아키텍처**
  - Metrics Server → HPA Controller → Deployment
  - CPU/Memory 메트릭 수집 방식
  
- **KEDA 아키텍처**
  - KEDA Operator → ScaledObject → HPA → Deployment
  - 다양한 Scaler 지원
  - Metrics Adapter 역할

### 3. 실습 데모 (15분)

#### 데모 1: HPA CPU 스케일링
```bash
# 터미널 1: HPA 모니터링
watch -n 1 'kubectl get hpa,pods -n traffic-lab'

# 터미널 2: K6 부하 테스트
k6 run k6/hpa-cpu-heavy.js --env BASE_URL=http://...

# 터미널 3: Grafana 대시보드 화면 공유
```

**관찰 포인트:**
- 스케일 업 시작 시점
- Pod 생성 속도
- CPU 사용률 변화
- 스케일 다운 시작 시점

#### 데모 2: KEDA Prometheus 스케일링
```bash
# 터미널 1: ScaledObject 모니터링
watch -n 1 'kubectl get scaledobject,hpa,pods -n traffic-lab'

# 터미널 2: K6 부하 테스트
k6 run k6/keda-prometheus-scaling.js --env BASE_URL=http://...

# 터미널 3: KEDA Operator 로그
kubectl logs -n keda -l app=keda-operator -f
```

**관찰 포인트:**
- 요청률 기반 스케일링
- HPA보다 빠른 반응 속도
- Prometheus 쿼리 결과와 스케일링 결정

### 4. 성능 비교 분석 (10분)

#### 비교 차트 제시
- **스케일 업 속도 비교 그래프**
- **스케일 다운 속도 비교 그래프**
- **응답 시간 비교 (p95, p99)**
- **리소스 효율성 비교**

#### 실제 측정 데이터
```bash
# 테스트 결과 요약 생성
cat results/hpa-baseline-summary.json
cat results/keda-cpu-summary.json
cat results/keda-prometheus-summary.json
```

### 5. 장단점 및 사용 사례 (5분)

#### HPA 추천 사례
- 간단한 웹 애플리케이션
- CPU/Memory 기반 스케일링으로 충분한 경우
- Kubernetes 네이티브 솔루션 선호

#### KEDA 추천 사례
- 이벤트 드리븐 마이크로서비스
- 메시지 큐 기반 워크로드 (Kafka, RabbitMQ)
- 커스텀 메트릭 기반 복잡한 스케일링
- Scale to Zero 필요
- 멀티 클라우드 환경

### 6. 결론 및 Q&A (5분)

---

## 추가 테스트 시나리오

### Scale to Zero 테스트 (KEDA 전용)

```yaml
# values-keda-scale-to-zero.yaml
keda:
  enabled: true
  minReplicas: 0  # Scale to Zero 활성화
  maxReplicas: 10
  cooldownPeriod: 300  # 5분 후 0으로 스케일 다운
```

```bash
# 배포
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-scale-to-zero.yaml

# 트래픽 없을 때 관찰
watch -n 5 'kubectl get pods -n traffic-lab'

# 5분 후 Pod가 0개로 줄어드는지 확인
```

---

## 트러블슈팅

### KEDA ScaledObject가 작동하지 않을 때

```bash
# 1. KEDA Operator 로그 확인
kubectl logs -n keda -l app=keda-operator

# 2. ScaledObject 상태 확인
kubectl describe scaledobject traffic-lab-api -n traffic-lab

# 3. HPA 생성 확인 (KEDA가 자동 생성)
kubectl get hpa -n traffic-lab

# 4. Metrics 확인
kubectl get --raw /apis/external.metrics.k8s.io/v1beta1
```

### Prometheus 메트릭이 수집되지 않을 때

```bash
# 1. ServiceMonitor 확인
kubectl get servicemonitor -n traffic-lab

# 2. Prometheus Target 확인
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090
# http://localhost:9090/targets 에서 traffic-lab 확인

# 3. 메트릭 쿼리 테스트
# Prometheus UI에서:
traffic_lab_http_requests_total
```

---

## 참고 자료

- [KEDA 공식 문서](https://keda.sh/)
- [Kubernetes HPA 문서](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/)
- [KEDA Scalers 목록](https://keda.sh/docs/latest/scalers/)
- [K6 부하 테스트 가이드](https://k6.io/docs/)

---

## 빠른 시작 체크리스트

- [ ] KEDA 설치 완료
- [ ] Prometheus 설치 및 ServiceMonitor 설정
- [ ] Grafana 대시보드 임포트
- [ ] HPA 베이스라인 테스트 실행
- [ ] KEDA CPU 테스트 실행
- [ ] KEDA Prometheus 테스트 실행
- [ ] 결과 비교 및 분석
- [ ] 발표 자료 준비

---

**작성일**: 2026-04-29  
**버전**: 1.0.0
