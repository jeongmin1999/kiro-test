# 산출물 및 완료 기준 체크리스트

## 1. 코드 산출물

- [ ] API 서버 코드
- [ ] `/healthz` endpoint
- [ ] `/ready` endpoint
- [ ] `/metrics` endpoint
- [ ] `/api/hello` endpoint
- [ ] `/api/cpu-heavy` endpoint
- [ ] `/api/sleep` endpoint
- [ ] 장애 유도 endpoint 또는 장애 버전
- [ ] graceful shutdown 처리
- [ ] Dockerfile
- [ ] k6 script

## 2. Kubernetes 산출물

- [ ] namespace manifest
- [ ] deployment manifest 또는 Helm template
- [ ] service manifest
- [ ] ingress manifest
- [ ] hpa manifest
- [ ] configmap manifest
- [ ] secret manifest 예시
- [ ] PodDisruptionBudget 선택 적용
- [ ] Helm values dev/staging 분리
- [ ] rollback 명령 문서

## 3. AWS/EKS 산출물

- [ ] EKS 클러스터 생성 기록
- [ ] Managed Node Group 구성 기록
- [ ] AWS Load Balancer Controller 설치 기록
- [ ] ALB DNS 접근 확인
- [ ] ECR repository
- [ ] IAM role 또는 service account 설정 기록

## 4. CI/CD 산출물

- [ ] GitHub Actions build workflow
- [ ] Docker image build
- [ ] ECR push
- [ ] commit SHA image tag
- [ ] EKS deploy workflow
- [ ] rollout status 확인
- [ ] 실패 시 pipeline 실패 처리

## 5. 관측성 산출물

- [ ] Metrics Server
- [ ] kube-prometheus-stack
- [ ] Prometheus target 확인
- [ ] Grafana service overview dashboard
- [ ] Kubernetes workload dashboard
- [ ] HPA dashboard
- [ ] deployment/rollback dashboard
- [ ] CloudWatch 로그 또는 Container Insights 선택 적용

## 6. 실험 산출물

- [ ] baseline load test 결과
- [ ] spike load test 결과
- [ ] sustained traffic load test 결과
- [ ] HPA scale-out 시간
- [ ] HPA scale-in 시간
- [ ] rolling update 중 5xx 비율
- [ ] rolling update 중 p95/p99 latency
- [ ] 장애 버전 배포 결과
- [ ] rollback 소요 시간
- [ ] 실험별 Grafana 스크린샷

## 7. 최종 문서 산출물

- [ ] README
- [ ] architecture 문서
- [ ] setup guide
- [ ] deployment guide
- [ ] experiment report
- [ ] results summary
- [ ] troubleshooting 문서
- [ ] 비용 관리 문서
- [ ] 회고 및 개선안

## 8. 최종 완료 기준

프로젝트는 아래 조건을 만족하면 완료로 본다.

- EKS 환경에서 애플리케이션이 ALB를 통해 접근 가능하다.
- k6 부하 증가 시 HPA replica가 증가한다.
- scale-out 전후 latency와 error rate를 비교할 수 있다.
- rolling update 중 요청 실패율을 측정할 수 있다.
- readinessProbe가 배포 안정성에 기여하는 것을 설명할 수 있다.
- 장애 버전 배포 후 rollback으로 정상 복구할 수 있다.
- Grafana dashboard와 실험 리포트가 같은 결론을 말한다.
- GitHub Actions 또는 문서화된 명령으로 배포를 재현할 수 있다.
- 팀원별 기여 영역이 명확히 드러난다.

