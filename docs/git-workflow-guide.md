# Git 워크플로우 가이드

## 현재 Git 설정

```bash
# 현재 remote 확인
git remote -v

# 출력:
# origin  https://github.com/0206pdh/k8s-toyproject.git (fetch)
# origin  https://github.com/0206pdh/k8s-toyproject.git (push)
```

---

## 변경사항 GitHub에 푸시하기

### 1. 현재 상태 확인

```bash
# 변경된 파일 확인
git status

# 변경 내용 확인
git diff
```

### 2. 변경사항 스테이징

```bash
# 모든 변경사항 추가
git add .

# 또는 특정 파일만 추가
git add README-for-beginner.md
git add docs/keda-vs-hpa-comparison-guide.md
git add helm/traffic-lab/values-keda-*.yaml
```

### 3. 커밋

```bash
# 커밋 메시지와 함께 커밋
git commit -m "feat: Add HPA vs KEDA comparison with EKS support

- Add beginner-friendly README for Ubuntu + AWS EKS
- Add KEDA ScaledObject templates (CPU, Prometheus, Multi-trigger)
- Add K6 load test scripts for KEDA comparison
- Add Grafana dashboard for HPA vs KEDA comparison
- Add comprehensive documentation for installation and comparison
- Add HPA to KEDA transition guide
- Update all guides for AWS EKS environment"
```

### 4. GitHub에 푸시

```bash
# main 브랜치에 푸시
git push origin main

# 또는 master 브랜치라면
# git push origin master
```

---

## 브랜치 전략 (권장)

### Feature 브랜치 사용

```bash
# 1. 새로운 브랜치 생성
git checkout -b feature/keda-comparison

# 2. 변경사항 커밋
git add .
git commit -m "feat: Add KEDA comparison features"

# 3. GitHub에 푸시
git push origin feature/keda-comparison

# 4. GitHub에서 Pull Request 생성
# https://github.com/0206pdh/k8s-toyproject/pulls
```

---

## 빠른 푸시 명령어 모음

### 전체 변경사항 한 번에 푸시

```bash
# 한 줄 명령어
git add . && git commit -m "Update HPA vs KEDA comparison" && git push origin main
```

### 특정 파일만 푸시

```bash
# README만 업데이트
git add README*.md && git commit -m "docs: Update README" && git push origin main

# Helm values만 업데이트
git add helm/traffic-lab/values*.yaml && git commit -m "feat: Add KEDA values" && git push origin main

# 문서만 업데이트
git add docs/ && git commit -m "docs: Add comparison guides" && git push origin main
```

---

## 커밋 메시지 컨벤션

### Conventional Commits 사용 권장

```bash
# 새로운 기능 추가
git commit -m "feat: Add KEDA ScaledObject templates"

# 문서 업데이트
git commit -m "docs: Add beginner-friendly README"

# 버그 수정
git commit -m "fix: Fix HPA scaling issue"

# 리팩토링
git commit -m "refactor: Improve Helm chart structure"

# 테스트 추가
git commit -m "test: Add K6 load test scripts"

# 설정 변경
git commit -m "chore: Update .gitignore"
```

---

## 현재 프로젝트 푸시 가이드

### 추가된 파일들

```
새로 추가된 파일:
├── README-for-beginner.md                          # 초보자용 가이드
├── docs/
│   ├── keda-vs-hpa-comparison-guide.md            # 비교 가이드
│   ├── keda-installation-guide.md                 # KEDA 설치 가이드
│   ├── hpa-keda-transition-guide.md               # 전환 가이드
│   └── git-workflow-guide.md                      # 이 파일
├── helm/traffic-lab/
│   ├── templates/
│   │   └── keda-scaledobject.yaml                 # KEDA 템플릿
│   ├── values-keda-cpu.yaml                       # KEDA CPU 설정
│   ├── values-keda-prometheus.yaml                # KEDA Prometheus 설정
│   └── values-keda-multi.yaml                     # KEDA 멀티 트리거
├── k6/
│   ├── keda-cpu-comparison.js                     # KEDA CPU 테스트
│   └── keda-prometheus-scaling.js                 # KEDA Prometheus 테스트
└── grafana/dashboards/
    └── keda-scaling-comparison.json               # 비교 대시보드

수정된 파일:
├── README.md                                       # 프로젝트 개요 업데이트
└── helm/traffic-lab/values.yaml                   # 기본 설정 업데이트
```

### 푸시 명령어

```bash
# 1. 모든 변경사항 확인
git status

# 2. 모든 파일 추가
git add .

# 3. 커밋
git commit -m "feat: Add comprehensive HPA vs KEDA comparison for EKS

Major changes:
- Add beginner-friendly README with EKS setup guide
- Add KEDA ScaledObject templates with multiple trigger types
- Add K6 load test scripts for performance comparison
- Add Grafana dashboard for real-time comparison
- Add detailed documentation for installation and transition
- Update all guides for AWS EKS environment

Features:
- CPU-based scaling (HPA vs KEDA)
- Prometheus-based scaling (KEDA)
- Multi-trigger scaling (KEDA)
- Zero-downtime transition between HPA and KEDA
- Cost monitoring for AWS resources"

# 4. GitHub에 푸시
git push origin main
```

---

## Git 설정 확인

### 사용자 정보 확인

```bash
# 현재 Git 사용자 확인
git config user.name
git config user.email

# 설정되어 있지 않다면 설정
git config --global user.name "Your Name"
git config --global user.email "your.email@example.com"
```

### 브랜치 확인

```bash
# 현재 브랜치 확인
git branch

# 원격 브랜치 확인
git branch -r

# 모든 브랜치 확인
git branch -a
```

---

## 트러블슈팅

### 문제 1: Push가 거부됨 (rejected)

**증상:**
```
! [rejected]        main -> main (fetch first)
error: failed to push some refs
```

**해결:**
```bash
# 원격 변경사항 가져오기
git pull origin main --rebase

# 충돌 해결 후 푸시
git push origin main
```

### 문제 2: 인증 실패

**증상:**
```
remote: Support for password authentication was removed
fatal: Authentication failed
```

**해결:**
```bash
# GitHub Personal Access Token 사용
# 1. GitHub 설정 → Developer settings → Personal access tokens
# 2. Generate new token (classic)
# 3. repo 권한 선택
# 4. 토큰 복사

# Git credential 설정
git config --global credential.helper store

# 푸시 시 토큰을 비밀번호로 사용
git push origin main
# Username: 0206pdh
# Password: [여기에 토큰 붙여넣기]
```

### 문제 3: 대용량 파일 경고

**증상:**
```
warning: large files detected
```

**해결:**
```bash
# .gitignore에 추가
echo "results/*.json" >> .gitignore
echo "*.log" >> .gitignore
echo "node_modules/" >> .gitignore

# 이미 추적 중인 파일 제거
git rm --cached results/*.json
git commit -m "chore: Remove large files from tracking"
```

---

## GitHub Actions (선택사항)

### CI/CD 파이프라인 추가

```yaml
# .github/workflows/test.yml
name: Test

on:
  push:
    branches: [ main ]
  pull_request:
    branches: [ main ]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v3
    
    - name: Set up Python
      uses: actions/setup-python@v4
      with:
        python-version: '3.11'
    
    - name: Install dependencies
      run: |
        cd app
        pip install -r requirements.txt
    
    - name: Run tests
      run: |
        cd tests
        pytest test_app.py
```

---

## 빠른 참조

### 자주 사용하는 명령어

```bash
# 상태 확인
git status

# 변경사항 확인
git diff

# 로그 확인
git log --oneline --graph --all

# 마지막 커밋 수정
git commit --amend

# 변경사항 임시 저장
git stash

# 임시 저장 복원
git stash pop

# 원격 저장소 동기화
git fetch origin
git pull origin main

# 브랜치 생성 및 전환
git checkout -b feature/new-feature

# 브랜치 병합
git checkout main
git merge feature/new-feature

# 브랜치 삭제
git branch -d feature/new-feature
```

---

## 다음 단계

1. **변경사항 푸시**
   ```bash
   git add .
   git commit -m "feat: Add HPA vs KEDA comparison"
   git push origin main
   ```

2. **GitHub에서 확인**
   - https://github.com/0206pdh/k8s-toyproject

3. **README 업데이트 확인**
   - GitHub 메인 페이지에서 README 표시 확인

4. **Issues/Projects 활용**
   - 발표 준비 체크리스트 작성
   - 테스트 결과 기록

---

**작성일**: 2026-04-29  
**버전**: 1.0.0
