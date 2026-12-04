// 호출량 관리. 한 개의 JSON 상태를 ETag 조건부 쓰기(CAS)로 갱신한다.
// 저장소를 읽지 못하거나 경합이 계속되면 호출을 허용하지 않는다(fail closed).
import { createHash } from 'node:crypto';

export const LIMITS = {
  perIpPerDay: 20,
  perDay: 100,
  perMonth: 1000,
  // 함수 실행 시간 월 예산: 2 GB-hour(기본 메모리 1GB) ≒ Netlify 20 크레딧
  computeMsPerMonth: 2 * 60 * 60 * 1000,
};

const KEY = 'usage';

// 한국 시간 기준 날짜
const kstDay = (now) => new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);

// ponytail: IP는 날짜를 섞은 해시로만 남긴다. 비공개 저장소 안의 하루짜리 값이라 비밀 salt는 두지 않았다.
const hashIp = (ip, day) => createHash('sha256').update(`${day}|${ip}`).digest('hex').slice(0, 16);

async function update(store, now, mutate) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await store.getWithMetadata(KEY, { type: 'json' });
    const day = kstDay(now);
    const month = day.slice(0, 7);
    const state = current?.data ?? {};
    if (state.month !== month) Object.assign(state, { month, monthCount: 0, computeMs: 0 });
    if (state.day !== day) Object.assign(state, { day, dayCount: 0, ips: {} });

    const refused = mutate(state, day);
    if (refused) return { ok: false, code: refused };

    const result = await store.setJSON(KEY, state, current ? { onlyIfMatch: current.etag } : { onlyIfNew: true });
    if (result.modified) return { ok: true, state };
  }
  return { ok: false, code: 'busy' };
}

export async function reserve(store, ip, now = Date.now()) {
  if (await store.get('disabled')) return { ok: false, code: 'disabled' };
  return update(store, now, (state, day) => {
    const id = hashIp(ip, day);
    if (state.computeMs >= LIMITS.computeMsPerMonth) return 'limit_monthly';
    if (state.monthCount >= LIMITS.perMonth) return 'limit_monthly';
    if (state.dayCount >= LIMITS.perDay) return 'limit_daily';
    if ((state.ips[id] ?? 0) >= LIMITS.perIpPerDay) return 'limit_ip';
    state.monthCount += 1;
    state.dayCount += 1;
    state.ips[id] = (state.ips[id] ?? 0) + 1;
    return null;
  });
}

export async function recordCompute(store, ms, now = Date.now()) {
  await update(store, now, (state) => {
    state.computeMs += Math.max(0, Math.round(ms));
    return null;
  });
}
