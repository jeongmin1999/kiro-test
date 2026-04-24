# Helm And CI/CD Guide

## 목적

이 문서는 Helm chart와 GitHub Actions가 이 프로젝트에서 각각 어떤 역할을 하고, 어떤 값을 어디에 넣어야 실제 배포가 되는지를 설명한다.

## 1. 왜 정적 YAML만 쓰지 않고 Helm을 쓰는가

정적 파일인 [k8s/demo-app](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app) 만으로도 배포는 가능하다. 하지만 아래 값들이 자주 바뀐다.

- 이미지 repository
- 이미지 tag
- 앱 버전
- namespace
- ingress 사용 여부
- HPA 설정
- observability 설정

이 값들을 배포 시점마다 바꾸기 쉽게 하려고 Helm chart를 쓴다.

중심 파일:

- [helm/traffic-lab/Chart.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/Chart.yaml)
- [helm/traffic-lab/values.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values.yaml)
- [helm/traffic-lab/values-dev.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-dev.yaml)
- [helm/traffic-lab/values-eks.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-eks.yaml)

## 2. values 파일 역할 분리

### `values.yaml`

기본값 파일이다. 모든 환경의 공통 기준이다.

주요 항목:

- `image.*`
- `service.*`
- `app.*`
- `resources.*`
- `deployment.*`
- `hpa.*`
- `serviceMonitor.*`
- `configMap.*`
- `secretExample.*`
- `pdb.*`

### `values-dev.yaml`

로컬 VM이나 간단한 개발 환경용 오버라이드다.

이 파일을 쓰는 이유:

- ingress 없이도 실험 가능
- 더 가벼운 설정으로 빠르게 반복 가능

### `values-eks.yaml`

실제 EKS용 오버라이드다.

이 파일을 쓰는 이유:

- ALB ingress 사용
- HPA 활성화
- ServiceMonitor 활성화
- 실제 ECR repository 연결

## 3. 어떤 값을 어디에 넣는가

### A. ECR 주소

넣는 위치:

- [helm/traffic-lab/values-eks.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-eks.yaml)
- 또는 Helm 명령의 `--set image.repository=...`

예시:

```yaml
image:
  repository: 123456789012.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api
```

왜 필요한가:

- Pod가 어떤 registry에서 이미지를 pull할지 알아야 한다.

### B. 이미지 태그

넣는 위치:

- `values-eks.yaml` 의 `image.tag`
- 또는 Helm 명령의 `--set image.tag=v1`
- 또는 GitHub Actions가 자동으로 `GITHUB_SHA` 기반 tag 주입

왜 필요한가:

- `v1`, `v2`, `v3-broken` 처럼 배포 대상을 구분한다.
- rolling update와 rollback 실험의 기준점이 된다.

### C. 앱 버전 문자열

넣는 위치:

- `values-eks.yaml` 의 `app.version`
- 또는 Helm 명령의 `--set app.version=v2`

왜 필요한가:

- 실제 앱 응답과 헤더에서 버전 변화를 사람이 확인하기 위함이다.
- 이미지 tag와 동일하게 맞춰두면 추적이 쉽다.

### D. EKS 클러스터 이름

넣는 위치:

- [.github/workflows/build-and-deploy.yml](C:/Users/DGSO1/k8s_ToyProject/.github/workflows/build-and-deploy.yml) 의 `EKS_CLUSTER_NAME`

예시:

```yaml
env:
  EKS_CLUSTER_NAME: my-traffic-lab-eks
```

왜 필요한가:

- GitHub Actions가 `aws eks update-kubeconfig` 를 실행할 때 대상 클러스터를 알아야 한다.

### E. AWS 인증값

넣는 위치:

- GitHub repository secret `AWS_ROLE_TO_ASSUME`

왜 필요한가:

- GitHub Actions가 ECR push와 EKS deploy 권한을 얻기 위해 필요하다.

## 4. 수동 Helm 배포가 실제로 하는 일

명령:

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab `
  --create-namespace `
  -f helm/traffic-lab/values-eks.yaml `
  --set image.repository=<aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api `
  --set image.tag=v1 `
  --set app.version=v1
```

이 명령이 하는 일:

1. `traffic-lab` release가 없으면 설치
2. 있으면 업그레이드
3. namespace 생성
4. `values-eks.yaml` 기본값 로드
5. `image.repository`, `image.tag`, `app.version` 은 배포 시점 값으로 덮어씀

즉, 수동 배포는 “기본 설정 파일 + 현재 버전 값 주입” 구조다.

## 5. GitHub Actions CD가 실제로 하는 일

파일: [.github/workflows/build-and-deploy.yml](C:/Users/DGSO1/k8s_ToyProject/.github/workflows/build-and-deploy.yml)

동작 순서:

1. `main` 브랜치 push 또는 `workflow_dispatch`
2. AWS role assume
3. Amazon ECR login
4. `GITHUB_SHA` 앞 7자리로 image tag 생성
5. Docker image build
6. ECR push
7. `aws eks update-kubeconfig`
8. Helm deploy
9. rollout status 확인
10. 실패 시 진단 정보 수집

핵심 부분:

```yaml
--set image.repository="$ECR_REGISTRY/$ECR_REPOSITORY" \
--set image.tag="$IMAGE_TAG" \
--set app.version="$IMAGE_TAG" \
```

왜 이렇게 쓰는가:

- workflow가 매 배포마다 새 tag를 만든다.
- Helm chart는 그 값을 그대로 받아 Deployment를 갱신한다.
- Deployment spec이 바뀌므로 rolling update가 시작된다.

## 6. CI와 CD 차이

### CI

파일: [.github/workflows/ci.yml](C:/Users/DGSO1/k8s_ToyProject/.github/workflows/ci.yml)

역할:

- 앱 테스트
- Python 소스 기본 검증
- Helm chart lint/render

즉, “배포 전에 깨진 변경을 먼저 잡는 단계”다.

### CD

파일: [.github/workflows/build-and-deploy.yml](C:/Users/DGSO1/k8s_ToyProject/.github/workflows/build-and-deploy.yml)

역할:

- 이미지 생성
- registry 업로드
- EKS 배포

즉, “검증을 통과한 변경을 실제 환경에 반영하는 단계”다.

## 7. rolling update와 HPA가 어떻게 연결되는가

### rolling update

배포 설정은 [helm/traffic-lab/templates/deployment.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/templates/deployment.yaml) 에 있다.

핵심 요소:

- `strategy.type: RollingUpdate`
- `maxUnavailable`
- `maxSurge`
- `readinessProbe`
- `preStop`
- `terminationGracePeriodSeconds`

왜 필요한가:

- 새 Pod가 준비되기 전 기존 Pod를 너무 빨리 내리지 않기 위해

### HPA

설정은 [helm/traffic-lab/templates/hpa.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/templates/hpa.yaml) 에 있다.

핵심 값:

- `minReplicas`
- `maxReplicas`
- `targetCPUUtilizationPercentage`

왜 필요한가:

- CPU 부하 실험에서 replica 변화가 보여야 하기 때문

## 8. 가장 많이 바꾸는 값 정리

### 매번 거의 바꾸는 값

- `image.tag`
- `app.version`

### 환경마다 바꾸는 값

- `image.repository`
- `EKS_CLUSTER_NAME`
- `AWS_REGION`
- `K8S_NAMESPACE`

### 한 번 세팅하면 자주 안 바꾸는 값

- `HELM_RELEASE_NAME`
- `HELM_CHART_PATH`
- `serviceMonitor.labels.release`
- ingress annotation

## 9. 추천 방식

추천은 아래 순서다.

1. 처음에는 수동 Helm 배포
2. HPA와 rolling update를 직접 확인
3. 그 다음 GitHub Actions 자동 배포 연결

이유:

- 값이 잘못 들어간 위치를 사람 손으로 먼저 이해할 수 있다.
- AWS 권한 문제와 앱 배포 문제를 분리할 수 있다.

## 10. 바로 확인할 체크포인트

- `values-eks.yaml` 의 `image.repository` 가 실제 ECR 주소인지
- `build-and-deploy.yml` 의 `EKS_CLUSTER_NAME` 가 placeholder가 아닌지
- GitHub secret `AWS_ROLE_TO_ASSUME` 가 있는지
- `image.tag` 와 `app.version` 을 같은 버전 의미로 운영하는지
- ALB, metrics-server, Prometheus 관련 사전 설치가 되어 있는지
