# 아키텍처

## 기존 구조 (2026-08)

```mermaid
flowchart LR
  CSV[BI 도구에서 추출한 CSV] --> PY[전처리 스크립트<br>decode_and_build.py]
  PY --> IMP[적재 스크립트<br>import.js, service_role 키로 로컬 실행]
  IMP --> DB[(Supabase Postgres<br>RLS)]
  B[브라우저 단일 HTML<br>매직링크 로그인] <--> DB
  B -->|URL, 카테고리| EF[Edge Function<br>analyze-research-link]
  EF -->|기사 HTML 요청| WEB[기사 사이트]
  EF -->|활성 질문·지표 조회| DB
  EF --> OAI[OpenAI Responses API]
```

- 브라우저에는 공개용(anon) 키만 두고, 접근 통제는 로그인과 RLS가 맡았습니다.
- OpenAI 키는 Edge Function secrets에만 두었습니다.
- `anon` 역할은 접근할 수 없고, 리서치 테이블은 `authenticated`에게 CRUD, 내부 집계 테이블은 SELECT/INSERT 정책만 두었습니다.

코드: [schema.sql](../legacy/supabase/schema.sql), [Edge Function 배포본](../legacy/supabase/functions/analyze-research-link/index.v3-deployed.ts), [로컬 최종본](../legacy/supabase/functions/analyze-research-link/index.ts)

## 공개 데모 구조 (2026-12)

```mermaid
flowchart LR
  B[브라우저<br>가상 데이터 + localStorage] -->|본문, 질문·지표 목록| RL{Netlify<br>속도 제한}
  RL --> FN[Netlify Function<br>/api/analyze]
  FN <-->|호출 수·실행시간| BL[(Netlify Blobs)]
  FN --> OAI[OpenAI Responses API<br>JSON Schema]
  FN -->|검증한 결과| B
```

함수의 처리 순서: 메서드·Origin·크기 확인 → 입력 검증 → 중지 스위치·키 확인 → 호출 수 예약(조건부 쓰기) → AI 호출(30초 제한) → 결과의 ID·숫자·날짜 검증 → 실행시간 기록. 호출 수 저장소를 읽거나 쓸 수 없으면 AI를 부르지 않습니다.

## 바꾼 이유

1. **언제 접속해도 동작해야 합니다.** Supabase 무료 프로젝트는 일정 기간 사용이 없으면 일시 중지됩니다. 채용 담당자가 방문한 시점에 중지되어 있을 수 있었습니다.
2. **원본 데이터와 분리해야 합니다.** 원본 DB에는 회사 내부 데이터가 있어 공개 데모가 연결되면 안 됩니다.
3. **가입 없이 체험해야 합니다.** 원본은 초대제 로그인이었고, 그 RLS는 "로그인한 팀원은 모두 신뢰"를 전제로 합니다. 익명 방문자에게 그대로 열 수 없습니다.

## 바꾸면서 포기한 것

- 관계형 DB, 제약 조건, 연쇄 삭제: 데모에서는 브라우저 코드가 대신합니다.
- 팀 공유: 방문자마다 데이터가 따로입니다.
- 서버의 기사 URL 읽기: 공개 서버가 임의 주소에 접속하는 위험(SSRF)을 없애기 위해 본문 입력으로 바꿨습니다.
- 질문·지표를 서버가 DB에서 읽는 방식: 브라우저가 보내므로 서버에서 개수와 길이를 제한합니다. 프롬프트 내용을 방문자가 일부 바꿀 수 있다는 뜻이며, 출력 토큰·호출 수·실행시간 제한으로 영향을 줄입니다.
