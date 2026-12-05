import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toPublicItems, validateRecord, validateRecords } from '../src/content/validate.js';
import { resolveMediaPath } from '../src/content/files.js';

const existing = new Set(['/media/a/start.png', '/media/a/end.png']);
const options = { mediaExists: (src) => existing.has(src), today: '2026-10-21' };

function makeRecord(overrides = {}) {
  return {
    id: 'a',
    status: 'published',
    public: {
      name: '덤벨 벤치프레스',
      aliases: ['덤벨 프레스', '덤벨벤치프레스', 'Dumbbell Bench Press'],
      muscleGroup: 'chest',
      primaryEquipment: 'dumbbell',
      requiredEquipment: ['덤벨', '플랫 벤치'],
      summary: '벤치에 누워 덤벨 두 개를 가슴 위로 밀어 올리는 운동',
      steps: [{ title: '준비', body: '벤치에 눕는다.' }],
      cautions: ['허리를 과하게 젖히지 않는다.'],
      thumbnail: { src: '/media/a/end.png', alt: '끝 자세' },
      media: [
        { type: 'image', role: 'start', src: '/media/a/start.png', alt: '시작', caption: '시작 자세', order: 1 },
        { type: 'image', role: 'end', src: '/media/a/end.png', alt: '끝', caption: '끝 자세', order: 2 },
      ],
      sources: [{ title: 'Exercise', publisher: 'ACE', url: 'https://example.org', usedFor: '수행 순서' }],
      reviewedAt: '2026-10-20',
      ...overrides.public,
    },
    internal: { reviewer: '검토자', usageBasis: ['CC BY-SA 4.0'], ...overrides.internal },
    ...(overrides.status ? { status: overrides.status } : {}),
    ...(overrides.id ? { id: overrides.id } : {}),
  };
}

test('a complete published record passes', () => {
  assert.deepEqual(validateRecord(makeRecord(), options), []);
});

test('reports disallowed muscle/equipment values, empty steps and missing media files', () => {
  const errors = validateRecord(
    makeRecord({
      public: {
        muscleGroup: 'neck',
        primaryEquipment: 'kettlebell',
        steps: [],
        thumbnail: { src: '/media/a/missing.png', alt: 'x' },
      },
    }),
    options,
  );
  assert.ok(errors.some((e) => e.includes('부위 값: neck')));
  assert.ok(errors.some((e) => e.includes('주 기구 값: kettlebell')));
  assert.ok(errors.some((e) => e.includes('steps(수행 순서)가 비어')));
  assert.ok(errors.some((e) => e.includes('missing.png')));
});

test('published records need sources, a review date and a reviewer', () => {
  const errors = validateRecord(
    makeRecord({ public: { sources: [], reviewedAt: null }, internal: { reviewer: null } }),
    options,
  );
  assert.ok(errors.some((e) => e.includes('sources(출처)')));
  assert.ok(errors.some((e) => e.includes('reviewedAt')));
  assert.ok(errors.some((e) => e.includes('internal.reviewer')));
});

test('review records may lack reviewer and review date', () => {
  const record = makeRecord({ status: 'review', public: { reviewedAt: null }, internal: { reviewer: null } });
  assert.deepEqual(validateRecord(record, options), []);
});

test('duplicate ids are reported', () => {
  const problems = validateRecords([makeRecord(), makeRecord()], options);
  assert.equal(problems.length, 1);
  assert.match(problems[0].errors.join(), /중복/);
});

test('public build includes only published items and drops internal fields', () => {
  const records = [
    makeRecord(),
    makeRecord({ id: 'b', status: 'review' }),
    makeRecord({ id: 'c', status: 'draft' }),
    makeRecord({ id: 'd', status: 'withdrawn' }),
  ];
  const items = toPublicItems(records, 'public');
  assert.deepEqual(items.map((i) => i.id), ['a']);
  assert.equal(items[0].internal, undefined);
  assert.equal(items[0].status, undefined);
  // 대표 이름과 정규화 결과가 같은 별칭은 제거한다.
  assert.deepEqual(items[0].aliases, ['덤벨 프레스', 'Dumbbell Bench Press']);

  const preview = toPublicItems(records, 'preview');
  assert.deepEqual(preview.map((i) => i.id), ['a', 'b']);
  assert.equal(preview[1].preview, true);
  assert.equal(preview[1].reviewedAt, null);
});

test('media paths cannot escape the media folder', () => {
  assert.equal(resolveMediaPath('/media/../secret.txt', '/srv/media'), null);
  assert.equal(resolveMediaPath('/other/a.png', '/srv/media'), null);
  assert.equal(resolveMediaPath('/media/a/start.png', '/srv/media'), '/srv/media/a/start.png');
});


test('YouTube exercise video embeds and official thumbnail URLs pass validation', () => {
  const record = makeRecord({
    status: 'review',
    public: {
      thumbnail: { src: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg', alt: 'YouTube 운동 썸네일' },
      media: [{
        type: 'video', provider: 'youtube', videoId: 'abcdefghijk',
        src: 'https://www.youtube-nocookie.com/embed/abcdefghijk',
        alt: '운동 시연 영상', caption: '원본 YouTube 영상 삽입', order: 1,
      }],
      reviewedAt: null,
    },
  });
  assert.deepEqual(validateRecord(record, options), []);
});
