import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export const paths = {
  contentDir: path.join(serverRoot, 'content/exercises'),
  mediaDir: path.join(serverRoot, 'media'),
  dataDir: path.join(serverRoot, 'data'),
  publicData: path.join(serverRoot, 'data/exercises.public.json'),
  previewData: path.join(serverRoot, 'data/exercises.preview.json'),
  reports: path.join(serverRoot, 'data/reports.jsonl'),
  clientDist: path.resolve(serverRoot, '../client/dist'),
};

// 공개 경로 '/media/...'를 실제 파일 위치로 바꾼다. 미디어 폴더 밖을 가리키면 null.
export function resolveMediaPath(src, mediaDir = paths.mediaDir) {
  if (typeof src !== 'string' || !src.startsWith('/media/')) return null;
  const resolved = path.resolve(mediaDir, src.slice('/media/'.length));
  return resolved.startsWith(mediaDir + path.sep) ? resolved : null;
}

export function mediaExistsIn(mediaDir) {
  return (src) => {
    const file = resolveMediaPath(src, mediaDir);
    return file !== null && existsSync(file);
  };
}

/** 콘텐츠 폴더의 JSON 기록을 읽는다. 파일 이름과 id가 다르면 오류로 남긴다. */
export function readContentRecords(contentDir = paths.contentDir) {
  const records = [];
  const fileErrors = [];
  for (const file of readdirSync(contentDir).filter((f) => f.endsWith('.json')).sort()) {
    try {
      const record = JSON.parse(readFileSync(path.join(contentDir, file), 'utf8'));
      if (record.id !== path.basename(file, '.json')) {
        fileErrors.push({ id: file, errors: [`파일 이름과 id가 다릅니다: ${record.id}`] });
      }
      records.push(record);
    } catch (error) {
      fileErrors.push({ id: file, errors: [`JSON을 읽을 수 없습니다: ${error.message}`] });
    }
  }
  return { records, fileErrors };
}
