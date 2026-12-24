// 배경 음악. 비 내리는 밤의 야근을 느린 라단조로 들려준다. 낮게 깔리는 음, 화음, 먹먹한 피아노, 빗소리를 그 자리에서 연주하고
// 위험해질수록 현의 불협화음과 낮은 맥박이 올라온다. 화면마다 악기의 크기가 다르다.
const BAR = 8; // 화음 하나의 길이(초)
const LOUD = 0.3; // 총성과 사무실 소리가 음악 위로 또렷하게 들리는 크기
const PULSE = 0.5;
const AHEAD = 0.6; // 이만큼 앞서 예약해 두면 화면이 잠깐 버벅여도 음악은 끊기지 않는다

// 음은 미디 번호(가온 다 = 60). melody 는 [몇 초째, 음, 세기]
const CHORDS = [
  { bass: 38, pad: [50, 53, 60, 64], melody: [[0, 69, 1], [1.5, 65, 0.7], [2, 64, 0.8], [4, 62, 0.9]] }, // Dm9
  { bass: 34, pad: [50, 53, 57, 60], melody: [[0, 69, 0.9], [1.5, 65, 0.7], [2, 62, 0.8], [4, 60, 0.8]] }, // B♭maj9
  { bass: 31, pad: [50, 53, 57, 58], melody: [[0, 70, 1], [1.5, 69, 0.7], [2, 65, 0.7], [4, 62, 0.8], [6, 64, 0.5]] }, // Gm9
  { bass: 33, pad: [49, 52, 55, 58], melody: [[0, 67, 0.9], [2, 64, 0.7], [3, 61, 0.8], [5, 58, 0.7]] }, // A7♭9
  { bass: 38, pad: [50, 53, 57, 58], melody: [[1, 74, 0.6], [2.5, 70, 0.5], [4, 69, 0.8]] }, // Dm♭6
  { bass: 39, pad: [50, 55, 57, 58], melody: [[0, 74, 0.7], [1.5, 69, 0.6], [4, 67, 0.8]] }, // E♭maj7♯11
  { bass: 31, pad: [50, 52, 55, 58], melody: [[0.5, 70, 0.7], [2, 67, 0.7], [3.5, 64, 0.8]] }, // Gm6
  { bass: 37, pad: [49, 52, 55, 58], melody: [[0, 64, 0.8], [2, 61, 0.7], [4, 58, 0.8], [6.5, 57, 0.5]] }, // C♯dim7
];
const OSTINATO = [38, 38, 39, 38, 38, 38, 41, 39]; // 위험할 때 낮은 현이 끊어 켜는 음
// 화면 → 악기의 크기. veil 은 음악 전체에 씌우는 천(Hz)
const SCENES = {
  title: { drone: 0.7, pad: 0.85, piano: 1, rain: 0.8, tension: 0, veil: 15000 },
  guide: { drone: 0.6, pad: 0.7, piano: 0.75, rain: 0.55, tension: 0, veil: 15000 },
  playing: { drone: 1, pad: 0.7, piano: 0.55, rain: 0.5, tension: 1, veil: 15000 },
  pause: { drone: 0.7, pad: 0.7, piano: 0.5, rain: 0.35, tension: 0, veil: 480 },
  result: { drone: 0.5, pad: 0.45, piano: 1, rain: 0.9, tension: 0, veil: 15000 },
};
const hz = (note) => 440 * 2 ** ((note - 69) / 12);

export class Music {
  constructor(ctx, buffers, out) {
    this.ctx = ctx;
    this.buffers = buffers;
    this.out = new GainNode(ctx, { gain: LOUD });
    this.veil = new BiquadFilterNode(ctx, { type: 'lowpass', Q: 0.4, frequency: 15000 });
    this.veil.connect(this.out).connect(out);
    this.hall = new ConvolverNode(ctx, { disableNormalization: true, buffer: buffers.hall ?? null });
    this.hall.connect(this.veil);
    // 악기마다 [그대로 들리는 양, 울림으로 보내는 양]
    this.parts = {};
    for (const [name, dry, wet] of [['drone', 1, 0.1], ['pad', 0.55, 0.75], ['piano', 0.6, 0.7], ['rain', 1, 0], ['tension', 0.8, 0.4]]) {
      const part = new GainNode(ctx, { gain: 0 });
      part.connect(new GainNode(ctx, { gain: dry })).connect(this.veil);
      if (wet) part.connect(new GainNode(ctx, { gain: wet })).connect(this.hall);
      this.parts[name] = part;
    }
    this.fear = new GainNode(ctx, { gain: 0 });
    this.fear.connect(this.parts.tension);
    this.danger = 0;
    this.bar = 0;
    this.beat = 0;
    this.nextBar = null;
    this.nextBeat = 0;
    this.drone();
  }

  setHall(buffer) {
    this.hall.buffer ??= buffer;
  }

  ease(param, value, time, at = this.ctx.currentTime) {
    param.setTargetAtTime(value, at, time);
  }

  scene(name) {
    const { veil, ...levels } = SCENES[name];
    const from = this.now;
    this.now = name;
    const quick = name === 'pause' || from === 'pause';
    for (const [part, level] of Object.entries(levels)) this.ease(this.parts[part].gain, level, quick ? 0.12 : 0.9);
    this.ease(this.veil.frequency, veil, 0.12);
    this.ease(this.out.gain, LOUD, quick ? 0.05 : 0.6);
    // 결과 화면은 종소리가 가라앉은 뒤 처음 화음부터 다시 시작한다
    if (name === 'result' || name === 'guide') {
      this.bar = 0;
      this.nextBar = this.ctx.currentTime + (name === 'result' ? 1.6 : 0.4);
    }
  }

  // 총성이나 게임 오버의 순간에 음악이 뚝 끊긴다. 다음 화면에서 다시 차오른다
  cut() {
    this.ease(this.out.gain, 0, 0.04);
  }

  setDanger(danger) {
    if (Math.abs(danger - this.danger) < 0.015) return; // 매 프레임 부르므로 달라졌을 때만 옮긴다
    this.danger = danger;
    this.ease(this.fear.gain, Math.max(0, danger - 0.12) ** 1.3, 0.5);
  }

  // 매 프레임 불러 조금 앞의 음을 예약한다
  update() {
    const { currentTime: now } = this.ctx;
    if (!this.rain && this.buffers.rain) this.pour();
    if (!this.buffers.piano || !this.buffers.hall) return;
    this.nextBar ??= now + 0.1;
    if (this.nextBar < now + AHEAD) {
      this.playBar(CHORDS[this.bar % CHORDS.length], Math.max(this.nextBar, now + 0.02));
      this.nextBar = Math.max(this.nextBar, now) + BAR;
      this.bar++;
    }
    if (this.now !== 'playing') return;
    if (this.nextBeat < now - PULSE) this.nextBeat = now + 0.05;
    if (this.nextBeat < now + AHEAD) {
      if (this.danger > 0.15) this.pulse(OSTINATO[this.beat % OSTINATO.length], this.nextBeat, this.beat % 4 === 0);
      this.beat++;
      this.nextBeat += this.danger > 0.75 ? PULSE / 2 : PULSE;
    }
  }

  // ───────────── 악기 ─────────────

  // 건물이 웅웅거리는 듯한 가장 낮은 음. 필터가 천천히 열렸다 닫힌다
  drone() {
    const { ctx } = this;
    const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 230, Q: 0.6 });
    const sway = new OscillatorNode(ctx, { frequency: 0.07 });
    sway.connect(new GainNode(ctx, { gain: 90 })).connect(filter.frequency);
    sway.start();
    filter.connect(this.parts.drone);
    for (const [type, note, cents, gain] of [['sine', 26, 0, 0.06], ['sine', 38, 0, 0.07], ['sawtooth', 38, 6, 0.06], ['sawtooth', 38, -7, 0.06], ['triangle', 45, 3, 0.05]]) {
      const osc = new OscillatorNode(ctx, { type, frequency: hz(note), detune: cents });
      osc.connect(new GainNode(ctx, { gain })).connect(filter);
      osc.start();
    }
  }

  pour() {
    this.rain = new AudioBufferSourceNode(this.ctx, { buffer: this.buffers.rain, loop: true });
    this.rain.connect(new GainNode(this.ctx, { gain: 0.42 })).connect(this.parts.rain);
    this.rain.start();
  }

  playBar({ bass, pad, melody }, at) {
    this.swell(pad, at, 0.04, 420, 1500);
    this.swell([bass, bass + 12], at, 0.05, 260, 420);
    this.key(bass + 12, at, 0.34);
    for (const [late, note, power] of melody) {
      if (late > 0 && Math.random() < 0.22) continue; // 가끔 음을 건너뛰어 되풀이되는 느낌을 던다
      this.key(note, at + late + Math.random() * 0.03, power * 0.62);
      if (power > 0.85 && Math.random() < 0.4) this.key(note + 12, at + late + 0.75, power * 0.2); // 한 옥타브 위의 메아리
    }
    // 반음으로 부딪치는 높은 현. 위험할 때만 들린다
    this.shiver([bass + 37, bass + 38, bass + 44], at);
  }

  // 천천히 부풀었다 가라앉는 화음
  swell(notes, at, gain, dark, bright) {
    const { ctx } = this;
    const end = at + BAR + 3.5;
    const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: dark, Q: 0.5 });
    filter.frequency.setTargetAtTime(bright, at, 1.8);
    filter.frequency.setTargetAtTime(dark, at + BAR * 0.7, 2);
    const level = new GainNode(ctx, { gain: 0 });
    level.gain.setTargetAtTime(gain, at, 1.1);
    level.gain.setTargetAtTime(0, at + BAR - 0.6, 1);
    filter.connect(level).connect(this.parts.pad);
    notes.forEach((note, i) => {
      for (const side of [-1, 1]) {
        const osc = new OscillatorNode(ctx, { type: 'sawtooth', frequency: hz(note), detune: side * (6 + i) + Math.random() * 3 });
        osc.connect(new StereoPannerNode(ctx, { pan: side * (0.25 + i * 0.15) })).connect(filter);
        osc.start(at);
        osc.stop(end);
      }
    });
  }

  // 피아노 한 음. 음마다 아주 조금씩 어긋나 있어 어딘가 불안하다
  key(note, at, gain) {
    const { ctx } = this;
    const source = new AudioBufferSourceNode(ctx, { buffer: this.buffers.piano, playbackRate: 2 ** ((note - 69) / 12), detune: Math.random() * 14 - 9 });
    const felt = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1500 + gain * 3200, Q: 0.3 });
    source.connect(felt).connect(new GainNode(ctx, { gain })).connect(new StereoPannerNode(ctx, { pan: (note - 62) / 40 })).connect(this.parts.piano);
    source.start(at);
  }

  shiver(notes, at) {
    const { ctx } = this;
    const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1300, Q: 0.7 });
    const level = new GainNode(ctx, { gain: 0 });
    level.gain.setTargetAtTime(0.1, at, 0.8);
    level.gain.setTargetAtTime(0, at + BAR - 0.4, 0.5);
    const tremolo = new GainNode(ctx, { gain: 0.65 });
    const bow = new OscillatorNode(ctx, { frequency: 6.3 });
    bow.connect(new GainNode(ctx, { gain: 0.35 })).connect(tremolo.gain);
    band.connect(tremolo).connect(level).connect(this.fear);
    const voices = notes.map((note) => new OscillatorNode(ctx, { type: 'sawtooth', frequency: hz(note), detune: Math.random() * 20 - 10 }));
    for (const v of voices) v.connect(band);
    for (const v of [bow, ...voices]) {
      v.start(at);
      v.stop(at + BAR + 2.5);
    }
  }

  // 낮은 현을 짧게 끊어 켠다
  pulse(note, at, accent) {
    const { ctx } = this;
    const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 180, Q: 1.4 });
    filter.frequency.setValueAtTime(accent ? 1100 : 760, at);
    filter.frequency.setTargetAtTime(180, at, 0.07);
    const level = new GainNode(ctx, { gain: 0 });
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(accent ? 0.34 : 0.22, at + 0.012);
    level.gain.setTargetAtTime(0, at + 0.03, 0.08);
    filter.connect(level).connect(this.fear);
    for (const [jump, cents] of [[0, -6], [0, 7], [12, 0]]) {
      const osc = new OscillatorNode(ctx, { type: 'sawtooth', frequency: hz(note + jump), detune: cents });
      osc.connect(filter);
      osc.start(at);
      osc.stop(at + 0.6);
    }
  }
}
