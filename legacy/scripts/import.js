// [정제본] BI 도구에서 추출한 데이터를 Supabase로 삽입하는 1회성 스크립트. 삽입 로직은 원본 그대로입니다.
// service_role 키를 쓰기 때문에 RLS를 무시하고 전체 접근이 가능합니다 -- 반드시 로컬에서만 실행하세요.
//
// 실행 전: supabase/schema.sql 을 Supabase SQL Editor에서 먼저 실행해서 테이블을 만들어야 합니다.
// 실행: npm install && npm run import

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SNAPSHOT_DATE } = process.env;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY가 .env에 없습니다. .env.example을 복사해서 채워주세요.");
  process.exit(1);
}
if (!SNAPSHOT_DATE) {
  console.error("SNAPSHOT_DATE가 .env에 없습니다 (예: 2026-08-17).");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const DATA_DIR = path.join(__dirname, "data");

// JSON 파일명 -> Supabase 테이블명. 파일이 없으면 조용히 건너뜁니다(예: user_feedback.json은 아직 없음).
// [정제본] 원본은 테이블 38개를 나열했습니다. 공개본은 schema.sql의 대표 테이블 6개만 남겼습니다.
const TABLES = [
  "customer_monthly_trend",
  "customer_plan_breakdown",
  "page_visit_summary",
  "page_visit_daily",
  "feature_setting_adoption",
  "user_feedback",
];

async function importTable(name) {
  const file = path.join(DATA_DIR, `${name}.json`);
  if (!fs.existsSync(file)) {
    console.log(`  건너뜀: ${name}.json 없음`);
    return;
  }
  const rows = JSON.parse(fs.readFileSync(file, "utf-8")).map((r) => ({
    ...r,
    snapshot_date: SNAPSHOT_DATE,
  }));
  if (rows.length === 0) return;

  const BATCH = 500;
  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);
    const { error } = await supabase.from(name).insert(batch);
    if (error) {
      console.error(`  ${name}: 삽입 실패 (행 ${i}-${i + batch.length}) ->`, error.message);
      process.exit(1);
    }
  }
  console.log(`  ${name}: ${rows.length}행 삽입 완료`);
}

(async () => {
  console.log(`snapshot_date = ${SNAPSHOT_DATE} 로 삽입을 시작합니다.\n`);
  for (const table of TABLES) {
    await importTable(table);
  }
  console.log("\n완료.");
})();
