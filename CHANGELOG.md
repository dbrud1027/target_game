# 변경 로그

수정할 때마다 `npm run save` 가 맨 위에 기록을 추가합니다.

## 2026-12-24 19:20 · 작업 규칙 문서에 체력·폭주 규칙과 검증 절차 반영

- 파일
  - 수정: `CLAUDE.md`

## 2026-12-24 19:20 · 실제 브라우저 테스트와 한 번에 돌리는 검증 명령 추가

- 크롬에서 휠·클릭·전체화면·레벨 진행을 자동 확인
- npm run verify: 규칙·브라우저·재현성 검사를 함께 실행
- 파일
  - 추가: `package-lock.json`
  - 수정: `package.json`
  - 수정: `play.bat`
  - 수정: `public/src/skin.js`
  - 추가: `scripts/verify.mjs`
  - 추가: `tests/baseline.json`
  - 추가: `tests/e2e/flow.test.mjs`
  - 추가: `tests/e2e/helpers.mjs`
  - 추가: `tests/e2e/scroll.test.mjs`
  - 추가: `tests/e2e/shooting.test.mjs`

## 2026-12-24 19:17 · 플레이 화면과 괴물 체력·폭주 스킬 추가

- 전체화면, 휠 층 이동, 조준경, HUD, 결과 화면을 더미 그림으로 구현
- 밸런스 의견 반영: 레벨 3부터 여러 발 맞아야 죽는 괴물, 레벨 4부터 층의 60%를 휩쓰는 폭주
- 보통 봇 승률: 레벨 1 100%, 레벨 9 76%, 레벨 15 66%
- 파일
  - 추가: `.claude/launch.json`
  - 추가: `play.bat`
  - 추가: `public/index.html`
  - 수정: `public/src/config.js`
  - 추가: `public/src/main.js`
  - 추가: `public/src/render.js`
  - 수정: `public/src/sim.js`
  - 추가: `public/src/skin.js`
  - 추가: `public/style.css`
  - 수정: `scripts/bot.mjs`
  - 추가: `scripts/server.mjs`
  - 수정: `tests/unit/helpers.mjs`
  - 수정: `tests/unit/rules.test.mjs`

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
