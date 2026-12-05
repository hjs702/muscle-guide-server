import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createExerciseStore } from './exercise-store.js';
import { createRateLimiter, createReportWriter, parseReport } from './reports.js';

/**
 * @param {object} options
 * @param {string} options.dataFile    생성된 공개(또는 미리보기) 운동 데이터
 * @param {string} options.reportsFile 오류 제보 저장 파일
 * @param {string} options.mediaDir    동작 자료(이미지) 폴더
 * @param {string} [options.clientDist] 빌드된 화면 파일. 있으면 함께 제공한다.
 */
export function createApp({ dataFile, reportsFile, mediaDir, clientDist, reportLimit = 5 }) {
  const app = express();
  const store = createExerciseStore(dataFile);
  const saveReport = createReportWriter(reportsFile);
  const allowReport = createRateLimiter({ limit: reportLimit, windowMs: 10 * 60 * 1000 });

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  const allowedOrigins = (process.env.CORS_ORIGINS || '').split(',').map((value) => value.trim()).filter(Boolean);
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, If-None-Match');
    }
    if (req.method === 'OPTIONS') return res.status(origin && allowedOrigins.includes(origin) ? 204 : 403).end();
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Frame-Options': 'DENY',
    });
    next();
  });

  const api = express.Router();
  api.use(express.json({ limit: '10kb' }));

  api.get('/health', (req, res) => res.json({ ok: true }));

  api.get('/exercises', (req, res) => {
    const { etag, payload } = store.list();
    res.set({ ETag: etag, 'Cache-Control': 'no-cache' });
    if (req.get('If-None-Match') === etag) return res.status(304).end();
    res.json({ mode: payload.mode, generatedAt: payload.generatedAt, items: payload.items });
  });

  api.get('/exercises/:id', (req, res) => {
    const item = store.get(req.params.id);
    if (!item) return res.status(404).json({ error: 'not_found', message: '운동 정보를 찾을 수 없습니다.' });
    res.set('Cache-Control', 'no-cache').json(item);
  });

  api.post('/exercises/:id/reports', async (req, res, next) => {
    try {
      const exercise = store.get(req.params.id);
      if (!exercise) {
        return res.status(404).json({ error: 'not_found', message: '운동 정보를 찾을 수 없습니다.' });
      }
      // 사람에게는 보이지 않는 입력란. 채워져 있으면 자동 입력으로 보고 저장하지 않는다.
      if (req.body?.website) return res.status(202).json({ ok: true });

      const { value, errors } = parseReport(req.body);
      if (errors) return res.status(400).json({ error: 'invalid', fields: errors });
      if (!allowReport(req.ip)) {
        return res
          .status(429)
          .json({ error: 'too_many', message: '제보가 너무 자주 전송되었습니다. 10분 뒤에 다시 보내 주세요.' });
      }

      const report = await saveReport({ exercise, ...value });
      res.status(201).json({ id: report.id, receivedAt: report.receivedAt });
    } catch (error) {
      next(error);
    }
  });

  api.use((req, res) => res.status(404).json({ error: 'not_found' }));
  api.use((error, req, res, next) => {
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'invalid', message: '요청 형식이 올바르지 않습니다.' });
    }
    console.error(error);
    res.status(500).json({ error: 'server_error', message: '요청을 처리하지 못했습니다.' });
  });

  app.use('/api', api);
  app.use('/media', express.static(mediaDir, { maxAge: '1d', fallthrough: false }));

  // 화면 파일: /exercises/:id 직접 접근·새로고침도 index.html로 응답한다.
  if (clientDist && existsSync(path.join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      res.set('Cache-Control', 'no-cache').sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use((error, req, res, next) => {
    if (error.status === 404 || error.statusCode === 404) return res.status(404).end();
    console.error(error);
    res.status(500).end();
  });

  return app;
}
