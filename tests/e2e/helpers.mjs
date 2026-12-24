// 설치된 크롬(없으면 엣지)을 띄워 실제 휠·클릭으로 게임을 조작한다.
import { chromium } from 'playwright-core';
import { startServer } from '../../scripts/server.mjs';

export async function openGame({ params = '', width = 1920, height = 1080, before, args = [] } = {}) {
  const server = await startServer(0);
  const browser = await chromium.launch({ channel: 'chrome', args }).catch(() => chromium.launch({ channel: 'msedge', args }));
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const origin = `http://127.0.0.1:${server.address().port}`;
  await before?.(page);
  await page.goto(`${origin}/?debug=1${params}${params.includes('seed=') ? '' : '&seed=11'}`);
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
      await page.click('#guide-start'); // START 를 쏘면 나오는 게임 방법에서 바로 시작한다
      await page.waitForFunction(() => __game.screen === 'playing');
      // 상황을 직접 만들 수 있게 새 감염을 멈춘다
      await page.evaluate(() => (__game.state.nextInfection = Infinity));
      await page.waitForTimeout(400); // 시작 직후에는 클릭이 잠겨 있다
    },
    // 캐릭터가 지금 화면에 보이는 자리를 실제 마우스로 클릭한다
    async clickActor(id, part) {
      const spot = await page.evaluate(([target, where]) => __game.locate(target, where), [id, part]);
      await page.mouse.click(spot.x, spot.y);
    },
    async close() {
      await browser.close();
      server.close();
    },
  };
}

// 실제로 스피커로 나가는 소리의 크기를 잰다
export const listen = (page) => page.evaluate(async () => {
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

// 울린 소리의 이름을 적어 둔다
export const record = (page) => page.evaluate(() => {
  const { sound } = __game;
  const { play } = sound;
  globalThis.heard = [];
  sound.play = function (name, ...rest) {
    const voice = play.call(this, name, ...rest);
    if (voice) heard.push(name);
    return voice;
  };
});
