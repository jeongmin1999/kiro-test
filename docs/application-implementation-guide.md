# 실험용 애플리케이션 구현 및 활용 가이드

## 1. 구현한 애플리케이션

이 저장소에는 `traffic-lab-api`라는 FastAPI 기반 실험용 애플리케이션을 추가했다.

파일 위치:

- [app/main.py](C:/Users/DGSO1/k8s_ToyProject/app/main.py)
- [app/requirements.txt](C:/Users/DGSO1/k8s_ToyProject/app/requirements.txt)
- [Dockerfile](C:/Users/DGSO1/k8s_ToyProject/Dockerfile)

이 앱은 일반적인 CRUD 예제가 아니라, `HPA`, `무중단 배포`, `rollback`, `Prometheus 수집`, `readiness 제어`를 검증하기 위해 만든 `운영 실험용 API`다.

## 2. 왜 이 앱이 이 프로젝트에 가장 적합한가

이 프로젝트의 핵심은 비즈니스 기능이 아니라 운영 기능 검증이다. 그래서 아래 조건을 충족하는 앱이 가장 적합하다.

- stateless 구조라서 배포와 스케일링 실험이 단순해야 한다.
- CPU 부하를 의도적으로 만들 수 있어야 HPA가 명확히 반응한다.
- readiness를 의도적으로 제어할 수 있어야 rolling update와 rollback을 실험할 수 있다.
- `/metrics`를 노출해서 Prometheus가 바로 수집할 수 있어야 한다.
- 버전과 hostname을 응답에 넣어 트래픽 전환 상태를 추적할 수 있어야 한다.

`traffic-lab-api`는 이 조건을 모두 만족한다.

## 3. 주요 엔드포인트

- `GET /healthz`
  - livenessProbe 용도
- `GET /ready`
  - readinessProbe 용도
- `GET /metrics`
  - Prometheus scrape 용도
- `GET /api/hello`
  - 기본 정상 응답 확인
- `GET /api/cpu-heavy?seconds=0.5`
  - CPU 부하 유도, HPA 실험 핵심
- `GET /api/sleep?ms=300`
  - 지연 상황 재현
- `GET /api/error?status_code=500`
  - 에러율 증가 및 장애 상황 재현
- `POST /admin/readiness?ready=false`
  - readiness 강제 변경 실험
- `GET /api/status`
  - 버전, readiness, hostname, uptime 확인

## 4. 이 앱으로 할 수 있는 실험

### HPA 실험

`/api/cpu-heavy`에 지속 부하를 주면 CPU 사용률이 올라간다. 이때 HPA가 `2 -> 4 -> 6` 식으로 scale-out 되는지 확인할 수 있다.

확인 포인트:

- CPU 70% 초과 시점
- HPA desired replicas 증가 시점
- scale-out 전후 p95 latency 차이
- 부하 제거 후 scale-in 시간

### 무중단 배포 실험

`APP_STARTUP_DELAY_SECONDS`를 설정하면 새 Pod가 바로 ready 상태가 되지 않는다. 이 덕분에 readinessProbe가 제대로 동작하는지 검증할 수 있다.

확인 포인트:

- 새 Pod readiness 통과 전까지 기존 Pod가 트래픽을 처리하는지
- rolling update 중 5xx가 거의 없는지
- 버전 header가 점진적으로 바뀌는지

### 롤백 실험

새 버전에서 readiness를 실패하게 만들거나, `/api/error` 호출 비중을 높이는 방식으로 비정상 버전을 흉내낼 수 있다.

확인 포인트:

- 비정상 버전 감지 시간
- rollback 시작 시간
- rollback 완료 시간
- rollback 중 availability

## 5. 로컬 실행 방법

### 직접 실행

```powershell
python -m venv venv
venv\Scripts\Activate.ps1
pip install -r app/requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8080
```

브라우저 또는 curl 테스트:

```powershell
curl http://localhost:8080/healthz
curl http://localhost:8080/ready
curl http://localhost:8080/api/hello
curl "http://localhost:8080/api/cpu-heavy?seconds=0.5"
curl http://localhost:8080/metrics
```

### Docker 실행

```powershell
docker build -t traffic-lab-api:v1 .
docker run --rm -p 8080:8080 `
  -e APP_VERSION=v1 `
  -e APP_STARTUP_DELAY_SECONDS=5 `
  -e APP_SHUTDOWN_DRAIN_SECONDS=10 `
  traffic-lab-api:v1
```

## 6. 이미지를 만들어 올리는 방법

이 프로젝트에서는 `내가 만든 이미지`를 레지스트리에 올리고, 그 이미지를 온프레미스 Kubernetes와 EKS가 공통으로 쓰는 방식이 가장 좋다.

### 로컬 이미지 빌드

```powershell
docker build -t traffic-lab-api:v1 .
```

### ECR로 push

예시:

```powershell
aws ecr get-login-password --region ap-northeast-2 | docker login --username AWS --password-stdin <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com
docker tag traffic-lab-api:v1 <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api:v1
docker push <aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api:v1
```

권장 태그 전략:

- `v1`, `v2`, `v3-broken`
- 또는 git commit SHA

예시:

- `traffic-lab-api:3f8d2ab`
- `traffic-lab-api:v2`

## 7. Kubernetes에서 활용하는 방법

예시 매니페스트는 아래에 추가했다.

- [k8s/demo-app/namespace.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/namespace.yaml)
- [k8s/demo-app/deployment.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/deployment.yaml)
- [k8s/demo-app/service.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/service.yaml)
- [k8s/demo-app/hpa.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/hpa.yaml)
- [k8s/demo-app/servicemonitor.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/servicemonitor.yaml)
- [k8s/demo-app/ingress-alb.yaml](C:/Users/DGSO1/k8s_ToyProject/k8s/demo-app/ingress-alb.yaml)

`deployment.yaml`의 `REPLACE_WITH_IMAGE`를 실제 ECR 이미지로 바꾸면 된다.

```powershell
kubectl apply -f k8s/demo-app/namespace.yaml
kubectl apply -f k8s/demo-app/deployment.yaml
kubectl apply -f k8s/demo-app/service.yaml
kubectl apply -f k8s/demo-app/hpa.yaml
kubectl apply -f k8s/demo-app/servicemonitor.yaml
kubectl apply -f k8s/demo-app/ingress-alb.yaml
```

## 8. EKS에서 이 앱을 어떻게 활용하는가

EKS에서는 이 앱이 아래 역할을 한다.

- `/api/cpu-heavy`: HPA scale-out 트리거
- `/ready`: readinessProbe 기반 무중단 배포 검증
- `/metrics`: Prometheus/Grafana 관측
- `X-App-Version` 헤더: 배포 중 버전 전환 확인
- `APP_STARTUP_DELAY_SECONDS`: 새 버전 readiness 지연 재현
- `APP_SHUTDOWN_DRAIN_SECONDS`: graceful shutdown 실험

즉, 이 애플리케이션 하나로 다음 실험을 모두 할 수 있다.

- 부하 증가 시 자동 확장
- 지속 부하 중 rolling update
- 장애 버전 배포 후 rollback
- Prometheus 기반 시계열 분석

## 9. 버전 운영 예시

### v1

- `APP_VERSION=v1`
- 기본 정상 버전

### v2

- `APP_VERSION=v2`
- startup delay를 조금 주어 readiness 동작 확인

### v3-broken

아래 중 하나로 장애 버전을 만든다.

- startup delay를 과도하게 증가
- readiness를 false로 유지하는 코드 변경
- 의도적으로 오류를 자주 반환하는 변경

이렇게 버전을 나누면 `v1 -> v2 rolling update`, `v3-broken 배포 -> rollback` 흐름을 쉽게 시연할 수 있다.

## 10. 권장 실험 흐름

1. 로컬에서 앱 실행
2. Docker 이미지 빌드
3. ECR push
4. EKS Deployment에 새 이미지 적용
5. `/api/hello`와 `X-App-Version`으로 배포 확인
6. `/api/cpu-heavy`로 HPA 유도
7. Prometheus/Grafana에서 replica, CPU, latency 관측
8. v2 rolling update 중 지속 부하 유지
9. v3-broken 배포 후 rollback

## 11. 이 앱을 발표에서 어떻게 설명하면 좋은가

아래 식으로 설명하면 된다.

`traffic-lab-api`는 비즈니스 기능 구현용 서비스가 아니라 Kubernetes 운영 기능 검증을 위한 실험용 API다. CPU 부하, 응답 지연, 의도적 오류, readiness 제어, Prometheus metrics를 한 앱에 통합해서 HPA, 무중단 배포, 롤백, 관측성을 같은 워크로드로 반복 검증할 수 있게 설계했다.
