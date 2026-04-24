# Deployment Guide

## 목적

이 문서는 이 저장소를 기준으로 다음 순서를 실제로 어떻게 진행하면 되는지 한 번에 따라갈 수 있게 정리한 가이드다.

1. 로컬에서 앱 확인
2. Docker 이미지 생성
3. ECR 업로드
4. EKS 연결
5. Helm 배포
6. HPA 검증
7. Rolling Update 검증
8. GitHub Actions 자동 배포 연결

이 문서에서는 각 단계마다 다음을 같이 설명한다.

- 무엇을 하는 단계인지
- 어떤 값을 어디에 넣어야 하는지
- 왜 그 값이 필요한지
- 성공하면 무엇이 보여야 하는지

## 1. 먼저 알아둘 구성

이 프로젝트는 크게 네 군데를 맞춰야 한다.

- 앱: [app/main.py](C:/Users/DGSO1/k8s_ToyProject/app/main.py)
- Docker 이미지: [Dockerfile](C:/Users/DGSO1/k8s_ToyProject/Dockerfile)
- Kubernetes/Helm 배포: [helm/traffic-lab](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab)
- GitHub Actions 배포 자동화: [.github/workflows/build-and-deploy.yml](C:/Users/DGSO1/k8s_ToyProject/.github/workflows/build-and-deploy.yml)

실제로 바뀌는 값은 대부분 아래 네 가지다.

- AWS 계정 ID
- EKS 클러스터 이름
- 이미지 태그
- 앱 버전 문자열

## 2. 단계별 진행 순서

### 2-1. 로컬에서 앱 먼저 확인

이 단계의 목적은 Kubernetes 문제와 앱 문제를 분리하는 것이다. 앱이 로컬에서 안 뜨면 EKS 배포 전에 먼저 수정해야 한다.

```powershell
python -m venv venv
venv\Scripts\Activate.ps1
pip install -r app/requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8080
```

확인:

```powershell
curl http://localhost:8080/healthz
curl http://localhost:8080/ready
curl http://localhost:8080/api/hello
curl http://localhost:8080/api/cpu-heavy?seconds=0.5
curl http://localhost:8080/metrics
```

여기서 확인할 포인트:

- `/healthz` 는 살아 있는지 확인
- `/ready` 는 readiness probe와 연결됨
- `/api/hello` 는 응답에 `version`, `hostname` 이 보이는지 확인
- `/metrics` 는 Prometheus 수집 대상

왜 중요한가:

- rolling update는 readiness가 정확해야 무중단에 가깝게 동작한다.
- HPA는 CPU 부하 엔드포인트가 있어야 실험이 가능하다.

### 2-2. Docker 이미지 만들기

이 단계의 목적은 지금 앱 코드를 Kubernetes가 pull 가능한 이미지로 만드는 것이다.

```powershell
docker build -t traffic-lab-api:v1 .
```

로컬 실행:

```powershell
docker run --rm -p 8080:8080 `
  -e APP_VERSION=v1 `
  -e APP_STARTUP_DELAY_SECONDS=5 `
  -e APP_SHUTDOWN_DRAIN_SECONDS=10 `
  traffic-lab-api:v1
```

왜 `APP_VERSION` 을 넣는가:

- 앱 응답과 헤더에 버전이 드러난다.
- rolling update 중 `v1 -> v2` 전환이 눈에 보인다.

### 2-3. ECR 업로드 준비

이 단계의 목적은 EKS에서 pull 가능한 이미지 저장소를 만드는 것이다.

필요 값:

- `aws_account_id`: AWS 계정 ID
- `region`: 이 프로젝트 기본값은 `ap-northeast-2`
- `repository`: 이 프로젝트 기본값은 `traffic-lab-api`

예시:

```powershell
aws ecr create-repository --repository-name traffic-lab-api --region ap-northeast-2
aws ecr get-login-password --region ap-northeast-2 | docker login --username AWS --password-stdin <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com
docker tag traffic-lab-api:v1 <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api:v1
docker push <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api:v1
```

왜 필요한가:

- EKS는 로컬 Docker 이미지를 직접 볼 수 없다.
- Pod는 ECR 같은 원격 registry에서 이미지를 pull해야 한다.

### 2-4. EKS 연결

이 단계의 목적은 `kubectl` 과 `helm` 이 어느 클러스터에 배포할지 알게 만드는 것이다.

필요 값:

- `EKS_CLUSTER_NAME`: 실제 EKS 클러스터 이름
- `AWS_REGION`: 클러스터가 있는 리전

```powershell
aws eks update-kubeconfig --name <your-eks-cluster> --region ap-northeast-2
kubectl get nodes
kubectl get ns
```

왜 필요한가:

- kubeconfig가 맞지 않으면 Helm 배포가 다른 클러스터나 로컬 클러스터로 들어갈 수 있다.

## 3. 값을 어디에 넣는지

### 3-1. `helm/traffic-lab/values-eks.yaml`

파일: [helm/traffic-lab/values-eks.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-eks.yaml)

여기에는 EKS 기본 배포값을 넣는다.

중요 필드:

- `namespace.name`
- `image.repository`
- `image.tag`
- `app.version`
- `ingress.*`
- `hpa.*`
- `serviceMonitor.*`

예시:

```yaml
namespace:
  create: true
  name: traffic-lab

image:
  repository: 123456789012.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api
  tag: v1

app:
  version: v1
```

왜 넣는가:

- `image.repository`: 어느 ECR 이미지를 pull할지 결정
- `image.tag`: 어떤 버전을 배포할지 결정
- `app.version`: 앱 응답에 표시할 버전 문자열

주의:

- 수동 배포 때는 `values-eks.yaml` 에 적어도 되고, `--set` 으로 덮어써도 된다.
- GitHub Actions 자동 배포에서는 workflow가 `--set image.repository`, `--set image.tag`, `--set app.version` 으로 덮어쓴다.

### 3-2. `.github/workflows/build-and-deploy.yml`

파일: [.github/workflows/build-and-deploy.yml](C:/Users/DGSO1/k8s_ToyProject/.github/workflows/build-and-deploy.yml)

여기에는 GitHub Actions가 어떤 AWS/EKS로 배포할지 넣는다.

수정해야 할 env:

```yaml
env:
  AWS_REGION: ap-northeast-2
  ECR_REPOSITORY: traffic-lab-api
  EKS_CLUSTER_NAME: your-eks-cluster
  HELM_RELEASE_NAME: traffic-lab
  HELM_CHART_PATH: helm/traffic-lab
  HELM_VALUES_FILE: helm/traffic-lab/values-eks.yaml
  K8S_NAMESPACE: traffic-lab
```

각 값의 의미:

- `AWS_REGION`: ECR, EKS가 있는 리전
- `ECR_REPOSITORY`: push할 ECR repository 이름
- `EKS_CLUSTER_NAME`: `aws eks update-kubeconfig` 에 사용
- `HELM_RELEASE_NAME`: Helm release 이름
- `HELM_CHART_PATH`: 배포할 chart 위치
- `HELM_VALUES_FILE`: 기본 values 파일
- `K8S_NAMESPACE`: 배포 namespace

반드시 바꿔야 하는 값:

- `EKS_CLUSTER_NAME: your-eks-cluster` -> 실제 클러스터 이름

### 3-3. GitHub Secret

이 워크플로는 GitHub OIDC로 AWS role을 assume한다.

필요 secret:

- `AWS_ROLE_TO_ASSUME`

값에는 무엇을 넣나:

- AWS IAM Role ARN

예시:

```text
arn:aws:iam::<aws_account_id>:role/github-actions-ecr-eks-role
```

왜 필요한가:

- GitHub Actions runner가 ECR push와 EKS deploy를 하려면 AWS 권한이 필요하다.
- Access key 대신 OIDC role assume 방식을 쓰는 편이 더 안전하다.

## 4. Helm으로 수동 배포하기

이 단계의 목적은 GitHub Actions 전에 내가 직접 배포 경로가 맞는지 확인하는 것이다.

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab `
  --create-namespace `
  -f helm/traffic-lab/values-eks.yaml `
  --set image.repository=<aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api `
  --set image.tag=v1 `
  --set app.version=v1
```

왜 `--set` 으로 다시 넣는가:

- 배포 시점의 값을 명시적으로 고정하기 쉽다.
- 같은 values 파일을 유지하면서 버전만 바꾸기 쉽다.

배포 후 확인:

```powershell
kubectl get all -n traffic-lab
kubectl get ingress -n traffic-lab
kubectl get hpa -n traffic-lab
kubectl rollout status deployment/traffic-lab-traffic-lab -n traffic-lab
```

정상 상태 기준:

- Pod 2개가 뜬다
- Service와 Ingress가 생성된다
- HPA가 생성된다
- rollout status가 성공한다

## 5. HPA 검증 순서

이 단계의 목적은 CPU 부하에 따라 replica가 늘어나는지 확인하는 것이다.

사전 조건:

- metrics-server 설치
- 앱이 EKS에 정상 배포됨
- ALB 또는 접근 가능한 주소 확보

확인:

```powershell
kubectl get hpa -n traffic-lab
kubectl top pod -n traffic-lab
```

k6 실행:

```powershell
$env:BASE_URL="http://<alb-dns>"
$env:CPU_SECONDS="0.5"
k6 run --summary-export .\results\hpa-summary.json .\k6\hpa-cpu-heavy.js
```

동시에 관찰:

```powershell
kubectl get hpa -n traffic-lab -w
kubectl get pods -n traffic-lab -w
```

왜 이 값이 필요한가:

- `BASE_URL`: k6가 어느 서비스로 요청을 보낼지 알아야 한다.
- `CPU_SECONDS`: 요청 하나당 CPU를 얼마나 태울지 정한다.

정상적으로 보이면:

- CPU 사용률이 올라감
- HPA target을 넘기면 replica 수가 증가
- 부하가 줄면 scale-in

## 6. Rolling Update 검증 순서

이 단계의 목적은 기존 Pod를 한 번에 다 내리지 않고 새 버전으로 교체하는지 확인하는 것이다.

먼저 `v2` 이미지 준비:

```powershell
docker build -t traffic-lab-api:v2 .
docker tag traffic-lab-api:v2 <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api:v2
docker push <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api:v2
```

그 다음 같은 release에 새 버전 주입:

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab `
  -f helm/traffic-lab/values-eks.yaml `
  --set image.repository=<aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api `
  --set image.tag=v2 `
  --set app.version=v2
```

왜 `image.tag` 와 `app.version` 을 같이 바꾸는가:

- `image.tag` 는 실제 컨테이너 버전을 바꿈
- `app.version` 은 응답에서 사람이 버전 전환을 확인하게 해줌

검증:

```powershell
$env:BASE_URL="http://<alb-dns>"
k6 run --summary-export .\results\rollout-summary.json .\k6\rollout-and-rollback.js
kubectl rollout status deployment/traffic-lab-traffic-lab -n traffic-lab
kubectl get pods -n traffic-lab -w
```

여기서 봐야 할 것:

- 새 Pod가 Ready 된 뒤 old Pod가 내려가는지
- 배포 중 5xx가 거의 없는지
- 응답 헤더 `X-App-Version` 이 `v1` 에서 `v2` 로 바뀌는지

## 7. GitHub Actions 자동 배포 연결

이 단계의 목적은 내가 로컬에서 하던 `docker build -> ECR push -> helm upgrade` 를 GitHub push 한 번으로 바꾸는 것이다.

필수 수정:

1. [.github/workflows/build-and-deploy.yml](C:/Users/DGSO1/k8s_ToyProject/.github/workflows/build-and-deploy.yml) 에서 `EKS_CLUSTER_NAME` 수정
2. GitHub repository secret `AWS_ROLE_TO_ASSUME` 추가
3. [helm/traffic-lab/values-eks.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-eks.yaml) 의 repository 값 점검

동작 순서:

1. `main` 브랜치에 push
2. GitHub Actions가 코드 checkout
3. AWS role assume
4. ECR 로그인
5. `GITHUB_SHA` 앞 7자리를 image tag로 생성
6. Docker build/push
7. `aws eks update-kubeconfig`
8. Helm deploy
9. rollout status 확인

왜 commit SHA tag를 쓰는가:

- 어떤 커밋이 어떤 이미지인지 역추적이 쉽다
- `latest` 보다 배포 추적성이 높다

## 8. 추천 운영 방식

가장 안전한 진행 순서는 아래다.

1. 로컬 앱 확인
2. 로컬 Docker 확인
3. 수동 Helm 배포로 EKS 연결 확인
4. HPA 실험
5. Rolling Update 실험
6. 마지막에 GitHub Actions 자동 배포 연결

이 순서가 좋은 이유:

- 앱 문제, 이미지 문제, Kubernetes 문제, AWS 권한 문제를 단계별로 분리할 수 있다.
- 처음부터 CI/CD까지 한 번에 붙이면 어디서 실패했는지 찾기 어렵다.

## 9. 지금 바로 바꿔야 할 값 체크리스트

### 파일에서 바꿀 값

- [helm/traffic-lab/values-eks.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-eks.yaml)
  - `image.repository`
  - 필요하면 `image.tag`
  - 필요하면 `app.version`
- [.github/workflows/build-and-deploy.yml](C:/Users/DGSO1/k8s_ToyProject/.github/workflows/build-and-deploy.yml)
  - `EKS_CLUSTER_NAME`
  - 필요하면 `AWS_REGION`
  - 필요하면 `K8S_NAMESPACE`

### GitHub에 넣을 값

- repository secret `AWS_ROLE_TO_ASSUME`

### 실행 시 넣는 값

- Helm `--set image.repository=...`
- Helm `--set image.tag=v1` 또는 `v2`
- Helm `--set app.version=v1` 또는 `v2`
- k6용 `BASE_URL`

## 10. 관련 파일

- [app/main.py](C:/Users/DGSO1/k8s_ToyProject/app/main.py)
- [Dockerfile](C:/Users/DGSO1/k8s_ToyProject/Dockerfile)
- [helm/traffic-lab/values.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values.yaml)
- [helm/traffic-lab/values-eks.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-eks.yaml)
- [helm/traffic-lab/templates/deployment.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/templates/deployment.yaml)
- [helm/traffic-lab/templates/hpa.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/templates/hpa.yaml)
- [.github/workflows/ci.yml](C:/Users/DGSO1/k8s_ToyProject/.github/workflows/ci.yml)
- [.github/workflows/build-and-deploy.yml](C:/Users/DGSO1/k8s_ToyProject/.github/workflows/build-and-deploy.yml)
- [k6/hpa-cpu-heavy.js](C:/Users/DGSO1/k8s_ToyProject/k6/hpa-cpu-heavy.js)
- [k6/rollout-and-rollback.js](C:/Users/DGSO1/k8s_ToyProject/k6/rollout-and-rollback.js)
