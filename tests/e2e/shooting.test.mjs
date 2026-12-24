import assert from 'node:assert/strict';
import test from 'node:test';
import { openGame } from './helpers.mjs';

const makeMonster = (game, floor, hp) =>
  game.page
    .evaluate((f) => {
      const a = __game.state.actors.find((b) => b.floor === f && b.x > 150 && b.x < 420);
      a.infection = { t: 1, total: 1 };
      return a.id;
    }, floor)
    .then(async (id) => {
      await game.page.waitForFunction((m) => __game.state.actors.find((a) => a.id === m)?.grow === 1, id);
      await game.page.evaluate(([m, h]) => Object.assign(__game.state.actors.find((a) => a.id === m), { hp: h, maxHp: h }), [id, hp]);
      return id;
    });

test('클릭으로 괴물을 잡고, 사람을 3번 쏘면 리타이어 화면이 뜬다', async (t) => {
  const game = await openGame();
  t.after(game.close);
  const { page } = game;
  await game.start();
  const monster = await makeMonster(game, 1, 3);
  await game.clickActor(monster, 'head');
  assert.deepEqual(await game.state(() => [__game.state.kills, __game.state.mistakes]), [1, 0], '머리 한 발에 처치');
  await page.waitForFunction(() => document.getElementById('hud-kills').textContent === '1');
  await page.waitForFunction(() => __game.state.actors.every((a) => a.state !== 'flee'));

  for (let i = 1; i <= 3; i++) {
    assert.equal(await game.state(() => __game.screen), 'playing');
    const id = await game.state(() => {
      const s = __game.state;
      const alone = (a) => !s.actors.some((b) => b !== a && b.floor === a.floor && Math.abs(b.x - a.x) < 16);
      return s.actors.find((a) => a.floor === 1 && alone(a)).id;
    });
    await game.clickActor(id, 'body');
    assert.equal(await game.state(() => __game.state.mistakes), i);
  }
  await page.waitForFunction(() => __game.screen === 'result');
  assert.match(await page.textContent('#result-reason'), /사람을 3명/);
  assert.equal(await page.isDisabled('#result-again'), true, '연사 클릭이 버튼을 누르지 않게 잠깐 잠긴다');
  await page.click('#result-again');
  assert.deepEqual(await game.state(() => [__game.screen, __game.state.params.level, __game.state.floors.length]), ['playing', 1, 3]);
  assert.deepEqual(game.errors, []);
});

test('화면이 심하게 흔들리는 중에도 보이는 곳에 맞는다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  await game.start();
  const id = await makeMonster(game, 1, 30);
  const result = await game.page.evaluate(async (target) => {
    const parts = [];
    let farthest = 0;
    for (let i = 0; i < 12; i++) {
      __game.director.trauma = 1;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const { x, y } = __game.locate(target, 'head');
      farthest = Math.max(farthest, Math.hypot(__game.director.offset.x, __game.director.offset.y) * __game.view.scale);
      const before = __game.state.actors.find((a) => a.id === target)?.hp ?? 0;
      document.getElementById('stage').dispatchEvent(new MouseEvent('mousedown', { clientX: x, clientY: y, button: 0, bubbles: true }));
      parts.push(before - (__game.state.actors.find((a) => a.id === target)?.hp ?? 0));
      if (before <= 3) break;
    }
    return { parts, farthest };
  }, id);
  assert.ok(result.farthest > 10, `화면이 실제로 ${result.farthest.toFixed(0)}px 흔들렸다`);
  assert.ok(result.parts.every((damage) => damage === 3), `모두 머리에 맞았다: ${result.parts}`);
});

test('연사: 빠르게 클릭한 만큼 전부 발사되고, 우클릭은 발사되지 않는다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  await game.start();
  for (let i = 0; i < 10; i++) await game.page.mouse.click(40, 700);
  await game.page.mouse.click(40, 700, { button: 'right' });
  assert.equal(await game.state(() => __game.state.shots), 10);

  await game.page.mouse.down({ button: 'right' });
  for (let i = 0; i < 5; i++) await game.page.mouse.click(40, 700);
  await game.page.mouse.up({ button: 'right' });
  assert.equal(await game.state(() => __game.state.shots), 15, '우클릭을 누른 채로도 발사된다');
});

test('시작 버튼 더블클릭이나 화면 밖 검은 띠 클릭은 발사되지 않는다', async (t) => {
  const game = await openGame({ params: '&windowed=1', width: 1280, height: 1024 });
  t.after(game.close);
  await game.page.dblclick('#start');
  await game.page.waitForFunction(() => __game.screen === 'playing');
  assert.deepEqual(await game.state(() => [__game.screen, __game.state.shots]), ['playing', 0]);
  await game.page.waitForTimeout(400);
  await game.page.mouse.click(640, 1020);
  assert.equal(await game.state(() => __game.state.shots), 0);
  await game.page.mouse.click(640, 500);
  assert.equal(await game.state(() => __game.state.shots), 1);
});
