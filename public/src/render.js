// 규칙 상태를 화면에 옮긴다. 무엇을 어디에 그릴지만 정하고, 그림 자체는 skin.js 와 light.js 가 맡는다.
// 세계는 960x540 도트 그림판에 그린 뒤 통째로 키워 화면에 옮긴다. 조준경과 글자만 화면 해상도로 그린다.
import { DOT, FLOOR, ROOMS, VIEW } from './config.js';
import { bounds, drawOrder, footY } from './geometry.js';
import { layer } from './images.js';
import * as light from './light.js';
import * as skin from './skin.js';

const STORY = FLOOR.h * DOT;
const PAD = 2; // 소수점 아래 위치만큼 밀어 옮길 때 가장자리가 비지 않게 하는 여유
let sky;
let dots;

function fit(ctx, width, height) {
  if (!ctx || ctx.canvas.width !== width) return layer(width, height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return ctx;
}

export function render(ctx, { view, dpr, game, camera, director, time, pointer }) {
  const unit = view.scale * dpr; // 논리 픽셀 1칸의 실제 화소
  const wide = Math.ceil(view.w * DOT);
  sky = fit(sky, wide, VIEW.h * DOT);
  dots = fit(dots, wide + PAD * 2, VIEW.h * DOT + PAD * 2);

  // 조준점 자리. 화면이 흔들리고 커져도 조준점과 그것이 가리키는 곳은 어긋나지 않는다
  const aim = pointer
    ? { x: Math.round(pointer.x * dpr) / unit, y: Math.round((pointer.y - view.top) * dpr) / unit }
    : { x: view.w / 2, y: VIEW.h / 2 };

  // 건물 왼쪽 끝과 1층 바닥이 화면에 놓이는 자리. 정수 도트까지는 그림에, 나머지는 화면에 옮길 때 더해 부드럽게 움직인다
  const buildingX = (view.w - FLOOR.w) / 2 + director.offset.x;
  const baseY = (camera + 0.5) * FLOOR.h + VIEW.h / 2 + director.offset.y;
  const x0 = Math.floor(buildingX * DOT);
  const y0 = Math.floor(baseY * DOT);
  dots.translate(PAD, PAD);

  skin.backdrop(sky, wide, camera, director.lightning);
  skin.rain(sky, wide, time);
  const visible = drawWorld(dots, x0, y0, wide, { game, camera, director, time });

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(unit, 0, 0, unit, 0, view.top * dpr);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, view.w, VIEW.h);
  ctx.clip();
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  if (pointer && director.punch > 0.001) {
    ctx.translate(aim.x, aim.y);
    ctx.scale(1 + director.punch, 1 + director.punch);
    ctx.translate(-aim.x, -aim.y);
  }
  const paste = ({ canvas }, dx, dy) => ctx.drawImage(canvas, dx / DOT, dy / DOT, canvas.width / DOT, canvas.height / DOT);
  paste(sky, 0, 0);
  paste(dots, buildingX * DOT - x0 - PAD, baseY * DOT - y0 - PAD);

  // 글자와 표식
  const at = (x, y, draw) => {
    ctx.save();
    ctx.translate(buildingX + x, baseY - y);
    draw();
    ctx.restore();
  };
  for (const { floor, drop } of visible) {
    at(0, (floor.index + 1) * FLOOR.h + drop, () => {
      const covered = game.actors.some((a) => a.type === 'monster' && a.x < FLOOR.roomLeft && (a.climb ? [a.climb.from, a.climb.to] : [a.floor]).includes(floor.index));
      if (floor.cover < 0.1 && !covered) skin.floorSign(ctx, floor); // 계단에 괴물이 있으면 글자가 겹치지 않게 비운다
      if (floor.status === 'closed') skin.repairSign(ctx, floor, game.params.shutterTime - floor.timer);
    });
  }
  for (const a of game.actors) {
    if (!visible.some((v) => v.floor.index === a.floor && v.floor.cover === 0)) continue;
    const ruined = a.type === 'monster' ? game.floors.find((f) => f.culprit === a.id) : null;
    at(a.x, footY(a) - (a.bob ?? 0), () => skin.badge(ctx, a, ruined ? ruined.index + 1 : null));
  }
  ctx.restore();

  // 여기부터는 조준경 쪽이라 화면 흔들림을 타지 않는다
  skin.scope(ctx, view.w, aim.x, aim.y, director.danger, director.beat);
  for (const s of director.splats) skin.splat(ctx, s, view.w);
  skin.cue(ctx, view.w, 'up', director.cue.up);
  skin.cue(ctx, view.w, 'down', director.cue.down);
  if (pointer) {
    ctx.translate(aim.x, aim.y);
    skin.crosshair(ctx, director.recoil, director.marker);
    ctx.translate(-aim.x, -aim.y);
  }
  if (director.scare?.reason === 'wiped') skin.jumpscare(ctx, view.w, director.scare);
  ctx.restore();
}

// 건물과 그 안의 모두를 도트 그림판에 그린다. (x0, y0) 는 건물 왼쪽 끝과 1층 바닥의 자리. 화면에 보이는 층을 돌려준다
function drawWorld(d, x0, y0, wide, { game, camera, director, time }) {
  const floorTop = (index, drop = 0) => y0 - Math.round(((index + 1) * FLOOR.h + drop) * DOT);
  const visible = game.floors
    .filter((f) => Math.abs(f.index - camera) < 1.6)
    .map((floor) => ({ floor, drop: director.dropHeight(game, floor.index) }));
  const actors = drawOrder(game.actors);

  const top = game.floors.length - 1;
  if (camera > top - 1.6) skin.roof(d, x0, floorTop(top, director.dropHeight(game, top)));
  if (camera < 1.6) skin.ground(d, x0 + (FLOOR.w * DOT) / 2, y0, wide);

  for (const { floor, drop } of visible) {
    const y = floorTop(floor.index, drop);
    const { id } = ROOMS[floor.room];
    const value = director.brightness(floor.index);
    const room = light.litRoom(floor.index, id, value, time);
    d.drawImage(room.scene.canvas, x0, y);
    if (director.lightning > 0) {
      d.fillStyle = `rgb(160 185 230 / ${director.lightning * 0.13})`;
      d.fillRect(x0, y, FLOOR.w * DOT, STORY);
    }
    d.save(); // 층 밖으로 삐져나간 부분은 벽과 바닥에 가린다
    d.beginPath();
    d.rect(x0, y, FLOOR.w * DOT, STORY);
    d.clip();
    for (const h of director.holes) {
      if (Math.floor(h.y / FLOOR.h) === floor.index) skin.hole(d, h, x0 + Math.round(h.x * DOT), y0 - Math.round(h.y * DOT) - Math.round(drop * DOT), value);
    }
    const bodies = game.corpses.filter((c) => c.floor === floor.index);
    for (const c of bodies) skin.stain(d, c, x0, y);
    const here = actors.filter((a) => {
      if (!a.climb) return a.floor === floor.index;
      const { bottom, top: head } = bounds(a); // 계단을 오르는 괴물은 두 층에 걸쳐 보인다
      return head > floor.index * FLOOR.h && bottom < (floor.index + 1) * FLOOR.h;
    });
    for (const a of here) {
      if (a.area) skin.dangerArea(d, x0, y, a.area, 1 - a.timer / game.params.skillCharge, time);
    }
    if (bodies.length + here.length > 0) {
      light.drawLit(d, x0, y, room, (c) => {
        for (const b of bodies) skin.corpse(c, b);
        for (const a of here) skin.actor(c, a, floor.index);
      });
      d.translate(x0, y);
      for (const a of here) skin.actor(d, a, floor.index, true); // 정전이 되어도 눈빛은 보인다
      d.translate(-x0, -y);
    }
    light.dust(d, x0, y, id, value, time);
    d.restore();
  }

  for (const e of director.effects) skin.effect(d, e, x0 + e.x * DOT, y0 - e.y * DOT);
  for (const { floor, drop } of visible) {
    if (floor.cover > 0) skin.shutter(d, x0, floorTop(floor.index, drop), floor.cover);
  }
  for (const m of director.marks) skin.impact(d, m, director.impactFrame(m), x0 + Math.round(m.x * DOT), y0 - Math.round(m.y * DOT));
  for (const b of director.bits) {
    d.fillStyle = b.color;
    d.fillRect(Math.round(x0 + b.x * DOT), Math.round(y0 - b.y * DOT), b.size, b.size);
  }
  return visible;
}
