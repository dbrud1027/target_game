import assert from 'node:assert/strict';
import test from 'node:test';
import { openGame } from './helpers.mjs';

// 실제로 스피커로 나가는 소리의 크기를 잰다
const listen = (page) => page.evaluate(async () => {
  const { sound } = __game;
  const meter = new AnalyserNode(sound.ctx, { fftSize: 2048 });
  sound.master.connect(meter);
  const data = new Float32Array(2048);
  let loudest = 0;
  for (let i = 0; i < 25; i++) {
    await new Promise((r) => setTimeout(r, 40));
    meter.getFloatTimeDomainData(data);
    loudest = Math.max(loudest, ...data.map(Math.abs));
  }
  sound.master.disconnect(meter);
  return loudest;
});

test('처음 누른 순간부터 소리가 나고, 음소거하면 조용하고, 다른 창으로 가면 멈춘다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  const { page } = game;
  await page.waitForFunction(() => __game.sound.ready, null, { timeout: 60000 });
  assert.equal(await game.state(() => __game.sound.ctx), null, '누르기 전에는 소리를 낼 수 없다');
  await page.click('#option');
  await page.waitForFunction(() => __game.sound.ctx.state === 'running');
  await page.click('#opt-close');
  await page.waitForTimeout(1500);
  assert.ok((await listen(page)) > 0.01, '타이틀에서 음악과 사무실 소리가 들린다');
  await page.keyboard.press('m');
  await page.waitForTimeout(200);
  assert.ok((await listen(page)) < 0.001, '음소거');
  await page.keyboard.press('m');
  await game.start();
  assert.ok((await listen(page)) > 0.01, '게임 중에도 들린다');
  await game.state(() => dispatchEvent(new Event('blur')));
  await page.waitForFunction(() => __game.sound.ctx.state === 'suspended' && __game.screen === 'pause');
  await game.state(() => dispatchEvent(new Event('focus')));
  await page.waitForFunction(() => __game.sound.ctx.state === 'running');
  assert.deepEqual(game.errors, []);
});

test('3D 소리: 층을 옮기면 울리던 소리의 크기와 선명함이 따라 바뀌고, 난 자리가 좌우로 갈린다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  const { page } = game;
  await page.waitForFunction(() => __game.sound.ready, null, { timeout: 60000 });
  await game.start();
  await page.mouse.move(960, 540);
  await game.state(() => {
    const { sound } = __game;
    globalThis.low = sound.spot(40, 0, { held: true });
    globalThis.high = sound.spot(500, 2, { held: true });
  });
  const read = () => game.state(() => [low, high].map((s) => ({ gain: s.level.gain.value, cutoff: s.wall.frequency.value, pan: s.side.pan.value })));
  const move = async (notches, floor) => {
    for (let i = 0; i < Math.abs(notches); i++) {
      await page.mouse.wheel(0, Math.sign(notches) * 100);
      await page.waitForTimeout(250);
    }
    await page.waitForFunction((f) => __game.camera.position === f, floor);
    await page.waitForTimeout(500);
  };
  await move(1, 0);
  const below = await read();
  await move(-2, 2);
  const above = await read();
  assert.ok(below[0].gain > 0.95 && below[1].gain < 0.25, JSON.stringify(below));
  assert.ok(above[0].gain < 0.25 && above[1].gain > 0.95, JSON.stringify(above));
  assert.ok(below[0].cutoff > below[1].cutoff * 10 && above[1].cutoff > above[0].cutoff * 10, '먼 층의 소리는 먹먹하다');
  assert.ok(above[0].pan < -0.3 && above[1].pan > 0.3, '왼쪽의 소리는 왼쪽에서, 오른쪽의 소리는 오른쪽에서');
  assert.deepEqual(game.errors, []);
});
