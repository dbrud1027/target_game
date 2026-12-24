// 엔딩 일러스트마다 흐르는 소리. 음악은 없고, 그림 속 상황에서 날 법한 비, 바람, 물건 소리만 난다.
// 바람은 되풀이되는 녹음이 아니라 세기와 높이를 그때그때 바꿔 만들어서, 오래 두어도 같은 소리가 반복되지 않는다.

// wind: 크기, 약할 때와 셀 때의 높이(Hz), 들리는 높은 소리의 한계(Hz. 실내는 낮아서 먹먹하다)
// beds: 계속 깔리는 [소리, 크기]
// now: 가끔 나는 [소리들, 사이의 시간(초), { 크기, 왼쪽(-1)~오른쪽(1), 빠르기, 높은 소리의 한계 }]
export const SCENERY = {
  // 옥상 난간. 도시 위로 바람이 불고 난간에서 핏방울이 떨어진다
  end_wiped_1: {
    wind: { level: 1, pitch: [210, 520], bright: 5200 },
    now: [[['drip'], [1.4, 4], { gain: 0.2, pan: 0.65, rate: 0.62, cutoff: 2400 }], [['mast'], [9, 17], { gain: 0.1, pan: -0.7, cutoff: 1800 }]],
  },
  // 무언가가 스나이퍼를 끌고 간다. 낮은 바람 속에서 끌리는 소리, 숨소리, 탄피가 구르는 소리
  end_wiped_2: {
    wind: { level: 0.7, pitch: [130, 330], bright: 1900 },
    now: [[['drag1', 'drag2'], [3.4, 6.5], { gain: 0.5, pan: 0.55 }], [['growl1', 'growl2'], [8, 14], { gain: 0.34, pan: 0.75, rate: 0.62, cutoff: 700 }], [['casing'], [7, 15], { gain: 0.14, pan: -0.7 }]],
  },
  // 열린 철문이 바람에 삐걱이고, 문 위의 형광등이 지직거린다
  end_wiped_3: {
    wind: { level: 0.85, pitch: [260, 610], bright: 4200 },
    beds: [['tone_office', 0.12]],
    now: [[['hinge1', 'hinge2'], [3.6, 7.5], { gain: 0.42, pan: 0.75 }], [['flicker1', 'flicker2'], [3, 9], { gain: 0.14, pan: 0.7 }], [['drip'], [4, 9], { gain: 0.12, pan: 0.3, rate: 0.62, cutoff: 2400 }]],
  },
  // 비 내리는 회사 앞. 물웅덩이에 빗방울이 떨어지고 멀리서 천둥이 친다
  end_fired_1: {
    wind: { level: 0.3, pitch: [150, 300], bright: 1200 },
    beds: [['downpour', 0.26]],
    now: [[['drip'], [0.5, 1.8], { gain: 0.1, pan: 0.5, rate: 1.1 }], [['drip'], [0.7, 2.6], { gain: 0.08, pan: -0.5, rate: 0.85 }], [['thunder1', 'thunder2'], [13, 26], { gain: 0.5, rate: 0.8, cutoff: 500 }]],
  },
  // 불 꺼진 사무실. 창밖의 바람은 먹먹하고, 벽시계와 벽에서 떨어지는 핏방울 소리만 가깝다
  end_fired_2: {
    wind: { level: 0.62, pitch: [140, 300], bright: 620 },
    now: [[['second'], [1, 1], { gain: 0.07, pan: 0.2, cutoff: 3000 }], [['drip'], [1.6, 4.2], { gain: 0.24, pan: 0.6, rate: 0.62 }], [['paper1', 'paper2'], [8, 16], { gain: 0.1, pan: 0.35 }]],
  },
  // 달밤의 옥상 난간. 바람이 높게 울고 손에 쥔 해고장이 펄럭인다
  end_fired_3: {
    wind: { level: 0.95, pitch: [280, 700], bright: 6000 },
    now: [[['flutter1', 'flutter2'], [2.2, 5.5], { gain: 0.26, pan: 0.7 }], [['mast'], [8, 15], { gain: 0.14, pan: -0.85, cutoff: 2200 }]],
  },
};
const APPEAR = 0.7;
const GUST = [2.4, 5.4]; // 바람의 세기가 바뀌는 간격(초)

const rand = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export class Aftermath {
  constructor(sound) {
    this.sound = sound;
    this.art = null;
  }

  start(art) {
    this.stop();
    const { ctx } = this.sound;
    if (!ctx) return;
    const { wind, beds = [], now } = SCENERY[art];
    this.art = art;
    this.out = new GainNode(ctx, { gain: 0 });
    this.out.connect(this.sound.sum);
    this.out.gain.setTargetAtTime(1, ctx.currentTime, APPEAR);
    this.sources = beds.map(([name, gain]) => this.sound.play(name, this.out, { gain, loop: true })?.source);
    this.blow(wind);
    this.events = now.map(([names, gap, { gain, pan = 0, rate = 1, cutoff = 16000 }]) => {
      const from = new BiquadFilterNode(ctx, { type: 'lowpass', Q: 0.4, frequency: cutoff });
      from.connect(new StereoPannerNode(ctx, { pan })).connect(this.out);
      return { names, gap, gain, rate, from, at: ctx.currentTime + 0.8 + Math.random() * gap[1] * 0.6 };
    });
  }

  // 바람: 낮게 웅웅거리는 몸통, 틈새를 지나며 우는 두 음, 공기가 스치는 소리
  blow({ level, pitch, bright }) {
    const { ctx } = this.sound;
    const far = new BiquadFilterNode(ctx, { type: 'lowpass', Q: 0.3, frequency: bright });
    far.connect(new GainNode(ctx, { gain: level })).connect(this.out);
    const voice = (type, frequency, Q, pan) => {
      const filter = new BiquadFilterNode(ctx, { type, Q, frequency });
      const gain = new GainNode(ctx, { gain: 0 });
      filter.connect(gain).connect(new StereoPannerNode(ctx, { pan })).connect(far);
      const source = this.sound.play('air', filter, { loop: true })?.source;
      this.sources.push(source);
      return { filter, gain };
    };
    this.wind = { pitch, body: voice('lowpass', 190, 0.6, 0), low: voice('bandpass', pitch[0], 6, -0.35), high: voice('bandpass', pitch[0] * 1.5, 9, 0.4), hiss: voice('bandpass', 2300, 0.4, 0) };
    this.nextGust = 0;
  }

  // 바람이 한 번 바뀐다. 세게 불수록 크고 높게 운다
  gust(power, time) {
    const { ctx } = this.sound;
    const { pitch, body, low, high, hiss } = this.wind;
    const slow = rand(0.7, 1.5);
    const hz = pitch[0] + (pitch[1] - pitch[0]) * power;
    for (const [param, value] of [
      [body.gain.gain, 0.5 + power * 0.7],
      [low.filter.frequency, hz], [low.gain.gain, 0.25 + power ** 1.4 * 1.1],
      [high.filter.frequency, hz * rand(1.42, 1.6)], [high.gain.gain, 0.05 + power ** 2 * 0.7],
      [hiss.gain.gain, 0.02 + power ** 2 * 0.07],
    ]) param.setTargetAtTime(value, Math.max(time, ctx.currentTime), slow);
  }

  // 매 프레임
  update() {
    if (!this.art) return;
    const now = this.sound.ctx.currentTime;
    if (now >= this.nextGust) {
      this.gust(this.strong ? rand(0.05, 0.4) : rand(0.55, 1), now); // 센 바람과 약한 바람이 번갈아 온다
      this.strong = !this.strong;
      this.nextGust = now + rand(...GUST);
    }
    for (const e of this.events) {
      if (now < e.at) continue;
      e.at = Math.max(e.at + rand(...e.gap), now);
      this.sound.play(pick(e.names), e.from, { gain: e.gain * rand(0.75, 1), rate: e.rate * rand(0.94, 1.06) });
    }
  }

  stop() {
    if (!this.art) return;
    this.art = null;
    const { out, sources } = this;
    const { currentTime } = this.sound.ctx;
    out.gain.cancelScheduledValues(currentTime);
    out.gain.setTargetAtTime(0, currentTime, 0.18);
    const real = sources.filter(Boolean);
    for (const source of real) source.stop(currentTime + 1.5);
    if (real[0]) real[0].onended = () => out.disconnect();
  }
}
