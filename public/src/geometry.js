// 캐릭터의 자세와 피격 범위. 그리기와 명중 판정이 모두 같은 자세(pose)와 그림의 윤곽(hitmasks.js)을 쓰므로 "보이는 곳 = 맞는 곳"이다.
// 월드 좌표: x 는 건물 왼쪽 끝이 0, y 는 1층 바닥이 0이고 위로 갈수록 커진다. 그림 좌표는 도트이고 발밑 가운데가 (0, 0).
import { DOT, FLOOR, ROOMS } from './config.js';
import { HITS } from './hitmasks.js';

const DESKS = new Set(['office', 'meeting', 'archive']); // 앉으면 타자를 치는 방
const LANE_GAP = 2; // 앞줄에 선 사람일수록 화면 아래쪽에 그린다
const cycle = (a, fps, frames) => frames[Math.floor(a.clock * fps) % frames.length];

// 직원이 앉아 있는 자리 [x, 바라보는 쪽]. 서 있으면 undefined
export function seatOf(a) {
  if (a.type !== 'human' || (a.state !== 'work' && a.state !== 'talk')) return undefined;
  if (a.infection && a.infection.t / a.infection.total >= 0.5) return undefined; // 증상이 심해지면 벌떡 일어난다
  return ROOMS[a.floor % ROOMS.length].seats.find(([x]) => x === a.x);
}

function staffFrame(a) {
  if (a.state === 'grabbed') return cycle(a, 7, ['grab1', 'grab2']);
  const sick = a.infection ? a.infection.t / a.infection.total : 0;
  if (sick >= 0.8) return cycle(a, 10, ['transform', 'convulse', 'transform']);
  if (sick >= 0.5) return cycle(a, 7, ['convulse', 'sick']);
  const seat = seatOf(a);
  if (sick > 0 && a.shake !== 0) return seat ? 'sitsick' : 'sick'; // 초반에는 움찔할 때만 드러난다
  if (seat) {
    if (a.state === 'talk') return 'rest';
    // 책상 앞에서는 타자를 치다 가끔 쉬고, 소파와 스툴에서는 쉬거나 휴대폰을 본다
    const desk = DESKS.has(ROOMS[a.floor % ROOMS.length].id);
    const pause = cycle(a, 0.3, desk ? [0, 0, 0, 1] : [1, 2, 2]);
    return pause === 0 ? cycle(a, 5, ['type1', 'type2']) : pause === 1 ? 'rest' : 'phone';
  }
  switch (a.state) {
    case 'flee': return a.still ? 'freeze' : cycle(a, 9, ['run1', 'run2']);
    case 'walk': return cycle(a, 6, ['walk1', 'idle', 'walk2', 'idle']);
    case 'talk': return cycle(a, 1.6, ['talk', 'idle']);
    default: return cycle(a, 0.4, [0, 0, 0, 1]) ? 'idle' : cycle(a, 5, ['work1', 'work2']);
  }
}

function monsterFrame(a) {
  if (a.climb) return 'climb';
  if (a.state === 'charge') return 'charge';
  if (a.flinch > 0 || a.state === 'doomed') return 'hurt';
  if (a.state === 'attack') return 'attack';
  return cycle(a, a.state === 'rest' ? 1.5 : 3.2, ['move1', 'move2']);
}

// 지금 보이는 그림: 시트, 자세, 방향(1 오른쪽, -1 왼쪽), 크기 배율
export function pose(a) {
  const seat = seatOf(a);
  const side = (seat ? seat[1] : a.dir) < 0 ? -1 : 1;
  if (a.type === 'human') return { sheet: 'staff', frame: `${a.look}_${staffFrame(a)}`, side, size: 1 };
  return { sheet: `m_${ROOMS[a.kind].id}`, frame: monsterFrame(a), side, size: a.grow };
}

export function footY(a) {
  const lane = seatOf(a) ? 2 : a.lane; // 의자는 배경에 붙어 있으므로 앉으면 맨 뒷줄에 맞춘다
  const base = FLOOR.base + (lane - 2) * LANE_GAP + (a.lift ?? 0) + (a.bob ?? 0);
  if (!a.climb) return a.floor * FLOOR.h + base;
  const { from, to, p } = a.climb;
  return (from + (to - from) * p) * FLOOR.h + base;
}

// 특정 부위의 가운데 월드 좌표. 사람은 부위를 나누지 않는다
export function partCenter(a, part) {
  const { sheet, frame, side, size } = pose(a);
  const hit = HITS[sheet][frame];
  const [x, y] = (part === 'head' && hit.headAt) || hit.bodyAt;
  return { x: a.x + a.shake + (x * side * size) / DOT, y: footY(a) + (y * size) / DOT };
}

// 그림이 차지하는 월드 좌표 범위
export function bounds(a) {
  const { sheet, frame, side, size } = pose(a);
  const [x0, , x1, top] = HITS[sheet][frame].box;
  const ends = [x0, x1].map((x) => a.x + a.shake + (x * side * size) / DOT);
  return { left: Math.min(...ends), right: Math.max(...ends), bottom: footY(a), top: footY(a) + (top * size) / DOT };
}

// 뒤에서 앞 순서. 사람은 항상 괴물 앞에 있으므로, 괴물 몸통을 쏘다 앞을 지나는 직원을 맞힐 수 있다.
export function drawOrder(actors) {
  return [...actors].sort(
    (a, b) => (a.type === 'human') - (b.type === 'human') || b.lane - a.lane || a.id - b.id,
  );
}

// 윤곽 글자("aabbccdd.aabb...")를 줄마다 [왼쪽, 오른쪽, ...] 숫자로 풀어 둔다
const outlines = new Map();
function outline(sheet, frame) {
  const key = `${sheet}/${frame}`;
  if (!outlines.has(key)) {
    const rows = HITS[sheet][frame].rows.split('.');
    outlines.set(key, rows.map((row) => (row.match(/../g) ?? []).map((two) => parseInt(two, 36) - 200)));
  }
  return outlines.get(key);
}

// (x, y) 에 맞은 부위. 빗나가면 null
function partAt(a, x, y) {
  const { sheet, frame, side, size } = pose(a);
  const dx = ((x - a.x - a.shake) * side * DOT) / size;
  const up = ((y - footY(a)) * DOT) / size;
  const row = up < 0 ? null : outline(sheet, frame)[Math.floor(up / HITS[sheet].step)];
  if (!row?.some((from, i) => i % 2 === 0 && dx >= from && dx < row[i + 1])) return null;
  const head = HITS[sheet][frame].head;
  return head && dx >= head[0] && dx < head[2] && up >= head[1] && up < head[3] ? 'head' : 'body';
}

// 그 자리에서 가장 앞에 보이는 캐릭터와 부위. 건물 밖으로 나간 부분은 벽에 가려 보이지 않으므로 맞지 않는다
export function hitAt(actors, x, y) {
  if (x < 0 || x > FLOOR.w) return null;
  for (const a of drawOrder(actors).reverse()) {
    const part = partAt(a, x, y);
    if (part) return { actor: a, part };
  }
  return null;
}

export function shutterCovers(floors, x, y) {
  const floor = floors[Math.floor(y / FLOOR.h)];
  if (!floor || x < 0 || x > FLOOR.w || floor.cover === 0) return false;
  const local = y - floor.index * FLOOR.h;
  return local >= FLOOR.h * (1 - floor.cover);
}
