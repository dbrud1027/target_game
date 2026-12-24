import assert from 'node:assert/strict';
import test from 'node:test';
import { listen, openGame, record } from './helpers.mjs';

// 음악만 나가는 곳의 크기를 잰다
const musicLevel = (page) => page.evaluate(async () => {
  const { music } = __game.sound;
  const meter = new AnalyserNode(music.ctx, { fftSize: 4096 });
  music.out.connect(meter);
  const data = new Float32Array(4096);
  let loudest = 0;
  for (let i = 0; i < 12; i++) {
    await new Promise((r) => setTimeout(r, 60));
    meter.getFloatTimeDomainData(data);
    loudest = Math.max(loudest, ...data.map(Math.abs));
  }
  music.out.disconnect(meter);
  return loudest;
});

// 막힌 창에서는 누르기 전에 소리가 나지 않는 것은 sound.test.mjs 의 첫 테스트가 확인한다
test('소리가 허용된 창(exe)에서는 아무것도 누르지 않아도 타이틀 음악이 나온다', async (t) => {
  const game = await openGame({ args: ['--autoplay-policy=no-user-gesture-required'] });
  t.after(game.close);
  const { page } = game;
  await page.waitForFunction(() => __game.sound.ready && __game.sound.ctx?.state === 'running', null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  assert.ok((await musicLevel(page)) > 0.01, '타이틀 음악');
  assert.deepEqual(game.errors, []);
});

test('START 를 누르면 음악과 사무실 소리가 끊기고 총성만 남으며, 게임 방법 화면이 다 밝아진 뒤 음악이 시작된다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  const { page } = game;
  await page.waitForFunction(() => __game.sound.ready, null, { timeout: 60000 });
  await page.mouse.move(400, 300);
  await page.keyboard.press('Shift');
  await page.waitForFunction(() => __game.sound.spots.size > 0);
  await page.waitForTimeout(1500);
  assert.equal(await game.state(() => __game.sound.music.piece), 'waltz');
  assert.ok((await musicLevel(page)) > 0.01, '타이틀 음악');
  await record(page);
  await page.evaluate(() => {
    const { sound } = __game;
    const meter = new AnalyserNode(sound.ctx, { fftSize: 2048 });
    sound.music.out.connect(meter);
    const data = new Float32Array(2048);
    globalThis.trail = [];
    const watch = () => {
      if (__game.title.shot) {
        meter.getFloatTimeDomainData(data);
        trail.push({ age: performance.now(), screen: __game.screen, curtain: __game.curtain, piece: sound.music.piece, level: Math.max(...data.map(Math.abs)), world: sound.world.gain.value, heard: heard.length });
      }
      if (sound.music.piece !== 'night') requestAnimationFrame(watch);
    };
    heard.length = 0;
    watch();
  });
  await page.click('#start');
  await page.waitForFunction(() => __game.sound.music.piece === 'night');
  const { trail, heard } = await game.state(() => ({ trail, heard: heard.slice(0, trail.at(-2).heard) }));
  const quiet = trail.filter((f) => f.piece === null);
  const settled = quiet.filter((f) => f.age - quiet[0].age > 350);
  assert.ok(settled.length > 5);
  assert.ok(Math.max(...settled.map((f) => f.level)) < 0.001, '총성 뒤에는 음악의 여운도 남지 않는다');
  assert.ok(quiet.some((f) => f.screen === 'guide' && f.curtain > 0), '화면이 밝아지는 동안에도 조용하다');
  assert.ok(quiet.filter((f) => f.screen === 'guide').at(-1).world < 0.02, '사무실 소리도 들리지 않는다');
  const shot = heard.findIndex((n) => n.startsWith('shot'));
  assert.ok(shot >= 0);
  assert.deepEqual(heard.slice(shot + 1), [], '총성 말고는 아무 소리도 새로 나지 않는다');
  assert.ok((await game.state(() => __game.curtain)) <= 0, '다 밝아진 뒤에 음악이 시작된다');
  await page.waitForTimeout(1200);
  assert.ok((await musicLevel(page)) > 0.005, '게임 방법의 음악');
  assert.deepEqual(game.errors, []);
});

test('엔딩에는 음악이 없고 그 그림의 비와 바람 소리만 나며, 타이틀로 돌아가면 멎고 타이틀 음악이 나온다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  const { page } = game;
  await page.waitForFunction(() => __game.sound.ready, null, { timeout: 60000 });
  await game.start();
  assert.equal(await game.state(() => __game.sound.music.piece), 'night');
  await game.state(() => {
    __game.state.over = { reason: 'mistakes' };
    __game.state.events.push({ type: 'over', reason: 'mistakes', kind: 0 });
  });
  await page.waitForFunction(() => __game.screen === 'result');
  await page.waitForTimeout(1500);
  const now = await game.state(() => [__game.ending.art, __game.sound.aftermath.art, __game.sound.music.piece, __game.sound.spots.size]);
  assert.deepEqual(now, ['end_fired_1', 'end_fired_1', null, 0]);
  assert.ok((await musicLevel(page)) < 0.0005, '음악이 없다');
  assert.ok((await listen(page)) > 0.01, '비가 내린다');
  await page.click('#result-quit');
  await page.waitForTimeout(1800);
  assert.deepEqual(await game.state(() => [__game.sound.aftermath.art, __game.sound.music.piece]), [null, 'waltz']);
  assert.ok((await game.state(() => __game.sound.aftermath.out.gain.value)) < 0.001, '빗소리가 멎었다');
  assert.ok((await musicLevel(page)) > 0.01, '타이틀 음악이 다시 나온다');
  assert.deepEqual(game.errors, []);
});
