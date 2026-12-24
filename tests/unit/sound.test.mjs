import assert from 'node:assert/strict';
import test from 'node:test';
import { SCENERY } from '../../public/src/aftermath.js';
import { hearing } from '../../public/src/audio.js';
import { ROOMS } from '../../public/src/config.js';
import { RATE, RECIPES, build } from '../../public/src/synth.js';

const loud = (data, from = 0, to = data.length / RATE) => {
  const part = data.slice(Math.round(from * RATE), Math.round(to * RATE));
  return Math.sqrt(part.reduce((sum, v) => sum + v * v, 0) / part.length);
};
const endless = (name) => name.startsWith('tone_') || ['rain', 'air', 'downpour'].includes(name);
const made = Object.fromEntries(Object.keys(RECIPES).map((name) => [name, build(name)]));

test('만든 소리는 모두 들리고, 찢어지지 않고, 끝이 뚝 끊기지 않는다', () => {
  for (const [name, channels] of Object.entries(made)) {
    for (const data of channels) {
      assert.ok(data.every(Number.isFinite), name);
      assert.ok(data.every((v) => Math.abs(v) <= 1), `${name}: 최대 크기를 넘는다`);
      assert.ok(loud(data) > 0.002, `${name}: 들리지 않는다`);
      if (!endless(name)) assert.ok(Math.abs(data.at(-1)) < 0.001, `${name}: 끝이 끊긴다`);
    }
  }
  for (const { id } of ROOMS) assert.ok(made[`tone_${id}`], `${id} 의 공기 소리가 있다`);
});

test('되풀이되는 소리는 끝과 처음이 매끄럽게 이어진다', () => {
  for (const [name, [data]] of Object.entries(made)) {
    if (!endless(name)) continue;
    let step = 0;
    for (let i = 1; i < data.length; i++) step = Math.max(step, Math.abs(data[i] - data[i - 1]));
    assert.ok(Math.abs(data[0] - data.at(-1)) <= step, name);
  }
});

test('엔딩 일러스트 여섯 장마다 서로 다른 소리가 있고, 쓰는 소리는 모두 만들어져 있다', () => {
  assert.deepEqual(Object.keys(SCENERY).sort(), ['fired', 'wiped'].flatMap((end) => [1, 2, 3].map((n) => `end_${end}_${n}`)));
  const used = Object.values(SCENERY).map(({ beds = [], now }) => [...beds.map(([name]) => name), ...now.flatMap(([names]) => names)]);
  for (const name of used.flat()) assert.ok(made[name], name);
  assert.equal(new Set(used.map(String)).size, 6);
});

test('총성은 시작하자마자 가장 크고, 건물에 부딪힌 여운이 길게 남는다', () => {
  for (const name of ['shot1', 'shot2', 'shot3']) {
    assert.equal(made[name].length, 2, '좌우가 다른 소리');
    for (const data of made[name]) {
      const peak = data.reduce((best, v, i) => (Math.abs(v) > Math.abs(data[best]) ? i : best), 0);
      assert.ok(peak / RATE < 0.003, `${name}: ${peak / RATE}초에 가장 크다`);
      assert.ok(loud(data, 0, 0.05) > loud(data, 0.1, 0.2) * 3, '첫 순간이 뒤보다 훨씬 크다');
      assert.ok(loud(data, 0.4, 0.6) > 0.004, '반 초 뒤에도 여운이 들린다');
    }
  }
});

test('보고 있는 층의 소리가 가장 크고 또렷하며, 바로 위아래 층까지만 들린다', () => {
  assert.equal(hearing(0).gain, 1);
  let last = hearing(0);
  for (let d = 0.1; d < 1.7; d += 0.1) {
    const now = hearing(d);
    assert.ok(now.gain < last.gain && now.cutoff <= last.cutoff, `${d.toFixed(1)}층`);
    assert.deepEqual(now, hearing(-d), '위아래가 같다');
    last = now;
  }
  assert.ok(hearing(1).gain > 0.3 && hearing(1).gain < 0.5 && hearing(1).cutoff < 4000);
  for (const d of [2, 3, 8]) assert.equal(hearing(d).gain, 0, `${d}층 떨어지면 들리지 않는다`);
});

// 약 500Hz 아래의 낮은 소리가 차지하는 비율
const lowShare = (data) => {
  let low = 0;
  return loud(data.map((v) => (low += (v - low) * (1 - Math.exp((-2 * Math.PI * 500) / RATE))))) / loud(data);
};

test('키보드는 가볍고 짧게 끊기고, 버튼은 그와 뚜렷이 다른 낮은 음이다', () => {
  for (const name of ['hover', 'press']) assert.ok(lowShare(made[name][0]) > 0.7, name);
  for (const name of ['key1', 'key2', 'key3', 'key4', 'key5', 'space']) {
    const [data] = made[name];
    assert.ok(lowShare(data) < 0.35, name);
    assert.ok(loud(data, 0.02, 0.04) < loud(data, 0, 0.01) * 0.1, `${name}: 0.02초 뒤에는 거의 그친다`);
  }
});
