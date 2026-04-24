# Grafana Dashboards

이 폴더에는 Grafana에 import할 수 있는 대시보드 JSON 초안이 들어 있다.

파일:

- `service-overview.json`
- `hpa-scaling.json`
- `deployment-and-rollback.json`

기본 전제:

- Prometheus datasource 이름은 import 시 지정한다.
- `kube-state-metrics`와 node/pod 메트릭이 수집되고 있다.
- 앱 메트릭 `traffic_lab_*`가 Prometheus에 수집되고 있다.

추천 import 순서:

1. `service-overview.json`
2. `hpa-scaling.json`
3. `deployment-and-rollback.json`
