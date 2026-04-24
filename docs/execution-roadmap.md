# 주차별 실행 로드맵

## 전체 일정

3인 팀 기준으로 4주에서 5주 정도를 권장한다. 시간이 부족하면 4주 일정으로 Level 2까지 완성하고, 시간이 충분하면 5주차에 확장 기능을 추가한다.

## 1주차: 기반 구성

### 목표

로컬에서 애플리케이션을 실행하고, EKS에 배포할 최소 기반을 만든다.

### 역할별 작업

| 역할 | 작업 |
|---|---|
| A. Application & CI/CD | API 서버, health/ready endpoint, Dockerfile 작성 |
| B. Kubernetes & AWS Infra | EKS 클러스터, node group, kubectl 연결, namespace 구성 |
| C. Observability & Experiment | k6 기본 시나리오, 측정 지표 정의, 리포트 템플릿 작성 |

### 완료 기준

- API 서버가 로컬 Docker로 실행된다.
- EKS node가 정상 조회된다.
- 기본 k6 script가 준비된다.
- 측정할 metric 목록이 문서화된다.

## 2주차: EKS 배포와 HPA

### 목표

애플리케이션을 EKS에 배포하고 HPA scale-out을 확인한다.

### 역할별 작업

| 역할 | 작업 |
|---|---|
| A. Application & CI/CD | `/api/cpu-heavy`, `/metrics`, image tag 전략 구현 |
| B. Kubernetes & AWS Infra | Deployment, Service, Ingress, HPA, Metrics Server 구성 |
| C. Observability & Experiment | HPA 검증용 k6 ramp-up 시나리오 작성 |

### 완료 기준

- ALB endpoint로 API에 접근 가능하다.
- HPA가 CPU metric을 읽는다.
- 부하 테스트 시 replica 수가 증가한다.
- scale-out 시작 시간과 완료 시간이 기록된다.

## 3주차: 관측성과 무중단 배포

### 목표

Prometheus, Grafana로 핵심 지표를 수집하고 rolling update 중 요청 실패율을 측정한다.

### 역할별 작업

| 역할 | 작업 |
|---|---|
| A. Application & CI/CD | v1, v2 응답 구분, graceful shutdown 처리 |
| B. Kubernetes & AWS Infra | rollingUpdate, readinessProbe, preStop hook 조정 |
| C. Observability & Experiment | Grafana dashboard, rolling update 실험 시나리오 구성 |

### 완료 기준

- Grafana에서 RPS, latency, error rate, replica 수가 보인다.
- v1에서 v2로 rolling update가 가능하다.
- 배포 중 5xx 비율이 측정된다.
- readinessProbe가 통과하지 않은 Pod로 트래픽이 전달되지 않는다.

## 4주차: 롤백 실험과 최종 리포트

### 목표

장애 버전을 배포하고 감지부터 롤백까지의 시간을 측정한다. 최종 결과 문서를 완성한다.

### 역할별 작업

| 역할 | 작업 |
|---|---|
| A. Application & CI/CD | 장애 버전 v3, deploy workflow 정리 |
| B. Kubernetes & AWS Infra | rollback 절차, rollout status 확인, Helm values 정리 |
| C. Observability & Experiment | rollback 실험 실행, 결과 그래프와 표 정리 |

### 완료 기준

- 장애 버전 배포 시 readiness 실패 또는 error 증가가 관측된다.
- rollback 명령으로 정상 버전 복구가 가능하다.
- rollback 소요 시간이 기록된다.
- 최종 리포트에 실험 조건, 결과, 해석, 한계점이 포함된다.

## 선택 5주차: 확장 기능

### 목표

프로젝트 차별화를 위한 고급 운영 기능을 1~2개 추가한다.

### 선택 항목

- Argo CD GitOps 배포
- Argo Rollouts canary 배포
- Karpenter 기반 node autoscaling
- custom metrics 기반 HPA
- Loki 기반 로그 대시보드
- OpenTelemetry tracing

### 권장 선택

포트폴리오 설명력을 높이려면 Argo Rollouts canary 또는 Argo CD를 우선 추천한다. HPA, 무중단 배포, 롤백이라는 기존 주제와 연결성이 좋기 때문이다.

## 최종 발표 흐름

1. 문제 정의: 왜 autoscaling과 무중단 배포를 검증했는가
2. 아키텍처: EKS, ALB, HPA, Prometheus, Grafana, GitHub Actions 구성
3. 실험 설계: baseline, spike, rolling update, rollback
4. 결과: latency, error rate, replica 변화, rollback time
5. 분석: 어떤 설정이 안정성에 영향을 주었는가
6. 한계: 단일 리전, 단일 서비스, 실제 DB 없음
7. 개선: canary, custom metrics, Karpenter, tracing

