-- [정제본] 원본 supabase/schema.sql에서 회사 정보를 제거한 공개용 사본입니다.
--  · 3절(리서치 링크 AI 분석 7개 테이블, RLS, GRANT)은 원본 코드 그대로입니다.
--  · 1절의 내부 집계 테이블은 원본에서 38개였습니다. 서비스의 지표 구조가 드러나기 때문에
--    같은 열 구성 패턴을 가진 대표 테이블 6개만 일반적인 이름으로 바꿔 실었습니다.
--  · 이 파일은 현재 데모에서 실행되지 않습니다.
--
-- 원본 설계 원칙
--  · 원본 CSV 한 개와 테이블 한 개를 최대한 1:1로 대응시킵니다. 처음에는 모양이 비슷한 표를
--    dimension_type 이름표로 묶었지만, 이름표를 거르지 않고 SUM하면 서로 다른 축이 섞이는
--    위험이 있다는 팀 데이터 분석가의 피드백을 받아 분리했습니다.
--  · 모든 내부 테이블에 snapshot_date(추출 기준일)를 두고, 삽입 시각은 created_at으로 따로 기록합니다.
--  · anon 역할은 접근 불가. authenticated 역할만 내부 데이터를 SELECT/INSERT할 수 있습니다.

-- =====================================================================
-- 1. 내부 집계 데이터 (대표 6개, 이름 일반화)
-- =====================================================================

create table if not exists customer_monthly_trend (
  id bigint generated always as identity primary key,
  year_month date not null,
  customer_count integer not null,
  snapshot_date date not null,
  created_at timestamptz not null default now()
);
comment on table customer_monthly_trend is '월별 신규 고객 수';

create table if not exists customer_plan_breakdown (
  id bigint generated always as identity primary key,
  plan_name text not null,
  account_count integer not null,
  snapshot_date date not null,
  created_at timestamptz not null default now()
);
comment on table customer_plan_breakdown is '요금제별 계정 수';

create table if not exists page_visit_summary (
  id bigint generated always as identity primary key,
  page_name text not null,
  pageview_count integer not null,
  avg_daily_visitors numeric,
  snapshot_date date not null,
  created_at timestamptz not null default now()
);
comment on table page_visit_summary is '화면별 조회 요약';

create table if not exists page_visit_daily (
  id bigint generated always as identity primary key,
  visit_date date not null,
  page_name text not null,
  pageview_count integer,
  user_count integer,
  snapshot_date date not null,
  created_at timestamptz not null default now()
);
comment on table page_visit_daily is '일자별 화면 조회';

create table if not exists feature_setting_adoption (
  id bigint generated always as identity primary key,
  feature_name text not null,
  enabled boolean not null,
  item_count integer not null,
  snapshot_date date not null,
  created_at timestamptz not null default now()
);
comment on table feature_setting_adoption is '기능 설정 여부별 건수';

create table if not exists user_feedback (
  id bigint generated always as identity primary key,
  submitted_at date not null,
  title text not null,
  content text,
  vote_count integer not null default 0,
  source_row_index integer,
  snapshot_date date not null,
  created_at timestamptz not null default now()
);
comment on table user_feedback is '사용자 피드백';

create index if not exists idx_pvd_date on page_visit_daily (visit_date, page_name);

-- RLS: authenticated만 SELECT/INSERT. UPDATE/DELETE 정책은 두지 않았습니다.

alter table customer_monthly_trend enable row level security;
drop policy if exists "authenticated_select" on customer_monthly_trend;
create policy "authenticated_select" on customer_monthly_trend for select to authenticated using (true);
drop policy if exists "authenticated_insert" on customer_monthly_trend;
create policy "authenticated_insert" on customer_monthly_trend for insert to authenticated with check (true);

alter table customer_plan_breakdown enable row level security;
drop policy if exists "authenticated_select" on customer_plan_breakdown;
create policy "authenticated_select" on customer_plan_breakdown for select to authenticated using (true);
drop policy if exists "authenticated_insert" on customer_plan_breakdown;
create policy "authenticated_insert" on customer_plan_breakdown for insert to authenticated with check (true);

alter table page_visit_summary enable row level security;
drop policy if exists "authenticated_select" on page_visit_summary;
create policy "authenticated_select" on page_visit_summary for select to authenticated using (true);
drop policy if exists "authenticated_insert" on page_visit_summary;
create policy "authenticated_insert" on page_visit_summary for insert to authenticated with check (true);

alter table page_visit_daily enable row level security;
drop policy if exists "authenticated_select" on page_visit_daily;
create policy "authenticated_select" on page_visit_daily for select to authenticated using (true);
drop policy if exists "authenticated_insert" on page_visit_daily;
create policy "authenticated_insert" on page_visit_daily for insert to authenticated with check (true);

alter table feature_setting_adoption enable row level security;
drop policy if exists "authenticated_select" on feature_setting_adoption;
create policy "authenticated_select" on feature_setting_adoption for select to authenticated using (true);
drop policy if exists "authenticated_insert" on feature_setting_adoption;
create policy "authenticated_insert" on feature_setting_adoption for insert to authenticated with check (true);

alter table user_feedback enable row level security;
drop policy if exists "authenticated_select" on user_feedback;
create policy "authenticated_select" on user_feedback for select to authenticated using (true);
drop policy if exists "authenticated_insert" on user_feedback;
create policy "authenticated_insert" on user_feedback for insert to authenticated with check (true);

-- =====================================================================
-- 2. 테이블 GRANT (원본 그대로)
-- RLS 정책과 별개로 필요합니다. SQL Editor에서 만든 테이블에 권한이 자동으로 붙지 않아
-- "permission denied for table"이 발생했던 문제를 해결한 부분입니다.
-- =====================================================================

grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;

-- =====================================================================
-- 3. 리서치 링크 AI 분석 (원본 그대로)
-- =====================================================================

create table if not exists research_questions (
  id bigint generated always as identity primary key,
  question_text text not null,
  track text not null default '공통',
  is_active boolean not null default true
);
comment on table research_questions is 'AI가 기사 지표/사실을 매핑할 리서치 질문 목록';

create table if not exists research_categories (
  id bigint generated always as identity primary key,
  category_name text not null unique,
  description text,
  is_active boolean not null default true
);
comment on table research_categories is '리서치 기사 카테고리와 리서치 질문 트랙을 하나로 관리하는 목록';

create table if not exists metric_definitions (
  id bigint generated always as identity primary key,
  metric_name text not null unique,
  default_unit text,
  description text,
  is_active boolean not null default true
);
comment on table metric_definitions is '클러스터링 기준으로 쓰는 정규화된 지표명 목록';

create table if not exists research_articles (
  id bigint generated always as identity primary key,
  url text not null,
  title text not null,
  published_date date,
  source_name text,
  uploaded_by text,
  owner text,
  category text not null default '미분류',
  review_note text
);
comment on table research_articles is '저장 확정된 리서치 기사 메타데이터. 기사 원문/업로드 시각은 저장하지 않음';

create table if not exists article_metrics (
  id bigint generated always as identity primary key,
  article_id bigint not null references research_articles(id) on delete cascade,
  metric_definition_id bigint not null references metric_definitions(id),
  metric_value numeric not null,
  unit text,
  observed_date date,
  research_question_id bigint references research_questions(id)
);
comment on table article_metrics is '기사에 명시적으로 언급된 정규화 지표 값';

create table if not exists article_facts (
  id bigint generated always as identity primary key,
  article_id bigint not null references research_articles(id) on delete cascade,
  statement text not null,
  research_question_id bigint references research_questions(id)
);
comment on table article_facts is '기사 근거를 패러프레이즈한 객관 사실 문장';

create table if not exists dashboard_widget_settings (
  id bigint generated always as identity primary key,
  metric_definition_id bigint not null references metric_definitions(id) on delete cascade,
  chart_type text not null default 'line',
  sort_order integer not null default 0,
  unique (metric_definition_id)
);
comment on table dashboard_widget_settings is '팀 전체가 공유하는 메인 대시보드 지표 위젯 설정';

insert into research_categories (category_name)
select distinct category_name
from (
  select category as category_name from research_articles where category is not null and category <> ''
  union
  select track as category_name from research_questions where track is not null and track <> ''
) existing_categories
on conflict (category_name) do nothing;

create index if not exists idx_research_questions_active on research_questions (is_active, track);
create index if not exists idx_research_categories_active on research_categories (is_active, category_name);
create index if not exists idx_metric_definitions_active on metric_definitions (is_active, metric_name);
create index if not exists idx_research_articles_category on research_articles (category);
create index if not exists idx_research_articles_owner on research_articles (owner);
create index if not exists idx_article_metrics_article on article_metrics (article_id);
create index if not exists idx_article_metrics_metric on article_metrics (metric_definition_id, observed_date);
create index if not exists idx_article_facts_article on article_facts (article_id);
create index if not exists idx_widget_settings_order on dashboard_widget_settings (sort_order);

alter table research_questions enable row level security;
drop policy if exists "authenticated_select" on research_questions;
create policy "authenticated_select" on research_questions for select to authenticated using (true);
drop policy if exists "authenticated_insert" on research_questions;
create policy "authenticated_insert" on research_questions for insert to authenticated with check (true);
drop policy if exists "authenticated_update" on research_questions;
create policy "authenticated_update" on research_questions for update to authenticated using (true) with check (true);
drop policy if exists "authenticated_delete" on research_questions;
create policy "authenticated_delete" on research_questions for delete to authenticated using (true);

alter table research_categories enable row level security;
drop policy if exists "authenticated_select" on research_categories;
create policy "authenticated_select" on research_categories for select to authenticated using (true);
drop policy if exists "authenticated_insert" on research_categories;
create policy "authenticated_insert" on research_categories for insert to authenticated with check (true);
drop policy if exists "authenticated_update" on research_categories;
create policy "authenticated_update" on research_categories for update to authenticated using (true) with check (true);
drop policy if exists "authenticated_delete" on research_categories;
create policy "authenticated_delete" on research_categories for delete to authenticated using (true);

alter table metric_definitions enable row level security;
drop policy if exists "authenticated_select" on metric_definitions;
create policy "authenticated_select" on metric_definitions for select to authenticated using (true);
drop policy if exists "authenticated_insert" on metric_definitions;
create policy "authenticated_insert" on metric_definitions for insert to authenticated with check (true);
drop policy if exists "authenticated_update" on metric_definitions;
create policy "authenticated_update" on metric_definitions for update to authenticated using (true) with check (true);
drop policy if exists "authenticated_delete" on metric_definitions;
create policy "authenticated_delete" on metric_definitions for delete to authenticated using (true);

alter table research_articles enable row level security;
drop policy if exists "authenticated_select" on research_articles;
create policy "authenticated_select" on research_articles for select to authenticated using (true);
drop policy if exists "authenticated_insert" on research_articles;
create policy "authenticated_insert" on research_articles for insert to authenticated with check (true);
drop policy if exists "authenticated_update" on research_articles;
create policy "authenticated_update" on research_articles for update to authenticated using (true) with check (true);
drop policy if exists "authenticated_delete" on research_articles;
create policy "authenticated_delete" on research_articles for delete to authenticated using (true);

alter table article_metrics enable row level security;
drop policy if exists "authenticated_select" on article_metrics;
create policy "authenticated_select" on article_metrics for select to authenticated using (true);
drop policy if exists "authenticated_insert" on article_metrics;
create policy "authenticated_insert" on article_metrics for insert to authenticated with check (true);
drop policy if exists "authenticated_update" on article_metrics;
create policy "authenticated_update" on article_metrics for update to authenticated using (true) with check (true);
drop policy if exists "authenticated_delete" on article_metrics;
create policy "authenticated_delete" on article_metrics for delete to authenticated using (true);

alter table article_facts enable row level security;
drop policy if exists "authenticated_select" on article_facts;
create policy "authenticated_select" on article_facts for select to authenticated using (true);
drop policy if exists "authenticated_insert" on article_facts;
create policy "authenticated_insert" on article_facts for insert to authenticated with check (true);
drop policy if exists "authenticated_update" on article_facts;
create policy "authenticated_update" on article_facts for update to authenticated using (true) with check (true);
drop policy if exists "authenticated_delete" on article_facts;
create policy "authenticated_delete" on article_facts for delete to authenticated using (true);

alter table dashboard_widget_settings enable row level security;
drop policy if exists "authenticated_select" on dashboard_widget_settings;
create policy "authenticated_select" on dashboard_widget_settings for select to authenticated using (true);
drop policy if exists "authenticated_insert" on dashboard_widget_settings;
create policy "authenticated_insert" on dashboard_widget_settings for insert to authenticated with check (true);
drop policy if exists "authenticated_update" on dashboard_widget_settings;
create policy "authenticated_update" on dashboard_widget_settings for update to authenticated using (true) with check (true);
drop policy if exists "authenticated_delete" on dashboard_widget_settings;
create policy "authenticated_delete" on dashboard_widget_settings for delete to authenticated using (true);

-- PostgREST는 RLS 정책과 별개로 PostgreSQL 역할별 table/sequence 권한도 확인합니다.
-- authenticated 정책이 있어도 아래 GRANT가 없으면 "permission denied for table ..." 이 먼저 발생합니다.
grant usage on schema public to authenticated;

grant select, insert, update, delete on table
  research_questions,
  research_categories,
  metric_definitions,
  research_articles,
  article_metrics,
  article_facts,
  dashboard_widget_settings
to authenticated;

grant usage, select on all sequences in schema public to authenticated;
