import { TICK } from '../../public/src/config.js';
import { partCenter } from '../../public/src/geometry.js';
import { createGame, shoot, step } from '../../public/src/sim.js';

// 새 감염이 일어나지 않는 판. 상황을 직접 만들어 규칙만 확인할 때 쓴다.
export function quietGame(level = 1, seed = 1) {
  const s = createGame({ level, seed });
  s.nextInfection = Infinity;
  return s;
}

export function advance(s, seconds, each) {
  for (let t = 0; t < seconds && !s.over; t += TICK) {
    step(s, TICK);
    each?.(s);
  }
}

export function until(s, condition, limit = 60) {
  for (let t = 0; t < limit && !s.over; t += TICK) {
    if (condition()) return true;
    step(s, TICK);
  }
  return condition();
}

export const humansOn = (s, floor) => s.actors.filter((a) => a.type === 'human' && a.floor === floor);
export const monsters = (s) => s.actors.filter((a) => a.type === 'monster');

// 실제 감염 과정을 거쳐 괴물로 만든다. 체력을 정해 두면 규칙 확인이 운에 좌우되지 않는다.
export function turn(s, human, hp = 1) {
  human.infection = { t: 0, total: 0.001 };
  step(s, TICK);
  if (human.type !== 'monster') throw new Error('변하지 않음');
  Object.assign(human, { hp, maxHp: hp, grow: 1 });
  return human;
}

// 층에서 지정한 수만 남기고 조용히 없앤다(사건을 일으키지 않음).
export function keepOnly(s, floor, count) {
  const keep = humansOn(s, floor).slice(0, count);
  s.actors = s.actors.filter((a) => a.floor !== floor || a.type !== 'human' || keep.includes(a));
  for (const a of keep) a.partner = null;
  return keep;
}

// 괴물은 앞에 선 직원에게 가리지 않는 머리를 기본으로 겨눈다.
export function aimAt(s, a, part = a.type === 'monster' ? 'head' : 'body') {
  const { x, y } = partCenter(a, part);
  return shoot(s, x, y);
}
