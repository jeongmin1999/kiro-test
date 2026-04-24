# Kubernetes 프로젝트 기획서  
## EKS 기반 오토스케일링 + 무중단 배포 검증 플랫폼

---

## 1. 프로젝트 한 줄 소개

**트래픽 증가 상황에서 HPA가 자동으로 확장되고, 지속 부하 중에도 무중단 배포와 빠른 롤백이 가능한 EKS 기반 운영 플랫폼을 구축하는 프로젝트**

이 프로젝트는 단순히 Kubernetes에 애플리케이션을 올리는 수준이 아니라, 아래 두 가지를 **정량적으로 검증**하는 데 목적이 있다.

1. **오토스케일링이 실제 성능 유지에 기여하는가**
2. **배포 중에도 서비스 가용성을 안정적으로 유지할 수 있는가**

즉, 이 프로젝트의 핵심은  
**“쿠버네티스를 사용했다”가 아니라, “쿠버네티스 운영 기능이 실제 품질 개선에 어떤 영향을 주는지 수치로 입증했다”** 에 있다.

---

## 2. 프로젝트 목표

### 목표 1. HPA 기반 자동 확장 검증
부하가 증가할 때 Pod 수가 자동으로 증가하고, 이 과정에서 p95/p99 latency와 에러율이 안정적으로 유지되는지 확인한다.

### 목표 2. 무중단 배포 검증
트래픽이 지속적으로 들어오는 상황에서도 rolling update가 요청 실패 없이 수행되는지 확인한다.

### 목표 3. 롤백 자동화 검증
문제가 있는 버전을 배포했을 때 readinessProbe 또는 배포 전략을 통해 비정상 버전의 트래픽 유입을 차단하고, 빠르게 롤백 가능한 구조를 검증한다.

### 목표 4. 관측 가능성 확보
Prometheus, Grafana, CloudWatch 등을 통해 성능 변화, 확장 이벤트, 배포 시점, 장애 상황을 시각화하여 “무슨 일이 왜 발생했는지”를 설명 가능하게 만든다.

---

## 3. 왜 이 프로젝트가 좋은가

이 프로젝트는 인프라/플랫폼 엔지니어 관점에서 강점이 크다.

### 3-1. 정량 지표가 명확하다
다음과 같은 숫자가 나온다.

- 평균 RPS
- p95 / p99 latency
- 에러율
- Pod replica 수 변화
- CPU / Memory 사용률
- scale-out 시간
- scale-in 시간
- 배포 시간
- 배포 중 5xx 비율
- 롤백 완료 시간
- 배포 중 availability

즉, 결과를 “느낌”이 아니라 **숫자**로 보여줄 수 있다.

### 3-2. 실무와 연결된다
실무에서 Kubernetes를 쓰는 가장 큰 이유 중 일부가 바로 다음이다.

- 급격한 트래픽 변화 대응
- 무중단 배포
- 장애 복구
- 관측 가능성
- 운영 자동화

이 프로젝트는 그 핵심 요소들을 한 번에 담고 있다.

### 3-3. 포트폴리오 설명력이 좋다
면접에서 다음 흐름으로 설명하기 좋다.

- 왜 이 프로젝트를 했는가
- 어떤 운영 문제를 해결하려 했는가
- 어떤 구조로 설계했는가
- 어떤 지표를 수집했는가
- 실험 결과가 어땠는가
- 무엇을 개선했는가

---

## 4. 프로젝트 핵심 시나리오

이 프로젝트는 크게 **두 개의 실험 트랙**으로 구성한다.

### 트랙 A. HPA + Load Test + Observability
- 평소 2개의 Pod로 서비스 운영
- k6로 부하 증가
- CPU 사용률이 목표치를 넘으면 HPA가 Pod를 2 → 4 → 6으로 확장
- 확장 전후 p95 latency, 에러율, CPU 사용률, Pod 수 변화를 기록
- 부하 제거 후 자동 축소 여부 확인

### 트랙 B. Zero-downtime Deployment + Rollback
- v1 서비스 운영 중 지속 부하 유지
- v2 배포 수행
- readinessProbe 통과 전에는 새 Pod에 트래픽이 들어가지 않게 설정
- 의도적으로 오류가 있는 v3 버전 배포
- 비정상 상태 확인 후 롤백
- 배포 시간, 실패율, 롤백 시간, availability 측정

---

## 5. 전체 아키텍처

```text
[Client / k6 Load Generator]
            |
            v
     [Route53 / ALB DNS]
            |
            v
      [AWS ALB Ingress]
            |
            v
   [Kubernetes Service (ClusterIP)]
            |
            v
   [Deployment: FastAPI or Spring Boot]
      - readinessProbe
      - livenessProbe
      - resource requests/limits
      - HPA target CPU 70%
            |
            v
     [EKS Worker Nodes / Managed Node Group]

----------------------------------------------
Observability
----------------------------------------------
[Prometheus] <--- scrape metrics
[Grafana]    <--- dashboards
[CloudWatch] <--- container logs / cluster logs
[k6]         <--- load + result export

----------------------------------------------
Delivery
----------------------------------------------
[GitHub]
   |
   v
[GitHub Actions]
   |
   +--> Docker Build
   +--> Push to ECR
   +--> kubectl apply / Helm upgrade / Argo CD sync
```

---

## 6. 추천 기술 스택

### 클라우드 / Kubernetes
- AWS EKS
- Managed Node Group
- AWS ALB Ingress Controller 또는 AWS Load Balancer Controller
- Metrics Server
- HPA
- Deployment / Service / Ingress
- ConfigMap / Secret
- Namespace

### 애플리케이션
둘 중 하나 추천

#### 선택지 A. FastAPI
- 장점: 빠르게 개발 가능
- 응답 지연 인위적 삽입 쉬움
- metrics endpoint 붙이기 쉬움

#### 선택지 B. Spring Boot
- 장점: Actuator, Micrometer 연동이 좋음
- 실무 백엔드 느낌이 강함

토이 프로젝트 관점에서는 **FastAPI**가 빠르고 편하다.

### CI/CD
- GitHub Actions
- Amazon ECR
- kubectl 또는 Helm
- 선택적으로 Argo CD

### 관측성
- Prometheus
- Grafana
- kube-state-metrics
- node-exporter
- CloudWatch Container Insights
- 선택적으로 Loki

### 성능 테스트
- k6

---

## 7. 프로젝트 구성 요소 설명

## 7-1. 애플리케이션
간단한 API 서버를 만든다.

예시 엔드포인트:
- `GET /healthz`
- `GET /ready`
- `GET /api/hello`
- `GET /api/cpu-heavy`
- `GET /api/sleep?ms=300`

### 왜 이런 API가 필요한가
- `/healthz`: livenessProbe용
- `/ready`: readinessProbe용
- `/api/hello`: 기본 정상 응답용
- `/api/cpu-heavy`: CPU 부하 유도용
- `/api/sleep`: 지연 상황 재현용

즉, 성능 실험과 배포 검증을 위해 **의도적으로 특성이 다른 API**를 준비한다.

---

## 7-2. Deployment
Deployment에는 다음 요소를 반드시 넣는다.

- replicas: 2
- rolling update 전략
- readinessProbe
- livenessProbe
- resources.requests
- resources.limits

예시 의도:
- 초기 replica 2개에서 시작
- CPU 기준 HPA 대상 설정
- readinessProbe 성공 전에는 서비스 트래픽 차단
- livenessProbe 실패 시 자동 재시작
- requests/limits 기반으로 스케줄링과 HPA 동작을 명확히 함

---

## 7-3. HPA
예시 설정 방향:
- minReplicas: 2
- maxReplicas: 6
- targetCPUUtilizationPercentage: 70

또는 autoscaling/v2를 쓰면 CPU 외에 memory 또는 custom metric도 확장 가능하다.

### 여기서 검증할 것
- CPU 70%를 넘는 시점
- HPA가 몇 초 후 scale-out 하는지
- scale-out 후 latency가 얼마나 감소하는지
- 부하 제거 후 scale-in이 얼마나 걸리는지

---

## 7-4. Ingress
Ingress는 두 가지 선택지가 있다.

### 선택지 A. AWS ALB Ingress
장점:
- AWS 연동성이 좋다
- 실제 운영 느낌이 강하다
- ALB 레벨 메트릭 활용 가능

### 선택지 B. Nginx Ingress Controller
장점:
- 설정이 풍부하다
- rate limiting 등 실험 범위 확대 가능

이 프로젝트에서는 **ALB Ingress**를 추천한다.  
이유는 EKS + AWS 아키텍처와의 연결성이 좋고, 포트폴리오에서도 자연스럽기 때문이다.

---

## 7-5. CI/CD
배포 흐름 예시:

1. GitHub push
2. GitHub Actions 실행
3. Docker image build
4. ECR push
5. Kubernetes manifest 또는 Helm chart 업데이트
6. EKS에 배포
7. rollout status 확인

### 추가로 넣으면 좋은 것
- 배포 전 테스트
- 이미지 태그를 commit SHA로 관리
- rollout 실패 시 pipeline 실패 처리

---

## 7-6. Observability
이 프로젝트의 핵심 차별점이다.

반드시 모아야 할 데이터:
- Pod 개수 변화
- CPU / Memory 사용률
- API 응답 시간
- 요청 수(RPS)
- 4xx / 5xx 비율
- HPA 이벤트
- rollout 시점
- restart 횟수

### Grafana 대시보드 예시
대시보드를 최소 4개 만든다.

#### Dashboard 1. Service Overview
- RPS
- avg latency
- p95 latency
- p99 latency
- error rate

#### Dashboard 2. Kubernetes Workload
- deployment replica 수
- pod 상태
- restart count
- CPU / Memory usage

#### Dashboard 3. HPA Dashboard
- current replicas
- desired replicas
- CPU target vs current CPU
- scaling event timeline

#### Dashboard 4. Deployment / Rollback Dashboard
- 배포 시작 시점
- 배포 완료 시점
- 새 버전의 readiness 통과 시간
- 배포 중 5xx 비율
- rollback 시점

---

## 8. 정량 지표 설계

프로젝트에서 꼭 측정할 핵심 지표는 다음과 같다.

## 8-1. 성능 지표
- 평균 RPS
- p50 latency
- p95 latency
- p99 latency
- error rate
- timeout 비율

## 8-2. 오토스케일링 지표
- scale-out 시작 시점
- scale-out 완료 시점
- scale-out 소요 시간
- scale-in 시작 시점
- scale-in 완료 시점
- 최대 replica 수
- 평균 CPU 사용률

## 8-3. 배포 지표
- 배포 시작 시간
- 배포 완료 시간
- 배포 소요 시간
- 배포 중 실패 요청 수
- 배포 중 5xx 비율
- readiness 통과까지 걸린 시간

## 8-4. 롤백 지표
- 장애 버전 감지 시간
- rollback 시작 시간
- rollback 완료 시간
- rollback 총 소요 시간
- rollback 중 availability

---

## 9. 실험 설계

## 9-1. 실험 A: HPA 효과 검증

### 목적
부하 증가 상황에서 HPA가 latency와 error rate를 안정화하는지 확인

### 실험 조건
- 초기 replicas = 2
- HPA min=2, max=6
- CPU target = 70%
- API endpoint = `/api/cpu-heavy`

### 실험 절차
1. 무부하 상태 기준선 측정
2. k6로 점진적 부하 증가
3. CPU 상승 확인
4. HPA scale-out 발생 확인
5. scale-out 전후 성능 비교
6. 부하 중단 후 scale-in 확인

### 비교 표 예시

| 구간 | 평균 RPS | p95 latency | 에러율 | Pod 수 | 평균 CPU |
|---|---:|---:|---:|---:|---:|
| 부하 전 | 50 | 80ms | 0% | 2 | 25% |
| 부하 직후 | 180 | 1.8s | 4.2% | 2 | 92% |
| scale-out 후 | 180 | 420ms | 0.3% | 6 | 58% |
| 부하 종료 후 | 20 | 60ms | 0% | 2 | 18% |

---

## 9-2. 실험 B: 무중단 배포 검증

### 목적
트래픽이 지속되는 상황에서 rolling update가 사용자 요청 실패를 최소화하는지 확인

### 실험 조건
- v1 정상 버전 운영
- 일정한 부하 유지
- v2 신규 버전 배포
- readinessProbe 적용

### 절차
1. v1에 지속 부하 발생
2. v2 배포 시작
3. rollout 중 RPS, error rate, 5xx 추적
4. old Pod termination, new Pod readiness 시간 기록
5. 배포 완료 후 성능 안정 여부 확인

### 기대 결과
- 배포 중 5xx 거의 없음
- latency spike 최소화
- 요청 실패율 0%에 가깝게 유지

---

## 9-3. 실험 C: 롤백 검증

### 목적
문제가 있는 버전이 배포되었을 때 빠르게 복구 가능한지 확인

### 장애 버전 예시
- `/ready`가 항상 실패하도록 설정
- DB 연결 실패 유도
- 특정 환경변수 누락
- startup delay 과도하게 증가

### 절차
1. 정상 버전 운영
2. 지속 부하 유지
3. 장애 버전 배포
4. readiness 실패 또는 에러율 급증 확인
5. 수동 또는 자동 롤백
6. rollback 완료 시간 측정

### 기록할 것
- 장애 감지까지 걸린 시간
- rollback 시작까지 걸린 시간
- rollback 완료까지 걸린 시간
- 사용자 요청 실패 비율

---

## 10. 추천 진행 순서

프로젝트는 아래 순서로 진행하는 것이 좋다.

## Phase 1. 기본 애플리케이션 만들기
먼저 API 서버를 만든다.

### 해야 할 일
- FastAPI 또는 Spring Boot 앱 생성
- `/healthz`, `/ready`, `/api/hello`, `/api/cpu-heavy` 구현
- Prometheus metrics endpoint 추가
- Dockerfile 작성

### 완료 기준
- 로컬 Docker 실행 가능
- health check 정상 응답
- 부하 유도 endpoint 동작 확인

---

## Phase 2. EKS 클러스터 준비
애플리케이션을 올릴 실행 환경을 만든다.

### 해야 할 일
- EKS 클러스터 생성
- Managed Node Group 생성
- kubectl 연결
- namespace 생성
- Metrics Server 설치
- AWS Load Balancer Controller 설치

### 완료 기준
- `kubectl get nodes` 정상
- metrics 조회 가능
- ingress 생성 가능

---

## Phase 3. 애플리케이션 배포
앱을 Kubernetes로 배포한다.

### 해야 할 일
- Deployment 작성
- Service 작성
- Ingress 작성
- readinessProbe / livenessProbe 설정
- requests / limits 설정
- ConfigMap / Secret 분리

### 완료 기준
- ALB를 통해 외부 접속 가능
- health probe 정상 동작
- pod restart 없이 안정적으로 응답

---

## Phase 4. HPA 구축
오토스케일링 기능을 붙인다.

### 해야 할 일
- HPA manifest 작성
- CPU 기준 target 설정
- `kubectl top pod` 확인
- load test 시 scale-out 확인

### 완료 기준
- 부하 시 replicas 증가
- 부하 종료 후 replicas 감소

---

## Phase 5. Prometheus / Grafana 구축
실험에 필요한 지표를 수집한다.

### 해야 할 일
- kube-prometheus-stack 설치
- 대시보드 구성
- 애플리케이션 metrics 수집
- Pod/HPA/Node 지표 연결

### 완료 기준
- Grafana에서 latency, CPU, replicas 확인 가능
- 대시보드 스크린샷 확보

---

## Phase 6. k6 부하 테스트
실험 데이터를 만든다.

### 해야 할 일
- 테스트 시나리오 작성
- ramp-up / steady / ramp-down 구간 설계
- JSON 결과 저장
- Grafana / Prometheus 지표와 시간대 일치시켜 분석

### 완료 기준
- 부하 시나리오별 성능 차이 측정 가능
- HPA 반응 시점 기록 가능

---

## Phase 7. 무중단 배포 / 롤백 검증
배포 안정성을 검증한다.

### 해야 할 일
- v1 → v2 rolling update 수행
- 지속 부하 유지
- readinessProbe 검증
- 장애 버전 배포 후 rollback
- 배포 전후 지표 비교

### 완료 기준
- 배포 중 실패율 기록
- rollback 시간 기록
- availability 계산 가능

---

## Phase 8. 결과 정리
숫자를 문서화한다.

### 반드시 정리할 것
- 실험 목적
- 환경
- 설정값
- 지표 결과
- 그래프
- 개선 전/후 비교
- 한계점
- 다음 단계

---

## 11. 세부 산출물 목록

이 프로젝트에서 만들어질 산출물은 아래와 같다.

### 코드
- API 서버 코드
- Dockerfile
- k6 script

### Kubernetes 매니페스트
- namespace.yaml
- deployment.yaml
- service.yaml
- ingress.yaml
- hpa.yaml
- configmap.yaml
- secret.yaml

### CI/CD
- GitHub Actions workflow
- ECR push workflow
- deploy workflow

### 관측성
- Prometheus values
- Grafana dashboard json 또는 스크린샷

### 문서
- README.md
- architecture.md
- experiment-report.md
- results-summary.md

---

## 12. 권장 Kubernetes 설정 포인트

이 프로젝트에서는 아래 설정들이 중요하다.

## 12-1. readinessProbe
핵심 역할:
- 새 Pod가 완전히 준비되기 전에는 트래픽 차단

이 프로젝트에서 무중단 배포의 가장 중요한 요소 중 하나다.

### 확인 포인트
- 앱 startup이 끝나기 전 readiness false 유지
- ALB 또는 Service가 ready pod에게만 트래픽 전달하는지 확인

---

## 12-2. livenessProbe
핵심 역할:
- 프로세스가 죽었거나 응답 불가 상태일 때 자동 재시작

### 확인 포인트
- 강제로 앱 상태 비정상 처리 시 재시작 여부
- 재시작 횟수 모니터링

---

## 12-3. resources requests / limits
핵심 역할:
- HPA와 스케줄링 기준점 확보
- 노드 과점유 방지

### 추천
- requests를 너무 낮게 잡지 말 것
- limits를 너무 높게 잡아 HPA가 늦게 반응하지 않도록 주의

---

## 12-4. rollingUpdate 전략
예시:
- maxUnavailable: 0
- maxSurge: 1

### 의미
- 기존 Pod를 유지한 상태에서 새 Pod를 먼저 준비
- 새 Pod readiness 통과 후 기존 Pod 제거

즉, 무중단 배포를 의도적으로 강화한다.

---

## 13. 추천 실험 환경 규모

토이 프로젝트 기준으로 너무 크게 갈 필요는 없다.

### 최소 권장 환경
- EKS cluster 1개
- node group 1개
- worker node 2~3개
- app replica 초기 2개
- HPA max 6개

### 이유
- 너무 작은 환경이면 HPA 효과가 약하게 보일 수 있음
- 너무 큰 환경이면 비용이 커짐

---

## 14. 예상 비용 관점

AWS 사용 시 비용 포인트:
- EKS control plane
- worker nodes 또는 managed nodes
- ALB
- ECR
- CloudWatch logs
- Prometheus/Grafana 운영 비용

### 비용 절감 팁
- 실험 끝나면 클러스터 바로 종료
- Grafana/Prometheus는 장기 운영보다 실험 기간 위주
- node group 최소 구성 유지
- 야간/미사용 시간에는 삭제

---

## 15. 예상 어려움과 해결 방향

## 15-1. HPA가 잘 안 늘어나는 문제
원인 후보:
- Metrics Server 미설치
- requests 미설정
- 부하 강도가 부족
- CPU 대신 sleep endpoint만 사용 중

해결:
- CPU 부하 endpoint 따로 구현
- `kubectl top pod` 먼저 확인
- requests 값 검토

## 15-2. readinessProbe가 너무 빨리 통과하는 문제
원인:
- 앱 초기화 시간이 짧음
- readiness endpoint가 실질적 준비 상태를 반영하지 않음

해결:
- 실제 준비 완료 전 false 반환하도록 구현
- startup delay 시뮬레이션 추가

## 15-3. 배포 중 순간 에러 발생
원인:
- terminationGracePeriodSeconds 부족
- preStop hook 없음
- maxUnavailable 설정 문제

해결:
- graceful shutdown 적용
- probe, rollout strategy 재조정

## 15-4. Grafana에서 원하는 지표가 안 보이는 문제
원인:
- scrape 설정 누락
- metrics endpoint 비노출
- serviceMonitor 설정 누락

해결:
- `/metrics` 노출 확인
- Prometheus target 상태 점검
- ServiceMonitor 또는 PodMonitor 설정 검토

---

## 16. 프로젝트 결과 정리 방식

최종 결과 문서는 다음 구조를 추천한다.

### 1) 문제 정의
- 왜 이 프로젝트를 했는가
- 어떤 운영 문제를 검증하려 했는가

### 2) 아키텍처
- EKS + ALB + App + HPA + Observability + CI/CD 구조

### 3) 실험 방법
- 부하 시나리오
- 배포 시나리오
- 롤백 시나리오

### 4) 측정 지표
- latency, RPS, error rate, replicas, rollout time 등

### 5) 결과
- 표, 그래프, 스크린샷

### 6) 해석
- 왜 성능이 좋아졌는가
- 어떤 구간이 병목이었는가
- 왜 에러가 줄어들었는가

### 7) 한계
- 단일 리전
- 단순 API
- DB 없는 stateless workload 중심
- 실제 사용자 트래픽과 차이

### 8) 확장 아이디어
- Argo Rollouts canary 배포
- Karpenter로 노드 자동 확장
- custom metrics 기반 HPA
- multi-az / multi-service 확장
- tracing 추가

---

## 17. 포트폴리오용 핵심 문장 예시

### 버전 1
EKS 환경에서 HPA, Metrics Server, Prometheus, Grafana, k6를 활용해 트래픽 증가 시 자동 확장되는 API 플랫폼을 구축하고, scale-out 전후 p95 latency 및 에러율 변화를 정량적으로 검증했다.

### 버전 2
지속 부하 환경에서 Kubernetes rolling update와 readiness/liveness probe를 적용해 무중단 배포를 검증하고, 장애 버전 배포 시 롤백 시간과 availability를 측정했다.

### 버전 3
Pod 수 변화, CPU 사용률, 응답시간, 배포 이벤트를 통합 관측하는 대시보드를 구성하여 Kubernetes 운영 기능이 실제 서비스 품질에 미치는 영향을 수치 기반으로 분석했다.

### 버전 4
GitHub Actions와 ECR, EKS를 연계한 배포 파이프라인을 구축하고, 신규 버전 배포 및 복구 과정을 자동화해 운영 관점의 실험 환경을 구현했다.

---

## 18. 프로젝트 제목 후보

- EKS Auto-Scaling & Zero-Downtime Delivery Platform
- Kubernetes 운영 검증 플랫폼: HPA, Rollout, Rollback, Observability
- 트래픽 대응형 EKS API 플랫폼 구축 프로젝트
- HPA와 무중단 배포를 정량 검증하는 Kubernetes 실험실
- EKS 기반 운영 자동화 및 배포 안정성 검증 프로젝트

---

## 19. 최종 추천 방향

이 프로젝트는 처음부터 모든 걸 다 넣으려 하지 말고, 아래 순서대로 완성하는 것이 좋다.

### 추천 우선순위
1. 앱 + Deployment + Service + Ingress
2. readiness/liveness probe
3. HPA
4. Prometheus + Grafana
5. k6 실험
6. rolling update 검증
7. rollback 검증
8. GitHub Actions 자동화
9. Argo CD 또는 Argo Rollouts 확장

즉,  
**처음에는 “동작하는 플랫폼”을 만들고, 그 다음에 “측정 가능한 플랫폼”으로 발전시키고, 마지막에 “설명 가능한 운영 프로젝트”로 완성**하면 된다.

---

## 20. 결론

이 프로젝트는 Kubernetes 토이 프로젝트 중에서도 매우 포트폴리오 가치가 높다.  
이유는 다음과 같다.

- 단순 배포가 아니라 운영 기능을 검증한다.
- 숫자로 결과를 보여줄 수 있다.
- AWS + EKS + CI/CD + Observability를 함께 담을 수 있다.
- 플랫폼 엔지니어, 클라우드 엔지니어, DevOps 직무 모두에 어필 가능하다.

핵심은 기능 구현보다 **실험 설계와 결과 해석**이다.

따라서 이 프로젝트는 아래 한 문장으로 요약할 수 있다.

> **EKS 기반 API 플랫폼에서 오토스케일링과 무중단 배포가 실제 서비스 품질 유지에 기여하는지를 정량적으로 검증하는 운영 중심 Kubernetes 프로젝트**
