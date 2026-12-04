import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle, MODEL } from '../lib/analyze.mjs';
import { LIMITS, reserve, recordCompute } from '../lib/quota.mjs';
import { memoryStore } from '../lib/memory-store.mjs';

const env = { OPENAI_API_KEY: 'test-key' };
const payload = {
  title: '가상 기사',
  category: '시장',
  text: '가상 서비스의 이용자가 늘었다는 내용입니다. '.repeat(12),
  categories: [{ id: 1, category_name: '시장' }],
  questions: [{ id: 2, question_text: '수요 변화가 있는가?', track: '시장' }, { id: 3, question_text: '다른 카테고리', track: '가격' }],
  metrics: [{ id: 1, metric_name: '월간 활성 사용자 수', default_unit: '명' }],
};

const request = (body = payload, origin = 'https://demo.test') =>
  new Request('https://demo.test/api/analyze', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

const aiReply = (result) => async (url, options) => {
  aiReply.sent = JSON.parse(options.body);
  return new Response(JSON.stringify({ status: 'completed', output: [{ content: [{ type: 'output_text', text: JSON.stringify(result) }] }] }));
};

const good = {
  articleInfo: { title: 'x', publishedDate: '2026-10-01', sourceName: null },
  metrics: [
    { metricDefinitionId: 1, value: 1200, unit: '명', observedDate: 'null', researchQuestionId: 2 },
    { metricDefinitionId: 99, value: 5, unit: '명', observedDate: null, researchQuestionId: 2 },
  ],
  facts: [{ statement: '이용자가 늘었다.', researchQuestionId: 2 }, { statement: '다른 질문', researchQuestionId: 3 }],
  suggestions: { categories: [], questions: [], metrics: [], unmappedMetrics: [] },
};

const run = (req, extra = {}) => handle(req, { ip: '203.0.113.1', store: memoryStore(), env, fetch: aiReply(good), ...extra });

test('목록에 없는 ID는 버리고 선택한 카테고리의 질문만 보낸다', async () => {
  const response = await run(request());
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.metrics.length, 1);
  assert.equal(body.metrics[0].observedDate, null);
  assert.equal(body.facts.length, 1);
  assert.equal(body.dropped, 2);
  assert.equal(body.meta.model, MODEL);
  assert.equal(aiReply.sent.store, false);
  assert.equal(aiReply.sent.max_output_tokens, 2000);
  assert.ok(!aiReply.sent.input.includes('다른 카테고리'));
});

test('잘못된 요청은 AI를 부르지 않는다', async () => {
  const never = async () => assert.fail('AI를 호출하면 안 됨');
  const cases = [
    [request(payload, 'https://evil.test'), 403],
    [request({ ...payload, text: '짧음' }), 400],
    [request({ ...payload, text: 'a'.repeat(12001) }), 400],
    [request({ ...payload, metrics: [] }), 400],
    [request({ ...payload, questions: Array.from({ length: 21 }, (_, id) => ({ id })) }), 400],
    [new Request('https://demo.test/api/analyze'), 405],
  ];
  for (const [req, status] of cases) assert.equal((await run(req, { fetch: never })).status, status);
  assert.equal((await run(request(), { env: {}, fetch: never })).status, 503);
  assert.equal((await run(request(), { env: { ...env, DEMO_DISABLED: '1' }, fetch: never })).status, 503);
});

test('IP·일·월·실행시간 한도와 중지 플래그', async () => {
  const now = Date.parse('2026-12-05T03:00:00Z');
  const store = memoryStore();
  for (let i = 0; i < LIMITS.perIpPerDay; i++) assert.ok((await reserve(store, 'a', now)).ok);
  assert.equal((await reserve(store, 'a', now)).code, 'limit_ip');
  assert.ok((await reserve(store, 'b', now)).ok);

  for (let i = LIMITS.perIpPerDay + 1; i < LIMITS.perDay; i++) assert.ok((await reserve(store, `ip${i}`, now)).ok);
  assert.equal((await reserve(store, 'c', now)).code, 'limit_daily');
  assert.ok((await reserve(store, 'a', now + 24 * 3600 * 1000)).ok, '다음 날 초기화');

  await recordCompute(store, LIMITS.computeMsPerMonth, now + 24 * 3600 * 1000);
  assert.equal((await reserve(store, 'd', now + 24 * 3600 * 1000)).code, 'limit_monthly');
  assert.ok((await reserve(store, 'd', Date.parse('2027-01-02T00:00:00Z'))).ok, '다음 달 초기화');

  await store.set('disabled', '1');
  assert.equal((await reserve(store, 'e', now)).code, 'disabled');
});

test('동시에 들어와도 IP 한도를 넘기지 않고, 저장 실패 시 허용하지 않는다', async () => {
  const store = memoryStore();
  const results = await Promise.all(Array.from({ length: 40 }, () => reserve(store, 'a')));
  assert.ok(results.filter((r) => r.ok).length <= LIMITS.perIpPerDay);
  const broken = { ...memoryStore(), setJSON: async () => ({ modified: false }) };
  assert.equal((await reserve(broken, 'a')).ok, false);
});

test('OpenAI 오류를 구분해 알린다', async () => {
  const reply = (status, code) => async () => new Response(JSON.stringify({ error: { code } }), { status });
  const codeOf = async (fetch) => (await (await run(request(), { fetch })).json()).error;
  assert.equal(await codeOf(reply(429, 'project_spend_limit_exceeded')), 'budget');
  assert.equal(await codeOf(reply(429, 'rate_limit_exceeded')), 'busy');
  assert.equal(await codeOf(reply(500, 'server_error')), 'ai_error');
  assert.equal(await codeOf(async () => { throw Object.assign(new Error(), { name: 'TimeoutError' }); }), 'ai_timeout');
});
