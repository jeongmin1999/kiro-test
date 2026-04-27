# VM Kubernetes Bootstrap Guide

이 문서는 VM에서 `traffic-lab-api`를 올리기 전에 필요한 Kubernetes 기본 환경을 준비하는 절차를 정리한다.

대상:

- Ubuntu 계열 VM
- kubeadm 기반 단일 노드 또는 소규모 클러스터
- 이후 `helm/traffic-lab/values-dev.yaml`로 배포할 환경

## 1. 목표

최소한 아래 상태까지 만드는 것이 목적이다.

- `kubectl get nodes` 성공
- ingress-nginx 설치
- metrics-server 설치
- 필요하면 Prometheus/Grafana 설치

## 2. 런타임과 kubeadm 설치

OS 업데이트:

```bash
sudo apt-get update
sudo apt-get upgrade -y
```

스왑 비활성화:

```bash
sudo swapoff -a
sudo sed -i.bak '/ swap / s/^/#/' /etc/fstab
```

containerd 설치:

```bash
sudo apt-get install -y containerd
sudo mkdir -p /etc/containerd
containerd config default | sudo tee /etc/containerd/config.toml >/dev/null
sudo sed -i 's/SystemdCgroup = false/SystemdCgroup = true/' /etc/containerd/config.toml
sudo systemctl restart containerd
sudo systemctl enable containerd
```

커널 모듈과 sysctl:

```bash
cat <<'EOF' | sudo tee /etc/modules-load.d/k8s.conf
overlay
br_netfilter
EOF

sudo modprobe overlay
sudo modprobe br_netfilter

cat <<'EOF' | sudo tee /etc/sysctl.d/k8s.conf
net.bridge.bridge-nf-call-iptables  = 1
net.bridge.bridge-nf-call-ip6tables = 1
net.ipv4.ip_forward                 = 1
EOF

sudo sysctl --system
```

Kubernetes 패키지 설치:

```bash
sudo apt-get install -y apt-transport-https ca-certificates curl gpg
curl -fsSL https://pkgs.k8s.io/core:/stable:/v1.30/deb/Release.key | sudo gpg --dearmor -o /etc/apt/keyrings/kubernetes-apt-keyring.gpg
echo 'deb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/v1.30/deb/ /' | sudo tee /etc/apt/sources.list.d/kubernetes.list
sudo apt-get update
sudo apt-get install -y kubelet kubeadm kubectl
sudo apt-mark hold kubelet kubeadm kubectl
```

## 3. 클러스터 초기화

단일 노드 테스트 환경 예시:

```bash
sudo kubeadm init --pod-network-cidr=192.168.0.0/16
```

kubectl 설정:

```bash
mkdir -p $HOME/.kube
sudo cp -i /etc/kubernetes/admin.conf $HOME/.kube/config
sudo chown "$(id -u)":"$(id -g)" $HOME/.kube/config
```

단일 노드에서 워크로드도 같이 띄우려면 taint 제거:

```bash
kubectl taint nodes --all node-role.kubernetes.io/control-plane-
```

## 4. CNI 설치

Calico 예시:

```bash
kubectl apply -f https://raw.githubusercontent.com/projectcalico/calico/v3.28.1/manifests/calico.yaml
```

확인:

```bash
kubectl get nodes
kubectl get pods -A
```

## 5. ingress-nginx 설치

```bash
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.11.2/deploy/static/provider/cloud/deploy.yaml
kubectl rollout status deployment/ingress-nginx-controller -n ingress-nginx --timeout=300s
```

## 6. metrics-server 설치

```bash
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
kubectl rollout status deployment/metrics-server -n kube-system --timeout=300s
```

확인:

```bash
kubectl top node
kubectl top pod -A
```

## 7. Prometheus/Grafana 설치

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install kube-prometheus-stack prometheus-community/kube-prometheus-stack \
  --namespace monitoring \
  --create-namespace
```

## 8. traffic-lab 배포

이미지 확인 후 배포:

```bash
helm upgrade --install traffic-lab helm/traffic-lab \
  --namespace traffic-lab-dev \
  --create-namespace \
  -f helm/traffic-lab/values-dev.yaml
```

확인:

```bash
kubectl get pods,svc,hpa -n traffic-lab-dev
```

## 9. 다음 단계

- 앱 단독 실행부터 보려면 [start-from-scratch-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/start-from-scratch-guide.md)
- EKS 준비까지 이어가려면 [eks-bootstrap-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/eks-bootstrap-guide.md)
- 실험 실행은 [k6-load-test-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/k6-load-test-guide.md)
