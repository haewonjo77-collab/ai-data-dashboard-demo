import { getStore } from '@netlify/blobs';
import { handle } from '../../lib/analyze.mjs';

export default (request, context) =>
  handle(request, {
    ip: context.ip,
    store: getStore({ name: 'demo-quota', consistency: 'strong' }),
    env: process.env,
  });

// rateLimit은 함수가 실행되기 전에 Netlify가 차단한다(실행 시간 크레딧을 쓰지 않는다).
export const config = {
  path: '/api/analyze',
  rateLimit: { windowLimit: 5, windowSize: 180, aggregateBy: ['ip', 'domain'] },
};
