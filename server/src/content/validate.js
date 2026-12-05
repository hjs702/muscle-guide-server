import { CONTENT_STATUSES, isEquipment, isMuscleGroup, normalizeSearchText } from '@muscle-guide/shared';

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MEDIA_TYPES = new Set(['image', 'video']);

const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

/**
 * 10.4 데이터 검증 기준에 따라 콘텐츠 기록 하나를 검사한다.
 * 공개(published) 기록은 검토 정보까지, 검토 중(review) 기록은 화면에 필요한 항목까지 검사한다.
 *
 * @param {object} record 내부 콘텐츠 기록 ({ id, status, public, internal })
 * @param {{ mediaExists: (src: string) => boolean, today?: string }} options
 * @returns {string[]} 오류 메시지 목록
 */
export function validateRecord(record, { mediaExists, today = new Date().toISOString().slice(0, 10) }) {
  const errors = [];
  const fail = (message) => errors.push(message);

  if (!isNonEmptyString(record?.id) || !ID_PATTERN.test(record.id)) {
    fail('id는 소문자·숫자·하이픈으로 된 고유 식별자여야 합니다.');
  }
  if (!CONTENT_STATUSES.includes(record?.status)) {
    fail(`status는 ${CONTENT_STATUSES.join(', ')} 중 하나여야 합니다.`);
    return errors;
  }
  // 작성 중이거나 비공개된 기록은 공개 데이터에 들어가지 않으므로 형식만 확인한다.
  if (record.status === 'draft' || record.status === 'withdrawn') return errors;

  const content = record.public ?? {};

  if (!isNonEmptyString(content.name)) fail('name(운동 이름)이 비어 있습니다.');
  if (!isNonEmptyString(content.summary)) fail('summary(한 줄 설명)가 비어 있습니다.');

  if (!Array.isArray(content.aliases) || !content.aliases.every(isNonEmptyString)) {
    fail('aliases는 문자열 목록이어야 합니다. 별칭이 없으면 빈 목록으로 둡니다.');
  }
  if (!isMuscleGroup(content.muscleGroup)) fail(`허용하지 않은 부위 값: ${content.muscleGroup}`);
  if (!isEquipment(content.primaryEquipment)) {
    fail(`허용하지 않은 주 기구 값: ${content.primaryEquipment}`);
  }
  if (!Array.isArray(content.requiredEquipment) || !content.requiredEquipment.every(isNonEmptyString)) {
    fail('requiredEquipment는 문자열 목록이어야 합니다. 필요 장비가 없으면 빈 목록으로 둡니다.');
  }

  if (!Array.isArray(content.steps) || content.steps.length === 0) {
    fail('steps(수행 순서)가 비어 있습니다.');
  } else {
    content.steps.forEach((step, i) => {
      if (!isNonEmptyString(step?.title) || !isNonEmptyString(step?.body)) {
        fail(`steps[${i}]에 제목과 행동 설명이 모두 있어야 합니다.`);
      }
    });
  }

  if (!Array.isArray(content.cautions) || content.cautions.length === 0) {
    fail('cautions(주의사항)가 비어 있습니다.');
  } else if (!content.cautions.every(isNonEmptyString)) {
    fail('cautions에 빈 항목이 있습니다.');
  }

  const checkImage = (label, item, { allowRemote = false } = {}) => {
    if (!isNonEmptyString(item?.src)) return fail(`${label}의 경로가 없습니다.`);
    if (!isNonEmptyString(item?.alt)) fail(`${label}의 대체 설명(alt)이 없습니다.`);
    const isAllowedYoutubeThumbnail = /^https:\/\/i\.ytimg\.com\/vi\/[A-Za-z0-9_-]{11}\/hqdefault\.jpg$/.test(item.src);
    if (!(allowRemote && isAllowedYoutubeThumbnail) && !mediaExists(item.src)) fail(`${label}의 파일이 없습니다: ${item.src}`);
  };

  // Exercise thumbnails may use the official YouTube thumbnail CDN; media files remain local otherwise.
  checkImage('thumbnail', content.thumbnail, { allowRemote: true });

  if (!Array.isArray(content.media) || content.media.length === 0) {
    fail('media(동작 자료)가 비어 있습니다.');
  } else {
    const orders = new Set();
    content.media.forEach((item, i) => {
      if (!MEDIA_TYPES.has(item?.type)) fail(`media[${i}].type은 image 또는 video여야 합니다.`);
      if (item?.type === 'image') {
        checkImage(`media[${i}]`, item);
      } else if (item?.type === 'video') {
        if (item.provider === 'youtube') {
          if (!/^[A-Za-z0-9_-]{11}$/.test(item.videoId ?? '')) fail(`media[${i}]의 YouTube videoId가 올바르지 않습니다.`);
          if (!/^https:\/\/www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11}$/.test(item.src ?? '')) {
            fail(`media[${i}]의 YouTube 임베드 주소가 올바르지 않습니다.`);
          }
        } else {
          checkImage(`media[${i}]`, item);
        }
        if (!isNonEmptyString(item?.alt)) fail(`media[${i}]의 대체 설명(alt)이 없습니다.`);
      }
      if (!isNonEmptyString(item?.caption)) fail(`media[${i}]에 자료를 이해하는 데 필요한 설명이 없습니다.`);
      if (!Number.isInteger(item?.order)) fail(`media[${i}].order(표시 순서)가 정수가 아닙니다.`);
      else if (orders.has(item.order)) fail(`media[${i}].order가 중복됩니다: ${item.order}`);
      else orders.add(item.order);
    });
  }

  if (!Array.isArray(content.sources) || content.sources.length === 0) {
    fail('sources(출처)가 비어 있습니다.');
  } else {
    content.sources.forEach((source, i) => {
      for (const key of ['title', 'publisher', 'url', 'usedFor']) {
        if (!isNonEmptyString(source?.[key])) fail(`sources[${i}].${key}가 비어 있습니다.`);
      }
      if (isNonEmptyString(source?.url) && !/^https?:\/\//.test(source.url)) {
        fail(`sources[${i}].url이 http(s) 주소가 아닙니다.`);
      }
    });
  }

  if (record.status === 'published') {
    if (!isNonEmptyString(content.reviewedAt) || !DATE_PATTERN.test(content.reviewedAt)) {
      fail('공개 항목에는 reviewedAt(검토일, YYYY-MM-DD)이 필요합니다.');
    } else if (content.reviewedAt > today) {
      fail(`reviewedAt이 미래 날짜입니다: ${content.reviewedAt}`);
    }
    if (!isNonEmptyString(record.internal?.reviewer)) {
      fail('공개 항목에는 내용 검토 담당(internal.reviewer)이 필요합니다.');
    }
    if (!Array.isArray(record.internal?.usageBasis) || record.internal.usageBasis.length === 0) {
      fail('공개 항목에는 자료 사용 근거(internal.usageBasis)가 필요합니다.');
    }
  }

  return errors;
}

/**
 * 여러 기록을 함께 검사한다. id 중복은 기록 사이에서만 확인할 수 있다.
 * @returns {{ id: string, errors: string[] }[]} 오류가 있는 기록만
 */
export function validateRecords(records, options) {
  const problems = [];
  const seen = new Map();
  for (const record of records) {
    const errors = validateRecord(record, options);
    if (record?.id && seen.has(record.id)) errors.push(`id가 중복됩니다: ${record.id}`);
    seen.set(record?.id, true);
    if (errors.length) problems.push({ id: record?.id ?? '(id 없음)', errors });
  }
  return problems;
}

// 별칭 중복 제거: 대표 이름과 같거나, 정규화했을 때 같은 별칭은 하나만 남긴다.
export function dedupeAliases(name, aliases) {
  const seen = new Set([normalizeSearchText(name)]);
  return aliases.filter((alias) => {
    const key = normalizeSearchText(alias);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * 공개 파일에 내려보낼 항목만 만든다. 내부 관리 항목(internal)은 포함하지 않는다.
 * @param {'public' | 'preview'} mode public은 published만, preview는 review까지 포함
 */
export function toPublicItems(records, mode = 'public') {
  const included = mode === 'preview' ? new Set(['published', 'review']) : new Set(['published']);
  return records
    .filter((record) => included.has(record.status))
    .map(({ id, status, public: content }) => ({
      id,
      ...content,
      aliases: dedupeAliases(content.name, content.aliases),
      reviewedAt: status === 'published' ? content.reviewedAt : null,
      ...(status === 'review' ? { preview: true } : {}),
    }));
}
