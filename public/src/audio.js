// 소리를 들려주는 곳. 파형은 synth.js, 배경 음악은 music.js, 사무실에서 가끔 나는 소리는 ambience.js, 엔딩의 비와 바람은 aftermath.js 가 맡는다.
// 귀는 지금 보고 있는 층 한가운데에 있다. 그 층의 소리는 크고 또렷하고, 바로 위아래 층은 작고 먹먹하고, 그보다 먼 층은 들리지 않는다.
// 난 자리에 따라 좌우와 위아래에서 들린다.
import { Aftermath } from './aftermath.js';
import { FLOOR, ROOMS } from './config.js';
import { Music } from './music.js';
import { load, loadNumber, save } from './storage.js';
import { RATE, RECIPES, build } from './synth.js';

const LOUDEST = 0.9;
const VOICES = { shots: 3, spots: 36 }; // 한꺼번에 울리는 총성의 여운과, 건물 안 소리의 수
const BULLET = 0.05; // 총성이 난 뒤 총알이 닿기까지. 맞는 소리가 총성에 묻히지 않는다
const EAR = { x: 1.8, y: 1.3, z: -1.2, pan: 0.55 }; // 건물 끝까지의 가로 거리, 한 층의 높이, 건물까지의 거리, 좌우를 더 벌리는 정도
export const REACH = 1.7; // 이만큼 떨어진 층부터는 들리지 않는다. 바로 위아래 층(1)까지만 들린다
const NEXT = { gain: 0.4, cutoff: 3000 }; // 바로 위아래 층의 크기와, 벽과 바닥을 지나고 남는 높은 소리의 한계(Hz)
const SCENES = {
  title: { world: 1, veil: 18000 },
  guide: { world: 0.3, veil: 900 },
  playing: { world: 1, veil: 18000 },
  pause: { world: 0.2, veil: 420 },
  silence: { world: 0, veil: 420 }, // START 를 쏜 뒤와 엔딩. 건물의 소리도 음악도 없다
};
const ROAR_PITCH = [0.82, 1.06, 0.92, 1.24, 1.16, 0.97, 0.76]; // 괴물마다 목소리의 높낮이가 다르다

const rand = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function hearing(distance) {
  const d = Math.abs(distance);
  const fade = Math.min(1, Math.max(0, (REACH - d) / (REACH - 1)));
  return { gain: NEXT.gain ** Math.min(1, d) * fade, cutoff: 18000 * (NEXT.cutoff / 18000) ** Math.min(1, d) };
}

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = load('muted') === '1';
    this.volume = loadNumber('volume', 0, 1, 0.7);
    this.buffers = {};
    this.stage = 'title';
    this.ear = 0; // 귀가 있는 층(실수)
    this.spots = new Set();
    this.shots = [];
    this.charges = new Map(); // 폭주를 모으는 괴물 → 그 소리
    this.aftermath = new Aftermath(this);
    this.prepare();
  }

  // 소리의 원본은 화면이 뜨는 동안 따로 만들어 둔다. 작업자를 쓸 수 없는 환경이면 화면이 쉴 때 하나씩 만든다
  prepare() {
    const names = Object.keys(RECIPES);
    const slowly = () => {
      const name = names.find((n) => !this.buffers[n]);
      if (!name) return;
      this.keep(name, build(name));
      setTimeout(slowly, 30);
    };
    try {
      const worker = new Worker(new URL('./synth-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        this.keep(data.name, data.channels);
        if (names.every((n) => this.buffers[n])) worker.terminate();
      };
      worker.onerror = slowly;
    } catch {
      slowly();
    }
  }

  keep(name, channels) {
    const buffer = new AudioBuffer({ length: channels[0].length, numberOfChannels: channels.length, sampleRate: RATE });
    channels.forEach((data, i) => buffer.copyToChannel(data, i));
    this.buffers[name] = buffer;
    if (name === 'office' && this.room) this.room.buffer = buffer;
    if (name === 'hall') this.music?.setHall(buffer);
  }

  get ready() {
    return Object.keys(RECIPES).every((name) => this.buffers[name]);
  }

  // 켜자마자 소리를 낼 수 있으면 바로 낸다. exe 는 허용된 채로 창을 띄우고, 보통의 브라우저는 처음 누를 때까지 막는다(start)
  async wake() {
    const ctx = new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' });
    await Promise.race([ctx.resume(), new Promise((give) => setTimeout(give, 1500))]); // 막혀 있으면 resume 이 끝나지 않는다
    if (ctx.state === 'running' && !this.ctx) this.start(ctx);
    else ctx.close();
  }

  // 브라우저는 유저가 무언가를 누른 뒤에만 소리를 허용하므로, 누를 때마다 부른다
  start(ctx) {
    if (!this.ctx) this.connect(ctx ?? new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' }));
    this.resume();
  }

  // 건물(world)·음악·총성과 버튼(front) → 한꺼번에 커져도 찢어지지 않게 누르는 장치 → 음량
  connect(ctx) {
    this.ctx = ctx;
    this.master = new GainNode(ctx, { gain: this.loudness });
    this.master.connect(ctx.destination);
    this.sum = new DynamicsCompressorNode(ctx, { threshold: -9, knee: 6, ratio: 14, attack: 0.001, release: 0.14 });
    this.sum.connect(this.master);
    this.front = new GainNode(ctx);
    this.front.connect(this.sum);
    this.veil = new BiquadFilterNode(ctx, { type: 'lowpass', Q: 0.4 });
    this.world = new GainNode(ctx);
    this.world.connect(this.veil).connect(this.sum);
    this.room = new ConvolverNode(ctx, { disableNormalization: true, buffer: this.buffers.office ?? null });
    this.room.connect(this.world);
    this.echo = new GainNode(ctx, { gain: 0.32 });
    this.echo.connect(this.room);
    this.duck = new GainNode(ctx); // 총을 쏘는 순간에는 음악이 물러난다
    this.duck.connect(this.sum);
    this.music = new Music(ctx, this.buffers, this.duck);
    new PannerNode(ctx, { panningModel: 'HRTF' }); // 브라우저가 3D 소리용 자료를 미리 읽어 두게 한다. 읽기 전의 소리는 들리지 않는다
    this.scene(this.stage);
  }

  resume() {
    if (this.ctx?.state === 'suspended') this.ctx.resume();
  }

  suspend() {
    if (this.ctx?.state === 'running') this.ctx.suspend();
  }

  // 값을 뚝 끊기지 않게 옮긴다
  ease(param, value, time) {
    param.setTargetAtTime(value, this.ctx.currentTime, time);
  }

  // ───────────── 음량과 화면 ─────────────

  get loudness() {
    return this.muted ? 0 : this.volume * LOUDEST;
  }

  setMuted(muted) {
    this.muted = muted;
    save('muted', muted ? 1 : 0);
    if (this.ctx) this.ease(this.master.gain, this.loudness, 0.003); // 켜면서 누른 버튼 소리의 앞부분이 잘리지 않게 빠르게
  }

  setVolume(volume) {
    this.volume = volume;
    save('volume', volume);
    if (this.ctx) this.ease(this.master.gain, this.loudness, 0.01);
  }

  scene(name) {
    if (!SCENES[name] || name === this.music?.now) return;
    this.aftermath.stop();
    if (name !== this.stage && !(name === 'playing' && this.stage === 'pause') && name !== 'pause') this.clear();
    this.stage = name;
    if (!this.ctx) return;
    this.ease(this.world.gain, SCENES[name].world, 0.15);
    this.ease(this.veil.frequency, SCENES[name].veil, 0.1);
    // 멈춘 동안에는 폭주를 모으는 소리도 멈춰 있다가 이어진다
    for (const { source, rate } of this.charges.values()) source.playbackRate.value = name === 'pause' ? 0 : rate;
    this.music.scene(name);
  }

  // 울리고 있는 건물 안 소리를 모두 거둔다
  clear(time) {
    for (const spot of this.spots) this.silence(spot, time);
    this.charges.clear();
  }

  // 매 프레임. 층을 옮기면 울리고 있던 소리도 크기와 방향이 함께 바뀐다
  listen(floor) {
    if (!this.ctx) return;
    this.music.update();
    this.aftermath.update();
    if (floor === this.ear) return;
    this.ear = floor;
    for (const spot of this.spots) this.tune(spot);
  }

  mood(danger) {
    this.music?.setDanger(danger);
  }

  // ───────────── 소리 하나 ─────────────

  // 건물 안에 소리 나는 자리를 만든다. held 는 소리가 끝나도 남겨 둘 자리
  spot(x, floor, { gain = 1, held = false } = {}) {
    if (!this.ctx || (!held && this.spots.size >= VOICES.spots)) return null;
    const { ctx } = this;
    const spot = {
      x, floor, gain, held, playing: 0, sources: [],
      level: new GainNode(ctx, { gain: 0 }),
      wall: new BiquadFilterNode(ctx, { type: 'lowpass', Q: 0.4 }),
      head: new PannerNode(ctx, { panningModel: 'HRTF', rolloffFactor: 0, positionZ: EAR.z }),
      side: new StereoPannerNode(ctx), // 낮은 소리는 귀 사이의 차이가 거의 없어, 스피커에서도 방향이 느껴지게 좌우를 더 벌린다
    };
    spot.level.connect(spot.wall).connect(spot.head).connect(spot.side).connect(this.world);
    spot.wall.connect(this.echo);
    this.spots.add(spot);
    this.tune(spot, true);
    return spot;
  }

  tune(spot, now = false) {
    const away = spot.floor - this.ear;
    const { gain, cutoff } = hearing(away);
    const across = (spot.x - FLOOR.w / 2) / (FLOOR.w / 2); // -1 왼쪽 끝, 1 오른쪽 끝
    for (const [param, value] of [
      [spot.level.gain, spot.gain * gain],
      [spot.wall.frequency, cutoff],
      [spot.head.positionX, across * EAR.x],
      [spot.head.positionY, away * EAR.y],
      [spot.side.pan, across * EAR.pan],
    ]) {
      if (now) param.value = value;
      else this.ease(param, value, 0.05);
    }
  }

  silence(spot, time = 0.08) {
    this.spots.delete(spot);
    spot.held = false;
    this.ease(spot.level.gain, 0, time);
    for (const source of spot.sources) source.stop(this.ctx.currentTime + time * 6);
    if (spot.playing === 0) this.unplug(spot);
  }

  unplug(spot) {
    this.spots.delete(spot);
    spot.side.disconnect();
    spot.wall.disconnect();
  }

  // 자리(spot)나 버스(out)에서 원본을 한 번 울린다
  play(name, out, { gain = 1, rate = 1, delay = 0, loop = false } = {}) {
    const buffer = this.buffers[name];
    if (!this.ctx || !buffer || !out) return null;
    const source = new AudioBufferSourceNode(this.ctx, { buffer, loop, playbackRate: rate });
    const level = new GainNode(this.ctx, { gain });
    const spot = out.level && out;
    source.connect(level).connect(spot ? spot.level : out);
    source.start(this.ctx.currentTime + delay, loop ? Math.random() * buffer.duration : 0);
    if (spot) {
      spot.playing++;
      spot.sources.push(source);
      source.onended = () => {
        if (--spot.playing === 0 && !spot.held) this.unplug(spot);
      };
    }
    return { source, level, rate };
  }

  // 건물 안 (x, 층)에서 한 번 울린다. 들리지 않는 층의 소리는 만들지 않는다. always 는 나중에 그 층으로 가면 들려야 하는 긴 소리
  at(name, x, floor, { gain, always = false, ...how } = {}) {
    if (!this.buffers[name] || (!always && hearing(floor - this.ear).gain < 0.02)) return null;
    return this.play(name, this.spot(x, floor, { gain }), how);
  }

  // ───────────── 총 ─────────────

  shot(gain = 1) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // 연사하면 앞서 쏜 총성의 여운이 비켜 주어, 한 발 한 발이 또렷하게 들린다
    for (const { level } of this.shots) level.gain.setTargetAtTime(0.22, now, 0.02);
    const voice = this.play(pick(['shot1', 'shot2', 'shot3']), this.front, { gain, rate: rand(0.95, 1.05) });
    if (!voice) return;
    this.shots.push(voice);
    while (this.shots.length > VOICES.shots) {
      const { source, level } = this.shots.shift();
      level.gain.setTargetAtTime(0, now, 0.015);
      source.stop(now + 0.12);
    }
    this.duck.gain.cancelScheduledValues(now);
    this.duck.gain.setTargetAtTime(0.5, now, 0.008);
    this.duck.gain.setTargetAtTime(1, now + 0.14, 0.3);
  }

  // 총알이 맞은 자리의 소리
  impact({ kind, part, x, y }) {
    const floor = Math.floor(y / FLOOR.h);
    const flesh = part === 'head' ? 'skull' : pick(['thud1', 'thud2']);
    const inside = x > 0 && x < FLOOR.w && y > 0;
    const [name, gain] = { shutter: ['clang', 0.6], miss: [inside && pick(['wall1', 'wall2']), 0.5] }[kind] ?? [flesh, 1.1];
    if (name) this.at(name, x, floor, { gain, rate: rand(0.92, 1.1), delay: BULLET });
    if (kind === 'human') this.play('toll', this.front, { gain: 0.32, rate: 1.19, delay: 0.12 }); // 쏘면 안 될 사람을 쐈다
  }

  // 타이틀의 START 버튼을 쏜다. 음악과 사무실 소리가 그 순간 모두 끊기고 총성만 남는다
  bang() {
    this.music?.cut();
    this.clear(0.015);
    this.hush();
    this.shot(1.1);
  }

  // ───────────── 괴물과 직원 ─────────────

  roar(x, floor, kind) {
    this.at(pick(['roar1', 'roar2']), x, floor, { gain: 1, rate: ROAR_PITCH[kind] * rand(0.95, 1.05) });
  }

  growl(x, floor, kind) {
    this.at(pick(['growl1', 'growl2']), x, floor, { gain: 0.42, rate: ROAR_PITCH[kind] * rand(0.92, 1.08) });
  }

  // 직원의 목소리는 변이할 때 앓는 소리 하나뿐이다. 붙잡히거나 죽을 때는 소리를 내지 않는다
  groan(x, floor, look) {
    this.at(look === 'woman' ? 'groanWoman' : 'groanMan', x, floor, { gain: 0.5, rate: rand(0.9, 1.08) });
  }

  step(x, floor) {
    this.at(pick(['stomp1', 'stomp2']), x, floor, { gain: 0.46, rate: rand(0.9, 1.1) });
  }

  // 직원의 피가 뿌려진다. 총에 맞았으면 총알이 닿는 순간에, 한꺼번에 여럿이 죽으면 조금씩 어긋나게
  spray(x, floor, shot) {
    this.at(pick(['spray1', 'spray2', 'spray3']), x, floor, { gain: 0.95, rate: rand(0.9, 1.1), delay: shot ? BULLET : rand(0, 0.1) });
  }

  // 괴물이 그림자 조각으로 흩어진다. 힘을 모으고 있었다면 그 소리도 끊긴다
  kill(id, x, floor) {
    this.at('dissolve', x, floor, { gain: 0.95, rate: rand(0.94, 1.08), delay: BULLET });
    this.uncharge(id);
  }

  // 폭주를 모으는 소리. 터지는 순간에 맞춰 부풀어 오른다
  charge(id, x, floor, seconds) {
    if (!this.buffers.charge) return;
    const voice = this.at('charge', x, floor, { gain: 0.95, always: true, rate: this.buffers.charge.duration / seconds });
    if (voice) this.charges.set(id, voice);
  }

  uncharge(id) {
    const voice = this.charges.get(id);
    if (!voice) return;
    this.charges.delete(id);
    this.ease(voice.level.gain, 0, 0.03);
    voice.source.stop(this.ctx.currentTime + 0.25);
  }

  boom(x, floor, gain = 1) {
    this.at('boom', x, floor, { gain });
  }

  // 폭주가 터진다. 모으던 소리는 여기서 끝난다
  blast(id, x, floor) {
    this.charges.delete(id);
    this.boom(x, floor);
  }

  heartbeat(danger) {
    this.play('heart', this.front, { gain: 0.22 + danger * 0.5, rate: 0.95 + danger * 0.2 });
  }

  // ───────────── 건물 ─────────────

  shutter(floor, up = false) {
    this.at('shutter', FLOOR.w / 2, floor, { gain: up ? 0.5 : 0.85, rate: up ? 1.2 : 1 });
  }

  // 새 직원이 엘리베이터로 출근한다
  arrive(floor) {
    this.at('elevator', FLOOR.stairX, floor, { gain: 0.55 });
  }

  flicker(floor) {
    this.at(pick(['flicker1', 'flicker2']), rand(FLOOR.roomLeft, FLOOR.roomRight), floor, { gain: 0.4, rate: rand(0.96, 1.05) });
  }

  blackout(floor) {
    this.at('powerDown', FLOOR.w / 2, floor, { gain: 0.8 });
  }

  // 번쩍인 뒤 조금 늦게 바깥에서 들려온다
  thunder() {
    this.play(pick(['thunder1', 'thunder2']), this.world, { gain: rand(0.35, 0.6), rate: rand(0.85, 1.1), delay: rand(0.25, 0.9) });
  }

  second(last) {
    this.play('second', this.front, { gain: last ? 0.55 : 0.34, rate: last ? 1.25 : 1 });
  }

  // 새 층이 하늘에서 내려온다. 바닥에 닿을 때의 굉음은 연출(director.js)이 따로 부른다
  levelUp() {
    this.play('toll', this.front, { gain: 0.5 });
    this.play('descend', this.front, { gain: 0.7 });
  }

  over(reason, kind) {
    this.music?.cut();
    this.play('boom', this.front, { gain: 0.9 });
    this.play('toll', this.front, { gain: 0.8, rate: 0.84, delay: 0.1 });
    if (reason === 'wiped') this.play('roar1', this.front, { gain: 0.9, rate: ROAR_PITCH[kind % ROOMS.length] });
    else this.play('heart', this.front, { gain: 0.8, rate: 0.7, delay: 0.5 });
  }

  // 게임 오버 연출: 괴물의 손이 다가와 화면을 움켜쥔다 / 감옥 창살이 내려와 꽂힌다
  swoop() {
    this.play('swoop', this.front, { gain: 0.95 });
  }

  grab() {
    this.play('boom', this.front, { gain: 1, rate: 0.8 });
    this.play('skull', this.front, { gain: 0.7, rate: 0.6 });
  }

  gateFall() {
    this.play('gateFall', this.front, { gain: 0.7 });
  }

  gateSlam() {
    this.play('gateSlam', this.front, { gain: 1 });
  }

  // 건물의 소리와 음악이 모두 멎는다
  hush() {
    this.scene('silence');
  }

  // 엔딩 일러스트가 떠오를 때 그 그림의 비와 바람만 들려온다
  scenery(art) {
    this.aftermath.start(art);
  }

  // 버튼에 커서가 닿는 소리, 누르는 소리, 종이를 넘기는 소리
  hover() {
    this.play('hover', this.front, { gain: 0.4 });
  }

  press() {
    this.play('press', this.front, { gain: 0.6 });
  }

  page() {
    this.play(pick(['paper1', 'paper2']), this.front, { gain: 0.5 });
  }

  puncture() {
    this.play(pick(['wall1', 'wall2']), this.front, { gain: 0.4 });
  }
}
