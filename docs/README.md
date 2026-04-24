# EKS HPA Zero-Downtime Project Docs

이 폴더는 3명이 함께 진행하는 것을 기준으로 프로젝트 볼륨을 확장하고, 역할을 나누어 병렬로 작업하기 위한 문서 모음이다.

## 문서 목록

- [전체 아키텍처와 사용 흐름](./architecture-and-usage-flow.md)
- [프로젝트 볼륨 확장안](./project-scope-expansion.md)
- [3인 역할 분담 및 협업 방식](./team-collaboration-plan.md)
- [주차별 실행 로드맵](./execution-roadmap.md)
- [산출물 및 완료 기준 체크리스트](./deliverables-checklist.md)

## 권장 진행 방식

이 프로젝트는 단순히 EKS에 애플리케이션을 배포하는 프로젝트가 아니라, 아래 내용을 실험과 수치로 검증하는 운영 중심 프로젝트로 확장한다.

- 트래픽 증가 시 HPA가 실제로 서비스 품질을 개선하는지 검증
- rolling update가 지속 트래픽 상황에서도 요청 실패를 최소화하는지 검증
- 문제가 있는 버전 배포 시 빠르게 감지하고 롤백할 수 있는지 검증
- Prometheus, Grafana, CloudWatch, k6 결과를 연결해 설명 가능한 결과 문서를 작성
- GitHub Actions, ECR, Helm 또는 Argo CD를 통해 재현 가능한 배포 흐름 구성

팀원 3명은 각각 애플리케이션/배포, 인프라/Kubernetes, 관측/실험 영역을 맡되, 주차별 통합 시점에서는 함께 결과를 검증한다.
