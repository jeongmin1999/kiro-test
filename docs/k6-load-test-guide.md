# k6 부하 테스트 가이드

## 1. 이 문서의 목적

이 문서는 이 프로젝트에서 `k6`를 어떻게 설치하고, 어떤 스크립트를 어떤 순서로 실행하고, 결과를 어떻게 해석하는지 정리한 가이드다.

이 프로젝트의 k6 목표는 아래 세 가지다.

- HPA가 실제로 scale-out 하는지 검증
- rolling update 중에도 요청 실패율이 낮게 유지되는지 검증
- rollback 상황에서 장애가 얼마나 빨리 복구되는지 관측

## 2. 추가한 k6 스크립트

이번에 아래 스크립트를 추가했다.

- [k6/baseline-hello.js](C:/Users/DGSO1/k8s_ToyProject/k6/baseline-hello.js)
- [k6/hpa-cpu-heavy.js](C:/Users/DGSO1/k8s_ToyProject/k6/hpa-cpu-heavy.js)
- [k6/hpa-spike-cpu-heavy.js](C:/Users/DGSO1/k8s_ToyProject/k6/hpa-spike-cpu-heavy.js)
- [k6/rollout-and-rollback.js](C:/Users/DGSO1/k8s_ToyProject/k6/rollout-and-rollback.js)
- [k6/sleep-latency.js](C:/Users/DGSO1/k8s_ToyProject/k6/sleep-latency.js)

각 스크립트의 역할은 다르다.

- `baseline-hello.js`
  - 정상 상태 기준선 측정
- `hpa-cpu-heavy.js`
  - CPU 사용률을 올려 HPA scale-out 유도
- `rollout-and-rollback.js`
  - 지속 부하를 유지한 상태에서 rolling update와 rollback 검증
- `sleep-latency.js`
  - 지연 응답 endpoint의 latency 특성 측정

## 3. 왜 이렇게 나눴는가

한 스크립트에 모든 실험을 넣으면 해석이 어려워진다. 이 프로젝트는 `운영 기능 검증`이 목적이기 때문에 시나리오를 분리하는 편이 낫다.

- 기준선 측정은 가볍고 안정적이어야 한다.
- HPA 실험은 CPU를 강하게 써야 한다.
- 배포 실험은 장시간 일정한 부하가 필요하다.
- 지연 실험은 latency 분포를 따로 보는 편이 낫다.

즉, `실험 질문`이 다르므로 `스크립트`도 분리했다.

## 4. k6 설치

### Windows에서 설치

`winget` 사용 예시:

```powershell
winget install k6.k6
```

설치 확인:

```powershell
k6 version
```

### macOS에서 설치

```bash
brew install k6
```

### Linux에서 설치

배포판별로 다르므로 공식 문서를 따르되, 설치 후 아래 확인만 하면 된다.

```bash
k6 version
```

## 5. 실행 전 준비

앱이 먼저 떠 있어야 한다. 로컬이라면:

```powershell
uvicorn app.main:app --host 0.0.0.0 --port 8080
```

또는 Docker:

```powershell
docker run --rm -p 8080:8080 traffic-lab-api:v1
```

또는 EKS/VM 클러스터에서는 Ingress나 NodePort 주소를 준비한다.

예시:

- 로컬: `http://localhost:8080`
- EKS ALB: `http://<alb-dns>`
- VM ingress-nginx: `http://<node-ip>` 또는 `http://<node-ip>:<nodeport>`

이 프로젝트의 모든 k6 스크립트는 `BASE_URL` 환경변수를 받는다.

예시:

```powershell
$env:BASE_URL="http://localhost:8080"
```

## 6. 기본 실행 형식

가장 기본 형식은 아래다.

```powershell
k6 run .\k6\baseline-hello.js
```

환경변수를 같이 넘길 때:

```powershell
$env:BASE_URL="http://localhost:8080"
k6 run .\k6\hpa-cpu-heavy.js
```

결과를 JSON으로 저장할 때:

```powershell
k6 run --summary-export .\results\hpa-summary.json .\k6\hpa-cpu-heavy.js
```

## 7. 스크립트별 설명

### [k6/baseline-hello.js](C:/Users/DGSO1/k8s_ToyProject/k6/baseline-hello.js)

이 스크립트는 `/api/hello`를 대상으로 기준선 응답을 측정한다.

특징:

- `ramping-vus`
- 작은 부하
- 짧은 램프업과 안정 구간
- 엄격한 latency threshold

왜 이렇게 구성했는가:

- 기준선 실험은 서비스 자체가 정상인지 보는 단계이기 때문이다.
- 여기서 이미 latency가 나쁘거나 에러가 발생하면 이후 HPA 실험 해석이 흔들린다.

실행:

```powershell
$env:BASE_URL="http://localhost:8080"
k6 run .\k6\baseline-hello.js
```

봐야 할 것:

- `http_req_failed`
- `p(95)`, `p(99)` latency
- 응답 헤더 `X-App-Version`

### [k6/hpa-cpu-heavy.js](C:/Users/DGSO1/k8s_ToyProject/k6/hpa-cpu-heavy.js)

이 스크립트는 `/api/cpu-heavy`를 호출해 CPU 사용률을 올린다.

특징:

- VU를 단계적으로 올린다.
- steady high load 구간을 길게 둔다.
- HPA가 scale-out 할 시간을 주기 위해 중간 구간을 충분히 확보했다.

왜 이렇게 구성했는가:

- HPA는 즉시 반응하지 않는다.
- Metrics Server 수집 주기, HPA 판단 주기, Pod 스케줄링과 readiness 시간이 모두 필요하다.
- 너무 짧은 부하는 HPA가 늘어나기 전에 끝나버릴 수 있다.

실행:

```powershell
$env:BASE_URL="http://<alb-dns>"
$env:CPU_SECONDS="0.5"
k6 run --summary-export .\results\hpa-summary.json .\k6\hpa-cpu-heavy.js
```

같이 볼 명령:

```powershell
kubectl get hpa -n traffic-lab -w
kubectl get pods -n traffic-lab -w
kubectl top pod -n traffic-lab
```

봐야 할 것:

- replicas 증가 시작 시점
- desired replicas 변화
- scale-out 완료 시점
- scale-out 전후 latency 차이

### [k6/rollout-and-rollback.js](C:/Users/DGSO1/k8s_ToyProject/k6/rollout-and-rollback.js)

이 스크립트는 `/api/hello`에 일정한 부하를 장시간 유지한다.

특징:

- `constant-vus`
- 15분 지속 부하
- 버전 헤더 변경 감지
- 5xx 카운트 기록

왜 이렇게 구성했는가:

- rolling update 검증은 짧은 burst보다 지속 부하가 더 적합하다.
- 배포 중에 버전이 바뀌는지, 그 시점에 실패 요청이 늘어나는지 보는 것이 핵심이다.

실행:

```powershell
$env:BASE_URL="http://<alb-dns>"
k6 run --summary-export .\results\rollout-summary.json .\k6\rollout-and-rollback.js
```

이 스크립트를 돌려둔 상태에서 다른 터미널에서 배포:

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab `
  -f helm/traffic-lab/values-eks.yaml `
  --set image.repository=<aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api `
  --set image.tag=v2 `
  --set app.version=v2
```

봐야 할 것:

- `app_version_changes`
- `http_req_failed`
- `http_req_duration`
- 배포 중 5xx 비율
- readiness 통과 시점

rollback 실험도 같은 방식으로 한다.

1. `rollout-and-rollback.js` 실행
2. `v3-broken` 배포
3. 에러율 또는 readiness 실패 확인
4. `helm rollback` 실행
5. 버전 헤더가 정상 버전으로 돌아오는지 확인

### [k6/sleep-latency.js](C:/Users/DGSO1/k8s_ToyProject/k6/sleep-latency.js)

이 스크립트는 `/api/sleep`에 일정한 arrival rate로 요청을 넣는다.

특징:

- `constant-arrival-rate`
- 응답 지연 endpoint 대상
- latency 분포 측정에 적합

왜 이렇게 구성했는가:

- `/api/sleep`은 CPU보다 대기 시간이 더 중요하다.
- 이런 endpoint는 VU보다 arrival rate 방식이 해석하기 편한 경우가 많다.

실행:

```powershell
$env:BASE_URL="http://<alb-dns>"
$env:SLEEP_MS="300"
k6 run --summary-export .\results\sleep-summary.json .\k6\sleep-latency.js
```

## 8. 가장 추천하는 실행 순서

추천 순서는 아래다.

1. `baseline-hello.js`
2. `sleep-latency.js`
3. `hpa-cpu-heavy.js`
4. `rollout-and-rollback.js`

이 순서가 좋은 이유:

- 먼저 정상 응답 상태를 본다.
- 그 다음 지연 특성을 본다.
- 그 다음 HPA를 검증한다.
- 마지막으로 배포 안정성 실험을 한다.

## 9. HPA 실험 절차

### 1단계

앱과 HPA 상태 확인:

```powershell
kubectl get deploy,hpa,pods -n traffic-lab
kubectl top pod -n traffic-lab
```

### 2단계

k6 실행:

```powershell
$env:BASE_URL="http://<alb-dns>"
$env:CPU_SECONDS="0.5"
k6 run --summary-export .\results\hpa-summary.json .\k6\hpa-cpu-heavy.js
```

### 3단계

관측:

```powershell
kubectl get hpa -n traffic-lab -w
kubectl get pods -n traffic-lab -w
kubectl top pod -n traffic-lab
```

### 4단계

기록:

- 실험 시작 시간
- desired replica 증가 시간
- 실제 Pod Ready 완료 시간
- 최고 replica 수
- scale-in 시작 시간

## 10. rolling update 실험 절차

### 1단계

지속 부하 시작:

```powershell
$env:BASE_URL="http://<alb-dns>"
k6 run --summary-export .\results\rollout-summary.json .\k6\rollout-and-rollback.js
```

### 2단계

다른 터미널에서 새 버전 배포:

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab `
  -f helm/traffic-lab/values-eks.yaml `
  --set image.repository=<aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api `
  --set image.tag=v2 `
  --set app.version=v2
```

### 3단계

같이 관측:

```powershell
kubectl rollout status deployment/traffic-lab-traffic-lab -n traffic-lab
kubectl get pods -n traffic-lab -w
```

### 4단계

확인:

- 배포 중 실패율
- 버전 변경 시점
- readiness 통과 전 트래픽 유입 여부
- v1에서 v2로 전환되는 동안 latency spike 여부

## 11. rollback 실험 절차

### 1단계

지속 부하 유지:

```powershell
$env:BASE_URL="http://<alb-dns>"
k6 run --summary-export .\results\rollback-summary.json .\k6\rollout-and-rollback.js
```

### 2단계

문제 버전 배포:

```powershell
helm upgrade --install traffic-lab helm/traffic-lab `
  --namespace traffic-lab `
  -f helm/traffic-lab/values-eks.yaml `
  --set image.repository=<aws_account_id>.dkr.ecr.ap-northeast-2.amazonaws.com/traffic-lab-api `
  --set image.tag=v3-broken `
  --set app.version=v3-broken
```

### 3단계

문제 확인 후 rollback:

```powershell
helm history traffic-lab -n traffic-lab
helm rollback traffic-lab 1 -n traffic-lab
```

### 4단계

확인:

- 장애 감지 시간
- rollback 시작 시간
- rollback 완료 시간
- 정상 버전 복귀 시점
- 복구 전후 error rate 차이

## 12. 결과 저장 추천

결과를 남길 폴더 생성:

```powershell
New-Item -ItemType Directory -Force results
```

요약 저장 예시:

```powershell
k6 run --summary-export .\results\baseline-summary.json .\k6\baseline-hello.js
k6 run --summary-export .\results\sleep-summary.json .\k6\sleep-latency.js
k6 run --summary-export .\results\hpa-summary.json .\k6\hpa-cpu-heavy.js
k6 run --summary-export .\results\rollout-summary.json .\k6\rollout-and-rollback.js
```

추가로 터미널 출력도 저장하려면:

```powershell
k6 run .\k6\hpa-cpu-heavy.js *> .\results\hpa-console.txt
```

## 13. 자주 막히는 지점

### HPA가 안 늘어남

원인 후보:

- Metrics Server 미설치
- CPU request 미설정
- `CPU_SECONDS` 값이 너무 낮음
- 부하 구간이 너무 짧음

확인:

```powershell
kubectl top pod -n traffic-lab
kubectl describe hpa traffic-lab-traffic-lab -n traffic-lab
```

### k6는 성공인데 Grafana에서 변화가 안 보임

원인 후보:

- Prometheus scrape 주기 지연
- 대시보드 시간 범위 불일치
- ServiceMonitor 라벨 미일치

확인:

```powershell
kubectl get servicemonitor -n traffic-lab
kubectl describe servicemonitor traffic-lab-traffic-lab -n traffic-lab
```

### rollout 중 에러가 발생함

원인 후보:

- readinessProbe가 너무 느슨함
- preStop 대기 부족
- terminationGracePeriodSeconds 부족

확인:

```powershell
kubectl describe deploy traffic-lab-traffic-lab -n traffic-lab
kubectl get pods -n traffic-lab -w
```

## 14. 관련 문서

- [docs/start-from-scratch-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/start-from-scratch-guide.md)
- [docs/application-implementation-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/application-implementation-guide.md)
- [docs/helm-and-k8s-file-explanation.md](C:/Users/DGSO1/k8s_ToyProject/docs/helm-and-k8s-file-explanation.md)
- [docs/grafana-dashboard-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/grafana-dashboard-guide.md)
- [results/experiment-report-template.md](C:/Users/DGSO1/k8s_ToyProject/results/experiment-report-template.md)

## 15. 한 줄 정리

이 프로젝트의 k6는 단순히 트래픽을 때리는 도구가 아니라, `HPA`, `무중단 배포`, `rollback`을 정량적으로 설명할 수 있게 만드는 실험 드라이버다.
