import { readFileSync, statSync } from 'node:fs';

/**
 * 생성된 공개 데이터 파일을 읽는다. 파일이 다시 생성되면(수정 시각 변경) 새로 읽는다.
 * 비공개 전환 후 재생성한 데이터가 서버 재시작 없이 반영되도록 하기 위함이다.
 */
export function createExerciseStore(dataFile) {
  let cache = null;

  function load() {
    const { mtimeMs } = statSync(dataFile);
    if (!cache || cache.mtimeMs !== mtimeMs) {
      const parsed = JSON.parse(readFileSync(dataFile, 'utf8'));
      if (!Array.isArray(parsed.items)) throw new Error(`items 목록이 없는 데이터 파일: ${dataFile}`);
      cache = {
        mtimeMs,
        etag: `W/"${parsed.items.length}-${Math.round(mtimeMs)}"`,
        payload: parsed,
        byId: new Map(parsed.items.map((item) => [item.id, item])),
      };
    }
    return cache;
  }

  return {
    list: () => load(),
    get: (id) => load().byId.get(id) ?? null,
  };
}
