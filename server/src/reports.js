import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { REPORT_CATEGORIES, REPORT_MESSAGE_MAX, REPORT_MESSAGE_MIN } from '@muscle-guide/shared';

const categoryLabel = new Map(REPORT_CATEGORIES.map((c) => [c.id, c.label]));

/** 제보 입력을 검사한다. 통과하면 저장할 값, 아니면 화면에 보여줄 오류를 돌려준다. */
export function parseReport(body) {
  const errors = {};
  const category = typeof body?.category === 'string' ? body.category : '';
  const message = typeof body?.message === 'string' ? body.message.trim() : '';

  if (!categoryLabel.has(category)) errors.category = '제보 유형을 선택하세요.';
  if (message.length < REPORT_MESSAGE_MIN) {
    errors.message = `잘못된 내용을 ${REPORT_MESSAGE_MIN}자 이상 적어 주세요.`;
  } else if (message.length > REPORT_MESSAGE_MAX) {
    errors.message = `${REPORT_MESSAGE_MAX}자 이내로 적어 주세요.`;
  }

  return Object.keys(errors).length ? { errors } : { value: { category, message } };
}

/** 같은 주소에서 짧은 시간에 반복되는 제보를 막는다. */
export function createRateLimiter({ limit, windowMs, now = () => Date.now() }) {
  const hits = new Map();
  return (key) => {
    const current = now();
    const recent = (hits.get(key) ?? []).filter((t) => current - t < windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return false;
    }
    recent.push(current);
    hits.set(key, recent);
    return true;
  };
}

/**
 * 제보를 한 줄 JSON으로 덧붙여 저장한다. 운영 담당은 `npm run reports`로 확인한다.
 * 개인정보를 받지 않으므로 연락처·접속 주소는 저장하지 않는다.
 */
export function createReportWriter(reportsFile) {
  return async ({ exercise, category, message }) => {
    const report = {
      id: randomUUID(),
      receivedAt: new Date().toISOString(),
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      category,
      categoryLabel: categoryLabel.get(category),
      message,
      status: 'new',
    };
    await mkdir(path.dirname(reportsFile), { recursive: true });
    await appendFile(reportsFile, `${JSON.stringify(report)}\n`, 'utf8');
    return report;
  };
}
