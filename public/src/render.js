// 규칙 상태를 화면에 옮긴다. 무엇을 어디에 그릴지만 정하고, 그림 자체는 skin.js 가 맡는다.
import { FLOOR, VIEW } from './config.js';
import { drawOrder, footY } from './geometry.js';
import * as skin from './skin.js';

const BLOOD = { monster: '#d13a48', human: '#c7352b' };

export class Effects {
  constructor() {
    this.marks = [];
    this.bits = [];
    this.recoil = 0;
  }

  add(event) {
    if (event.type === 'shot') {
      this.recoil = 1;
      this.marks.push({ x: event.x, y: event.y, age: 0, hit: event.kind !== 'miss' });
    } else if (event.type === 'death') {
      this.burst(event.x, event.y + 20, BLOOD[event.actor], event.cause === 'shutter' ? 40 : 16);
    } else if (event.type === 'blast') {
      const y = event.floor * FLOOR.h + FLOOR.base + 10;
      for (let x = event.left; x < event.right; x += 14) this.burst(x, y, '#ff7a3d', 3);
    } else if (event.type === 'transform') {
      this.burst(event.x, event.y + 24, '#6fae4a', 14);
    }
  }

  burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      this.bits.push({ x, y, vx: (Math.random() - 0.5) * 150, vy: Math.random() * 130, age: 0, color });
    }
  }

  update(dt) {
    this.recoil = Math.max(0, this.recoil - dt * 7);
    for (const m of this.marks) m.age += dt;
    this.marks = this.marks.filter((m) => m.age < 0.35);
    for (const b of this.bits) {
      b.age += dt;
      b.vy -= 320 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.bits = this.bits.filter((b) => b.age < 0.6);
  }
}

export function render(ctx, { view, dpr, game, camera, effects, time, pointer }) {
  const unit = view.scale * dpr;
  const buildingX = (view.w - FLOOR.w) / 2;
  const screenY = (worldY) => (camera + 0.5) * FLOOR.h + VIEW.h / 2 - worldY;
  const at = (x, y, draw) => {
    ctx.save();
    ctx.translate(x, y);
    draw();
    ctx.restore();
  };

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(unit, 0, 0, unit, 0, view.top * dpr);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, view.w, VIEW.h);
  ctx.clip();

  skin.backdrop(ctx, view.w, camera);
  const visible = game.floors.filter((f) => Math.abs(f.index - camera) < 1.6);
  const near = (floor) => Math.abs(floor - camera) < 2.6;
  if (camera < 1.5) at(buildingX, screenY(0), () => skin.ground(ctx, view.w, buildingX));
  if (camera > game.floors.length - 2.6) at(buildingX, screenY(game.floors.length * FLOOR.h), () => skin.roof(ctx));
  for (const f of visible) at(buildingX, screenY((f.index + 1) * FLOOR.h), () => skin.room(ctx, f, time));

  for (const a of game.actors) {
    if (!a.area || !near(a.floor)) continue;
    const progress = 1 - a.timer / game.params.skillCharge;
    at(buildingX, screenY((a.floor + 1) * FLOOR.h), () => skin.dangerArea(ctx, a.area.left, a.area.right, progress, time));
  }
  for (const c of game.corpses) {
    if (near(c.floor)) at(buildingX + c.x, screenY(footY({ ...c, climb: null })), () => skin.corpse(ctx, c));
  }
  for (const a of drawOrder(game.actors)) {
    if (!near(a.floor)) continue;
    const ruined = a.type === 'monster' ? game.floors.find((f) => f.culprit === a.id) : null;
    at(buildingX + a.x + a.shake, screenY(footY(a)), () => skin.actor(ctx, a, time, ruined ? ruined.index + 1 : null));
  }
  for (const f of visible) {
    if (f.cover > 0) at(buildingX, screenY((f.index + 1) * FLOOR.h), () => skin.shutter(ctx, f, game.params.shutterTime - f.timer));
  }

  for (const b of effects.bits) {
    ctx.fillStyle = b.color;
    ctx.fillRect(buildingX + b.x - 1.5, screenY(b.y) - 1.5, 3, 3);
  }
  for (const m of effects.marks) {
    ctx.globalAlpha = 1 - m.age / 0.35;
    ctx.strokeStyle = m.hit ? '#ffe14d' : '#cfd6e0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(buildingX + m.x, screenY(m.y), 2 + m.age * 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  skin.scope(ctx, view.w);
  if (pointer) at(pointer.x / view.scale, (pointer.y - view.top) / view.scale, () => skin.crosshair(ctx, effects.recoil));
  ctx.restore();
}
