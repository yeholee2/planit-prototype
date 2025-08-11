# PLAN IT – Prototype (Static, GitHub Pages-ready)

이 저장소는 **정적 웹**(HTML/JS/CSS)만으로 동작하는 **청년 정책 추천 데모**입니다.  
백엔드 없이 **policies.json**을 불러와 클라이언트에서 간단한 규칙/스코어링으로 **맞춤 추천**을 보여줍니다.

## 폴더 구조
```
/ (루트)
├─ index.html      # UI + Tailwind CDN
├─ app.js          # 추천/팔로우/문서지갑 로직 (LocalStorage 활용)
└─ policies.json   # 샘플 정책 데이터
```

## 로컬 실행
- 그냥 `index.html`을 더블클릭해도 대부분 브라우저에서 동작합니다.
- 혹은 간단 서버로 열기:
  ```bash
  python3 -m http.server 8000
  # http://localhost:8000
  ```

## GitHub Pages 배포
1. 새 GitHub 저장소 생성 (예: `planit-prototype`)
2. 위 3개 파일을 루트에 업로드
3. Repository → Settings → Pages → **Source: `Deploy from a branch`**, Branch: `main` (또는 `master`) → `/ (root)` → Save
4. 잠시 후 `https://<계정명>.github.io/planit-prototype/` 에서 접속

## 데모 기능
- **프로필 입력/저장**: 연령, 지역, 직군, 소득 구간, 관심사  
- **맞춤 추천**: 정책 자격 필터(연령/소득/직군) + 지역/관심사/연령중앙 가산점  
- **팔로우**: 로컬 저장, 팔로잉 목록에서 확인/언팔로우  
- **문서 지갑**: 서류명/기관/발급일 저장/삭제 (로컬)

## 향후 확장 (AI Challenge용)
- 데이터 파이프라인: 공공/지자체 API + 크롤링 → 표준 스키마로 수집
- NLP 분류: 제목·본문 임베딩(예: KoBERT)으로 정책 카테고리/자격 자동 태깅
- 개인화 추천: 콘텐츠 기반 + 협업 필터링 혼합, 랭킹 학습(learning-to-rank) 적용
- 변경 감지: 크롤링 시점 Diff + 알림 스케줄러(Celery/FCM)
- 보안: OAuth 로그인 + 전송/저장 암호화

> 이 프로토타입은 **제출 가능한 시연물**로서, “데이터 → 분류/추천 → 팔로잉/문서지갑” UX를 하나의 흐름으로 보여줍니다.
