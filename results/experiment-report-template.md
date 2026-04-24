# 실험 결과 리포트 템플릿

## 1. 프로젝트 정보

- 프로젝트명:
- 작성자:
- 작성일:
- 실험 환경:
  - VM / EKS
  - Kubernetes 버전
  - 노드 수
  - 앱 버전

## 2. 실험 목적

이번 실험에서 검증하려는 목표를 한 문단으로 정리한다.

예시:

`traffic-lab-api`에 부하를 가했을 때 HPA가 CPU 기준으로 scale-out 하며, scale-out 전후 p95 latency와 error rate가 어떻게 바뀌는지 확인한다.

## 3. 환경 구성

### 애플리케이션

- 이미지:
- 태그:
- 주요 endpoint:

### Kubernetes 설정

- namespace:
- replicaCount:
- HPA min/max:
- CPU target:
- readinessProbe:
- livenessProbe:
- rollingUpdate 설정:

### 관측성

- Prometheus:
- Grafana:
- ServiceMonitor:
- k6 script:

## 4. 실험 시나리오

### 시나리오 이름

- baseline / sleep / HPA / rollout / rollback

### 실행 목적

- 왜 이 실험을 했는가

### 실행 조건

- BASE_URL:
- 이미지 태그:
- VU 또는 rate:
- duration:
- 기타 파라미터:

### 실행 명령

```powershell
k6 run --summary-export .\results\example.json .\k6\example.js
```

## 5. 기록한 핵심 지표

- 평균 RPS
- p50 latency
- p95 latency
- p99 latency
- error rate
- timeout 비율
- current replicas
- desired replicas
- scale-out 시작 시간
- scale-out 완료 시간
- scale-in 시작 시간
- scale-in 완료 시간
- rollout 시작 시간
- rollout 완료 시간
- rollback 시작 시간
- rollback 완료 시간

## 6. 결과 요약 표

| 구간 | 평균 RPS | p95 latency | p99 latency | error rate | replicas | 평균 CPU |
|---|---:|---:|---:|---:|---:|---:|
| baseline |  |  |  |  |  |  |
| 부하 직후 |  |  |  |  |  |  |
| scale-out 후 |  |  |  |  |  |  |
| 부하 종료 후 |  |  |  |  |  |  |

## 7. 실험 타임라인

| 시각 | 이벤트 |
|---|---|
| 10:00:00 | k6 시작 |
| 10:02:30 | CPU target 초과 |
| 10:03:10 | HPA desired replicas 증가 |
| 10:04:05 | 새 Pod Ready 완료 |
| 10:12:00 | 부하 종료 |

## 8. 실험별 상세 기록

### A. Baseline

- 관찰 내용:
- 해석:
- 스크린샷 경로:

### B. Sleep Latency

- 관찰 내용:
- 해석:
- 스크린샷 경로:

### C. HPA

- 관찰 내용:
- 해석:
- scale-out 효과:
- 스크린샷 경로:

### D. Rolling Update

- 관찰 내용:
- 해석:
- 배포 중 5xx:
- readiness 관련 관찰:
- 스크린샷 경로:

### E. Rollback

- 관찰 내용:
- 해석:
- rollback 시간:
- 복구 후 상태:
- 스크린샷 경로:

## 9. Grafana 관측 결과 요약

### Service Overview

- 주요 변화:

### Kubernetes Workload

- 주요 변화:

### HPA Scaling

- 주요 변화:

### Deployment and Rollback

- 주요 변화:

## 10. 해석

이번 실험에서 가장 중요한 해석을 3~5문장으로 정리한다.

예시:

- CPU가 target을 넘은 뒤 desired replicas는 빠르게 증가했지만, 실제 Ready Pod 증가까지는 추가 지연이 있었다.
- scale-out 완료 후 p95 latency가 유의미하게 감소했다.
- rolling update 중 readinessProbe와 preStop 설정 덕분에 5xx 비율이 낮게 유지되었다.
- 장애 버전 배포 시 rollback 이후 error rate가 빠르게 정상화되었다.

## 11. 한계점

- 단일 서비스만 검증함
- 실제 DB 없는 stateless workload 중심
- 단일 리전 또는 단일 클러스터
- 실험 트래픽이 실제 사용자 패턴과 다름

## 12. 개선 아이디어

- Argo Rollouts canary 실험 추가
- custom metrics 기반 HPA
- Loki 로그 대시보드 추가
- OpenTelemetry tracing 추가
- 노드 오토스케일링까지 확장

## 13. 첨부 자료

- k6 summary JSON:
- k6 console log:
- Grafana screenshot:
- kubectl output:
- Helm history:

## 14. 최종 결론

아래 문장을 팀 상황에 맞게 수정해 넣으면 된다.

`이 프로젝트에서는 traffic-lab-api를 대상으로 HPA, readinessProbe, rolling update, rollback, Prometheus/Grafana, k6를 연결해 Kubernetes 운영 기능이 실제 서비스 품질 유지에 어떤 영향을 주는지 정량적으로 검증했다.`
