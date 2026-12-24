import assert from 'node:assert/strict';
import test from 'node:test';
import { openGame } from './helpers.mjs';

const makeMonster = (game, floor, hp) =>
  game.page
    .evaluate((f) => {
      const a = __game.state.actors.find((b) => b.floor === f && b.type === 'human');
      a.x = Math.min(420, Math.max(150, a.x));
      a.infection = { t: 1, total: 1 };
      return a.id;
    }, floor)
    .then(async (id) => {
      await game.page.waitForFunction((m) => __game.state.actors.find((a) => a.id === m)?.grow === 1, id);
      await game.page.evaluate(([m, h]) => Object.assign(__game.state.actors.find((a) => a.id === m), { hp: h, maxHp: h }), [id, hp]);
      return id;
    });

test('클릭으로 괴물을 잡고, 사람을 3번 쏘면 GAME OVER 화면이 뜬다', async (t) => {
  const game = await openGame();
  t.after(game.close);
  const { page } = game;
  await game.start();
  const monster = await makeMonster(game, 1, 3);
  // 자리를 알아내고 클릭하는 사이에 걸어가 버리지 않게 세워 두고, 화면의 흔들림이 멎기를 기다린다
  await page.evaluate((id) => Object.assign(__game.state.actors.find((a) => a.id === id), { state: 'rest', timer: 99 }), monster);
  await page.waitForFunction(() => __game.director.trauma === 0);
  await game.clickActor(monster, 'head');
  assert.deepEqual(await game.state(() => [__game.state.kills, __game.state.mistakes]), [1, 0], '머리 한 발에 처치');
  await page.waitForFunction(() => document.getElementById('hud-kills').textContent === '1');
  await page.waitForFunction(() => __game.state.actors.every((a) => a.state !== 'flee'));

  // 레벨 1은 층마다 두 명뿐이라, 세 번 쏠 수 있게 다른 층의 직원까지 한 층에 모은다
  await game.state(() => __game.state.actors.forEach((a, i) => Object.assign(a, { floor: 1, x: 110 + i * 70 })));
  for (let i = 1; i <= 3; i++) {
    assert.equal(await game.state(() => __game.screen), 'playing');
    const id = await game.state(() => {
      const s = __game.state;
      // 자리를 알아내고 클릭하는 사이에 걸어가 버리지 않게 세워 둔다
      for (const a of s.actors) if (a.floor === 1) Object.assign(a, { state: 'work', timer: 99, goal: null, partner: null });
      const alone = (a) => !s.actors.some((b) => b !== a && b.floor === a.floor && Math.abs(b.x - a.x) < 16);
      return s.actors.find((a) => a.floor === 1 && alone(a)).id;
    });
    await game.clickActor(id, 'body');
    assert.equal(await game.state(() => __game.state.mistakes), i);
  }
  await page.waitForFunction(() => __game.screen === 'result');
  assert.match(await page.textContent('#result-reason'), /사람을 3명/);
  assert.equal(await page.textContent('[data-screen=result] h2'), 'GAME OVER');
  assert.deepEqual(await page.locator('[data-screen=result] button').allTextContents(), ['처음으로']);
  assert.deepEqual(await page.locator('#result-stats dt').allTextContents(), ['버틴 시간', '쌓은 층', '괴물 처치']);
  assert.equal(await page.isDisabled('#result-quit'), true, '연사 클릭이 버튼을 누르지 않게 잠깐 잠긴다');
  await page.click('#result-quit');
  assert.equal(await game.state(() => __game.screen), 'title');
  await game.start();
  assert.deepEqual(await game.state(() => [__game.state.params.level, __game.state.floors.length, __game.state.kills]), [1, 3, 0], '처음부터 다시 시작한다');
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

test('한 발마다 화면이 튕기고 맞은 자리에 고리가 터지며, 빗나가면 벽에 구멍이 남는다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  await game.start();
  const { page } = game;
  await page.mouse.move(1500, 420);
  await page.waitForTimeout(100);
  const seen = await page.evaluate(async () => {
    const { director, view } = __game;
    const stage = document.getElementById('stage').getContext('2d');
    // 고리의 색은 흰색에 가까우므로 조준점 둘레의 밝은 화소 수로 잰다
    const bright = () => {
      const { data } = stage.getImageData(1350, 270, 300, 300);
      let n = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i] > 200 && data[i + 1] > 200 && data[i + 2] > 200) n++;
      return n;
    };
    const next = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const before = bright();
    let farthest = 0;
    let most = 0;
    document.getElementById('stage').dispatchEvent(new MouseEvent('mousedown', { clientX: 1500, clientY: 420, button: 0, bubbles: true }));
    for (let i = 0; i < 8; i++) {
      await next();
      farthest = Math.max(farthest, Math.hypot(director.offset.x, director.offset.y) * view.scale);
      most = Math.max(most, bright() - before);
    }
    return { farthest, most, holes: director.holes.length };
  });
  assert.ok(seen.farthest > 15, `화면이 ${seen.farthest.toFixed(0)}px 튕겼다`);
  assert.ok(seen.most > 3000, `고리가 화소 ${seen.most}개만큼 보인다`);
  assert.equal(seen.holes, 1);
  await page.waitForTimeout(900);
  assert.deepEqual(await game.state(() => [__game.director.marks.length, __game.director.punch]), [0, 0], '금방 가라앉는다');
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
  await game.page.dblclick('#guide-start');
  await game.page.waitForFunction(() => __game.screen === 'playing');
  assert.deepEqual(await game.state(() => [__game.screen, __game.state.shots]), ['playing', 0]);
  await game.page.waitForTimeout(400);
  await game.page.mouse.click(640, 1020);
  assert.equal(await game.state(() => __game.state.shots), 0);
  await game.page.mouse.click(640, 500);
  assert.equal(await game.state(() => __game.state.shots), 1);
});

test('정전이 되면 핏자국만 빛나고, 층을 초토화한 괴물에게 표식이 붙는다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  const { page } = game;
  await game.start();
  const id = await makeMonster(game, 1, 30);
  await page.evaluate((monster) => {
    const s = __game.state;
    s.actors = s.actors.filter((a) => a.floor !== 1 || a.id === monster);
    const m = s.actors.find((a) => a.id === monster);
    Object.assign(m, { x: 160, state: 'stunned', stateTime: 0, timer: 99 });
    s.corpses.push({ id: 1, look: 0, floor: 1, x: 420, lane: 0, dir: 1, lift: 0, age: 5 });
    __game.director.brightness = () => 0.03;
  }, id);
  await page.waitForTimeout(300);
  // 핏자국이 있는 벽과 그 옆의 빈 벽에서 가장 밝은 화소
  const brightest = (x) => page.evaluate((at) => {
    const scale = innerHeight / 360;
    const left = innerWidth / 2 + (at - 270) * scale;
    const { data } = document.getElementById('stage').getContext('2d').getImageData(left - 60, innerHeight * 0.3, 120, innerHeight * 0.3);
    let best = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) if (data[i + 1] + data[i + 2] > best[1] + best[2]) best = [...data.slice(i, i + 3)];
    return best;
  }, x);
  const [, green, blue] = await brightest(420);
  assert.ok(green > 180 && blue > 200, `핏자국이 어둠 속에서 빛난다: ${green}, ${blue}`);

  assert.equal(await page.locator('#hud-floors .culprit').count(), 0);
  await page.evaluate((monster) => Object.assign(__game.state.floors[1], { devastated: true, culprit: monster }), id);
  await page.waitForFunction(() => document.querySelector('#hud-floors .culprit')?.textContent.includes('2F'));
  assert.deepEqual(game.errors, []);
});

test('직원을 잘못 쏘면 죽은 그 자리에 무고한 희생 +1 이 노랗게 잠깐 뜨고, 증상자와 괴물에게는 뜨지 않는다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  const { page } = game;
  await game.start();
  // 셋이 뭉쳐 서 있는 가운데 한 명만 쏜다
  const ids = await game.state(() => {
    const s = __game.state;
    const group = s.actors.filter((a) => a.floor === __game.camera.target && a.type === 'human').slice(0, 3);
    s.actors = s.actors.filter((a) => a.floor !== __game.camera.target || group.includes(a));
    group.forEach((a, i) => Object.assign(a, { x: 300 + i * 34, state: 'work', timer: 99, partner: null, goal: null }));
    return group.map((a) => a.id);
  });
  const x = await game.state(() => __game.state.actors.find((a) => a.floor === __game.camera.target && a.x > 320 && a.x < 350).x);
  await game.clickActor(ids[1], 'body');
  await page.waitForFunction(() => __game.director.notes.length === 1);
  assert.equal(await game.state(() => __game.director.notes[0].x), x, '죽은 직원의 자리에 뜬다');
  await page.waitForTimeout(150);
  const yellow = () => page.evaluate(() => {
    const { director, view, camera } = __game;
    const n = director.notes[0];
    const scale = view.scale * devicePixelRatio;
    const cx = ((view.w - 540) / 2 + n.x) * scale;
    const cy = view.top * devicePixelRatio + ((camera.position + 0.5) * 180 + 180 - n.y) * scale;
    const { data } = document.getElementById('stage').getContext('2d').getImageData(cx - 45 * scale, cy - 34 * scale, 90 * scale, 40 * scale);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] > 240 && data[i + 1] > 200 && data[i + 1] < 230 && data[i + 2] < 120) count++;
    return count;
  });
  assert.ok((await yellow()) > 300, '노란 글자가 보인다');
  await page.waitForFunction(() => __game.director.notes.length === 0, null, { timeout: 4000 });
  assert.equal(await page.evaluate(async () => (await import('/src/director.js')).NOTE_TIME), 1, '1초 동안만 뜬다');

  await game.state(() => Object.assign(__game.state.actors.find((a) => a.floor === __game.camera.target && a.type === 'human'), { infection: { t: 0.1, total: 99 } }));
  await game.clickActor(ids[0], 'body');
  await page.waitForFunction(() => __game.state.kills === 1);
  assert.equal(await game.state(() => __game.director.notes.length), 0);
  assert.equal(await game.state(() => __game.state.mistakes), 1);
  assert.deepEqual(game.errors, []);
});
