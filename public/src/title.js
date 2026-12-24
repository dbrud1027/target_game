// 타이틀 화면. 일러스트, 로고, START 버튼을 게임과 같은 도트 그림판에 그리고, 버튼을 쏘고 게임으로 넘어가는 연출을 맡는다.
import { DOT, VIEW } from './config.js';
import { images, layer, sprite } from './images.js';
import { SHEETS } from './sheets.js';

const W = 960; // 일러스트의 폭. 화면이 더 넓으면 양옆을 어둠 속으로 이어 그린다
const H = VIEW.h * DOT;
const LOGO_Y = 6;
const BUTTON_Y = 456;
const GEAR_EDGE = 9; // 톱니바퀴는 작으므로 그림보다 이만큼 넓게 눌린다
const HOLE_EDGE = { x: 28, y: 20 }; // 총알 자국이 버튼 밖으로 나가지 않게 두는 여백
const FADE = 190; // 넓은 화면에서 양옆이 완전히 어두워지기까지의 폭
const LIGHTS_OUT = 0.46; // 쏜 뒤 사무실 불이 나가는 때(초)
const SCREENS_OUT = 0.68; // 모니터까지 꺼지고 괴물의 눈만 남는 때
const DONE = 0.95;
const CHIPS = ['#2f3541', '#3b4250', '#767d8a', '#d8d8d5'];

const still = matchMedia('(prefers-reduced-motion: reduce)');
const rand = (a, b) => a + Math.random() * (b - a);

export class Title {
  constructor() {
    this.time = 0;
    this.reset();
  }

  reset() {
    this.shot = null;
  }

  // 투명한 진짜 버튼을 그림 위에 겹친다. 클릭과 키보드 조작은 그 버튼이 받는다
  place(view, buttons) {
    const wide = Math.ceil(view.w * DOT);
    const dots = (n) => `calc(var(--u) * ${n / DOT})`;
    for (const [name, element] of Object.entries(buttons)) {
      const { x, y, w, h } = this.spot(name, wide);
      const edge = name === 'option' ? GEAR_EDGE : 0;
      Object.assign(element.style, { left: dots(x - edge), top: dots(y - edge), width: dots(w + edge * 2), height: dots(h + edge * 2) });
    }
  }

  // 버튼의 자리(도트). START 는 통로 한가운데, 옵션(톱니바퀴)은 오른쪽 아래 구석
  spot(name, wide) {
    const { w, h } = SHEETS[name];
    if (name === 'option') return { x: wide - w - 14, y: H - h - 14, w, h };
    return { x: Math.round((wide - W) / 2) + Math.round((W - w) / 2), y: BUTTON_Y, w, h };
  }

  // (x, y) 는 버튼 왼쪽 위에서 잰 도트. 그 자리에 총알 자국을 남긴다
  fire(x, y) {
    if (this.shot) return false;
    const { w, h } = SHEETS.start;
    const clamp = (v, edge, size) => Math.round(Math.min(size - edge, Math.max(edge, v)));
    this.shot = {
      age: 0,
      x: clamp(x, HOLE_EDGE.x, w),
      y: clamp(y, HOLE_EDGE.y, h),
      chips: Array.from({ length: 26 }, (_, i) => ({ x: 0, y: 0, vx: rand(-190, 190), vy: rand(-260, 40), size: Math.ceil(rand(0, 3)), color: CHIPS[i % CHIPS.length] })),
    };
    return true;
  }

  // 연출이 끝나 게임으로 넘어갈 때가 되면 true
  update(dt) {
    this.time += dt;
    if (!this.shot) return false;
    this.shot.age += dt;
    for (const c of this.shot.chips) {
      c.vy += 900 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
    }
    return this.shot.age >= DONE;
  }

  draw(ctx, view, dpr, hover) {
    const wide = Math.ceil(view.w * DOT);
    if (this.dots?.canvas.width !== wide) this.dots = layer(wide, H);
    this.paint(this.dots, wide, hover);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    const unit = (view.scale * dpr) / DOT;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.dots.canvas, 0, view.top * dpr, wide * unit, H * unit);
  }

  paint(d, wide, hover) {
    const { shot } = this;
    const t = still.matches ? 2 : this.time;
    const age = shot?.age ?? -1;
    // 8초마다 불이 한 번 깜박이다 나간다. 모니터와 괴물의 눈만 남는다. 버튼을 쏘면 바로 나간다
    const beat = t % 8;
    let dark = beat > 6.2 && beat < 6.3 ? 0.55 : beat > 6.75 && beat < 7.7 ? 0.9 : 0;
    if (shot) dark = age < LIGHTS_OUT ? 0 : age < SCREENS_OUT ? 0.93 : 1;

    d.setTransform(1, 0, 0, 1, 0, 0);
    d.fillStyle = '#000';
    d.fillRect(0, 0, wide, H);
    const x0 = Math.round((wide - W) / 2);
    d.save();
    if (shot && !still.matches) {
      const power = 9 * Math.exp(-age * 9);
      d.translate(Math.round(Math.sin(age * 90) * power), Math.round(Math.cos(age * 71) * power * 0.8));
    }
    const everywhere = (name) => { // 일러스트와, 넓은 화면에서 양옆으로 거울처럼 이어지는 부분
      d.drawImage(images[name], x0, 0);
      if (x0 <= 0) return;
      d.save();
      d.translate(x0, 0);
      d.scale(-1, 1);
      d.drawImage(images[name], 0, 0);
      d.drawImage(images[name], -W * 2, 0);
      d.restore();
    };
    everywhere('title');
    if (dark) {
      d.fillStyle = `rgb(3 4 8 / ${dark})`;
      d.fillRect(-20, -20, wide + 40, H + 40);
      if (dark < 1) everywhere('title_glow');
    }
    if (x0 > 0) this.shade(d, x0, wide);
    const floor = d.createLinearGradient(0, H - 62, 0, H); // 아래쪽 안내 글자가 읽히게
    floor.addColorStop(0, 'rgb(3 4 8 / 0)');
    floor.addColorStop(0.7, 'rgb(3 4 8 / .8)');
    d.fillStyle = floor;
    d.fillRect(-20, H - 62, wide + 40, 82);
    if (dark) d.drawImage(images.title_eye, x0, 0);
    else if (t % 4.7 < 0.13 && !shot) d.drawImage(this.lid(), x0, 0);

    d.globalAlpha = dark === 1 ? 0 : dark > 0.6 ? 0.35 : 1;
    d.drawImage(images.logo, x0 + Math.round((W - SHEETS.logo.w) / 2), LOGO_Y);
    d.globalAlpha = dark === 1 ? 0.25 : dark > 0.6 && shot ? 0.6 : 1;
    this.button(d, this.spot('start', wide).x, hover === 'start');
    const option = this.spot('option', wide);
    if (!shot || age < SCREENS_OUT) sprite(d, 'option', hover === 'option' && !shot ? 'lit' : 'idle', option.x + SHEETS.option.x, option.y + option.h);
    d.globalAlpha = 1;
    d.restore();
    if (shot && age < 0.05) {
      d.fillStyle = 'rgb(240 246 255 / .45)';
      d.fillRect(0, 0, wide, H);
    }
  }

  button(d, x, hover) {
    const { w, h, x: middle } = SHEETS.start;
    const { shot } = this;
    const lit = shot ? shot.age < LIGHTS_OUT : hover;
    if (!shot) {
      sprite(d, 'start', lit ? 'lit' : 'idle', x + middle, BUTTON_Y + h);
      return;
    }
    // 금 간 자국은 키보드 키 위에만 남는다
    this.key ??= layer(w, h);
    this.key.clearRect(0, 0, w, h);
    sprite(this.key, 'start', lit ? 'lit' : 'idle', middle, h);
    this.key.globalCompositeOperation = 'source-atop';
    const half = SHEETS.fx_bullet.h / 2;
    if (shot.age > 0.05) sprite(this.key, 'fx_bullet', 'hole', shot.x, shot.y + half);
    this.key.globalCompositeOperation = 'source-over';
    d.drawImage(this.key.canvas, x, BUTTON_Y);
    const [hx, hy] = [x + shot.x, BUTTON_Y + shot.y];
    if (shot.age < 0.05) sprite(d, 'fx_bullet', 'flash', hx, hy + half);
    else if (shot.age < 0.13) sprite(d, 'fx_bullet', 'burst', hx, hy + half);
    else if (shot.age > 0.2) sprite(d, 'fx_bullet', 'smoke', hx, hy + half);
    for (const c of shot.chips) {
      d.fillStyle = c.color;
      d.fillRect(Math.round(hx + c.x), Math.round(hy + c.y), c.size, c.size);
    }
  }

  shade(d, x0, wide) {
    for (const [from, to] of [[x0, x0 - FADE], [wide - x0, wide - x0 + FADE]]) {
      const g = d.createLinearGradient(from, 0, to, 0);
      g.addColorStop(0, 'rgb(3 4 8 / 0)');
      g.addColorStop(1, 'rgb(3 4 8 / 1)');
      d.fillStyle = g;
      d.fillRect(from < to ? from : -20, -20, x0 + 20, H + 40);
    }
  }

  // 감은 눈: 눈 모양 그대로 어둡게 덮는다
  lid() {
    if (!this.closed) {
      const c = layer(W, H);
      c.drawImage(images.title_eye, 0, 0);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = '#12151c';
      c.fillRect(0, 0, W, H);
      this.closed = c.canvas;
    }
    return this.closed;
  }
}
