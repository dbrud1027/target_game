import assert from 'node:assert/strict';
import test from 'node:test';
import { openGame } from './helpers.mjs';

test('항상 레벨 1에서 시작하고, 버티면 화면이 끊기지 않고 새 층이 쌓이며 이어진다', async (t) => {
  const game = await openGame();
  t.after(game.close);
  const { page } = game;
  // 주소로 레벨을 바꿔 시작할 수 없다(테스트용 debug 일 때만 가능)
  await page.goto(`${game.origin}/?level=7`);
  await page.click('#start');
  await page.click('#guide-start');
  await page.waitForSelector('#hud');
  assert.equal(await page.textContent('#hud-level'), '1');
  assert.equal(await page.locator('#hud-floors li').count(), 3);

  await page.goto(`${game.origin}/?debug=1&windowed=1`);
  await game.start();
  for (const [level, floors, duration] of [[2, 4, 60], [3, 5, 80]]) {
    await game.state(() => {
      __game.state.nextInfection = Infinity;
      __game.state.time = __game.state.params.duration - 0.05;
    });
    await page.waitForFunction((l) => __game.state.params.level === l, level);
    assert.equal(await game.state(() => __game.screen), 'playing', '결과 화면으로 끊기지 않는다');
    assert.match(await page.textContent('#banner'), new RegExp(`레벨 ${level}.*${floors}층 .* 증축`));
    assert.deepEqual(await game.state(() => [__game.state.floors.length, __game.state.params.duration]), [floors, duration]);
    await page.waitForFunction(() => __game.state.phase === 'play');
    assert.equal(await game.camera(), floors - 1, '화면이 새로 쌓인 층을 보여 준다');
  }
  assert.deepEqual(game.errors, []);
});

test('새 층이 쌓이는 동안에는 휠과 클릭이 듣지 않고, 끝나면 다시 듣는다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  const { page } = game;
  await game.start();
  await page.mouse.move(960, 540);
  await game.state(() => (__game.state.time = __game.state.params.duration - 0.02));
  await page.waitForFunction(() => __game.state.phase === 'build');
  const before = await game.state(() => __game.state.shots);
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(0, 100);
    await page.mouse.click(960, 540);
    await page.waitForTimeout(120);
  }
  assert.deepEqual(await game.state(() => [__game.state.phase, __game.camera.target, __game.state.shots]), ['build', 3, before]);
  await page.waitForFunction(() => __game.state.phase === 'play');
  await page.mouse.wheel(0, 100);
  await page.mouse.click(960, 540);
  assert.deepEqual(await game.state(() => [__game.camera.target, __game.state.shots]), [2, before + 1]);
  assert.deepEqual(game.errors, []);
});

test('직원이 모두 죽으면 GAME OVER 가 되고, 도달한 레벨이 최고 기록으로 남는다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  await game.start();
  await game.state(() => {
    const s = __game.state;
    s.actors = s.actors.slice(0, 1);
    s.actors[0].partner = null;
    s.actors[0].infection = { t: 1, total: 1 };
  });
  await game.page.waitForFunction(() => __game.screen === 'result');
  assert.match(await game.page.textContent('#result-reason'), /모두 사라졌습니다/);
  assert.equal(await game.page.textContent('#result-best'), '최고 기록 갱신');
  await game.page.goto(game.origin);
  assert.equal(await game.page.textContent('#title-best'), '최고 기록: 레벨 1');
});

test('시작하면 전체화면이 되고, 멈추면 시간이 흐르지 않는다', async (t) => {
  const game = await openGame();
  t.after(game.close);
  const { page } = game;
  await game.start();
  await page.waitForFunction(() => document.fullscreenElement !== null);
  await page.evaluate(() => document.exitFullscreen());
  await page.waitForFunction(() => __game.screen === 'pause');
  const before = await game.state(() => __game.state.time);
  await page.waitForTimeout(400);
  assert.equal(await game.state(() => __game.state.time), before);
  const clock = await page.locator('#hud-time').boundingBox();
  assert.ok(clock.x + clock.width > 1900 && clock.y < 20 && clock.height > 80, '남은 시간은 오른쪽 위에 크게 보인다');
  await page.click('#resume');
  await page.waitForFunction((time) => __game.state.time > time, before);
});

test('.env 와 public 밖의 파일은 브라우저에서 열 수 없다', async (t) => {
  const game = await openGame();
  t.after(game.close);
  for (const path of ['/.env', '/../.env', '/%2e%2e/.env', '/..%2f.env', '/..%5c.env', '/package.json']) {
    const response = await game.page.request.get(game.origin + path);
    assert.equal(response.status(), 404, path);
  }
});

test('HUD 가 건물의 계단과 방을 세로로 가리지 않는다', async (t) => {
  const game = await openGame({ params: '&windowed=1&level=14' });
  t.after(game.close);
  await game.start();
  for (const [width, height] of [[1920, 1080], [1707, 1067], [1500, 1000], [1024, 768]]) {
    await game.page.setViewportSize({ width, height });
    await game.page.waitForFunction((w) => __game.view.width === w, width);
    const m = await game.page.evaluate(() => {
      const { view } = __game;
      const box = (q) => document.querySelector(q).getBoundingClientRect();
      const building = ((view.w - 540) / 2) * view.scale;
      const left = box('.panel.left');
      const right = box('.panel.right');
      return {
        leftCover: Math.max(0, left.right - building) / view.scale,
        leftHeight: left.height / view.scale,
        rightCover: Math.max(0, right.width - building) / view.scale,
        inside: right.top >= 0 && right.bottom <= innerHeight,
      };
    });
    assert.ok(m.leftCover === 0 || m.leftHeight < 18, `${width}x${height}: 옆을 가리지 않거나 얇은 띠 ${JSON.stringify(m)}`);
    assert.ok(m.rightCover < 14 && m.inside, `${width}x${height}: ${JSON.stringify(m)}`);
  }
});

test('도중에 그만둬도 도달한 레벨이 기록되고, 망가진 기록은 무시한다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  const { page } = game;
  await game.start();
  await game.state(() => (__game.state.time = __game.state.params.duration - 0.05));
  await page.waitForFunction(() => __game.state.params.level === 2);
  await page.keyboard.press('Escape');
  await page.click('#pause-quit');
  assert.equal(await page.textContent('#title-best'), '최고 기록: 레벨 2');
  for (const broken of ['1e9', 'Infinity', '-3', 'abc', '']) {
    await page.evaluate((v) => localStorage.setItem('nightshift.best', v), broken);
    await page.goto(game.origin);
    assert.equal(await page.textContent('#title-best'), '', `저장값 "${broken}"`);
  }
});

test('한 층의 전등은 1초에 3번 넘게 꺼지지 않는다', async (t) => {
  const game = await openGame({ params: '&windowed=1&level=8' });
  t.after(game.close);
  const worst = await game.page.evaluate(async () => {
    const { Director } = await import('/src/director.js');
    const { createGame, step } = await import('/src/sim.js');
    const silent = new Proxy({}, { get: () => () => {} });
    let most = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = createGame({ level: 8, seed });
      const d = new Director(silent);
      const offs = s.floors.map(() => ({ dark: false, times: [] }));
      for (let i = 0; i < 60 * 60 && !s.over; i++) {
        step(s, 1 / 120);
        step(s, 1 / 120);
        for (const e of s.events.splice(0)) d.event(e, s, 3);
        d.update(1 / 60, s, 3);
        offs.forEach((o, f) => {
          const { value } = d.light(f);
          if (!o.dark && value < 0.22) {
            o.dark = true;
            o.times = [...o.times.filter((x) => d.time - x < 1), d.time];
            most = Math.max(most, o.times.length);
          } else if (o.dark && value > 0.28) o.dark = false;
        });
      }
    }
    return most;
  });
  assert.ok(worst >= 1 && worst <= 3, `1초에 최대 ${worst}번`);
});
