# 처음부터 끝까지 진행 순서 가이드

## 1. 이 문서의 목적

이 문서는 아래 GitHub 저장소를 기준으로, 처음부터 이 프로젝트를 따라하는 전체 순서를 정리한 문서다.

- `https://github.com/0206pdh/k8s-toyproject.git`

범위는 아래를 모두 포함한다.

- git clone
- Python 앱 실행
- Docker 이미지 빌드
- Amazon ECR 업로드
- EKS 준비
- Helm 배포
- HPA 실험
- 무중단 배포 실험
- rollback 실험
- GitHub Actions 자동 배포

이 문서는 전체 순서를 설명하는 메인 가이드다. 실제 진행할 때는 아래 보조 문서를 같이 보는 편이 맞다.

- VM에서 kubeadm 클러스터를 처음 올릴 때: [docs/vm-k8s-bootstrap-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/vm-k8s-bootstrap-guide.md)
- AWS/EKS 사전 준비를 할 때: [docs/eks-bootstrap-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/eks-bootstrap-guide.md)

전체 구조를 먼저 보고 싶다면 아래 문서를 먼저 읽는 것이 좋다.

- [docs/architecture-and-usage-flow.md](C:/Users/DGSO1/k8s_ToyProject/docs/architecture-and-usage-flow.md)

## 2. 최종 목표

이 프로젝트의 최종 목표는 아래 한 문장으로 정리할 수 있다.

> 직접 만든 `traffic-lab-api` 이미지를 ECR에 올리고, Helm을 통해 EKS에 배포한 뒤, HPA와 무중단 배포와 rollback을 정량적으로 검증한다.

## 3. 사전 준비

주의:

- 이 문서의 명령 예시는 기본적으로 PowerShell 기준이다.
- Ubuntu VM이나 일반 Linux 셸에서는 줄바꿈 문자를 `` ` `` 대신 `\` 로 바꿔야 한다.
- VM에서 시작해 EKS까지 가는 경우 보통 `앱 단독 확인 -> VM Kubernetes 검증 -> ECR/EKS 배포` 순서로 진행한다.

아래 도구가 로컬 PC에 설치되어 있어야 한다.

- Git
- Python 3.12 이상
- Docker Desktop
- AWS CLI
- kubectl
- Helm

버전 확인:

```powershell
git --version
python --version
docker --version
aws --version
kubectl version --client
helm version
```

## 4. 저장소 clone

Linux/bash 예시:

```bash
cd ~
git clone https://github.com/0206pdh/k8s-toyproject.git
cd ~/k8s-toyproject
ls
```

원하는 작업 폴더로 이동:

```powershell
cd C:\Users\DGSO1
```

저장소 clone:

```powershell
git clone https://github.com/0206pdh/k8s-toyproject.git
```

프로젝트 폴더로 이동:

```powershell
cd C:\Users\DGSO1\k8s-toyproject
```

파일 확인:

```powershell
Get-ChildItem
```

## 5. Python 가상환경 생성 및 앱 실행

가상환경 생성:

```powershell
python -m venv venv
```

가상환경 활성화:

```powershell
venv\Scripts\Activate.ps1
```

패키지 설치:

```powershell
pip install -r app/requirements.txt
```

앱 실행:

```powershell
uvicorn app.main:app --host 0.0.0.0 --port 8080
```

다른 터미널에서 테스트:

```powershell
curl http://localhost:8080/healthz
curl http://localhost:8080/ready
curl http://localhost:8080/api/hello
curl "http://localhost:8080/api/cpu-heavy?seconds=0.5"
curl "http://localhost:8080/api/sleep?ms=300"
curl http://localhost:8080/metrics
```

## 6. Docker 이미지 빌드와 실행

Linux/bash 예시:

```bash
docker build -t traffic-lab-api:v1 .
docker run --rm -p 8080:8080 \
  -e APP_VERSION=v1 \
  -e APP_STARTUP_DELAY_SECONDS=5 \
  -e APP_SHUTDOWN_DRAIN_SECONDS=10 \
  traffic-lab-api:v1
```

이미지 빌드:

```powershell
docker build -t traffic-lab-api:v1 .
```

컨테이너 실행:

```powershell
docker run --rm -p 8080:8080 `
  -e APP_VERSION=v1 `
  -e APP_STARTUP_DELAY_SECONDS=5 `
  -e APP_SHUTDOWN_DRAIN_SECONDS=10 `
  traffic-lab-api:v1
```

컨테이너 상태 확인:

```powershell
docker ps
```

로그 확인:

```powershell
docker logs <container_id>
```

## 7. AWS CLI 설정

AWS 자격 설정:

```powershell
aws configure
```

입력 예시:

- AWS Access Key ID
- AWS Secret Access Key
- Default region name: `ap-northeast-2`
- Default output format: `json`

현재 계정 확인:

```powershell
aws sts get-caller-identity
```

## 8. ECR 리포지토리 준비

ECR 리포지토리 생성:

```powershell
aws ecr create-repository --repository-name traffic-lab-api --region ap-northeast-2
```

ECR 로그인:

```powershell
aws ecr get-login-password --region ap-northeast-2 | docker login --username AWS --password-stdin <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com
```

이미지 태그 변경:

```powershell
docker tag traffic-lab-api:v1 <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api:v1
```

이미지 push:

```powershell
docker push <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api:v1
```

업로드 확인:

```powershell
aws ecr list-images --repository-name traffic-lab-api --region ap-northeast-2
```

## 9. EKS 클러스터 준비

여기서는 이미 EKS 클러스터가 있다고 가정한다. 없다면 `eksctl` 또는 Terraform으로 먼저 생성해야 한다.

직접 만드는 절차는 [docs/eks-bootstrap-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/eks-bootstrap-guide.md)를 본다.

클러스터 연결:

```powershell
aws eks update-kubeconfig --name <your-eks-cluster> --region ap-northeast-2
```

노드 확인:

```powershell
kubectl get nodes
```

네임스페이스 확인:

```powershell
kubectl get ns
```

## 10. Metrics Server 설치 확인

HPA를 쓰려면 Metrics Server가 필요하다.

확인:

```powershell
kubectl get deployment metrics-server -n kube-system
```

Pod CPU 확인:

```powershell
kubectl top pod -A
```

## 11. Prometheus / Grafana 준비

`kube-prometheus-stack`을 사용할 경우 예시:

```powershell
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install kube-prometheus-stack prometheus-community/kube-prometheus-stack `
  --namespace monitoring `
  --create-namespace
```

확인:

```powershell
kubectl get pods -n monitoring
```

## 12. Helm chart 배포 준비

현재 프로젝트에는 Helm chart가 이미 포함되어 있다.

- `helm/traffic-lab`
- `helm/traffic-lab/values-dev.yaml`
- `helm/traffic-lab/values-eks.yaml`

EKS용 values 파일에서 아래 항목을 실제 값으로 수정한다.

- `image.repository`

파일:

- `helm/traffic-lab/values-eks.yaml`

예시 값:

```yaml
image:
  repository: 123456789012.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api
  tag: latest
```

## 13. EKS에 앱 배포

Helm 배포:

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab `
  --create-namespace `
  -f helm/traffic-lab/values-eks.yaml `
  --set image.repository=<aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api `
  --set image.tag=v1 `
  --set app.version=v1
```

리소스 확인:

```powershell
kubectl get all -n traffic-lab
kubectl get ingress -n traffic-lab
kubectl get hpa -n traffic-lab
```

롤아웃 상태 확인:

```powershell
kubectl rollout status deployment/traffic-lab-traffic-lab -n traffic-lab
```

## 14. ALB 주소 확인

Ingress 주소 확인:

```powershell
kubectl get ingress -n traffic-lab
```

ALB DNS 이름이 생성되면 테스트:

```powershell
curl http://<alb-dns>/healthz
curl http://<alb-dns>/ready
curl http://<alb-dns>/api/hello
```

## 15. k6 설치 및 준비

설치 예시:

```powershell
winget install k6.k6
```

설치 확인:

```powershell
k6 version
```

결과 저장 폴더 생성:

```powershell
New-Item -ItemType Directory -Force results
```

추천 k6 스크립트:

- `k6/baseline-hello.js`
- `k6/sleep-latency.js`
- `k6/hpa-cpu-heavy.js`
- `k6/hpa-spike-cpu-heavy.js`
- `k6/rollout-and-rollback.js`

자세한 가이드:

- [docs/k6-load-test-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/k6-load-test-guide.md)

## 16. HPA 실험

부하를 주기 전에 HPA 상태 확인:

```powershell
kubectl get hpa -n traffic-lab -w
```

`hpa-cpu-heavy.js` 실행:

```powershell
$env:BASE_URL="http://<alb-dns>"
$env:CPU_SECONDS="0.5"
k6 run --summary-export .\results\hpa-summary.json .\k6\hpa-cpu-heavy.js
```

확인 항목:

- replica 수 증가 여부
- CPU 사용률
- 응답 지연 변화
- error rate

## 16-1. spike 취약점과 보완 실험

HPA를 더 설득력 있게 보여주려면 sustained load만 보지 말고 순간 spike와 mitigation을 같이 비교한다.

baseline profile 배포:

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab `
  -f helm/traffic-lab/values-eks.yaml `
  -f helm/traffic-lab/values-spike-baseline.yaml `
  --set image.repository=<aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api `
  --set image.tag=v1 `
  --set app.version=v1
```

spike 시나리오 실행:

```powershell
$env:BASE_URL="http://<alb-dns>"
$env:CPU_SECONDS="0.5"
k6 run --summary-export .\results\hpa-spike-baseline-summary.json .\k6\hpa-spike-cpu-heavy.js
```

mitigation profile 배포:

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab `
  -f helm/traffic-lab/values-eks.yaml `
  -f helm/traffic-lab/values-spike-mitigated.yaml `
  --set image.repository=<aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api `
  --set image.tag=v1 `
  --set app.version=v1
```

같은 spike 시나리오 재실행:

```powershell
$env:BASE_URL="http://<alb-dns>"
$env:CPU_SECONDS="0.5"
k6 run --summary-export .\results\hpa-spike-mitigated-summary.json .\k6\hpa-spike-cpu-heavy.js
```

비교 포인트:

- spike 시작 후 30초간 `p95`, `p99`
- `http_req_failed`
- desired replicas 증가 시점
- Ready pod 증가 완료 시점

## 17. 무중단 배포 실험

새 이미지 태그를 준비한다.

예시:

```powershell
docker build -t traffic-lab-api:v2 .
docker tag traffic-lab-api:v2 <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api:v2
docker push <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api:v2
```

새 버전 배포:

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab `
  -f helm/traffic-lab/values-eks.yaml `
  --set image.repository=<aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api `
  --set image.tag=v2 `
  --set app.version=v2
```

지속 부하를 유지한 상태에서 아래 확인:

```powershell
$env:BASE_URL="http://<alb-dns>"
k6 run --summary-export .\results\rollout-summary.json .\k6\rollout-and-rollback.js
kubectl rollout status deployment/traffic-lab-traffic-lab -n traffic-lab
kubectl get pods -n traffic-lab -w
```

확인 포인트:

- 새 Pod readiness 통과 후 old Pod 종료 여부
- 배포 중 5xx 최소화 여부
- 응답 헤더 `X-App-Version`이 `v1`에서 `v2`로 전환되는지

## 18. 롤백 실험

문제가 있는 버전 `v3-broken`을 올린다.

이미지 빌드와 push:

```powershell
docker build -t traffic-lab-api:v3-broken .
docker tag traffic-lab-api:v3-broken <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api:v3-broken
docker push <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api:v3-broken
```

배포:

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab `
  -f helm/traffic-lab/values-eks.yaml `
  --set image.repository=<aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api `
  --set image.tag=v3-broken `
  --set app.version=v3-broken
```

문제 확인 후 rollback:

```powershell
helm history traffic-lab -n traffic-lab
helm rollback traffic-lab 1 -n traffic-lab
```

복구 확인:

```powershell
kubectl rollout status deployment/traffic-lab-traffic-lab -n traffic-lab
curl http://<alb-dns>/ready
```

부하를 유지하면서 rollback을 보고 싶다면 아래를 먼저 실행한다.

```powershell
$env:BASE_URL="http://<alb-dns>"
k6 run --summary-export .\results\rollback-summary.json .\k6\rollout-and-rollback.js
```

## 19. GitHub Actions 자동 배포 설정

현재 워크플로우 파일:

- `.github/workflows/build-and-deploy.yml`

수정해야 할 값:

- `EKS_CLUSTER_NAME`
- `AWS_REGION`
- 필요 시 `K8S_NAMESPACE`

GitHub Secret 추가:

- `AWS_ROLE_TO_ASSUME`

이 값은 GitHub OIDC에서 assume할 AWS IAM Role ARN이다.

예시:

```text
arn:aws:iam::<aws_account_id>:role/github-actions-ecr-eks-role
```

## 20. GitHub Actions 배포 흐름

코드를 수정한 뒤 아래 순서로 반영한다.

변경 확인:

```powershell
git status
```

파일 추가:

```powershell
git add .
```

커밋:

```powershell
git commit -m "feat: add traffic-lab app and helm deployment"
```

원격으로 push:

```powershell
git push origin main
```

그러면 GitHub Actions가 자동으로 아래를 수행한다.

1. Docker build
2. ECR push
3. EKS kubeconfig 갱신
4. Helm deploy
5. rollout status 확인

## 21. 로컬에서 VM 환경에 배포하는 방법

VM에 Kubernetes가 아직 없다면 먼저 [docs/vm-k8s-bootstrap-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/vm-k8s-bootstrap-guide.md)를 따라 kubeadm, ingress-nginx, metrics-server를 준비해야 한다.

VM이나 온프레미스 Kubernetes에서는 `values-dev.yaml`을 사용한다.

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab-dev `
  --create-namespace `
  -f helm/traffic-lab/values-dev.yaml
```

확인:

```powershell
kubectl get all -n traffic-lab-dev
kubectl get hpa -n traffic-lab-dev
```

## 22. 실험 결과로 반드시 남길 것

- HPA scale-out 시작 시점
- HPA scale-out 완료 시점
- scale-in 시간
- p95 latency
- p99 latency
- error rate
- 배포 중 5xx 비율
- readiness 통과 시간
- rollback 소요 시간

## 23. 트러블슈팅 체크리스트

### HPA가 안 늘어날 때

```powershell
kubectl top pod -n traffic-lab
kubectl describe hpa -n traffic-lab
```

### Ingress가 안 붙을 때

```powershell
kubectl describe ingress traffic-lab-traffic-lab -n traffic-lab
kubectl get pods -n kube-system
```

### Prometheus 수집이 안 될 때

```powershell
kubectl get servicemonitor -n traffic-lab
kubectl describe servicemonitor traffic-lab-traffic-lab -n traffic-lab
```

### rollout이 오래 걸릴 때

```powershell
kubectl get pods -n traffic-lab
kubectl describe pod <pod-name> -n traffic-lab
kubectl logs <pod-name> -n traffic-lab
```

## 24. 가장 추천하는 실제 진행 순서

1. 저장소 clone
2. 로컬 Python 실행
3. Docker 빌드
4. ECR push
5. EKS 연결
6. Helm 배포
7. HPA 검증
8. Prometheus/Grafana 연결
9. k6 baseline 측정
10. HPA 검증
11. rolling update 검증
12. rollback 검증
13. GitHub Actions 자동화
14. 최종 결과 정리

## 25. 관련 파일

- [app/main.py](C:/Users/DGSO1/k8s_ToyProject/app/main.py)
- [Dockerfile](C:/Users/DGSO1/k8s_ToyProject/Dockerfile)
- [helm/traffic-lab/values-eks.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-eks.yaml)
- [helm/traffic-lab/values-dev.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-dev.yaml)
- [k6/baseline-hello.js](C:/Users/DGSO1/k8s_ToyProject/k6/baseline-hello.js)
- [k6/hpa-cpu-heavy.js](C:/Users/DGSO1/k8s_ToyProject/k6/hpa-cpu-heavy.js)
- [k6/rollout-and-rollback.js](C:/Users/DGSO1/k8s_ToyProject/k6/rollout-and-rollback.js)
- [k6/sleep-latency.js](C:/Users/DGSO1/k8s_ToyProject/k6/sleep-latency.js)
- [docs/application-implementation-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/application-implementation-guide.md)
- [docs/architecture-and-usage-flow.md](C:/Users/DGSO1/k8s_ToyProject/docs/architecture-and-usage-flow.md)
- [docs/helm-and-cicd-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/helm-and-cicd-guide.md)
- [docs/k6-load-test-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/k6-load-test-guide.md)
- [docs/grafana-dashboard-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/grafana-dashboard-guide.md)
- [docs/grafana-dashboard-import-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/grafana-dashboard-import-guide.md)
- [results/experiment-report-template.md](C:/Users/DGSO1/k8s_ToyProject/results/experiment-report-template.md)
