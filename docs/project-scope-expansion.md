# 프로젝트 볼륨 확장안

## 1. 확장 방향

기존 프로젝트의 핵심은 EKS에서 HPA, 무중단 배포, 롤백을 검증하는 것이다. 3명이 함께 진행한다면 프로젝트 볼륨은 "동작하는 Kubernetes 배포 예제" 수준에서 "운영 검증 플랫폼" 수준까지 키울 수 있다.

확장 후 프로젝트는 다음 질문에 답할 수 있어야 한다.

- 부하가 증가하면 HPA가 몇 초 안에 scale-out 하는가?
- scale-out 전후 p95, p99 latency와 error rate는 어떻게 바뀌는가?
- rolling update 중에도 요청 실패율을 0%에 가깝게 유지할 수 있는가?
- readinessProbe, livenessProbe, preStop hook, terminationGracePeriodSeconds가 배포 안정성에 어떤 영향을 주는가?
- 장애 버전 배포 시 감지, 차단, 롤백까지 걸리는 시간은 얼마인가?
- Grafana 대시보드와 실험 리포트만 보고도 원인과 결과를 설명할 수 있는가?

## 2. 기본 볼륨

1명이 진행한다면 아래 범위가 현실적인 기본 볼륨이다.

- FastAPI 또는 Spring Boot API 서버
- Dockerfile
- EKS 클러스터
- Deployment, Service, Ingress, HPA manifest
- Metrics Server
- k6 부하 테스트
- Prometheus, Grafana 기본 대시보드
- rolling update, rollback 실험 리포트

## 3. 3인 기준 확장 볼륨

3명이 진행한다면 아래 항목까지 확장하는 것을 권장한다.

### 애플리케이션 영역

- 정상 API, CPU 부하 API, 지연 API, 장애 유도 API 구현
- `/healthz`, `/ready`, `/metrics` endpoint 구성
- graceful shutdown 구현
- readiness 상태를 의도적으로 변경할 수 있는 기능 추가
- 버전별 응답값 또는 header 추가로 배포 전환 상태 추적

### Kubernetes 운영 영역

- namespace 분리
- Helm chart 구성
- dev, staging 환경 values 분리
- HPA autoscaling/v2 적용
- PodDisruptionBudget 적용
- rollingUpdate 전략 실험
- preStop hook과 terminationGracePeriodSeconds 적용
- AWS Load Balancer Controller 기반 ALB Ingress 구성

### CI/CD 영역

- GitHub Actions build workflow
- Docker image commit SHA tag 적용
- ECR push
- Helm upgrade 또는 kubectl apply 배포
- rollout status 확인
- 배포 실패 시 pipeline 실패 처리
- 선택 확장: Argo CD 또는 Argo Rollouts 도입

### 관측성 영역

- kube-prometheus-stack 설치
- Grafana dashboard JSON 관리
- 애플리케이션 custom metric 수집
- HPA event, Pod replica, CPU, memory, latency, error rate 시각화
- CloudWatch Container Insights 또는 로그 수집 구성
- 선택 확장: Loki 또는 OpenTelemetry tracing 도입

### 실험 및 리포트 영역

- k6 시나리오 3종 이상 작성
- baseline, spike, sustained traffic 실험
- HPA scale-out/scale-in 시간 측정
- rolling update 중 error rate 측정
- 장애 버전 배포 후 rollback time 측정
- 실험 결과 표, 그래프, 스크린샷 정리
- 한계점과 개선안 작성

## 4. 난이도별 확장 단계

### Level 1. 기본 구현

- API 서버 컨테이너화
- EKS 배포
- HPA 동작 확인
- k6 부하 테스트
- 기본 Grafana 대시보드

### Level 2. 운영 안정성 강화

- readiness/liveness/startup probe 정교화
- graceful shutdown
- rolling update 전략 비교
- rollback 실험
- GitHub Actions + ECR + EKS 배포 자동화

### Level 3. 운영 검증 플랫폼화

- Helm chart 구성
- Argo CD 또는 Argo Rollouts
- canary 배포 실험
- custom metrics 기반 HPA
- PodDisruptionBudget, topology spread constraints
- Grafana dashboard 버전 관리
- 실험 결과 자동 수집

## 5. 최종 프로젝트 규모 권장안

3인 팀이라면 Level 2를 필수 범위로 잡고, 시간이 남으면 Level 3에서 2~3개만 선택하는 것이 적절하다.

권장 최종 범위는 다음과 같다.

- FastAPI 기반 테스트 API
- EKS + ALB Ingress
- Helm 기반 Kubernetes manifest 관리
- HPA CPU 기반 autoscaling
- Prometheus + Grafana 관측
- k6 부하 테스트 3종
- rolling update 무중단 검증
- 장애 버전 배포 및 rollback 검증
- GitHub Actions + ECR + EKS 배포 자동화
- 최종 실험 리포트

선택 확장 항목은 다음 중 하나 또는 두 개만 고른다.

- Argo CD GitOps
- Argo Rollouts canary
- Karpenter node autoscaling
- custom metrics 기반 HPA
- Loki 로그 대시보드
- OpenTelemetry tracing

