// 게임 규칙. 화면과 시계를 모르며, 같은 레벨·시드·입력이면 항상 같은 결과를 낸다.
import { FLOOR, HUMAN, MONSTER, ROOMS, RULES, SHUTTER, SKILL, TICK, levelParams } from './config.js';
import { footY, hitAt, shutterCovers } from './geometry.js';
import { between, intBetween, pickOne, random } from './rng.js';

// 한 번의 도전. 레벨 1부터 시작해 버틸 때마다 층이 쌓이며 리타이어할 때까지 이어진다.
// tune 은 레벨 → 수치 함수로, 밸런스 실험 때만 바꿔 끼운다.
export function createGame({ level = 1, seed = 1, tune = levelParams } = {}) {
  const s = {
    tune,
    params: tune(level),
    rng: seed | 0,
    phase: 'play', // play | build(새 층이 쌓이는 중)
    buildLeft: 0,
    time: 0, // 이번 레벨에서 버틴 시간
    totalTime: 0,
    nextId: 1,
    nextInfection: 0,
    floors: [],
    actors: [],
    corpses: [],
    shots: 0,
    kills: 0,
    shutterKills: 0,
    mistakes: 0, // 이번 레벨의 오사
    rush: 1, // 괴물 걸음의 배율. 레벨 1에서 멀쩡한 직원이 한 명만 남으면 빨라진다
    over: null, // 리타이어 이유: { reason: 'mistakes' | 'wiped' }
    events: [], // 화면 연출용. 그리는 쪽이 읽고 비운다
  };
  s.nextInfection = s.params.firstInfection;

  while (s.floors.length < s.params.floors) addFloor(s);
  return s;
}

function addFloor(s) {
  const index = s.floors.length;
  const room = index % ROOMS.length;
  s.floors.push({
    index,
    room,
    status: 'open', // open → closing → closed → opening → open
    cover: 0, // 셔터가 가린 비율
    timer: 0,
    devastated: false,
    culprit: null, // 마지막 직원을 죽인 괴물의 id
    lastKiller: null,
  });
  const { seats, spots: standing } = ROOMS[room];
  const spots = [...shuffled(s, seats.map(([x]) => x)), ...shuffled(s, standing)]; // 의자부터 채운다
  const staff = intBetween(s, ...s.params.staff);
  for (let n = 0; n < staff; n++) addHuman(s, index, spots[n]);
}

function shuffled(s, list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function addHuman(s, floor, x, grace = 0) {
  const human = {
    id: s.nextId++,
    type: 'human',
    look: random(s) < 0.5 ? 'man' : 'woman',
    floor,
    x,
    lane: intBetween(s, 0, 2),
    dir: random(s) < 0.5 ? -1 : 1,
    state: 'work', // work | walk | talk | flee | grabbed | convulse
    timer: between(s, HUMAN.workTime) * random(s),
    goal: null,
    partner: null,
    infection: null, // { t, total }
    grace,
    calm: 0,
    bolt: 0, // 구석에서 튀어 나가는 남은 시간(부호는 방향)
    still: false, // 공포로 얼어붙었거나 구석에 몰려 움직이지 못함
    lift: 0, // 괴물에게 들려 올라간 높이
    shake: 0,
    climb: null,
    clock: 0, // 자세가 바뀌는 박자. 사람마다 어긋나게 시작한다
  };
  human.clock = human.id * 0.37;
  s.actors.push(human);
  return human;
}

const emit = (s, type, data = {}) => s.events.push({ type, ...data });
const byId = (s, id) => (id === null ? null : s.actors.find((a) => a.id === id) ?? null);
const isStaff = (a) => a.type === 'human';
const isHealthy = (a) => a.type === 'human' && !a.infection;

export const staffAlive = (s) => s.actors.filter(isStaff).length;
export const monstersAlive = (s) => s.actors.length - staffAlive(s);
export const timeLeft = (s) => Math.max(0, s.params.duration - s.time);

const healthyOn = (s, floor) => s.actors.filter((a) => isHealthy(a) && a.floor === floor);
const isOpen = (s, floor) => s.floors[floor]?.status === 'open';

// ───────────── 진행 ─────────────

export function step(s, dt = TICK) {
  if (s.over) return;
  if (s.phase === 'build') {
    s.buildLeft -= dt;
    if (s.buildLeft <= 0) s.phase = 'play';
  } else {
    s.time += dt;
    s.totalTime += dt;
    updateInfections(s, dt);
  }
  s.rush = s.actors.filter(isHealthy).length === 1 ? s.params.lastRush : 1;
  for (const a of [...s.actors]) {
    if (!s.actors.includes(a)) continue; // 이번 틱에 앞서 죽은 경우
    a.clock += dt;
    if (a.type === 'human') updateHuman(s, a, dt);
    else updateMonster(s, a, dt);
  }
  for (const c of s.corpses) c.age += dt;
  for (const f of s.floors) updateShutter(s, f, dt);
  checkOver(s);
}

function checkOver(s) {
  if (s.over) return;
  if (s.mistakes >= RULES.mistakesToLose) finish(s, 'mistakes');
  else if (staffAlive(s) === 0) finish(s, 'wiped');
  else if (s.time >= s.params.duration) nextLevel(s);
}

function finish(s, reason) {
  s.over = { reason };
  emit(s, 'over', { reason, kind: s.actors.findLast((a) => a.type === 'monster')?.kind ?? 0 });
}

// 버텨 냈다. 남은 괴물은 사라지고, 살아남은 직원은 그대로 이어지며, 새 층이 맨 위에 쌓인다.
function nextLevel(s) {
  for (const m of s.actors.filter((a) => a.type === 'monster')) removeActor(s, m, 'dawn');
  s.corpses = [];
  s.params = s.tune(s.params.level + 1);
  for (const a of s.actors) {
    leaveTalk(s, a);
    Object.assign(a, { infection: null, state: 'work', timer: random(s) * 3, goal: null, shake: 0, lift: 0, bolt: 0 });
  }
  for (const f of s.floors) {
    Object.assign(f, { status: 'open', cover: 0, timer: 0, devastated: false, culprit: null, lastKiller: null });
    const missing = intBetween(s, ...s.params.staff) - s.actors.filter((a) => a.floor === f.index).length;
    for (let i = 0; i < missing; i++) chooseTask(s, addHuman(s, f.index, FLOOR.stairX + i * 14));
  }
  while (s.floors.length < s.params.floors) addFloor(s);
  Object.assign(s, { phase: 'build', buildLeft: RULES.buildTime, time: 0, mistakes: 0, nextInfection: s.params.firstInfection });
  emit(s, 'levelUp', { level: s.params.level, floor: s.floors.length - 1 });
}

// ───────────── 감염 ─────────────

function updateInfections(s, dt) {
  s.nextInfection -= dt;
  if (s.nextInfection > 0) return;
  const [early, late] = s.params.rush;
  const pace = early + (late - early) * Math.min(1, s.time / s.params.duration);
  s.nextInfection += between(s, s.params.infectEvery) * pace;
  const healthy = s.actors.filter(isHealthy);
  // 건물에 남은 마지막 한 명까지 감염시키면 막을 방법이 없으므로 제외한다.
  if (healthy.length <= 1) return;
  const candidates = healthy.filter((a) => a.grace <= 0 && a.state !== 'grabbed');
  if (candidates.length === 0) return;
  const target = pickOne(s, candidates);
  target.infection = { t: 0, total: between(s, s.params.symptomTime) };
  emit(s, 'infected', { id: target.id, floor: target.floor });
}

function transform(s, a) {
  leaveTalk(s, a);
  Object.assign(a, {
    type: 'monster',
    kind: s.floors[a.floor].room, // 변한 층의 시설에 따라 모습이 다르다
    home: a.floor,
    state: 'rest',
    timer: MONSTER.growTime + 0.1,
    grow: 0.3,
    bob: 0, // 떠다니는 괴물이 오르내리는 높이
    flinch: 0,
    lift: 0,
    target: null,
    dest: null,
    infection: null,
    goal: null,
    shake: 0,
    kills: 0,
    maxHp: intBetween(s, s.params.hp[0], s.params.hp[1]),
    cooldown: s.params.skillCooldown ? between(s, s.params.skillCooldown) * 0.5 : Infinity,
    area: null, // 폭주를 모으는 동안 휩쓸 범위 { left, right }
  });
  a.hp = a.maxHp;
  emit(s, 'transform', { id: a.id, floor: a.floor, x: a.x, y: footY(a) });
  checkDevastated(s, a.floor, a.id); // 마지막 직원이 스스로 변했으면 그 괴물이 범인이다
}

// ───────────── 직원 ─────────────

function updateHuman(s, a, dt) {
  if (a.grace > 0) a.grace -= dt;
  if (a.lift > 0 && a.state !== 'grabbed') a.lift = Math.max(0, a.lift - HUMAN.fallSpeed * dt);
  if (a.infection) {
    a.infection.t += dt;
    const progress = a.infection.t / a.infection.total;
    if (progress >= 1) return transform(s, a);
    // 초반에는 가끔 움찔하고, 절반이 지나면 하던 일을 멈추고 계속 떤다.
    const tick = Math.floor(s.time * 24);
    const twitching = progress >= 0.5 || tick % 24 < 7;
    a.shake = twitching ? ((tick + a.id) % 2 ? 1.5 : -1.5) : 0;
    if (progress >= 0.5 && a.state !== 'convulse') {
      leaveTalk(s, a);
      a.state = 'convulse';
      a.goal = null;
    }
  }

  const threat = isHealthy(a) && a.state !== 'grabbed' ? nearestMonster(s, a) : null;
  if (threat) return flee(s, a, threat, dt);

  switch (a.state) {
    case 'flee':
      a.calm -= dt;
      if (a.calm <= 0) chooseTask(s, a);
      break;
    case 'work':
      a.timer -= dt;
      if (a.timer <= 0) chooseTask(s, a);
      break;
    case 'talk':
      a.timer -= dt;
      if (a.timer <= 0) {
        leaveTalk(s, a);
        chooseTask(s, a);
      }
      break;
    case 'walk':
      if (walkTo(a, a.goal.x, HUMAN.speed, dt)) arrive(s, a);
      break;
  }
}

function nearestMonster(s, a) {
  let nearest = null;
  for (const m of s.actors) {
    if (m.type !== 'monster' || m.floor !== a.floor || m.state === 'doomed') continue;
    if (!nearest || Math.abs(m.x - a.x) < Math.abs(nearest.x - a.x)) nearest = m;
  }
  return nearest;
}

// 괴물 반대쪽으로 달아난다. 구석에 몰리면 떨다가 괴물 앞을 가로질러 뛰기도 한다.
function flee(s, a, m, dt) {
  if (a.state !== 'flee') {
    leaveTalk(s, a);
    Object.assign(a, { state: 'flee', goal: null, bolt: 0 });
  }
  a.calm = HUMAN.calmTime;
  a.still = true;
  // 폭주 범위 안에서는 공포로 얼어붙는다. 살리려면 터지기 전에 처치해야 한다.
  if (s.actors.some((b) => b.area && b.floor === a.floor && a.x >= b.area.left && a.x <= b.area.right)) return;
  const away = a.x >= m.x ? 1 : -1;
  const wall = away > 0 ? FLOOR.roomRight : FLOOR.roomLeft;
  if (a.bolt === 0 && Math.abs(wall - a.x) < 6 && random(s) < HUMAN.boltChance * dt) a.bolt = -away * 1.5;
  const direction = a.bolt === 0 ? away : Math.sign(a.bolt);
  if (a.bolt !== 0) {
    const left = Math.abs(a.bolt) - dt;
    a.bolt = left > 0 ? left * direction : 0;
  }
  const x = clampRoom(a.x + direction * HUMAN.fleeSpeed * dt);
  a.still = x === a.x;
  if (!a.still) a.dir = direction;
  a.x = x;
}

// 목표에 닿으면 true
function walkTo(a, x, speed, dt) {
  const gap = x - a.x;
  if (Math.abs(gap) <= speed * dt) {
    a.x = x;
    return true;
  }
  a.dir = gap > 0 ? 1 : -1;
  a.x += a.dir * speed * dt;
  return false;
}

function chooseTask(s, a) {
  const others = s.actors.filter((b) => b !== a && b.type === 'human' && b.floor === a.floor);
  if (random(s) < 0.4) {
    const free = others.filter((b) => b.state === 'work');
    if (free.length > 0) {
      const partner = pickOne(s, free);
      const side = a.x < partner.x ? -1 : 1;
      a.state = 'walk';
      a.goal = { x: clampRoom(partner.x + side * HUMAN.talkGap), talkTo: partner.id };
      return;
    }
  }
  const taken = others.map((b) => (b.state === 'walk' ? b.goal.x : b.x));
  const free = (list) => list.filter((x) => taken.every((t) => Math.abs(t - x) > 10));
  const { seats, spots } = ROOMS[s.floors[a.floor].room];
  const chairs = free(seats.map(([x]) => x));
  const choices = chairs.length > 0 && random(s) < HUMAN.sitChance ? chairs : free(spots);
  a.state = 'walk';
  a.goal = { x: choices.length > 0 ? pickOne(s, choices) : a.x, talkTo: null };
}

const approach = (from, to, most) => from + Math.max(-most, Math.min(most, to - from));
const clampRoom = (x) => Math.min(FLOOR.roomRight, Math.max(FLOOR.roomLeft, x));

function arrive(s, a) {
  const partner = byId(s, a.goal.talkTo);
  a.goal = null;
  if (partner?.type === 'human' && partner.state === 'work' && Math.abs(partner.x - a.x) < HUMAN.talkGap * 2) {
    const timer = between(s, HUMAN.talkTime);
    Object.assign(a, { state: 'talk', partner: partner.id, timer, dir: partner.x > a.x ? 1 : -1 });
    Object.assign(partner, { state: 'talk', partner: a.id, timer, dir: a.x > partner.x ? 1 : -1 });
    return;
  }
  a.state = 'work';
  a.timer = between(s, HUMAN.workTime);
}

// 대화를 끝내고, 상대도 자기 일로 돌려보낸다.
function leaveTalk(s, a) {
  const partner = byId(s, a.partner);
  a.partner = null;
  if (partner?.partner === a.id) {
    partner.partner = null;
    if (partner.state === 'talk') {
      partner.state = 'work';
      partner.timer = 1;
    }
  }
}

// ───────────── 괴물 ─────────────

function updateMonster(s, m, dt) {
  m.cooldown -= dt;
  m.grow = Math.min(1, m.grow + (dt * 0.7) / MONSTER.growTime);
  m.bob = ROOMS[m.kind].monster.flies && !m.climb ? 3 + wave(m.clock * 0.7) * 3 : 0;
  if (m.state !== 'doomed') m.shake = 0;
  if (m.x > FLOOR.monsterRight) m.x = Math.max(FLOOR.monsterRight, m.x - 90 * dt); // 큰 몸이 건물 밖으로 나가지 않게
  if (m.flinch > 0) {
    m.flinch -= dt;
    m.shake = Math.floor(s.time * 40) % 2 ? 2 : -2;
    if (m.state !== 'charge') return; // 맞는 동안은 멈칫한다. 폭주는 처치해야만 끊긴다
  }
  switch (m.state) {
    case 'rest':
      m.timer -= dt;
      if (m.timer <= 0) decide(s, m);
      break;
    case 'hunt':
      hunt(s, m, dt);
      break;
    case 'attack':
      attack(s, m, dt);
      break;
    case 'charge':
      charge(s, m, dt);
      break;
    case 'wander':
      m.timer -= dt;
      if (walkTo(m, m.goal, s.params.monsterSpeed * 0.5, dt)) m.goal = randomRoomX(s);
      if (healthyOn(s, m.floor).length > 0) m.state = 'hunt';
      else if (m.timer <= 0 || (s.rush > 1 && reachableFloors(s, m).some((f) => healthyOn(s, f).length > 0))) travel(s, m); // 마지막 한 명에게는 머뭇거리지 않고 간다
      break;
    case 'toStairs':
      if (walkTo(m, FLOOR.stairX, s.params.monsterSpeed * s.rush, dt)) {
        if (isOpen(s, m.dest)) {
          m.climb = { from: m.floor, to: m.dest, p: 0 };
          m.state = 'climb';
        } else decide(s, m);
      }
      break;
    case 'climb':
      climb(s, m, dt);
      break;
    case 'doomed': // 셔터에 갇혀 터지기를 기다린다
      m.shake = Math.floor(s.time * 30) % 2 ? 1.5 : -1.5;
      break;
  }
}

// -1 과 1 사이를 오가는 삼각파. 1마다 한 번 왕복한다
const wave = (t) => Math.abs((t % 1) * 4 - 2) - 1;

const randomRoomX = (s) => between(s, [FLOOR.roomLeft, FLOOR.monsterRight]);

function decide(s, m) {
  if (healthyOn(s, m.floor).length > 0) {
    m.state = 'hunt';
    return;
  }
  m.state = 'wander';
  m.goal = randomRoomX(s);
  m.timer = between(s, MONSTER.lingerTime);
}

function reachableFloors(s, m) {
  const out = [];
  for (let f = m.home - RULES.monsterRange; f <= m.home + RULES.monsterRange; f++) {
    if (f !== m.floor && s.floors[f]) out.push(f);
  }
  return out;
}

// 먹이가 있는 층을 우선해 한 층씩 이동한다. 셔터로 막힌 층은 지나갈 수 없다.
function travel(s, m) {
  const next = (f) => m.floor + (f > m.floor ? 1 : -1);
  const open = reachableFloors(s, m).filter((f) => isOpen(s, next(f)));
  const withPrey = open.filter((f) => healthyOn(s, f).length > 0);
  if (open.length === 0) return decide(s, m);
  m.dest = next(pickOne(s, withPrey.length > 0 ? withPrey : open));
  m.state = 'toStairs';
}

function hunt(s, m, dt) {
  const prey = healthyOn(s, m.floor);
  if (prey.length === 0) return decide(s, m);
  if (m.cooldown <= 0 && startCharge(s, m, prey)) return;
  let nearest = prey[0];
  for (const p of prey) if (Math.abs(p.x - m.x) < Math.abs(nearest.x - m.x)) nearest = p;
  const gap = nearest.x - m.x;
  if (Math.abs(gap) <= ROOMS[m.kind].monster.reach) {
    m.state = 'attack';
    m.timer = s.params.attackTime;
    m.target = nearest.id;
    m.dir = gap >= 0 ? 1 : -1;
    leaveTalk(s, nearest);
    nearest.state = 'grabbed';
    nearest.goal = null;
    emit(s, 'grab', { floor: m.floor, x: nearest.x, y: footY(nearest) });
    return;
  }
  walkTo(m, nearest.x, s.params.monsterSpeed * s.rush, dt);
}

function attack(s, m, dt) {
  const victim = byId(s, m.target);
  if (!victim || victim.type !== 'human') {
    m.target = null;
    return decide(s, m);
  }
  m.timer -= dt;
  // 팔 길이만큼 물러서며 손끝으로 들어 올린다
  const { reach, grip } = ROOMS[m.kind].monster;
  const slide = MONSTER.dragSpeed * dt;
  const stand = Math.min(FLOOR.monsterRight, Math.max(FLOOR.roomLeft, victim.x - m.dir * reach));
  m.x = approach(m.x, stand, slide);
  victim.x = clampRoom(approach(victim.x, m.x + m.dir * reach, slide));
  victim.lift = approach(victim.lift, grip, MONSTER.liftSpeed * dt);
  if (m.timer > 0) return;
  m.target = null;
  m.kills++;
  m.state = 'rest';
  m.timer = between(s, s.params.restTime);
  s.floors[m.floor].lastKiller = m.id;
  removeActor(s, victim, 'monster');
  checkDevastated(s, m.floor);
  if (healthyOn(s, m.floor).length > 0 && random(s) < MONSTER.leaveChance) travel(s, m);
}

// 자기가 서 있는 곳을 포함하면서 직원이 가장 많이 걸리는 구간을 고른다.
function startCharge(s, m, prey) {
  m.cooldown = between(s, s.params.skillCooldown);
  const width = (FLOOR.roomRight - FLOOR.roomLeft) * SKILL.area;
  const x = clampRoom(m.x); // 계단에서 막 나온 참이어도 범위는 방 안에 잡는다
  const min = Math.max(FLOOR.roomLeft, x - width);
  const max = Math.min(FLOOR.roomRight - width, x);
  let best = null;
  for (let i = 0; i <= 8; i++) {
    const left = min + ((max - min) * i) / 8;
    const victims = prey.filter((p) => p.x >= left && p.x <= left + width).length;
    if (!best || victims > best.victims) best = { left, right: left + width, victims };
  }
  if (best.victims < SKILL.minVictims) return false;
  m.area = { left: best.left, right: best.right };
  m.state = 'charge';
  m.timer = s.params.skillCharge;
  emit(s, 'charge', { id: m.id, floor: m.floor });
  return true;
}

function charge(s, m, dt) {
  m.timer -= dt;
  if (m.timer > 0) return;
  const { left, right } = m.area;
  const victims = healthyOn(s, m.floor).filter((p) => p.x >= left && p.x <= right);
  m.area = null;
  m.state = 'rest';
  m.timer = between(s, s.params.restTime);
  emit(s, 'blast', { id: m.id, floor: m.floor, left, right, victims: victims.length });
  if (victims.length === 0) return;
  m.kills += victims.length;
  s.floors[m.floor].lastKiller = m.id;
  for (const v of victims) removeActor(s, v, 'blast');
  checkDevastated(s, m.floor);
}

function climb(s, m, dt) {
  const c = m.climb;
  // 아직 반을 넘지 않았는데 목적지 셔터가 내려오면 되돌아간다.
  if (c.p < 0.5 && !isOpen(s, c.to)) m.climb = { from: c.to, to: c.from, p: 1 - c.p };
  m.climb.p += (dt * s.rush) / MONSTER.climbTime;
  m.floor = m.climb.p < 0.5 ? m.climb.from : m.climb.to;
  if (m.climb.p >= 1) {
    m.climb = null;
    m.dir = 1; // 방 안쪽을 보며 나온다
    decide(s, m);
  }
}

// ───────────── 죽음과 셔터 ─────────────

function removeActor(s, a, cause) {
  leaveTalk(s, a);
  s.actors = s.actors.filter((b) => b !== a);
  emit(s, 'death', { id: a.id, actor: a.type, infected: Boolean(a.infection), cause, floor: a.floor, x: a.x, y: footY(a) });
  if (a.type === 'human') {
    s.corpses.push({ id: a.id, look: a.look, floor: a.floor, x: a.x, lane: a.lane, dir: a.dir, lift: a.lift, age: 0 });
    for (const m of s.actors) if (m.target === a.id) m.target = null;
  }
}

function killMonster(s, m, cause) {
  const victim = byId(s, m.target);
  removeActor(s, m, cause);
  s.kills++;
  if (cause === 'shutter') s.shutterKills++;
  // 붙잡힌 직원은 다른 괴물이 붙잡고 있지 않으면 풀려난다.
  if (victim?.state === 'grabbed' && !s.actors.some((b) => b.target === victim.id)) {
    victim.state = 'work';
    victim.timer = 1.5;
    emit(s, 'rescue', { floor: victim.floor, x: victim.x, y: footY(victim) });
  }
  for (const f of s.floors) if (f.devastated && f.culprit === m.id) closeShutter(s, f);
}

// culprit 을 주지 않으면(플레이어가 쏴서 비었으면) 그 층에서 마지막으로 직원을 죽인 괴물이 범인이다.
function checkDevastated(s, index, culprit = s.floors[index].lastKiller) {
  const f = s.floors[index];
  if (f.status !== 'open' || f.devastated) return;
  if (s.actors.some((a) => isStaff(a) && a.floor === index)) return;
  f.devastated = true;
  f.culprit = byId(s, culprit)?.id ?? null;
  emit(s, 'devastated', { floor: index, culprit: f.culprit });
  // 책임질 괴물이 이미 없으면(예: 오사로 층이 비었으면) 바로 복구에 들어간다.
  if (f.culprit === null) closeShutter(s, f);
}

function closeShutter(s, f) {
  if (f.status !== 'open') return;
  f.status = 'closing';
  f.timer = 0;
  f.culprit = null;
  for (const m of s.actors) {
    if (m.type === 'monster' && m.floor === f.index) Object.assign(m, { state: 'doomed', area: null });
  }
  emit(s, 'shutterDown', { floor: f.index });
}

function updateShutter(s, f, dt) {
  if (f.status === 'open') return;
  f.timer += dt;
  if (f.status === 'closing') {
    f.cover = Math.min(1, f.timer / SHUTTER.moveTime);
    if (f.cover === 1) {
      f.status = 'closed';
      f.timer = 0;
      const trapped = s.actors.filter((a) => a.type === 'monster' && a.floor === f.index);
      for (const m of trapped) killMonster(s, m, 'shutter');
      s.corpses = s.corpses.filter((c) => c.floor !== f.index);
      emit(s, 'shutterClosed', { floor: f.index, trapped: trapped.length });
    }
  } else if (f.status === 'closed') {
    if (f.timer >= s.params.shutterTime) {
      f.status = 'opening';
      f.timer = 0;
    }
  } else {
    f.cover = Math.max(0, 1 - f.timer / SHUTTER.moveTime);
    if (f.cover === 0) {
      Object.assign(f, { status: 'open', timer: 0, devastated: false, lastKiller: null });
      const count = intBetween(s, SHUTTER.refillMin, SHUTTER.refillMax);
      for (let i = 0; i < count; i++) chooseTask(s, addHuman(s, f.index, FLOOR.stairX + i * 14, SHUTTER.refillGrace));
      emit(s, 'restored', { floor: f.index, count });
    }
  }
}

// ───────────── 사격 ─────────────

// 월드 좌표 (x, y) 를 쏜다. 결과: monster(처치) | hurt(체력만 깎임) | infected | human | shutter | miss
export function shoot(s, x, y) {
  if (s.over || s.phase === 'build') return null;
  s.shots++;
  const { kind, part = null } = resolveShot(s, x, y);
  emit(s, 'shot', { kind, part, x, y });
  checkOver(s);
  return kind;
}

function resolveShot(s, x, y) {
  if (shutterCovers(s.floors, x, y)) return { kind: 'shutter' };
  const hit = hitAt(s.actors, x, y);
  if (!hit) return { kind: 'miss' };
  const { actor: a, part } = hit;
  if (a.type === 'monster') {
    a.hp -= part === 'head' ? MONSTER.headDamage : MONSTER.bodyDamage;
    if (a.hp > 0) {
      a.flinch = MONSTER.flinchTime;
      const pushed = a.x + (x > a.x ? -1 : 1) * MONSTER.knockback;
      if (pushed >= FLOOR.roomLeft && pushed <= FLOOR.monsterRight) a.x = pushed;
      return { kind: 'hurt', part };
    }
    killMonster(s, a, 'shot');
    return { kind: 'monster', part };
  }
  const infected = Boolean(a.infection);
  if (infected) s.kills++;
  else s.mistakes++;
  removeActor(s, a, 'shot');
  checkDevastated(s, a.floor);
  return { kind: infected ? 'infected' : 'human' };
}
