#!/usr/bin/env node
// 접수된 오류 제보를 최근 순으로 보여준다. 운영 담당이 확인할 때 쓴다 (9.4 오류 제보 접수·확인).
import { existsSync, readFileSync } from 'node:fs';
import { paths } from '../src/content/files.js';

const file = process.env.REPORTS_FILE || paths.reports;
if (!existsSync(file)) {
  console.log('접수된 제보가 없습니다.');
  process.exit(0);
}

const reports = readFileSync(file, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line))
  .reverse();

console.log(`제보 ${reports.length}건 (${file})\n`);
for (const r of reports) {
  console.log(`[${r.receivedAt}] ${r.exerciseName} (${r.exerciseId}) — ${r.categoryLabel}`);
  console.log(`  ${r.message.replace(/\n/g, '\n  ')}\n`);
}
