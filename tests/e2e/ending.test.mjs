import assert from 'node:assert/strict';
import test from 'node:test';
import { openGame } from './helpers.mjs';

const CASES = {
  wiped: { art: 'end_wiped', sounds: ['swoop', 'grab'] },
  mistakes: { art: 'end_fired', sounds: ['gateFall', 'gateSlam'] },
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
    await page.click('#result-quit');
    assert.equal(await game.state(() => __game.screen), 'title');
    await game.start();
    assert.equal(await game.state(() => __game.ending.scene), null, '다시 시작하면 연출이 남지 않는다');
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('hud')).opacity), '1');
    assert.deepEqual(game.errors, []);
  });
}
