# 변경 로그

수정할 때마다 `npm run save` 가 맨 위에 기록을 추가합니다.

## 2026-12-25 01:54 · exe 를 켜면 바로 음악이 나오게

- 처음 누를 때까지 소리를 막는 것은 브라우저의 규칙이라, 창을 직접 띄우는 exe 에서는 풀었다. 화면이 열리고 0.6초쯤 뒤 타이틀 음악이 시작된다
- 타이틀에서 쓰는 소리부터 먼저 만들어 기다리는 시간을 줄였다. 브라우저로 열 때는 전처럼 처음 누른 뒤부터 소리가 난다
- 버튼 소리 테스트에 사무실의 종이 소리가 우연히 섞여 실패하던 것을 고쳤다
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `desktop/launcher.cs`
  - 수정: `public/src/audio.js`
  - 수정: `public/src/main.js`
  - 수정: `public/src/synth.js`
  - 수정: `tests/e2e/helpers.mjs`
  - 수정: `tests/e2e/music.test.mjs`
  - 수정: `tests/e2e/sound.test.mjs`

## 2026-12-25 00:50 · 윈도우용 exe 만들기 추가

- npm run exe 로 dist/OVERTIME.exe 하나를 만든다. 설치와 인터넷 없이 더블클릭으로 실행되고, 창을 닫으면 함께 끝난다
- 엣지와 크롬에서 켜기, 플레이, 기록 저장, 두 번 실행, 종료를 확인했다. exe 는 용량 때문에 저장소에 올리지 않는다
- 타이틀 속 괴물의 눈과 조준점으로 아이콘을 만들었다
- 파일
  - 수정: `.gitignore`
  - 수정: `CLAUDE.md`
  - 추가: `desktop/build.mjs`
  - 추가: `desktop/icon.ico`
  - 추가: `desktop/icon.py`
  - 추가: `desktop/launcher.cs`
  - 수정: `package.json`
  - 추가: `public/icon.png`
  - 수정: `public/index.html`

## 2026-12-25 00:42 · 레벨 1 직원을 층마다 3명으로

- 레벨 1(2명)과 레벨 2(5~8명)의 인원 차이가 너무 크게 느껴져서 층마다 3명, 총 9명으로 늘렸다
- 3명이면 마지막 한 명에게 괴물이 가는 시간이 모자라 100판에 두 판쯤 살아남았다. 레벨 1에서만, 멀쩡한 직원이 한 명 남으면 괴물이 배회를 멈추고 1.5배 빠르게 몰려온다(방치 24,000판 모두 40초 안에 전멸)
- 봇 승률 100판: 레벨 1 통과 초보 78%, 보통 100%, 숙련 100%. 레벨 2부터는 이전과 같다. 이어서 하기 도달 레벨 초보 3, 보통 7, 숙련 14
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `art/guide.mjs`
  - 수정: `public/src/config.js`
  - 수정: `public/src/sim.js`
  - 수정: `tests/baseline.json`
  - 수정: `tests/e2e/shooting.test.mjs`
  - 수정: `tests/unit/rules.test.mjs`

## 2026-12-25 00:33 · 화면마다 다른 소리와 레벨 1 직원 수

- 타이틀은 초침과 오르골 왈츠로 된 전용 음악을 쓰고, 게임 중 음악은 그대로 둔다. 엔딩은 음악 없이 일러스트 여섯 장마다 어울리는 비, 바람, 물건 소리만 난다
- START 를 누르면 음악과 사무실 소리가 바로 끊겨 총성만 들리고, 게임 방법 화면이 다 밝아진 뒤 음악이 시작된다(두 곡이 이어진 것처럼 들려서)
- 레벨 1 직원을 층마다 5~8명에서 2명으로 줄여, 아무 조작도 하지 않으면 40초 안에 반드시 전멸한다(12,000판 모두 전멸, 가장 늦은 판이 36.4초)
- 봇 승률 100판: 레벨 1 통과 초보 77%, 보통 100%, 숙련 99%. 이어서 하기 도달 레벨 초보 3, 보통 7, 숙련 14
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `art/guide.mjs`
  - 추가: `public/src/aftermath.js`
  - 수정: `public/src/audio.js`
  - 수정: `public/src/config.js`
  - 수정: `public/src/director.js`
  - 수정: `public/src/ending.js`
  - 수정: `public/src/main.js`
  - 수정: `public/src/music.js`
  - 수정: `public/src/sim.js`
  - 수정: `public/src/synth.js`
  - 수정: `tests/baseline.json`
  - 수정: `tests/e2e/helpers.mjs`
  - 추가: `tests/e2e/music.test.mjs`
  - 수정: `tests/e2e/shooting.test.mjs`
  - 수정: `tests/e2e/sound.test.mjs`
  - 수정: `tests/unit/rules.test.mjs`
  - 수정: `tests/unit/sound.test.mjs`

## 2026-12-25 00:09 · 결과 화면의 최고 기록 줄이 보이지 않던 오류 수정

- START 를 쏠 때 타이틀의 최고 기록을 숨기는 효과가 결과 화면까지 남아 있었음. 규칙은 그대로라 승률 변화 없음
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `public/style.css`
  - 수정: `tests/e2e/ending.test.mjs`

## 2026-12-25 00:03 · 엔딩 일러스트 6장을 모두 게임에 넣음. 같은 방식으로 게임 오버될 때마다 1, 2, 3번이 차례로 나오고 다시 1번으로 돌아감(두 엔딩은 따로 세고, 껐다 켜도 이어짐). 시안 고르는 화면은 삭제

- 기획자가 시안을 모두 쓰기로 함. 규칙은 그대로라 승률 변화 없음
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `art/build.py`
  - 삭제: `public/endings.html`
  - 삭제: `public/sprites/end_fired.png`
  - 이름 변경: `public/endings/end_fired_1.png → public/sprites/end_fired_1.png`
  - 이름 변경: `public/endings/end_fired_2.png → public/sprites/end_fired_2.png`
  - 이름 변경: `public/endings/end_fired_3.png → public/sprites/end_fired_3.png`
  - 삭제: `public/sprites/end_wiped.png`
  - 이름 변경: `public/endings/end_wiped_1.png → public/sprites/end_wiped_1.png`
  - 이름 변경: `public/endings/end_wiped_2.png → public/sprites/end_wiped_2.png`
  - 이름 변경: `public/endings/end_wiped_3.png → public/sprites/end_wiped_3.png`
  - 수정: `public/src/ending.js`
  - 수정: `public/src/main.js`
  - 수정: `public/src/sheets.js`
  - 수정: `tests/e2e/ending.test.mjs`

## 2026-12-24 23:57 · 게임 오버 연출 고도화: 전멸하면 괴물의 손이 화면을 덮치고, 오사 3번이면 감옥 창살이 내려온 뒤 화면이 꺼졌다가 엔딩 일러스트가 떠오름. 일러스트 시안 3장씩과 고르는 화면(/endings.html), 연출 효과음 추가

- 게임이 끝나는 순간을 더 인상적으로 만들고, 기획자가 엔딩 일러스트를 고를 수 있게. 지금은 임시로 둘 다 1번을 넣어 둠. 규칙은 그대로라 승률 변화 없음
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `art/build.py`
  - 수정: `art/prompts.mjs`
  - 추가: `public/endings.html`
  - 추가: `public/endings/end_fired_1.png`
  - 추가: `public/endings/end_fired_2.png`
  - 추가: `public/endings/end_fired_3.png`
  - 추가: `public/endings/end_wiped_1.png`
  - 추가: `public/endings/end_wiped_2.png`
  - 추가: `public/endings/end_wiped_3.png`
  - 추가: `public/sprites/end_bars.png`
  - 추가: `public/sprites/end_fired.png`
  - 추가: `public/sprites/end_hand.png`
  - 추가: `public/sprites/end_wiped.png`
  - 수정: `public/src/audio.js`
  - 수정: `public/src/director.js`
  - 추가: `public/src/ending.js`
  - 수정: `public/src/main.js`
  - 수정: `public/src/render.js`
  - 수정: `public/src/sheets.js`
  - 수정: `public/src/skin.js`
  - 수정: `public/src/synth.js`
  - 수정: `public/style.css`
  - 추가: `tests/e2e/ending.test.mjs`

## 2026-12-24 23:36 · 무고한 희생 글자를 1초로 줄임, 직원의 피가 터질 때 촥 뿌려지는 소리 추가, 버튼 소리를 키보드와 다른 낮은 음으로 변경. 바쁠 때 가끔 실패하던 테스트 하나도 고침

- 글자가 오래 남고, 피가 터지는 순간이 밋밋하고, 버튼과 키보드 소리가 비슷해서. 규칙은 그대로라 승률 변화 없음
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `public/src/audio.js`
  - 수정: `public/src/director.js`
  - 수정: `public/src/synth.js`
  - 수정: `tests/e2e/shooting.test.mjs`
  - 수정: `tests/e2e/sound.test.mjs`
  - 수정: `tests/unit/sound.test.mjs`

## 2026-12-24 23:22 · 오사하면 죽은 직원 자리에 노란 글씨 '무고한 희생 +1' 표시, 소리는 바로 위아래 층까지만 들리게 제한, 키보드 소리를 가볍게, 전화벨 드물게, 버튼에 커서를 올릴 때와 누를 때 소리 추가, 옵션의 총성과 직원의 비명·죽는 소리 삭제

- 여럿이 뭉쳐 있을 때 누구를 잘못 쐈는지 알기 어렵고, 먼 층 소리와 잦은 전화벨·비명이 헷갈리고 시끄러워서. 규칙은 그대로라 승률 변화 없음
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `public/src/ambience.js`
  - 수정: `public/src/audio.js`
  - 수정: `public/src/director.js`
  - 수정: `public/src/main.js`
  - 수정: `public/src/options.js`
  - 수정: `public/src/render.js`
  - 수정: `public/src/sim.js`
  - 수정: `public/src/skin.js`
  - 수정: `public/src/synth.js`
  - 수정: `tests/e2e/shooting.test.mjs`
  - 수정: `tests/e2e/sound.test.mjs`
  - 수정: `tests/unit/sound.test.mjs`

## 2026-12-24 23:07 · 직원이 의자와 소파에 앉아서 일함(앉은 그림 남녀 5자세씩), 배경 음악과 모든 효과음을 새로 넣고 총성을 실제 총처럼 바꿈, 보고 있는 층이 크게 들리는 3D 소리, 층이 쌓이는 동안 조작 잠금, 발사 설명의 해고 문구를 붉은색으로

- 서서 일하는 것처럼 보이던 자세와 증축 중 화면 튐을 고치고, 딱총 같던 소리를 게임 분위기에 맞추려고. 자리 배치가 바뀌어 봇의 도달 레벨은 초보/보통/숙련 3/8/14에서 3/7/13
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `art/build.py`
  - 수정: `art/prompts.mjs`
  - 수정: `public/gallery.html`
  - 수정: `public/guide/floors.gif`
  - 수정: `public/guide/shoot.gif`
  - 수정: `public/guide/transform.gif`
  - 수정: `public/sprites/staff.png`
  - 수정: `public/sprites/staff_glow.png`
  - 추가: `public/src/ambience.js`
  - 수정: `public/src/audio.js`
  - 수정: `public/src/config.js`
  - 수정: `public/src/director.js`
  - 수정: `public/src/geometry.js`
  - 수정: `public/src/guide.js`
  - 수정: `public/src/hitmasks.js`
  - 수정: `public/src/main.js`
  - 추가: `public/src/music.js`
  - 수정: `public/src/options.js`
  - 수정: `public/src/render.js`
  - 수정: `public/src/sheets.js`
  - 수정: `public/src/sim.js`
  - 추가: `public/src/synth-worker.js`
  - 추가: `public/src/synth.js`
  - 수정: `public/style.css`
  - 수정: `tests/baseline.json`
  - 수정: `tests/e2e/flow.test.mjs`
  - 수정: `tests/e2e/menu.test.mjs`
  - 추가: `tests/e2e/sound.test.mjs`
  - 수정: `tests/unit/rules.test.mjs`
  - 추가: `tests/unit/sound.test.mjs`

## 2026-12-24 22:38 · 버티는 시간 40초 시작·레벨마다 +20초, 마우스를 붙잡지 못하는 창에서도 감도 적용, 옵션 닫기를 저장으로

- 기획자 요청. 플레이타임이 늘어지고 감도가 체감되지 않는다는 의견. 난이도 변화(봇 100판, 리타이어 레벨 중앙값): 초보 3→3, 보통 6→8, 숙련 14→14. 바쁜 컴퓨터에서 가끔 틀리던 브라우저 테스트 2개도 안정화
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `public/index.html`
  - 수정: `public/src/aim.js`
  - 수정: `public/src/config.js`
  - 수정: `public/src/main.js`
  - 수정: `tests/baseline.json`
  - 수정: `tests/e2e/flow.test.mjs`
  - 수정: `tests/e2e/menu.test.mjs`
  - 수정: `tests/e2e/shooting.test.mjs`
  - 수정: `tests/unit/rules.test.mjs`

## 2026-12-24 22:22 · 스토리 페이지, 형광 시안 핏자국과 어둠 속 발광, 큰 시계, 범인 해골 표식, 메뉴 정리, 복구 시간 절반

- 기획자 요청. 난이도 변화(봇 100판, 리타이어 레벨 중앙값): 초보 2→3, 보통 4→6, 숙련 7→14. 셔터 시간 12~40초를 6~20초로 줄인 영향. 버티는 시간(1~5분)은 그대로
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `art/build.py`
  - 수정: `art/pixelize.py`
  - 수정: `art/prompts.mjs`
  - 추가: `art/story.py`
  - 수정: `public/gallery.html`
  - 수정: `public/guide/floors.gif`
  - 추가: `public/guide/story.gif`
  - 수정: `public/guide/transform.gif`
  - 수정: `public/index.html`
  - 수정: `public/sprites/fx_blood.png`
  - 추가: `public/sprites/mark.png`
  - 수정: `public/sprites/option.png`
  - 수정: `public/src/config.js`
  - 수정: `public/src/guide.js`
  - 수정: `public/src/light.js`
  - 수정: `public/src/main.js`
  - 수정: `public/src/render.js`
  - 수정: `public/src/sheets.js`
  - 수정: `public/src/skin.js`
  - 수정: `public/src/title.js`
  - 수정: `public/style.css`
  - 수정: `tests/baseline.json`
  - 수정: `tests/e2e/flow.test.mjs`
  - 수정: `tests/e2e/menu.test.mjs`
  - 수정: `tests/e2e/shooting.test.mjs`

## 2026-12-24 21:52 · 게임 방법 화면(직원의 변이, 층 이동, 발사를 GIF 와 함께 한 장씩), 타이틀 OPTION 창(마우스 감도, 음량, 소리, 전체화면), 조준점 그림, 더 큰 발사 흔들림과 타격 고리, 한글 픽셀 폰트 적용

- 기획자 요청. 마우스 감도를 위해 게임 중에는 마우스를 화면에 붙잡아 두고, 글꼴은 공개 저장소에 넣을 수 있는 갈무리(OFL)를 씀. 게임 규칙과 난이도는 그대로(재현성 14판 모두 기준값과 같음)
- 파일
  - 수정: `.gitattributes`
  - 수정: `CLAUDE.md`
  - 수정: `art/build.py`
  - 추가: `art/gif.py`
  - 추가: `art/guide.mjs`
  - 수정: `art/prompts.mjs`
  - 추가: `public/fonts/Galmuri11-Bold.woff2`
  - 추가: `public/fonts/Galmuri11.woff2`
  - 추가: `public/fonts/Galmuri14.woff2`
  - 추가: `public/fonts/Galmuri9.woff2`
  - 추가: `public/fonts/LICENSE.txt`
  - 수정: `public/gallery.html`
  - 추가: `public/guide/floors.gif`
  - 추가: `public/guide/shoot.gif`
  - 추가: `public/guide/transform.gif`
  - 수정: `public/index.html`
  - 추가: `public/sprites/cursor.png`
  - 추가: `public/sprites/fx_hit.png`
  - 추가: `public/sprites/key.png`
  - 추가: `public/sprites/left.png`
  - 추가: `public/sprites/mouse.png`
  - 추가: `public/sprites/option.png`
  - 추가: `public/sprites/reticle.png`
  - 추가: `public/sprites/right.png`
  - 수정: `public/sprites/start.png`
  - 추가: `public/src/aim.js`
  - 수정: `public/src/audio.js`
  - 수정: `public/src/director.js`
  - 추가: `public/src/guide.js`
  - 수정: `public/src/main.js`
  - 추가: `public/src/options.js`
  - 수정: `public/src/render.js`
  - 수정: `public/src/sheets.js`
  - 수정: `public/src/skin.js`
  - 추가: `public/src/storage.js`
  - 수정: `public/src/title.js`
  - 수정: `public/style.css`
  - 수정: `scripts/server.mjs`
  - 수정: `tests/e2e/flow.test.mjs`
  - 수정: `tests/e2e/helpers.mjs`
  - 추가: `tests/e2e/menu.test.mjs`
  - 수정: `tests/e2e/shooting.test.mjs`

## 2026-12-24 21:33 · OVERTIME 타이틀 화면을 게임에 적용(일러스트 1, 로고 1, 버튼 2). START 를 누르면 총성과 함께 누른 자리에 총알 자국이 남고, 불이 나가 괴물의 눈만 남았다가 게임으로 넘어감

- 기획자가 시안을 골라 확정. 쓰지 않는 시안과 비교 화면은 지움. 게임 규칙과 난이도는 그대로
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `art/build.py`
  - 수정: `art/prompts.mjs`
  - 수정: `public/gallery.html`
  - 수정: `public/index.html`
  - 추가: `public/sprites/fx_bullet.png`
  - 이름 변경: `public/titles/logo_1.png → public/sprites/logo.png`
  - 추가: `public/sprites/start.png`
  - 이름 변경: `public/titles/title_1.png → public/sprites/title.png`
  - 이름 변경: `public/titles/title_1_eye.png → public/sprites/title_eye.png`
  - 이름 변경: `public/titles/title_1_glow.png → public/sprites/title_glow.png`
  - 수정: `public/src/audio.js`
  - 수정: `public/src/images.js`
  - 수정: `public/src/main.js`
  - 수정: `public/src/sheets.js`
  - 추가: `public/src/title.js`
  - 수정: `public/style.css`
  - 삭제: `public/titles.html`
  - 삭제: `public/titles/logo_2.png`
  - 삭제: `public/titles/logo_3.png`
  - 삭제: `public/titles/start_1.png`
  - 삭제: `public/titles/start_2.png`
  - 삭제: `public/titles/start_3.png`
  - 삭제: `public/titles/title_2.png`
  - 삭제: `public/titles/title_2_eye.png`
  - 삭제: `public/titles/title_2_glow.png`
  - 삭제: `public/titles/title_3.png`
  - 삭제: `public/titles/title_3_eye.png`
  - 삭제: `public/titles/title_3_glow.png`
  - 수정: `scripts/server.mjs`
  - 수정: `tests/e2e/flow.test.mjs`
  - 수정: `tests/e2e/shooting.test.mjs`

## 2026-12-24 21:25 · OVERTIME 타이틀 화면 시안: 일러스트, 로고, START 버튼 3개씩과 조합해 보는 화면(/titles.html). 피 색을 그림과 코드에서 하나로 통일

- 기획자가 타이틀로 쓸 시안을 고를 수 있게. 고른 조합만 게임에 넣는다
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `art/build.py`
  - 수정: `art/prompts.mjs`
  - 수정: `public/src/skin.js`
  - 추가: `public/titles.html`
  - 추가: `public/titles/logo_1.png`
  - 추가: `public/titles/logo_2.png`
  - 추가: `public/titles/logo_3.png`
  - 추가: `public/titles/start_1.png`
  - 추가: `public/titles/start_2.png`
  - 추가: `public/titles/start_3.png`
  - 추가: `public/titles/title_1.png`
  - 추가: `public/titles/title_1_eye.png`
  - 추가: `public/titles/title_1_glow.png`
  - 추가: `public/titles/title_2.png`
  - 추가: `public/titles/title_2_eye.png`
  - 추가: `public/titles/title_2_glow.png`
  - 추가: `public/titles/title_3.png`
  - 추가: `public/titles/title_3_eye.png`
  - 추가: `public/titles/title_3_glow.png`

## 2026-12-24 21:19 · 확정된 도트 그래픽을 게임에 적용: 얼굴 없는 브이라인 직원, 층마다 다른 괴물 7종, 방마다 다른 조명, 네온 파란 피, 옥상과 땅. 피격 범위를 그림 윤곽과 똑같이 맞추고 잡힌 직원이 괴물 손에 들리게 함

- 기획자가 시안을 확정해 게임에 반영. 팔이 길어져 어려워진 만큼 붙잡는 시간을 1.4~0.4초에서 2.1~0.7초로 늘려 난이도 유지(봇 60판 도달 레벨: 초보 2→2, 보통 4→4, 숙련 8→7)
- 파일
  - 수정: `.claude/launch.json`
  - 수정: `CLAUDE.md`
  - 수정: `art/build.py`
  - 삭제: `art/light.js`
  - 삭제: `art/preview.html`
  - 수정: `art/prompts.mjs`
  - 삭제: `art/sprites/sprites.js`
  - 삭제: `art/sprites/staff_blank.png`
  - 삭제: `art/sprites/staff_blank_glow.png`
  - 삭제: `art/sprites/staff_face.png`
  - 삭제: `art/sprites/staff_face_glow.png`
  - 추가: `public/gallery.html`
  - 수정: `public/index.html`
  - 이름 변경: `art/sprites/city.png → public/sprites/city.png`
  - 이름 변경: `art/sprites/fx_blood.png → public/sprites/fx_blood.png`
  - 이름 변경: `art/sprites/fx_shadow.png → public/sprites/fx_shadow.png`
  - 추가: `public/sprites/ground.png`
  - 이름 변경: `art/sprites/lamps.png → public/sprites/lamps.png`
  - 이름 변경: `art/sprites/lamps_glow.png → public/sprites/lamps_glow.png`
  - 이름 변경: `art/sprites/m_archive.png → public/sprites/m_archive.png`
  - 이름 변경: `art/sprites/m_archive_glow.png → public/sprites/m_archive_glow.png`
  - 이름 변경: `art/sprites/m_executive.png → public/sprites/m_executive.png`
  - 이름 변경: `art/sprites/m_executive_glow.png → public/sprites/m_executive_glow.png`
  - 이름 변경: `art/sprites/m_lounge.png → public/sprites/m_lounge.png`
  - 이름 변경: `art/sprites/m_lounge_glow.png → public/sprites/m_lounge_glow.png`
  - 이름 변경: `art/sprites/m_meeting.png → public/sprites/m_meeting.png`
  - 이름 변경: `art/sprites/m_meeting_glow.png → public/sprites/m_meeting_glow.png`
  - 이름 변경: `art/sprites/m_office.png → public/sprites/m_office.png`
  - 이름 변경: `art/sprites/m_office_glow.png → public/sprites/m_office_glow.png`
  - 이름 변경: `art/sprites/m_pantry.png → public/sprites/m_pantry.png`
  - 이름 변경: `art/sprites/m_pantry_glow.png → public/sprites/m_pantry_glow.png`
  - 이름 변경: `art/sprites/m_server.png → public/sprites/m_server.png`
  - 이름 변경: `art/sprites/m_server_glow.png → public/sprites/m_server_glow.png`
  - 추가: `public/sprites/roof.png`
  - 이름 변경: `art/sprites/room_archive.png → public/sprites/room_archive.png`
  - 이름 변경: `art/sprites/room_archive_glow.png → public/sprites/room_archive_glow.png`
  - 이름 변경: `art/sprites/room_archive_light.png → public/sprites/room_archive_light.png`
  - 이름 변경: `art/sprites/room_executive.png → public/sprites/room_executive.png`
  - 이름 변경: `art/sprites/room_executive_glow.png → public/sprites/room_executive_glow.png`
  - 이름 변경: `art/sprites/room_executive_light.png → public/sprites/room_executive_light.png`
  - 이름 변경: `art/sprites/room_lounge.png → public/sprites/room_lounge.png`
  - 이름 변경: `art/sprites/room_lounge_glow.png → public/sprites/room_lounge_glow.png`
  - 이름 변경: `art/sprites/room_lounge_light.png → public/sprites/room_lounge_light.png`
  - 이름 변경: `art/sprites/room_meeting.png → public/sprites/room_meeting.png`
  - 이름 변경: `art/sprites/room_meeting_glow.png → public/sprites/room_meeting_glow.png`
  - 이름 변경: `art/sprites/room_meeting_light.png → public/sprites/room_meeting_light.png`
  - 이름 변경: `art/sprites/room_office.png → public/sprites/room_office.png`
  - 이름 변경: `art/sprites/room_office_glow.png → public/sprites/room_office_glow.png`
  - 이름 변경: `art/sprites/room_office_light.png → public/sprites/room_office_light.png`
  - 이름 변경: `art/sprites/room_pantry.png → public/sprites/room_pantry.png`
  - 이름 변경: `art/sprites/room_pantry_glow.png → public/sprites/room_pantry_glow.png`
  - 이름 변경: `art/sprites/room_pantry_light.png → public/sprites/room_pantry_light.png`
  - 이름 변경: `art/sprites/room_server.png → public/sprites/room_server.png`
  - 이름 변경: `art/sprites/room_server_glow.png → public/sprites/room_server_glow.png`
  - 이름 변경: `art/sprites/room_server_light.png → public/sprites/room_server_light.png`
  - 이름 변경: `art/sprites/shutter.png → public/sprites/shutter.png`
  - 추가: `public/sprites/staff.png`
  - 추가: `public/sprites/staff_glow.png`
  - 수정: `public/src/config.js`
  - 수정: `public/src/director.js`
  - 수정: `public/src/geometry.js`
  - 추가: `public/src/hitmasks.js`
  - 추가: `public/src/images.js`
  - 추가: `public/src/light.js`
  - 수정: `public/src/main.js`
  - 수정: `public/src/render.js`
  - 추가: `public/src/sheets.js`
  - 수정: `public/src/sim.js`
  - 수정: `public/src/skin.js`
  - 수정: `tests/baseline.json`
  - 수정: `tests/unit/rules.test.mjs`

## 2026-12-24 21:00 · 디자인 시안 3차: 직원 6등신·단색으로 다시 제작(A 얼굴 없음, B 얼굴 있음), 천장 조명을 백색으로 통일하고 공간마다 형태·밝기·면적을 다르게

- 기획자 피드백 반영. 직원 두 안 중 하나를 고르기 전이라 게임에는 아직 적용하지 않음
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `art/build.py`
  - 수정: `art/light.js`
  - 수정: `art/pixelize.py`
  - 수정: `art/preview.html`
  - 수정: `art/prompts.mjs`
  - 추가: `art/sprites/lamps.png`
  - 추가: `art/sprites/lamps_glow.png`
  - 수정: `art/sprites/room_archive.png`
  - 수정: `art/sprites/room_executive.png`
  - 수정: `art/sprites/room_lounge.png`
  - 수정: `art/sprites/room_meeting.png`
  - 수정: `art/sprites/room_office.png`
  - 수정: `art/sprites/room_pantry.png`
  - 수정: `art/sprites/room_server.png`
  - 수정: `art/sprites/sprites.js`
  - 삭제: `art/sprites/staff.png`
  - 추가: `art/sprites/staff_blank.png`
  - 추가: `art/sprites/staff_blank_glow.png`
  - 추가: `art/sprites/staff_face.png`
  - 추가: `art/sprites/staff_face_glow.png`
  - 삭제: `art/sprites/staff_glow.png`

## 2026-12-24 20:44 · 디자인 시안 2차: 직원(3~4등신, 포니테일, 안광 제거), 단색 핏자국, 방마다 색이 다른 배경 7곳, 라이트 기능

- 기획자 피드백 반영. 괴물은 승인된 모습 그대로 두고 도트만 1.5배 촘촘하게 다시 변환. 게임에는 아직 적용하지 않음
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `art/build.py`
  - 추가: `art/light.js`
  - 수정: `art/pixelize.py`
  - 수정: `art/preview.html`
  - 수정: `art/prompts.mjs`
  - 수정: `art/sprites/city.png`
  - 수정: `art/sprites/fx_blood.png`
  - 수정: `art/sprites/fx_shadow.png`
  - 수정: `art/sprites/m_archive.png`
  - 수정: `art/sprites/m_archive_glow.png`
  - 수정: `art/sprites/m_executive.png`
  - 수정: `art/sprites/m_executive_glow.png`
  - 수정: `art/sprites/m_lounge.png`
  - 수정: `art/sprites/m_lounge_glow.png`
  - 수정: `art/sprites/m_meeting.png`
  - 수정: `art/sprites/m_meeting_glow.png`
  - 수정: `art/sprites/m_office.png`
  - 수정: `art/sprites/m_office_glow.png`
  - 수정: `art/sprites/m_pantry.png`
  - 수정: `art/sprites/m_pantry_glow.png`
  - 수정: `art/sprites/m_server.png`
  - 수정: `art/sprites/m_server_glow.png`
  - 수정: `art/sprites/room_archive.png`
  - 수정: `art/sprites/room_archive_glow.png`
  - 추가: `art/sprites/room_archive_light.png`
  - 수정: `art/sprites/room_executive.png`
  - 수정: `art/sprites/room_executive_glow.png`
  - 추가: `art/sprites/room_executive_light.png`
  - 수정: `art/sprites/room_lounge.png`
  - 수정: `art/sprites/room_lounge_glow.png`
  - 추가: `art/sprites/room_lounge_light.png`
  - 수정: `art/sprites/room_meeting.png`
  - 수정: `art/sprites/room_meeting_glow.png`
  - 추가: `art/sprites/room_meeting_light.png`
  - 수정: `art/sprites/room_office.png`
  - 수정: `art/sprites/room_office_glow.png`
  - 추가: `art/sprites/room_office_light.png`
  - 수정: `art/sprites/room_pantry.png`
  - 수정: `art/sprites/room_pantry_glow.png`
  - 추가: `art/sprites/room_pantry_light.png`
  - 수정: `art/sprites/room_server.png`
  - 수정: `art/sprites/room_server_glow.png`
  - 추가: `art/sprites/room_server_light.png`
  - 수정: `art/sprites/shutter.png`
  - 수정: `art/sprites/sprites.js`
  - 수정: `art/sprites/staff.png`
  - 수정: `art/sprites/staff_glow.png`

## 2026-12-24 20:23 · 시안 페이지를 앱 안에서 여는 설정 추가

- 파일
  - 수정: `.claude/launch.json`

## 2026-12-24 20:22 · 디자인 1차 시안과 작업·검증 영수증 추가

- 직원 남녀 14동작, 괴물 7종 6동작, 배경 7곳, 네온 파란 핏자국, 그림자 효과, 셔터, 도시 배경 (GPT-6.3 Astra 로 제작)
- 움직임과 조명을 바꿔 보는 시안 페이지 art/preview.html
- 피드백 전이라 게임에는 아직 적용하지 않음
- 더미 버전의 작업·검증 영수증 RECEIPT.md
- 파일
  - 수정: `.gitignore`
  - 수정: `CLAUDE.md`
  - 추가: `RECEIPT.md`
  - 추가: `art/build.py`
  - 추가: `art/generate.mjs`
  - 추가: `art/pixelize.py`
  - 추가: `art/preview.html`
  - 추가: `art/prompts.mjs`
  - 추가: `art/sprites/city.png`
  - 추가: `art/sprites/fx_blood.png`
  - 추가: `art/sprites/fx_shadow.png`
  - 추가: `art/sprites/m_archive.png`
  - 추가: `art/sprites/m_archive_glow.png`
  - 추가: `art/sprites/m_executive.png`
  - 추가: `art/sprites/m_executive_glow.png`
  - 추가: `art/sprites/m_lounge.png`
  - 추가: `art/sprites/m_lounge_glow.png`
  - 추가: `art/sprites/m_meeting.png`
  - 추가: `art/sprites/m_meeting_glow.png`
  - 추가: `art/sprites/m_office.png`
  - 추가: `art/sprites/m_office_glow.png`
  - 추가: `art/sprites/m_pantry.png`
  - 추가: `art/sprites/m_pantry_glow.png`
  - 추가: `art/sprites/m_server.png`
  - 추가: `art/sprites/m_server_glow.png`
  - 추가: `art/sprites/room_archive.png`
  - 추가: `art/sprites/room_archive_glow.png`
  - 추가: `art/sprites/room_executive.png`
  - 추가: `art/sprites/room_executive_glow.png`
  - 추가: `art/sprites/room_lounge.png`
  - 추가: `art/sprites/room_lounge_glow.png`
  - 추가: `art/sprites/room_meeting.png`
  - 추가: `art/sprites/room_meeting_glow.png`
  - 추가: `art/sprites/room_office.png`
  - 추가: `art/sprites/room_office_glow.png`
  - 추가: `art/sprites/room_pantry.png`
  - 추가: `art/sprites/room_pantry_glow.png`
  - 추가: `art/sprites/room_server.png`
  - 추가: `art/sprites/room_server_glow.png`
  - 추가: `art/sprites/shutter.png`
  - 추가: `art/sprites/sprites.js`
  - 추가: `art/sprites/staff.png`
  - 추가: `art/sprites/staff_glow.png`

## 2026-12-24 20:13 · 확대 비율에 따라 정밀 휠 한 칸이 무시되던 문제 수정

- 브라우저가 휠 조각의 소수점을 버려 80% 확대 등에서 한 칸이 모자라던 것을 보정
- 다른 페이지 안에 끼워 넣어 열었을 때 확대로 착각하지 않게 함
- 파일
  - 수정: `public/src/camera.js`
  - 수정: `public/src/main.js`
  - 수정: `tests/unit/camera.test.mjs`

## 2026-12-24 20:07 · 디자인 레퍼런스 이미지 추가

- 배경, 직원, 괴물 디자인의 기준으로 삼을 참고 이미지
- 파일
  - 추가: `괴물/8084ffe1a29ed541f9095728a79ef404.jpg`
  - 추가: `배경/3b4b5f3a419ccac2380aaa70abf92987.jpg`
  - 추가: `배경/9412a4182e6fd80bc96fc211696a94fd.jpg`
  - 추가: `배경/aac1af2ed02ae416b37ed728e4326b59.jpg`
  - 추가: `배경/d2ab3f06ab1b9cbbc3e4943a260bd6ab.jpg`
  - 추가: `직원/94f7642e93672ee423b910013448d095.jpg`
  - 추가: `직원/d0ac3bcfe9e70b6a141234c7b2acb8e1.jpg`

## 2026-12-24 20:03 · 독립 재검증에서 나온 결함 7건 수정

- 한 칸을 잘게 나눠 보내는 정밀 휠에서 한 칸에 여러 층이 움직이던 문제. 브라우저 확대 비율을 창 크기로 알아내 환산하고, 끼워 넣은 창은 확대로 착각하지 않게 함
- 도중에 '처음으로'로 나가면 최고 기록이 저장되지 않던 문제, 망가진 기록값이 그대로 표시되던 문제
- 리타이어 화면에서 저음이 계속 울리던 문제
- 응답 없는 프로그램이 포트를 쓰면 서버가 멈추던 문제
- 한 층의 전등이 1초에 3번 넘게 꺼지지 않도록 간격 제한
- 괴물이 건물 밖으로 나가거나 맞고 순간이동하던 문제, 계단에서는 팔을 위로 뻗고 기어오름
- 봇이 리타이어한 레벨(중앙값): 초보 2, 보통 4, 숙련 8
- 파일
  - 수정: `public/src/camera.js`
  - 수정: `public/src/config.js`
  - 수정: `public/src/director.js`
  - 수정: `public/src/geometry.js`
  - 수정: `public/src/main.js`
  - 수정: `public/src/sim.js`
  - 수정: `public/src/skin.js`
  - 수정: `scripts/server.mjs`
  - 수정: `tests/baseline.json`
  - 수정: `tests/e2e/flow.test.mjs`
  - 수정: `tests/unit/camera.test.mjs`
  - 수정: `tests/unit/rules.test.mjs`

## 2026-12-24 19:42 · 손이 더 바쁘도록 밸런스 조정

- 괴물이 더 자주 나오고 체력이 늘어난 대신, 초반 괴물은 한 마리가 직원을 죽이는 속도를 늦춤
- 분당 발사 수(봇): 레벨 1 14~34발, 레벨 7 46~53발
- 봇이 리타이어한 레벨(중앙값): 초보 2, 보통 4, 숙련 8
- 파일
  - 수정: `public/src/config.js`
  - 수정: `scripts/balance.mjs`
  - 수정: `tests/baseline.json`

## 2026-12-24 19:39 · 독립검증에서 나온 조작·판정 결함 수정

- 브라우저 확대 110~125%에서 휠 한 칸이 먹지 않던 문제
- 16:10 화면에서 HUD가 계단의 괴물을 가리던 문제
- 우클릭을 누른 채 클릭하면 발사되지 않던 문제, 검은 띠 클릭과 시작 버튼 더블클릭이 발사되던 문제
- 오사로 층이 비었을 때 엉뚱한 괴물이 범인이 되던 문제
- 전체화면 복귀, 포트 충돌, 높은 건물의 층 목록 넘침
- 파일
  - 수정: `public/src/camera.js`
  - 수정: `public/src/config.js`
  - 수정: `public/src/main.js`
  - 수정: `public/src/sim.js`
  - 수정: `public/style.css`
  - 수정: `scripts/server.mjs`
  - 수정: `tests/baseline.json`
  - 수정: `tests/e2e/flow.test.mjs`
  - 수정: `tests/e2e/helpers.mjs`
  - 수정: `tests/e2e/shooting.test.mjs`
  - 수정: `tests/unit/camera.test.mjs`
  - 수정: `tests/unit/rules.test.mjs`

## 2026-12-24 19:36 · 리타이어까지 이어지는 진행, 천장만 한 괴물, 공포 연출로 개편

- 레벨 선택을 없애고 항상 레벨 1에서 시작, 버티면 새 층이 떨어져 쌓이며 끊김 없이 이어짐
- 괴물 키를 천장까지 키우고 머리 급소·움찔·들어올리기 추가, 직원은 도망치고 비명을 지름
- 레벨이 오를수록 증상에서 괴물화까지 짧아짐
- 화면 흔들림, 전등 깜빡임, 정전, 번개와 비, 심장 박동, 비명 방향 표시, 효과음 추가
- 폭주 범위의 직원이 도망쳐 아무도 죽지 않던 문제 수정
- 봇이 리타이어한 레벨(중앙값): 초보 2, 보통 4, 숙련 10
- 파일
  - 수정: `CLAUDE.md`
  - 수정: `public/index.html`
  - 추가: `public/src/audio.js`
  - 수정: `public/src/config.js`
  - 추가: `public/src/director.js`
  - 수정: `public/src/geometry.js`
  - 수정: `public/src/main.js`
  - 수정: `public/src/render.js`
  - 수정: `public/src/sim.js`
  - 수정: `public/src/skin.js`
  - 수정: `public/style.css`
  - 수정: `scripts/balance.mjs`
  - 수정: `scripts/bot.mjs`
  - 수정: `scripts/verify.mjs`
  - 수정: `tests/baseline.json`
  - 수정: `tests/e2e/flow.test.mjs`
  - 수정: `tests/e2e/helpers.mjs`
  - 수정: `tests/e2e/scroll.test.mjs`
  - 수정: `tests/e2e/shooting.test.mjs`
  - 수정: `tests/unit/helpers.mjs`
  - 수정: `tests/unit/rules.test.mjs`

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
