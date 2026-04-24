# Helm과 Kubernetes 파일 상세 설명

## 1. 이 문서의 목적

이 프로젝트에는 같은 애플리케이션을 배포하기 위한 두 가지 구성이 들어 있다.

- `k8s/demo-app/*`
- `helm/traffic-lab/*`

두 구성이 모두 있는 이유는 역할이 다르기 때문이다.

- `k8s/demo-app/*`: Kubernetes 리소스가 어떻게 생겼는지 바로 이해하기 위한 정적 예시
- `helm/traffic-lab/*`: 실제 환경별 배포를 반복 가능하게 만들기 위한 운영용 템플릿

즉, `k8s/demo-app`은 구조 학습용이고, `helm/traffic-lab`은 실사용 배포용이다.

## 2. 왜 Helm과 정적 YAML을 둘 다 두었는가

처음 Kubernetes를 볼 때는 정적인 YAML이 더 읽기 쉽다. 어떤 값이 어디에 들어가는지 한 눈에 보이기 때문이다. 하지만 프로젝트를 실제로 진행하면 아래 두 환경이 동시에 생긴다.

- VM 기반 dev 또는 staging
- EKS 기반 운영 또는 시연 환경

이때 정적 YAML만 쓰면 환경마다 파일을 복제하거나 수동 수정해야 한다. 그렇게 되면 설정 드리프트가 빠르게 생긴다. 그래서 이 프로젝트는 아래 전략을 쓴다.

- 처음 이해할 때는 `k8s/demo-app/*.yaml`을 본다.
- 실제 배포할 때는 `helm/traffic-lab`을 쓴다.

## 3. `k8s/demo-app` 파일 설명

### [k8s/demo-app/namespace.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/namespace.yaml)

이 파일은 `traffic-lab` 네임스페이스를 만든다.

왜 따로 만들었는가:

- 실험용 리소스를 기본 namespace와 분리하기 위해
- `kubectl get all -n traffic-lab`처럼 한 번에 보기 쉽게 하기 위해
- Prometheus, ingress, 다른 실험 리소스와 충돌을 줄이기 위해

### [k8s/demo-app/deployment.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/deployment.yaml)

이 파일이 핵심이다. 애플리케이션 Pod를 실제로 띄운다.

주요 설정과 이유는 아래와 같다.

- `replicas: 2`
  - 시작부터 Pod를 2개 두는 이유는 무중단 배포와 HPA 실험을 위해서다.
  - Pod가 1개면 rolling update 중 비교가 약하고, HPA 전후 차이도 덜 보인다.

- `strategy.rollingUpdate.maxUnavailable: 0`
  - 배포 중 기존 Pod를 먼저 내리지 않겠다는 의미다.
  - 이 프로젝트의 핵심 주제가 무중단 배포이기 때문에, 가능한 한 기존 가용성을 유지하도록 설정했다.

- `strategy.rollingUpdate.maxSurge: 1`
  - 새 Pod를 한 번에 1개씩 추가하면서 점진적으로 교체하게 한다.
  - 토이 프로젝트에서는 지나치게 공격적인 교체보다, 상태 변화를 관찰하기 쉬운 설정이 더 낫다.

- `terminationGracePeriodSeconds: 30`
  - 종료 시 애플리케이션이 요청을 정리할 시간을 준다.
  - `preStop`과 같이 써야 rolling update 중 순간 에러를 줄이기 쉽다.

- `resources.requests/limits`
  - HPA가 CPU 사용률을 보려면 기준점이 되는 request가 필요하다.
  - request가 너무 낮으면 HPA가 과민하게 반응하고, 너무 높으면 반응이 둔해진다.
  - 여기서는 `requests.cpu: 200m`로 적당한 실험 기준점을 만들었다.

- `APP_STARTUP_DELAY_SECONDS`
  - 앱이 뜨자마자 ready가 되지 않게 해서 readinessProbe 실험이 가능하도록 했다.
  - 배포 시 새 Pod가 준비되기 전까지 트래픽이 차단되는지 검증하려는 목적이다.

- `APP_SHUTDOWN_DRAIN_SECONDS`
  - 종료 시 바로 죽지 않고 대기하도록 만들어 graceful shutdown을 관찰한다.

- `readinessProbe`
  - path를 `/ready`로 둔 이유는 이 앱이 실제 준비 상태를 별도로 노출하기 때문이다.
  - 이 프로젝트에서 가장 중요한 probe다. readiness가 정확해야 무중단 배포가 성립한다.

- `livenessProbe`
  - path를 `/healthz`로 둔 이유는 프로세스 생존 확인과 준비 완료 확인을 분리하기 위해서다.
  - `/ready`와 `/healthz`를 같은 의미로 쓰면 실험 분석이 흐려진다.

- `lifecycle.preStop: sleep 10`
  - 종료 직전에 잠깐 대기해서 Service/Ingress 레벨의 트래픽 제거와 프로세스 종료 사이에 완충 시간을 준다.
  - 무중단 배포에서 흔히 필요한 안전장치다.

이 Deployment는 단순히 앱을 띄우는 YAML이 아니라, `HPA + readiness + graceful shutdown + rollout` 실험을 위한 의도적인 설정 묶음이다.

### [k8s/demo-app/service.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/service.yaml)

이 파일은 Pod 앞에 `ClusterIP Service`를 둔다.

왜 필요한가:

- Ingress는 보통 Pod가 아니라 Service를 바라본다.
- Pod IP가 바뀌어도 Service가 안정적인 진입점을 제공한다.
- Prometheus ServiceMonitor도 Service 기준으로 보는 구성이 일반적이다.

왜 `port: 80`, `targetPort: 8080`인가:

- 외부 진입은 80으로 단순화하고
- 앱 컨테이너는 내부에서 8080을 유지하게 했다.
- 앱 포트와 서비스 포트를 분리하면 이후 ingress나 service mesh 붙일 때도 구조가 깔끔하다.

### [k8s/demo-app/hpa.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/hpa.yaml)

이 파일은 CPU 기반 자동 확장을 담당한다.

주요 설정과 이유:

- `autoscaling/v2`
  - 확장성을 위해 v2를 선택했다.
  - 지금은 CPU만 쓰지만, 나중에 memory나 custom metric으로 확장하기 좋다.

- `minReplicas: 2`
  - 기본 가용성을 유지하려는 설정이다.
  - Pod 1개로 줄어들면 배포 실험 시 흔들림이 커질 수 있다.

- `maxReplicas: 6`
  - 토이 프로젝트 기준으로 scale-out 효과가 충분히 보이면서도 과도하지 않은 상한이다.

- `averageUtilization: 70`
  - 너무 낮으면 잦은 스케일링이 생기고, 너무 높으면 scale-out이 늦어진다.
  - 70%는 실험용 기준으로 무난하다.

### [k8s/demo-app/servicemonitor.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/servicemonitor.yaml)

이 파일은 Prometheus Operator 계열에서 앱의 `/metrics`를 수집하게 만든다.

왜 ServiceMonitor를 썼는가:

- kube-prometheus-stack을 쓰는 경우 가장 자연스러운 방식이다.
- 수집 대상을 코드가 아니라 Kubernetes 리소스로 선언할 수 있다.

왜 `release: kube-prometheus-stack` 라벨을 붙였는가:

- Prometheus Operator가 자신이 감시할 ServiceMonitor를 찾을 때 라벨 셀렉터를 쓰는 경우가 많기 때문이다.
- 실제 설치 방식에 따라 다를 수 있지만, 이 프로젝트에서는 가장 흔한 조합을 기준으로 잡았다.

### [k8s/demo-app/ingress-alb.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/ingress-alb.yaml)

이 파일은 EKS에서 AWS Load Balancer Controller가 ALB를 만들도록 한다.

왜 ALB를 썼는가:

- 이 프로젝트의 클라우드 트랙이 EKS 중심이기 때문이다.
- EKS 포트폴리오에서는 ALB를 쓰는 편이 설명력이 높다.

주요 annotation 이유:

- `alb.ingress.kubernetes.io/scheme: internet-facing`
  - 외부에서 바로 접근 가능한 실험 환경을 만들기 위해

- `alb.ingress.kubernetes.io/target-type: ip`
  - EKS에서 Pod 단위 타깃 등록과 궁합이 좋다.

- `alb.ingress.kubernetes.io/healthcheck-path: /healthz`
  - ALB가 앱 생존 상태를 확인하도록 하기 위해

왜 Host 없이 path 기반만 뒀는가:

- 처음 실험 단계에서는 도메인 연결보다 빠른 접근성이 중요하기 때문이다.
- Route53까지 연결하지 않아도 ALB DNS로 바로 테스트할 수 있다.

## 4. `helm/traffic-lab` 파일 설명

### [helm/traffic-lab/Chart.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/Chart.yaml)

이 파일은 chart 메타데이터다.

- `apiVersion: v2`
  - Helm 3 표준 형식이다.

- `type: application`
  - 라이브러리 chart가 아니라 실제 배포 단위라는 뜻이다.

- `appVersion: "v1"`
  - 애플리케이션 기본 버전 표현용이다.
  - 실제 배포 시에는 workflow에서 image tag와 `app.version`을 덮어쓴다.

이 파일 자체는 단순하지만, chart를 배포 단위로 취급하게 만드는 시작점이다.

### [helm/traffic-lab/values.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values.yaml)

이 파일은 모든 환경의 기본값이다.

왜 필요한가:

- 템플릿에 직접 값을 박아넣지 않고, 운영값을 한 곳에 모으기 위해
- dev, VM, EKS 환경이 공통 구조를 공유하게 하기 위해

주요 항목 설명:

- `namespace.create`, `namespace.name`
  - Helm 배포 시 namespace를 함께 만들지 여부를 선택하게 했다.
  - 실습에서는 편하지만, 운영 환경에서는 namespace를 따로 관리할 수도 있다.

- `nameOverride`, `fullnameOverride`
  - Helm 릴리스 이름 규칙을 조정할 때 쓴다.
  - chart를 다른 이름으로 여러 번 배포할 수 있도록 여지를 둔 것이다.

- `image.repository`, `image.tag`, `image.pullPolicy`
  - 이미지 주소와 버전을 완전히 분리했다.
  - CI/CD에서 가장 자주 바뀌는 값이 tag이기 때문이다.

- `replicaCount: 2`
  - 기본 실험 조건이 2 replica이기 때문이다.

- `service.*`
  - 앱 포트와 Service 포트를 분리해 ingress와 내부 통신 구조를 명확히 했다.

- `app.*`
  - 애플리케이션 실험용 환경변수를 values로 뽑아놨다.
  - 코드 수정 없이 startup/shutdown/cpu/sleep 실험 파라미터를 바꾸려는 목적이다.

- `resources.*`
  - HPA 실험에서 가장 중요한 기준 중 하나라 values로 외부화했다.

- `deployment.*`
  - rollout과 probe 관련 값을 한 덩어리로 묶었다.
  - 운영 튜닝 시 가장 자주 바꾸는 그룹이기 때문이다.

- `ingress.*`
  - 환경에 따라 아예 켜고 끌 수 있게 했다.
  - VM에서는 ingress 없이 시작할 수 있고, EKS에서는 ALB를 켤 수 있다.

- `hpa.*`
  - HPA 실험 파라미터를 외부에서 조절하게 했다.

- `serviceMonitor.*`
  - Prometheus Operator를 쓰는 환경에서만 활성화할 수 있도록 분리했다.

### [helm/traffic-lab/values-dev.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-dev.yaml)

이 파일은 VM, 로컬, 소규모 테스트용이다.

왜 따로 분리했는가:

- VM 3대나 로컬 클러스터는 EKS보다 자원 여유가 적다.
- 처음부터 운영 환경값을 그대로 쓰면 실험이 무거워질 수 있다.

주요 차이와 이유:

- `namespace.name: traffic-lab-dev`
  - 운영 환경과 완전히 분리하기 위해

- `image.tag: dev`
  - 실험용 이미지를 쉽게 구분하기 위해

- `startupDelaySeconds`, `shutdownDrainSeconds` 감소
  - 개발 중에는 피드백 속도가 중요해서 시간을 줄였다.

- `resources` 축소
  - VM 리소스에 맞춘 보수적 설정이다.

- `ingress.enabled: false`
  - VM 환경에서는 먼저 ClusterIP/NodePort/port-forward로 실험하는 편이 단순하다.
  - ingress-nginx를 붙이기 전에도 앱 검증이 가능하다.

- `minReplicas: 1`, `maxReplicas: 3`
  - 자원 제약이 있는 개발 환경에 맞췄다.

즉, `values-dev.yaml`은 학습과 빠른 반복에 맞춘 가벼운 설정이다.

### [helm/traffic-lab/values-eks.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-eks.yaml)

이 파일은 EKS 실험용이다.

왜 따로 분리했는가:

- EKS는 외부 노출, ALB, ECR, Prometheus 수집까지 포함한 좀 더 완성된 환경이기 때문이다.

주요 차이와 이유:

- `image.repository`가 ECR 주소
  - EKS 노드가 바로 pull 가능한 이미지 소스를 명확히 지정한다.

- `ingress.enabled: true`
  - 외부 접근과 ALB 검증이 필요하기 때문이다.

- `ingress.className: alb`
  - AWS Load Balancer Controller와 연동하기 위해

- ALB annotations
  - 인터넷 공개 여부, 타깃 타입, 헬스체크 경로를 명시한다.

- `minReplicas: 2`
  - 가용성을 유지한 상태에서 무중단 배포와 HPA를 보기 위해

- `serviceMonitor.enabled: true`
  - EKS 실험은 관측성이 핵심이므로 기본적으로 수집을 켜두었다.

즉, `values-eks.yaml`은 “실제로 보여줄 환경”에 맞춘 설정이다.

## 5. Helm 템플릿 파일 설명

### [helm/traffic-lab/templates/_helpers.tpl](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/templates/_helpers.tpl)

이 파일은 이름과 라벨 규칙을 공통화한다.

왜 필요한가:

- 모든 리소스에서 이름 규칙이 같아야 관리가 쉽다.
- selector와 label이 어긋나면 Service나 HPA가 동작하지 않을 수 있다.

이 프로젝트는 리소스 이름을 Helm release 기준으로 통일해서, 나중에 같은 chart를 여러 번 배포해도 충돌을 줄이도록 했다.

### [helm/traffic-lab/templates/namespace.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/templates/namespace.yaml)

왜 템플릿에 넣었는가:

- 실습 편의성 때문이다.
- `helm upgrade --install` 한 번으로 namespace까지 같이 준비되게 했다.

다만 운영에서는 namespace를 별도 관리하는 경우도 많다. 그래서 `namespace.create` 옵션을 뒀다.

### [helm/traffic-lab/templates/deployment.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/templates/deployment.yaml)

정적 `k8s/demo-app/deployment.yaml`을 Helm 버전으로 옮긴 파일이다.

왜 템플릿화했는가:

- 이미지 태그가 CI/CD에서 자주 바뀐다.
- startup/shutdown/resources/probe 값이 환경별로 달라진다.
- 운영 중 rollout 파라미터를 자주 조정할 수 있다.

핵심 의도는 변하지 않는다.

- readiness로 준비되지 않은 Pod를 차단
- liveness로 죽은 프로세스 자동 복구
- preStop과 terminationGracePeriod로 배포 중 연결 정리
- requests 기반 HPA 기준 확보

### [helm/traffic-lab/templates/service.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/templates/service.yaml)

왜 별도 템플릿이 필요한가:

- Service 포트나 타입은 환경별로 바뀔 수 있다.
- ingress 없이 내부 접근만 할 수도 있기 때문이다.

현재는 `ClusterIP`를 기본으로 두고 ingress가 앞에서 들어오게 설계했다.

### [helm/traffic-lab/templates/ingress.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/templates/ingress.yaml)

이 파일은 조건부 생성이다.

왜 `if .Values.ingress.enabled`로 감쌌는가:

- VM 환경에서는 ingress 없이도 실험이 가능하다.
- EKS에서는 ALB가 필요하다.

즉, ingress는 필수가 아니라 환경 종속 요소이므로 template 조건문으로 분리한 것이다.

### [helm/traffic-lab/templates/hpa.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/templates/hpa.yaml)

왜 조건부 생성인가:

- HPA 없이 baseline 배포만 먼저 볼 수도 있다.
- 초기 문제 분석 시 replica를 고정해두고 싶은 경우가 있다.

이 프로젝트는 HPA가 핵심이지만, 항상 처음부터 켜놓는 것이 정답은 아니어서 토글 가능하게 했다.

### [helm/traffic-lab/templates/servicemonitor.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/templates/servicemonitor.yaml)

왜 조건부 생성인가:

- Prometheus Operator가 없는 환경에서는 이 리소스 자체가 불필요하다.
- 로컬 또는 경량 VM 환경에서는 monitoring stack 없이 앱만 먼저 올릴 수 있다.

관측성은 중요하지만, 모든 환경에서 강제하면 오히려 배포가 복잡해진다. 그래서 선택형으로 둔 것이다.

## 6. 이 구성이 프로젝트 목표와 어떻게 연결되는가

이 프로젝트의 핵심 목표는 아래 세 가지다.

1. HPA가 실제로 scale-out 하는가
2. rolling update가 무중단에 가깝게 동작하는가
3. 장애 버전 배포 후 빠르게 rollback 할 수 있는가

현재 파일 구조는 이 목표에 맞춰 설계되어 있다.

- HPA는 `requests + cpu-heavy endpoint + hpa.yaml` 조합으로 검증한다.
- 무중단 배포는 `readinessProbe + maxUnavailable: 0 + preStop + terminationGracePeriodSeconds` 조합으로 검증한다.
- 관측성은 `ServiceMonitor + /metrics + Prometheus/Grafana` 조합으로 확보한다.
- 환경 차이는 `values-dev.yaml`과 `values-eks.yaml`로 제어한다.

즉, 이 파일들은 단순 배포 설정이 아니라, `운영 실험이 가능하도록 만든 설정 세트`다.

## 7. 어떤 파일을 먼저 보는 것이 좋은가

처음 읽을 때는 아래 순서를 추천한다.

1. [k8s/demo-app/deployment.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/deployment.yaml)
2. [k8s/demo-app/service.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/service.yaml)
3. [k8s/demo-app/hpa.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/hpa.yaml)
4. [helm/traffic-lab/values.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values.yaml)
5. [helm/traffic-lab/values-dev.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-dev.yaml)
6. [helm/traffic-lab/values-eks.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/values-eks.yaml)
7. [helm/traffic-lab/templates/deployment.yaml](C:/Users/DGSO1/k8s_ToyProject/helm/traffic-lab/templates/deployment.yaml)

이 순서가 좋은 이유는 먼저 Kubernetes 개념을 눈으로 보고, 그 다음 Helm이 그 개념을 어떻게 일반화했는지 이해할 수 있기 때문이다.

## 8. 한 줄 요약

이 프로젝트의 Helm과 Kubernetes 파일은 “앱을 띄우기 위한 YAML”이 아니라, `HPA`, `무중단 배포`, `rollback`, `관측성`을 반복 실험할 수 있게 의도적으로 설계한 운영 실험용 배포 구성이다.
