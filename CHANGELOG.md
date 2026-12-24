# 변경 로그

수정할 때마다 `npm run save` 가 맨 위에 기록을 추가합니다.

## 2026-12-24 19:11 · 게임 규칙 엔진과 층 스크롤 로직 구현

- 감염·괴물 이동·셔터·오사·승패 규칙과 테스트 28개
- 봇 승률 측정으로 레벨별 감염 간격 조정
- 파일
  - 수정: `.githooks/post-commit`
  - 수정: `.githooks/pre-commit`
  - 추가: `public/src/camera.js`
  - 추가: `public/src/config.js`
  - 추가: `public/src/geometry.js`
  - 추가: `public/src/rng.js`
  - 추가: `public/src/sim.js`
  - 추가: `public/src/viewport.js`
  - 추가: `scripts/balance.mjs`
  - 추가: `scripts/bot.mjs`
  - 추가: `tests/unit/camera.test.mjs`
  - 추가: `tests/unit/helpers.mjs`
  - 추가: `tests/unit/rules.test.mjs`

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
