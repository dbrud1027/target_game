// 게임 오버 연출. 리타이어한 까닭에 따라 괴물의 손이 화면을 덮치거나 감옥 창살이 내려와 화면이 꺼지고, 엔딩 일러스트가 떠오른다.
import { DOT, VIEW } from './config.js';
import { images, sprite } from './images.js';
import { SHEETS } from './sheets.js';
import { loadNumber, save } from './storage.js';

const W = 960; // 일러스트의 폭
const H = VIEW.h * DOT;
const ARTS = 3; // 엔딩마다 일러스트가 세 장
const FADE = 70; // 넓은 화면에서 그림의 끝이 어두워지는 폭

// 시각은 모두 게임이 끝난 순간부터의 초. dark: 화면이 꺼지는 때, lit: 일러스트가 떠오르는 때, text: 결과 글자가 나오는 때
// art 뒤에 1, 2, 3 이 붙은 그림이 그 엔딩을 볼 때마다 차례로 나온다
const SCENES = {
  wiped: { art: 'end_wiped', dark: [0.6, 0.86], lit: [1.5, 2.9], text: 2.3, cues: [[0.1, 'swoop'], [0.62, 'grab']] },
  mistakes: { art: 'end_fired', dark: [1.1, 1.7], lit: [2.1, 3.5], text: 2.9, cues: [[0.1, 'gateFall'], [0.44, 'gateSlam']] },
};
const HAND = { from: 0.1, open: 0.52, close: 0.86 }; // 손이 뻗어 오고, 코앞에서 움켜쥔다
const GATE = { from: 0.1, down: 0.44 };

const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v) => Math.min(1, Math.max(0, v));
const between = (t, [a, b]) => clamp((t - a) / (b - a));

export class Ending {
  constructor(sound) {
    this.sound = sound;
    this.scene = null;
    this.art = null;
    // 다음에 나올 그림의 순서(0부터). 엔딩마다 따로 세고, 게임을 껐다 켜도 이어진다
    this.next = Object.fromEntries(Object.keys(SCENES).map((reason) => [reason, Math.trunc(loadNumber(`ending.${reason}`, 0, ARTS - 1, 0))]));
  }

  start(reason) {
    this.scene = SCENES[reason];
    this.cues = [...this.scene.cues, [this.scene.dark[1], 'hush'], [this.scene.lit[0], 'scenery']];
    this.art = `${this.scene.art}_${this.next[reason] + 1}`;
    this.next[reason] = (this.next[reason] + 1) % ARTS;
    save(`ending.${reason}`, this.next[reason]);
    this.age = 0;
    this.told = 0;
    this.dust = [];
  }

  reset() {
    this.scene = null;
  }

  // 화면이 완전히 꺼져 게임이 더 보이지 않는가
  get covered() {
    return this.scene !== null && this.age >= this.scene.dark[1];
  }

  // 결과 글자를 보여줄 때가 되었는가
  get ready() {
    return this.age >= this.scene.text;
  }

  update(dt) {
    if (!this.scene) return;
    this.age += dt;
    while (this.told < this.cues.length && this.age >= this.cues[this.told][0]) {
      const [, name] = this.cues[this.told++];
      this.sound[name](this.art);
      if (name === 'gateSlam') this.dust = Array.from({ length: 90 }, () => ({ x: Math.random(), vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 190, y: 0, size: Math.ceil(Math.random() * 3) }));
    }
    for (const d of this.dust) {
      d.vy += 420 * dt;
      d.y = Math.min(0, d.y + d.vy * dt);
      d.x += (d.vx * dt) / W;
    }
  }

  // 화면이 꺼지기 전에는 render.js 가 그린 게임 위에 겹쳐 그린다
  draw(ctx, view, dpr) {
    if (!this.scene) return;
    const wide = Math.ceil(view.w * DOT);
    const unit = (view.scale * dpr) / DOT;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.covered) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    }
    ctx.save();
    ctx.setTransform(unit, 0, 0, unit, 0, view.top * dpr);
    ctx.imageSmoothingEnabled = false;
    ctx.beginPath();
    ctx.rect(0, 0, wide, H);
    ctx.clip();
    if (this.covered) this.illustration(ctx, wide);
    else {
      if (!still.matches) this.scene === SCENES.wiped ? this.hand(ctx, wide) : this.gate(ctx, wide);
      this.black(ctx, wide, between(this.age, this.scene.dark));
    }
    ctx.restore();
  }

  black(ctx, wide, amount) {
    if (amount <= 0) return;
    ctx.fillStyle = `rgb(0 0 0 / ${amount})`;
    ctx.fillRect(0, 0, wide, H);
  }

  // 검은 손이 화면 아래에서 뻗어 와 활짝 펼쳐졌다가, 코앞에서 움켜쥐며 화면을 모두 가린다
  hand(ctx, wide) {
    const t = this.age;
    const reach = between(t, [HAND.from, HAND.open]);
    if (reach <= 0) return;
    const grip = between(t, [HAND.open, HAND.close]);
    this.black(ctx, wide, reach * 0.45);
    const { h } = SHEETS.end_hand;
    const full = (H / h) * 1.25; // 펼친 손가락이 화면의 위아래에 닿는 크기
    const size = full * (0.22 + 0.78 * reach ** 2.6) * (1 + grip ** 1.6 * 1.3);
    const shake = (1 - grip) * reach * 5;
    ctx.save();
    ctx.translate(wide / 2 + Math.sin(t * 83) * shake, H * (1.12 + (1 - reach) * 0.35 + grip * 0.55));
    ctx.rotate((1 - reach) * -0.22);
    sprite(ctx, 'end_hand', grip > 0.12 ? 'grab' : 'open', 0, 0, { size });
    ctx.restore();
  }

  // 창살이 떨어져 바닥에 부딪히고, 조금 튀었다가 멎는다
  gate(ctx, wide) {
    const t = this.age;
    const fall = between(t, [GATE.from, GATE.down]);
    if (fall <= 0) return;
    const after = Math.max(0, t - GATE.down);
    const jolt = fall < 1 ? 0 : Math.abs(Math.sin(after * 21)) * 16 * Math.exp(-after * 9);
    const y = Math.round(-H * (1 - fall ** 2.2) - jolt);
    this.black(ctx, wide, 0.5 * fall);
    const { w } = SHEETS.end_bars;
    const x0 = Math.round((wide - w) / 2 + Math.sin(after * 95) * 5 * Math.exp(-after * 10) * (fall === 1));
    for (let x = x0 - Math.ceil(Math.max(0, x0) / w) * w; x < wide; x += w) ctx.drawImage(images.end_bars, x, y);
    ctx.fillStyle = '#949aa4';
    for (const d of this.dust) if (d.y < 0) ctx.fillRect(Math.round(d.x * wide), Math.round(H - 4 + d.y), d.size, d.size);
  }

  illustration(ctx, wide) {
    const light = between(this.age, this.scene.lit);
    if (light <= 0) return;
    const image = images[this.art];
    const x0 = Math.round((wide - W) / 2);
    ctx.drawImage(image, x0, 0);
    if (x0 > 0) this.edges(ctx, x0);
    this.black(ctx, wide, 1 - light);
  }

  // 16:9 보다 넓은 화면: 그림의 양 끝이 어둠 속으로 사라지게 한다
  edges(ctx, x0) {
    for (const [edge, inward] of [[x0, 1], [x0 + W, -1]]) {
      const shade = ctx.createLinearGradient(edge, 0, edge + inward * FADE, 0);
      shade.addColorStop(0, '#000');
      shade.addColorStop(1, 'rgb(0 0 0 / 0)');
      ctx.fillStyle = shade;
      ctx.fillRect(inward > 0 ? edge : edge - FADE, 0, FADE, H);
    }
  }
}
