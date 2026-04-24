# Grafana 대시보드 구성 가이드

## 1. 이 문서의 목적

이 문서는 이 프로젝트에서 Grafana 대시보드를 어떻게 구성하면 좋은지 정리한 가이드다.

핵심 목표는 단순히 그래프를 많이 띄우는 것이 아니다. 아래 질문에 답할 수 있어야 한다.

- 부하가 올라갈 때 HPA는 언제 반응했는가
- scale-out 전후 latency와 error rate는 어떻게 바뀌었는가
- rolling update 중 실제 요청 실패는 있었는가
- rollback 이후 정상 상태로 얼마나 빨리 복구되었는가

즉, 이 대시보드는 예쁜 화면용이 아니라 `실험 설명용`이다.

## 2. 추천 대시보드 구성

이 프로젝트에서는 최소 4개의 대시보드를 추천한다.

1. Service Overview
2. Kubernetes Workload
3. HPA Scaling
4. Deployment and Rollback

## 3. Dashboard 1: Service Overview

이 대시보드는 애플리케이션 자체의 사용자 관점 지표를 본다.

추천 패널:

- Request rate
  - 초당 요청 수
- Error rate
  - 4xx, 5xx 비율
- p50 latency
  - 일반 응답 시간
- p95 latency
  - 체감 성능 변화를 보기 위한 핵심 지표
- p99 latency
  - tail latency 확인
- In-progress requests
  - 순간 처리량 압력 확인

왜 필요한가:

- HPA가 늘어났는지만 보면 의미가 약하다.
- 실제로 사용자 체감 성능이 좋아졌는지 봐야 한다.

추천 해석 방식:

- `RPS 증가 + p95 급등 + replicas 증가`가 같이 보이면 HPA 반응 이전 병목이 있다는 뜻이다.
- `replicas 증가 후 p95 하락`이 보이면 scale-out 효과를 설명하기 좋다.

## 4. Dashboard 2: Kubernetes Workload

이 대시보드는 Kubernetes 레벨에서 워크로드 상태를 본다.

추천 패널:

- Deployment desired replicas
- Deployment available replicas
- Pod running count
- Pod restart count
- Pod CPU usage
- Pod memory usage
- Node CPU usage
- Node memory usage

왜 필요한가:

- 서비스 성능 변화가 앱 문제인지, Pod 상태 문제인지, 노드 자원 문제인지 구분해야 하기 때문이다.

추천 해석 방식:

- p95가 올라가는데 CPU가 낮으면 CPU 병목이 아닐 수 있다.
- restart count가 늘면 liveness 또는 애플리케이션 불안정성이 원인일 수 있다.
- node 자원이 꽉 차면 HPA가 desired replicas를 올려도 실제 Pod가 늦게 뜰 수 있다.

## 5. Dashboard 3: HPA Scaling

이 대시보드는 HPA 동작만 집중해서 본다.

추천 패널:

- HPA current replicas
- HPA desired replicas
- CPU current utilization
- CPU target utilization
- Scale events timeline
- Pod readiness timeline

왜 필요한가:

- HPA 실험에서는 scale-out 타이밍 자체가 결과이기 때문이다.

추천 해석 방식:

- CPU가 target을 넘은 시점과 desired replicas가 증가한 시점 사이 간격을 본다.
- desired replicas 증가 후 actual ready pods 증가까지의 시간도 별도 기록한다.
- scale-in은 scale-out보다 느릴 수 있으므로 그 지연도 확인한다.

## 6. Dashboard 4: Deployment and Rollback

이 대시보드는 무중단 배포와 rollback 실험을 위한 것이다.

추천 패널:

- HTTP 5xx count
- Request success rate
- Version transition count
- Available replicas during rollout
- Pod readiness state
- Deployment rollout progress
- Rollback execution marker

왜 필요한가:

- rolling update에서는 단순 평균 응답보다 `배포 중 실패 여부`가 더 중요하다.
- rollback 실험에서는 장애 감지부터 정상 복구까지 시간 흐름을 설명해야 한다.

추천 해석 방식:

- 배포 시작 시점 전후로 5xx가 튀는지 확인한다.
- readiness가 false인 새 Pod가 ready 되기 전 old Pod가 내려가면 설정이 잘못된 것이다.
- rollback 후 error rate가 빠르게 정상화되는지 본다.

## 7. 이 프로젝트에서 특히 중요한 패널

많은 패널보다 아래 6개가 더 중요하다.

- p95 latency
- error rate
- HPA desired replicas
- HPA current replicas
- pod ready count
- pod CPU usage

이 6개만 제대로 보이게 해도 발표와 리포트 설명이 충분히 가능하다.

## 8. 앱 메트릭과 Kubernetes 메트릭을 같이 봐야 하는 이유

이 프로젝트는 단순 성능 테스트가 아니다. `운영 기능이 서비스 품질에 미치는 영향`을 보는 프로젝트다. 그래서 아래처럼 연결해서 봐야 한다.

- 앱 메트릭
  - latency
  - RPS
  - error rate
- Kubernetes 메트릭
  - replicas
  - CPU
  - readiness
  - restart count

이 둘을 분리해서 보면 원인과 결과 설명이 약해진다.

예시:

- 앱 쪽에서는 p95가 올랐다.
- Kubernetes 쪽에서는 CPU가 target을 넘었고 HPA desired replicas가 증가했다.
- 몇 초 뒤 actual ready pods가 늘었고 p95가 내려갔다.

이렇게 연결돼야 HPA 효과를 설명할 수 있다.

## 9. 패널 배치 추천

### 첫 줄

- RPS
- error rate
- p95 latency
- p99 latency

첫 줄은 서비스 품질을 바로 보여주는 패널이 좋다.

### 둘째 줄

- current replicas
- desired replicas
- pod ready count
- pod restart count

둘째 줄은 Kubernetes 동작 상태를 본다.

### 셋째 줄

- pod CPU
- pod memory
- node CPU
- node memory

셋째 줄은 자원 상태를 본다.

### 넷째 줄

- rollout progress
- version transition
- 5xx count during deployment
- rollback marker

넷째 줄은 배포 실험 전용으로 쓰는 편이 좋다.

## 10. 실험별로 봐야 할 패널

### baseline 실험

- RPS
- p95 latency
- error rate

이 실험은 기준선 확보가 목적이므로 간단히 본다.

### sleep latency 실험

- p50 latency
- p95 latency
- p99 latency
- in-progress requests

이 실험은 tail latency 확인이 핵심이다.

### HPA 실험

- CPU current utilization
- CPU target utilization
- desired replicas
- current replicas
- p95 latency
- error rate

### rolling update 실험

- 5xx count
- success rate
- available replicas
- pod readiness
- version transition

### rollback 실험

- error rate
- rollout progress
- rollback marker
- ready pod count
- p95 latency

## 11. 그래프를 해석할 때 자주 하는 실수

### p95만 보고 replicas를 안 보는 경우

이러면 HPA가 실제로 기여했는지 설명이 안 된다.

### current replicas만 보고 desired replicas를 안 보는 경우

이러면 HPA 판단 시점과 실제 Pod 준비 완료 시점을 구분할 수 없다.

### 평균 latency만 보는 경우

토이 프로젝트에서도 tail latency가 더 설명력이 좋다. p95, p99를 같이 봐야 한다.

### 배포 실험에서 error rate만 보는 경우

readiness timeline과 available replicas를 같이 봐야 원인을 설명할 수 있다.

## 12. 스크린샷 추천 시점

발표나 리포트용으로 아래 시점의 스크린샷을 남기는 것이 좋다.

- baseline 정상 상태
- HPA scale-out 직전
- HPA scale-out 완료 직후
- rolling update 진행 중
- 장애 버전 배포 직후
- rollback 완료 직후

## 13. 최소 권장 결과 캡처 세트

아래 4장만 있어도 결과 설명이 가능하다.

1. baseline overview
2. HPA scale-out before/after
3. rolling update during load
4. rollback recovery

## 14. 관련 문서

- [docs/k6-load-test-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/k6-load-test-guide.md)
- [docs/helm-and-k8s-file-explanation.md](C:/Users/DGSO1/k8s_ToyProject/docs/helm-and-k8s-file-explanation.md)
- [docs/start-from-scratch-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/start-from-scratch-guide.md)
- [docs/grafana-dashboard-import-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/grafana-dashboard-import-guide.md)
- [grafana/dashboards/service-overview.json](C:/Users/DGSO1/k8s_ToyProject/grafana/dashboards/service-overview.json)
- [grafana/dashboards/hpa-scaling.json](C:/Users/DGSO1/k8s_ToyProject/grafana/dashboards/hpa-scaling.json)
- [grafana/dashboards/deployment-and-rollback.json](C:/Users/DGSO1/k8s_ToyProject/grafana/dashboards/deployment-and-rollback.json)

## 15. 한 줄 요약

Grafana 대시보드는 많이 띄우는 것이 중요한 것이 아니라, `latency`, `error rate`, `replicas`, `CPU`, `readiness`를 같은 시간축에서 연결해 실험 결과를 설명할 수 있게 구성하는 것이 중요하다.
