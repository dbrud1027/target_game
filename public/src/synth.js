// 소리의 원본을 계산으로 만든다. 음원 파일 없이 파형을 한 점씩 쌓으므로 저작권 걱정이 없고, 같은 이름은 늘 같은 소리가 난다.
// 화면도 브라우저도 모르는 순수한 계산이라 작업자(synth-worker.js)와 테스트에서도 그대로 돈다. 재생은 audio.js 가 맡는다.
export const RATE = 44100;
const TAU = Math.PI * 2;

function dice(seed) {
  let s = seed * 7919 + 13;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 주파수를 매 순간 바꿔도 안정적인 필터. run 을 부르면 low, band, high 가 새로 계산된다
class Filter {
  constructor(q = 0.7) {
    this.k = 1 / q;
    this.a = 0;
    this.b = 0;
    this.hz = 0;
    this.g = 0;
  }

  run(x, hz) {
    if (hz !== this.hz) {
      this.hz = hz;
      this.g = Math.tan((Math.PI * Math.min(hz, RATE * 0.45)) / RATE);
    }
    const { g } = this;
    const v = x - this.b;
    const v1 = (this.a + g * v) / (1 + g * (g + this.k));
    const v2 = this.b + g * v1;
    this.a = 2 * v1 - this.a;
    this.b = 2 * v2 - this.b;
    this.low = v2;
    this.band = v1 * this.k;
    this.high = x - this.k * v1 - v2;
    return this;
  }
}

const fade = (t, time) => Math.exp(-t / time);
const rise = (t, time) => Math.min(1, t / time);
const between = (r, min, max) => min + r() * (max - min);

// 한 점씩 fn(t) 를 불러 파형을 채우고 가장 큰 값을 peak 에 맞춘다. 끝은 뚝 끊기지 않게 짧게 줄인다
function draw(seconds, peak, fn) {
  const data = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < data.length; i++) data[i] = fn(i / RATE);
  return finish(data, peak);
}

function finish(data, peak, tail = 0.02) {
  let top = 1e-9;
  for (const v of data) top = Math.max(top, Math.abs(v));
  const end = Math.min(data.length, tail * RATE);
  for (let i = 0; i < data.length; i++) data[i] *= (peak / top) * Math.min(1, (data.length - 1 - i) / end);
  return data;
}

// 두드리면 울리는 물체. modes 는 [진동수, 잦아드는 시간, 세기]
const ring = (t, modes) => {
  let v = 0;
  if (t >= 0) for (const [hz, time, gain] of modes) v += Math.sin(TAU * hz * t) * fade(t, time) * gain;
  return v;
};

// 앞뒤가 이어지는 배경 소리. 조금 길게 만든 뒤 끝을 처음에 겹친다. steady 는 원래 앞뒤가 이어지는 웅웅거림이라 겹치지 않는다
function loop(seconds, peak, fn, steady) {
  const lap = Math.round(0.6 * RATE);
  const size = Math.round(seconds * RATE);
  const raw = new Float32Array(size + lap);
  for (let i = 0; i < raw.length; i++) raw[i] = fn(i / RATE);
  for (let i = 0; i < lap; i++) {
    const p = i / lap;
    raw[i] = raw[i] * Math.sqrt(p) + raw[size + i] * Math.sqrt(1 - p);
  }
  const data = raw.slice(0, size);
  if (steady) for (let i = 0; i < size; i++) data[i] += steady(i / RATE);
  let top = 1e-9;
  for (const v of data) top = Math.max(top, Math.abs(v));
  return data.map((v) => (v * peak) / top);
}

// ───────────── 총성 ─────────────

// 고층 건물 사이에서 쏘는 대구경 소총. 공기를 찢는 파열음, 가슴을 치는 저음, 건물에 부딪혀 돌아오는 메아리, 노리쇠와 탄피
function gunshot(seed) {
  const r = dice(seed);
  const noise = () => r() * 2 - 1;
  const blast = new Float32Array(Math.round(0.55 * RATE));
  const crackle = new Filter();
  const body = new Filter(0.8);
  const mid = new Filter(0.6);
  const chest = new Filter(1.1);
  const lean = new Filter();
  let phase = 0;
  for (let i = 0; i < blast.length; i++) {
    const t = i / RATE;
    const n = noise();
    const crack = crackle.run(n, 1800).high * fade(t, 0.004) * 2.6;
    const push = t < 0.02 ? (1 - t / 0.0032) * Math.exp((-1.1 * t) / 0.0032) * 3 : 0; // 폭풍파: 확 밀었다가 당기는 압력
    const roar = body.run(noise(), 380 + 7600 * fade(t, 0.028)).low * (fade(t, 0.045) * 2.7 + fade(t, 0.14) * 0.5) + mid.run(noise(), 950).band * fade(t, 0.06) * 1.7;
    const low = chest.run(noise(), 130).band * fade(t, 0.07) * 1.5;
    phase += (TAU * (52 + 150 * fade(t, 0.022))) / RATE;
    const thump = Math.sin(phase) * fade(t, 0.075) * 0.85;
    // 첫 순간이 가장 크고 그 뒤로 확 꺾인다. 작은 스피커에서도 힘이 남게 아주 낮은 소리는 덜어 낸다
    blast[i] = Math.tanh(lean.run((crack + push + roar + low + thump) * 1.7, 58).high) * (0.62 + 0.38 * fade(t, 0.012));
  }
  const size = Math.round(2.6 * RATE);
  // 벽마다 다른 거리에서 돌아오는 메아리: [늦는 시간, 세기, 남는 높은 소리, 왼쪽 비중]
  const echoes = [[0.071, 0.3, 2600, 0.8], [0.118, 0.26, 2100, 0.25], [0.193, 0.2, 1500, 0.7], [0.31, 0.15, 1100, 0.3], [0.47, 0.1, 800, 0.6], [0.72, 0.06, 560, 0.4]]
    .map(([late, gain, hz, left]) => ({ late: Math.round(late * between(r, 0.94, 1.06) * RATE), gain, hz, left, filter: new Filter() }));
  const bolt = [[1720, 0.012, 1], [2950, 0.009, 0.8], [4380, 0.006, 0.6], [640, 0.018, 0.7]];
  const shell = [[3980, 0.05, 1], [5420, 0.04, 0.7], [7710, 0.03, 0.5]];
  const drop = between(r, 0.52, 0.66);
  const sides = [0, 1].map(() => ({ air: new Filter(), swell: new Filter(), data: new Float32Array(size) }));
  for (let i = 0; i < size; i++) {
    const t = i / RATE;
    const wet = [0, 0];
    for (const e of echoes) {
      const back = e.filter.run(blast[i - e.late] ?? 0, e.hz).low * e.gain;
      wet[0] += back * e.left;
      wet[1] += back * (1 - e.left);
    }
    const metal = (ring(t - 0.066, bolt) + ring(t - 0.121, bolt) * 0.8) * 0.055;
    const casing = (ring(t - drop, shell) + ring(t - drop - 0.13, shell) * 0.5 + ring(t - drop - 0.2, shell) * 0.3) * 0.02;
    sides.forEach((side, k) => {
      // 도시 위로 굴러가는 여운. 멀어질수록 높은 소리부터 사라진다
      const rolling = 0.55 + 6 * Math.abs(side.swell.run(noise(), 5).low);
      const tail = side.air.run(noise(), 330 + 2100 * fade(t, 0.26)).band * rise(t, 0.03) * (fade(t, 0.2) * 0.62 + fade(t, 0.62) * 0.26) * rolling;
      side.data[i] = (blast[i] ?? 0) + wet[k] * 1.15 + tail + metal + casing;
    });
  }
  return sides.map(({ data }) => finish(data, 0.97, 0.5));
}

// ───────────── 사무실 ─────────────

// 얇은 사무용 키보드. 바닥을 치는 낮은 소리 없이 '타닥' 하고 가볍게 끊긴다. heavy 가 크면 띄어쓰기처럼 조금 낮고 길다
function key(seed, heavy = 1) {
  const r = dice(seed);
  const cap = [new Filter(1.1), new Filter(1.1)];
  const pitch = between(r, 0.9, 1.12) / heavy;
  const up = between(r, 0.05, 0.08);
  const tick = (filter, t, gain) => (filter.run(r() * 2 - 1, 5200 * pitch).band * fade(t, 0.0022 * heavy) * 2.4 + ring(t, [[2750 * pitch, 0.0045, 0.5], [4600 * pitch, 0.003, 0.4], [980 * pitch, 0.004, 0.22 * heavy]])) * gain;
  return draw(0.14, 0.8, (t) => tick(cap[0], t, 1) + (t > up ? tick(cap[1], t - up, 0.42) : 0));
}

function mouseClick(seed, times = 1) {
  const r = dice(seed);
  const snap = new Filter(2);
  const hits = [];
  for (let n = 0; n < times; n++) hits.push([n * 0.17, 1], [n * 0.17 + between(r, 0.07, 0.09), 0.6]);
  return draw(0.12 + times * 0.17, 0.75, (t) => {
    let v = 0;
    for (const [at, gain] of hits) {
      const s = t - at;
      if (s >= 0 && s < 0.05) v += (snap.run(r() * 2 - 1, 4200).band * fade(s, 0.0014) * 3 + ring(s, [[2650, 0.004, 0.8], [4700, 0.0025, 0.6], [820, 0.005, 0.5]])) * gain;
    }
    return v;
  });
}

// 형광등이 꺼졌다 켜지는 소리. 박자는 director.js 의 FLICKER 와 같다
function flicker(seed) {
  const r = dice(seed);
  const hiss = new Filter(1.2);
  const strikes = [[0, 0.5], [0.07, 1], [0.16, 0.6], [0.29, 1]];
  return draw(0.75, 0.7, (t) => {
    let v = 0;
    for (const [at, gain] of strikes) v += ring(t - at, [[3120, 0.022, 0.5], [4870, 0.016, 0.4], [7300, 0.01, 0.3], [410, 0.01, 0.7]]) * gain;
    const on = (t > 0.07 && t < 0.16) || t > 0.29;
    const buzz = Math.tanh(Math.sin(TAU * 120 * t) * 5) * 0.4 + Math.sin(TAU * 360 * t) * 0.25 + Math.sin(TAU * 1080 * t) * 0.12;
    const spark = r() < 0.004 ? (r() * 2 - 1) * 5 : 0;
    return v + (on ? buzz * 0.42 * fade(Math.max(0, t - 0.29), 0.16) : 0) + hiss.run(spark, 5200).band * fade(t, 0.3);
  });
}

function powerDown(seed) {
  const r = dice(seed);
  let phase = 0;
  const dust = new Filter();
  return draw(1.5, 0.85, (t) => {
    phase += (TAU * (30 + 92 * fade(t, 0.38))) / RATE;
    const motor = (Math.sin(phase) + Math.sin(phase * 2) * 0.5 + Math.sin(phase * 5) * 0.16) * fade(t, 0.5) * 0.5;
    return ring(t, [[92, 0.07, 1.6], [640, 0.02, 0.6], [1500, 0.01, 0.4]]) + motor + dust.run(r() * 2 - 1, 700).low * fade(t, 0.09) * 1.3;
  });
}

function phone() {
  const voice = new Filter(1.4);
  return draw(2.9, 0.6, (t) => {
    const s = t % 1.5;
    if (s > 1.0 || t > 2.6) return voice.run(0, 1500).band;
    const bell = Math.floor(s * 22) % 2 ? 1046 : 1318;
    return voice.run(Math.sin(TAU * bell * t) + 0.4 * Math.sin(TAU * bell * 2.01 * t), 1500).band * rise(s, 0.02) * Math.min(1, (1 - s) * 12);
  });
}

function printer(seed) {
  const r = dice(seed);
  const paper = new Filter(0.9);
  const gear = new Filter(2.5);
  return draw(2.6, 0.6, (t) => {
    const stroke = (t * 2.3) % 1;
    const feed = paper.run(r() * 2 - 1, 1500 + 900 * stroke).band * (stroke < 0.7 ? 0.8 : 0.15);
    const step = gear.run(Math.sign(Math.sin(TAU * (stroke < 0.7 ? 96 : 61) * t)), 620).band * 0.45;
    return (feed + step + ring(stroke / 2.3, [[330, 0.02, 0.9], [1900, 0.006, 0.5]])) * rise(t, 0.25) * Math.min(1, (2.6 - t) * 3);
  });
}

function paper(seed) {
  const r = dice(seed);
  const sheet = new Filter(0.8);
  const second = between(r, 0.16, 0.24);
  return draw(0.55, 0.6, (t) => {
    const swell = Math.exp(-(((t - 0.09) / 0.05) ** 2)) + 0.8 * Math.exp(-(((t - second - 0.1) / 0.07) ** 2));
    return sheet.run((r() * 2 - 1) * (0.3 + (r() < 0.05 ? 2.4 : 0)), 3300 + 1700 * Math.sin(t * 17)).band * swell;
  });
}

// 의자와 마룻바닥의 삐걱임: 붙었다 미끄러지기를 되풀이하는 소리
function creak(seed, hz, seconds) {
  const r = dice(seed);
  const wood = [new Filter(9), new Filter(7), new Filter(5)];
  let phase = 0;
  let jitter = 1;
  return draw(seconds, 0.6, (t) => {
    const p = t / seconds;
    phase += (hz * (0.7 + 1.1 * Math.sin(Math.PI * p) ** 2) * jitter) / RATE;
    let slip = 0;
    if (phase >= 1) {
      phase -= 1;
      jitter = between(r, 0.8, 1.25);
      slip = between(r, 6, 12);
    }
    const shape = Math.sin(Math.PI * p) ** 0.7;
    return (wood[0].run(slip, 640).band + wood[1].run(slip, 1330).band * 0.8 + wood[2].run(slip, 2480).band * 0.5) * shape;
  });
}

const drip = (seed) => {
  const r = dice(seed);
  const top = between(r, 1150, 1500);
  let phase = 0;
  return draw(0.32, 0.6, (t) => {
    phase += (TAU * (620 + top * rise(t, 0.045))) / RATE;
    return Math.sin(phase) * rise(t, 0.002) * fade(t, 0.035) + ring(t - 0.09, [[1900, 0.02, 0.22]]);
  });
};

const cup = (seed) => {
  const r = dice(seed);
  const k = between(r, 0.9, 1.15);
  const clay = [[1980 * k, 0.05, 1], [3340 * k, 0.04, 0.7], [5120 * k, 0.025, 0.5], [7450 * k, 0.014, 0.35], [420, 0.012, 0.8]];
  return draw(0.5, 0.55, (t) => ring(t, clay) + ring(t - 0.11, clay) * 0.35);
};

const beep = () => draw(0.42, 0.4, (t) => {
  const s = t % 0.19;
  return t < 0.33 && s < 0.075 ? Math.sin(TAU * 1870 * t) * rise(s, 0.004) * Math.min(1, (0.075 - s) * 250) : 0;
});

// 혼자 켜져 있는 낡은 오락기. 음이 조금씩 처지고 박자가 늘어진다
const arcade = () => {
  const tune = [587, 523, 440, 466, 392, 294];
  let phase = 0;
  const box = new Filter(0.9);
  return draw(2.3, 0.45, (t) => {
    const at = Math.min(tune.length - 1, Math.floor(t / (0.24 + t * 0.045)));
    phase += (tune[at] * (1 - t * 0.035) * (1 + 0.012 * Math.sin(t * 31))) / RATE;
    return box.run(Math.sign(Math.sin(TAU * phase)) * 0.6, 1100).band * Math.min(1, (2.3 - t) * 2);
  });
};

const can = (seed) => {
  const r = dice(seed);
  const tin = [[540, 0.05, 1], [1230, 0.035, 0.7], [2310, 0.02, 0.5], [130, 0.05, 1.2]];
  const hits = [[0, 0.4], [0.16, 1], [0.27, 0.5], [0.34, 0.3], [0.39, 0.18]].map(([at, g]) => [at * between(r, 0.9, 1.1), g]);
  return draw(0.9, 0.65, (t) => hits.reduce((v, [at, g]) => v + ring(t - at, tin) * g, 0));
};

const book = (seed) => {
  const r = dice(seed);
  const cover = new Filter();
  return draw(0.4, 0.65, (t) => ring(t, [[118, 0.05, 1.3], [260, 0.03, 0.7]]) + cover.run(r() * 2 - 1, 900).low * fade(t, 0.03) * 1.6);
};

const bubbles = (seed) => {
  const r = dice(seed);
  const pops = Array.from({ length: 11 }, () => [r() * 0.9, between(r, 330, 820), r()]);
  return draw(1.2, 0.5, (t) => pops.reduce((v, [at, hz, g]) => {
    const s = t - at;
    return s > 0 && s < 0.12 ? v + Math.sin(TAU * hz * (1 + s * 6) * s) * rise(s, 0.004) * fade(s, 0.022) * g : v;
  }, 0));
};

const bell = (hz, seconds, peak, delay = 0) => (t) => ring(t - delay, [[hz, seconds, peak], [hz * 2.01, seconds * 0.55, peak * 0.4], [hz * 2.99, seconds * 0.3, peak * 0.22], [hz * 5.1, seconds * 0.1, peak * 0.12]]);
// 엘리베이터 도착음. 새 직원이 출근한다
const elevator = () => {
  const [one, two] = [bell(784, 0.5, 1), bell(622, 0.7, 0.9, 0.32)];
  return draw(2.2, 0.5, (t) => one(t) + two(t));
};

// 메뉴의 버튼. 키보드(짧은 잡음)와 헷갈리지 않게 음이 있는 소리로 만든다. 배경 음악과 같은 라단조의 음이라 겹쳐도 어울린다
// 커서가 닿으면 낮고 부드러운 '통', 누르면 두 음이 겹친 묵직한 '둥'
const hover = () => draw(0.26, 0.6, (t) => ring(t, [[293.7, 0.05, 1], [587.3, 0.022, 0.25]]) * rise(t, 0.004));
const press = () => draw(0.6, 0.85, (t) => ring(t, [[146.8, 0.1, 0.7], [220, 0.13, 0.9], [293.7, 0.1, 0.6], [440, 0.07, 0.4], [587.3, 0.05, 0.2]]) * rise(t, 0.003));

// ───────────── 괴물과 직원 ─────────────

// 목에서 나는 소리. pitch(t) 로 떨리는 성대를 만들고 입 모양(울림통)으로 거른다
function throat(seconds, peak, seed, { pitch, mouth, rough, breath, shape }) {
  const r = dice(seed);
  const tubes = mouth.map(([, , q]) => new Filter(q));
  const slow = new Filter();
  let phase = 0;
  return draw(seconds, peak, (t) => {
    const p = t / seconds;
    phase += (pitch(p, t) * (1 + slow.run(r() * 2 - 1, 28).low * rough)) / RATE;
    const cord = 1 - 2 * (phase % 1);
    const source = cord * (1 - breath) + (r() * 2 - 1) * breath;
    let v = 0;
    mouth.forEach(([hz, gain], i) => (v += tubes[i].run(source, typeof hz === 'function' ? hz(p) : hz).band * gain));
    return Math.tanh(v * 1.8) * shape(p, t);
  });
}

const roar = (seed) => {
  const under = throat(2.0, 1, seed + 50, {
    pitch: (p) => 46 - 16 * p, mouth: [[170, 1.4, 1.2], [420, 0.8, 2]], rough: 2.2, breath: 0.25, shape: (p) => rise(p, 0.08) * (1 - p) ** 0.8,
  });
  const top = throat(2.0, 1, seed, {
    pitch: (p) => 118 * (1 + 0.5 * Math.sin(Math.PI * Math.min(1, p * 1.6))) * (1 - 0.45 * p),
    mouth: [[(p) => 420 + 520 * Math.sin(Math.PI * p), 1.3, 3], [1250, 0.8, 4], [2700, 0.35, 5]],
    rough: 3.4, breath: 0.42, shape: (p, t) => rise(p, 0.05) * (1 - p) ** 1.1 * (0.72 + 0.28 * Math.sin(TAU * 27 * t)),
  });
  return finish(under.map((v, i) => v * 0.9 + top[i]), 0.95);
};

const growl = (seed) => throat(1.7, 0.8, seed, {
  pitch: (p) => 39 + 9 * Math.sin(p * 5), mouth: [[210, 1.3, 2], [610, 0.7, 3], [1500, 0.2, 4]], rough: 2.8, breath: 0.35, shape: (p) => Math.sin(Math.PI * p) ** 0.8,
});

const groan = (seed, base) => throat(1.0, 0.55, seed, {
  pitch: (p) => base * (1.15 - 0.4 * p), mouth: [[480, 1.2, 4], [980, 0.6, 5], [2300, 0.15, 5]], rough: 1.4, breath: 0.3, shape: (p) => Math.sin(Math.PI * p),
});

const thud = (seed) => {
  const r = dice(seed);
  const flesh = new Filter(0.9);
  return draw(0.28, 0.85, (t) => ring(t, [[96, 0.045, 1.4], [175, 0.03, 0.8]]) + flesh.run(r() * 2 - 1, 500 + 2600 * fade(t, 0.012)).low * fade(t, 0.035) * 2);
};

const skull = (seed) => {
  const r = dice(seed);
  const bone = new Filter(1.4);
  return draw(0.42, 0.95, (t) => {
    const snap = [0, 0.011, 0.026].reduce((v, at) => v + (t >= at ? bone.run(r() * 2 - 1, 2500).band * fade(t - at, 0.006) : 0), 0);
    return snap * 2.2 + ring(t, [[1480, 0.05, 0.5], [2230, 0.035, 0.35], [130, 0.05, 1.3]]);
  });
};

const wall = (seed) => {
  const r = dice(seed);
  const dust = new Filter();
  const crumbs = Array.from({ length: 9 }, () => [between(r, 0.05, 0.5), between(r, 1700, 5200), r() * 0.16]);
  return draw(0.65, 0.7, (t) => ring(t, [[210, 0.02, 1], [540, 0.012, 0.6]]) + dust.run(r() * 2 - 1, 400 + 4200 * fade(t, 0.02)).low * fade(t, 0.05) * 1.8
    + crumbs.reduce((v, [at, hz, g]) => v + ring(t - at, [[hz, 0.006, g]]), 0));
};

const clang = (k) => draw(1.1, 0.7, (t) => ring(t, [[310 * k, 0.3, 0.8], [742 * k, 0.22, 0.7], [1190 * k, 0.16, 0.6], [1830 * k, 0.1, 0.5], [2960 * k, 0.05, 0.4], [88, 0.06, 1]]));

// 피가 '촥' 하고 뿌려진다. 물줄기가 한 번에 터져 나가고, 벽과 바닥에 방울이 후두둑 떨어진다
const spray = (seed) => {
  const r = dice(seed);
  const [jet, sheet, wet, skin] = [new Filter(0.9), new Filter(1), new Filter(1.2), new Filter(0.6)];
  const drops = Array.from({ length: 26 }, () => {
    const at = 0.09 + r() ** 1.8 * 0.5;
    return { at, gain: between(r, 0.25, 0.8) * (1 - at), hz: between(r, 800, 2600), filter: new Filter(2.2) };
  });
  let grain = 1;
  return draw(0.8, 0.9, (t) => {
    if (r() < 0.02) grain = between(r, 0.45, 1.25); // 고르지 않은 물결이라야 바람 소리가 아니라 액체로 들린다
    const n = r() * 2 - 1;
    const burst = jet.run(n, 850 + 3000 * fade(t, 0.045)).band * rise(t, 0.006) * fade(t, 0.055) * 2.4;
    const slap = t > 0.045 ? sheet.run(r() * 2 - 1, 1500).band * fade(t - 0.045, 0.07) * 1.5 : 0;
    const body = wet.run(r() * 2 - 1, 380).band * fade(t, 0.06) * 2.6;
    let v = (burst + slap) * grain + body;
    for (const d of drops) {
      const s = t - d.at;
      if (s > 0 && s < 0.05) v += d.filter.run(r() * 2 - 1, d.hz).band * fade(s, 0.007) * d.gain;
    }
    return skin.run(v, 5200).low; // 바람 새는 듯한 가장 높은 소리는 덜어 낸다
  });
};

// 괴물이 그림자 조각으로 흩어진다
const dissolve = (seed) => {
  const r = dice(seed);
  const ash = new Filter(1.1);
  const cry = roar(seed + 9);
  return draw(1.7, 0.9, (t) => (cry[Math.round(t * 1.35 * RATE)] ?? 0) * fade(t, 0.3) * 1.1 + ash.run(r() * 2 - 1, 3600 * fade(t, 0.5) + 260).band * rise(t, 0.05) * fade(t, 0.4) * 1.5 + ring(t, [[58, 0.16, 1.2]]));
};

const stomp = (seed) => {
  const r = dice(seed);
  const floor = new Filter();
  let phase = 0;
  return draw(0.55, 0.95, (t) => {
    phase += (TAU * (34 + 48 * fade(t, 0.03))) / RATE;
    return Math.sin(phase) * fade(t, 0.12) * 1.3 + floor.run(r() * 2 - 1, 230).low * fade(t, 0.07) * 1.6 + ring(t - 0.03, [[410, 0.02, 0.15], [890, 0.012, 0.1]]);
  });
};

const boom = (seed) => {
  const r = dice(seed);
  const air = new Filter();
  const debris = new Filter(1.2);
  let phase = 0;
  return draw(2.4, 0.97, (t) => {
    phase += (TAU * (26 + 74 * fade(t, 0.09))) / RATE;
    const rubble = debris.run(r() < 0.012 * fade(t, 0.5) ? (r() * 2 - 1) * 9 : 0, 1100).band;
    return Math.tanh((Math.sin(phase) * fade(t, 0.32) * 1.1 + air.run(r() * 2 - 1, 160 + 2400 * fade(t, 0.14)).low * fade(t, 0.34) * 3.4) * 1.4) + rubble * 0.7;
  });
};

const shutter = (seed) => {
  const r = dice(seed);
  const slat = [[620, 0.02, 0.8], [1370, 0.014, 0.7], [2450, 0.009, 0.5]];
  const hits = Array.from({ length: 15 }, (_, n) => [n * 0.046, between(r, 0.4, 0.8)]);
  const slam = [[74, 0.12, 2], [233, 0.16, 1], [588, 0.12, 0.7], [1310, 0.07, 0.5]];
  return draw(1.5, 0.92, (t) => hits.reduce((v, [at, g]) => v + ring(t - at, slat) * g, 0) + ring(t - 0.7, slam) * 1.4);
};

// 게임 오버: 괴물의 손이 바람을 가르며 다가온다. 코앞(0.52초)에서 가장 커졌다가 뚝 끊긴다
const swoop = (seed) => {
  const r = dice(seed);
  const [wind, low] = [new Filter(1.1), new Filter(0.8)];
  return draw(0.62, 0.92, (t) => {
    const near = Math.min(1, t / 0.52) ** 2.4;
    return (wind.run(r() * 2 - 1, 180 + 1500 * near).band * 1.8 + low.run(r() * 2 - 1, 70 + 160 * near).low * 5) * near * Math.min(1, (0.62 - t) / 0.08);
  });
};

// 감옥 창살: 사슬이 풀리며 미끄러져 내려오는 소리와, 바닥에 꽂히는 무거운 쇳소리
const gateFall = (seed) => {
  const r = dice(seed);
  const rail = new Filter(1.4);
  const links = Array.from({ length: 13 }, (_, n) => [0.36 * (n / 13) ** 0.6, between(r, 0.8, 1.25), between(r, 0.4, 0.9)]);
  return draw(0.42, 0.75, (t) => links.reduce((v, [at, k, g]) => v + ring(t - at, [[1240 * k, 0.012, 0.8], [2710 * k, 0.008, 0.6], [480 * k, 0.014, 0.5]]) * g, 0) + rail.run(r() * 2 - 1, 700 + 1500 * t).band * t * 2.2);
};
const gateSlam = (seed) => {
  const r = dice(seed);
  const crash = new Filter();
  const iron = [[61, 0.16, 2.4], [148, 0.5, 1], [211, 0.7, 0.8], [397, 0.6, 0.6], [633, 0.45, 0.5], [1047, 0.3, 0.4], [1720, 0.16, 0.35], [2630, 0.08, 0.3]];
  return draw(2.6, 0.97, (t) => Math.tanh((ring(t, iron) + ring(t - 0.15, iron) * 0.32 + ring(t - 0.29, iron) * 0.14 + crash.run(r() * 2 - 1, 500 + 6000 * fade(t, 0.03)).low * fade(t, 0.06) * 3) * 0.8));
};

// 폭주를 모으는 소리: 숨을 들이마시듯 부풀어 오른다
const charge = (seed) => {
  const r = dice(seed);
  const wind = new Filter(1.8);
  let phase = 0;
  return draw(2.2, 0.85, (t) => {
    const p = t / 2.2;
    phase += (48 + 90 * p * p) / RATE;
    const throb = 0.6 + 0.4 * Math.sin(TAU * (5 + 11 * p) * t);
    return (Math.tanh(Math.sin(TAU * phase) * 3) * 0.5 + wind.run(r() * 2 - 1, 240 + 1900 * p * p).band * 1.5) * throb * p ** 1.3 * Math.min(1, (1 - p) * 14);
  });
};

const heart = () => {
  const beat = (s, g) => (s < 0 ? 0 : Math.sin(TAU * (43 * s + 1.1 * (1 - fade(s, 0.03)))) * rise(s, 0.006) * fade(s, 0.065) * g);
  return draw(0.55, 0.95, (t) => beat(t, 1) + beat(t - 0.19, 0.72));
};

const thunder = (seed) => {
  const r = dice(seed);
  const sky = new Filter();
  const swell = new Filter();
  const crack = new Filter();
  return draw(5, 0.8, (t) => {
    const roll = 0.25 + 9 * Math.abs(swell.run(r() * 2 - 1, 2.6).low);
    return sky.run(r() * 2 - 1, 85 + 420 * fade(t, 0.7)).low * rise(t, 0.18) * fade(t, 1.35) * roll + crack.run(r() * 2 - 1, 1200).band * fade(Math.abs(t - 0.12), 0.05) * 0.16;
  });
};

// 새 층이 내려오며 내는 쇳소리와 울림. 바닥에 닿는 순간(1.34초) 끊긴다
const descend = (seed) => {
  const r = dice(seed);
  const rumble = new Filter();
  const steel = creak(seed + 3, 34, 1.4);
  return draw(1.4, 0.85, (t) => rumble.run(r() * 2 - 1, 90 + 260 * (t / 1.4)).low * (t / 1.4) ** 1.6 * 4 + steel[Math.min(steel.length - 1, Math.round(t * RATE))] * 0.8 * (t / 1.4));
};

const toll = () => {
  const [low, high] = [bell(73.4, 2.4, 1), bell(174.6, 1.3, 0.7)];
  return draw(5.5, 0.9, (t) => low(t) + high(t) + ring(t, [[110.8, 1.6, 0.4], [155.6, 1.2, 0.3]]));
};

const second = () => draw(0.12, 0.7, (t) => ring(t, [[1850, 0.008, 0.9], [760, 0.014, 0.8], [3900, 0.004, 0.4]]));

// ───────────── 방마다 깔리는 소리 ─────────────

function tone(seed, { hum, air, hiss = 0, extra }) {
  const r = dice(seed);
  const [low, high] = [new Filter(), new Filter(0.8)];
  const drift = new Filter();
  return loop(6, 0.5, (t) => {
    const n = r() * 2 - 1;
    const sway = 1 + drift.run(r() * 2 - 1, 0.8).low * 6;
    return low.run(n, air[0]).low * air[1] * sway + high.run(n, 3800).band * hiss;
  }, (t) => hum.reduce((v, [hz, gain]) => v + Math.sin(TAU * hz * t) * gain, extra?.(t) ?? 0)); // 6초에 딱 떨어지는 진동수만 쓴다
}

const clockwork = (t) => ring(t % 1, [[2100, 0.006, 0.55], [880, 0.012, 0.5]]) * (Math.floor(t) % 2 ? 0.6 : 1);

function rain(seed) {
  const r = dice(seed);
  const [far, near] = [new Filter(), new Filter(1.6)];
  return loop(8, 0.5, () => far.run(r() * 2 - 1, 1500).low * 0.8 + near.run(r() < 0.0035 ? (r() * 2 - 1) * 9 : 0, 2600).band * 0.7);
}

// 겉을 천으로 싼 듯 먹먹한 피아노. 가온 다 위 라(440Hz) 하나를 만들어 빠르기를 바꿔 쓴다
const piano = () => {
  const r = dice(5);
  const hammer = new Filter();
  const parts = Array.from({ length: 11 }, (_, i) => {
    const n = i + 1;
    return [440 * n * Math.sqrt(1 + 0.0005 * n * n), 2.1 / n ** 0.85, 1 / n ** 1.75];
  });
  return draw(5, 0.8, (t) => ring(t, parts) * rise(t, 0.004) + ring(t, parts.slice(0, 3).map(([hz, time, g]) => [hz * 1.0016, time * 1.3, g * 0.5])) * rise(t, 0.004)
    + hammer.run(r() * 2 - 1, 420).low * fade(t, 0.02) * 0.5);
};

// 태엽 오르골의 쇠빗 한 가닥(높은 라, 880Hz). 빠르기를 바꿔 쓴다
const box = () => {
  const r = dice(9);
  const pluck = new Filter(1.2);
  return draw(2.6, 0.75, (t) => ring(t, [[880, 0.62, 1], [881.9, 0.5, 0.35], [1760, 0.3, 0.13], [5510, 0.05, 0.2], [9240, 0.018, 0.1]]) * rise(t, 0.0015)
    + pluck.run(r() * 2 - 1, 3200).band * fade(t, 0.003) * 0.5);
};
// 오르골의 태엽을 감는 소리: 드르륵, 드르륵
const crank = () => {
  const teeth = Array.from({ length: 16 }, (_, n) => [n * 0.052 + (n > 7 ? 0.24 : 0), 0.7 + (n % 8) * 0.05]);
  return draw(1.3, 0.5, (t) => teeth.reduce((v, [at, k]) => v + ring(t - at, [[1650 * k, 0.006, 0.8], [3100 * k, 0.004, 0.5], [420, 0.008, 0.5]]), 0));
};

// ───────────── 엔딩의 비와 바람 ─────────────

// 왼쪽과 오른쪽을 따로 만들어 넓게 들리게 한다
const both = (make) => [make(1), make(2)];
const air = () => both((side) => {
  const r = dice(60 + side);
  return loop(7, 0.9, () => r() * 2 - 1);
});
// 길바닥을 때리는 장대비: 솨아아
const downpour = () => both((side) => {
  const r = dice(70 + side);
  const [sheet, street, splash, sway] = [new Filter(0.35), new Filter(0.5), new Filter(1.5), new Filter()];
  return loop(9, 0.6, () => {
    const n = r() * 2 - 1;
    const swell = 1 + sway.run(r() * 2 - 1, 0.5).low * 9;
    return (sheet.run(n, 3400).band * 1.1 + street.run(n, 700).low * 0.45) * swell + splash.run(r() < 0.006 ? (r() * 2 - 1) * 8 : 0, 2100).band * 0.6;
  });
});
// 젖은 바닥에 무거운 것이 끌린다. 걸렸다 미끄러지기를 되풀이한다
const drag = (seed) => {
  const r = dice(80 + seed);
  const [grit, wet, slip] = [new Filter(0.9), new Filter(2), new Filter()];
  return draw(2, 0.7, (t) => {
    const n = r() * 2 - 1;
    const stick = Math.max(0, 0.35 + slip.run(r() * 2 - 1, 9).low * 14);
    return (grit.run(n, 330 + 130 * Math.sin(t * 5)).band + wet.run(n, 1300).band * 0.12) * stick * Math.sin(Math.PI * Math.min(1, t / 2)) ** 0.7;
  });
};
// 탄피가 바람에 굴러 부딪힌다
const casing = () => {
  const r = dice(90);
  const taps = [0, 0.13, 0.22, 0.29, 0.52, 0.58].map((at) => [at, between(r, 0.9, 1.1), between(r, 0.3, 1)]);
  return draw(1, 0.5, (t) => taps.reduce((v, [at, k, g]) => v + ring(t - at, [[3900 * k, 0.05, 1], [6350 * k, 0.03, 0.6], [8900 * k, 0.02, 0.4]]) * g, 0));
};
// 바람에 펄럭이는 종이
const flutter = (seed) => {
  const r = dice(95 + seed);
  const [leaf, crease] = [new Filter(0.6), new Filter(1.4)];
  let phase = 0;
  return draw(1.4, 0.6, (t) => {
    phase += (11 + 7 * Math.sin(t * 6 + seed)) / RATE;
    const flap = Math.abs(Math.sin(Math.PI * phase)) ** 5;
    return (leaf.run(r() * 2 - 1, 2600).band * flap + crease.run(r() < 0.004 ? (r() * 2 - 1) * 6 : 0, 4200).band * 0.5) * Math.sin(Math.PI * Math.min(1, t / 1.4));
  });
};

// 울림. 소리를 이 파형에 겹치면 그 공간에서 난 것처럼 들린다
function space(seed, seconds, time, bright) {
  return [0, 1].map((side) => {
    const r = dice(seed + side);
    const wall = new Filter();
    const data = new Float32Array(Math.round(seconds * RATE));
    let power = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / RATE;
      data[i] = wall.run(r() * 2 - 1, 260 + bright * fade(t, time * 0.8)).low * fade(t, time) * rise(t, 0.004);
      power += data[i] ** 2;
    }
    return data.map((v) => v / Math.sqrt(power));
  });
}

// 이름 → 만드는 법. 앞에 있는 것부터 미리 만든다
export const RECIPES = {
  // 적힌 순서대로 만든다. 켜자마자 음악이 나오게 타이틀에서 쓰는 소리부터 둔다
  second, box, crank, hall: () => space(11, 4.6, 1.15, 3200), hover, press,
  tone_office: () => tone(1, { hum: [[60, 0.05], [120, 0.1], [240, 0.05], [360, 0.022]], air: [320, 1] }),
  shot1: () => gunshot(1), shot2: () => gunshot(2), shot3: () => gunshot(3),
  powerDown: () => powerDown(4), rain: () => rain(6), piano, office: () => space(21, 0.8, 0.16, 5200),
  key1: () => key(1), key2: () => key(2), key3: () => key(3), key4: () => key(4), key5: () => key(5), space: () => key(6, 1.45),
  click1: () => mouseClick(1), click2: () => mouseClick(2, 2), flicker1: () => flicker(1), flicker2: () => flicker(2),
  heart, thud1: () => thud(1), thud2: () => thud(2), skull: () => skull(1), wall1: () => wall(1), wall2: () => wall(2), clang: () => clang(1),
  roar1: () => roar(1), roar2: () => roar(2), growl1: () => growl(1), growl2: () => growl(2),
  groanMan: () => groan(3, 98), groanWoman: () => groan(4, 172),
  spray1: () => spray(1), spray2: () => spray(2), spray3: () => spray(3), dissolve: () => dissolve(1), stomp1: () => stomp(1), stomp2: () => stomp(2),
  boom: () => boom(1), shutter: () => shutter(1), charge: () => charge(1), thunder1: () => thunder(1), thunder2: () => thunder(2),
  air, downpour, drag1: () => drag(1), drag2: () => drag(2), casing, flutter1: () => flutter(1), flutter2: () => flutter(2),
  hinge1: () => creak(7, 78, 1.5), hinge2: () => creak(8, 61, 2), mast: () => creak(9, 112, 1.8),
  swoop: () => swoop(1), gateFall: () => gateFall(1), gateSlam: () => gateSlam(1),
  descend: () => descend(1), toll, elevator,
  phone, printer: () => printer(1), paper1: () => paper(1), paper2: () => paper(2), chair: () => creak(1, 62, 0.5), wood: () => creak(2, 31, 0.9),
  drip: () => drip(1), cup: () => cup(1), beep, arcade, can: () => can(1), book: () => book(1), bubbles: () => bubbles(1),
  // 방의 공기. 이름은 config.js 의 ROOMS 와 같다
  tone_meeting: () => tone(2, { hum: [[90, 0.09], [180, 0.05], [540, 0.018]], air: [620, 0.9], hiss: 0.05 }),
  tone_pantry: () => tone(3, { hum: [[60, 0.2], [120, 0.16], [180, 0.05]], air: [240, 0.7], extra: (t) => Math.sin(TAU * 60 * t) * Math.sin(TAU * 7 * t) * 0.06 }),
  tone_server: () => tone(4, { hum: [[110, 0.08], [220, 0.12], [331, 0.07], [442, 0.04]], air: [1100, 1.1], hiss: 0.12 }),
  tone_lounge: () => tone(5, { hum: [[100, 0.12], [200, 0.07], [300, 0.03]], air: [280, 0.7], hiss: 0.16 }),
  tone_archive: () => tone(6, { hum: [[50, 0.03]], air: [210, 1], extra: clockwork }),
  tone_executive: () => tone(7, { hum: [[55, 0.14], [82.5, 0.06]], air: [190, 0.9], extra: (t) => clockwork(t) * 0.8 }),
};

// 채널마다 하나씩, Float32Array 의 목록
export function build(name) {
  const made = RECIPES[name]();
  return Array.isArray(made) ? made : [made];
}
