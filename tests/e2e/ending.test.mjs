import assert from 'node:assert/strict';
import test from 'node:test';
import { openGame } from './helpers.mjs';

const CASES = {
  wiped: { art: 'end_wiped_1', sounds: ['swoop', 'grab'] },
  mistakes: { art: 'end_fired_1', sounds: ['gateFall', 'gateSlam'] },
};

for (const [reason, { art, sounds }] of Object.entries(CASES)) {
  test(`게임 오버(${reason}): 화면이 꺼졌다가 엔딩 일러스트와 결과가 떠오른다`, async (t) => {
    const game = await openGame({ params: '&windowed=1' });
    t.after(game.close);
    const { page } = game;
    await game.start();
    await page.evaluate(() => {
      globalThis.heard = [];
      for (const name of ['swoop', 'grab', 'gateFall', 'gateSlam']) {
        const real = __game.sound[name].bind(__game.sound);
        __game.sound[name] = () => { heard.push(name); real(); };
      }
      // 게임을 끝낼 상황을 실제로 만든다
      globalThis.finish = (why) => {
        const s = __game.state;
        if (why === 'wiped') for (const a of s.actors) a.infection = { t: 1, total: 1 };
        else s.mistakes = 2;
      };
    });
    await page.evaluate((why) => finish(why), reason);
    if (reason === 'mistakes') {
      const id = await game.state(() => {
        const s = __game.state;
        for (const a of s.actors) if (a.floor === 1) Object.assign(a, { state: 'work', timer: 99, goal: null, partner: null });
        const alone = (a) => !s.actors.some((b) => b !== a && b.floor === 1 && Math.abs(b.x - a.x) < 16);
        return s.actors.find((a) => a.floor === 1 && alone(a)).id;
      });
      await game.clickActor(id, 'body');
    }
    await page.waitForFunction(() => __game.screen === 'ending');
    assert.equal(await game.state(() => __game.state.over.reason), reason);
    await page.waitForFunction(() => getComputedStyle(document.getElementById('hud')).opacity === '0');
    await page.waitForFunction(() => __game.ending.covered && __game.ending.age > __game.ending.scene.dark[1] + 0.05);
    const middle = () => page.evaluate(() => {
      const c = document.getElementById('stage');
      const probe = Object.assign(document.createElement('canvas'), { width: 96, height: 54 }).getContext('2d', { willReadFrequently: true });
      probe.drawImage(c, 0, 0, 96, 54);
      return Math.max(...probe.getImageData(0, 0, 96, 54).data.filter((_, i) => i % 4 !== 3));
    });
    assert.equal(await middle(), 0, '완전히 꺼진 순간이 있다');
    await page.waitForFunction(() => __game.screen === 'result');
    await page.waitForFunction(() => __game.ending.age > __game.ending.scene.lit[1]);
    // 화면에 뜬 그림이 그 엔딩의 일러스트와 같은지 도트로 견준다
    const same = await page.evaluate(async (name) => {
      const { images } = await import('/src/images.js');
      const shot = Object.assign(document.createElement('canvas'), { width: 960, height: 540 }).getContext('2d', { willReadFrequently: true });
      shot.imageSmoothingEnabled = false;
      shot.drawImage(document.getElementById('stage'), 0, 0, 960, 540);
      const a = shot.getImageData(0, 0, 960, 540).data;
      shot.drawImage(images[name], 0, 0);
      const b = shot.getImageData(0, 0, 960, 540).data;
      let hit = 0;
      for (let i = 0; i < a.length; i += 4) hit += a[i] === b[i] && a[i + 1] === b[i + 1] && a[i + 2] === b[i + 2];
      return hit / (960 * 540);
    }, art);
    assert.ok(same > 0.97, `일러스트가 그대로 보인다: ${same}`);
    assert.deepEqual(await game.state(() => heard), sounds);
    assert.equal(await page.textContent('[data-screen=result] h2'), 'GAME OVER');
    assert.equal(await page.textContent('#result-best'), '최고 기록 갱신');
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('result-best')).opacity), '1', '최고 기록이 보인다');
    await page.click('#result-quit');
    assert.equal(await game.state(() => __game.screen), 'title');
    await game.start();
    assert.equal(await game.state(() => __game.ending.scene), null, '다시 시작하면 연출이 남지 않는다');
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('hud')).opacity), '1');
    assert.deepEqual(game.errors, []);
  });
}

test('같은 방식으로 게임 오버될 때마다 1, 2, 3번 그림이 차례로 나오고 다시 1번으로 돌아간다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  const { page } = game;
  // 게임을 그 까닭으로 끝내고, 결과 화면까지 가서 그려진 그림의 이름을 본다
  const lose = async (reason) => {
    await game.start();
    await page.evaluate((why) => {
      __game.state.over = { reason: why };
      __game.state.events.push({ type: 'over', reason: why, kind: 0 });
    }, reason);
    await page.waitForFunction(() => __game.screen === 'ending');
    await page.evaluate(() => (__game.ending.age = __game.ending.scene.text)); // 연출은 건너뛴다
    await page.waitForFunction(() => __game.screen === 'result');
    const art = await game.state(() => __game.ending.art);
    await page.click('#result-quit');
    return art;
  };
  const seen = [];
  for (const reason of ['wiped', 'wiped', 'mistakes', 'wiped']) seen.push(await lose(reason));
  assert.deepEqual(seen, ['end_wiped_1', 'end_wiped_2', 'end_fired_1', 'end_wiped_3'], '두 엔딩은 따로 센다');
  await page.reload();
  await page.waitForFunction(() => globalThis.__game);
  assert.deepEqual([await lose('wiped'), await lose('mistakes')], ['end_wiped_1', 'end_fired_2'], '게임을 껐다 켜도 이어지고, 3번 다음은 다시 1번');
  assert.deepEqual(game.errors, []);
});
