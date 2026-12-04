// 이 파일의 회사·서비스·수치·기사는 모두 데모용으로 만든 가상 데이터입니다.

const virtualMonth = (i) => `2026-${String(i + 1).padStart(2, '0')}-01`;

// 가상 서비스 "책갈피노트"(독서 기록 앱)의 내부 집계 테이블
const INTERNAL_SEED = {
  customer_monthly_trend: [820, 910, 1035, 990, 1120, 1260, 1230, 1380, 1520, 1610].map((n, i) => ({ year_month: virtualMonth(i), customer_count: n })),
  customer_plan_breakdown: [
    { plan_name: 'free', user_count: 11240 },
    { plan_name: 'premium_monthly', user_count: 410 },
    { plan_name: 'premium_yearly', user_count: 230 },
  ],
  page_visit_daily: Array.from({ length: 28 }, (_, i) => {
    const day = i + 1; // 2026-10-01은 목요일
    const weekday = (4 + i) % 7;
    const base = weekday === 0 ? 1480 : weekday === 6 ? 1350 : weekday === 1 ? 940 : 1060;
    return { visit_date: `2026-10-${String(day).padStart(2, '0')}`, page_name: '기록 화면', pageview_count: base + ((i * 37) % 90) };
  }),
  page_visit_summary: [
    { page_name: '기록 화면', pageview_count: 32800 },
    { page_name: '서재', pageview_count: 21400 },
    { page_name: '통계', pageview_count: 6200 },
    { page_name: '프리미엄 안내', pageview_count: 2100 },
  ],
  onboarding_step_dropoff: [
    { step_order: 1, step_name: '가입 시작', reached_count: 1900 },
    { step_order: 2, step_name: '관심 분야 선택', reached_count: 1530 },
    { step_order: 3, step_name: '첫 책 등록', reached_count: 1020 },
    { step_order: 4, step_name: '첫 기록 작성', reached_count: 760 },
  ],
  feature_setting_adoption: [
    { feature_name: '읽기 알림', enabled_count: 4810, total_count: 11880 },
    { feature_name: '월간 목표', enabled_count: 2970, total_count: 11880 },
    { feature_name: '서재 공유', enabled_count: 540, total_count: 11880 },
    { feature_name: '외부 앱 연동', enabled_count: 190, total_count: 11880 },
  ],
};

const metricRow = (id, article_id, metric_definition_id, metric_value, unit, observed_date, research_question_id) =>
  ({ id, article_id, metric_definition_id, metric_value, unit, observed_date, research_question_id });
const articleRow = (id, title, published_date, source_name, category) =>
  ({ id, url: `https://example.com/virtual/${id}`, title, published_date, source_name, category, owner: '데모', uploaded_by: '데모', review_note: null });

const SEED = {
  researchCategories: [
    { id: 1, category_name: '가격', description: '가격/과금 관련 리서치', is_active: true },
    { id: 2, category_name: '시장', description: '시장 규모와 수요 관련 리서치', is_active: true },
    { id: 3, category_name: '제품', description: '제품 사용성과 전환 관련 리서치', is_active: true },
  ],
  researchQuestions: [
    { id: 1, question_text: '경쟁사의 가격 정책은 어떻게 바뀌고 있는가?', track: '가격', is_active: true },
    { id: 2, question_text: '시장 성장 또는 수요 변화가 수치로 확인되는가?', track: '시장', is_active: true },
    { id: 3, question_text: '제품 사용성과 전환에 영향을 주는 객관 사실은 무엇인가?', track: '제품', is_active: true },
  ],
  metricDefinitions: [
    { id: 1, metric_name: '월간 활성 사용자 수', default_unit: '명', description: '서비스의 월간 활성 사용자 규모', is_active: true },
    { id: 2, metric_name: '전환율', default_unit: '%', description: '특정 퍼널 또는 가입 전환 비율', is_active: true },
    { id: 3, metric_name: '매출', default_unit: '억 원', description: '기사에 명시된 매출 규모', is_active: true },
    { id: 4, metric_name: '월 구독료', default_unit: '원', description: '유료 요금제의 월 이용 가격', is_active: true },
  ],
  articles: [
    articleRow(103, '[가상] 독서 기록 앱 시장, 여름 이용자 증가', '2026-08-04', '가상 데이터랩', '시장'),
    articleRow(102, '[가상] 리드루프 상반기 이용 지표 공개', '2026-06-18', '가상 경제일보', '시장'),
    articleRow(101, '[가상] 리드루프, 1분기 성장세 지속', '2026-04-09', '가상 경제일보', '시장'),
  ],
  articleMetrics: [
    metricRow(201, 101, 1, 62000, '명', '2026-03-31', 2),
    metricRow(202, 101, 3, 7.5, '억 원', '2026-03-31', 2),
    metricRow(203, 101, 2, 2.4, '%', '2026-03-31', 2),
    metricRow(204, 102, 1, 78000, '명', '2026-05-31', 2),
    metricRow(205, 102, 2, 2.9, '%', '2026-05-31', 2),
    metricRow(206, 103, 1, 91000, '명', '2026-07-31', 2),
    metricRow(207, 103, 3, 11.2, '억 원', '2026-07-31', 2),
    metricRow(208, 103, 2, 3.3, '%', '2026-07-31', 2),
  ],
  articleFacts: [
    { id: 301, article_id: 101, statement: '리드루프는 1분기에 이용자 증가세가 이어졌다고 밝혔다.', research_question_id: 2 },
    { id: 302, article_id: 102, statement: '리드루프의 5월 월간 활성 사용자 수는 7만 8천 명이다.', research_question_id: 2 },
    { id: 303, article_id: 103, statement: '여름 방학 기간에 독서 기록 앱의 신규 설치가 늘었다.', research_question_id: 2 },
  ],
  widgetSettings: [
    { id: 401, metric_definition_id: 1, chart_type: 'line', sort_order: 1 },
    { id: 402, metric_definition_id: 2, chart_type: 'bar', sort_order: 2 },
  ],
  internalData: INTERNAL_SEED,
};

const emptySuggestions = () => ({ categories: [], questions: [], metrics: [], unmappedMetrics: [] });

// 직접 체험용 가상 기사. example은 미리 작성해 둔 결과이며 AI가 생성한 것이 아닙니다.
const SAMPLES = [
  {
    id: 'market',
    label: '시장 · 리드루프 이용자 12만 명',
    category: '시장',
    title: '[가상] 리드루프, 월간 활성 사용자 12만 명 돌파',
    url: 'https://example.com/virtual/readloop-mau',
    text: `[가상 기사] 독서 기록 앱 리드루프가 2026년 9월 기준 월간 활성 사용자 12만 명을 넘어섰다고 10월 12일 밝혔다. 회사에 따르면 상반기 매출은 18억 원으로 집계됐다. 무료 이용자가 유료 요금제로 넘어간 전환율은 9월 4.2%였다.
회사 측은 알림 기능을 개편한 뒤 7일 이상 연속으로 기록한 이용자 비율이 31%까지 올랐다고 설명했다. 이용자의 절반 이상은 20대와 30대였으며, 평일보다 주말 기록량이 많았다.
리드루프는 내년 상반기 중 가족이 함께 쓰는 공유 서재 기능을 출시할 계획이라고 덧붙였다.`,
    example: {
      articleInfo: { title: '[가상] 리드루프, 월간 활성 사용자 12만 명 돌파', publishedDate: '2026-10-12', sourceName: '가상 경제일보' },
      metrics: [
        { metricDefinitionId: 1, value: 120000, unit: '명', observedDate: '2026-09-30', researchQuestionId: 2 },
        { metricDefinitionId: 3, value: 18, unit: '억 원', observedDate: '2026-06-30', researchQuestionId: 2 },
        { metricDefinitionId: 2, value: 4.2, unit: '%', observedDate: '2026-09-30', researchQuestionId: 2 },
      ],
      facts: [
        { statement: '리드루프의 월간 활성 사용자 수는 2026년 9월 기준 12만 명을 넘었다.', researchQuestionId: 2 },
        { statement: '리드루프 이용자는 평일보다 주말에 기록을 더 많이 남겼다.', researchQuestionId: 2 },
      ],
      suggestions: {
        ...emptySuggestions(),
        unmappedMetrics: [{ metricName: '7일 연속 기록 비율', value: 31, unit: '%', observedDate: null, researchQuestionId: 2, similarExistingMetricIds: [], similarExistingMetricNames: [] }],
      },
    },
  },
  {
    id: 'price',
    label: '가격 · 페이지모아 구독료 인하',
    category: '가격',
    title: '[가상] 페이지모아, 프리미엄 월 구독료 4,900원으로 인하',
    url: 'https://example.com/virtual/pagemoa-price',
    text: `[가상 기사] 독서 관리 서비스 페이지모아가 11월 1일부터 프리미엄 월 구독료를 5,900원에서 4,900원으로 낮춘다고 10월 20일 발표했다. 연간 구독 상품은 49,000원으로 유지하며, 신규 가입자에게 제공하는 무료 체험 기간은 7일에서 14일로 늘린다.
페이지모아는 지난 8월 일부 이용자를 대상으로 새 요금을 시험한 결과 유료 전환율이 3.1%에서 3.8%로 높아졌다고 밝혔다. 기존 월 구독자에게도 다음 결제일부터 인하된 요금이 적용된다.
회사는 통계 화면과 메모 내보내기 기능은 계속 유료 요금제에서만 제공한다고 설명했다.`,
    example: {
      articleInfo: { title: '[가상] 페이지모아, 프리미엄 월 구독료 4,900원으로 인하', publishedDate: '2026-10-20', sourceName: '가상 IT뉴스' },
      metrics: [
        { metricDefinitionId: 4, value: 4900, unit: '원', observedDate: '2026-11-01', researchQuestionId: 1 },
        { metricDefinitionId: 2, value: 3.8, unit: '%', observedDate: '2026-08-31', researchQuestionId: 1 },
      ],
      facts: [
        { statement: '페이지모아는 11월 1일부터 프리미엄 월 구독료를 5,900원에서 4,900원으로 낮춘다.', researchQuestionId: 1 },
        { statement: '신규 가입자의 무료 체험 기간은 7일에서 14일로 늘어난다.', researchQuestionId: 1 },
      ],
      suggestions: {
        ...emptySuggestions(),
        metrics: [{ metricName: '무료 체험 기간', defaultUnit: '일', description: '신규 가입자에게 제공하는 무료 이용 기간', reason: '가격 정책 비교에 필요한 값입니다.', similarExistingMetricIds: [], similarExistingMetricNames: [] }],
      },
    },
  },
  {
    id: 'product',
    label: '제품 · 북마루 온보딩 개편',
    category: '제품',
    title: '[가상] 북마루, 온보딩을 3단계로 줄이자 가입 완료율 상승',
    url: 'https://example.com/virtual/bookmaru-onboarding',
    text: `[가상 기사] 서재 정리 앱 북마루는 가입 절차를 6단계에서 3단계로 줄인 뒤 가입 완료 전환율이 52%에서 68%로 높아졌다고 9월 30일 밝혔다. 개편 전에는 관심 분야 선택 화면에서 이탈이 가장 많았고, 새 화면에서는 이 단계를 건너뛸 수 있게 했다.
첫 책 등록은 표지를 촬영해 자동으로 입력하는 방식을 기본값으로 바꿨다. 북마루에 따르면 개편 이후 첫 주 재방문율은 41%였다.
회사는 접근성 개선을 위해 글자 크기 설정과 화면 읽기 지원도 함께 적용했다고 전했다.`,
    example: {
      articleInfo: { title: '[가상] 북마루, 온보딩을 3단계로 줄이자 가입 완료율 상승', publishedDate: '2026-09-30', sourceName: '가상 프로덕트 매거진' },
      metrics: [{ metricDefinitionId: 2, value: 68, unit: '%', observedDate: '2026-09-30', researchQuestionId: 3 }],
      facts: [
        { statement: '북마루는 가입 절차를 6단계에서 3단계로 줄였다.', researchQuestionId: 3 },
        { statement: '개편 전에는 관심 분야 선택 화면에서 이탈이 가장 많았다.', researchQuestionId: 3 },
      ],
      suggestions: {
        ...emptySuggestions(),
        unmappedMetrics: [{ metricName: '첫 주 재방문율', value: 41, unit: '%', observedDate: null, researchQuestionId: 3, similarExistingMetricIds: [], similarExistingMetricNames: [] }],
      },
    },
  },
];
