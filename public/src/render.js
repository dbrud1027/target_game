// 규칙 상태를 화면에 옮긴다. 무엇을 어디에 그릴지만 정하고, 그림 자체는 skin.js 가 맡는다.
import { FLOOR, VIEW } from './config.js';
import { drawOrder, footY } from './geometry.js';
import * as skin from './skin.js';

const MARK_COLOR = { miss: '#cfd6e0', shutter: '#cfd6e0', head: '#ffe14d', human: '#ff4d3d' };

export function render(ctx, { view, dpr, game, camera, director, time, pointer }) {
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

  ctx.save();
  ctx.translate(director.offset.x, director.offset.y);
  skin.backdrop(ctx, view.w, camera, director.lightning * 0.6);

  const drop = (floor) => director.dropHeight(game, floor);
  const floorTop = (f) => screenY((f.index + 1) * FLOOR.h + drop(f.index));
  const visible = game.floors.filter((f) => Math.abs(f.index - camera) < 1.7);
  const actors = drawOrder(game.actors).filter((a) => Math.abs(a.floor - camera) < 2.6);
  const atActor = (a, draw) => at(buildingX + a.x + a.shake, screenY(footY(a) + drop(a.floor)), draw);

  if (camera < 1.7) at(buildingX, screenY(0), () => skin.ground(ctx, view.w, buildingX));
  const top = game.floors.at(-1);
  if (camera > top.index - 2.6) at(buildingX, floorTop(top), () => skin.roof(ctx));
  for (const f of visible) at(buildingX, floorTop(f), () => skin.room(ctx, f, time));
  for (const a of actors) {
    if (!a.area) continue;
    const progress = 1 - a.timer / game.params.skillCharge;
    at(buildingX, screenY((a.floor + 1) * FLOOR.h), () => skin.dangerArea(ctx, a.area.left, a.area.right, progress, time));
  }
  for (const c of game.corpses) {
    if (Math.abs(c.floor - camera) < 1.7) at(buildingX + c.x, screenY(footY(c)), () => skin.corpse(ctx, c));
  }
  for (const a of actors) atActor(a, () => skin.actor(ctx, a, time));

  for (const f of visible) {
    const alarm = game.actors.some((a) => a.type === 'monster' && a.floor === f.index);
    const brightness = Math.min(1, director.light(f.index).value + director.lightning * 0.35);
    at(buildingX, floorTop(f), () => skin.darkness(ctx, brightness, alarm, time));
  }
  for (const a of actors) {
    const ruined = a.type === 'monster' ? game.floors.find((f) => f.culprit === a.id) : null;
    atActor(a, () => skin.glow(ctx, a, ruined ? ruined.index + 1 : null));
  }
  for (const f of visible) {
    if (f.cover > 0) at(buildingX, floorTop(f), () => skin.shutter(ctx, f, game.params.shutterTime - f.timer));
  }

  for (const b of director.bits) {
    ctx.fillStyle = b.color;
    ctx.fillRect(buildingX + b.x - b.size / 2, screenY(b.y) - b.size / 2, b.size, b.size);
  }
  for (const m of director.marks) {
    ctx.globalAlpha = 1 - m.age / 0.4;
    ctx.strokeStyle = MARK_COLOR[m.kind] ?? '#ff9a4d';
    ctx.lineWidth = m.kind === 'head' ? 2 : 1;
    ctx.beginPath();
    ctx.arc(buildingX + m.x, screenY(m.y), 2 + m.age * (m.kind === 'head' ? 60 : 30), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  skin.rain(ctx, view.w, time);
  ctx.restore();

  // 여기부터는 조준경 쪽이라 화면 흔들림을 타지 않는다
  const aim = pointer
    ? { x: pointer.x / view.scale, y: (pointer.y - view.top) / view.scale }
    : { x: view.w / 2, y: VIEW.h / 2 };
  skin.scope(ctx, view.w, aim.x, aim.y, director.danger, director.beat);
  for (const s of director.splats) skin.splat(ctx, s, view.w);
  skin.cue(ctx, view.w, 'up', director.cue.up);
  skin.cue(ctx, view.w, 'down', director.cue.down);
  if (pointer) at(aim.x, aim.y, () => skin.crosshair(ctx, director.recoil));
  if (director.scare?.reason === 'wiped') skin.jumpscare(ctx, view.w, director.scare.age);
  ctx.restore();
}
