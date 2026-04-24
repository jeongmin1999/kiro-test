# VM 3대 기반 온프레미스 + EKS 병행 실행안

## 1. 결론

이 프로젝트를 VM으로 진행하는 것은 가능하다. 다만 `VM 3대만으로 모든 것을 한 번에` 하려고 하면 운영 부담이 빠르게 커진다. 가장 현실적인 방식은 다음 두 환경을 역할 분리해서 병행하는 것이다.

- 온프레미스 실습 환경: `VM 3대`로 Kubernetes 클러스터를 직접 구성해서 클러스터 운영 감각을 익힌다.
- 클라우드 실습 환경: `EKS`에서 관리형 Kubernetes, ALB, ECR, 오토스케일링, 배포 자동화를 검증한다.

즉, `같은 애플리케이션 이미지`를 두 환경에 모두 배포하면서 `직접 구축한 클러스터`와 `관리형 클러스터`를 비교하는 구조가 가장 좋다.

## 2. 왜 이 구성이 좋은가

VM만 쓰면 아래 장점이 있다.

- control plane, CNI, ingress, storage 같은 Kubernetes 내부 구성을 직접 만질 수 있다.
- 장애 원인을 더 낮은 레벨까지 이해할 수 있다.
- 비용을 EKS보다 줄일 수 있다.

하지만 VM만으로 끝내면 아래 한계가 있다.

- AWS 기반 포트폴리오 설명력이 약해진다.
- ECR, ALB, IAM, managed node group, CloudWatch 같은 실무형 요소를 경험하기 어렵다.
- 운영보다 인프라 설치 자체에 시간이 많이 들어간다.

반대로 EKS만 쓰면 아래 장점이 있다.

- 빠르게 배포, HPA, 무중단 배포, 롤백, 관측성 검증까지 갈 수 있다.
- 포트폴리오 설명력이 좋다.

하지만 EKS만 쓰면 아래가 약하다.

- Kubernetes를 직접 구성했다는 경험이 부족하다.
- control plane 관리, kubeadm, CNI 설치, node join 같은 개념 이해가 얕아질 수 있다.

따라서 `온프레미스는 직접 구축 경험`, `EKS는 운영 자동화와 실무형 서비스 경험`으로 역할을 나누는 것이 가장 효율적이다.

## 3. 추천 최종 아키텍처

### 온프레미스 영역

- VM 1: `control-plane` + 필요 시 경량 워커 역할 겸용
- VM 2: `worker-1`
- VM 3: `worker-2`

온프레미스에는 아래를 올린다.

- container runtime
- kubeadm 기반 Kubernetes
- CNI 플러그인(Calico 권장)
- ingress-nginx
- metrics-server
- Prometheus + Grafana
- 테스트 애플리케이션

### AWS 영역

- EKS cluster
- managed node group
- AWS Load Balancer Controller
- ECR
- Prometheus/Grafana 또는 CloudWatch 보조 사용
- 같은 테스트 애플리케이션

### 공통 배포 대상

- 동일한 애플리케이션 코드
- 동일한 Docker 이미지
- Helm chart 또는 공통 manifest
- 환경별 values 파일 분리

## 4. 직접 만든 이미지를 올려서 진행해도 되는가

된다. 오히려 반드시 그렇게 하는 편이 좋다.

프로젝트의 핵심은 `내가 만든 애플리케이션을 컨테이너 이미지로 만들고`, `그 이미지를 서로 다른 Kubernetes 환경에 배포해서`, `오토스케일링/무중단 배포/롤백/관측성`을 검증하는 것이다.

권장 흐름은 아래와 같다.

1. FastAPI 또는 Spring Boot로 테스트 API를 만든다.
2. `Dockerfile`로 이미지를 만든다.
3. 로컬 또는 CI에서 이미지를 빌드한다.
4. 레지스트리에 올린다.
5. 온프레미스 클러스터와 EKS에 같은 버전 이미지를 배포한다.
6. 환경별 설정 차이만 values 파일로 관리한다.

이미지 레지스트리 전략은 아래 둘 중 하나가 현실적이다.

- 가장 단순한 방법: `ECR` 하나를 공용 레지스트리로 사용하고 VM 클러스터와 EKS가 모두 거기서 pull
- 온프레미스 성격을 더 살리는 방법: VM 중 하나 또는 별도 서버에 `Harbor`/`Docker Registry`를 두고, 온프레미스는 내부 레지스트리, EKS는 ECR 사용

처음에는 `ECR 공용 사용`이 가장 쉽다. 인증과 운영 포인트가 줄어든다.

## 5. VM 3대로 어디까지 가능한가

가능한 범위는 충분하다. 다만 설계를 보수적으로 해야 한다.

### 가능한 것

- 3노드 Kubernetes 클러스터 구성
- Deployment, Service, Ingress
- HPA 실험
- rolling update, rollback
- Prometheus, Grafana
- k6 기반 부하 테스트
- 장애 유도 API 실험
- readiness/liveness/startup probe 검증
- Helm 기반 배포 구조

### 빡빡한 것

- 무거운 로그 스택까지 한 번에 운영하기
- 대규모 트래픽 테스트
- 서비스 메시, tracing, Loki, Jaeger, Argo CD, Argo Rollouts를 전부 동시에 올리기
- 상태 저장 워크로드까지 깊게 다루기

즉, `3대 VM`에서는 핵심 주제를 선명하게 잡아야 한다. 추천 핵심 주제는 아래다.

- 애플리케이션 컨테이너화
- 온프레미스 Kubernetes 직접 구축
- EKS 배포
- HPA
- 무중단 배포
- 롤백
- 기본 관측성

## 6. VM 3대 상세 역할 추천

### 구성안 A: 가장 현실적인 기본형

- VM 1: control-plane, ingress, metrics, 경량 운영 도구
- VM 2: 애플리케이션 워크로드 주 실행 노드
- VM 3: 애플리케이션 워크로드 주 실행 노드

이 구성이 좋은 이유는 다음과 같다.

- 최소 3노드 구조를 설명할 수 있다.
- Pod가 두 워커에 분산되므로 rolling update와 장애 대응 실험이 자연스럽다.
- control-plane을 분리해 Kubernetes 구조 설명이 쉽다.

### 구성안 B: 실습 집중형

- VM 1: bastion + control-plane + registry
- VM 2: worker-1
- VM 3: worker-2

이 구성은 내부 레지스트리까지 운영해보고 싶을 때 적합하다. 다만 VM 1 자원 부담이 커진다.

### 구성안 C: 발표 설명력 강화형

- VM 1: control-plane
- VM 2: worker-1 + monitoring
- VM 3: worker-2 + test runner

이 구성은 k6 실행과 모니터링을 분리해서 실험 설명이 쉬워진다. 대신 운영 배치가 조금 덜 정석적이다.

가장 추천하는 것은 `구성안 A`다.

## 7. 권장 스펙

실습 기준 최소 권장 사양은 아래 정도다.

- VM 1: 2 vCPU, 4 GB RAM, 40 GB disk
- VM 2: 2 vCPU, 4 GB RAM, 40 GB disk
- VM 3: 2 vCPU, 4 GB RAM, 40 GB disk

Prometheus, Grafana, ingress, metrics-server, 앱까지 같이 올리면 여유가 많지 않다. 가능하면 아래가 더 안정적이다.

- VM 1: 2 vCPU, 6 GB RAM
- VM 2: 4 vCPU, 6 GB RAM
- VM 3: 4 vCPU, 6 GB RAM

## 8. 온프레미스와 EKS를 함께 쓰는 방법

### 방식 1. 비교 실험형

같은 앱을 온프레미스와 EKS에 각각 배포하고 결과를 비교한다.

- 온프레미스: 직접 구축한 클러스터
- EKS: 관리형 클러스터
- 비교 항목: 배포 편의성, 운영 난이도, HPA 반응, ingress 구성, 관측성 구성, 롤백 절차

이 방식은 발표와 문서화에 가장 좋다.

### 방식 2. 단계별 확장형

먼저 VM 클러스터로 시작한 뒤, 같은 앱과 Helm chart를 EKS로 이식한다.

- 1단계: VM에서 kubeadm, ingress, metrics-server, Prometheus/Grafana
- 2단계: 이미지 push, Helm chart 정리
- 3단계: EKS로 이전
- 4단계: ALB, ECR, GitHub Actions 연결

이 방식은 학습 흐름이 좋다.

### 방식 3. 하이브리드 운영형

온프레미스는 dev/staging, EKS는 production 역할로 둔다.

- VM: 실험, 장애 재현, 설정 검증
- EKS: 최종 시연, 자동 배포, 안정성 실험

실제 팀 프로젝트에서는 이 방식이 가장 실용적이다.

## 9. 추천 운영 시나리오

이 프로젝트에서는 아래처럼 운영하는 것을 권장한다.

- 온프레미스 VM 3대: `dev` 또는 `staging`
- EKS: `production` 또는 최종 시연 환경

이렇게 하면 된다.

- VM 환경에서 kubeadm, ingress, HPA, Prometheus 설치를 직접 해본다.
- 내가 만든 앱 이미지를 push한다.
- Helm chart로 온프레미스에 먼저 배포한다.
- readiness, rolling update, rollback을 먼저 검증한다.
- 같은 chart를 EKS values로 배포한다.
- EKS에서는 ALB, ECR, GitHub Actions까지 연결한다.

이 구조는 `직접 구축 능력`과 `클라우드 운영 능력`을 둘 다 보여준다.

## 10. 3인 역할 분담 추천

### 1명차: 애플리케이션 + 이미지

- FastAPI 또는 Spring Boot API 개발
- `/healthz`, `/ready`, `/metrics`
- `/api/cpu-heavy`, `/api/sleep`, `/api/error`
- Dockerfile 작성
- 버전 태그 전략 정리

### 2명차: 온프레미스 Kubernetes

- VM 3대 준비
- kubeadm init/join
- ingress-nginx
- metrics-server
- Helm chart 배포 구조
- rolling update, probe, PDB 조정

### 3명차: AWS/EKS + 관측성

- EKS 생성
- ECR 연결
- ALB Ingress 구성
- Prometheus/Grafana 또는 CloudWatch 정리
- k6 부하 테스트와 리포트 작성

이 분담이 좋은 이유는 각자 담당 영역이 명확하고, 마지막에 `같은 이미지`를 두 환경에 모두 올리는 통합 지점이 분명하기 때문이다.

## 11. 추천 구현 범위

### 필수 범위

- 테스트 API 1개
- Docker 이미지 빌드
- VM 3대 Kubernetes 구성
- EKS 구성
- 동일 이미지 온프레미스/EKS 배포
- HPA 실험
- rolling update 실험
- rollback 실험
- Prometheus/Grafana 대시보드
- k6 부하 테스트

### 시간이 남으면 추가

- Argo CD
- Argo Rollouts
- Harbor
- Loki
- OpenTelemetry

3대 VM이면 확장 주제는 `1개 또는 2개`만 추가하는 것이 적절하다.

## 12. 솔직한 난이도 평가

`VM 3대 + 온프레미스 + EKS`는 어려운 편이지만 불가능한 수준은 아니다. 다만 아래처럼 범위를 잘라야 한다.

- 온프레미스에서는 `직접 구축과 기본 운영`에 집중한다.
- EKS에서는 `관리형 서비스와 자동화`에 집중한다.
- 두 환경 모두에서 `같은 앱 이미지`를 사용한다.
- 데이터베이스는 처음부터 넣지 않는다.
- 서비스는 단일 API 서비스로 제한한다.

이렇게 하면 프로젝트의 깊이는 충분히 나오면서도 과도하게 복잡해지지 않는다.

## 13. 최종 권장안

가장 추천하는 실행안은 아래와 같다.

1. `VM 3대`로 kubeadm 기반 온프레미스 Kubernetes 클러스터를 만든다.
2. 직접 만든 API를 Docker 이미지로 만든다.
3. 이미지는 우선 `ECR`에 올린다.
4. 온프레미스와 EKS가 같은 이미지를 사용하게 한다.
5. 온프레미스에서는 ingress, HPA, Prometheus, Grafana, rolling update, rollback을 검증한다.
6. EKS에서는 ALB, ECR, GitHub Actions, managed node group 기반 운영을 검증한다.
7. 최종 발표에서는 `직접 구축 환경과 관리형 환경의 차이`를 비교해서 설명한다.

이 방식이면 "VM으로 하는 게 힘들까?"라는 질문에 대해, `힘들지만 충분히 가능하고, 오히려 프로젝트 설명력은 더 좋아진다. 대신 역할을 분리해서 하이브리드로 운영해야 한다`고 답할 수 있다.
