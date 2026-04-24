# Helm Chart 및 GitHub Actions 적용 가이드

## 1. 추가한 내용

이번 단계에서 아래 두 가지를 추가했다.

- Helm chart 기반 배포 구조
- GitHub Actions에서 Docker build, ECR push, Helm deploy까지 이어지는 CI/CD 흐름

파일 위치:

- [helm/traffic-lab/Chart.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/Chart.yaml)
- [helm/traffic-lab/values.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values.yaml)
- [helm/traffic-lab/values-dev.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-dev.yaml)
- [helm/traffic-lab/values-eks.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-eks.yaml)
- [helm/traffic-lab/templates/deployment.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/templates/deployment.yaml)
- [.github/workflows/build-and-deploy.yml](C:/Users/DGSO1/k8s_ToyProject/.github/workflows/build-and-deploy.yml)

## 2. 왜 Helm chart로 바꿨는가

기존 `k8s/demo-app/*.yaml`은 구조 이해용 예제로는 충분하지만, 환경이 늘어나면 관리가 금방 번거로워진다. 이 프로젝트는 최소한 아래 두 환경을 다루게 된다.

- VM 기반 dev 또는 staging
- EKS 기반 운영 또는 시연 환경

그래서 공통 리소스는 chart로 묶고, 환경 차이는 values 파일로 분리하는 편이 맞다.

## 3. 환경별 values 사용 방식

### dev 또는 VM 환경

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab-dev `
  --create-namespace `
  -f helm/traffic-lab/values-dev.yaml
```

특징:

- ingress 비활성화
- HPA 범위를 작게 유지
- startup/shutdown 값을 가볍게 둠

### EKS 환경

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab `
  --create-namespace `
  -f helm/traffic-lab/values-eks.yaml `
  --set image.repository=<aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api `
  --set image.tag=v1 `
  --set app.version=v1
```

특징:

- ALB ingress 활성화
- HPA 2~6
- Prometheus ServiceMonitor 활성화

## 4. GitHub Actions 배포 흐름

추가한 워크플로우는 아래 순서로 동작한다.

1. `main` 브랜치에 push
2. Docker 이미지 빌드
3. Amazon ECR push
4. `aws eks update-kubeconfig`
5. Helm upgrade --install
6. rollout status 확인

즉, 코드가 바뀌면 새 이미지를 만들고, 그 이미지 태그를 Helm에 주입해서 EKS에 배포하는 구조다.

## 5. GitHub Secrets와 변수

이 워크플로우를 실제로 쓰려면 최소 아래 값이 필요하다.

### GitHub Secret

- `AWS_ROLE_TO_ASSUME`

GitHub OIDC로 AWS에 접근하는 방식을 전제로 했다. 장기 Access Key를 넣는 방식보다 이 쪽이 낫다.

### 워크플로우 env에서 바꿔야 할 값

- `AWS_REGION`
- `ECR_REPOSITORY`
- `EKS_CLUSTER_NAME`
- `HELM_RELEASE_NAME`
- `HELM_VALUES_FILE`
- `K8S_NAMESPACE`

특히 [helm/traffic-lab/values-eks.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-eks.yaml)의 ECR 주소는 실제 계정 값으로 바꿔야 한다.

## 6. 이 구조를 프로젝트에서 어떻게 활용하는가

### 앱 개발

- `app/main.py`를 수정
- 새 기능 또는 새 버전 추가

### 이미지 생성

- GitHub Actions가 `Dockerfile` 기준으로 이미지 빌드
- `GITHUB_SHA` 앞 7자리를 태그로 사용

### 레지스트리 업로드

- 빌드한 이미지를 ECR로 push

### EKS 배포

- Helm chart가 새 이미지 태그로 Deployment를 갱신
- readinessProbe와 rollingUpdate 전략으로 무중단 배포 검증

### 관측

- ServiceMonitor로 `/metrics` 수집
- Prometheus/Grafana에서 latency, replica, error rate 추적

## 7. 실험 버전 운영 예시

### v1

- 기본 정상 버전
- `app.version=v1`

### v2

- startup delay를 조금 더 준 버전
- rolling update 실험용

### v3-broken

- readiness 실패 또는 오류 빈도 증가 버전
- rollback 실험용

GitHub Actions를 쓰면 이런 버전들을 `태그`와 `app.version`으로 구분해서 실험할 수 있다.

## 8. 추천 운영 방식

### 로컬 또는 VM 환경

- 수동으로 Helm 배포
- values-dev 사용
- 설정 검증과 장애 재현용

### EKS 환경

- GitHub Actions 자동 배포
- values-eks 사용
- 최종 시연과 지표 수집용

이 구성이 가장 현실적이다. 로컬과 VM에서는 빠르게 반복하고, EKS에서는 자동화된 운영 흐름을 보여줄 수 있다.
