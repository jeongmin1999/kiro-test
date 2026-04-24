# Cost Management Guide

## 목적

이 문서는 EKS 기반 데모를 진행할 때 불필요한 비용이 커지지 않도록 점검할 항목을 정리한다.

## 주요 비용 항목

- EKS control plane
- managed node group EC2 인스턴스
- ALB
- Amazon ECR 저장소와 이미지 전송
- CloudWatch 로그 및 Container Insights
- Prometheus/Grafana 운영 리소스

## 절감 원칙

- 데모 목적이면 노드 수와 인스턴스 타입을 최소로 시작한다.
- 장시간 부하 테스트를 하지 않을 때는 HPA 최대 replica를 과도하게 높이지 않는다.
- 실험이 끝나면 ALB, node group, 테스트 namespace를 바로 정리한다.
- ECR에는 의미 없는 `latest` 누적 대신 버전 기준 정리 규칙을 둔다.
- CloudWatch 로그 보존 기간을 짧게 설정한다.

## 권장 점검 순서

1. EKS 클러스터와 node group이 현재 필요한 최소 크기인지 확인한다.
2. ALB가 실험 종료 후 남아 있지 않은지 확인한다.
3. `kubectl get hpa -n traffic-lab` 결과와 실제 replica 수를 비교한다.
4. ECR 이미지 태그가 누적되고 있으면 lifecycle policy를 건다.
5. CloudWatch log group 보존 기간과 Container Insights 사용 여부를 확인한다.

## 종료 체크리스트

- 실험용 namespace 삭제 여부 확인
- ALB 삭제 여부 확인
- 사용하지 않는 node group 축소 또는 삭제
- ECR 오래된 이미지 정리
- 결과 파일만 남기고 재실행 리소스는 제거
