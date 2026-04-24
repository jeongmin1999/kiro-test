# 3인 역할 분담 및 협업 방식

## 1. 역할 개요

3명은 아래처럼 나누는 것을 권장한다.

| 역할 | 담당 영역 | 핵심 책임 |
|---|---|---|
| A. Application & CI/CD | API 서버, Docker, GitHub Actions | 실험 가능한 애플리케이션과 배포 파이프라인 구현 |
| B. Kubernetes & AWS Infra | EKS, ALB, Helm, HPA | 클러스터와 Kubernetes 운영 리소스 구성 |
| C. Observability & Experiment | Prometheus, Grafana, k6, 리포트 | 실험 설계, 지표 수집, 결과 분석 |

각자 영역은 분리하되, 실험 성공 여부는 세 영역이 모두 연결되어야 판단할 수 있다. 따라서 매주 통합 체크포인트를 반드시 둔다.

## 2. 역할 A: Application & CI/CD

### 담당 작업

- FastAPI 또는 Spring Boot API 서버 구현
- `/healthz`, `/ready`, `/metrics` endpoint 구현
- `/api/hello`, `/api/cpu-heavy`, `/api/sleep`, `/api/error` 구현
- 버전별 응답값 추가
- graceful shutdown 처리
- Dockerfile 작성
- GitHub Actions build workflow 작성
- ECR push workflow 작성
- deploy workflow 초안 작성

### 주요 산출물

- 애플리케이션 코드
- Dockerfile
- Prometheus metric export 설정
- GitHub Actions workflow
- API endpoint 명세

### 완료 기준

- 로컬에서 Docker image build 및 실행 가능
- health, ready endpoint 정상 응답
- 부하 endpoint로 CPU 사용률 상승 유도 가능
- `/metrics`가 Prometheus format으로 노출됨
- commit SHA 기반 image tag 생성 가능
- GitHub Actions에서 image build 성공

## 3. 역할 B: Kubernetes & AWS Infra

### 담당 작업

- EKS 클러스터 생성
- Managed Node Group 구성
- kubectl 연결
- namespace 구성
- Metrics Server 설치
- AWS Load Balancer Controller 설치
- Deployment, Service, Ingress 작성
- HPA manifest 작성
- Helm chart 구성
- readiness/liveness/startup probe 설정
- rollingUpdate, preStop, terminationGracePeriodSeconds 설정

### 주요 산출물

- EKS 구성 기록
- Kubernetes manifest 또는 Helm chart
- HPA 설정
- ALB Ingress 설정
- 배포 및 rollback 명령 문서

### 완료 기준

- `kubectl get nodes` 정상
- ALB DNS로 API 접근 가능
- Deployment rollout 정상
- HPA가 metrics를 읽고 replica를 조정함
- rolling update 중 기존 Pod와 신규 Pod 전환이 정상 동작
- readiness 실패 Pod로 트래픽이 전달되지 않음

## 4. 역할 C: Observability & Experiment

### 담당 작업

- kube-prometheus-stack 설치
- Grafana dashboard 구성
- 애플리케이션 metric 수집 연결
- k6 부하 테스트 스크립트 작성
- baseline, spike, sustained traffic 시나리오 작성
- HPA scale-out/scale-in 시간 측정
- rolling update 중 error rate 측정
- rollback 실험 결과 측정
- 최종 실험 리포트 작성

### 주요 산출물

- k6 scripts
- Grafana dashboard JSON 또는 스크린샷
- 실험 결과 표
- 실험 리포트
- 결과 요약 발표 자료 초안

### 완료 기준

- Grafana에서 RPS, latency, error rate, CPU, memory, replica 수 확인 가능
- k6 결과를 파일로 저장 가능
- HPA 이벤트와 성능 지표를 같은 시간축에서 설명 가능
- 배포 중 5xx 비율을 측정 가능
- rollback 소요 시간을 측정 가능

## 5. 병렬 작업 방식

### 초반 병렬화

- A는 API 서버와 Dockerfile을 먼저 만든다.
- B는 EKS와 기본 Kubernetes 리소스를 준비한다.
- C는 k6 시나리오와 Grafana dashboard 초안을 준비한다.

### 첫 번째 통합

- A가 만든 Docker image를 B가 EKS에 배포한다.
- B가 만든 Service, Ingress endpoint를 C가 k6로 테스트한다.
- C가 측정한 결과를 바탕으로 A와 B가 resource request, HPA target을 조정한다.

### 두 번째 통합

- A는 v1, v2, 장애 버전 v3를 준비한다.
- B는 rolling update와 rollback 절차를 정리한다.
- C는 배포 중 트래픽과 지표를 수집한다.

### 최종 통합

- 세 명이 함께 실험을 재실행한다.
- 실험 결과가 재현되는지 확인한다.
- 최종 리포트의 수치, 그래프, 설명이 서로 맞는지 검토한다.

## 6. Git 협업 규칙

### 브랜치 전략

- `main`: 최종 안정 버전
- `develop`: 통합 브랜치
- `feature/app-*`: 애플리케이션 작업
- `feature/infra-*`: Kubernetes, AWS 작업
- `feature/obs-*`: 관측성, 실험 작업
- `docs/*`: 문서 작업

### PR 규칙

- PR 하나는 한 가지 목적만 가진다.
- Kubernetes 설정 변경 PR에는 적용 방법과 rollback 방법을 적는다.
- 실험 결과 PR에는 실험 조건, 실행 명령, 결과 파일 위치를 적는다.
- main 병합 전 최소 1명 이상 리뷰한다.

### 커밋 예시

- `feat(app): add cpu-heavy endpoint`
- `feat(infra): add hpa manifest`
- `feat(obs): add spike load test script`
- `docs(report): add hpa experiment result`
- `fix(deploy): adjust readiness probe delay`

## 7. 회의 및 체크포인트

### 데일리 체크

각자 아래 세 가지만 공유한다.

- 어제 완료한 것
- 오늘 할 것
- 막힌 것

### 주간 통합 체크

매주 최소 1회는 실제 EKS 환경에서 통합 테스트를 한다.

확인 항목:

- 최신 Docker image가 배포되는가?
- ALB endpoint로 서비스 접근이 되는가?
- HPA가 동작하는가?
- Grafana에서 지표가 보이는가?
- k6 실험 결과가 저장되는가?
- 문서가 현재 구현 상태와 일치하는가?

