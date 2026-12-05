import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSearchText,
  filterExercises,
  parseListParams,
  toListSearch,
  describeConditions,
} from '../src/index.js';

const fixture = [
  {
    id: 'push-up',
    name: '푸시업',
    aliases: ['팔굽혀펴기', 'Push-up'],
    muscleGroup: 'chest',
    primaryEquipment: 'bodyweight',
  },
  {
    id: 'dumbbell-bench-press',
    name: '덤벨 벤치프레스',
    aliases: ['덤벨 체스트 프레스', 'Dumbbell Bench Press'],
    muscleGroup: 'chest',
    primaryEquipment: 'dumbbell',
  },
  {
    id: 'dumbbell-shoulder-press',
    name: '덤벨 숄더 프레스',
    aliases: ['Dumbbell Shoulder Press'],
    muscleGroup: 'shoulders',
    primaryEquipment: 'dumbbell',
  },
  {
    id: 'leg-press',
    name: '레그 프레스',
    aliases: ['Leg Press'],
    muscleGroup: 'legs',
    primaryEquipment: 'machine',
  },
];

const ids = (list) => list.map((e) => e.id);

test('normalizeSearchText removes all whitespace and lowercases latin letters', () => {
  assert.equal(normalizeSearchText('  덤벨 벤치 프레스 '), '덤벨벤치프레스');
  assert.equal(normalizeSearchText('Dumbbell\tBench  PRESS'), 'dumbbellbenchpress');
  assert.equal(normalizeSearchText(undefined), '');
});

test('spacing variants of a name return the same result (8.2)', () => {
  const a = filterExercises(fixture, { query: '덤벨 벤치 프레스' });
  const b = filterExercises(fixture, { query: '덤벨벤치프레스' });
  assert.deepEqual(ids(a), ['dumbbell-bench-press']);
  assert.deepEqual(ids(a), ids(b));
});

test('aliases are searched, ignoring latin case', () => {
  assert.deepEqual(ids(filterExercises(fixture, { query: '팔굽혀' })), ['push-up']);
  assert.deepEqual(ids(filterExercises(fixture, { query: 'DUMBBELL bench' })), [
    'dumbbell-bench-press',
  ]);
});

test('search is a contiguous substring match, not an independent word match', () => {
  // '덤벨'과 '프레스'가 모두 들어간 이름이 있어도, 붙여 쓴 문자열이 연속으로 나타나야 한다.
  assert.deepEqual(ids(filterExercises(fixture, { query: '덤벨 프레스' })), []);
  assert.deepEqual(ids(filterExercises(fixture, { query: '프레스' })), [
    'dumbbell-bench-press',
    'dumbbell-shoulder-press',
    'leg-press',
  ]);
});

test('muscle group, equipment and query must all match', () => {
  assert.deepEqual(ids(filterExercises(fixture, { muscle: 'chest', equipment: 'dumbbell' })), [
    'dumbbell-bench-press',
  ]);
  assert.deepEqual(ids(filterExercises(fixture, { muscle: 'chest', equipment: 'barbell' })), []);
  assert.deepEqual(
    ids(filterExercises(fixture, { query: '프레스', equipment: 'dumbbell' })),
    ['dumbbell-bench-press', 'dumbbell-shoulder-press'],
  );
});

test('results are sorted by Korean name, then id, and de-duplicated', () => {
  const twin = { ...fixture[3], id: 'leg-press-a' };
  const list = filterExercises([...fixture, fixture[0], twin]);
  assert.deepEqual(ids(list), [
    'dumbbell-bench-press',
    'dumbbell-shoulder-press',
    'leg-press',
    'leg-press-a',
    'push-up',
  ]);
});

test('an alias shared by two exercises shows both', () => {
  const shared = [
    { ...fixture[1], aliases: ['프레스 운동'] },
    { ...fixture[2], aliases: ['프레스 운동'] },
  ];
  assert.equal(filterExercises(shared, { query: '프레스운동' }).length, 2);
});

test('parseListParams treats unknown muscle/equipment values as "all"', () => {
  const parsed = parseListParams(new URLSearchParams('q=%20벤치%20&muscle=neck&equipment=cable'));
  assert.deepEqual(parsed, { query: '벤치', muscle: null, equipment: 'cable' });
  assert.deepEqual(parseListParams(new URLSearchParams('')), {
    query: '',
    muscle: null,
    equipment: null,
  });
});

test('toListSearch writes only the conditions that are applied', () => {
  assert.equal(toListSearch({ query: '', muscle: null, equipment: null }), '');
  assert.equal(
    toListSearch({ query: '덤벨', muscle: 'chest', equipment: null }),
    '?q=%EB%8D%A4%EB%B2%A8&muscle=chest',
  );
  const round = parseListParams(
    new URLSearchParams(toListSearch({ query: 'a b', muscle: 'legs', equipment: 'machine' })),
  );
  assert.deepEqual(round, { query: 'a b', muscle: 'legs', equipment: 'machine' });
});

test('describeConditions labels the applied conditions in reading order', () => {
  assert.deepEqual(describeConditions({ query: '', muscle: 'chest', equipment: 'dumbbell' }), [
    '가슴',
    '덤벨',
  ]);
  assert.deepEqual(describeConditions({ query: '벤치', muscle: null, equipment: null }), [
    '‘벤치’ 검색',
  ]);
  assert.deepEqual(describeConditions({ query: '', muscle: null, equipment: null }), []);
});
