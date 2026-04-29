# HPA ↔ KEDA 전환 가이드

## 개요

이 문서는 HPA와 KEDA 간 전환 시 내부 동작 과정과 주의사항을 설명합니다.

## 전환 시 리소스 삭제 필요 여부

### ✅ 결론: 리소스 삭제 불필요!

Helm을 사용하면 **기존 리소스를 수동으로 삭제할 필요가 없습니다.**  
Helm이 values 파일의 `enabled` 플래그를 보고 자동으로 리소스를 생성/삭제합니다.

---

## HPA → KEDA 전환 과정

### 1. 전환 전 상태

```bash
kubectl get hpa,scaledobject,deployment,pods -n traffic-lab
```

**예상 출력:**
```
NAME                                              REFERENCE                    TARGETS   MINPODS   MAXPODS   REPLICAS
horizontalpodautoscaler.autoscaling/traffic-lab-api   Deployment/traffic-lab-api   20%/70%   2         6         2

NAME                                  READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/traffic-lab-api       2/2     2            2           10m

NAME                                   READY   STATUS    RESTARTS   AGE
pod/traffic-lab-api-xxx                1/1     Running   0          10m
pod/traffic-lab-api-yyy                1/1     Running   0          10m
```

### 2. KEDA로 전환

```bash
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-cpu.yaml \
  -n traffic-lab
```

### 3. Helm 내부 동작 과정

#### Step 1: 기존 리소스 분석
```
Helm: "현재 traffic-lab 릴리스에 어떤 리소스가 있나?"
- Deployment: traffic-lab-api ✓
- Service: traffic-lab-api ✓
- HPA: traffic-lab-api ✓
- ScaledObject: 없음
```

#### Step 2: 새로운 설정 분석
```
Helm: "values-keda-cpu.yaml을 보니..."
- hpa.enabled: false → HPA 삭제 필요
- keda.enabled: true → ScaledObject 생성 필요
- Deployment: 변경 없음 → 유지
- Service: 변경 없음 → 유지
```

#### Step 3: 리소스 업데이트 실행
```
1. HPA 삭제
   kubectl delete hpa traffic-lab-api -n traffic-lab
   
2. ScaledObject 생성
   kubectl apply -f keda-scaledobject.yaml
   
3. Deployment 업데이트 (변경사항 있으면)
   kubectl apply -f deployment.yaml
   
4. Service 유지 (변경 없음)
```

#### Step 4: KEDA Operator 동작
```
KEDA Operator: "새로운 ScaledObject 감지!"
1. ScaledObject 설정 읽기
2. 내부적으로 HPA 생성 (KEDA가 관리)
3. 메트릭 수집 시작
4. 스케일링 준비 완료
```

### 4. 전환 후 상태

```bash
kubectl get hpa,scaledobject,deployment,pods -n traffic-lab
```

**예상 출력:**
```
NAME                                              REFERENCE                    TARGETS         MINPODS   MAXPODS   REPLICAS
horizontalpodautoscaler.autoscaling/keda-hpa-traffic-lab-api   Deployment/traffic-lab-api   <unknown>/70%   2         10        2

NAME                                        SCALETARGETKIND      SCALETARGETNAME   MIN   MAX   TRIGGERS   READY
scaledobject.keda.sh/traffic-lab-api        apps/v1.Deployment   traffic-lab-api   2     10    cpu        True

NAME                                  READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/traffic-lab-api       2/2     2            2           10m

NAME                                   READY   STATUS    RESTARTS   AGE
pod/traffic-lab-api-xxx                1/1     Running   0          10m
pod/traffic-lab-api-yyy                1/1     Running   0          10m
```

**주요 변화:**
- ✅ 기존 HPA 삭제됨
- ✅ ScaledObject 생성됨
- ✅ KEDA가 관리하는 새로운 HPA 생성됨 (이름: `keda-hpa-traffic-lab-api`)
- ✅ Deployment 유지됨
- ✅ Pod 유지됨 (다운타임 없음!)

---

## KEDA → HPA 전환 과정 (롤백)

### 1. 전환 명령어

```bash
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values.yaml \
  -n traffic-lab
```

### 2. Helm 내부 동작

```
1. ScaledObject 삭제
   kubectl delete scaledobject traffic-lab-api -n traffic-lab
   
2. KEDA가 관리하던 HPA 자동 삭제 (KEDA Operator가 처리)
   
3. 새로운 HPA 생성
   kubectl apply -f hpa.yaml
   
4. Deployment와 Service 유지
```

---

## 전환 시 다운타임 분석

### 다운타임 발생 여부: ❌ 없음

**이유:**
1. **Deployment는 변경되지 않음**
   - Pod 템플릿이 동일하면 재시작 없음
   - 기존 Pod 그대로 유지

2. **Service는 변경되지 않음**
   - 외부 트래픽 계속 수신
   - LoadBalancer IP 유지

3. **스케일링만 일시 중지**
   - HPA/KEDA 전환 중 5-10초간 스케일링 중지
   - 기존 Pod는 계속 요청 처리

### 전환 중 스케일링 타임라인

```
시간    | HPA 상태        | KEDA 상태       | 스케일링 가능?
--------|----------------|----------------|---------------
0초     | 활성 (관리 중)  | 없음           | ✅ 가능
1초     | 삭제 중        | 없음           | ❌ 중지
2초     | 삭제됨         | 생성 중        | ❌ 중지
3초     | 없음           | 생성됨         | ❌ 중지 (메트릭 수집 전)
10초    | 없음           | 활성 (관리 중)  | ✅ 가능
```

---

## 전환 시 주의사항

### ✅ 안전한 전환 조건

1. **부하 테스트 중이 아닐 때**
   - 스케일링이 활발하지 않은 시점
   - 트래픽이 안정적인 시점

2. **Helm 사용**
   - `helm upgrade --install` 명령어 사용
   - 수동으로 `kubectl delete` 사용하지 말 것

3. **Values 파일 확인**
   - `hpa.enabled`와 `keda.enabled`가 동시에 `true`가 아닌지 확인
   - 둘 다 `true`면 충돌 발생 가능

### ⚠️ 주의할 점

1. **전환 중 스케일링 일시 중지**
   - 약 5-10초간 스케일링 불가
   - 급격한 트래픽 증가 시 대응 지연 가능

2. **메트릭 수집 재시작**
   - 전환 후 1-2분간 메트릭 수집
   - 이 기간 동안 스케일링 결정이 부정확할 수 있음

3. **레플리카 수 변경 가능**
   - HPA와 KEDA의 minReplicas가 다르면 Pod 수 변경
   - 예: HPA minReplicas=2, KEDA minReplicas=3 → 전환 시 Pod 1개 추가

---

## 전환 검증 체크리스트

### HPA → KEDA 전환 후

```bash
# 1. ScaledObject 생성 확인
kubectl get scaledobject -n traffic-lab
# 예상: traffic-lab-api가 READY=True

# 2. KEDA가 관리하는 HPA 확인
kubectl get hpa -n traffic-lab
# 예상: keda-hpa-traffic-lab-api 존재

# 3. 기존 HPA 삭제 확인
kubectl get hpa traffic-lab-api -n traffic-lab
# 예상: Error from server (NotFound)

# 4. Pod 상태 확인
kubectl get pods -n traffic-lab
# 예상: 모든 Pod가 Running

# 5. KEDA Operator 로그 확인
kubectl logs -n keda -l app=keda-operator --tail=50
# 예상: "Successfully created HPA" 메시지

# 6. 메트릭 수집 확인 (1-2분 후)
kubectl describe scaledobject traffic-lab-api -n traffic-lab
# 예상: Events에 "ScaledObject is ready" 메시지
```

### KEDA → HPA 전환 후

```bash
# 1. ScaledObject 삭제 확인
kubectl get scaledobject -n traffic-lab
# 예상: No resources found

# 2. HPA 생성 확인
kubectl get hpa traffic-lab-api -n traffic-lab
# 예상: traffic-lab-api 존재

# 3. KEDA HPA 삭제 확인
kubectl get hpa keda-hpa-traffic-lab-api -n traffic-lab
# 예상: Error from server (NotFound)

# 4. Pod 상태 확인
kubectl get pods -n traffic-lab
# 예상: 모든 Pod가 Running

# 5. HPA 메트릭 확인 (1-2분 후)
kubectl describe hpa traffic-lab-api -n traffic-lab
# 예상: Metrics에 CPU 사용률 표시
```

---

## 트러블슈팅

### 문제 1: HPA와 ScaledObject가 동시에 존재

**증상:**
```bash
kubectl get hpa,scaledobject -n traffic-lab
# HPA와 ScaledObject가 모두 존재
```

**원인:**
- values 파일에서 `hpa.enabled: true`와 `keda.enabled: true`가 동시에 설정됨

**해결:**
```bash
# 수동으로 HPA 삭제
kubectl delete hpa traffic-lab-api -n traffic-lab

# 또는 values 파일 수정 후 재배포
helm upgrade --install traffic-lab ./helm/traffic-lab \
  -f helm/traffic-lab/values-keda-cpu.yaml \
  -n traffic-lab
```

### 문제 2: 전환 후 스케일링이 작동하지 않음

**증상:**
```bash
kubectl describe scaledobject traffic-lab-api -n traffic-lab
# Events: "Failed to get metrics"
```

**원인:**
- Metrics Server가 설치되지 않음
- KEDA Operator가 메트릭을 수집하지 못함

**해결:**
```bash
# Metrics Server 설치 확인
kubectl get deployment metrics-server -n kube-system

# 없으면 설치
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml

# KEDA Operator 재시작
kubectl rollout restart deployment keda-operator -n keda
```

### 문제 3: 전환 후 Pod가 재시작됨

**증상:**
```bash
kubectl get pods -n traffic-lab
# Pod의 AGE가 모두 새로 시작됨
```

**원인:**
- Deployment 템플릿이 변경됨 (이미지, 환경변수 등)

**확인:**
```bash
# Deployment 변경 이력 확인
kubectl rollout history deployment traffic-lab-api -n traffic-lab

# 이전 버전과 비교
kubectl rollout history deployment traffic-lab-api -n traffic-lab --revision=1
kubectl rollout history deployment traffic-lab-api -n traffic-lab --revision=2
```

---

## 요약

| 항목 | HPA → KEDA | KEDA → HPA |
|------|-----------|-----------|
| **리소스 삭제 필요** | ❌ 불필요 | ❌ 불필요 |
| **Helm 자동 처리** | ✅ 자동 | ✅ 자동 |
| **다운타임** | ❌ 없음 | ❌ 없음 |
| **Pod 재시작** | ❌ 없음 (템플릿 변경 없으면) | ❌ 없음 |
| **스케일링 중지 시간** | 5-10초 | 5-10초 |
| **메트릭 수집 재시작** | 1-2분 | 1-2분 |

**핵심 메시지:**
> Helm을 사용하면 HPA와 KEDA 간 전환이 **안전하고 자동으로** 이루어집니다.  
> 기존 리소스를 수동으로 삭제할 필요가 없으며, 다운타임도 발생하지 않습니다!

---

**작성일**: 2026-04-29  
**버전**: 1.0.0
