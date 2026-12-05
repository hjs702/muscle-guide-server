import { isEquipment, isMuscleGroup, muscleLabel, equipmentLabel } from './constants.js';

// 8.2 검색 규칙: 공백을 모두 지우고 영문은 소문자로 비교한다.
export function normalizeSearchText(value) {
  return String(value ?? '')
    .normalize('NFC')
    .replace(/\s+/g, '')
    .toLowerCase();
}

function matchesQuery(exercise, normalizedQuery) {
  if (!normalizedQuery) return true;
  return [exercise.name, ...(exercise.aliases ?? [])].some((text) =>
    normalizeSearchText(text).includes(normalizedQuery),
  );
}

// 8.3 정렬: 한국어 이름 가나다순, 이름이 같으면 id 순
export function compareExercises(a, b) {
  const byName = a.name.localeCompare(b.name, 'ko');
  if (byName !== 0) return byName;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

// 8.3 필터 조합: 부위·주 기구·검색어를 모두 만족하는 종목. null 또는 빈 값은 '전체'.
export function filterExercises(exercises, { query = '', muscle = null, equipment = null } = {}) {
  const normalizedQuery = normalizeSearchText(query);
  const seen = new Set();
  const result = [];
  for (const exercise of exercises) {
    if (seen.has(exercise.id)) continue;
    seen.add(exercise.id);
    if (muscle && exercise.muscleGroup !== muscle) continue;
    if (equipment && exercise.primaryEquipment !== equipment) continue;
    if (!matchesQuery(exercise, normalizedQuery)) continue;
    result.push(exercise);
  }
  return result.sort(compareExercises);
}

// 8.4 주소의 부위·기구 값이 유효하지 않으면 해당 조건을 전체로 처리한다.
export function parseListParams(params) {
  const get = (key) => (typeof params.get === 'function' ? params.get(key) : params[key]) ?? '';
  const muscle = get('muscle');
  const equipment = get('equipment');
  return {
    query: String(get('q')).trim(),
    muscle: isMuscleGroup(muscle) ? muscle : null,
    equipment: isEquipment(equipment) ? equipment : null,
  };
}

export function toListSearch({ query = '', muscle = null, equipment = null } = {}) {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (muscle) params.set('muscle', muscle);
  if (equipment) params.set('equipment', equipment);
  const search = params.toString();
  return search ? `?${search}` : '';
}

// 적용 조건 표시: 부위 → 기구 → 검색어 순서
export function describeConditions({ query = '', muscle = null, equipment = null } = {}) {
  const parts = [];
  if (muscle) parts.push(muscleLabel(muscle));
  if (equipment) parts.push(equipmentLabel(equipment));
  if (query) parts.push(`‘${query}’ 검색`);
  return parts;
}
