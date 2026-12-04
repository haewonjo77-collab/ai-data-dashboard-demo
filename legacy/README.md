# 기존 구현 자료 (정제본, 2026-08)

원본 Supabase 버전의 코드입니다. **현재 데모에서는 실행되지 않으며**, 개발 과정을 보여 주기 위한 기록입니다.

| 파일 | 상태 |
|---|---|
| `supabase/schema.sql` | 리서치 테이블·RLS·GRANT는 원본 그대로, 내부 집계 테이블은 대표 6개로 일반화 |
| `supabase/fix_research_rls_grants.sql` | 원본 그대로 |
| `supabase/add_research_categories.sql` | 원본 그대로 |
| `supabase/functions/analyze-research-link/index.v3-deployed.ts` | 실제 배포본(v3) 그대로 |
| `supabase/functions/analyze-research-link/index.ts` | 로컬 최종본 그대로(미배포) |
| `scripts/decode_and_build.py` | 처리 방식만 남기고 어휘·수치를 제거 |
| `scripts/import.js` | 적재 로직은 원본 그대로, 테이블 목록만 일반화 |

원본 데이터 파일, 프로젝트 URL, 키는 포함하지 않았습니다. 원본 함수에는 지금 기준으로 고칠 점(CORS 전체 허용, 임의 URL 요청, 실패 시 빈 결과)이 있고, 공개 데모의 서버 함수는 이 부분을 바꿨습니다.

## 데이터 흐름: 전처리와 적재

설계한 절차입니다. 적재 성공 로그는 남아 있지 않습니다.

1. BI 도구에서 CSV를 내려받습니다.
2. `decode_and_build.py`: 날짜 형식을 ISO로 바꾸고, 깨진 글자는 확인된 어휘로만 복원하며, 조회 수와 사용자 수 CSV를 날짜+화면 기준으로 합쳐 테이블별 JSON을 만듭니다.
3. Supabase SQL Editor에서 `schema.sql`을 실행합니다.
4. `import.js`: `service_role` 키(로컬 `.env`)로 500행씩 삽입하고, 모든 행에 `snapshot_date`를 붙입니다. 실패하면 중단합니다.

## 당시 설정 순서

1. Supabase 프로젝트 생성 → SQL 실행
2. 이메일 로그인에서 공개 가입을 끄고 팀원만 초대
3. 로컬 `.env`에 적재용 값, 브라우저 설정 파일에 공개용 키(둘 다 `.gitignore`)
4. Edge Function secrets에 `OPENAI_API_KEY`, `OPENAI_MODEL` 등록 후 함수 배포
