// 설치된 크롬(없으면 엣지)을 띄워 실제 휠·클릭으로 게임을 조작한다.
import { chromium } from 'playwright-core';
import { startServer } from '../../scripts/server.mjs';

export async function openGame({ params = '', width = 1920, height = 1080 } = {}) {
  const server = await startServer(0);
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }));
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const origin = `http://localhost:${server.address().port}`;
  await page.goto(`${origin}/?debug=1&seed=11${params}`);
  await page.waitForFunction(() => globalThis.__game);
  return {
    page,
    origin,
    errors,
    camera: () => page.evaluate(() => __game.camera.position),
    settled: () => page.waitForFunction(() => __game.camera.settled),
    state: (fn) => page.evaluate(fn),
    async start() {
      await page.click('#start');
      await page.waitForFunction(() => __game.screen === 'playing');
      // 상황을 직접 만들 수 있게 새 감염을 멈춘다
      await page.evaluate(() => (__game.state.nextInfection = Infinity));
    },
    // 지정한 층의 조건에 맞는 캐릭터를 화면에서 찾아 실제 마우스로 클릭한다
    async clickActor(id) {
      const spot = await page.evaluate((target) => {
        const { state, camera, view } = __game;
        const a = state.actors.find((b) => b.id === target);
        const lane = 14 + a.lane * 4;
        const worldY = a.floor * 180 + lane + 14;
        return {
          x: (a.x + (view.w - 540) / 2) * view.scale,
          y: ((camera.position + 0.5) * 180 + 180 - worldY) * view.scale + view.top,
        };
      }, id);
      await page.mouse.click(spot.x, spot.y);
    },
    async close() {
      await browser.close();
      server.close();
    },
  };
}
