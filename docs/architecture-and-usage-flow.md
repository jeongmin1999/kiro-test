# 전체 아키텍처와 사용 흐름 상세 가이드

## 1. 이 문서의 목적

이 문서는 지금까지 만든 프로젝트 구성을 한 번에 이해하기 위한 통합 가이드다.

기존 문서들이 각각 아래 주제를 따로 설명하고 있었다.

- 애플리케이션 구현
- Kubernetes / Helm 파일 설명
- k6 부하 테스트
- Grafana 대시보드
- 시작부터 끝까지 실행 순서

이 문서는 그 조각들을 묶어서 아래 두 질문에 답하도록 만든다.

1. 이 프로젝트의 전체 아키텍처는 어떻게 생겼는가
2. 실제로는 어떤 순서로 사용하고 검증하는가

## 2. 이 프로젝트를 한 문장으로 설명하면

이 프로젝트는 `traffic-lab-api`라는 실험용 API를 컨테이너 이미지로 만들고, 그 이미지를 `VM 기반 Kubernetes`와 `EKS`에 배포한 뒤, `HPA`, `무중단 배포`, `rollback`, `Prometheus/Grafana`, `k6`를 이용해 운영 기능이 서비스 품질에 어떤 영향을 주는지 정량적으로 검증하는 프로젝트다.

## 3. 전체 구성 요소

현재 저장소는 크게 아래 구성으로 나뉜다.

### 애플리케이션

- [app/main.py](C:/Users/DGSO1/k8s_ToyProject/app/main.py)
- [app/requirements.txt](C:/Users/DGSO1/k8s_ToyProject/app/requirements.txt)
- [Dockerfile](C:/Users/DGSO1/k8s_ToyProject/Dockerfile)

역할:

- 실험용 API 제공
- `/healthz`, `/ready`, `/metrics`
- `/api/hello`, `/api/cpu-heavy`, `/api/sleep`, `/api/error`
- readiness와 graceful shutdown 실험 지원

### Kubernetes 예시 YAML

- [k8s/demo-app/deployment.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/deployment.yaml)
- [k8s/demo-app/service.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/service.yaml)
- [k8s/demo-app/hpa.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/hpa.yaml)
- [k8s/demo-app/ingress-alb.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/ingress-alb.yaml)
- [k8s/demo-app/servicemonitor.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/servicemonitor.yaml)

역할:

- Kubernetes 리소스 구조를 직관적으로 보여주는 학습용 기준점

### Helm 배포 구조

- [helm/traffic-lab/Chart.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/Chart.yaml)
- [helm/traffic-lab/values.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values.yaml)
- [helm/traffic-lab/values-dev.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-dev.yaml)
- [helm/traffic-lab/values-eks.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-eks.yaml)

역할:

- 실제 배포용
- 환경별 차이를 values로 분리
- VM과 EKS를 같은 chart로 관리

### 부하 테스트

- [k6/baseline-hello.js](C:/Users/DGSO1/k8s_ToyProject/k6/baseline-hello.js)
- [k6/sleep-latency.js](C:/Users/DGSO1/k8s_ToyProject/k6/sleep-latency.js)
- [k6/hpa-cpu-heavy.js](C:/Users/DGSO1/k8s_ToyProject/k6/hpa-cpu-heavy.js)
- [k6/hpa-spike-cpu-heavy.js](C:/Users/DGSO1/k8s_ToyProject/k6/hpa-spike-cpu-heavy.js)
- [k6/rollout-and-rollback.js](C:/Users/DGSO1/k8s_ToyProject/k6/rollout-and-rollback.js)

역할:

- baseline 측정
- HPA 유도
- sustained load와 spike load 비교
- rolling update 검증
- rollback 검증

### 관측성과 결과 정리

- [grafana/dashboards/service-overview.json](C:/Users/DGSO1/k8s_ToyProject/grafana/dashboards/service-overview.json)
- [grafana/dashboards/hpa-scaling.json](C:/Users/DGSO1/k8s_ToyProject/grafana/dashboards/hpa-scaling.json)
- [grafana/dashboards/deployment-and-rollback.json](C:/Users/DGSO1/k8s_ToyProject/grafana/dashboards/deployment-and-rollback.json)
- [results/experiment-report-template.md](C:/Users/DGSO1/k8s_ToyProject/results/experiment-report-template.md)

역할:

- 실험 중 시각화
- 실험 후 정리와 발표 자료화

### CI/CD

- [.github/workflows/build-and-deploy.yml](C:/Users/DGSO1/k8s_ToyProject/.github/workflows/build-and-deploy.yml)

역할:

- GitHub push
- Docker build
- ECR push
- Helm deploy
- rollout status 확인

## 4. 아키텍처를 계층으로 보면

이 프로젝트는 아래 5계층으로 이해하면 가장 쉽다.

1. Application layer
2. Container image layer
3. Kubernetes runtime layer
4. Observability and experiment layer
5. Delivery automation layer

## 5. 전체 아키텍처 그림

```text
Developer
  |
  | edit / commit / push
  v
GitHub Repository
  |
  | GitHub Actions
  v
Docker Build
  |
  | push
  v
ECR or Registry
  |
  | pull
  v
Kubernetes Cluster
  |
  +--> Namespace
  +--> Deployment
  +--> Service
  +--> Ingress
  +--> HPA
  +--> ServiceMonitor
  |
  v
traffic-lab-api Pods
  |
  +--> /healthz
  +--> /ready
  +--> /metrics
  +--> /api/hello
  +--> /api/cpu-heavy
  +--> /api/sleep
  +--> /api/error

--------------------------------------
Observability / Experiment
--------------------------------------
k6 ----------> Ingress / Service ------> App
Prometheus <-- scrape /metrics
Grafana  <-- query Prometheus
results/ <-- summary json, screenshots, report
```

## 6. 요청 흐름

실제 요청은 보통 아래 순서로 흐른다.

```text
Client or k6
  -> Ingress(ALB or nginx)
  -> Service(ClusterIP)
  -> Pod(traffic-lab-api)
```

왜 이렇게 구성했는가:

- Pod는 직접 외부에 노출하지 않는다.
- Service가 안정적인 내부 진입점이 된다.
- Ingress가 외부 라우팅과 헬스체크를 담당한다.

## 7. 메트릭 흐름

메트릭 흐름은 아래와 같다.

```text
traffic-lab-api
  -> /metrics
  -> ServiceMonitor
  -> Prometheus
  -> Grafana
```

이 구조가 중요한 이유:

- 앱 코드에서 Prometheus 형식 메트릭을 노출한다.
- Kubernetes에서 어떤 서비스를 scrape할지 ServiceMonitor로 선언한다.
- Prometheus가 수집한다.
- Grafana는 Prometheus에 질의해서 시각화한다.

## 8. 배포 흐름

배포 흐름은 아래와 같다.

```text
source code change
  -> docker build
  -> image tag 생성
  -> registry push
  -> helm upgrade --install
  -> Deployment rollout
  -> readiness 통과
  -> old pod 종료
```

이 흐름에서 핵심은 readiness다.

- 새 Pod가 뜬다고 바로 트래픽을 받으면 안 된다.
- `/ready`가 성공해야 Service와 Ingress가 새 Pod를 정상 대상으로 취급한다.

## 9. 환경별 아키텍처 차이

이 프로젝트는 환경이 크게 셋이다.

### 로컬

용도:

- 앱 코드 검증
- Docker 이미지 검증
- 기본 endpoint 테스트

구성:

- 로컬 Python 또는 Docker
- Kubernetes 없음 또는 선택

### VM 기반 Kubernetes

용도:

- kubeadm 기반 클러스터 실습
- ingress-nginx, metrics-server, HPA, Prometheus/Grafana 직접 구성
- 온프레미스형 검증

구성 예시:

- master
- worker1
- worker2

특징:

- `values-dev.yaml` 사용이 적합
- ingress는 nginx 쪽이 더 자연스럽다
- registry는 사설 registry 또는 공용 ECR 사용 가능

### EKS

용도:

- ALB, ECR, GitHub Actions, managed node group까지 포함한 운영형 시연

구성:

- EKS cluster
- managed node group
- AWS Load Balancer Controller
- ECR
- Prometheus/Grafana

특징:

- `values-eks.yaml` 사용
- ALB ingress 사용
- GitHub Actions 자동 배포 연결

## 10. 환경별로 같은 것과 다른 것

### 같은 것

- 애플리케이션 코드
- Docker 이미지
- Helm chart 구조
- k6 스크립트
- 실험 목표

### 다른 것

- ingress 종류
- registry 사용 방식
- values 파일
- 자동화 정도

즉, 이 프로젝트는 `같은 앱을 서로 다른 운영 환경에 올려 비교하는 구조`라고 보면 된다.

## 11. 가장 추천하는 전체 사용 순서

이 프로젝트는 아래 순서로 진행하는 것이 가장 안정적이다.

1. 로컬에서 앱 실행 확인
2. Docker 이미지 빌드 확인
3. VM 또는 로컬 클러스터에서 Helm 배포 확인
4. Prometheus/Grafana 연결
5. k6 baseline 측정
6. HPA 실험
7. rolling update 실험
8. rollback 실험
9. ECR 준비
10. EKS 배포
11. GitHub Actions 자동화
12. 최종 결과 문서 작성

왜 이 순서가 좋은가:

- 가장 싼 환경에서 먼저 문제를 잡는다.
- 배포가 안정된 뒤 관측성과 실험으로 간다.
- 마지막에 클라우드와 자동화를 붙인다.

## 12. 실제 사용 흐름 상세

### 1단계. 저장소 clone

```powershell
git clone https://github.com/0206pdh/k8s-toyproject.git
cd k8s-toyproject
```

이 단계의 목적:

- 전체 파일 구조 파악
- 앱, Helm, k6, docs가 모두 있는지 확인

### 2단계. 앱 자체 검증

```powershell
python -m venv venv
venv\Scripts\Activate.ps1
pip install -r app/requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8080
```

확인:

- `/healthz`
- `/ready`
- `/metrics`
- `/api/hello`
- `/api/cpu-heavy`

이 단계의 목적:

- Kubernetes 이전에 앱이 정상인지 확인

### 3단계. Docker 이미지 검증

```powershell
docker build -t traffic-lab-api:v1 .
docker run --rm -p 8080:8080 traffic-lab-api:v1
```

이 단계의 목적:

- 실제 배포 단위가 이미지이므로, 앱보다 이미지가 기준이 된다.

### 4단계. Kubernetes에 최초 배포

VM 환경:

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab-dev `
  --create-namespace `
  -f helm/traffic-lab/values-dev.yaml
```

EKS 환경:

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab `
  --create-namespace `
  -f helm/traffic-lab/values-eks.yaml `
  --set image.repository=<registry>/traffic-lab-api `
  --set image.tag=v1 `
  --set app.version=v1
```

확인:

- `kubectl get pods`
- `kubectl get svc`
- `kubectl get ingress`
- `kubectl get hpa`

### 5단계. 관측성 연결

해야 할 것:

- kube-prometheus-stack 설치
- ServiceMonitor 활성화
- Grafana dashboard import

여기서 쓰는 파일:

- [k8s/demo-app/servicemonitor.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/servicemonitor.yaml)
- [grafana/dashboards/service-overview.json](C:/Users/DGSO1/k8s_ToyProject/grafana/dashboards/service-overview.json)
- [grafana/dashboards/hpa-scaling.json](C:/Users/DGSO1/k8s_ToyProject/grafana/dashboards/hpa-scaling.json)
- [grafana/dashboards/deployment-and-rollback.json](C:/Users/DGSO1/k8s_ToyProject/grafana/dashboards/deployment-and-rollback.json)

### 6단계. baseline 측정

```powershell
$env:BASE_URL="http://<endpoint>"
k6 run --summary-export .\results\baseline-summary.json .\k6\baseline-hello.js
```

이 단계의 목적:

- 실험 전 정상 기준선 확보

### 7단계. latency 실험

```powershell
$env:BASE_URL="http://<endpoint>"
$env:SLEEP_MS="300"
k6 run --summary-export .\results\sleep-summary.json .\k6\sleep-latency.js
```

이 단계의 목적:

- tail latency 특성 이해

### 8단계. HPA 실험

```powershell
$env:BASE_URL="http://<endpoint>"
$env:CPU_SECONDS="0.5"
k6 run --summary-export .\results\hpa-summary.json .\k6\hpa-cpu-heavy.js
```

같이 본다:

```powershell
kubectl get hpa -n traffic-lab -w
kubectl get pods -n traffic-lab -w
kubectl top pod -n traffic-lab
```

이 단계의 목적:

- scale-out이 실제로 발생하는지
- latency와 error rate가 어떻게 바뀌는지

### 9단계. rolling update 실험

```powershell
$env:BASE_URL="http://<endpoint>"
k6 run --summary-export .\results\rollout-summary.json .\k6\rollout-and-rollback.js
```

다른 터미널에서:

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab `
  -f helm/traffic-lab/values-eks.yaml `
  --set image.repository=<registry>/traffic-lab-api `
  --set image.tag=v2 `
  --set app.version=v2
```

이 단계의 목적:

- readiness가 실제로 무중단 배포에 기여하는지 확인

### 10단계. rollback 실험

```powershell
$env:BASE_URL="http://<endpoint>"
k6 run --summary-export .\results\rollback-summary.json .\k6\rollout-and-rollback.js
```

문제 버전 배포 후:

```powershell
helm history traffic-lab -n traffic-lab
helm rollback traffic-lab 1 -n traffic-lab
```

이 단계의 목적:

- 감지부터 복구까지 시간 측정

### 11단계. 자동화 연결

GitHub Actions가 하는 일:

- Docker build
- ECR push
- Helm deploy
- rollout status 확인

이 단계의 목적:

- 수동 실험 환경을 반복 가능한 운영 흐름으로 바꾸기

### 12단계. 결과 문서화

여기서 쓰는 파일:

- [results/experiment-report-template.md](C:/Users/DGSO1/k8s_ToyProject/results/experiment-report-template.md)

이 단계의 목적:

- 실험을 단순 수행에서 끝내지 않고 설명 가능한 결과로 바꾸기

## 13. 실험 관점에서 중요한 연결

이 프로젝트는 아래 연결이 핵심이다.

### 앱 설정과 배포 안정성 연결

- `APP_STARTUP_DELAY_SECONDS`
- readinessProbe
- `maxUnavailable: 0`
- `preStop`
- `terminationGracePeriodSeconds`

이 값들은 같이 봐야 한다. 하나만 바꾸면 의미 해석이 흔들린다.

### 앱 endpoint와 HPA 연결

- `/api/cpu-heavy`
- CPU requests
- HPA target 70%

이 세 가지가 연결되어야 HPA 실험이 성립한다.

### HPA 한계와 보완 연결

- sustained load에서는 HPA가 scale-out으로 따라붙는다.
- sudden spike에서는 metrics 수집, HPA 판단, pod readiness 때문에 반응이 늦을 수 있다.
- spike 대응은 HPA만이 아니라 `minReplicas`, `targetCPUUtilizationPercentage`, `APP_STARTUP_DELAY_SECONDS`, readiness probe를 같이 조정해야 한다.

### 메트릭과 실험 연결

- k6 summary json
- Prometheus 시계열
- Grafana 대시보드

이 셋이 같은 시간축에서 맞아야 한다.

## 14. 누가 무엇을 쓰는가

### 애플리케이션 담당

주로 보는 파일:

- `app/*`
- `Dockerfile`
- 이미지 태그 전략

### Kubernetes 담당

주로 보는 파일:

- `k8s/demo-app/*`
- `helm/traffic-lab/*`

### 관측/실험 담당

주로 보는 파일:

- `k6/*`
- `grafana/dashboards/*`
- `results/*`

## 15. 가장 많이 참조할 문서 순서

처음 시작할 때 추천 순서는 아래다.

1. [docs/start-from-scratch-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/start-from-scratch-guide.md)
2. [docs/application-implementation-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/application-implementation-guide.md)
3. [docs/helm-and-k8s-file-explanation.md](C:/Users/DGSO1/k8s_ToyProject/docs/helm-and-k8s-file-explanation.md)
4. [docs/k6-load-test-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/k6-load-test-guide.md)
5. [docs/grafana-dashboard-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/grafana-dashboard-guide.md)
6. [docs/grafana-dashboard-import-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/grafana-dashboard-import-guide.md)
7. [results/experiment-report-template.md](C:/Users/DGSO1/k8s_ToyProject/results/experiment-report-template.md)

## 16. 발표나 면접에서 설명하는 순서

가장 설명이 잘 되는 순서는 아래다.

1. 왜 이 프로젝트를 했는가
2. 어떤 앱을 만들었는가
3. 어떤 Kubernetes 설정이 핵심이었는가
4. HPA를 어떻게 유도했는가
5. 배포 안정성을 어떻게 검증했는가
6. 어떤 메트릭을 수집했는가
7. 결과가 어떻게 나왔는가
8. 한계와 확장 방향은 무엇인가

즉, 기술 목록 나열보다 `문제 -> 구조 -> 실험 -> 결과` 순서가 더 좋다.

## 17. 한 줄 요약

이 프로젝트의 전체 아키텍처는 `실험용 API + 컨테이너 이미지 + Kubernetes 배포 + HPA + Prometheus/Grafana + k6 + CI/CD`의 연결 구조이고, 실제 사용 흐름은 `로컬 검증 -> Kubernetes 배포 -> 관측 연결 -> 부하 실험 -> 배포 실험 -> 롤백 실험 -> 결과 문서화` 순서로 이해하면 된다.
