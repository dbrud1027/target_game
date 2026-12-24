import assert from 'node:assert/strict';
import test from 'node:test';
import { FLOOR, MONSTER, ROOMS, RULES, SHUTTER, TICK, levelParams } from '../../public/src/config.js';
import { bounds, footY, hitAt, partCenter, pose, seatOf } from '../../public/src/geometry.js';
import { createGame, shoot, staffAlive, step } from '../../public/src/sim.js';
import { SKILLS, play } from '../../scripts/bot.mjs';
import { advance, aimAt, humansOn, keepOnly, monsters, quietGame, turn, until } from './helpers.mjs';

test('건물은 3층에서 시작해 레벨마다 한 층씩 늘고, 시설 7종이 순서대로 붙는다', () => {
  assert.equal(ROOMS.length, 7);
  assert.equal(new Set(ROOMS.map((r) => r.name)).size, 7);
  for (let level = 1; level <= 12; level++) {
    const s = createGame({ level });
    assert.equal(s.floors.length, level + 2);
    s.floors.forEach((f, i) => assert.equal(f.room, i % 7));
  }
});

test('버티는 시간은 40초에서 시작해 레벨마다 20초씩 늘고 5분을 넘지 않는다', () => {
  assert.equal(levelParams(1).duration, 40);
  for (let level = 2; level <= 30; level++) {
    assert.ok(levelParams(level).duration >= levelParams(level - 1).duration);
    assert.ok(levelParams(level).duration <= 300);
  }
  assert.deepEqual([2, 3, 13, 14, 30].map((level) => levelParams(level).duration), [60, 80, 280, 300, 300]);
});

test('층마다 직원은 레벨 1에서 3명, 그 뒤로는 5~8명이고, 5명과 8명이 모두 실제로 나온다', () => {
  const first = createGame({ level: 1 });
  for (const f of first.floors) assert.equal(humansOn(first, f.index).length, 3);
  const seen = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const s = createGame({ level: 5, seed });
    for (const f of s.floors) seen.add(humansOn(s, f.index).length);
  }
  assert.deepEqual([...seen].sort(), [5, 6, 7, 8]);
});

test('레벨 1에서 아무 조작도 하지 않으면 시간이 끝나기 전에 반드시 전멸한다', () => {
  for (let seed = 1; seed <= 400; seed++) {
    const { state } = play({ seed, lastLevel: 1, skill: null });
    assert.equal(state.over?.reason, 'wiped', `시드 ${seed}`);
    assert.equal(state.params.level, 1);
  }
});

test('레벨 1에서 멀쩡한 직원이 한 명만 남으면 괴물이 배회를 멈추고 더 빠르게 몰려온다', () => {
  // 옆 층에 남은 직원 수에 따라, 배회하던 괴물이 5초 안에 그 층에 닿는지
  const arrives = (level, left) => {
    const s = quietGame(level);
    for (const f of s.floors) keepOnly(s, f.index, [0, 1, left][f.index] ?? 0);
    const m = turn(s, humansOn(s, 1)[0]);
    Object.assign(m, { state: 'wander', timer: 99, x: 300, goal: 300 });
    return [until(s, () => m.floor === 2, 5), s.rush];
  };
  assert.deepEqual(arrives(1, 1), [true, MONSTER.lastRush]);
  assert.deepEqual(arrives(1, 2), [false, 1]);
  assert.deepEqual(arrives(2, 1), [false, 1], '레벨 2부터는 서두르지 않는다');
});

test('의자가 있는 방에서는 의자부터 채워 앉아서 일하고, 앉은 모습 그대로 맞는다', () => {
  for (const { id, seats, spots } of ROOMS) assert.ok(seats.length + spots.length >= RULES.staff[1], `${id}: 직원이 겹치지 않을 만큼 자리가 있다`);
  const frames = new Set();
  for (let seed = 1; seed <= 6; seed++) {
    const s = quietGame(5, seed);
    for (const f of s.floors) {
      const { seats } = ROOMS[f.room];
      const staff = humansOn(s, f.index);
      const sitting = staff.filter(seatOf);
      assert.equal(sitting.length, Math.min(seats.length, staff.length));
      assert.equal(new Set(staff.map((a) => a.x)).size, staff.length, '한 자리에 두 명이 앉지 않는다');
      for (const a of sitting) {
        for (const clock of [0, 0.1, 4, 7.5]) {
          const b = { ...a, clock };
          const { frame, side } = pose(b);
          frames.add(frame.split('_')[1]);
          assert.equal(side, seatOf(b)[1], '의자가 놓인 쪽을 본다');
          for (const part of ['head', 'body']) {
            const { x, y } = partCenter(b, part);
            assert.ok(hitAt([b], x, y), `${frame} ${part}`);
          }
          assert.equal(hitAt([b], b.x, footY(b) + 44), null, '서 있을 때 머리가 있던 허공은 맞지 않는다');
        }
      }
    }
  }
  assert.deepEqual([...frames].sort(), ['phone', 'rest', 'type1', 'type2']);
  // 증상은 앉은 채로 드러나다가, 심해지면 벌떡 일어난다
  const s = quietGame();
  const a = humansOn(s, 0).find(seatOf);
  const at = (t) => pose({ ...a, shake: 1, infection: { t, total: 1 } }).frame.split('_')[1];
  assert.deepEqual([at(0.3), at(0.6), at(0.9)].map((f) => f === 'sitsick'), [true, false, false]);
  assert.equal(seatOf({ ...a, state: 'flee' }), undefined);
});

test('직원은 일하고, 걸어 다니고, 둘이 짝지어 대화한다', () => {
  const s = quietGame();
  const states = new Set();
  advance(s, 40, () => {
    for (const a of s.actors) {
      states.add(a.state);
      if (a.state === 'talk') {
        const partner = s.actors.find((b) => b.id === a.partner);
        assert.equal(partner.partner, a.id);
        assert.equal(partner.floor, a.floor);
      }
    }
  });
  assert.deepEqual([...states].sort(), ['talk', 'walk', 'work']);
});

test('무작위 직원이 한 명씩 증상을 보이다가 괴물로 변한다', () => {
  const firstVictims = new Set();
  for (let seed = 1; seed <= 20; seed++) {
    const s = createGame({ level: 2, seed });
    let infected = 0;
    until(s, () => {
      const now = s.events.filter((e) => e.type === 'infected').length;
      assert.ok(now - infected <= 1, '한 번에 한 명만 감염된다');
      infected = now;
      return monsters(s).length > 0;
    });
    const { id } = s.events.find((e) => e.type === 'infected');
    assert.equal(monsters(s)[0].id, id);
    assert.ok(s.time > s.params.firstInfection + s.params.symptomTime[0], '증상 기간을 거친다');
    firstVictims.add(id);
  }
  assert.ok(firstVictims.size > 5, '매번 같은 직원이 아니다');
});

test('괴물을 처치해도 오사로 세지 않는다', () => {
  const s = quietGame();
  const m = turn(s, humansOn(s, 1)[0]);
  assert.equal(aimAt(s, m), 'monster');
  assert.equal(monsters(s).length, 0);
  assert.deepEqual([s.kills, s.mistakes], [1, 0]);
});

test('괴물은 천장에 닿을 만큼 크고, 사람 크기에서 순식간에 부풀어 오른다', () => {
  const s = quietGame();
  const a = humansOn(s, 1)[0];
  a.infection = { t: 0, total: 0.001 };
  step(s, TICK);
  const height = () => bounds(a).top - footY(a);
  assert.ok(height() < 50, '갓 변했을 때는 사람만 하다');
  a.hp = a.maxHp = 99;
  advance(s, 0.5);
  const room = FLOOR.h - FLOOR.base;
  assert.ok(height() >= room * 0.75 && height() <= room, `키 ${height()} / 천장 ${room}`);
});

test('머리는 급소라 몸통보다 세 배 아프다', () => {
  const s = quietGame();
  const m = turn(s, humansOn(s, 1)[0], 7);
  s.actors = s.actors.filter((a) => a === m || a.floor !== 1);
  assert.equal(aimAt(s, m, 'body'), 'hurt');
  assert.equal(m.hp, 6);
  assert.equal(aimAt(s, m, 'head'), 'hurt');
  assert.equal(m.hp, 3);
  assert.equal(s.kills, 0);
  assert.equal(aimAt(s, m, 'head'), 'monster');
  assert.equal(s.kills, 1);
});

test('시설마다 다른 괴물이 나오고, 모든 자세에서 머리와 몸을 겨눈 자리에 그대로 맞는다', () => {
  const s = quietGame(5, 3);
  const kinds = s.floors.map((f) => {
    const m = turn(s, humansOn(s, f.index)[0], 99);
    const poses = [{ state: 'rest' }, { state: 'rest', clock: 0.8 }, { state: 'attack' }, { state: 'charge' }, { flinch: 1 }, { climb: { from: f.index, to: f.index + 1, p: 0.3 } }];
    const seen = new Set();
    for (const change of poses) {
      for (const dir of [-1, 1]) {
        const a = { ...m, x: 270, shake: 0, flinch: 0, clock: 0, ...change, dir };
        seen.add(pose(a).frame);
        for (const part of ['head', 'body']) {
          const { x, y } = partCenter(a, part);
          assert.equal(hitAt([a], x, y)?.part, part, `${pose(a).sheet} ${pose(a).frame} ${part}`);
        }
        const { left, right, top } = bounds(a);
        assert.equal(hitAt([a], left - 1, footY(a) + 40), null);
        assert.equal(hitAt([a], right + 1, footY(a) + 40), null);
        assert.equal(hitAt([a], a.x, top + 1), null);
      }
    }
    assert.equal(seen.size, 6, '여섯 자세를 모두 확인했다');
    return pose(m).sheet;
  });
  assert.equal(new Set(kinds).size, 7);
});

test('직원은 남녀가 섞여 나오고, 가느다란 몸의 윤곽대로만 맞는다', () => {
  const looks = new Set();
  for (let seed = 1; seed <= 5; seed++) for (const a of quietGame(3, seed).actors) looks.add(a.look);
  assert.deepEqual([...looks].sort(), ['man', 'woman']);
  const a = { ...quietGame().actors[0], x: 200, clock: 0, state: 'work' };
  const { x, y } = partCenter(a, 'body');
  assert.ok(hitAt([a], x, y));
  assert.equal(hitAt([a], x + 20, y + 14), null, '옆 허공은 맞지 않는다');
  assert.equal(hitAt([a], x, bounds(a).top + 2), null, '머리 위 허공은 맞지 않는다');
});

test('잡힌 직원은 괴물의 손끝에 들리고, 풀려나면 바닥으로 떨어진다', () => {
  for (let floor = 0; floor < 7; floor++) {
    const s = quietGame(5, 3);
    const [a, b] = keepOnly(s, floor, 2);
    a.x = 300;
    b.x = 330;
    const m = turn(s, a, 1);
    Object.assign(s.params, { attackTime: 1.2 });
    assert.ok(until(s, () => b.state === 'grabbed', 8));
    advance(s, 1);
    const { reach, grip } = ROOMS[m.kind].monster;
    assert.ok(Math.abs(Math.abs(b.x - m.x) - reach) < 6, `${ROOMS[floor].name}: 거리 ${Math.abs(b.x - m.x)} / 팔 ${reach}`);
    assert.equal(b.lift, grip);
    assert.equal(aimAt(s, m), 'monster');
    advance(s, 0.1);
    assert.ok(b.lift > 0 && b.lift < grip, '떨어지는 중');
    advance(s, 0.5);
    assert.equal(b.lift, 0);
  }
});

test('맞은 괴물은 멈칫하고 뒤로 밀린다', () => {
  const s = quietGame();
  const m = turn(s, humansOn(s, 1)[0], 9);
  m.x = 300;
  const { x: headX, y } = partCenter(m, 'head');
  shoot(s, headX, y);
  assert.equal(Math.sign(m.x - 300), headX > 300 ? -1 : 1, '맞은 반대쪽으로 밀린다');
  assert.ok(m.flinch > 0);
  const { x } = m;
  advance(s, MONSTER.flinchTime / 2);
  assert.equal(m.x, x);
});

test('괴물은 건물 밖으로 거의 나가지 않고, 맞아도 순간이동하지 않는다', () => {
  const s = quietGame();
  const m = turn(s, humansOn(s, 1)[0], 99);
  m.x = FLOOR.roomRight;
  advance(s, 0.4);
  assert.ok(m.x <= FLOOR.monsterRight + 1);
  Object.assign(m, { x: FLOOR.stairX, climb: { from: 1, to: 2, p: 0.2 }, state: 'climb' });
  for (const dir of [-1, 1]) {
    m.dir = dir;
    const { left, right } = bounds(m);
    assert.ok(left >= -14 && right <= FLOOR.roomLeft, `계단통 안에 들어간다: ${left} ~ ${right}`);
  }
  Object.assign(m, { climb: null, state: 'toStairs', x: FLOOR.stairX + 4 });
  const { x } = m;
  shoot(s, partCenter(m, 'head').x, partCenter(m, 'head').y);
  assert.ok(Math.abs(m.x - x) <= MONSTER.knockback);
});

test('레벨이 오를수록 증상에서 괴물화까지 짧아지고, 괴물은 빠르고 튼튼해진다', () => {
  for (let level = 1; level < 30; level++) {
    const now = levelParams(level);
    const next = levelParams(level + 1);
    assert.ok(next.symptomTime[0] < now.symptomTime[0] && next.symptomTime[1] < now.symptomTime[1]);
    assert.ok(next.monsterSpeed > now.monsterSpeed && next.hp[1] >= now.hp[1] && next.attackTime < now.attackTime);
    assert.ok(next.symptomTime[0] > 0.5 && now.hp[0] >= 1);
  }
  const wait = (level) => {
    let total = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = createGame({ level, seed });
      until(s, () => monsters(s).length > 0);
      total += s.time - s.params.firstInfection;
    }
    return total / 20;
  };
  assert.ok(wait(10) < wait(1) * 0.65, '실제로도 훨씬 빨리 변한다');
});

test('괴물이 나타난 층의 직원은 도망치고, 처치하면 다시 일한다', () => {
  const s = quietGame();
  const m = turn(s, humansOn(s, 1)[0]);
  advance(s, 0.3);
  const others = humansOn(s, 1);
  assert.ok(others.every((a) => a.state === 'flee' || a.state === 'grabbed'));
  assert.ok(humansOn(s, 0).every((a) => a.state !== 'flee'), '다른 층은 모른다');
  aimAt(s, m);
  advance(s, 2);
  assert.ok(others.every((a) => a.state !== 'flee' && a.lift === 0));
});

// 폭주를 막 시작한 괴물이 있는 상황
function chargingGame() {
  const s = quietGame(4, 2);
  const m = turn(s, humansOn(s, 1)[0], 4);
  m.cooldown = 0;
  assert.ok(until(s, () => m.state === 'charge', 5));
  return { s, m };
}

test('폭주는 층의 절반 이상을 덮고, 그 안의 직원을 한꺼번에 죽인다', () => {
  const { s, m } = chargingGame();
  const { left, right } = m.area;
  assert.ok(right - left >= (FLOOR.roomRight - FLOOR.roomLeft) / 2);
  assert.ok(m.x >= left && m.x <= right && left >= FLOOR.roomLeft && right <= FLOOR.roomRight + 1e-9);
  const caught = humansOn(s, 1).filter((a) => a.x >= left && a.x <= right);
  assert.ok(until(s, () => m.state !== 'charge' || m.timer <= TICK * 1.5));
  const inside = humansOn(s, 1).filter((a) => a.x >= left + 3 && a.x <= right - 3);
  assert.ok(caught.length >= 3 && caught.every((a) => a.x >= left && a.x <= right), '범위 안의 직원은 얼어붙어 달아나지 못한다');
  const outside = humansOn(s, 1).filter((a) => a.x < left - 3 || a.x > right + 3);
  advance(s, TICK * 3);
  assert.ok(inside.length >= 3);
  assert.ok(inside.every((a) => !s.actors.includes(a)));
  assert.ok(outside.every((a) => s.actors.includes(a)));
  assert.equal(s.mistakes, 0);
});

test('폭주를 모으는 동안 처치하면 아무도 죽지 않는다', () => {
  const { s, m } = chargingGame();
  const before = staffAlive(s);
  aimAt(s, m);
  assert.equal(m.state, 'charge', '맞기만 해서는 끊기지 않는다');
  assert.equal(aimAt(s, m), 'monster');
  advance(s, 6);
  assert.equal(staffAlive(s), before);
});

test('폭주는 레벨 3부터 쓴다', () => {
  const blasts = (level) => {
    let count = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const s = createGame({ level, seed });
      advance(s, 300);
      count += s.events.filter((e) => e.type === 'blast').length;
    }
    return count;
  };
  assert.equal(blasts(2), 0);
  assert.ok(blasts(3) > 0);
});

test('증상을 보이는 직원을 쏘면 괴물 처치로 친다', () => {
  const s = quietGame();
  const a = humansOn(s, 0)[0];
  a.infection = { t: 0, total: 5 };
  assert.equal(aimAt(s, a), 'infected');
  assert.deepEqual([s.kills, s.mistakes], [1, 0]);
});

test('사람을 2번 죽일 때까지는 계속되고 3번째에 게임 오버', () => {
  const s = quietGame();
  for (let i = 1; i <= 3; i++) {
    assert.equal(s.over, null);
    assert.equal(aimAt(s, humansOn(s, i - 1)[0]), 'human');
    assert.equal(s.mistakes, i);
  }
  assert.deepEqual(s.over, { reason: 'mistakes' });
  assert.equal(shoot(s, 100, 30), null, '끝난 뒤에는 쏠 수 없다');
});

test('연사: 같은 순간에 여러 발을 쏴도 모두 나간다', () => {
  const s = quietGame();
  for (let i = 0; i < 5; i++) assert.equal(shoot(s, -20, 90), 'miss');
  assert.equal(s.shots, 5);
});

test('괴물이 직원을 죽이고, 붙잡는 순간에 쏘면 직원이 산다', () => {
  const s = quietGame();
  const m = turn(s, humansOn(s, 1)[0]);
  const before = staffAlive(s);
  assert.ok(until(s, () => m.state === 'attack'));
  const victim = s.actors.find((a) => a.id === m.target);
  assert.equal(victim.state, 'grabbed');
  aimAt(s, m);
  advance(s, 3);
  assert.equal(staffAlive(s), before);
  assert.notEqual(victim.state, 'grabbed');

  const m2 = turn(s, humansOn(s, 1)[0]);
  const count = staffAlive(s);
  assert.ok(until(s, () => staffAlive(s) < count));
  assert.equal(m2.kills, 1);
});

test('괴물은 변한 층과 위아래 한 층만 오가며, 실제로 층을 옮긴다', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const s = createGame({ level: 5, seed });
    const visited = new Map();
    advance(s, 60, () => {
      for (const m of monsters(s)) {
        assert.ok(Math.abs(m.floor - m.home) <= 1, `home ${m.home} → ${m.floor}`);
        if (!visited.has(m.id)) visited.set(m.id, new Set());
        visited.get(m.id).add(m.floor);
      }
    });
    assert.ok([...visited.values()].some((floors) => floors.size > 1));
  }
});

test('초토화된 층은 마지막 직원을 죽인 괴물을 잡아야 셔터가 내려간다', () => {
  const s = quietGame(3);
  keepOnly(s, 2, 2);
  const [, last] = humansOn(s, 2);
  const culprit = turn(s, humansOn(s, 2)[0]);
  const other = turn(s, humansOn(s, 3)[0]);
  assert.ok(until(s, () => s.floors[2].devastated));
  assert.ok(!s.actors.includes(last));
  assert.equal(s.floors[2].culprit, culprit.id);

  aimAt(s, other);
  assert.equal(s.floors[2].status, 'open', '다른 괴물을 잡아도 셔터는 그대로다');
  aimAt(s, culprit);
  assert.equal(s.floors[2].status, 'closing');
});

test('범인이 다른 층으로 옮겨 간 뒤에 잡아도 초토화된 층의 셔터가 내려간다', () => {
  const s = quietGame(3);
  keepOnly(s, 2, 1);
  const culprit = turn(s, humansOn(s, 2)[0]);
  assert.ok(until(s, () => culprit.floor !== 2 && !culprit.climb));
  aimAt(s, culprit);
  assert.equal(s.floors[2].status, 'closing');
});

test('셔터가 내려가면 그 층에 모인 괴물이 모두 터지고, 다른 층 괴물은 남는다', () => {
  const s = quietGame(3);
  keepOnly(s, 2, 3);
  const [a, b, c] = humansOn(s, 2);
  for (const m of [a, b, c]) turn(s, m);
  const outsider = turn(s, humansOn(s, 0)[0]);
  assert.equal(s.floors[2].culprit, c.id, '마지막 직원이 스스로 변했으면 그 괴물이 범인이다');
  aimAt(s, c);
  const time = s.time;
  assert.ok(until(s, () => s.floors[2].status === 'closed'));
  assert.ok(s.time - time <= SHUTTER.moveTime + 2 * TICK);
  assert.deepEqual(monsters(s).filter((m) => m.home === 2), []);
  assert.ok(s.actors.includes(outsider));
  assert.deepEqual([s.kills, s.shutterKills, s.mistakes], [3, 2, 0]);
});

test('플레이어가 마지막 직원을 쏴서 층이 비면, 그 층에서 아무도 안 죽인 괴물을 범인으로 몰지 않는다', () => {
  const s = quietGame(3);
  const [bystander, last] = keepOnly(s, 2, 2);
  turn(s, bystander);
  Object.assign(bystander, { floor: 3, state: 'wander', goal: 300, timer: 99 });
  aimAt(s, last);
  assert.equal(s.floors[2].status, 'closing', '범인이 없으므로 바로 복구에 들어간다');
});

test('계단에서 막 나온 괴물의 폭주 범위도 방 안에 잡힌다', () => {
  const s = quietGame(4, 2);
  const m = turn(s, humansOn(s, 1)[0], 9);
  Object.assign(m, { x: FLOOR.stairX, cooldown: 0, state: 'hunt' });
  for (const a of humansOn(s, 1)) a.x = 100 + (a.id % 5) * 30;
  step(s, TICK);
  assert.equal(m.state, 'charge');
  assert.equal(m.area.left, FLOOR.roomLeft);
});

test('셔터에 터진 괴물이 다른 층의 범인이면 그 층 셔터도 이어서 내려간다', () => {
  const s = quietGame(3);
  keepOnly(s, 2, 1);
  keepOnly(s, 1, 1);
  const first = turn(s, humansOn(s, 2)[0]);
  const second = turn(s, humansOn(s, 1)[0]);
  Object.assign(first, { floor: 1, x: 450, state: 'wander', goal: 450, timer: 99 });
  second.x = 150;
  aimAt(s, second);
  assert.equal(s.floors[1].status, 'closing');
  assert.equal(s.floors[2].status, 'open');
  assert.ok(until(s, () => s.floors[2].status === 'closing', 2));
});

test('셔터는 일정 시간 뒤 올라가고 새 직원 2~3명이 들어온다', () => {
  const counts = new Set();
  for (let seed = 1; seed <= 15; seed++) {
    const s = quietGame(3, seed);
    keepOnly(s, 2, 1);
    aimAt(s, turn(s, humansOn(s, 2)[0]));
    assert.ok(until(s, () => s.floors[2].status === 'closed'));
    advance(s, s.params.shutterTime - 0.1);
    assert.equal(s.floors[2].cover, 1);
    assert.ok(until(s, () => s.floors[2].status === 'open', 2));
    assert.equal(s.floors[2].devastated, false);
    counts.add(humansOn(s, 2).length);
  }
  assert.deepEqual([...counts].sort(), [2, 3]);
});

test('셔터가 내려간 층은 총알이 막히고 괴물이 드나들지 못한다', () => {
  const s = quietGame(3);
  keepOnly(s, 2, 1);
  aimAt(s, turn(s, humansOn(s, 2)[0]));
  assert.ok(until(s, () => s.floors[2].status === 'closed'));
  assert.equal(shoot(s, 200, 2 * FLOOR.h + 40), 'shutter');
  for (const floor of [1, 3]) {
    keepOnly(s, floor, 1);
    turn(s, humansOn(s, floor)[0]);
  }
  advance(s, s.params.shutterTime - 0.2, () => {
    assert.ok(monsters(s).every((m) => m.floor !== 2));
  });
  assert.equal(s.floors[2].status, 'closed');
});

test('모든 직원이 죽으면 시간이 남아도 게임 오버', () => {
  const s = createGame({ seed: 3 });
  advance(s, 70);
  assert.deepEqual(s.over, { reason: 'wiped' });
  assert.ok(s.time < s.params.duration);
  assert.equal(staffAlive(s), 0);
});

test('버티면 멈추지 않고 이어진다: 새 층이 쌓이고, 살아남은 직원은 그대로, 남은 괴물은 사라진다', () => {
  const s = quietGame();
  keepOnly(s, 0, 2);
  turn(s, humansOn(s, 1)[0]);
  s.mistakes = 2;
  s.time = s.params.duration - TICK / 2;
  const survivors = s.actors.filter((a) => a.type === 'human').map((a) => [a.id, a.floor, a.x]);
  step(s, TICK);
  assert.equal(s.over, null);
  assert.deepEqual([s.params.level, s.floors.length, s.phase, s.time, s.mistakes, s.kills], [2, 4, 'build', 0, 0, 0]);
  assert.equal(monsters(s).length, 0);
  for (const [id, floor, x] of survivors) {
    const a = s.actors.find((b) => b.id === id);
    assert.ok(a.floor === floor && Math.abs(a.x - x) < 2);
  }
  for (const f of s.floors) {
    const count = humansOn(s, f.index).length;
    assert.ok(count >= RULES.staff[0] && count <= RULES.staff[1], `${f.index}층 ${count}명`);
  }
  assert.equal(shoot(s, 100, 40), null, '쌓이는 동안에는 쏴도 사람이 다치지 않는다');
  const before = s.time;
  advance(s, RULES.buildTime - 0.1);
  assert.equal(s.time, before, '쌓이는 동안 시간은 흐르지 않는다');
  advance(s, 0.5);
  assert.equal(s.phase, 'play');
});

test('셔터가 내려간 채로 레벨이 끝나도 다음 레벨은 정상으로 시작한다', () => {
  const s = quietGame(3);
  keepOnly(s, 2, 1);
  aimAt(s, turn(s, humansOn(s, 2)[0]));
  assert.ok(until(s, () => s.floors[2].status === 'closed'));
  s.time = s.params.duration;
  step(s, TICK);
  assert.ok(s.floors.every((f) => f.status === 'open' && f.cover === 0 && !f.devastated));
  assert.ok(humansOn(s, 2).length >= RULES.staff[0]);
});

test('직원이 괴물 앞을 지나면 직원이 맞고, 머리를 노리면 안전하다', () => {
  const s = quietGame(2);
  const [a, b] = humansOn(s, 1);
  const m = turn(s, a);
  b.x = m.x;
  const { x, y } = partCenter(b, 'body');
  assert.equal(shoot(s, x, y), 'human');
  const c = humansOn(s, 1)[0];
  c.x = m.x;
  assert.equal(aimAt(s, m, 'head'), 'monster');
  assert.equal(s.mistakes, 1);
});

test('마지막 남은 건강한 직원은 감염되지 않아 막을 수 없는 패배가 없다', () => {
  const s = createGame({ seed: 5 });
  s.actors = [s.actors[0]];
  s.actors[0].partner = null;
  advance(s, 61);
  assert.equal(s.params.level, 2);
});

test('여러 레벨을 이어서 플레이해도 값이 깨지지 않는다', () => {
  const highest = [3, 5, 9].map((seed) => {
    const { state } = play({
      seed,
      level: seed,
      lastLevel: seed + 3,
      skill: SKILLS.숙련,
      onTick(s) {
        for (const a of s.actors) {
          assert.ok(a.x >= 0 && a.x <= FLOOR.w && Number.isFinite(a.x));
          assert.ok(s.floors[a.floor], '존재하는 층에 있다');
          if (a.type === 'human') assert.equal(s.floors[a.floor].status, 'open', '셔터 안에 사람이 갇히지 않는다');
          if (a.state === 'grabbed') assert.ok(s.actors.some((m) => m.target === a.id), '붙잡은 괴물이 있다');
        }
      },
    });
    return state.params.level - seed;
  });
  assert.ok(Math.max(...highest) >= 1, '레벨 경계를 실제로 넘겼다');
});
