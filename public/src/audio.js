// 파일 없이 즉석에서 만들어 내는 더미 효과음. 실제 음원이 나오면 같은 이름의 함수 안쪽만 바꾸면 된다.
import { load, loadNumber, save } from './storage.js';

const LOUDEST = 0.8;

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = load('muted') === '1';
    this.volume = loadNumber('volume', 0, 1, 0.7);
  }

  // 브라우저는 클릭 뒤에만 소리를 허용하므로 시작 버튼에서 부른다.
  start() {
    if (!this.ctx) {
      const ctx = new AudioContext();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.applyVolume();
      this.master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
      this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.startDrone();
    }
    this.resume();
  }

  resume() {
    this.ctx?.resume();
  }

  suspend() {
    this.ctx?.suspend();
  }

  applyVolume() {
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume * LOUDEST;
  }

  setMuted(muted) {
    this.muted = muted;
    save('muted', muted ? 1 : 0);
    this.applyVolume();
  }

  setVolume(volume) {
    this.volume = volume;
    save('volume', volume);
    this.applyVolume();
  }

  // 옵션에서 음량을 바꿀 때 한 발 들려준다. 배경에 깔리는 소리는 빼고
  preview() {
    this.start();
    this.droneGain.gain.cancelScheduledValues(0);
    this.droneGain.gain.value = 0;
    this.shot();
  }

  // 낮게 깔리는 불협화음. 위기일수록 커지고 높아진다.
  startDrone() {
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0;
    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 180;
    for (const frequency of [41, 43.6, 61.5]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = frequency;
      osc.connect(this.droneFilter);
      osc.start();
    }
    this.droneFilter.connect(this.droneGain).connect(this.master);
  }

  mood(danger) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.droneGain.gain.setTargetAtTime(0.06 + danger * 0.2, now, 0.4);
    this.droneFilter.frequency.setTargetAtTime(150 + danger * 500, now, 0.4);
  }

  envelope(gain, duration, delay) {
    const g = this.ctx.createGain();
    const at = this.ctx.currentTime + delay;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    g.connect(this.master);
    return { g, at };
  }

  tone(type, from, to, duration, gain, delay = 0) {
    if (!this.ctx) return;
    const { g, at } = this.envelope(gain, duration, delay);
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + duration);
    osc.connect(g);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  }

  noise(filter, from, to, duration, gain, delay = 0) {
    if (!this.ctx) return;
    const { g, at } = this.envelope(gain, duration, delay);
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + duration);
    source.connect(f).connect(g);
    source.start(at, Math.random());
    source.stop(at + duration + 0.02);
  }

  shot() {
    this.noise('lowpass', 8000, 260, 0.26, 1.1);
    this.noise('highpass', 4200, 2400, 0.05, 0.35);
    this.tone('square', 200, 36, 0.14, 0.45);
    this.tone('sine', 130, 34, 0.22, 0.6);
  }

  // 타이틀의 START 버튼을 쏘는 큰 총성. 플라스틱이 깨지고, 메아리가 돌고, 사무실 차단기가 내려간다
  bang() {
    this.noise('lowpass', 9000, 160, 0.5, 1.3);
    this.tone('square', 210, 32, 0.22, 0.55);
    this.tone('sine', 120, 26, 0.5, 0.9);
    this.noise('highpass', 5200, 2600, 0.1, 0.5, 0.03);
    this.noise('lowpass', 1500, 120, 0.7, 0.3, 0.2);
    this.tone('square', 74, 30, 0.12, 0.5, 0.46);
    this.tone('sine', 58, 30, 0.2, 0.4, 0.68);
  }

  hit(head) {
    this.noise('bandpass', head ? 2400 : 700, head ? 900 : 250, 0.09, head ? 0.9 : 0.5);
    if (head) this.tone('triangle', 1500, 420, 0.12, 0.35);
  }

  kill(near) {
    this.noise('lowpass', 1400, 90, 0.45, 0.8 * near);
    this.tone('sawtooth', 210, 38, 0.5, 0.4 * near);
  }

  roar(near) {
    this.tone('sawtooth', 130, 45, 0.9, 0.55 * near);
    this.tone('sawtooth', 97, 38, 1.0, 0.45 * near, 0.03);
    this.noise('bandpass', 500, 160, 0.9, 0.6 * near);
  }

  scream(near) {
    const pitch = 700 + Math.random() * 350;
    this.tone('sawtooth', pitch, pitch * 1.6, 0.16, 0.16 * near);
    this.tone('sawtooth', pitch * 1.6, pitch * 0.7, 0.3, 0.16 * near, 0.15);
  }

  step(near) {
    this.tone('sine', 72, 32, 0.16, 0.6 * near);
  }

  heartbeat(danger) {
    this.tone('sine', 62, 38, 0.13, 0.35 + danger * 0.45);
    this.tone('sine', 54, 34, 0.15, 0.25 + danger * 0.35, 0.17);
  }

  siren() {
    for (let i = 0; i < 3; i++) this.tone('square', 520, 880, 0.24, 0.14, i * 0.3);
  }

  boom(near) {
    this.tone('sine', 110, 24, 0.9, 0.95 * near);
    this.noise('lowpass', 900, 60, 0.8, 0.85 * near);
  }

  shutter(near) {
    for (let i = 0; i < 7; i++) this.noise('bandpass', 1300, 700, 0.07, 0.4 * near, i * 0.09);
    this.tone('square', 90, 45, 0.25, 0.4 * near, 0.65);
  }

  buzz(gain) {
    this.tone('sawtooth', 118, 60, 0.35, 0.14 * gain);
  }

  thunder() {
    this.noise('lowpass', 420, 50, 1.9, 0.4, 0.25);
  }

  levelUp() {
    this.tone('triangle', 196, 196, 0.5, 0.25);
    this.tone('triangle', 185, 185, 0.9, 0.25, 0.25);
  }

  over(reason) {
    this.boom(1);
    if (reason === 'wiped') {
      this.roar(1.3);
      this.tone('sawtooth', 1200, 240, 1.2, 0.3);
    } else this.tone('square', 220, 70, 1.1, 0.25);
  }
}
