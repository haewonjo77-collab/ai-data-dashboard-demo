-- [원본 그대로]
-- 카테고리/트랙 단일 관리 목록 추가 마이그레이션
-- Supabase SQL Editor에서 실행하세요. 기존 category/track 값은 통합하지 않고 그대로 시드합니다.

create table if not exists research_categories (
  id bigint generated always as identity primary key,
  category_name text not null unique,
  description text,
  is_active boolean not null default true
);

comment on table research_categories is '리서치 기사 카테고리와 리서치 질문 트랙을 하나로 관리하는 목록';

insert into research_categories (category_name)
select distinct category_name
from (
  select category as category_name from research_articles where category is not null and category <> ''
  union
  select track as category_name from research_questions where track is not null and track <> ''
) existing_categories
on conflict (category_name) do nothing;

create index if not exists idx_research_categories_active
on research_categories (is_active, category_name);

alter table research_categories enable row level security;

drop policy if exists "authenticated_select" on research_categories;
create policy "authenticated_select" on research_categories for select to authenticated using (true);
drop policy if exists "authenticated_insert" on research_categories;
create policy "authenticated_insert" on research_categories for insert to authenticated with check (true);
drop policy if exists "authenticated_update" on research_categories;
create policy "authenticated_update" on research_categories for update to authenticated using (true) with check (true);
drop policy if exists "authenticated_delete" on research_categories;
create policy "authenticated_delete" on research_categories for delete to authenticated using (true);

grant usage on schema public to authenticated;
grant select, insert, update, delete on table research_categories to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- 표기 확인용: trim 했을 때 같은데 원문 표기가 다른 값이 있으면 자동 통합하지 말고 먼저 검토하세요.
select
  btrim(category_name) as trimmed_category_name,
  array_agg(category_name order by category_name) as raw_category_names,
  count(*) as variant_count
from research_categories
group by btrim(category_name)
having count(*) > 1
order by trimmed_category_name;
