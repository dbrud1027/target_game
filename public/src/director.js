// 공포 연출 담당. 규칙에는 손대지 않고, 규칙이 알려 준 사건을 흔들림·조명·핏자국·소리로 바꾼다.
import { FLOOR, RULES } from './config.js';
import { monstersAlive, staffAlive, timeLeft } from './sim.js';

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const rand = (min, max) => min + Math.random() * (max - min);
const easeTo = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

// 전등이 꺼졌다 켜지는 한 번의 깜빡임(초). 한 번에 두 번만 꺼지고 간격을 둬서 과한 점멸을 피한다.
const FLICKER = [0.07, 0.09, 0.13];
const FLICKER_GAP = 1.15; // 같은 층이 다시 깜빡이기까지 최소 간격. 1초에 3번 넘게 꺼지지 않게 한다
const LANDING = 0.42; // 새 층이 바닥에 닿는 시점(증축 시간 대비)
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
    this.offset = { x: 0, y: 0 }; // 지금 화면이 밀린 정도. 명중 판정도 같은 값을 쓴다
    this.danger = 0; // 위기감 0~1. 심장 박동과 붉은 테두리의 세기
    this.beat = 0;
    this.nextBeat = 1;
    this.nextStep = 0;
    this.lights = [];
    this.nextBlackout = rand(9, 16);
    this.lightning = 0;
    this.nextLightning = rand(4, 9);
    this.cue = { up: 0, down: 0 }; // 화면 밖 위아래에서 난 소리
    this.bits = [];
    this.marks = [];
    this.splats = []; // 조준경에 튄 피
    this.scare = null; // 리타이어 순간의 연출 { reason, age }
  }

  // ───────────── 사건 → 연출 ─────────────

  event(e, game, camera) {
    const distance = e.floor === undefined ? 0 : Math.abs(e.floor - camera);
    const near = clamp(1.2 - distance * 0.35, 0.15, 1);
    switch (e.type) {
      case 'shot':
        this.recoil = 1;
        this.shake(0.12);
        this.sound.shot();
        this.marks.push({ x: e.x, y: e.y, age: 0, kind: e.part === 'head' ? 'head' : e.kind });
        if (e.kind === 'hurt') this.burst(e.x, e.y, '#c22333', e.part === 'head' ? 12 : 6, 120);
        if (e.kind === 'hurt' || e.kind === 'monster') this.sound.hit(e.part === 'head');
        break;
      case 'death':
        this.death(e, near, distance);
        break;
      case 'transform':
        this.shake(0.55 * near);
        this.sound.roar(near);
        this.burst(e.x, e.y + 40, '#6fae4a', 26, 190);
        this.hear(e.floor, camera);
        this.flicker(this.light(e.floor));
        break;
      case 'grab':
        this.sound.scream(near * 0.7);
        this.hear(e.floor, camera);
        break;
      case 'charge':
        this.sound.siren();
        break;
      case 'blast':
        this.shake(near);
        this.sound.boom(near);
        for (let x = e.left; x < e.right; x += 9) this.burst(x, e.floor * FLOOR.h + 24, '#ff7a3d', 3, 260);
        this.light(e.floor).blackout = 2.2;
        break;
      case 'shutterDown':
        this.shake(0.3 * near);
        this.sound.shutter(near);
        break;
      case 'shutterClosed':
        this.shake((e.trapped ? 0.75 : 0.35) * near);
        if (e.trapped) this.sound.boom(near);
        break;
      case 'levelUp':
        this.landed = false;
        this.lightning = 1;
        this.sound.levelUp();
        break;
      case 'over':
        this.scare = { reason: e.reason, age: 0 };
        this.shake(1);
        this.sound.over(e.reason);
        break;
    }
  }

  death(e, near, distance) {
    if (e.actor === 'monster') {
      this.burst(e.x, e.y + 70, '#d13a48', e.cause === 'shutter' ? 60 : 44, 260);
      this.burst(e.x, e.y + 50, '#5a0f18', 16, 170);
      this.shake(0.4 * near);
      this.sound.kill(near);
      return;
    }
    this.burst(e.x, e.y + 18, '#c7352b', 18, 150);
    if (e.cause === 'shot') return;
    this.sound.scream(near);
    if (distance < 1) {
      this.shake(0.25);
      for (let i = 0; i < 3; i++) this.splats.push({ x: rand(0, 1), y: rand(0, 1), r: rand(8, 26), age: 0 });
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
      this.bits.push({ x, y, vx: rand(-0.6, 0.6) * power, vy: rand(-0.1, 1) * power, size: rand(2, 5), age: 0, life: rand(0.4, 0.9), color });
    }
  }

  flicker(light) {
    if (this.time - light.last < FLICKER_GAP) return;
    light.last = this.time;
    light.flicker = 0;
  }

  light(floor) {
    this.lights[floor] ??= { value: 1, flicker: -1, next: rand(2, 14), last: -Infinity, blackout: 0 };
    return this.lights[floor];
  }

  // ───────────── 매 프레임 ─────────────

  update(dt, game, camera) {
    this.time += dt;
    this.updateDanger(dt, game);
    this.updateLights(dt, game);
    this.updateMotion(dt, game, camera);

    for (const side of ['up', 'down']) this.cue[side] = Math.max(0, this.cue[side] - dt * 0.9);
    for (const m of this.marks) m.age += dt;
    this.marks = this.marks.filter((m) => m.age < 0.4);
    for (const s of this.splats) s.age += dt;
    this.splats = this.splats.filter((s) => s.age < 2.2).slice(-14);
    for (const b of this.bits) {
      b.age += dt;
      b.vy -= 520 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.bits = this.bits.filter((b) => b.age < b.life).slice(-400);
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
        this.sound.buzz(0.7);
      }
    }
    for (const f of game.floors) {
      const l = this.light(f.index);
      const here = game.actors.filter((a) => a.floor === f.index);
      const monster = here.some((a) => a.type === 'monster');
      const sickness = Math.max(0, ...here.map((a) => (a.infection ? a.infection.t / a.infection.total : 0)));
      let goal = f.devastated ? 0.3 : monster ? 0.5 : 0.94 - sickness * 0.25;

      l.next -= dt;
      if (l.next <= 0) {
        this.flicker(l);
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
        this.sound.step(1);
      }
    }
    if (game.phase === 'build' && !this.landed && this.buildProgress(game) >= LANDING) {
      this.landed = true;
      this.shake(1);
      this.sound.boom(1);
      const y = (game.floors.length - 1) * FLOOR.h + 6;
      for (let x = 0; x < FLOOR.w; x += 10) this.burst(x, y, '#8d909c', 2, 160);
    }
    this.recoil = Math.max(0, this.recoil - dt * 9);
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const power = this.trauma * this.trauma;
    const t = this.time;
    this.offset.x = power * 9 * (Math.sin(t * 61) * 0.6 + Math.sin(t * 97 + 1) * 0.4);
    this.offset.y = power * 8 * (Math.sin(t * 73 + 2) * 0.6 + Math.sin(t * 113) * 0.4) + this.recoil * 2.2;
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
