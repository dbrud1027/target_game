// 게임 방법에 넣을 GIF 를 실제 게임을 자동으로 조작해 찍는다. 그림이나 연출이 바뀌면 다시 돌린다.
// 사용법: node art/guide.mjs [transform|floors|shoot ...]  → public/guide/*.gif
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openGame } from '../tests/e2e/helpers.mjs';

const FRAME = 60; // GIF 한 장의 길이(ms)
const root = fileURLToPath(new URL('..', import.meta.url));
const FULL = { x: 0, y: 0, width: 960, height: 540 };
// 가운데 층 한 칸을 가깝게. 주인공이 왼쪽에서 at 도트쯤 되는 자리에 오게 한다
const closeUp = async (page, at) => {
  const x = await page.evaluate(() => __game.locate(target).x);
  return { x: Math.round(Math.min(960 - 75 - 480, Math.max(75, x - at))), y: 135, width: 480, height: 270 };
};

// 층의 직원 가운데 x 에 가장 가까운 사람을 바로 변하기 시작하게 한다
const infect = (page, floor, x, total) =>
  page.evaluate(([f, at, time]) => {
    const near = (a) => Math.abs(a.x - at);
    const a = __game.state.actors.filter((b) => b.floor === f && b.type === 'human').sort((p, q) => near(p) - near(q))[0];
    a.infection = { t: 0, total: time };
    globalThis.target = a.id;
  }, [floor, x, total]);
const hand = (page, frame) => page.evaluate((f) => (document.getElementById('hand').style.backgroundPositionX = `${f * -40}px`), frame);
const wheel = (page, notches) => page.evaluate((n) => __game.camera.wheel(n, performance.now() / 1000), notches);

const SCENES = {
  // 평화롭게 일하던 직원이 떨다가 괴물로 변해 동료를 붙잡는다
  transform: {
    seconds: 7.8,
    async setup(page) {
      await page.evaluate(() => { __game.camera.position = __game.camera.target = 0; });
      await infect(page, 0, 250, 99);
      return closeUp(page, 200);
    },
    steps: { 0.6: (page) => page.evaluate(() => { __game.state.actors.find((a) => a.id === target).infection = { t: 0, total: 2.6 }; }) },
  },
  // 휠을 굴려 한 층씩 오르내리다가, 위쪽이 붉게 번지면 올라가 괴물을 찾는다
  floors: {
    seconds: 7.8,
    hand: { right: 30, bottom: 30 },
    async setup(page) {
      await page.evaluate(() => { __game.camera.position = __game.camera.target = 0; });
      return FULL;
    },
    steps: {
      0.8: async (page) => { await hand(page, 2); await wheel(page, 1); },
      1.2: (page) => hand(page, 0),
      1.9: async (page) => { await hand(page, 2); await wheel(page, 1); },
      2.3: (page) => hand(page, 0),
      2.6: (page) => infect(page, 2, 300, 1.6),
      2.9: async (page) => { await hand(page, 3); await wheel(page, -2); },
      3.4: (page) => hand(page, 0),
      5.2: async (page) => { await hand(page, 2); await wheel(page, 2); },
      5.7: (page) => hand(page, 0),
    },
  },
  // 붙잡힌 직원을 구한다: 몸통 두 발, 머리 두 발
  shoot: {
    seconds: 6.6,
    hand: { right: 0, bottom: 143 },
    playing: true,
    async setup(page) {
      await page.evaluate(() => {
        __game.camera.position = __game.camera.target = 1;
        __game.state.nextInfection = Infinity;
        __game.state.params.attackTime = 9;
      });
      await page.mouse.move(640, 190);
      await infect(page, 1, 230, 0.1);
      await page.clock.runFor(2300);
      await page.evaluate(() => { const m = __game.state.actors.find((a) => a.id === target); m.maxHp = 9; m.hp = 8; });
      const clip = await closeUp(page, 240);
      await page.evaluate((right) => (document.getElementById('hand').style.right = `${right}px`), 960 - clip.x - clip.width + 10);
      return clip;
    },
    aim: [[0.9, 'body'], [2.6, 'head']],
    shots: [1.5, 1.8, 3.2, 3.6],
    steps: {},
  },
};

async function film(name) {
  const scene = SCENES[name];
  const folder = `${root}/.cache/guide/${name}`;
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const game = await openGame({
    width: 960,
    height: 540,
    params: '&windowed=1&seed=3&level=2', // 레벨 1은 층마다 세 명뿐이라 동료가 많은 레벨 2에서 찍는다
    async before(page) {
      await page.addInitScript(() => {
        let n = 7;
        Math.random = () => ((n = (n * 48271) % 2147483647) / 2147483647); // 다시 찍어도 같은 장면
      });
      await page.clock.install({ time: 0 });
    },
  });
  const { page } = game;
  await page.clock.pauseAt(60_000); // 여기부터는 찍는 만큼만 시간이 간다
  await page.evaluate(() => (__game.title.shot = { age: 9, chips: [] })); // 타이틀은 건너뛴다
  await page.clock.runFor(100);
  if (scene.playing) await page.evaluate(() => document.getElementById('guide-start').click());
  await page.addStyleTag({ content: '#hud, #screen { visibility: hidden } #hand { position: fixed; z-index: 9; width: 40px; height: 84px; background: url(sprites/mouse.png); }' });
  await page.evaluate((at) => {
    const el = Object.assign(document.createElement('div'), { id: 'hand', hidden: !at });
    if (at) Object.assign(el.style, { right: `${at.right}px`, bottom: `${at.bottom}px` });
    document.body.append(el);
  }, scene.hand ?? null);
  await page.clock.runFor(700);
  const clip = await scene.setup(page);
  await page.clock.runFor(60);

  const steps = Object.entries(scene.steps).map(([at, run]) => ({ at: Number(at), run }));
  const shots = [...(scene.shots ?? [])];
  let pointer = { x: 640, y: 190 };
  let clicked = -1;
  for (let k = 0; k * FRAME < scene.seconds * 1000; k++) {
    const t = (k * FRAME) / 1000;
    while (steps[0]?.at <= t) await steps.shift().run(page);
    const part = scene.aim?.findLast(([at]) => t >= at)?.[1];
    if (part) {
      const goal = await page.evaluate((p) => {
        const m = __game.state.actors.find((a) => a.id === target);
        const { offset } = __game.director;
        const spot = m && __game.locate(m.id, p);
        return spot && { x: spot.x - offset.x * __game.view.scale, y: spot.y - offset.y * __game.view.scale };
      }, part);
      if (goal) pointer = { x: pointer.x + (goal.x - pointer.x) * 0.34, y: pointer.y + (goal.y - pointer.y) * 0.34 };
      await page.mouse.move(pointer.x, pointer.y);
    }
    if (shots[0] <= t) {
      shots.shift();
      clicked = t;
      await page.mouse.down();
      await page.mouse.up();
    }
    if (scene.shots) await hand(page, clicked >= 0 && t - clicked < 0.15 ? 1 : 0);
    await page.clock.runFor(FRAME);
    await page.screenshot({ path: `${folder}/${String(k).padStart(3, '0')}.png`, clip });
  }
  if (game.errors.length > 0) console.log(name, game.errors);
  await game.close();
  const made = spawnSync('python', [`${root}/art/gif.py`, folder, `${root}/public/guide/${name}.gif`, String(FRAME)], { encoding: 'utf8' });
  console.log(name, (made.stdout + made.stderr).trim());
}

mkdirSync(`${root}/public/guide`, { recursive: true });
const names = process.argv.slice(2);
await Promise.all((names.length > 0 ? names : Object.keys(SCENES)).map(film));
