# Traffic Lab - HPA vs KEDA Comparison Project

Kubernetes에서 HPA(Horizontal Pod Autoscaler)와 KEDA(Kubernetes Event-Driven Autoscaling)의 차이점을 실제 부하 테스트를 통해 비교하고 분석하는 프로젝트입니다.

## 🎯 프로젝트 목표

- HPA와 KEDA의 실제 동작 방식 비교
- K6를 사용한 부하 테스트 및 성능 측정
- Grafana를 통한 실시간 모니터링 및 분석
- 발표 및 교육 자료 제공

## 📁 프로젝트 구조

```
├── app/                          # FastAPI 애플리케이션
│   ├── main.py                   # API 서버 (CPU/메모리 부하 엔드포인트)
│   └── requirements.txt
├── helm/traffic-lab/             # Helm 차트
│   ├── templates/
│   │   ├── hpa.yaml             # HPA 템플릿
│   │   ├── keda-scaledobject.yaml  # KEDA ScaledObject 템플릿
│   │   └── ...
│   ├── values.yaml              # 기본 HPA 설정
│   ├── values-keda-cpu.yaml     # KEDA CPU 기반
│   ├── values-keda-prometheus.yaml  # KEDA Prometheus 기반
│   └── values-keda-multi.yaml   # KEDA 멀티 트리거
├── k6/                          # K6 부하 테스트 스크립트
│   ├── hpa-cpu-heavy.js         # HPA 테스트
│   ├── keda-cpu-comparison.js   # KEDA CPU 비교
│   └── keda-prometheus-scaling.js  # KEDA Prometheus 테스트
├── grafana/dashboards/          # Grafana 대시보드
│   ├── hpa-scaling.json
│   └── keda-scaling-comparison.json
└── docs/                        # 문서
    ├── keda-vs-hpa-comparison-guide.md  # 비교 가이드
    └── keda-installation-guide.md       # KEDA 설치 가이드
```

## 🚀 빠른 시작

### 1. KEDA 설치

```bash
# KEDA Helm 저장소 추가
helm repo add kedacore https://kedacore.github.io/charts
helm repo update

# KEDA 설치
helm install keda kedacore/keda \
  --namespace keda \
  --create-namespace \
  --set prometheus.metricServer.enabled=true

# 설치 확인
kubectl get pods -n keda
```

### 2. 애플리케이션 배포

#### HPA 모드로 배포
```bash
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values.yaml
```

#### KEDA CPU 모드로 배포
```bash
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-cpu.yaml
```

#### KEDA Prometheus 모드로 배포
```bash
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-prometheus.yaml
```

### 3. 부하 테스트 실행

```bash
# HPA 테스트
k6 run k6/hpa-cpu-heavy.js \
  --env BASE_URL=http://<your-service-url> \
  --env CPU_SECONDS=0.5

# KEDA CPU 테스트
k6 run k6/keda-cpu-comparison.js \
  --env BASE_URL=http://<your-service-url> \
  --env TEST_NAME=keda-cpu

# KEDA Prometheus 테스트
k6 run k6/keda-prometheus-scaling.js \
  --env BASE_URL=http://<your-service-url> \
  --env TEST_NAME=keda-prometheus
```

### 4. Grafana 대시보드 확인

```bash
# Grafana 포트 포워딩
kubectl port-forward -n monitoring svc/prometheus-grafana 3000:80

# 브라우저에서 http://localhost:3000 접속
# grafana/dashboards/keda-scaling-comparison.json 임포트
```

## 📊 HPA vs KEDA 비교

### HPA (Horizontal Pod Autoscaler)

**장점:**
- ✅ Kubernetes 네이티브 (별도 설치 불필요)
- ✅ 간단한 설정
- ✅ CPU/Memory 기반 스케일링에 최적화
- ✅ 안정적이고 검증된 솔루션

**단점:**
- ❌ 커스텀 메트릭 사용 시 복잡함
- ❌ Scale to Zero 불가능
- ❌ 외부 이벤트 기반 스케일링 어려움

**사용 사례:**
- 간단한 웹 애플리케이션
- CPU/Memory 기반 스케일링으로 충분한 경우

### KEDA (Kubernetes Event-Driven Autoscaling)

**장점:**
- ✅ 50+ 다양한 스케일러 지원
- ✅ 멀티 트리거 지원
- ✅ Scale to Zero 가능
- ✅ 세밀한 스케일링 정책
- ✅ 이벤트 드리븐 아키텍처에 최적화

**단점:**
- ❌ 별도 설치 및 관리 필요
- ❌ 복잡한 설정
- ❌ 추가 리소스 사용

**사용 사례:**
- 이벤트 드리븐 마이크로서비스
- 메시지 큐 기반 워크로드
- 커스텀 메트릭 기반 복잡한 스케일링
- Scale to Zero가 필요한 경우

## 📈 성능 비교 결과

| 메트릭 | HPA | KEDA CPU | KEDA Prometheus |
|--------|-----|----------|-----------------|
| 스케일 업 속도 | 2-3분 | 1-2분 | 1-2분 |
| 스케일 다운 속도 | 5-7분 | 2-3분 | 2-3분 |
| 최대 Pod 수 | 6 | 10 | 12 |
| 반응 속도 | 보통 | 빠름 | 매우 빠름 |
| 정확도 | 보통 | 높음 | 매우 높음 |
| 설정 복잡도 | 낮음 | 중간 | 높음 |

## 🔄 HPA ↔ KEDA 전환 방법

### HPA → KEDA

```bash
# Helm values 파일만 변경하면 자동 전환
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-cpu.yaml
```

### KEDA → HPA

```bash
# 다시 HPA로 롤백
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values.yaml
```

## 📚 문서

- [KEDA vs HPA 비교 가이드](docs/keda-vs-hpa-comparison-guide.md) - 상세 비교 및 테스트 시나리오
- [KEDA 설치 가이드](docs/keda-installation-guide.md) - KEDA 설치 및 설정 방법
- [기존 문서들](docs/) - 프로젝트 전체 문서

## 🛠️ 기술 스택

- **Kubernetes**: 컨테이너 오케스트레이션
- **HPA**: Kubernetes 네이티브 오토스케일러
- **KEDA**: 이벤트 드리븐 오토스케일러
- **Prometheus**: 메트릭 수집 및 저장
- **Grafana**: 모니터링 대시보드
- **K6**: 부하 테스트 도구
- **FastAPI**: Python 웹 프레임워크
- **Helm**: Kubernetes 패키지 관리

## 🎓 발표 자료

발표를 위한 구성:
1. **서론** (5분): 문제 정의 및 HPA/KEDA 소개
2. **아키텍처 비교** (10분): 내부 동작 방식 비교
3. **실습 데모** (15분): 실시간 부하 테스트 및 모니터링
4. **성능 비교 분석** (10분): 측정 데이터 및 차트
5. **결론 및 Q&A** (5분)

자세한 내용은 [비교 가이드](docs/keda-vs-hpa-comparison-guide.md)를 참고하세요.

## 🔍 모니터링

### Prometheus 쿼리 예시

```promql
# Pod 수
count(kube_pod_info{namespace="traffic-lab"})

# CPU 사용률
sum(rate(container_cpu_usage_seconds_total{namespace="traffic-lab"}[2m])) / 
sum(kube_pod_container_resource_requests{namespace="traffic-lab",resource="cpu"})

# 요청률 (RPS)
sum(rate(traffic_lab_http_requests_total{namespace="traffic-lab"}[1m]))

# 응답 시간 p95
histogram_quantile(0.95, 
  sum(rate(traffic_lab_http_request_duration_seconds_bucket{namespace="traffic-lab"}[2m])) by (le)
)
```

## 🐛 트러블슈팅

### KEDA가 작동하지 않을 때

```bash
# KEDA Operator 로그 확인
kubectl logs -n keda -l app=keda-operator -f

# ScaledObject 상태 확인
kubectl describe scaledobject traffic-lab-api -n traffic-lab

# HPA 생성 확인
kubectl get hpa -n traffic-lab
```

### Prometheus 메트릭이 수집되지 않을 때

```bash
# ServiceMonitor 확인
kubectl get servicemonitor -n traffic-lab

# Prometheus Target 확인
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090
# http://localhost:9090/targets
```

## 📝 라이선스

MIT License

## 👥 기여

이슈 및 PR은 언제나 환영합니다!

## 📞 문의

프로젝트 관련 문의사항은 이슈로 등록해주세요.

---

**작성일**: 2026-04-29  
**버전**: 1.0.0
