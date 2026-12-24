// 게임 규칙. 화면과 시계를 모르며, 같은 레벨·시드·입력이면 항상 같은 결과를 낸다.
import { FLOOR, HUMAN, MONSTER, ROOMS, RULES, SHUTTER, SKILL, TICK, levelParams } from './config.js';
import { actorAt, footY, shutterCovers } from './geometry.js';
import { between, intBetween, pickOne, random } from './rng.js';

export function createGame({ level = 1, seed = 1, params = levelParams(level) } = {}) {
  const s = {
    params,
    rng: seed | 0,
    time: 0,
    nextId: 1,
    nextInfection: 0,
    floors: [],
    actors: [],
    corpses: [],
    shots: 0,
    kills: 0,
    shutterKills: 0,
    mistakes: 0,
    over: null, // { result: 'clear' | 'fail', reason: 'time' | 'mistakes' | 'wiped' }
    events: [], // 화면 연출용. 그리는 쪽이 읽고 비운다
  };
  s.nextInfection = s.params.firstInfection;

  for (let i = 0; i < s.params.floors; i++) {
    s.floors.push({
      index: i,
      room: i % ROOMS.length,
      status: 'open', // open → closing → closed → opening → open
      cover: 0, // 셔터가 가린 비율
      timer: 0,
      devastated: false,
      culprit: null, // 마지막 직원을 죽인 괴물의 id
      lastKiller: null,
    });
    const spots = shuffled(s, ROOMS[i % ROOMS.length].spots);
    const staff = intBetween(s, RULES.staffMin, RULES.staffMax);
    for (let n = 0; n < staff; n++) addHuman(s, i, spots[n]);
  }
  return s;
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
    floor,
    x,
    lane: intBetween(s, 0, 2),
    dir: random(s) < 0.5 ? -1 : 1,
    state: 'work', // work | walk | talk | grabbed | convulse
    timer: between(s, HUMAN.workTime) * random(s),
    goal: null,
    partner: null,
    infection: null, // { t, total }
    grace,
    shake: 0,
    climb: null,
  };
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
  s.time += dt;
  updateInfections(s, dt);
  for (const a of [...s.actors]) {
    if (!s.actors.includes(a)) continue; // 이번 틱에 앞서 죽은 경우
    if (a.type === 'human') updateHuman(s, a, dt);
    else updateMonster(s, a, dt);
  }
  for (const f of s.floors) updateShutter(s, f, dt);
  checkOver(s);
}

function checkOver(s) {
  if (s.over) return;
  if (s.mistakes >= RULES.mistakesToLose) finish(s, 'fail', 'mistakes');
  else if (staffAlive(s) === 0) finish(s, 'fail', 'wiped');
  else if (s.time >= s.params.duration) finish(s, 'clear', 'time');
}

function finish(s, result, reason) {
  s.over = { result, reason };
  emit(s, 'over', s.over);
}

// ───────────── 감염 ─────────────

function updateInfections(s, dt) {
  s.nextInfection -= dt;
  if (s.nextInfection > 0) return;
  s.nextInfection += between(s, s.params.infectEvery);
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
    home: a.floor,
    state: 'rest',
    timer: 0.6,
    target: null,
    dest: null,
    infection: null,
    goal: null,
    shake: 0,
    kills: 0,
    maxHp: rollHp(s),
    cooldown: s.params.skillCooldown ? between(s, s.params.skillCooldown) * 0.5 : Infinity,
    area: null, // 폭주를 모으는 동안 휩쓸 범위 { left, right }
  });
  a.hp = a.maxHp;
  emit(s, 'transform', { id: a.id, floor: a.floor, x: a.x, y: footY(a) });
  s.floors[a.floor].lastKiller = a.id;
  checkDevastated(s, a.floor);
}

function rollHp(s) {
  const [one, two] = s.params.hpChance;
  const roll = random(s);
  return roll < one ? 1 : roll < one + two ? 2 : 3;
}

// ───────────── 직원 ─────────────

function updateHuman(s, a, dt) {
  if (a.grace > 0) a.grace -= dt;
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

  switch (a.state) {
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
  const spots = ROOMS[s.floors[a.floor].room].spots.filter((x) => taken.every((t) => Math.abs(t - x) > 10));
  a.state = 'walk';
  a.goal = { x: spots.length > 0 ? pickOne(s, spots) : a.x, talkTo: null };
}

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
      else if (m.timer <= 0) travel(s, m);
      break;
    case 'toStairs':
      if (walkTo(m, FLOOR.stairX, s.params.monsterSpeed, dt)) {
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

const randomRoomX = (s) => between(s, [FLOOR.roomLeft, FLOOR.roomRight]);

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
  if (Math.abs(gap) <= MONSTER.reach) {
    m.state = 'attack';
    m.timer = MONSTER.attackTime;
    m.target = nearest.id;
    m.dir = gap >= 0 ? 1 : -1;
    leaveTalk(s, nearest);
    nearest.state = 'grabbed';
    nearest.goal = null;
    emit(s, 'grab', { floor: m.floor, x: nearest.x, y: footY(nearest) });
    return;
  }
  walkTo(m, nearest.x, s.params.monsterSpeed, dt);
}

function attack(s, m, dt) {
  const victim = byId(s, m.target);
  if (!victim || victim.type !== 'human') {
    m.target = null;
    return decide(s, m);
  }
  m.timer -= dt;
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
  const min = Math.max(FLOOR.roomLeft, m.x - width);
  const max = Math.min(FLOOR.roomRight - width, m.x);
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
  emit(s, 'blast', { floor: m.floor, left, right, victims: victims.length });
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
  m.climb.p += dt / MONSTER.climbTime;
  m.floor = m.climb.p < 0.5 ? m.climb.from : m.climb.to;
  if (m.climb.p >= 1) {
    m.climb = null;
    decide(s, m);
  }
}

// ───────────── 죽음과 셔터 ─────────────

function removeActor(s, a, cause) {
  leaveTalk(s, a);
  s.actors = s.actors.filter((b) => b !== a);
  emit(s, 'death', { id: a.id, actor: a.type, infected: Boolean(a.infection), cause, floor: a.floor, x: a.x, y: footY(a) });
  if (a.type === 'human') {
    s.corpses.push({ floor: a.floor, x: a.x, lane: a.lane, dir: a.dir });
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

function checkDevastated(s, index) {
  const f = s.floors[index];
  if (f.status !== 'open' || f.devastated) return;
  if (s.actors.some((a) => isStaff(a) && a.floor === index)) return;
  f.devastated = true;
  f.culprit = byId(s, f.lastKiller)?.id ?? null;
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
  if (s.over) return null;
  s.shots++;
  const kind = resolveShot(s, x, y);
  emit(s, 'shot', { kind, x, y });
  checkOver(s);
  return kind;
}

function resolveShot(s, x, y) {
  if (shutterCovers(s.floors, x, y)) return 'shutter';
  const a = actorAt(s.actors, x, y);
  if (!a) return 'miss';
  if (a.type === 'monster') {
    a.hp--;
    if (a.hp > 0) return 'hurt';
    killMonster(s, a, 'shot');
    return 'monster';
  }
  const infected = Boolean(a.infection);
  if (infected) s.kills++;
  else s.mistakes++;
  removeActor(s, a, 'shot');
  checkDevastated(s, a.floor);
  return infected ? 'infected' : 'human';
}
