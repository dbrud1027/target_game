import assert from 'node:assert/strict';
import test from 'node:test';
import { openGame } from './helpers.mjs';

test('휠: 한 칸은 한 층, 빠르게 굴리면 여러 층, 멈추면 항상 층 중앙', async (t) => {
  const game = await openGame({ params: '&level=12' });
  t.after(game.close);
  const { page } = game;
  await game.start();
  const top = await game.camera();
  assert.equal(top, 7, '14층 건물의 가운데 층에서 시작');

  for (let i = 1; i <= 3; i++) {
    await page.mouse.wheel(0, 120);
    await page.waitForFunction((from) => __game.camera.position < from, top - i + 1);
    await game.settled();
    assert.equal(await game.camera(), top - i, '띄엄띄엄 굴리면 한 층씩');
  }

  const path = page.evaluate(
    () =>
      new Promise((resolve) => {
        const seen = [];
        const tick = () => {
          seen.push(__game.camera.position);
          if (seen.length > 20 && __game.camera.settled) resolve(seen);
          else requestAnimationFrame(tick);
        };
        tick();
      }),
  );
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -120);
  const seen = await path;
  assert.ok(seen.at(-1) - seen[0] >= 6, `빠르게 굴려 ${seen[0]} → ${seen.at(-1)}`);
  assert.ok(new Set(seen.map((p) => p.toFixed(2))).size > 8, '중간 위치를 거치며 부드럽게 지나간다');
  assert.ok(Number.isInteger(seen.at(-1)));

  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, i % 5 === 0 ? -120 : 37 * (i % 4));
  await game.settled();
  assert.ok(Number.isInteger(await game.camera()));
  assert.deepEqual(game.errors, []);
});

test('어떤 PC 화면 비율이든 화면을 꽉 채우고, 한 층이 중앙·위아래 층은 절반만 보인다', async (t) => {
  const game = await openGame({ params: '&level=4' });
  t.after(game.close);
  await game.start();
  await game.page.mouse.wheel(0, 120);
  await game.settled();
  for (const [width, height] of [[1920, 1080], [1366, 768], [2560, 1080], [1280, 800]]) {
    await game.page.setViewportSize({ width, height });
    const m = await game.page.evaluate(async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const { view, camera } = __game;
      const box = document.getElementById('stage').getBoundingClientRect();
      const y = (world) => ((camera.position + 0.5) * 180 + 180 - world) * view.scale + view.top;
      const f = camera.position;
      return { box: [box.x, box.y, box.width, box.height], top: y((f + 1) * 180), bottom: y(f * 180), scroll: document.documentElement.scrollHeight };
    });
    assert.deepEqual(m.box, [0, 0, width, height]);
    assert.ok(m.scroll <= height, '페이지 스크롤이 생기지 않는다');
    assert.ok(Math.abs(m.top - height / 4) < 0.5 && Math.abs(m.bottom - (height * 3) / 4) < 0.5, `${width}x${height}: ${m.top}, ${m.bottom}`);
  }
});
