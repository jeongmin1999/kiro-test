# 🎓 초보자를 위한 HPA vs KEDA 비교 가이드

> **이 문서는 Kubernetes를 처음 접하는 개발자를 위한 단계별 실행 가이드입니다.**

## 📚 목차
1. [시작하기 전에](#시작하기-전에)
2. [필요한 도구 설치](#필요한-도구-설치)
3. [프로젝트 이해하기](#프로젝트-이해하기)
4. [단계별 실행 가이드](#단계별-실행-가이드)
5. [비교 분석 방법](#비교-분석-방법)
6. [자주 묻는 질문](#자주-묻는-질문)

---

## 시작하기 전에

### 이 프로젝트가 하는 일

이 프로젝트는 Kubernetes에서 **자동으로 서버를 늘리고 줄이는 두 가지 방법(HPA vs KEDA)**을 비교합니다.

**예시:**
- 사용자가 갑자기 많아지면 → 서버를 자동으로 늘림 (Scale Up)
- 사용자가 줄어들면 → 서버를 자동으로 줄임 (Scale Down)

**HPA**: Kubernetes에 기본으로 들어있는 방법 (CPU/메모리 기준)  
**KEDA**: 더 똑똑한 방법 (요청 수, 메시지 큐 등 다양한 기준)

---

## 필요한 도구 설치 (Ubuntu Linux + AWS EKS)

### 1. AWS CLI 설치

```bash
# AWS CLI v2 설치
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip
sudo ./aws/install

# 설치 확인
aws --version
```

**AWS 자격증명 설정:**
```bash
# AWS 계정 설정 (Access Key, Secret Key 필요)
aws configure

# 입력 항목:
# AWS Access Key ID: [여기에 입력]
# AWS Secret Access Key: [여기에 입력]
# Default region name: ap-northeast-2  (서울 리전)
# Default output format: json

# 설정 확인
aws sts get-caller-identity
```

### 2. kubectl 설치 (Kubernetes CLI)

```bash
# kubectl 최신 버전 다운로드
curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"

# 실행 권한 부여
chmod +x kubectl

# 시스템 경로로 이동
sudo mv kubectl /usr/local/bin/

# 설치 확인
kubectl version --client
```

### 3. eksctl 설치 (EKS 클러스터 관리 도구)

```bash
# eksctl 다운로드
curl --silent --location "https://github.com/weaveworks/eksctl/releases/latest/download/eksctl_$(uname -s)_amd64.tar.gz" | tar xz -C /tmp

# 시스템 경로로 이동
sudo mv /tmp/eksctl /usr/local/bin

# 설치 확인
eksctl version
```

### 4. Helm 설치 (Kubernetes 패키지 관리자)

```bash
# Helm 설치 스크립트 다운로드 및 실행
curl https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash

# 설치 확인
helm version
```

### 5. K6 설치 (부하 테스트 도구)

```bash
# K6 GPG 키 추가
sudo gpg -k
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69

# K6 저장소 추가
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list

# K6 설치
sudo apt-get update
sudo apt-get install k6

# 설치 확인
k6 version
```

### 6. Docker 설치 (이미지 빌드용)

```bash
# Docker 설치
sudo apt-get update
sudo apt-get install -y docker.io

# Docker 서비스 시작
sudo systemctl start docker
sudo systemctl enable docker

# 현재 사용자를 docker 그룹에 추가 (sudo 없이 사용)
sudo usermod -aG docker $USER

# 로그아웃 후 다시 로그인하거나 다음 명령어 실행
newgrp docker

# 설치 확인
docker --version
docker ps
```

### 7. Git 설치 (이미 설치되어 있을 수 있음)

```bash
sudo apt-get install -y git
git --version
```

---

## 프로젝트 이해하기

### 프로젝트 구조 (중요한 파일만)

```
traffic-lab/
├── app/
│   └── main.py                    # 테스트용 API 서버 (Python)
│
├── helm/traffic-lab/              # Kubernetes 설정 파일들
│   ├── values.yaml                # HPA 설정 (기본)
│   ├── values-keda-cpu.yaml       # KEDA CPU 설정
│   └── values-keda-prometheus.yaml # KEDA 고급 설정
│
├── k6/                            # 부하 테스트 스크립트
│   ├── hpa-cpu-heavy.js           # HPA 테스트
│   └── keda-cpu-comparison.js     # KEDA 테스트
│
└── grafana/dashboards/            # 모니터링 대시보드
    └── keda-scaling-comparison.json
```

### 주요 개념 설명

| 용어 | 설명 | 예시 |
|------|------|------|
| **Pod** | 컨테이너를 담는 가장 작은 단위 | 서버 1대 = Pod 1개 |
| **Deployment** | Pod를 관리하는 설정 | "서버 3대 유지해줘" |
| **HPA** | CPU/메모리 기준 자동 스케일링 | CPU 70% 넘으면 서버 추가 |
| **KEDA** | 다양한 기준으로 자동 스케일링 | 요청 10개/초 넘으면 서버 추가 |
| **Helm** | Kubernetes 설정 패키지 관리자 | npm, pip 같은 것 |
| **K6** | 부하 테스트 도구 | 가짜 사용자 만들어서 서버 테스트 |

---

## 단계별 실행 가이드

### 🚀 Step 0: EKS 클러스터 생성

#### 0-1. EKS 클러스터 생성 (약 15-20분 소요)

```bash
# EKS 클러스터 생성 (t3.medium 노드 2개)
eksctl create cluster \
  --name traffic-lab-cluster \
  --region ap-northeast-2 \
  --nodegroup-name standard-workers \
  --node-type t3.medium \
  --nodes 2 \
  --nodes-min 2 \
  --nodes-max 4 \
  --managed

# 생성 확인 (15-20분 대기)
# "EKS cluster "traffic-lab-cluster" in "ap-northeast-2" region is ready" 메시지 확인
```

**비용 참고:**
- t3.medium: 시간당 약 $0.0416 (약 50원)
- 2개 노드 × 1시간 = 약 100원
- **테스트 후 반드시 삭제하세요!**

#### 0-2. kubectl 설정 확인

```bash
# kubeconfig 자동 설정 확인
kubectl get nodes

# 예상 출력:
# NAME                                               STATUS   ROLES    AGE   VERSION
# ip-192-168-xx-xx.ap-northeast-2.compute.internal   Ready    <none>   5m    v1.28.x
# ip-192-168-xx-xx.ap-northeast-2.compute.internal   Ready    <none>   5m    v1.28.x
```

#### 0-3. AWS Load Balancer Controller 설치 (선택사항)

```bash
# IAM OIDC Provider 생성
eksctl utils associate-iam-oidc-provider \
  --region ap-northeast-2 \
  --cluster traffic-lab-cluster \
  --approve

# IAM Policy 다운로드
curl -o iam_policy.json https://raw.githubusercontent.com/kubernetes-sigs/aws-load-balancer-controller/v2.7.0/docs/install/iam_policy.json

# IAM Policy 생성
aws iam create-policy \
  --policy-name AWSLoadBalancerControllerIAMPolicy \
  --policy-document file://iam_policy.json

# ServiceAccount 생성
eksctl create iamserviceaccount \
  --cluster=traffic-lab-cluster \
  --namespace=kube-system \
  --name=aws-load-balancer-controller \
  --attach-policy-arn=arn:aws:iam::$(aws sts get-caller-identity --query Account --output text):policy/AWSLoadBalancerControllerIAMPolicy \
  --override-existing-serviceaccounts \
  --region ap-northeast-2 \
  --approve

# Helm으로 AWS Load Balancer Controller 설치
helm repo add eks https://aws.github.io/eks-charts
helm repo update

helm install aws-load-balancer-controller eks/aws-load-balancer-controller \
  -n kube-system \
  --set clusterName=traffic-lab-cluster \
  --set serviceAccount.create=false \
  --set serviceAccount.name=aws-load-balancer-controller

# 설치 확인
kubectl get deployment -n kube-system aws-load-balancer-controller
```

---

### 🚀 Step 1: 프로젝트 준비 및 Docker 이미지 빌드

#### 1-1. 프로젝트 클론 (또는 이동)

```bash
# 프로젝트 폴더로 이동
cd /path/to/traffic-lab

# 또는 Git에서 클론
# git clone <your-repo-url>
# cd traffic-lab
```

#### 1-2. ECR (Elastic Container Registry) 생성

```bash
# ECR 저장소 생성
aws ecr create-repository \
  --repository-name traffic-lab-api \
  --region ap-northeast-2

# ECR 로그인
aws ecr get-login-password --region ap-northeast-2 | \
  docker login --username AWS --password-stdin \
  $(aws sts get-caller-identity --query Account --output text).dkr.ecr.ap-northeast-2.amazonaws.com
```

#### 1-3. Docker 이미지 빌드 및 푸시

```bash
# ECR 주소 환경변수 설정
export AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
export ECR_REGISTRY="${AWS_ACCOUNT_ID}.dkr.ecr.ap-northeast-2.amazonaws.com"

# Docker 이미지 빌드
docker build -t traffic-lab-api:latest ./app

# ECR 태그 추가
docker tag traffic-lab-api:latest ${ECR_REGISTRY}/traffic-lab-api:latest

# ECR에 푸시
docker push ${ECR_REGISTRY}/traffic-lab-api:latest

# 이미지 확인
aws ecr describe-images --repository-name traffic-lab-api --region ap-northeast-2
```

#### 1-4. Helm Values 파일에 ECR 이미지 경로 업데이트

```bash
# values.yaml 파일들 업데이트
export ECR_IMAGE="${ECR_REGISTRY}/traffic-lab-api:latest"

# 모든 values 파일에 이미지 경로 설정
sed -i "s|repository:.*|repository: ${ECR_REGISTRY}/traffic-lab-api|g" helm/traffic-lab/values*.yaml
```

---

### 📊 Step 2: Prometheus & Grafana 설치 (모니터링 도구)

```bash
# Prometheus 설치 (메트릭 수집)
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update

helm install prometheus prometheus-community/kube-prometheus-stack \
  --namespace monitoring \
  --create-namespace \
  --set prometheus.prometheusSpec.serviceMonitorSelectorNilUsesHelmValues=false \
  --set prometheus.prometheusSpec.podMonitorSelectorNilUsesHelmValues=false

# 설치 확인 (모든 Pod가 Running 될 때까지 대기)
kubectl get pods -n monitoring -w
```

**기다리는 시간:** 약 3-5분

**Ctrl+C로 중단하고 다음 명령어:**
```bash
# Grafana 접속 (비밀번호 확인)
kubectl get secret -n monitoring prometheus-grafana -o jsonpath="{.data.admin-password}" | base64 --decode
echo

# Grafana LoadBalancer 서비스로 변경 (외부 접속용)
kubectl patch svc prometheus-grafana -n monitoring -p '{"spec": {"type": "LoadBalancer"}}'

# Grafana 외부 URL 확인 (약 2-3분 소요)
kubectl get svc prometheus-grafana -n monitoring -w
```

**예상 출력:**
```
NAME                 TYPE           CLUSTER-IP      EXTERNAL-IP                                                                    PORT(S)        AGE
prometheus-grafana   LoadBalancer   10.100.xx.xx    xxxxx.ap-northeast-2.elb.amazonaws.com   80:xxxxx/TCP   5m
```

**브라우저에서 접속:** http://[EXTERNAL-IP]
- **ID:** admin
- **PW:** 위에서 출력된 비밀번호

**또는 포트 포워딩 사용 (로컬에서 접속):**
```bash
# SSH 터널링 또는 로컬 머신에서
kubectl port-forward -n monitoring svc/prometheus-grafana 3000:80 --address 0.0.0.0
# 브라우저: http://localhost:3000
```

---

### 🔵 Step 3: HPA 테스트 (베이스라인)

#### 3-1. HPA 배포

```bash
# HPA 모드로 애플리케이션 배포
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values.yaml \
  --namespace traffic-lab \
  --create-namespace

# 배포 확인
kubectl get pods -n traffic-lab
kubectl get hpa -n traffic-lab
```

**예상 출력:**
```
NAME              READY   STATUS    RESTARTS   AGE
traffic-lab-api-xxx   1/1     Running   0          30s
traffic-lab-api-yyy   1/1     Running   0          30s

NAME              REFERENCE                    TARGETS   MINPODS   MAXPODS   REPLICAS
traffic-lab-api   Deployment/traffic-lab-api   15%/70%   2         6         2
```

#### 3-2. 서비스 접속 확인

```bash
# 서비스를 LoadBalancer로 변경 (외부 접속용)
kubectl patch svc traffic-lab-api -n traffic-lab -p '{"spec": {"type": "LoadBalancer"}}'

# 외부 URL 확인 (약 2-3분 소요)
kubectl get svc traffic-lab-api -n traffic-lab -w
```

**예상 출력:**
```
NAME              TYPE           CLUSTER-IP      EXTERNAL-IP                                                                    PORT(S)        AGE
traffic-lab-api   LoadBalancer   10.100.xx.xx    xxxxx.ap-northeast-2.elb.amazonaws.com   80:xxxxx/TCP   2m
```

**Ctrl+C로 중단하고 환경변수 설정:**
```bash
# 외부 URL을 환경변수로 저장
export SERVICE_URL=$(kubectl get svc traffic-lab-api -n traffic-lab -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')
echo "Service URL: http://${SERVICE_URL}"

# API 테스트
curl http://${SERVICE_URL}/
curl http://${SERVICE_URL}/api/hello
curl http://${SERVICE_URL}/api/cpu-heavy?seconds=0.5
```

**정상 응답 예시:**
```json
{
  "message": "hello from traffic-lab-api",
  "version": "v1",
  "hostname": "traffic-lab-api-xxx"
}
```

**또는 포트 포워딩 사용 (로컬 테스트):**
```bash
# 포트 포워딩
kubectl port-forward -n traffic-lab svc/traffic-lab-api 8080:80 --address 0.0.0.0

# 다른 터미널에서 테스트
curl http://localhost:8080/api/hello
```

#### 3-3. HPA 부하 테스트 실행

```bash
# K6 부하 테스트 실행 (LoadBalancer 사용)
k6 run k6/hpa-cpu-heavy.js \
  --env BASE_URL=http://${SERVICE_URL} \
  --env CPU_SECONDS=0.5 \
  --env TEST_NAME=hpa-baseline

# 또는 포트 포워딩 사용 시
# k6 run k6/hpa-cpu-heavy.js \
#   --env BASE_URL=http://localhost:8080 \
#   --env CPU_SECONDS=0.5 \
#   --env TEST_NAME=hpa-baseline
```

**다른 터미널에서 실시간 모니터링:**
```bash
# Pod 수 변화 관찰 (1초마다 갱신)
watch -n 1 'kubectl get hpa,pods -n traffic-lab'
```

**관찰 포인트:**
1. **처음:** Pod 2개로 시작
2. **1-2분 후:** CPU 사용률 증가 → HPA가 감지
3. **2-3분 후:** Pod 3-4개로 증가
4. **부하 최고점:** Pod 5-6개까지 증가
5. **부하 종료 후 5-7분:** 다시 2개로 감소

---

### 🟢 Step 4: KEDA 설치 및 Prometheus 기반 스케일링

> **💡 중요:** HPA 테스트 후 기존 리소스를 삭제할 필요 없습니다!  
> Helm이 자동으로 HPA를 비활성화하고 KEDA ScaledObject를 생성합니다.

#### 4-1. KEDA 설치

```bash
# KEDA Helm 저장소 추가
helm repo add kedacore https://kedacore.github.io/charts
helm repo update

# KEDA 설치 (기존 애플리케이션은 그대로 유지)
helm install keda kedacore/keda \
  --namespace keda \
  --create-namespace \
  --set prometheus.metricServer.enabled=true

# 설치 확인
kubectl get pods -n keda
```

**예상 출력:**
```
NAME                                      READY   STATUS    RESTARTS   AGE
keda-admission-webhooks-xxx               1/1     Running   0          30s
keda-operator-xxx                         1/1     Running   0          30s
keda-operator-metrics-apiserver-xxx       1/1     Running   0          30s
```

#### 4-2. KEDA Prometheus 모드로 전환

**HPA vs KEDA 핵심 차이:**
- **HPA**: CPU/메모리 사용률 기반 (70% 넘으면 스케일 업)
- **KEDA**: 요청률(RPS) 기반 (Pod당 15 RPS 넘으면 스케일 업)

**전환 과정 설명:**
1. Helm이 기존 HPA를 자동으로 삭제
2. KEDA ScaledObject를 생성 (Prometheus 트리거 사용)
3. KEDA가 Prometheus에서 메트릭을 가져와 스케일링 결정
4. Deployment와 Pod는 그대로 유지 (다운타임 없음)

```bash
# HPA → KEDA Prometheus 전환 (한 줄 명령어로 완료!)
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-prometheus.yaml \
  --namespace traffic-lab \
  --set serviceMonitor.enabled=true \
  --set serviceMonitor.labels.release=prometheus

# 전환 확인
echo "=== KEDA ScaledObject 확인 ==="
kubectl get scaledobject -n traffic-lab

echo "=== ScaledObject 상세 정보 (Prometheus 트리거 확인) ==="
kubectl describe scaledobject traffic-lab-api -n traffic-lab | grep -A 15 "Triggers"

echo "=== Pod 상태 확인 (기존 Pod 유지) ==="
kubectl get pods -n traffic-lab
```

**예상 출력:**
```
NAME              SCALETARGETKIND      SCALETARGETNAME   MIN   MAX   TRIGGERS     READY
traffic-lab-api   apps/v1.Deployment   traffic-lab-api   2     10    prometheus   True
```

#### 4-3. Prometheus 쿼리 확인 (선택사항)

```bash
# Prometheus UI 접속
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090 --address 0.0.0.0
```

**브라우저에서 http://localhost:9090 접속 후 쿼리 테스트:**

```promql
# KEDA가 사용하는 쿼리 (Pod당 RPS)
sum(rate(traffic_lab_http_requests_total{namespace="traffic-lab",path=~"/api/.*"}[1m])) / 
count(kube_pod_info{namespace="traffic-lab",pod=~"traffic-lab-api.*"})

# 전체 요청률
sum(rate(traffic_lab_http_requests_total{namespace="traffic-lab"}[1m]))

# Pod 수
count(kube_pod_info{namespace="traffic-lab",pod=~"traffic-lab-api.*"})
```

#### 4-4. KEDA Prometheus 부하 테스트 실행

```bash
# KEDA CPU → KEDA Prometheus 전환 (한 줄 명령어)
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-prometheus.yaml \
  --namespace traffic-lab \
  --set serviceMonitor.enabled=true \
  --set serviceMonitor.labels.release=prometheus

# 확인
echo "=== ScaledObject 트리거 확인 ==="
kubectl get scaledobject -n traffic-lab
kubectl describe scaledobject traffic-lab-api -n traffic-lab | grep -A 10 "Triggers"

echo "=== Pod 상태 확인 ==="
kubectl get pods -n traffic-lab
```

#### 5-2. Prometheus 쿼리 확인

```bash
# Prometheus UI 접속
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090
```

**브라우저에서 http://localhost:9090 접속 후 쿼리 테스트:**

```promql
# 요청률 (RPS) 확인
sum(rate(traffic_lab_http_requests_total{namespace="traffic-lab"}[1m]))

# Pod당 요청률
sum(rate(traffic_lab_http_requests_total{namespace="traffic-lab"}[1m])) / 
count(kube_pod_info{namespace="traffic-lab",pod=~"traffic-lab-api.*"})
```

#### 5-3. KEDA Prometheus 부하 테스트

```bash
# 서비스 URL 확인
export SERVICE_URL=$(kubectl get svc traffic-lab-api -n traffic-lab -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')

# KEDA Prometheus 부하 테스트 실행
k6 run k6/keda-prometheus-scaling.js \
  --env BASE_URL=http://${SERVICE_URL} \
  --env TEST_NAME=keda-prometheus
```

**다른 터미널에서 실시간 모니터링:**
```bash
watch -n 1 'kubectl get scaledobject,hpa,pods -n traffic-lab'
```

**관찰 포인트 (HPA와 비교):**

| 시간 | HPA 동작 | KEDA 동작 | 차이점 |
|------|----------|-----------|--------|
| **0-2분** | CPU 70% 도달 대기 | RPS 15 도달 즉시 반응 | ⚡ KEDA가 더 빠름 |
| **2-5분** | 천천히 스케일 업 | 요청률에 비례해 스케일 업 | 🎯 KEDA가 더 정확 |
| **5-10분** | 최대 6개 Pod | 최대 10개 Pod | 📈 KEDA가 더 공격적 |
| **부하 종료** | 5-7분 후 스케일 다운 | 2-3분 후 스케일 다운 | ⚡ KEDA가 더 빠름 |

**KEDA의 장점:**
- ✅ **요청률 기반**: CPU가 낮아도 요청이 많으면 스케일 업
- ✅ **빠른 반응**: Prometheus 메트릭을 15초마다 체크
- ✅ **정확한 스케일링**: Pod당 15 RPS 기준으로 정확히 계산
- ✅ **빠른 스케일 다운**: 부하 감소 시 2-3분 내 정리

---

## 비교 분석 방법

### 📊 Grafana 대시보드로 비교

#### 1. Grafana 대시보드 임포트

```bash
# Grafana 외부 URL 확인
kubectl get svc prometheus-grafana -n monitoring

# 또는 포트 포워딩 사용
kubectl port-forward -n monitoring svc/prometheus-grafana 3000:80 --address 0.0.0.0
```

**브라우저에서 접속:**
- LoadBalancer 사용: http://[EXTERNAL-IP]
- 포트 포워딩 사용: http://localhost:3000

1. 왼쪽 메뉴 → **Dashboards** → **Import**
2. **Upload JSON file** 클릭
3. `grafana/dashboards/keda-scaling-comparison.json` 파일 선택
4. **Prometheus** 데이터 소스 선택
5. **Import** 클릭

#### 2. 대시보드 주요 패널 설명

| 패널 이름 | 보는 방법 | 비교 포인트 |
|-----------|-----------|-------------|
| **Replica Count Comparison** | HPA vs KEDA Pod 수 비교 | KEDA가 더 빠르게 반응하는지 확인 |
| **CPU Utilization %** | CPU 사용률 | 70% 넘으면 스케일링 시작 |
| **Request Latency Percentiles** | 응답 시간 (p50, p95, p99) | 스케일링 후 응답 시간 개선 확인 |
| **Request Rate** | 초당 요청 수 | 부하 패턴 확인 |
| **Pod Status** | Pod 상태 변화 | Ready vs Pending 확인 |

---

### 📈 비교 체크리스트

테스트를 실행하면서 아래 항목을 기록하세요:

#### HPA 테스트 결과

```
[ ] 시작 Pod 수: _____개
[ ] 최대 Pod 수: _____개
[ ] 스케일 업 시작 시간: _____분 후
[ ] 최대 Pod 도달 시간: _____분 후
[ ] 스케일 다운 시작 시간: _____분 후
[ ] 최종 Pod 수로 복귀: _____분 후
[ ] 평균 응답 시간: _____ms
[ ] P95 응답 시간: _____ms
[ ] 에러율: _____%
[ ] 스케일링 기준: CPU 사용률 70%
```

#### KEDA Prometheus 테스트 결과

```
[ ] 시작 Pod 수: _____개
[ ] 최대 Pod 수: _____개
[ ] 스케일 업 시작 시간: _____분 후
[ ] 최대 Pod 도달 시간: _____분 후
[ ] 스케일 다운 시작 시간: _____분 후
[ ] 최종 Pod 수로 복귀: _____분 후
[ ] 평균 응답 시간: _____ms
[ ] P95 응답 시간: _____ms
[ ] 에러율: _____%
[ ] 스케일링 기준: Pod당 15 RPS
```

---

### 📝 비교 분석 예시

**예상 결과:**

| 항목 | HPA | KEDA Prometheus |
|------|-----|-----------------|
| **스케일 업 속도** | 🐢 느림 (2-3분) | 🚀 빠름 (1분) |
| **최대 Pod 수** | 6개 | 10개 |
| **스케일 다운 속도** | 🐢 느림 (5-7분) | 🐇 빠름 (2-3분) |
| **응답 시간 (p95)** | 2500ms | 1500ms |
| **정확도** | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ |
| **설정 난이도** | ⭐ 쉬움 | ⭐⭐⭐⭐ 어려움 |
| **메트릭 기준** | CPU/메모리 | 요청률(RPS) |

---

## 자주 묻는 질문

### Q1: Pod가 늘어나지 않아요!

**확인 사항:**
```bash
# 1. HPA/ScaledObject 상태 확인
kubectl describe hpa traffic-lab-api -n traffic-lab
kubectl describe scaledobject traffic-lab-api -n traffic-lab

# 2. Metrics Server 확인
kubectl top nodes
kubectl top pods -n traffic-lab

# 3. 로그 확인
kubectl logs -n keda -l app=keda-operator
```

**일반적인 원인:**
- Metrics Server가 설치되지 않음
- CPU 사용률이 임계값(70%)에 도달하지 않음
- 부하 테스트가 너무 약함

---

### Q2: Grafana에서 데이터가 안 보여요!

**확인 사항:**
```bash
# 1. ServiceMonitor 확인
kubectl get servicemonitor -n traffic-lab

# 2. Prometheus Target 확인
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090
# http://localhost:9090/targets 에서 traffic-lab 확인

# 3. 메트릭 직접 쿼리
# Prometheus UI에서:
traffic_lab_http_requests_total
```

**해결 방법:**
```bash
# ServiceMonitor 레이블 확인 및 수정
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-prometheus.yaml \
  --set serviceMonitor.enabled=true \
  --set serviceMonitor.labels.release=prometheus
```

---

### Q3: K6 테스트가 실패해요!

**확인 사항:**
```bash
# 1. 서비스 접속 확인
export SERVICE_URL=$(kubectl get svc traffic-lab-api -n traffic-lab -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')
curl http://${SERVICE_URL}/api/hello

# 2. LoadBalancer 상태 확인
kubectl get svc traffic-lab-api -n traffic-lab
kubectl describe svc traffic-lab-api -n traffic-lab

# 3. Pod 상태 확인
kubectl get pods -n traffic-lab
kubectl logs -n traffic-lab <pod-name>
```

**일반적인 원인:**
- LoadBalancer가 아직 프로비저닝 중 (2-3분 대기)
- SERVICE_URL 환경변수가 설정되지 않음
- 보안 그룹에서 포트가 막혀있음 (AWS 콘솔에서 확인)
- Pod가 아직 준비되지 않음

---

### Q4: 어떤 모드가 제일 좋나요?

**상황별 추천:**

| 상황 | 추천 | 이유 |
|------|------|------|
| **처음 배우는 중** | HPA | 간단하고 이해하기 쉬움 |
| **간단한 웹 서비스** | HPA | CPU/메모리 기준으로 충분 |
| **트래픽 예측 가능** | KEDA CPU | HPA보다 빠른 반응 |
| **트래픽 변동 심함** | KEDA Prometheus | 요청률 기반 정확한 스케일링 |
| **메시지 큐 사용** | KEDA | Kafka, RabbitMQ 등 지원 |
| **비용 절감 중요** | KEDA | Scale to Zero 가능 |

---

### Q5: 테스트 후 정리는 어떻게 하나요?

**⚠️ 중요: AWS 비용 절감을 위해 반드시 리소스를 삭제하세요!**

```bash
# 1. 애플리케이션 삭제
helm uninstall traffic-lab -n traffic-lab
kubectl delete namespace traffic-lab

# 2. KEDA 삭제
helm uninstall keda -n keda
kubectl delete namespace keda

# 3. Prometheus 삭제
helm uninstall prometheus -n monitoring
kubectl delete namespace monitoring

# 4. LoadBalancer 삭제 확인 (중요!)
kubectl get svc --all-namespaces | grep LoadBalancer
# 모든 LoadBalancer 타입 서비스가 삭제되었는지 확인

# 5. EKS 클러스터 삭제 (가장 중요!)
eksctl delete cluster --name traffic-lab-cluster --region ap-northeast-2

# 6. ECR 저장소 삭제
aws ecr delete-repository \
  --repository-name traffic-lab-api \
  --region ap-northeast-2 \
  --force

# 7. IAM Policy 삭제 (AWS Load Balancer Controller 설치했다면)
aws iam delete-policy \
  --policy-arn arn:aws:iam::$(aws sts get-caller-identity --query Account --output text):policy/AWSLoadBalancerControllerIAMPolicy

# 8. 모든 리소스 삭제 확인
aws eks list-clusters --region ap-northeast-2
aws ecr describe-repositories --region ap-northeast-2
```

**비용 확인:**
```bash
# AWS 콘솔에서 확인
# https://console.aws.amazon.com/billing/home
# Cost Explorer에서 EKS, EC2, ELB 비용 확인
```

---

## 🎯 학습 로드맵

### 1단계: 기본 이해 (1-2시간)
- [ ] Docker, Kubernetes 기본 개념 이해
- [ ] HPA가 무엇인지 이해
- [ ] KEDA가 무엇인지 이해

### 2단계: 환경 구축 (2-3시간)
- [ ] AWS CLI 설치 및 자격증명 설정
- [ ] kubectl, eksctl, Helm, K6 설치
- [ ] Docker 설치
- [ ] EKS 클러스터 생성 (15-20분)
- [ ] ECR 저장소 생성 및 이미지 푸시
- [ ] Prometheus, Grafana 설치

### 3단계: HPA 테스트 (1시간)
- [ ] HPA 배포
- [ ] 부하 테스트 실행
- [ ] Grafana로 모니터링
- [ ] 결과 기록

### 4단계: KEDA 테스트 (2시간)
- [ ] KEDA 설치
- [ ] KEDA Prometheus 모드 테스트
- [ ] 결과 비교 (HPA vs KEDA)

### 5단계: 분석 및 발표 준비 (2시간)
- [ ] 결과 정리
- [ ] 장단점 분석
- [ ] 발표 자료 작성

**총 소요 시간: 약 8-10시간 (EKS 클러스터 생성 시간 포함)**

**⚠️ AWS 비용 주의:**
- EKS 클러스터: 시간당 약 $0.10 (약 130원)
- EC2 인스턴스 (t3.medium × 2): 시간당 약 $0.08 (약 100원)
- LoadBalancer: 시간당 약 $0.025 (약 30원)
- **총 시간당 약 260원, 하루 약 6,240원**
- **테스트 완료 후 반드시 리소스를 삭제하세요!**

---

## 📚 추가 학습 자료

### 초보자용 자료
- [AWS EKS 시작하기](https://docs.aws.amazon.com/ko_kr/eks/latest/userguide/getting-started.html)
- [Kubernetes 기초 튜토리얼](https://kubernetes.io/ko/docs/tutorials/kubernetes-basics/)
- [Docker 시작하기](https://docs.docker.com/get-started/)
- [Helm 차트 기초](https://helm.sh/ko/docs/chart_template_guide/getting_started/)
- [AWS CLI 사용 가이드](https://docs.aws.amazon.com/ko_kr/cli/latest/userguide/cli-chap-welcome.html)

### 중급자용 자료
- [EKS Best Practices](https://aws.github.io/aws-eks-best-practices/)
- [HPA 공식 문서](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/)
- [KEDA 공식 문서](https://keda.sh/docs/)
- [Prometheus 쿼리 가이드](https://prometheus.io/docs/prometheus/latest/querying/basics/)
- [eksctl 사용 가이드](https://eksctl.io/)

---

## 💡 팁과 트릭

### 2. 빠른 전환 명령어

```bash
# ~/.bashrc 또는 ~/.zshrc에 추가
cat >> ~/.bashrc << 'EOF'

# Traffic Lab 빠른 전환 명령어
alias use-hpa='helm upgrade --install traffic-lab ./helm/traffic-lab -f helm/traffic-lab/values.yaml -n traffic-lab'
alias use-keda='helm upgrade --install traffic-lab ./helm/traffic-lab -f helm/traffic-lab/values-keda-prometheus.yaml -n traffic-lab --set serviceMonitor.enabled=true --set serviceMonitor.labels.release=prometheus'

# 서비스 URL 빠른 확인
alias get-service-url='kubectl get svc traffic-lab-api -n traffic-lab -o jsonpath="{.status.loadBalancer.ingress[0].hostname}"'

# 모니터링 빠른 확인
alias watch-pods='watch -n 1 "kubectl get hpa,scaledobject,pods -n traffic-lab"'

EOF

# 설정 적용
source ~/.bashrc

# 사용법
use-hpa           # HPA로 전환
use-keda          # KEDA Prometheus로 전환
get-service-url   # 서비스 URL 확인
watch-pods        # 실시간 모니터링
```

### 3. 모니터링 대시보드 접속 (EKS 환경)

```bash
# LoadBalancer 사용 (권장)
kubectl get svc -n monitoring prometheus-grafana
kubectl get svc -n monitoring prometheus-kube-prometheus-prometheus

# 브라우저에서 EXTERNAL-IP로 접속

# 또는 포트 포워딩 사용
kubectl port-forward -n monitoring svc/prometheus-grafana 3000:80 --address 0.0.0.0 &
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090 --address 0.0.0.0 &

# 서비스 URL 확인
export SERVICE_URL=$(kubectl get svc traffic-lab-api -n traffic-lab -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')
echo "API: http://${SERVICE_URL}"
```

### 4. AWS 비용 모니터링

```bash
# 현재 실행 중인 EC2 인스턴스 확인
aws ec2 describe-instances \
  --filters "Name=instance-state-name,Values=running" \
  --query 'Reservations[*].Instances[*].[InstanceId,InstanceType,State.Name]' \
  --output table

# EKS 클러스터 확인
aws eks list-clusters --region ap-northeast-2

# LoadBalancer 확인 (비용 발생)
aws elbv2 describe-load-balancers --region ap-northeast-2 --query 'LoadBalancers[*].[LoadBalancerName,State.Code]' --output table
```

### 2. 빠른 전환 명령어

```bash
# HPA로 전환
alias use-hpa='helm upgrade --install traffic-lab ./helm/traffic-lab -f helm/traffic-lab/values.yaml -n traffic-lab'

# KEDA CPU로 전환
alias use-keda-cpu='helm upgrade --install traffic-lab ./helm/traffic-lab -f helm/traffic-lab/values-keda-cpu.yaml -n traffic-lab'

# KEDA Prometheus로 전환
alias use-keda-prom='helm upgrade --install traffic-lab ./helm/traffic-lab -f helm/traffic-lab/values-keda-prometheus.yaml -n traffic-lab'

# 사용법
use-hpa
use-keda-cpu
use-keda-prom
```

### 3. 모니터링 대시보드 한 번에 열기

```bash
# 모든 포트 포워딩 한 번에 (백그라운드)
kubectl port-forward -n monitoring svc/prometheus-grafana 3000:80 &
kubectl port-forward -n monitoring svc/prometheus-kube-prometheus-prometheus 9090:9090 &
kubectl port-forward -n traffic-lab svc/traffic-lab-api 8080:80 &

# 브라우저에서:
# http://localhost:3000 - Grafana
# http://localhost:9090 - Prometheus
# http://localhost:8080 - API 서버
```

---

## 🎉 성공 체크리스트

테스트를 완료했다면 아래 항목을 체크하세요:

- [ ] HPA 테스트 완료 및 결과 기록
- [ ] KEDA CPU 테스트 완료 및 결과 기록
- [ ] KEDA Prometheus 테스트 완료 및 결과 기록
- [ ] Grafana 대시보드에서 비교 확인
- [ ] 스케일 업/다운 속도 비교 완료
- [ ] 응답 시간 비교 완료
- [ ] 장단점 정리 완료
- [ ] 발표 자료 준비 완료

**축하합니다! 🎊 이제 HPA와 KEDA의 차이를 실제로 경험했습니다!**

---

## 📞 도움이 필요하면?

1. **에러 메시지 확인:**
   ```bash
   kubectl describe pod <pod-name> -n traffic-lab
   kubectl logs <pod-name> -n traffic-lab
   ```

2. **공식 문서 참고:**
   - [Kubernetes 문서](https://kubernetes.io/ko/docs/)
   - [KEDA 문서](https://keda.sh/docs/)

3. **커뮤니티 질문:**
   - [Kubernetes Slack](https://slack.k8s.io/)
   - [KEDA GitHub Discussions](https://github.com/kedacore/keda/discussions)

---

**작성일**: 2026-04-29  
**버전**: 1.0.0  
**대상**: Kubernetes 초보자

**행운을 빕니다! 화이팅! 💪**


---

## 🔄 HPA ↔ KEDA 전환 상세 가이드

### Q: HPA 테스트 후 KEDA로 전환할 때 기존 리소스를 삭제해야 하나요?

**A: ❌ 아니요! 삭제할 필요 없습니다.**

Helm을 사용하면 **자동으로 전환**됩니다. 수동으로 리소스를 삭제하면 오히려 문제가 발생할 수 있습니다.

### 전환 과정 상세 설명

#### 1️⃣ HPA → KEDA 전환

```bash
# 현재 상태 확인
kubectl get hpa,scaledobject,pods -n traffic-lab

# 출력 예시:
# NAME                                              REFERENCE                    TARGETS   MINPODS   MAXPODS   REPLICAS
# horizontalpodautoscaler.autoscaling/traffic-lab-api   Deployment/traffic-lab-api   20%/70%   2         6         2
#
# NAME                                   READY   STATUS    RESTARTS   AGE
# pod/traffic-lab-api-xxx                1/1     Running   0          10m
# pod/traffic-lab-api-yyy                1/1     Running   0          10m

# KEDA로 전환 (한 줄 명령어)
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-cpu.yaml \
  -n traffic-lab

# 전환 후 상태 확인
kubectl get hpa,scaledobject,pods -n traffic-lab

# 출력 예시:
# NAME                                              REFERENCE                    TARGETS         MINPODS   MAXPODS   REPLICAS
# horizontalpodautoscaler.autoscaling/keda-hpa-traffic-lab-api   Deployment/traffic-lab-api   <unknown>/70%   2         10        2
#
# NAME                                        SCALETARGETKIND      SCALETARGETNAME   MIN   MAX   TRIGGERS   READY
# scaledobject.keda.sh/traffic-lab-api        apps/v1.Deployment   traffic-lab-api   2     10    cpu        True
#
# NAME                                   READY   STATUS    RESTARTS   AGE
# pod/traffic-lab-api-xxx                1/1     Running   0          10m  ← 기존 Pod 유지!
# pod/traffic-lab-api-yyy                1/1     Running   0          10m  ← 기존 Pod 유지!
```

**Helm이 자동으로 처리하는 것:**
1. ✅ 기존 HPA 삭제 (`traffic-lab-api`)
2. ✅ KEDA ScaledObject 생성
3. ✅ KEDA가 새로운 HPA 생성 (`keda-hpa-traffic-lab-api`)
4. ✅ Deployment 유지 (변경 없음)
5. ✅ Pod 유지 (다운타임 없음)
6. ✅ Service 유지 (외부 접속 계속 가능)

#### 2️⃣ KEDA → HPA 전환 (롤백)

```bash
# HPA로 롤백
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values.yaml \
  -n traffic-lab

# 전환 후 상태 확인
kubectl get hpa,scaledobject,pods -n traffic-lab

# 출력 예시:
# NAME                                              REFERENCE                    TARGETS   MINPODS   MAXPODS   REPLICAS
# horizontalpodautoscaler.autoscaling/traffic-lab-api   Deployment/traffic-lab-api   20%/70%   2         6         2
#
# NAME                                   READY   STATUS    RESTARTS   AGE
# pod/traffic-lab-api-xxx                1/1     Running   0          10m  ← 여전히 유지!
# pod/traffic-lab-api-yyy                1/1     Running   0          10m  ← 여전히 유지!
```

**Helm이 자동으로 처리하는 것:**
1. ✅ KEDA ScaledObject 삭제
2. ✅ KEDA가 관리하던 HPA 삭제 (`keda-hpa-traffic-lab-api`)
3. ✅ 새로운 HPA 생성 (`traffic-lab-api`)
4. ✅ Deployment와 Pod 유지

### 전환 시 다운타임 분석

| 항목 | 다운타임 | 설명 |
|------|----------|------|
| **서비스 접속** | ❌ 없음 | Service와 LoadBalancer 유지 |
| **기존 요청 처리** | ❌ 없음 | Pod가 계속 실행 중 |
| **새로운 요청 수신** | ❌ 없음 | Service가 계속 라우팅 |
| **스케일링** | ⚠️ 5-10초 중지 | HPA/KEDA 전환 중에만 |

### 전환 시 주의사항

#### ✅ 안전한 전환 방법

```bash
# 1. 부하 테스트가 끝난 후 전환
# 2. Helm 명령어만 사용 (kubectl delete 사용 금지)
# 3. 전환 후 상태 확인

# 올바른 방법 ✅
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-cpu.yaml \
  -n traffic-lab

# 잘못된 방법 ❌ (수동 삭제하지 말 것!)
# kubectl delete hpa traffic-lab-api -n traffic-lab  # 하지 마세요!
# helm upgrade --install ...
```

#### ⚠️ 주의할 점

1. **전환 중 스케일링 일시 중지**
   - 약 5-10초간 스케일링 불가
   - 급격한 트래픽 증가 시 대응 지연 가능
   - **해결:** 부하 테스트가 끝난 후 전환

2. **메트릭 수집 재시작**
   - 전환 후 1-2분간 메트릭 수집
   - 이 기간 동안 스케일링 결정이 부정확할 수 있음
   - **해결:** 전환 후 2분 대기 후 부하 테스트 시작

3. **레플리카 수 변경 가능**
   - HPA와 KEDA의 minReplicas가 다르면 Pod 수 변경
   - 예: HPA minReplicas=2, KEDA minReplicas=3 → 전환 시 Pod 1개 추가
   - **해결:** values 파일에서 minReplicas 확인

### 전환 검증 체크리스트

```bash
# HPA → KEDA 전환 후 검증
echo "=== 1. ScaledObject 생성 확인 ==="
kubectl get scaledobject -n traffic-lab
# 예상: traffic-lab-api가 READY=True

echo "=== 2. KEDA가 관리하는 HPA 확인 ==="
kubectl get hpa -n traffic-lab
# 예상: keda-hpa-traffic-lab-api 존재

echo "=== 3. 기존 HPA 삭제 확인 ==="
kubectl get hpa traffic-lab-api -n traffic-lab 2>&1 | grep -q "NotFound" && echo "✅ 기존 HPA 삭제됨" || echo "❌ 기존 HPA 아직 존재"

echo "=== 4. Pod 상태 확인 ==="
kubectl get pods -n traffic-lab
# 예상: 모든 Pod가 Running, AGE가 유지됨

echo "=== 5. KEDA Operator 로그 확인 ==="
kubectl logs -n keda -l app=keda-operator --tail=20 | grep -i "successfully"

echo "=== 6. 메트릭 수집 확인 (2분 후) ==="
sleep 120
kubectl describe scaledobject traffic-lab-api -n traffic-lab | grep -A 5 "Status"
```

### 빠른 전환 스크립트

```bash
# ~/.bashrc에 추가
cat >> ~/.bashrc << 'EOF'

# HPA/KEDA 전환 함수
switch-to-hpa() {
  echo "🔵 HPA로 전환 중..."
  helm upgrade --install traffic-lab ./helm/traffic-lab \
    -f helm/traffic-lab/values.yaml \
    -n traffic-lab
  echo "✅ HPA 전환 완료!"
  kubectl get hpa,scaledobject,pods -n traffic-lab
}

switch-to-keda() {
  echo "🟢 KEDA Prometheus로 전환 중..."
  helm upgrade --install traffic-lab ./helm/traffic-lab \
    -f helm/traffic-lab/values-keda-prometheus.yaml \
    -n traffic-lab \
    --set serviceMonitor.enabled=true \
    --set serviceMonitor.labels.release=prometheus
  echo "✅ KEDA Prometheus 전환 완료!"
  kubectl get hpa,scaledobject,pods -n traffic-lab
}

EOF

source ~/.bashrc

# 사용법
switch-to-hpa     # HPA로 전환
switch-to-keda    # KEDA Prometheus로 전환
```

### 더 자세한 내용

전환 과정의 내부 동작과 트러블슈팅은 다음 문서를 참고하세요:
- [HPA ↔ KEDA 전환 가이드](docs/hpa-keda-transition-guide.md)

---
