# Deliverables Checklist

저장소 기준으로 확인 가능한 항목은 체크했고, 실제 AWS/EKS 환경에서만 검증 가능한 항목은 남겨둔다.

## 1. 코드 산출물

- [x] API 서버 코드
- [x] `/healthz` endpoint
- [x] `/ready` endpoint
- [x] `/metrics` endpoint
- [x] `/api/hello` endpoint
- [x] `/api/cpu-heavy` endpoint
- [x] `/api/sleep` endpoint
- [x] 오류 유도 endpoint 또는 오류 버전 실험 흐름
- [x] graceful shutdown 처리
- [x] Dockerfile
- [x] k6 script

## 2. Kubernetes 산출물

- [x] namespace manifest
- [x] deployment manifest 또는 Helm template
- [x] service manifest
- [x] ingress manifest
- [x] hpa manifest
- [x] configmap manifest
- [x] secret manifest 예시
- [x] PodDisruptionBudget 적용
- [x] Helm values dev/staging 분리
- [x] rollback 명령 문서

## 3. AWS/EKS 산출물

- [ ] EKS 클러스터 생성 기록
- [ ] Managed Node Group 구성 기록
- [ ] AWS Load Balancer Controller 설치 기록
- [ ] ALB DNS 접근 확인
- [ ] ECR repository 실환경 확인
- [ ] IAM role 또는 service account 설정 기록

## 4. CI/CD 산출물

- [x] GitHub Actions build workflow
- [x] Docker image build
- [x] ECR push
- [x] commit SHA image tag
- [x] EKS deploy workflow
- [x] rollout status 확인
- [x] 실패 시 pipeline 진단 처리
- [x] PR/Push용 CI 검증 workflow

## 5. 관측성 산출물

- [ ] Metrics Server 실환경 확인
- [ ] kube-prometheus-stack 실환경 확인
- [ ] Prometheus target 확인
- [x] Grafana service overview dashboard
- [x] Kubernetes workload dashboard
- [x] HPA dashboard
- [x] deployment/rollback dashboard
- [ ] CloudWatch 로그 또는 Container Insights 적용

## 6. 실험 산출물

- [ ] baseline load test 결과
- [ ] spike load test 결과
- [ ] sustained traffic load test 결과
- [ ] HPA scale-out 시간
- [ ] HPA scale-in 시간
- [ ] rolling update 중 5xx 비율
- [ ] rolling update 중 p95/p99 latency
- [ ] 오류 버전 배포 결과
- [ ] rollback 소요 시간
- [ ] 실험별 Grafana 스크린샷

## 7. 최종 문서 산출물

- [x] README
- [x] architecture 문서
- [x] setup guide
- [x] deployment guide
- [x] experiment report 템플릿
- [x] results summary 템플릿
- [x] troubleshooting 문서
- [x] 비용 관리 문서
- [x] 회고 및 개선 방향 문서

## 8. 완료 기준

아래 항목은 저장소만으로 체크할 수 없고, 실제 EKS 실험에서 확인해야 한다.

- EKS 환경에서 ALB를 통해 서비스 접근 가능
- k6 부하 증가에 따라 HPA replica 증가 확인
- scale-out 전후 latency 및 error rate 비교 가능
- rolling update 중 요청 실패율 측정 가능
- readinessProbe가 배포 안정성에 기여함을 설명 가능
- 오류 버전 배포 후 rollback으로 정상 복구 확인
- Grafana 대시보드와 실험 결과를 함께 제시 가능
