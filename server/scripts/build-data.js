#!/usr/bin/env node
// 내부 콘텐츠 기록을 검사하고 웹에 내려보낼 공개 데이터 파일을 만든다 (10.1, 10.3, 10.4).
//
//   node server/scripts/build-data.js            published 항목만 → data/exercises.public.json
//   node server/scripts/build-data.js --preview  review 항목까지 → data/exercises.preview.json (비공개 화면 시안용)
//   node server/scripts/build-data.js --check    검사만 하고 파일은 만들지 않음

import { mkdirSync, writeFileSync } from 'node:fs';
import { EQUIPMENT, MUSCLE_GROUPS, filterExercises } from '@muscle-guide/shared';
import { mediaExistsIn, paths, readContentRecords } from '../src/content/files.js';
import { toPublicItems, validateRecords } from '../src/content/validate.js';

const args = new Set(process.argv.slice(2));
const mode = args.has('--preview') ? 'preview' : 'public';
const checkOnly = args.has('--check');

const { records, fileErrors } = readContentRecords();
const problems = [...fileErrors, ...validateRecords(records, { mediaExists: mediaExistsIn(paths.mediaDir) })];

const count = (status) => records.filter((r) => r.status === status).length;
console.log(
  `콘텐츠 ${records.length}건 — published ${count('published')}, review ${count('review')}, ` +
    `draft ${count('draft')}, withdrawn ${count('withdrawn')}`,
);

if (problems.length) {
  console.error('\n데이터 검사 실패:');
  for (const { id, errors } of problems) {
    for (const error of errors) console.error(`  ✗ ${id}: ${error}`);
  }
  process.exit(1);
}
console.log('데이터 검사 통과');

const items = toPublicItems(records, mode);

// 9.1 조합별 결과 수를 미리 점검해 빈 조합을 기록한다.
const header = ['부위＼기구', ...EQUIPMENT.map((e) => e.label), '합계'];
const rows = MUSCLE_GROUPS.map((m) => {
  const cells = EQUIPMENT.map((e) => filterExercises(items, { muscle: m.id, equipment: e.id }).length);
  return [m.label, ...cells, filterExercises(items, { muscle: m.id }).length];
});
console.log(`\n${mode === 'preview' ? '미리보기' : '공개'} 데이터 ${items.length}건의 부위×주 기구 조합`);
for (const row of [header, ...rows]) console.log(`  ${row.join('\t')}`);
const empty = rows.flatMap(([label, ...cells]) =>
  cells.slice(0, -1).flatMap((n, i) => (n === 0 ? [`${label}·${EQUIPMENT[i].label}`] : [])),
);
console.log(`  결과 없는 조합 ${empty.length}개: ${empty.join(', ')}`);

if (checkOnly) process.exit(0);

const outFile = mode === 'preview' ? paths.previewData : paths.publicData;
mkdirSync(paths.dataDir, { recursive: true });
writeFileSync(
  outFile,
  `${JSON.stringify({ mode, generatedAt: new Date().toISOString(), count: items.length, items }, null, 2)}\n`,
);
console.log(`\n→ ${outFile}`);
