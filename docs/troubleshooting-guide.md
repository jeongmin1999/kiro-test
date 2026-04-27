# Troubleshooting Guide

## 앱이 Ready 되지 않을 때

- `kubectl get pods -n traffic-lab`
- `kubectl describe pod <pod-name> -n traffic-lab`
- `kubectl logs <pod-name> -n traffic-lab`
- `/ready` 응답이 503이면 startup delay나 shutdown drain 상태를 먼저 확인한다.

## Rolling Update가 오래 걸릴 때

- `kubectl rollout status deployment/traffic-lab-traffic-lab -n traffic-lab`
- `kubectl describe deployment traffic-lab-traffic-lab -n traffic-lab`
- readinessProbe가 통과하지 못하면 old pod가 유지되므로 probe 설정과 앱 응답을 같이 본다.

## HPA가 동작하지 않을 때

- `kubectl get hpa -n traffic-lab`
- `kubectl describe hpa -n traffic-lab`
- `kubectl top pod -n traffic-lab`
- metrics-server 설치 여부를 먼저 확인한다.

## Ingress 또는 ALB가 붙지 않을 때

- `kubectl get ingress -n traffic-lab`
- `kubectl describe ingress traffic-lab-traffic-lab -n traffic-lab`
- AWS Load Balancer Controller 설치와 annotation 값을 확인한다.

## Prometheus 타깃이 보이지 않을 때

- `kubectl get servicemonitor -n traffic-lab`
- `kubectl describe servicemonitor traffic-lab-traffic-lab -n traffic-lab`
- `serviceMonitor.labels.release` 값이 Prometheus release와 일치하는지 본다.

## GitHub Actions 배포가 실패할 때

- `AWS_ROLE_TO_ASSUME` secret 존재 여부 확인
- workflow의 `EKS_CLUSTER_NAME` placeholder 교체 여부 확인
- ECR 권한과 EKS 접근 권한이 같은 role에 포함됐는지 확인
- 실패 시 워크플로의 rollout/diagnostics 로그를 먼저 확인

## Linux/bash에서 문서 명령이 그대로 안 될 때

- PowerShell 예시의 줄연결 문자 `` ` `` 는 bash에서 동작하지 않는다.
- bash에서는 줄바꿈에 `\` 를 사용하거나 한 줄로 실행한다.
- VM에서 Kubernetes가 아직 없으면 Helm 배포 전에 [vm-k8s-bootstrap-guide.md](C:/Users/DGSO1/k8s_ToyProject/docs/vm-k8s-bootstrap-guide.md)를 먼저 따라야 한다.

예시:

```bash
docker run --rm -p 8080:8080 \
  -e APP_VERSION=v1 \
  -e APP_STARTUP_DELAY_SECONDS=5 \
  -e APP_SHUTDOWN_DRAIN_SECONDS=10 \
  traffic-lab-api:v1
```
