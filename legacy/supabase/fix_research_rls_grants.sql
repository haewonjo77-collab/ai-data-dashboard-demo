-- [원본 그대로]
-- 리서치 링크 분석/카테고리 관리 테이블의 authenticated 접근 권한 보정 SQL
-- Supabase SQL Editor에서 그대로 실행하세요.

alter table research_questions enable row level security;
alter table research_categories enable row level security;
alter table metric_definitions enable row level security;
alter table research_articles enable row level security;
alter table article_metrics enable row level security;
alter table article_facts enable row level security;
alter table dashboard_widget_settings enable row level security;

drop policy if exists "authenticated_select" on research_questions;
create policy "authenticated_select" on research_questions for select to authenticated using (true);
drop policy if exists "authenticated_insert" on research_questions;
create policy "authenticated_insert" on research_questions for insert to authenticated with check (true);
drop policy if exists "authenticated_update" on research_questions;
create policy "authenticated_update" on research_questions for update to authenticated using (true) with check (true);
drop policy if exists "authenticated_delete" on research_questions;
create policy "authenticated_delete" on research_questions for delete to authenticated using (true);

drop policy if exists "authenticated_select" on research_categories;
create policy "authenticated_select" on research_categories for select to authenticated using (true);
drop policy if exists "authenticated_insert" on research_categories;
create policy "authenticated_insert" on research_categories for insert to authenticated with check (true);
drop policy if exists "authenticated_update" on research_categories;
create policy "authenticated_update" on research_categories for update to authenticated using (true) with check (true);
drop policy if exists "authenticated_delete" on research_categories;
create policy "authenticated_delete" on research_categories for delete to authenticated using (true);

drop policy if exists "authenticated_select" on metric_definitions;
create policy "authenticated_select" on metric_definitions for select to authenticated using (true);
drop policy if exists "authenticated_insert" on metric_definitions;
create policy "authenticated_insert" on metric_definitions for insert to authenticated with check (true);
drop policy if exists "authenticated_update" on metric_definitions;
create policy "authenticated_update" on metric_definitions for update to authenticated using (true) with check (true);
drop policy if exists "authenticated_delete" on metric_definitions;
create policy "authenticated_delete" on metric_definitions for delete to authenticated using (true);

drop policy if exists "authenticated_select" on research_articles;
create policy "authenticated_select" on research_articles for select to authenticated using (true);
drop policy if exists "authenticated_insert" on research_articles;
create policy "authenticated_insert" on research_articles for insert to authenticated with check (true);
drop policy if exists "authenticated_update" on research_articles;
create policy "authenticated_update" on research_articles for update to authenticated using (true) with check (true);
drop policy if exists "authenticated_delete" on research_articles;
create policy "authenticated_delete" on research_articles for delete to authenticated using (true);

drop policy if exists "authenticated_select" on article_metrics;
create policy "authenticated_select" on article_metrics for select to authenticated using (true);
drop policy if exists "authenticated_insert" on article_metrics;
create policy "authenticated_insert" on article_metrics for insert to authenticated with check (true);
drop policy if exists "authenticated_update" on article_metrics;
create policy "authenticated_update" on article_metrics for update to authenticated using (true) with check (true);
drop policy if exists "authenticated_delete" on article_metrics;
create policy "authenticated_delete" on article_metrics for delete to authenticated using (true);

drop policy if exists "authenticated_select" on article_facts;
create policy "authenticated_select" on article_facts for select to authenticated using (true);
drop policy if exists "authenticated_insert" on article_facts;
create policy "authenticated_insert" on article_facts for insert to authenticated with check (true);
drop policy if exists "authenticated_update" on article_facts;
create policy "authenticated_update" on article_facts for update to authenticated using (true) with check (true);
drop policy if exists "authenticated_delete" on article_facts;
create policy "authenticated_delete" on article_facts for delete to authenticated using (true);

drop policy if exists "authenticated_select" on dashboard_widget_settings;
create policy "authenticated_select" on dashboard_widget_settings for select to authenticated using (true);
drop policy if exists "authenticated_insert" on dashboard_widget_settings;
create policy "authenticated_insert" on dashboard_widget_settings for insert to authenticated with check (true);
drop policy if exists "authenticated_update" on dashboard_widget_settings;
create policy "authenticated_update" on dashboard_widget_settings for update to authenticated using (true) with check (true);
drop policy if exists "authenticated_delete" on dashboard_widget_settings;
create policy "authenticated_delete" on dashboard_widget_settings for delete to authenticated using (true);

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

-- 확인용: 각 테이블에 authenticated 정책 4개가 있는지 확인
select
  tablename,
  policyname,
  cmd,
  roles,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
  and tablename in (
    'research_questions',
    'research_categories',
    'metric_definitions',
    'research_articles',
    'article_metrics',
    'article_facts',
    'dashboard_widget_settings'
  )
order by tablename, policyname;

-- 확인용: authenticated 역할에 부여된 table 권한 확인
select
  table_name,
  privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee = 'authenticated'
  and table_name in (
    'research_questions',
    'research_categories',
    'metric_definitions',
    'research_articles',
    'article_metrics',
    'article_facts',
    'dashboard_widget_settings'
  )
order by table_name, privilege_type;
