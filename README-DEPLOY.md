# Muscle Guide Server

## 로컬 실행
저장소 루트에서 `npm install`을 실행한 뒤 `npm run data:build`로 공개 운동 데이터를 생성하고 `npm start`로 서버를 실행합니다. 기본 주소는 `http://localhost:4000`이며 상태 확인 주소는 `/api/health`입니다. 공개 데이터의 운동 목록은 `/api/exercises`에서 확인할 수 있습니다.

## Render 배포
- 저장소 Root Directory: `.`
- Build Command: `npm install && npm run data:build`
- Start Command: `npm start`
- Health Check Path: `/api/health`
- Environment Variable: `CORS_ORIGINS=https://<배포한-Vercel-주소>`

`server`와 `shared`는 npm workspaces로 함께 설치됩니다. 운동 원본 JSON과 로컬 미디어는 `server/content` 및 `server/media`에 포함됩니다.

## 공개 전 확인
현재 운동 36종목은 `published` 상태이며, 기록에는 사용자가 제공한 검토자와 날짜가 저장되어 있습니다. 이는 전문 트레이너의 자격 검증이나 영상 권리자의 별도 허락을 뜻하지 않습니다. 영상별 YouTube 삽입 허용 여부와 공개 상태를 실제 서비스에서 확인하세요.

Render 무료 인스턴스의 로컬 파일 시스템은 영구 저장소가 아닐 수 있습니다. 사용자 오류 제보를 배포 재시작 후에도 보존해야 한다면 Persistent Disk 또는 외부 DB를 구성하고 `REPORTS_FILE`을 영구 경로로 지정해야 합니다.
