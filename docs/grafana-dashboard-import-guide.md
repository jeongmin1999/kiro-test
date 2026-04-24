# Grafana 대시보드 Import 가이드

## 1. 추가된 JSON 파일

이번에 바로 import 가능한 초안 대시보드 JSON을 추가했다.

- [grafana/dashboards/service-overview.json](C:/Users/DGSO1/k8s_ToyProject/grafana/dashboards/service-overview.json)
- [grafana/dashboards/hpa-scaling.json](C:/Users/DGSO1/k8s_ToyProject/grafana/dashboards/hpa-scaling.json)
- [grafana/dashboards/deployment-and-rollback.json](C:/Users/DGSO1/k8s_ToyProject/grafana/dashboards/deployment-and-rollback.json)

이 대시보드들은 아래 전제를 둔다.

- Prometheus datasource가 Grafana에 연결되어 있다.
- `kube-state-metrics` 메트릭이 수집된다.
- 앱의 `traffic_lab_*` 메트릭이 Prometheus에 scrape 된다.

## 2. 왜 JSON 초안으로 넣었는가

대시보드 설명 문서만 있으면 결국 손으로 다시 만들게 된다. 그래서 이 프로젝트는 아래 두 단계로 나눴다.

- [docs/grafana-dashboard-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/grafana-dashboard-guide.md)
  - 어떤 패널을 왜 봐야 하는지 설명
- `grafana/dashboards/*.json`
  - 실제 import 가능한 초안

즉, 설명과 실행 파일을 같이 둔 것이다.

## 3. Grafana에서 import 하는 방법

Grafana 접속 후 아래 순서로 진행한다.

1. Dashboards
2. New
3. Import
4. JSON 파일 업로드
5. Prometheus datasource 선택
6. Import 완료

파일별로 반복하면 된다.

## 4. 추천 import 순서

1. `service-overview.json`
2. `hpa-scaling.json`
3. `deployment-and-rollback.json`

이 순서가 좋은 이유:

- 먼저 서비스 품질 지표를 보고
- 그 다음 HPA 동작을 보고
- 마지막으로 배포 안정성을 보는 흐름이 자연스럽기 때문이다.

## 5. 각 대시보드가 보는 메트릭

### Service Overview

- `traffic_lab_http_requests_total`
- `traffic_lab_http_request_duration_seconds_bucket`
- `traffic_lab_in_progress_requests`

### HPA Scaling

- `kube_horizontalpodautoscaler_status_current_replicas`
- `kube_horizontalpodautoscaler_status_desired_replicas`
- `container_cpu_usage_seconds_total`
- `kube_pod_container_resource_requests`
- `kube_pod_status_ready`

### Deployment and Rollback

- `traffic_lab_http_requests_total`
- `traffic_lab_readiness_state`
- `kube_deployment_spec_replicas`
- `kube_deployment_status_replicas_available`
- `kube_deployment_status_replicas_updated`
- `kube_pod_status_ready`

## 6. 변수 사용 방식

대시보드에는 아래 변수들이 들어 있다.

- `namespace`
- `deployment`
- `hpa`
- `pod`

왜 넣었는가:

- 같은 클러스터에서 다른 namespace로도 쉽게 재사용하려고
- Pod나 deployment 이름이 달라져도 대시보드를 고정 파일로 다시 안 만들기 위해

## 7. 주의할 점

### namespace 라벨

Prometheus 수집 방식에 따라 앱 메트릭에 `namespace` 라벨이 붙어야 한다. 일반적으로 Kubernetes service discovery 기반이면 붙는다.

만약 안 붙는다면 JSON 내부 쿼리에서 `namespace=~"$namespace"` 필터를 제거하거나 조정해야 한다.

### kube-state-metrics 이름 차이

배포 환경에 따라 일부 metric 이름이 다를 수 있다. 이 경우 아래 계열 메트릭부터 먼저 확인한다.

```powershell
kubectl get pods -n monitoring
```

Prometheus UI에서 확인:

- `kube_horizontalpodautoscaler_status_current_replicas`
- `kube_deployment_status_replicas_available`
- `kube_pod_status_ready`

### k6 메트릭

현재 대시보드는 `k6 -> Prometheus remote write`까지는 전제로 하지 않는다. 즉, k6 자체 메트릭보다 앱과 Kubernetes 메트릭을 중심으로 본다.

이 프로젝트에서는 그 쪽이 우선순위가 더 높다.

## 8. 가장 먼저 확인할 대시보드

실험 시작 전에 아래 두 패널이 정상으로 뜨는지 먼저 보면 된다.

- `Traffic Lab - Service Overview`
- `Traffic Lab - HPA Scaling`

여기서 값이 안 뜨면 Prometheus scrape나 namespace 필터부터 확인하는 편이 맞다.

## 9. 관련 문서

- [docs/grafana-dashboard-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/grafana-dashboard-guide.md)
- [docs/k6-load-test-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/k6-load-test-guide.md)
- [results/experiment-report-template.md](C:/Users/DGSO1/k8s_ToyProject/results/experiment-report-template.md)

## 10. 한 줄 정리

이 JSON 파일들은 완성형 정답이라기보다, 이 프로젝트의 `HPA`, `무중단 배포`, `rollback` 실험을 빠르게 시각화하기 위한 실전용 초안이다.
