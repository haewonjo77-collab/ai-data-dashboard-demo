// 로컬 확인용 서버. 기본은 모의 AI(비용 없음)입니다.
// 실제 OpenAI를 호출하려면 REAL_AI=1 과 OPENAI_API_KEY를 직접 지정합니다(비용 발생).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { handle } from './lib/analyze.mjs';
import { memoryStore } from './lib/memory-store.mjs';

const PORT = Number(process.env.PORT || 8888);
const ROOT = resolve(import.meta.dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml' };
const real = process.env.REAL_AI === '1';
const store = memoryStore();

// 본문에서 첫 숫자와 첫 문장을 뽑아 그럴듯한 형식으로 돌려주는 가짜 응답
async function mockAI(_url, options) {
  const lines = JSON.parse(options.body).input.split('\n');
  const after = (label) => lines[lines.indexOf(label) + 1];
  const questions = JSON.parse(after('Active research questions:'));
  const metrics = JSON.parse(after('Allowed metric definitions:'));
  const text = lines.slice(lines.indexOf('Article text:') + 1).join(' ');
  const number = Number(text.replace(/\d{4}년|\d+월|\d+일/g, '').match(/\d+(\.\d+)?/)?.[0] ?? 1);
  const result = {
    articleInfo: { title: '모의 분석', publishedDate: null, sourceName: '모의 AI' },
    metrics: [{ metricDefinitionId: metrics[0].id, value: number, unit: metrics[0].default_unit, observedDate: null, researchQuestionId: questions[0].id }],
    facts: [{ statement: `[모의] ${text.split('.')[0].slice(0, 120)}.`, researchQuestionId: questions[0].id }],
    suggestions: { categories: [], questions: [], metrics: [], unmappedMetrics: [] },
  };
  return new Response(JSON.stringify({ status: 'completed', output: [{ content: [{ type: 'output_text', text: JSON.stringify(result) }] }] }));
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === '/api/analyze') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const request = new Request(url, {
      method: req.method,
      headers: req.headers,
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
    });
    const response = await handle(request, {
      ip: req.socket.remoteAddress,
      store,
      env: real ? process.env : { OPENAI_API_KEY: 'mock', OPENAI_MODEL: 'mock-ai' },
      fetch: real ? fetch : mockAI,
    });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
    return;
  }
  const file = join(ROOT, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!file.startsWith(ROOT)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT} (${real ? '실제 AI — 비용 발생' : '모의 AI'})`));
