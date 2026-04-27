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

여기부터는 실제 EKS 배포 구간이다. 이 단계의 목표는 아래 셋이다.

- EKS에 `kubectl`로 붙을 수 있어야 한다.
- EKS 노드가 Ready 상태여야 한다.
- 이후 ALB, HPA, Prometheus/Grafana를 올릴 수 있는 최소 준비가 되어 있어야 한다.

여기서는 이미 EKS 클러스터가 있다고 가정한다. 아직 없으면 [docs/eks-bootstrap-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/eks-bootstrap-guide.md)를 먼저 따라 클러스터와 node group, OIDC, ALB Controller까지 준비한다.

먼저 클러스터 목록을 본다.

```powershell
aws eks list-clusters --region ap-northeast-2
```

목표 클러스터가 보이면 `kubeconfig`를 갱신한다.

```powershell
aws eks update-kubeconfig --name <your-eks-cluster> --region ap-northeast-2
```

그 다음 실제로 붙었는지 확인한다.

```powershell
kubectl config current-context
kubectl get nodes -o wide
kubectl get ns
```

여기서 봐야 하는 것:

- context가 기대한 EKS 클러스터 이름인지
- 노드가 `Ready` 상태인지
- 노드 수가 2개 이상인지
- `traffic-lab` 네임스페이스가 없어도 괜찮은지

만약 `aws eks update-kubeconfig`는 되는데 `kubectl get nodes`가 안 되면, IAM 권한이 아니라 EKS 클러스터 내부 RBAC 또는 access entry 문제일 수 있다.

추가 점검:

```powershell
kubectl get pods -A
kubectl get svc -A
```

이 단계에서 kube-system 쪽 Pod가 전반적으로 정상이어야 이후 배포 문제를 앱 문제와 분리할 수 있다.

## 10. Metrics Server 설치 확인

HPA는 CPU metric을 읽어야 동작한다. 이 프로젝트의 HPA는 `cpu` 기반이므로 `metrics-server`가 없으면 scale-out 검증 자체가 성립하지 않는다.

먼저 존재 여부를 본다.

```powershell
kubectl get deployment metrics-server -n kube-system
kubectl get pods -n kube-system -l k8s-app=metrics-server
```

없으면 설치한다.

```powershell
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
kubectl rollout status deployment/metrics-server -n kube-system --timeout=300s
```

설치 후 실제 metric이 나오는지 본다.

```powershell
kubectl top node
kubectl top pod -A
```

정상 기준:

- `kubectl top node`가 숫자를 반환한다.
- `kubectl top pod -A`가 비어 있지 않다.
- 이후 앱 배포 후 `kubectl top pod -n traffic-lab`에서 CPU 사용률이 보여야 한다.

이 단계에서 `top`이 안 되면 HPA를 먼저 의심하지 말고 metrics-server부터 해결해야 한다.

## 11. Prometheus / Grafana 준비

이 프로젝트는 HPA만 보는 것이 아니라, latency, error rate, replica 수, rollout 시점까지 함께 봐야 한다. 그래서 `kube-prometheus-stack`을 먼저 올려두는 편이 맞다.

설치:

```powershell
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install kube-prometheus-stack prometheus-community/kube-prometheus-stack `
  --namespace monitoring `
  --create-namespace `
  --wait --timeout 10m
```

설치 후 확인:

```powershell
kubectl get pods -n monitoring
kubectl get svc -n monitoring
kubectl get servicemonitors -A
```

여기서 기대하는 것:

- `prometheus`, `grafana`, `alertmanager`, `node-exporter`, `kube-state-metrics` 관련 Pod가 `Running`
- `monitoring` 네임스페이스가 생성됨
- Grafana와 Prometheus Service가 존재함

이 프로젝트 chart는 `ServiceMonitor`를 생성할 수 있는데, `values-eks.yaml`에서 아래 라벨을 전제로 한다.

```yaml
serviceMonitor:
  enabled: true
  labels:
    release: kube-prometheus-stack
```

즉 Prometheus Operator가 `release=kube-prometheus-stack` 라벨이 붙은 ServiceMonitor를 감시한다는 전제가 있다. values를 바꾸면 이 라벨도 함께 맞춰야 한다.

Grafana 접속 예시:

```powershell
kubectl port-forward svc/kube-prometheus-stack-grafana -n monitoring 3000:80
```

Prometheus 접속 예시:

```powershell
kubectl port-forward svc/kube-prometheus-stack-prometheus -n monitoring 9090:9090
```

이 단계에서 바로 할 점검:

- Prometheus UI에서 target이 보이는지
- Grafana에 Prometheus datasource가 기본 생성되었는지
- 나중에 `traffic-lab` 배포 후 `traffic_lab_*` 메트릭이 들어올 수 있는 상태인지

## 12. Helm chart 배포 준비

현재 프로젝트에는 Helm chart가 이미 포함되어 있다.

- `helm/traffic-lab`
- `helm/traffic-lab/values-dev.yaml`
- `helm/traffic-lab/values-eks.yaml`

EKS용 배포 전에 아래 항목을 이해하고 확인해야 한다.

`values-eks.yaml` 핵심:

- `image.repository`
  - ECR 주소
- `replicaCount`
  - 최초 replica 수
- `ingress.enabled: true`
  - ALB ingress 생성 여부
- `ingress.className: alb`
  - AWS Load Balancer Controller 사용
- `hpa.minReplicas`, `maxReplicas`, `targetCPUUtilizationPercentage`
  - HPA 정책
- `serviceMonitor.enabled: true`
  - Prometheus 수집 연결

파일:

- [helm/traffic-lab/values-eks.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-eks.yaml)

예시 값:

```yaml
image:
  repository: 123456789012.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api
  tag: latest

ingress:
  enabled: true
  className: alb

hpa:
  enabled: true
  minReplicas: 2
  maxReplicas: 6
  targetCPUUtilizationPercentage: 70

serviceMonitor:
  enabled: true
  labels:
    release: kube-prometheus-stack
```

배포 전에 미리 렌더링해서 보는 것도 좋다.

```powershell
helm template traffic-lab helm/traffic-lab `
  -f helm/traffic-lab/values-eks.yaml `
  --set image.repository=<aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api `
  --set image.tag=v1 `
  --set app.version=v1
```

여기서 확인할 것:

- Deployment가 생성되는지
- Ingress class가 `alb`인지
- HPA가 같이 생성되는지
- ServiceMonitor가 생성되는지

## 13. EKS에 앱 배포

이 단계의 목적은 EKS에 `Deployment`, `Service`, `Ingress`, `HPA`, `ServiceMonitor`를 한 번에 올리고, 앱이 실제로 트래픽을 받을 준비를 끝내는 것이다.

Helm 배포:

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab `
  --create-namespace `
  -f helm/traffic-lab/values-eks.yaml `
  --set image.repository=<aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api `
  --set image.tag=v1 `
  --set app.version=v1 `
  --wait --timeout 10m
```

리소스 확인:

```powershell
kubectl get all -n traffic-lab
kubectl get ingress -n traffic-lab
kubectl get hpa -n traffic-lab
kubectl get servicemonitor -n traffic-lab
```

롤아웃 상태 확인:

```powershell
kubectl rollout status deployment/traffic-lab-traffic-lab -n traffic-lab
```

추가 점검:

```powershell
kubectl describe deployment traffic-lab-traffic-lab -n traffic-lab
kubectl describe svc traffic-lab-traffic-lab -n traffic-lab
kubectl describe ingress traffic-lab-traffic-lab -n traffic-lab
kubectl describe hpa traffic-lab-traffic-lab -n traffic-lab
kubectl get pods -n traffic-lab -o wide
```

이 단계에서 봐야 하는 것:

- Pod가 `2/2` 또는 설정한 replica 수만큼 `Running`
- `Service` 타입이 `ClusterIP`
- `Ingress`가 생성됨
- `HPA`가 `TARGETS` 컬럼을 보여줄 준비가 되어 있음
- `ServiceMonitor`가 `traffic-lab` 네임스페이스에 생성됨

만약 `--wait`에서 오래 멈추면 보통 아래 중 하나다.

- 이미지 pull 문제
- readiness probe 실패
- namespace/label selector 불일치
- ALB Controller는 떴지만 ingress가 아직 target을 못 잡음

## 14. ALB 주소 확인

ALB는 생성 직후 바로 붙지 않는다. AWS 쪽에서 target group과 listener를 만드는 시간이 필요하다.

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

더 자세히 보면 좋다.

```powershell
kubectl describe ingress traffic-lab-traffic-lab -n traffic-lab
kubectl get endpoints -n traffic-lab
```

정상 기준:

- `ADDRESS`에 `*.elb.amazonaws.com` 주소가 생김
- `/healthz`는 200
- `/ready`는 200
- `/api/hello`는 `version`, `hostname`, `request_id` 반환

Ingress가 안 붙으면 확인 순서:

1. AWS Load Balancer Controller Pod 상태
2. ingress annotation과 className
3. subnets / security group / IAM 문제
4. target group health check가 `/healthz`에서 성공하는지

앱이 Ready인데 ALB만 안 열리면 앱보다 ingress 계층을 먼저 봐야 한다.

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

처음엔 baseline부터 실행해서 서비스가 정상인지 확인한다.

예시:

```powershell
$env:BASE_URL="http://<alb-dns>"
k6 run --summary-export .\results\baseline-summary.json .\k6\baseline-hello.js
```

이 baseline이 깨지면 이후 HPA, spike, rollout 결과 해석이 무의미해진다.

## 16. HPA 실험

이 프로젝트의 HPA 검증은 단순히 replica가 늘어나는지만 보는 것이 아니라, scale-out이 latency와 error rate를 어떻게 바꾸는지까지 보는 것이다.

부하를 주기 전에 HPA 상태 확인:

```powershell
kubectl get hpa -n traffic-lab -w
```

별도 터미널에서 추가 관측:

```powershell
kubectl get pods -n traffic-lab -w
kubectl top pod -n traffic-lab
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

추천 기록 포인트:

- 부하 시작 시각
- HPA desired replica 증가 시각
- 새 Pod Ready 완료 시각
- 최대 replica 도달 시각
- scale-in 시작 시각

Grafana에서 같이 보면 좋은 패널:

- app request rate
- app latency p95/p99
- app error rate
- pod CPU
- HPA desired/current replicas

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

이 실험의 해석 포인트는 아래다.

- baseline에서는 HPA가 늦어서 spike가 끝난 뒤에야 replica가 는다.
- mitigated profile에서는 `minReplicas`, readiness, HPA target 덕분에 같은 spike에서 피해가 줄어든다.
- 즉 spike 대응은 HPA 단독보다 `headroom + faster readiness`가 중요하다는 결론으로 이어진다.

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

같이 보면 좋은 것:

```powershell
kubectl describe deployment traffic-lab-traffic-lab -n traffic-lab
kubectl get rs -n traffic-lab
```

확인 포인트:

- 새 Pod readiness 통과 후 old Pod 종료 여부
- 배포 중 5xx 최소화 여부
- 응답 헤더 `X-App-Version`이 `v1`에서 `v2`로 전환되는지

핵심 해석:

- `maxUnavailable: 0`이 실제로 old Pod를 바로 죽이지 않는지
- `/ready`가 통과하기 전엔 새 Pod에 트래픽이 거의 가지 않는지
- rollout 중 잠깐의 latency spike는 있어도 error rate가 치솟지 않는지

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

추가 점검:

```powershell
kubectl get events -n traffic-lab --sort-by=.metadata.creationTimestamp
kubectl describe deployment traffic-lab-traffic-lab -n traffic-lab
```

핵심은 아래 시간을 남기는 것이다.

- 장애 버전 배포 시각
- 문제 감지 시각
- rollback 실행 시각
- 정상 응답 복귀 시각

이 실험은 “Helm rollback 명령이 있다”를 보여주는 것이 아니라, 실제 복구 시간을 정량화하는 것이 목적이다.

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

추가로 확인할 것:

- GitHub OIDC를 신뢰하는 IAM Role인지
- 그 Role에 ECR push와 EKS deploy 권한이 같이 있는지
- `.github/workflows/build-and-deploy.yml`의 `EKS_CLUSTER_NAME` placeholder가 실제 값으로 바뀌었는지
- `HELM_VALUES_FILE`이 `helm/traffic-lab/values-eks.yaml`인지

권장 확인:

```powershell
Get-Content .github/workflows/build-and-deploy.yml
```

이 워크플로우는 아래 순서로 동작한다.

1. GitHub checkout
2. AWS OIDC role assume
3. ECR login
4. Docker build and push
5. `aws eks update-kubeconfig`
6. `helm upgrade --install`
7. rollout status 확인

즉 수동 배포가 한 번이라도 성공한 뒤에 연결하는 편이 맞다.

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

배포 후 GitHub Actions에서 봐야 하는 것:

- `Login to Amazon ECR` 성공 여부
- `Build and push image` 성공 여부
- `Update kubeconfig` 성공 여부
- `Deploy to EKS with Helm` 성공 여부
- `Verify rollout` 성공 여부

실패 시에는 워크플로우가 `kubectl get all`, `describe deployment`, `get events`를 수집하므로 그 로그를 먼저 본다.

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

즉 전체 순서는 아래 두 구간으로 나눠 생각하는 것이 좋다.

- VM 구간: 앱, Helm, HPA, 실험 구조를 빠르게 검증
- EKS 구간: ALB, ECR, GitHub Actions, 운영형 시연을 검증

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

추가로 남기면 좋은 것:

- baseline p95/p99
- sustained load와 spike load의 차이
- baseline spike와 mitigated spike 비교
- desired replicas와 current replicas 간 시간 차이
- Grafana 스크린샷
- `kubectl top pod` 또는 HPA 이벤트 로그

정량 결과는 표로 남기는 편이 좋다.

예시:

| 실험 | 조건 | p95 | error rate | desired replica 증가 | ready pod 확보 |
|---|---|---:|---:|---:|---:|
| baseline | hello | xxx ms | x.x% | - | - |
| sustained | HPA 2~6 | xxx ms | x.x% | xx초 | xx초 |
| spike | baseline | xxx ms | x.x% | xx초 | xx초 |
| spike | mitigated | xxx ms | x.x% | xx초 | xx초 |
| rollout | v1->v2 | xxx ms | x.x% | - | xx초 |
| rollback | v3-broken->v1 | xxx ms | x.x% | - | xx초 |

## 23. 트러블슈팅 체크리스트

### HPA가 안 늘어날 때

```powershell
kubectl top pod -n traffic-lab
kubectl describe hpa -n traffic-lab
```

같이 볼 것:

- metrics-server 설치 여부
- `resources.requests.cpu`가 잡혀 있는지
- `cpu-heavy` endpoint가 실제로 CPU를 태우는지
- HPA target이 너무 높지 않은지

### Ingress가 안 붙을 때

```powershell
kubectl describe ingress traffic-lab-traffic-lab -n traffic-lab
kubectl get pods -n kube-system
```

같이 볼 것:

- AWS Load Balancer Controller Pod
- subnet tagging
- security group
- IAM/OIDC 설정
- ALB health check path가 `/healthz`인지

### Prometheus 수집이 안 될 때

```powershell
kubectl get servicemonitor -n traffic-lab
kubectl describe servicemonitor traffic-lab-traffic-lab -n traffic-lab
```

같이 볼 것:

- `serviceMonitor.labels.release`
- Prometheus target UI
- namespace filter
- Service selector와 Pod label 일치 여부

### rollout이 오래 걸릴 때

```powershell
kubectl get pods -n traffic-lab
kubectl describe pod <pod-name> -n traffic-lab
kubectl logs <pod-name> -n traffic-lab
```

같이 볼 것:

- readinessProbe
- startup delay
- preStop
- terminationGracePeriodSeconds
- image pull 속도

추가 참고:

- [docs/troubleshooting-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/troubleshooting-guide.md)

## 24. 가장 추천하는 실제 진행 순서

1. 저장소 clone
2. 로컬 Python 실행
3. Docker 빌드와 단독 실행
4. VM 또는 로컬 Kubernetes에서 Helm 구조 검증
5. ECR push
6. EKS 연결
7. metrics-server 확인
8. Prometheus/Grafana 설치
9. Helm 배포
10. ALB 접근 확인
11. k6 baseline 측정
12. HPA sustained load 검증
13. spike 취약점과 mitigation 비교
14. rolling update 검증
15. rollback 검증
16. GitHub Actions 자동화
17. 최종 결과 정리

이 순서가 좋은 이유:

- 가장 싼 환경에서 먼저 앱과 YAML 문제를 잡는다.
- 클라우드 비용을 쓰기 전에 HPA와 endpoint 구조를 검증한다.
- EKS에서는 ALB, ECR, GitHub Actions 같은 클라우드 전용 요소에 집중한다.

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
