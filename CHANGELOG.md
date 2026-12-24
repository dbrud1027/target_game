# 변경 로그

수정할 때마다 `npm run save` 가 맨 위에 기록을 추가합니다.

## 2026-12-24 19:05 · 프로젝트 시작: 깃허브 연결과 변경 로그 준비

- 수정할 때마다 로그 기록·커밋·푸시가 한 번에 되도록 저장 명령을 추가
- .env와 API 키가 공개 저장소에 올라가지 않도록 차단
- 파일
  - 추가: `.env.example`
  - 추가: `.gitattributes`
  - 추가: `.githooks/post-commit`
  - 추가: `.githooks/pre-commit`
  - 추가: `.gitignore`
  - 추가: `CLAUDE.md`
  - 추가: `package.json`
  - 추가: `scripts/save.mjs`
