// 캐릭터 크기와 피격 범위. 그리기와 명중 판정이 모두 이 값을 쓰므로 "보이는 곳 = 맞는 곳"이다.
// 월드 좌표: x 는 건물 왼쪽 끝이 0, y 는 1층 바닥이 0이고 위로 갈수록 커진다.
import { FLOOR } from './config.js';

// 그림 한 장의 크기. 괴물은 천장(바닥에서 약 150)까지 닿는다.
export const BODY = { human: { w: 13, h: 35 }, monster: { w: 84, h: 146 } };
const LANE_GAP = 4;

// 발밑 가운데를 (0, 0) 으로 하고 오른쪽을 볼 때의 신체 부위. x 는 가운데, y 는 아래쪽 끝.
const HUMAN_PARTS = [
  { part: 'body', x: 0, y: 0, w: 13, h: 24 },
  { part: 'head', x: 0, y: 24, w: 11, h: 11 },
];

function monsterParts(a) {
  // 계단은 좁아서 두 팔을 위로 뻗고 기어오른다
  const climbing = Boolean(a.climb);
  const back = climbing ? { x: -17, y: 92, w: 14, h: 50 } : { x: -31, y: 38, w: 14, h: 68 };
  const arm = climbing
    ? { x: 17, y: 84, w: 14, h: 50 }
    : a.state === 'attack' ? { x: 42, y: 40, w: 44, h: 17 } : a.state === 'charge' ? { x: 31, y: 92, w: 15, h: 52 } : { x: 31, y: 34, w: 15, h: 72 };
  return [
    { part: 'arm', ...back },
    { part: 'leg', x: -14, y: 0, w: 17, h: 42 },
    { part: 'leg', x: 13, y: 0, w: 17, h: 42 },
    { part: 'body', x: 0, y: 38, w: 50, h: 74 },
    { part: 'arm', ...arm },
    { part: 'head', x: 6 + a.sway, y: 108 + a.bob, w: 36, h: 34 },
  ];
}

// 지금 자세의 신체 부위. 뒤에서 앞 순서
export function bodyParts(a) {
  if (a.type === 'human') return HUMAN_PARTS;
  const side = a.dir < 0 ? -1 : 1;
  return monsterParts(a).map((p) => ({ part: p.part, x: p.x * side * a.grow, y: p.y * a.grow, w: p.w * a.grow, h: p.h * a.grow }));
}

export function footY(a) {
  const base = FLOOR.base + a.lane * LANE_GAP + (a.lift ?? 0);
  if (!a.climb) return a.floor * FLOOR.h + base;
  const { from, to, p } = a.climb;
  return (from + (to - from) * p) * FLOOR.h + base;
}

// 특정 부위의 가운데 월드 좌표
export function partCenter(a, part) {
  const p = bodyParts(a).find((q) => q.part === part);
  return { x: a.x + a.shake + p.x, y: footY(a) + p.y + p.h / 2 };
}

// 뒤에서 앞 순서. 사람은 항상 괴물 앞에 있으므로, 괴물 몸통을 쏘다 앞을 지나는 직원을 맞힐 수 있다.
export function drawOrder(actors) {
  return [...actors].sort(
    (a, b) => (a.type === 'human') - (b.type === 'human') || b.lane - a.lane || a.id - b.id,
  );
}

// 그 자리에서 가장 앞에 보이는 캐릭터와 부위
export function hitAt(actors, x, y) {
  for (const a of drawOrder(actors).reverse()) {
    const dx = x - a.x - a.shake;
    const dy = y - footY(a);
    const hit = bodyParts(a).findLast((p) => Math.abs(dx - p.x) <= p.w / 2 && dy >= p.y && dy <= p.y + p.h);
    if (hit) return { actor: a, part: hit.part };
  }
  return null;
}

export function shutterCovers(floors, x, y) {
  const floor = floors[Math.floor(y / FLOOR.h)];
  if (!floor || x < 0 || x > FLOOR.w || floor.cover === 0) return false;
  const local = y - floor.index * FLOOR.h;
  return local >= FLOOR.h * (1 - floor.cover);
}
