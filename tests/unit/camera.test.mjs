import assert from 'node:assert/strict';
import test from 'node:test';
import { FloorCamera, wheelNotches } from '../../public/src/camera.js';
import { FLOOR } from '../../public/src/config.js';
import { fitView, screenToWorld, worldToScreen } from '../../public/src/viewport.js';

const FRAME = 1 / 60;

let clock = 0; // 실제 시계처럼 호출 사이에도 계속 흐른다

function run(camera, inputs, seconds = 3) {
  const queue = [...inputs];
  const start = (clock += 1);
  const path = [];
  for (let t = 0; t < seconds; t += FRAME) {
    while (queue.length > 0 && queue[0].at <= t) camera.wheel(queue.shift().notches, start + t);
    camera.update(FRAME);
    path.push(camera.position);
  }
  clock += seconds;
  return path;
}
const notches = (count, gap, size = 1) => Array.from({ length: count }, (_, i) => ({ at: i * gap, notches: size }));

test('띄엄띄엄 굴리면 한 칸에 한 층씩 이동해 층 중앙에서 멈춘다', () => {
  const camera = new FloorCamera(10, 0);
  for (let i = 1; i <= 4; i++) {
    run(camera, [{ at: 0, notches: 1 }], 0.7);
    assert.equal(camera.position, i);
  }
  run(camera, [{ at: 0, notches: -1 }], 0.7);
  assert.equal(camera.position, 3);
});

test('빠르게 굴리면 여러 층을 끊김 없이 지나간다', () => {
  const camera = new FloorCamera(20, 0);
  const path = run(camera, notches(8, 0.03));
  assert.ok(camera.position > 8, `가속되어 ${camera.position}층 이동`);
  for (let i = 1; i < path.length; i++) assert.ok(path[i] >= path[i - 1] - 1e-9, '되돌아가거나 튕기지 않는다');
  const steps = path.slice(1).map((p, i) => p - path[i]);
  assert.ok(Math.max(...steps) < 1, '한 프레임에 한 층 이상 건너뛰지 않는다');
});

test('어떻게 굴려도 항상 정수 층에서 멈추고 건물 밖으로 나가지 않는다', () => {
  let seed = 1;
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let round = 0; round < 300; round++) {
    const floors = 3 + Math.floor(rand() * 15);
    const camera = new FloorCamera(floors, Math.floor(rand() * floors));
    let at = 0;
    const inputs = Array.from({ length: 12 }, () => ({ at: (at += rand() * 0.2), notches: (rand() - 0.5) * 4 }));
    const path = run(camera, inputs, at + 2);
    assert.ok(Number.isInteger(camera.position) && camera.settled);
    assert.ok(path.every((p) => p > -0.2 && p < floors - 0.8));
  }
});

test('정밀 휠은 조각을 모아 한 칸이 되면 한 층 이동한다', () => {
  const camera = new FloorCamera(10, 0);
  run(camera, notches(8, 0.02, 1 / 8));
  assert.equal(camera.position, 1);
});

test('브라우저 확대 비율이 달라도 한 칸은 한 층, 빠르게 굴린 칸수도 그대로', () => {
  for (const zoom of [0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 2, 3, 5]) {
    const size = wheelNotches({ wheelDeltaY: Math.round(120 / zoom), deltaMode: 0 });
    const camera = new FloorCamera(30, 0);
    for (let i = 1; i <= 4; i++) {
      run(camera, [{ at: 0, notches: size }], 0.8);
      assert.equal(camera.position, i, `확대 ${zoom * 100}%`);
    }
    run(camera, notches(3, 0.1, size));
    assert.equal(camera.position, 7, `확대 ${zoom * 100}% 연속 3칸`);
  }
});

test('화면 배율이 달라도 휠 한 칸은 한 칸이다', () => {
  assert.equal(wheelNotches({ wheelDeltaY: -120, deltaY: 66.7, deltaMode: 0 }), -1);
  assert.equal(wheelNotches({ wheelDeltaY: 120, deltaY: -100, deltaMode: 0 }), 1);
  assert.equal(wheelNotches({ deltaY: 3, deltaMode: 1 }), -1);
});

test('멈춘 화면은 한 층이 중앙에, 위아래 층이 정확히 절반씩 보인다', () => {
  for (const [w, h] of [[1920, 1080], [2560, 1440], [1366, 768], [1920, 1200], [3440, 1440], [1024, 768]]) {
    const view = fitView(w, h);
    const used = h - view.top * 2;
    const top = worldToScreen(view, 4, 0, 5 * FLOOR.h).py - view.top;
    const bottom = worldToScreen(view, 4, 0, 4 * FLOOR.h).py - view.top;
    assert.ok(Math.abs(top - used / 4) < 1e-6 && Math.abs(bottom - (used * 3) / 4) < 1e-6);
    if (w / h >= 1.55) assert.equal(view.top, 0, `${w}x${h} 는 여백 없이 꽉 찬다`);
    const back = screenToWorld(view, 4, ...Object.values(worldToScreen(view, 4, 123, 800)));
    assert.ok(Math.abs(back.x - 123) < 1e-6 && Math.abs(back.y - 800) < 1e-6);
  }
});
