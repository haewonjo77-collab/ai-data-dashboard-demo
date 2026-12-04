// "내부 데이터"와 "정량 데이터 분석(초안)" 화면. 화면 구성(상태·방법 배지, 출처 펼침, 요일 패턴)은
// 원본을 따르고, 테이블·수치·해석은 가상 서비스 "책갈피노트"용으로 새로 작성했습니다.
const internalTables = [
  { table: 'customer_monthly_trend', name: 'customer_monthly_trend', desc: '월별 신규 가입자 수' },
  { table: 'customer_plan_breakdown', name: 'customer_plan_breakdown', desc: '요금제별 이용자 수' },
  { table: 'page_visit_daily', name: 'page_visit_daily', desc: '일자별 기록 화면 조회 수' },
  { table: 'page_visit_summary', name: 'page_visit_summary', desc: '화면별 조회 수 요약' },
  { table: 'onboarding_step_dropoff', name: 'onboarding_step_dropoff', desc: '온보딩 단계별 도달 인원' },
  { table: 'feature_setting_adoption', name: 'feature_setting_adoption', desc: '기능 설정별 사용 비율' },
];

function internalCrossOptions() {
  const series = (key, label, unit, rows, value, name, date) => {
    const points = (rows || []).map((r) => ({ value: Number(value(r)), label: name(r), date: date ? date(r) : '', unit, source: '내부 데이터' }));
    return points.length ? [{ value: `internal:${key}`, label: `내부 데이터 · ${label}`, series: points }] : [];
  };
  const d = internalData;
  return [
    ...series('signup', '월별 신규 가입자', '명', d.customer_monthly_trend, (r) => r.customer_count, (r) => r.year_month, (r) => r.year_month),
    ...series('visit', '일자별 기록 화면 조회', '회', d.page_visit_daily, (r) => r.pageview_count, (r) => r.visit_date, (r) => r.visit_date),
    ...series('page', '화면별 조회 수', '회', d.page_visit_summary, (r) => r.pageview_count, (r) => r.page_name),
    ...series('onboarding', '온보딩 단계별 도달', '명', d.onboarding_step_dropoff, (r) => r.reached_count, (r) => r.step_name),
    ...series('feature', '기능 설정 사용 비율', '%', d.feature_setting_adoption, (r) => Math.round((r.enabled_count / r.total_count) * 1000) / 10, (r) => r.feature_name),
  ];
}

const statusBadge = (status) =>
  ({ confirm: '<span class="badge-confirm">확정</span>', mixed: '<span class="badge-mixed">혼합</span>', limit: '<span class="badge-limit">한계/추정</span>' })[status];
const methodBadge = (method) =>
  method === 'direct' ? '<span class="badge-direct">직접 검증</span>' : '<span class="badge-indirect">간접 추정(정황적)</span>';

function sourceToggle({ tables, note, query }) {
  return `<details class="source-toggle"><summary>출처 · 원본 대조용 정보</summary><div class="source-body">
    <div><strong>사용한 테이블:</strong> ${tables.map((t) => `<code>${esc(t)}</code>`).join(', ')}</div>
    ${note ? `<div><strong>연결 기준:</strong> ${esc(note)}</div>` : ''}
    <div style="margin-top:6px"><strong>대조용 쿼리(예시):</strong></div><pre>${esc(query)}</pre></div></details>`;
}

function weekdayAverages() {
  const byDay = Array.from({ length: 7 }, () => []);
  (internalData.page_visit_daily || []).forEach((r) => byDay[new Date(`${r.visit_date}T00:00:00`).getDay()].push(r.pageview_count));
  return byDay.map((values) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0));
}

function renderAnalysisView() {
  const el = document.getElementById('analysisContent');
  if (!el) return;
  const d = internalData;
  const pct = (a, b) => (b ? ((a / b) * 100).toFixed(1) : '-');
  const days = weekdayAverages();
  const max = Math.max(...days, 1);
  const weekend = Math.round((days[0] + days[6]) / 2);
  const weekday = Math.round(days.slice(1, 6).reduce((a, b) => a + b, 0) / 5);
  const bars = days
    .map((v, i) => {
      const height = (v / max) * 110;
      const x = 16 + i * 48;
      return `<rect x="${x}" y="${130 - height}" width="30" height="${height}" rx="3" fill="${i === 0 || i === 6 ? '#2FB380' : '#3454D1'}"/>
        <text x="${x + 15}" y="${124 - height}" text-anchor="middle" font-size="10" fill="#6B7280">${v}</text>
        <text x="${x + 15}" y="146" text-anchor="middle" font-size="11" fill="#6B7280">${'일월화수목금토'[i]}</text>`;
    })
    .join('');

  const steps = d.onboarding_step_dropoff || [];
  const drops = steps.slice(1).map((s, i) => ({ name: `${steps[i].step_name} → ${s.step_name}`, rate: pct(steps[i].reached_count - s.reached_count, steps[i].reached_count) }));
  const worst = [...drops].sort((a, b) => b.rate - a.rate)[0] || { name: '-', rate: '-' };
  const plans = d.customer_plan_breakdown || [];
  const users = plans.reduce((a, p) => a + p.user_count, 0);
  const paid = users - (plans.find((p) => p.plan_name === 'free')?.user_count || 0);
  const features = d.feature_setting_adoption || [];

  const card = (title, status, body, source, method) =>
    `<div class="qa-card"><h4>${esc(title)} ${statusBadge(status)} ${method ? methodBadge(method) : ''}</h4><div class="qa-body">${body}</div>${sourceToggle(source)}</div>`;

  el.innerHTML = `
    <div class="draft-badge" style="font-size:12px;margin:0 0 14px">초안 · 가상 데이터로 구성한 예시 분석입니다</div>
    <div class="analysis-explain"><h3>배지 안내</h3>
      <p style="margin-bottom:0">${statusBadge('confirm')} 테이블 조회로 확인한 숫자 · ${statusBadge('mixed')} 일부만 확인 가능 · ${statusBadge('limit')} 이 데이터로는 결론을 낼 수 없음 · ${methodBadge('direct')} 값을 그대로 집계 · ${methodBadge('indirect')} 서로 다른 신호를 나란히 놓고 추정(인과 증명 아님)</p></div>
    <div class="section-header"><h2>주기적 패턴 탐색</h2><span class="hint">요일별 평균 기록 화면 조회 수</span></div>
    ${card(
      `주말 평균 ${weekend}회, 평일 평균 ${weekday}회`,
      'confirm',
      `<svg viewBox="0 0 352 152" style="width:100%;max-width:520px" role="img" aria-label="요일별 평균 조회 수">${bars}</svg><p style="margin-bottom:0">4주치 데이터라 계절 요인은 확인할 수 없습니다.</p>`,
      { tables: ['page_visit_daily'], query: "select extract(dow from visit_date) as dow, round(avg(pageview_count))\nfrom page_visit_daily\nwhere page_name = '기록 화면'\ngroup by dow order by dow;" },
      'direct',
    )}
    <div class="section-header"><h2>질문별 분석 결과</h2></div>
    ${card(
      '온보딩에서 가장 많이 이탈하는 구간은 어디인가',
      'confirm',
      `<p>이전 단계 대비 이탈률이 가장 높은 구간은 <strong>${esc(worst.name)} (${worst.rate}%)</strong>입니다.</p><ul>${drops.map((x) => `<li>${esc(x.name)}: ${x.rate}%</li>`).join('')}</ul>`,
      { tables: ['onboarding_step_dropoff'], query: 'select step_name, reached_count,\n  lag(reached_count) over (order by step_order) as previous\nfrom onboarding_step_dropoff order by step_order;' },
      'direct',
    )}
    ${card(
      '이탈한 사람이 나중에 다시 돌아왔는지 알 수 있는가',
      'limit',
      '<p>집계 테이블에는 사용자·세션 식별자가 없어 같은 사람의 이동을 이어 볼 수 없습니다. <strong>판단 불가</strong>로 둡니다.</p>',
      { tables: ['onboarding_step_dropoff', 'page_visit_summary'], note: '공통 식별자 없음', query: '-- 두 테이블 모두 user_id / session_id 컬럼이 없음' },
    )}
    <div class="section-header"><h2>교차 분석</h2></div>
    ${card(
      '유료 전환이 낮은 것과 프리미엄 안내 화면 방문이 적은 것이 함께 나타난다',
      'mixed',
      `<p>유료 이용자는 전체의 <strong>${pct(paid, users)}%</strong>이고, 프리미엄 안내 화면 조회 수는 기록 화면의 <strong>${pct(d.page_visit_summary?.find((p) => p.page_name === '프리미엄 안내')?.pageview_count || 0, d.page_visit_summary?.find((p) => p.page_name === '기록 화면')?.pageview_count)}%</strong>입니다. 노출이 적어 전환이 낮다고 단정할 수는 없습니다.</p>`,
      { tables: ['customer_plan_breakdown', 'page_visit_summary'], note: '공통 join key 없음 — 합계를 나란히 비교', query: 'select plan_name, user_count from customer_plan_breakdown;\nselect page_name, pageview_count from page_visit_summary;' },
      'indirect',
    )}
    ${card(
      '설정형 기능은 간단한 알림 외에는 사용 비율이 낮다',
      'confirm',
      `<ul>${features.map((f) => `<li>${esc(f.feature_name)}: ${pct(f.enabled_count, f.total_count)}%</li>`).join('')}</ul>`,
      { tables: ['feature_setting_adoption'], query: 'select feature_name,\n  round(enabled_count::numeric / total_count * 100, 1) as pct\nfrom feature_setting_adoption order by pct desc;' },
      'direct',
    )}`;
}
