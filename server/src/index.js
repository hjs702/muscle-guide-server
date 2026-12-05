import { existsSync } from 'node:fs';
import { createApp } from './app.js';
import { paths } from './content/files.js';

// --preview: 검토 중(review) 콘텐츠까지 포함한 비공개 화면 시안 데이터를 사용한다 (9.3).
const preview = process.argv.includes('--preview') || process.env.CONTENT_MODE === 'preview';
const dataFile = preview ? paths.previewData : paths.publicData;
const port = Number(process.env.PORT) || 4000;

if (!existsSync(dataFile)) {
  console.error(
    `데이터 파일이 없습니다: ${dataFile}\n먼저 \`npm run data:build${preview ? ' -- --preview' : ''}\`를 실행하세요.`,
  );
  process.exit(1);
}

const app = createApp({
  dataFile,
  reportsFile: process.env.REPORTS_FILE || paths.reports,
  mediaDir: paths.mediaDir,
  clientDist: paths.clientDist,
});

app.listen(port, () => {
  console.log(`Muscle Guide 서버: http://localhost:${port} (${preview ? '미리보기 데이터' : '공개 데이터'})`);
});
