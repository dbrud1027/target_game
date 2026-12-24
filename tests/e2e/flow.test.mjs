import assert from 'node:assert/strict';
import test from 'node:test';
import { openGame } from './helpers.mjs';

test('버티면 클리어되고, 다음 레벨은 한 층 증축되며, 진행 상황이 저장된다', async (t) => {
  const game = await openGame();
  t.after(game.close);
  const { page } = game;
  await game.start();
  assert.equal(await page.textContent('#hud-time'), '1:00');
  await game.state(() => (__game.state.time = __game.state.params.duration - 0.3));
  await page.waitForFunction(() => __game.screen === 'result');
  assert.equal(await page.textContent('#result-title'), '생존 성공');
  assert.match(await page.textContent('#result-build'), /4층에 서버실 증축/);
  await page.click('#result-next');
  await page.waitForFunction(() => __game.screen === 'playing');
  assert.deepEqual(await game.state(() => [__game.state.floors.length, __game.state.params.duration]), [4, 90]);

  await page.goto(`${game.origin}/?debug=1`);
  assert.equal(await page.textContent('#title-level'), '레벨 2');
  assert.deepEqual(game.errors, []);
});

test('직원이 모두 죽으면 시간이 남아도 게임 오버', async (t) => {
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
