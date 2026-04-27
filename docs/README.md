# EKS HPA Zero-Downtime Project Docs

이 디렉터리는 `traffic-lab-api`를 기준으로 HPA, rolling update, rollback, 관측성, GitHub Actions 배포까지 설명하는 문서 모음이다.

## 문서 목록

- [architecture-and-usage-flow.md](./architecture-and-usage-flow.md)
- [application-implementation-guide.md](./application-implementation-guide.md)
- [helm-and-k8s-file-explanation.md](./helm-and-k8s-file-explanation.md)
- [helm-and-cicd-guide.md](./helm-and-cicd-guide.md)
- [k6-load-test-guide.md](./k6-load-test-guide.md)
- [start-from-scratch-guide.md](./start-from-scratch-guide.md)
- [vm-k8s-bootstrap-guide.md](./vm-k8s-bootstrap-guide.md)
- [eks-bootstrap-guide.md](./eks-bootstrap-guide.md)
- [deployment-guide.md](./deployment-guide.md)
- [troubleshooting-guide.md](./troubleshooting-guide.md)
- [cost-management-guide.md](./cost-management-guide.md)
- [deliverables-checklist.md](./deliverables-checklist.md)

## 읽는 순서

1. 전체 흐름은 [architecture-and-usage-flow.md](./architecture-and-usage-flow.md)
2. 처음부터 재현하려면 [start-from-scratch-guide.md](./start-from-scratch-guide.md)
3. VM에서 클러스터까지 직접 올리려면 [vm-k8s-bootstrap-guide.md](./vm-k8s-bootstrap-guide.md)
4. AWS/EKS 준비는 [eks-bootstrap-guide.md](./eks-bootstrap-guide.md)
5. 배포만 빠르게 보려면 [deployment-guide.md](./deployment-guide.md)
6. CI/CD와 Helm 값은 [helm-and-cicd-guide.md](./helm-and-cicd-guide.md)
7. 실험 실행은 [k6-load-test-guide.md](./k6-load-test-guide.md)
8. 장애 대응은 [troubleshooting-guide.md](./troubleshooting-guide.md)
