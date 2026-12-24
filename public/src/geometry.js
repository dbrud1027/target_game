// 캐릭터 크기와 피격 범위. 그리기와 명중 판정이 모두 이 값을 쓰므로 "보이는 곳 = 맞는 곳"이다.
// 월드 좌표: x 는 건물 왼쪽 끝이 0, y 는 1층 바닥이 0이고 위로 갈수록 커진다.
import { FLOOR } from './config.js';

export const BODY = {
  human: { w: 13, h: 24, headW: 11, headH: 11 },
  monster: { w: 21, h: 32, headW: 17, headH: 13 },
};

const LANE_GAP = 4;

export function footY(a) {
  const lane = a.lane * LANE_GAP;
  if (a.climb) {
    const { from, to, p } = a.climb;
    return (from + (to - from) * p) * FLOOR.h + FLOOR.base + lane;
  }
  return a.floor * FLOOR.h + FLOOR.base + lane;
}

export function actorRects(a) {
  const b = BODY[a.type];
  const x = a.x + a.shake;
  const y = footY(a);
  return [
    { x: x - b.w / 2, y, w: b.w, h: b.h },
    { x: x - b.headW / 2, y: y + b.h, w: b.headW, h: b.headH },
  ];
}

// 뒤에서 앞 순서. 괴물은 항상 사람보다 앞에 그려지므로 겹치면 괴물이 먼저 맞는다.
export function drawOrder(actors) {
  return [...actors].sort(
    (a, b) => (a.type === 'monster') - (b.type === 'monster') || b.lane - a.lane || a.id - b.id,
  );
}

export function actorAt(actors, x, y) {
  const inside = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  return drawOrder(actors).reverse().find((a) => actorRects(a).some(inside)) ?? null;
}

export function shutterCovers(floors, x, y) {
  const floor = floors[Math.floor(y / FLOOR.h)];
  if (!floor || x < 0 || x > FLOOR.w || floor.cover === 0) return false;
  const local = y - floor.index * FLOOR.h;
  return local >= FLOOR.h * (1 - floor.cover);
}
