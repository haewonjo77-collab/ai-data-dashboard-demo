// 로컬 개발·테스트용. Netlify Blobs의 조건부 쓰기 동작만 흉내 낸다.
export function memoryStore() {
  const data = new Map();
  let version = 0;
  return {
    async get(key) {
      return data.get(key)?.value ?? null;
    },
    async getWithMetadata(key) {
      const entry = data.get(key);
      return entry ? { data: JSON.parse(entry.value), etag: entry.etag } : null;
    },
    async setJSON(key, value, options = {}) {
      const entry = data.get(key);
      if (options.onlyIfNew && entry) return { modified: false };
      if (options.onlyIfMatch && entry?.etag !== options.onlyIfMatch) return { modified: false };
      data.set(key, { value: JSON.stringify(value), etag: String(++version) });
      return { modified: true, etag: String(version) };
    },
    async set(key, value) {
      data.set(key, { value: String(value), etag: String(++version) });
    },
  };
}
