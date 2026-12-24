// 공포 연출 담당. 규칙에는 손대지 않고, 규칙이 알려 준 사건을 흔들림·조명·핏자국·소리로 바꾼다.
import { FLOOR, ROOMS, RULES } from './config.js';
import { BLOOD } from './skin.js';
import { monstersAlive, staffAlive, timeLeft } from './sim.js';

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const rand = (min, max) => min + Math.random() * (max - min);
const easeTo = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

// 전등이 꺼졌다 켜지는 한 번의 깜빡임(초). 한 번에 두 번만 꺼지고 간격을 둬서 과한 점멸을 피한다.
const FLICKER = [0.07, 0.09, 0.13];
const FLICKER_GAP = 1.15; // 같은 층이 다시 깜빡이기까지 최소 간격. 1초에 3번 넘게 꺼지지 않게 한다
const LANDING = 0.42; // 새 층이 바닥에 닿는 시점(증축 시간 대비)
const CALM_LIGHT = 0.94; // 아무 일 없는 층의 전등 밝기
const SHADOW = ['#050609', '#12151c', '#1a1e27']; // 괴물은 그림자라 피 대신 검은 조각이 튄다
const SPARK = '#b5b9be';
const DUST = '#8d909c';
const SHOT_TRAUMA = 0.32; // 한 발 쏠 때마다 더해지는 흔들림과, 연사해도 넘지 않는 한계
const SHOT_TRAUMA_MAX = 0.62;
const KICK = { x: 5, y: 11 }; // 쏘는 순간 화면이 튕기는 거리. 다음 발을 쏠 무렵이면 제자리로 돌아온다
const IMPACT_TIME = { hit: 0.3, crit: 0.4 };
const HOLE_TIME = 9;
export const NOTE_TIME = 1;
const MOVING = new Set(['hunt', 'wander', 'toStairs', 'climb']);

export class Director {
  constructor(sound) {
    this.sound = sound;
    this.reset();
  }

  reset() {
    this.time = 0;
    this.trauma = 0; // 흔들림 세기 0~1
    this.recoil = 0;
    this.kick = { x: 0, power: 0 };
    this.punch = 0; // 쏘는 순간 조준점을 중심으로 화면이 커지는 정도. 조준점이 가리키는 곳은 그대로다
    this.marker = null; // 맞혔다는 표시 { crit, age }
    this.offset = { x: 0, y: 0 }; // 지금 화면이 밀린 정도. 명중 판정도 같은 값을 쓴다
    this.danger = 0; // 위기감 0~1. 심장 박동과 붉은 테두리의 세기
    this.second = 0; // 남은 시간(초)
    this.beat = 0;
    this.nextBeat = 1;
    this.nextStep = 0;
    this.lights = [];
    this.nextBlackout = rand(9, 16);
    this.lightning = 0;
    this.nextLightning = rand(4, 9);
    this.cue = { up: 0, down: 0 }; // 화면 밖 위아래에서 난 소리
    this.bits = [];
    this.marks = []; // 총알이 맞은 자리에서 터지는 고리 { x, y, kind, tint, age }
    this.holes = []; // 벽에 남은 총알구멍 { x, y, shape, age }
    this.notes = []; // 실수로 죽인 직원 위에 뜨는 글자 { x, y, floor, age }
    this.effects = []; // 그림자 효과 { kind, x, y, side, fps, age }. age 가 음수면 아직 기다리는 중
    this.splats = []; // 조준경에 튄 피
    this.scare = null; // 리타이어 순간의 연출 { reason, kind, age }
  }

  // ───────────── 사건 → 연출 ─────────────

  event(e, game, camera) {
    const distance = e.floor === undefined ? 0 : Math.abs(e.floor - camera);
    const near = clamp(1.2 - distance * 0.35, 0.15, 1);
    switch (e.type) {
      case 'shot':
        this.fire(e);
        break;
      case 'death':
        this.death(e, near, distance);
        break;
      case 'transform':
        this.shake(0.55 * near);
        this.sound.roar(e.x, e.floor, game.floors[e.floor].room);
        this.shards(e.x, e.y + 40, 30, 200);
        this.erupt(e.x, e.floor, 0, 14);
        this.hear(e.floor, camera);
        this.flicker(e.floor);
        break;
      case 'grab':
        this.hear(e.floor, camera);
        break;
      case 'charge':
        this.sound.charge(e.id, game.actors.find((a) => a.id === e.id)?.x ?? FLOOR.w / 2, e.floor, game.params.skillCharge);
        break;
      case 'blast':
        this.shake(near);
        this.sound.blast(e.id, (e.left + e.right) / 2, e.floor);
        // 가운데에서 바깥으로 번지며 그림자 가시가 솟는다
        for (let x = e.left + 20; x < e.right; x += 44) {
          this.erupt(x, e.floor, Math.abs(x - (e.left + e.right) / 2) / 900, 8);
          this.shards(x, e.floor * FLOOR.h + 24, 8, 260);
        }
        this.light(e.floor).blackout = 2.2;
        this.sound.blackout(e.floor);
        break;
      case 'shutterDown':
        this.shake(0.3 * near);
        this.sound.shutter(e.floor);
        break;
      case 'shutterClosed':
        this.shake((e.trapped ? 0.75 : 0.35) * near);
        if (e.trapped) this.sound.boom(FLOOR.w / 2, e.floor, 0.7);
        break;
      case 'restored':
        this.sound.arrive(e.floor);
        break;
      case 'levelUp':
        this.landed = false;
        this.lightning = 1;
        this.sound.levelUp();
        break;
      case 'over':
        this.scare = { reason: e.reason, kind: e.kind, age: 0 };
        this.shake(1);
        this.sound.over(e.reason, e.kind);
        break;
    }
  }

  fire({ x, y, kind, part }) {
    const crit = part === 'head';
    const struck = kind === 'hurt' || kind === 'monster' || kind === 'infected';
    this.recoil = 1;
    this.kick = { x: rand(-1, 1), power: crit ? 1.2 : 1 };
    this.trauma = Math.max(this.trauma, Math.min(SHOT_TRAUMA_MAX, this.trauma + SHOT_TRAUMA));
    this.sound.shot();
    this.sound.impact({ x, y, kind, part });
    this.marks.push({ x, y, kind: crit ? 'crit' : 'hit', tint: crit ? 'head' : kind, age: 0 });
    if (struck) {
      this.marker = { crit, age: 0 };
    }
    if (kind === 'hurt') {
      this.shards(x, y, crit ? 20 : 11, 170);
      this.burst(x, y, SPARK, crit ? 12 : 5, 210);
    }
    if (kind === 'shutter') this.burst(x, y, SPARK, 9, 200);
    if (kind === 'miss' && x > 0 && x < FLOOR.w && y > 0) {
      this.holes.push({ x, y, shape: `hole${Math.ceil(rand(0, 4))}`, age: 0 });
      this.burst(x, y, DUST, 8, 150);
    }
  }

  death(e, near, distance) {
    if (e.actor === 'monster') {
      for (const [dx, dy, wait] of [[0, 30, 0], [-26, 8, 0.05], [24, 62, 0.1]]) {
        this.effects.push({ kind: 'death', x: e.x + dx, y: e.y + dy, side: dx < 0 ? -1 : 1, fps: 9, age: -wait });
      }
      this.shards(e.x, e.y + 70, e.cause === 'shutter' ? 60 : 44, 260);
      this.burst(e.x, e.y + 80, SPARK, 10, 240);
      this.shake(0.4 * near);
      this.sound.kill(e.id, e.x, e.floor);
      return;
    }
    this.burst(e.x, e.y + 24, BLOOD, 34, 210);
    this.sound.spray(e.x, e.floor, e.cause === 'shot');
    if (e.cause === 'shot') {
      // 여럿이 뭉쳐 있어도 누구를 잘못 쐈는지 알 수 있게, 죽은 그 자리에 글자를 띄운다
      const close = this.notes.filter((n) => n.age < 0.6 && Math.abs(n.x - e.x) < 90 && n.floor === e.floor).length;
      if (!e.infected) this.notes.push({ x: e.x, y: e.y + 60 + close * 14, floor: e.floor, age: 0 });
      return;
    }
    if (distance < 1) {
      this.shake(0.25);
      this.splats.push({ x: Math.random(), y: rand(0.25, 1), shape: `burst${Math.ceil(rand(1, 4))}`, age: 0 });
    }
  }

  shake(amount) {
    this.trauma = clamp(this.trauma + amount);
  }

  hear(floor, camera) {
    if (floor > camera + 0.8) this.cue.up = 1;
    if (floor < camera - 0.8) this.cue.down = 1;
  }

  burst(x, y, color, count, power) {
    for (let i = 0; i < count; i++) {
      this.bits.push({ x, y, vx: rand(-0.6, 0.6) * power, vy: rand(-0.1, 1) * power, size: Math.round(rand(2, 5)), age: 0, life: rand(0.4, 0.9), color });
    }
  }

  shards(x, y, count, power) {
    SHADOW.forEach((color, i) => this.burst(x, y, color, Math.ceil((count - i) / SHADOW.length), power));
  }

  // 바닥에서 그림자 가시가 솟는다
  erupt(x, floor, wait, fps) {
    this.effects.push({ kind: 'blast', x, y: floor * FLOOR.h + FLOOR.base - 4, side: Math.random() < 0.5 ? -1 : 1, fps, age: -wait });
  }

  flicker(floor) {
    const light = this.light(floor);
    if (this.time - light.last < FLICKER_GAP) return;
    light.last = this.time;
    light.flicker = 0;
    this.sound.flicker(floor);
  }

  light(floor) {
    this.lights[floor] ??= { value: 1, flicker: -1, next: rand(2, 14), last: -Infinity, blackout: 0 };
    return this.lights[floor];
  }

  // 그림에 비출 밝기 0~1. 번개가 치면 잠깐 밝아진다
  brightness(floor) {
    return clamp(this.light(floor).value / CALM_LIGHT + this.lightning * 0.25);
  }

  // ───────────── 매 프레임 ─────────────

  update(dt, game, camera) {
    this.time += dt;
    this.updateDanger(dt, game);
    this.updateLights(dt, game);
    this.updateMotion(dt, game, camera);

    for (const side of ['up', 'down']) this.cue[side] = Math.max(0, this.cue[side] - dt * 0.9);
    for (const m of this.marks) m.age += dt;
    this.marks = this.marks.filter((m) => m.age < IMPACT_TIME[m.kind]);
    for (const n of this.notes) n.age += dt;
    this.notes = this.notes.filter((n) => n.age < NOTE_TIME);
    for (const h of this.holes) h.age += dt;
    this.holes = this.holes.filter((h) => h.age < HOLE_TIME).slice(-40);
    if (this.marker && (this.marker.age += dt) > 0.24) this.marker = null;
    for (const s of this.splats) s.age += dt;
    this.splats = this.splats.filter((s) => s.age < 1.6).slice(-4);
    for (const b of this.bits) {
      b.age += dt;
      b.vy -= 520 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.bits = this.bits.filter((b) => b.age < b.life).slice(-400);
    for (const e of this.effects) e.age += dt;
    this.effects = this.effects.filter((e) => e.age * e.fps < 4);
    if (this.scare) this.scare.age += dt;
  }

  updateDanger(dt, game) {
    const sick = game.actors.filter((a) => a.infection).length;
    const threats = monstersAlive(game) + sick * 0.4;
    const crowd = staffAlive(game) / (game.floors.length * RULES.staffMin);
    let goal = threats / 4 + clamp(0.6 - crowd) + (timeLeft(game) < 15 ? 0.25 : 0);
    if (game.phase === 'build') goal = 0;
    this.danger = easeTo(this.danger, clamp(goal), 2.5, dt);
    this.sound.mood(this.danger);

    // 마지막 10초는 초침 소리로 센다
    const left = Math.ceil(timeLeft(game));
    if (left !== this.second && left <= 10 && left > 0 && game.phase === 'play' && !game.over) this.sound.second(left <= 3);
    this.second = left;

    this.beat = Math.max(0, this.beat - dt * 3.2);
    this.nextBeat -= dt;
    if (this.nextBeat <= 0) {
      this.nextBeat = 1.15 - this.danger * 0.75;
      if (this.danger > 0.12) {
        this.beat = 1;
        this.sound.heartbeat(this.danger);
      }
    }
  }

  // 평소에도 가끔 깜빡이고(헛것일 수도 있다), 증상을 보이는 직원이 있으면 잦아지고, 괴물이 있으면 어두워진다.
  updateLights(dt, game) {
    this.nextBlackout -= dt;
    if (this.nextBlackout <= 0) {
      this.nextBlackout = rand(9, 18) - Math.min(5, game.params.level * 0.5);
      if (game.params.level >= 2 && game.phase === 'play') {
        const hunted = game.actors.filter((a) => a.type === 'monster').map((a) => a.floor);
        const floor = hunted.length > 0 && Math.random() < 0.6 ? hunted[0] : Math.floor(Math.random() * game.floors.length);
        this.light(floor).blackout = rand(2, 3.6);
        this.sound.blackout(floor);
      }
    }
    for (const f of game.floors) {
      const l = this.light(f.index);
      const here = game.actors.filter((a) => a.floor === f.index);
      const monster = here.some((a) => a.type === 'monster');
      const sickness = Math.max(0, ...here.map((a) => (a.infection ? a.infection.t / a.infection.total : 0)));
      let goal = f.devastated ? 0.5 : monster ? 0.8 : CALM_LIGHT - sickness * 0.25;

      l.next -= dt;
      if (l.next <= 0) {
        this.flicker(f.index);
        l.next = monster ? rand(0.9, 2) : sickness > 0 ? rand(0.8, 2.4) - sickness * 0.4 : rand(7, 22);
      }
      if (l.flicker >= 0) {
        l.flicker += dt;
        const [off1, on, off2] = FLICKER;
        if (l.flicker < off1 || (l.flicker > off1 + on && l.flicker < off1 + on + off2)) goal = 0.12;
        else if (l.flicker > off1 + on + off2) l.flicker = -1;
      }
      if (l.blackout > 0) {
        l.blackout -= dt;
        goal = 0.04;
      }
      l.value = easeTo(l.value, goal, 45, dt);
    }
    this.nextLightning -= dt;
    this.lightning = Math.max(0, this.lightning - dt * 3);
    if (this.nextLightning <= 0) {
      this.nextLightning = rand(7, 17);
      this.lightning = 1;
      this.sound.thunder();
    }
  }

  updateMotion(dt, game, camera) {
    this.nextStep -= dt;
    if (this.nextStep <= 0) {
      this.nextStep = 0.3;
      const heavy = game.actors.filter((a) => a.type === 'monster' && MOVING.has(a.state) && Math.abs(a.floor - camera) < 1.2);
      if (heavy.length > 0) {
        this.trauma = Math.max(this.trauma, 0.3);
        // 떠다니는 괴물은 발소리가 없다
        for (const m of heavy) if (!ROOMS[m.kind].monster.flies) this.sound.step(m.x, m.floor);
      }
    }
    if (game.phase === 'build' && !this.landed && this.buildProgress(game) >= LANDING) {
      this.landed = true;
      this.shake(1);
      this.sound.boom(FLOOR.w / 2, game.floors.length - 1);
      const y = (game.floors.length - 1) * FLOOR.h + 6;
      for (let x = 0; x < FLOOR.w; x += 10) this.burst(x, y, DUST, 2, 160);
    }
    this.recoil = Math.max(0, this.recoil - dt * 8);
    this.kick.power = Math.max(0, this.kick.power - dt * 7);
    this.punch = this.recoil * this.recoil * 0.045;
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const power = this.trauma * this.trauma;
    const t = this.time;
    const kick = this.kick.power * this.kick.power;
    this.offset.x = power * 9 * (Math.sin(t * 61) * 0.6 + Math.sin(t * 97 + 1) * 0.4) + kick * KICK.x * this.kick.x;
    this.offset.y = power * 8 * (Math.sin(t * 73 + 2) * 0.6 + Math.sin(t * 113) * 0.4) + kick * KICK.y;
  }

  // 맞은 자리의 고리가 지금 몇 번째 그림인지(1~4)
  impactFrame(m) {
    return Math.min(4, 1 + Math.floor((m.age / IMPACT_TIME[m.kind]) * 4.6));
  }

  buildProgress(game) {
    return game.phase === 'build' ? 1 - game.buildLeft / RULES.buildTime : 1;
  }

  // 새로 쌓이는 층이 아직 떠 있는 높이
  dropHeight(game, floor) {
    if (floor !== game.floors.length - 1) return 0;
    const fall = clamp(this.buildProgress(game) / LANDING);
    return 420 * (1 - fall * fall);
  }
}
