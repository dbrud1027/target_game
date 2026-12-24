// 사무실에서 날 법한 소리. 방마다 깔리는 공기 소리 위에, 일하는 직원과 물건이 가끔 소리를 낸다.
// 직원이 사라진 층에서는 키보드와 마우스 소리도 사라진다.
import { REACH } from './audio.js';
import { FLOOR, ROOMS } from './config.js';
import { seatOf } from './geometry.js';

const TONE = 0.085;
const GAP = [1.1, 3.4]; // 한 층에서 다음 소리가 나기까지(초)
const TITLE_DESKS = [70, 130, 200, 340, 410, 480]; // 타이틀 그림의 사무실에서 소리가 나는 자리

// 방 → [무엇, 얼마나 자주(비율), 크기, 나는 자리 x]. 자리가 없으면 그 방에서 일하는 직원의 자리에서 난다
const LIFE = {
  office: [['typing', 6, 0.62], ['click', 3, 0.42], ['chair', 0.8, 0.3], ['paper', 1, 0.3], ['printer', 0.8, 0.32, 223]],
  meeting: [['typing', 3, 0.54], ['click', 2, 0.36], ['paper', 2.4, 0.36], ['chair', 1.6, 0.36], ['cup', 0.8, 0.28, 230]],
  pantry: [['drip', 4, 0.36, 137], ['cup', 3, 0.36], ['can', 0.5, 0.24, 331], ['beep', 0.8, 0.22, 223], ['chair', 1, 0.3, 440]],
  server: [['beep', 3, 0.2, 150], ['beep', 2, 0.17, 400], ['typing', 1.6, 0.46], ['click', 0.6, 0.3], ['flicker', 0.8, 0.2, 270]],
  lounge: [['arcade', 1.2, 0.2, 82], ['can', 1.6, 0.32, 492], ['click', 1.6, 0.26], ['chair', 1, 0.3], ['paper', 1.4, 0.3]],
  archive: [['paper', 4, 0.36], ['book', 2, 0.42], ['wood', 1.8, 0.34, 155], ['typing', 0.8, 0.46, 424]],
  executive: [['bubbles', 2.4, 0.3, 355], ['wood', 1.8, 0.36, 255], ['paper', 1.6, 0.32], ['click', 1.6, 0.34]],
};
const PHONES = { office: 130, executive: 230 }; // 전화기가 있는 방과 그 자리
const CALL = [100, 190]; // 전화가 울리고 다음 전화까지(초). 건물 전체에서 한 대만 울린다
const VARIANTS = { click: ['click1', 'click1', 'click2'], paper: ['paper1', 'paper2'], flicker: ['flicker1', 'flicker2'] };

const rand = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export class Ambience {
  constructor(sound) {
    this.sound = sound;
    this.reset();
  }

  reset() {
    this.floors = []; // 층 → { tone, next, status }
    this.nextCall = rand(45, 110);
    this.voices = new Map(); // 직원과 괴물 → 다음에 목소리를 낼 때까지 남은 시간
  }

  // 게임 중 매 프레임. director 는 층의 전등이 얼마나 켜져 있는지 알려 준다
  update(dt, game, camera, director) {
    const { sound } = this;
    if (!sound.ctx) return;
    for (const f of game.floors) {
      const state = (this.floors[f.index] ??= { next: rand(0.3, 2), status: f.status });
      if (f.status === 'opening' && state.status !== 'opening') sound.shutter(f.index, true);
      state.status = f.status;
      const near = Math.abs(f.index - camera) < REACH;
      const room = ROOMS[f.room].id;
      const dark = director.light(f.index).blackout > 0;
      this.hum(state, near, room, f.index, dark ? 0.12 : f.status === 'open' ? 1 : 0.35);
      if (!near) continue;
      state.next -= dt;
      if (state.next > 0 || dark || f.status !== 'open') continue;
      state.next = rand(...GAP);
      const workers = game.actors.filter((a) => a.floor === f.index && a.type === 'human' && !a.infection && a.state === 'work');
      this.live(room, f.index, workers.map((a) => ({ x: a.x, sits: Boolean(seatOf(a)) })));
    }
    this.speak(dt, game, camera);
    this.call(dt, game, camera);
  }

  // 아주 가끔 들리는 층에서 전화가 울린다
  call(dt, game, camera) {
    this.nextCall -= dt;
    if (this.nextCall > 0) return;
    const floor = game.floors.find((f) => ROOMS[f.room].id in PHONES && f.status === 'open' && Math.abs(f.index - camera) < REACH);
    if (!floor) return;
    this.nextCall = rand(...CALL);
    this.sound.at('phone', PHONES[ROOMS[floor.room].id], floor.index, { gain: 0.22 });
  }

  // 타이틀 화면의 사무실. 수십 명이 일하는 중이라 소리가 더 잦다
  title(dt) {
    if (!this.sound.ctx) return;
    const state = (this.floors[0] ??= { next: 0.2 });
    this.sound.listen(0);
    this.hum(state, true, 'office', 0, 1);
    state.next -= dt;
    if (state.next > 0) return;
    state.next = rand(0.35, 1.5);
    if (Math.random() < 0.07) this.sound.flicker(0);
    this.live('office', 0, [{ x: pick(TITLE_DESKS), sits: true }], 0.7);
  }

  // 방마다 깔리는 공기 소리. 정전되면 확 줄어든다
  hum(state, near, room, floor, level) {
    const { sound } = this;
    if (near && !sound.spots.has(state.tone) && sound.buffers[`tone_${room}`]) {
      state.tone = sound.spot(FLOOR.w / 2, floor, { gain: TONE * level, held: true });
      sound.play(`tone_${room}`, state.tone, { loop: true });
    }
    if (!sound.spots.has(state.tone)) return;
    if (!near) sound.silence(state.tone);
    else if (state.tone.gain !== TONE * level) {
      state.tone.gain = TONE * level;
      sound.tune(state.tone);
    }
  }

  live(room, floor, workers, loud = 1) {
    const seated = workers.filter((w) => w.sits);
    const able = LIFE[room].filter(([what, , , x]) => x !== undefined || (what === 'typing' && room !== 'server' ? seated : workers).length > 0);
    let at = Math.random() * able.reduce((sum, [, weight]) => sum + weight, 0);
    const found = able.find(([, weight]) => (at -= weight) <= 0);
    if (!found) return;
    const [what, , gain, x = pick(what === 'typing' && seated.length > 0 ? seated : workers).x] = found;
    if (what === 'typing') this.type(x, floor, gain * loud);
    else this.sound.at(pick(VARIANTS[what] ?? [what]), x, floor, { gain: gain * loud, rate: rand(0.94, 1.07) });
  }

  // 키보드를 한바탕 두드린다. 글쇠마다 간격과 소리가 다르고, 가끔 긴 글쇠(띄어쓰기)를 친다
  type(x, floor, gain) {
    const { sound } = this;
    const spot = sound.spot(x, floor, { gain });
    if (!spot) return;
    let delay = 0;
    const count = Math.round(rand(5, 17));
    for (let i = 0; i < count; i++) {
      const long = i === count - 1 || Math.random() < 0.13;
      sound.play(long ? 'space' : `key${Math.ceil(rand(0, 5))}`, spot, { gain: rand(0.55, 1), rate: rand(0.95, 1.06), delay });
      delay += Math.random() < 0.12 ? rand(0.22, 0.5) : rand(0.07, 0.17);
    }
  }

  // 증상을 보이는 직원은 앓는 소리를, 괴물은 그르렁거리는 소리를 낸다. 화면 밖에서도 귀로 찾을 수 있다
  speak(dt, game, camera) {
    const alive = new Map();
    for (const a of game.actors) {
      const monster = a.type === 'monster';
      if (!monster && !a.infection) continue;
      const left = (this.voices.get(a.id) ?? (monster ? rand(2, 4) : 0)) - dt;
      if (left > 0 || Math.abs(a.floor - camera) > REACH || a.state === 'charge') {
        alive.set(a.id, Math.max(0.2, left));
        continue;
      }
      if (monster) this.sound.growl(a.x, a.floor, a.kind);
      else this.sound.groan(a.x, a.floor, a.look);
      alive.set(a.id, monster ? rand(3, 6) : rand(1.4, 2.6));
    }
    this.voices = alive;
  }
}
