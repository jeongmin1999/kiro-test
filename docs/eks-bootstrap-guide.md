# EKS Bootstrap Guide

이 문서는 `traffic-lab-api`를 EKS에 배포하기 전에 필요한 AWS 측 준비 작업을 정리한다.

목표:

- EKS cluster 생성
- managed node group 준비
- OIDC 활성화
- AWS Load Balancer Controller 설치
- ECR 준비

## 1. 준비 항목

필요 도구:

- AWS CLI
- `kubectl`
- Helm
- `eksctl`

확인:

```bash
aws --version
kubectl version --client
helm version
eksctl version
```

## 2. AWS 자격 확인

```bash
aws configure
aws sts get-caller-identity
```

리전은 예시로 `ap-northeast-2`를 사용한다.

## 3. ECR 생성

```bash
aws ecr create-repository \
  --repository-name traffic-lab-api \
  --region ap-northeast-2
```

확인:

```bash
aws ecr describe-repositories --repository-names traffic-lab-api --region ap-northeast-2
```

## 4. EKS 클러스터 생성

가장 단순한 `eksctl` 예시:

```bash
eksctl create cluster \
  --name traffic-lab-eks \
  --region ap-northeast-2 \
  --nodes 2 \
  --node-type t3.medium \
  --managed
```

확인:

```bash
aws eks update-kubeconfig --name traffic-lab-eks --region ap-northeast-2
kubectl get nodes
```

## 5. OIDC 연결

```bash
eksctl utils associate-iam-oidc-provider \
  --cluster traffic-lab-eks \
  --region ap-northeast-2 \
  --approve
```

## 6. AWS Load Balancer Controller 설치

IAM 정책 다운로드:

```bash
curl -Lo iam-policy.json https://raw.githubusercontent.com/kubernetes-sigs/aws-load-balancer-controller/main/docs/install/iam_policy.json
aws iam create-policy \
  --policy-name AWSLoadBalancerControllerIAMPolicy \
  --policy-document file://iam-policy.json
```

ServiceAccount 생성:

```bash
eksctl create iamserviceaccount \
  --cluster traffic-lab-eks \
  --region ap-northeast-2 \
  --namespace kube-system \
  --name aws-load-balancer-controller \
  --role-name AmazonEKSLoadBalancerControllerRole \
  --attach-policy-arn arn:aws:iam::<aws_account_id>:policy/AWSLoadBalancerControllerIAMPolicy \
  --approve
```

Helm 설치:

```bash
helm repo add eks https://aws.github.io/eks-charts
helm repo update
helm upgrade --install aws-load-balancer-controller eks/aws-load-balancer-controller \
  -n kube-system \
  --set clusterName=traffic-lab-eks \
  --set serviceAccount.create=false \
  --set serviceAccount.name=aws-load-balancer-controller
```

## 7. metrics-server와 Prometheus/Grafana

metrics-server:

```bash
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
```

Prometheus/Grafana:

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install kube-prometheus-stack prometheus-community/kube-prometheus-stack \
  --namespace monitoring \
  --create-namespace
```

## 8. 배포 전 최종 확인

```bash
kubectl get nodes
kubectl get pods -n kube-system
kubectl get pods -n monitoring
kubectl top node
```

## 9. traffic-lab 배포

ECR 로그인과 이미지 push:

```bash
aws ecr get-login-password --region ap-northeast-2 | docker login --username AWS --password-stdin <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com
docker tag traffic-lab-api:v1 <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api:v1
docker push <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api:v1
```

Helm 배포:

```bash
helm upgrade --install traffic-lab helm/traffic-lab \
  --namespace traffic-lab \
  --create-namespace \
  -f helm/traffic-lab/values-eks.yaml \
  --set image.repository=<aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api \
  --set image.tag=v1 \
  --set app.version=v1
```

## 10. 다음 단계

- 전체 흐름은 [start-from-scratch-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/start-from-scratch-guide.md)
- 아키텍처 설명은 [architecture-and-usage-flow.md](C:/Users/DGSO1/k8s_ToyProject/docs/architecture-and-usage-flow.md)
- 장애 대응은 [troubleshooting-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/troubleshooting-guide.md)
