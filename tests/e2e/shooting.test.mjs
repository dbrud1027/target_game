import assert from 'node:assert/strict';
import test from 'node:test';
import { openGame } from './helpers.mjs';

test('클릭으로 괴물을 잡고, 사람을 3번 쏘면 게임 오버 화면이 뜬다', async (t) => {
  const game = await openGame();
  t.after(game.close);
  const { page } = game;
  await game.start();

  const monster = await game.state(() => {
    const a = __game.state.actors.find((b) => b.floor === 2);
    a.infection = { t: 1, total: 1 };
    return a.id;
  });
  await page.waitForFunction((id) => __game.state.actors.find((a) => a.id === id)?.type === 'monster', monster);
  await game.clickActor(monster);
  assert.deepEqual(await game.state(() => [__game.state.kills, __game.state.mistakes]), [1, 0]);
  await page.waitForFunction(() => document.getElementById('hud-kills').textContent === '1');

  for (let i = 1; i <= 3; i++) {
    assert.equal(await game.state(() => __game.screen), 'playing');
    const id = await game.state(() => {
      const s = __game.state;
      const alone = (a) => !s.actors.some((b) => b !== a && b.floor === a.floor && Math.abs(b.x - a.x) < 16);
      return s.actors.find((a) => a.floor === 2 && alone(a)).id;
    });
    await game.clickActor(id);
    assert.equal(await game.state(() => __game.state.mistakes), i);
  }
  await page.waitForFunction(() => __game.screen === 'result');
  assert.equal(await page.textContent('#result-title'), '게임 오버');
  assert.match(await page.textContent('#result-reason'), /사람을 3명/);
  assert.equal(await page.isDisabled('#result-next'), true, '연사 클릭이 버튼을 누르지 않게 잠깐 잠긴다');
  await page.click('#result-next');
  assert.equal(await game.state(() => __game.state.floors.length), 3, '실패하면 같은 레벨에 다시 도전');
  assert.deepEqual(game.errors, []);
});

test('연사: 빠르게 클릭한 만큼 전부 발사되고, 우클릭은 발사되지 않는다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  await game.start();
  for (let i = 0; i < 10; i++) await game.page.mouse.click(40, 700);
  await game.page.mouse.click(40, 700, { button: 'right' });
  assert.equal(await game.state(() => __game.state.shots), 10);
});
