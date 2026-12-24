// 배경 음악. 그 자리에서 연주하는 곡이 둘 있고, 화면마다 곡과 악기의 크기가 다르다. 엔딩에는 음악이 없다(aftermath.js).
// night(게임 방법, 게임 중): 비 내리는 밤의 야근을 느린 라단조로 들려준다. 낮게 깔리는 음, 화음, 먹먹한 피아노, 빗소리 위로
//   위험해질수록 현의 불협화음과 낮은 맥박이 올라온다.
// waltz(타이틀): 벽시계의 초침에 맞춘 태엽 오르골 왈츠. 끝에서 태엽이 풀려 느려지고, 다시 감으면 되풀이한다.
//   두 번째부터는 창에 비친 괴물처럼 한 옥타브 아래에서 조금 어긋난 메아리가 따라온다.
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
// 왈츠 열여섯 마디. low 는 첫 박에 울리는 낮은 음, pair 는 둘째와 셋째 박의 화음, tune 은 [몇째 박, 음, 세기], slow 는 느려지는 정도
const WALTZ = [
  { low: 50, pair: [65, 69], tune: [[0, 81, 1], [1, 77, 0.7], [2, 76, 0.7]] }, // Dm
  { low: 45, pair: [65, 69], tune: [[0, 74, 0.9], [1.5, 76, 0.6], [2, 77, 0.8]] },
  { low: 43, pair: [62, 70], tune: [[0, 79, 1], [1, 82, 0.8], [2, 81, 0.7]] }, // Gm
  { low: 50, pair: [65, 69], tune: [[0, 79, 0.8], [1, 77, 0.8]] },
  { low: 45, pair: [61, 67], tune: [[0, 76, 1], [1, 79, 0.7], [2, 77, 0.7]] }, // A7
  { low: 49, pair: [64, 67], tune: [[0, 76, 0.8], [1, 73, 0.7], [2, 70, 0.8]] }, // C♯dim
  { low: 50, pair: [65, 69], tune: [[0, 74, 0.9], [1, 77, 0.7], [2, 81, 0.8]] },
  { low: 48, pair: [65, 69], tune: [[0, 81, 0.9], [2, 82, 0.6], [2.5, 84, 0.6]] },
  { low: 46, pair: [65, 70], tune: [[0, 86, 1], [1, 84, 0.7], [2, 82, 0.7]] }, // B♭
  { low: 45, pair: [65, 72], tune: [[0, 81, 0.9], [1, 77, 0.7], [2, 79, 0.7]] }, // F/A
  { low: 43, pair: [62, 70], tune: [[0, 82, 1], [1, 81, 0.6], [2, 79, 0.7]] },
  { low: 51, pair: [67, 70], tune: [[0, 79, 0.8], [1, 75, 0.9], [2, 70, 0.7]] }, // E♭. 한 음이 비껴 서늘해진다
  { low: 45, pair: [61, 67], tune: [[0, 73, 0.9], [1, 76, 0.7], [2, 79, 0.7]] },
  { low: 49, pair: [64, 70], tune: [[0, 82, 0.9], [1, 79, 0.7], [2, 76, 0.7]], slow: 1.05 },
  { low: 45, pair: [61, 67], tune: [[0, 77, 0.8], [1, 76, 0.7], [2, 73, 0.7]], slow: 1.18 },
  { low: 38, pair: [65], tune: [[0, 74, 0.8], [2, 75, 0.35]], slow: 1.45 }, // 태엽이 다 풀리며 엉뚱한 음에 멎는다
];
const REWIND = 3; // 태엽을 감는 동안의 쉼(초)
const LEAD = { waltz: 1.2, night: 0.1 }; // 화면이 바뀌고 첫 음이 나기까지(초)
// 곡 → 악기마다 [그대로 들리는 양, 울림으로 보내는 양]. 곡마다 울림이 따로 있어, 곡이 바뀔 때 앞 곡의 여운까지 함께 끊긴다
const PARTS = {
  waltz: { box: [0.55, 0.9], clock: [0.8, 0.35], cellar: [1, 0.2] },
  night: { drone: [1, 0.1], pad: [0.55, 0.75], piano: [0.6, 0.7], rain: [1, 0], tension: [0.8, 0.4] },
};
// 화면 → 곡과 악기의 크기. veil 은 음악 전체에 씌우는 천(Hz). silence 는 음악이 없는 때(START 를 쏜 뒤, 엔딩)
const SCENES = {
  title: { piece: 'waltz', box: 1, clock: 1, cellar: 1, veil: 15000 },
  guide: { piece: 'night', drone: 0.6, pad: 0.7, piano: 0.75, rain: 0.55, tension: 0, veil: 15000 },
  playing: { piece: 'night', drone: 1, pad: 0.7, piano: 0.55, rain: 0.5, tension: 1, veil: 15000 },
  pause: { piece: 'night', drone: 0.7, pad: 0.7, piano: 0.5, rain: 0.35, tension: 0, veil: 480 },
  silence: { piece: null, veil: 15000 },
};
const hz = (note) => 440 * 2 ** ((note - 69) / 12);

export class Music {
  constructor(ctx, buffers, out) {
    this.ctx = ctx;
    this.buffers = buffers;
    this.out = new GainNode(ctx, { gain: LOUD });
    this.veil = new BiquadFilterNode(ctx, { type: 'lowpass', Q: 0.4, frequency: 15000 });
    this.veil.connect(this.out).connect(out);
    this.piece = null; // 지금 연주하는 곡
    this.scores = {}; // 곡 → { bus, hall }
    this.parts = {};
    for (const [piece, parts] of Object.entries(PARTS)) {
      const bus = new GainNode(ctx, { gain: 0 });
      const hall = new ConvolverNode(ctx, { disableNormalization: true, buffer: buffers.hall ?? null });
      hall.connect(bus).connect(this.veil);
      for (const [name, [dry, wet]] of Object.entries(parts)) {
        const part = new GainNode(ctx, { gain: 0 });
        part.connect(new GainNode(ctx, { gain: dry })).connect(bus);
        if (wet) part.connect(new GainNode(ctx, { gain: wet })).connect(hall);
        this.parts[name] = part;
      }
      this.scores[piece] = { bus, hall };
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
    for (const { hall } of Object.values(this.scores)) hall.buffer ??= buffer;
  }

  ease(param, value, time, at = this.ctx.currentTime) {
    param.setTargetAtTime(value, at, time);
  }

  scene(name) {
    const { piece, veil, ...levels } = SCENES[name];
    const quick = name === 'pause' || this.now === 'pause';
    this.now = name;
    for (const [part, level] of Object.entries(levels)) this.ease(this.parts[part].gain, level, quick ? 0.12 : 0.9);
    this.ease(this.veil.frequency, veil, 0.12);
    if (piece === this.piece) return;
    // 다른 곡으로: 앞 곡을 걷어 내고 처음 마디부터 시작한다
    this.cut(0.2);
    this.piece = piece;
    if (!piece) return;
    this.ease(this.scores[piece].bus.gain, 1, 0.3);
    this.bar = 0;
    this.nextBar = this.nextTick = this.ctx.currentTime + LEAD[piece];
  }

  // 총성이나 게임 오버의 순간에 음악이 여운까지 뚝 끊긴다
  cut(time = 0.015) {
    if (this.piece) this.ease(this.scores[this.piece].bus.gain, 0, time);
    this.piece = null;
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
    if (this.piece === 'waltz') this.waltz(now);
    if (this.piece !== 'night' || !this.buffers.piano || !this.buffers.hall) return;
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

  // 타이틀의 왈츠. 초침은 한 박에 한 번씩 늘 고르게 간다
  waltz(now) {
    if (!this.buffers.box || !this.buffers.second || !this.buffers.crank) return;
    this.nextTick = Math.max(this.nextTick ?? now, now);
    while (this.nextTick < now + AHEAD) {
      this.tick(this.nextTick);
      this.nextTick += 1;
    }
    this.nextBar ??= this.nextTick;
    if (this.nextBar >= now + AHEAD) return;
    const at = Math.max(this.nextBar, now + 0.02);
    const { low, pair, tune, slow = 1 } = WALTZ[this.bar % WALTZ.length];
    const again = this.bar >= WALTZ.length;
    this.moan(low, at, 3 * slow);
    this.tine(low + 12, at, 0.3);
    pair.forEach((note, i) => [1, 2].forEach((beat) => this.tine(note, at + (beat + i * 0.03) * slow, 0.16)));
    for (const [beat, note, power] of tune) {
      this.tine(note, at + beat * slow + Math.random() * 0.025, power * 0.62);
      if (again) this.tine(note - 12, at + (beat + 0.5) * slow, power * 0.3, -38);
    }
    this.nextBar = at + 3 * slow;
    if (++this.bar % WALTZ.length > 0) return;
    this.tine(null, this.nextBar + 0.7, 0.3); // 태엽을 다시 감는다
    // 다음 바퀴는 초침에 맞춰 시작한다
    this.nextBar = this.nextTick + Math.ceil(this.nextBar + REWIND - this.nextTick);
  }

  tick(at) {
    this.ticks = !this.ticks;
    const source = new AudioBufferSourceNode(this.ctx, { buffer: this.buffers.second, playbackRate: this.ticks ? 0.92 : 0.78 });
    source.connect(new GainNode(this.ctx, { gain: this.ticks ? 0.2 : 0.15 })).connect(new StereoPannerNode(this.ctx, { pan: 0.45 })).connect(this.parts.clock);
    source.start(at);
  }

  // ───────────── 악기 ─────────────

  // 오르골 한 음. note 가 없으면 태엽을 감는 소리. 낡아서 음마다 조금씩 어긋나 있다
  tine(note, at, gain, detune = 0) {
    const { ctx } = this;
    const source = note === null
      ? new AudioBufferSourceNode(ctx, { buffer: this.buffers.crank })
      : new AudioBufferSourceNode(ctx, { buffer: this.buffers.box, playbackRate: 2 ** ((note - 81) / 12), detune: detune + Math.random() * 16 - 8 });
    source.connect(new GainNode(ctx, { gain })).connect(new StereoPannerNode(ctx, { pan: note === null ? -0.2 : (note - 72) / 30 })).connect(this.parts.box);
    source.start(at);
  }

  // 지하에서 올라오는 듯한 낮은 떨림. 거의 같은 두 음이 부딪쳐 천천히 일렁인다
  moan(note, at, seconds) {
    const { ctx } = this;
    const level = new GainNode(ctx, { gain: 0 });
    level.gain.setTargetAtTime(0.16, at, 0.7);
    level.gain.setTargetAtTime(0, at + seconds - 0.5, 0.5);
    level.connect(this.parts.cellar);
    const root = note > 45 ? note - 12 : note;
    for (const [type, jump, cents, gain] of [['sine', 0, 0, 1], ['sine', 0, 22, 0.7], ['triangle', 12, -9, 0.22]]) {
      const osc = new OscillatorNode(ctx, { type, frequency: hz(root + jump), detune: cents });
      osc.connect(new GainNode(ctx, { gain })).connect(level);
      osc.start(at);
      osc.stop(at + seconds + 3);
    }
  }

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
