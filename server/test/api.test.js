import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';

let server;
let base;
let dir;

const item = (id, name) => ({
  id,
  name,
  aliases: [],
  muscleGroup: 'chest',
  primaryEquipment: 'dumbbell',
  requiredEquipment: ['덤벨'],
  summary: '설명',
  steps: [{ title: '준비', body: '행동' }],
  cautions: ['주의'],
  thumbnail: { src: `/media/${id}/start.png`, alt: '시작' },
  media: [],
  sources: [],
  reviewedAt: '2026-10-20',
});

before(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'muscle-guide-'));
  mkdirSync(path.join(dir, 'media/a'), { recursive: true });
  writeFileSync(path.join(dir, 'media/a/start.png'), 'png');
  mkdirSync(path.join(dir, 'dist'));
  writeFileSync(path.join(dir, 'dist/index.html'), '<!doctype html><title>Muscle Guide</title>');
  writeFileSync(
    path.join(dir, 'data.json'),
    JSON.stringify({ mode: 'public', generatedAt: '2026-10-21T00:00:00Z', items: [item('a', '푸시업')] }),
  );
  const app = createApp({
    dataFile: path.join(dir, 'data.json'),
    reportsFile: path.join(dir, 'reports.jsonl'),
    mediaDir: path.join(dir, 'media'),
    clientDist: path.join(dir, 'dist'),
    reportLimit: 2,
  });
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
});

const postReport = (id, body) =>
  fetch(`${base}/api/exercises/${id}/reports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

test('GET /api/exercises returns the generated public items', async () => {
  const res = await fetch(`${base}/api/exercises`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.items.map((i) => i.id), ['a']);

  const cached = await fetch(`${base}/api/exercises`, { headers: { 'If-None-Match': res.headers.get('etag') } });
  assert.equal(cached.status, 304);
});

test('GET /api/exercises/:id returns the item or a 404 message', async () => {
  const ok = await fetch(`${base}/api/exercises/a`);
  assert.equal((await ok.json()).name, '푸시업');

  const missing = await fetch(`${base}/api/exercises/nope`);
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).message, '운동 정보를 찾을 수 없습니다.');
});

test('a regenerated data file is picked up without restarting', async () => {
  const file = path.join(dir, 'data.json');
  // 비공개 전환: 공개 데이터에서 제외 후 재생성
  writeFileSync(file, JSON.stringify({ mode: 'public', generatedAt: 'x', items: [] }));
  const later = new Date(Date.now() + 5000);
  const { utimesSync } = await import('node:fs');
  utimesSync(file, later, later);
  assert.equal((await fetch(`${base}/api/exercises/a`)).status, 404);

  writeFileSync(file, JSON.stringify({ mode: 'public', generatedAt: 'y', items: [item('a', '푸시업')] }));
  const later2 = new Date(Date.now() + 10000);
  utimesSync(file, later2, later2);
  assert.equal((await fetch(`${base}/api/exercises/a`)).status, 200);
});

test('POST reports validates input and stores the exercise id and name', async () => {
  const invalid = await postReport('a', { category: 'nope', message: '짧' });
  assert.equal(invalid.status, 400);
  const { fields } = await invalid.json();
  assert.ok(fields.category && fields.message);

  const created = await postReport('a', { category: 'steps', message: '2단계 설명이 그림과 다릅니다.' });
  assert.equal(created.status, 201);

  const saved = readFileSync(path.join(dir, 'reports.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].exerciseId, 'a');
  assert.equal(saved[0].exerciseName, '푸시업');
  assert.equal(saved[0].category, 'steps');
});

test('reports for unknown exercises are rejected and bots are ignored', async () => {
  assert.equal((await postReport('nope', { category: 'other', message: '내용 확인 부탁' })).status, 404);
  const bot = await postReport('a', { category: 'other', message: '스팸 메시지', website: 'x' });
  assert.equal(bot.status, 202);
  const lines = readFileSync(path.join(dir, 'reports.jsonl'), 'utf8').trim().split('\n');
  assert.equal(lines.length, 1);
});

test('repeated reports from one address are limited', async () => {
  const body = { category: 'other', message: '반복 제보 테스트' };
  assert.equal((await postReport('a', body)).status, 201);
  assert.equal((await postReport('a', body)).status, 429);
});

test('media is served and unknown media is 404', async () => {
  assert.equal((await fetch(`${base}/media/a/start.png`)).status, 200);
  assert.equal((await fetch(`${base}/media/a/none.png`)).status, 404);
});

test('detail URLs are answered with the app shell for direct access and refresh', async () => {
  const res = await fetch(`${base}/exercises/a?from=direct`);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Muscle Guide/);
  assert.equal((await fetch(`${base}/api/unknown`)).status, 404);
  assert.ok(existsSync(path.join(dir, 'dist/index.html')));
});
