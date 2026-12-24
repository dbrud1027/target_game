// 그림을 찍는 곳. 무엇을 어디에 둘지는 render.js 가 정한다.
// 앞쪽 함수(도트)는 도트 그림판에 정수 좌표로, 뒤쪽 함수(조준경과 글자)는 화면 해상도 그대로 논리 픽셀 좌표로 그린다.
import { DOT, FLOOR, ROOMS, VIEW } from './config.js';
import { footY, pose } from './geometry.js';
import { HITS } from './hitmasks.js';
import { images, layer, sprite } from './images.js';
import { SHEETS } from './sheets.js';

const FONTS = { 8: 'Galmuri11', 10: 'Galmuri14', 16: 'Galmuri11' }; // 글자의 도트가 화면의 도트와 맞는 크기만 쓴다
const W = FLOOR.w * DOT;
const H = FLOOR.h * DOT;
const GROUND = (FLOOR.h - FLOOR.base) * DOT; // 층 그림 안의 바닥선
const CASUALTY = '무고한 희생 +1';
export const BLOOD = '#00e5ff'; // 피에만 쓰는 형광 시안

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16); // 점묘 무늬

const rect = (ctx, color, x, y, w, h) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};
const text = (ctx, value, x, y, size, color, align = 'left') => {
  ctx.font = `${size === 10 ? 400 : 700} ${size}px ${FONTS[size]}, "Malgun Gothic", sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
};
// 폭이 좁은 그림을 좌우로 번갈아 뒤집어 화면 끝까지 잇는다
function tile(ctx, image, middle, y, width) {
  const { width: w, height: h } = image;
  for (let k = Math.floor((-middle - w / 2) / w); k * w + middle - w / 2 < width; k++) {
    ctx.save();
    ctx.translate(k * w + middle, y);
    if (k % 2) ctx.scale(-1, 1);
    ctx.drawImage(image, -w / 2, 0, w, h);
    ctx.restore();
  }
}

// ───────────── 건물 밖 (도트) ─────────────

// 멀리 있는 도시. 건물보다 느리게 움직여 거리감을 준다. 꼭대기 층에서는 옥상 위로 달이 보인다.
export function backdrop(ctx, width, camera, lightning) {
  const y = Math.min(0, -92 + camera * 5);
  rect(ctx, '#12151c', 0, 0, width, VIEW.h * DOT);
  tile(ctx, images.city, width / 2, y, width);
  if (lightning > 0) rect(ctx, `rgb(150 175 225 / ${lightning * 0.5})`, 0, 0, width, VIEW.h * DOT);
}

export function rain(ctx, width, time) {
  ctx.fillStyle = 'rgb(170 190 225 / .14)';
  const height = VIEW.h * DOT;
  for (let i = 0; i < 110; i++) {
    const y = ((i * 97 + time * (780 + (i % 7) * 90)) % (height + 40)) - 20;
    ctx.fillRect(Math.round(((i * 83) % (width + 40)) - y * 0.06), Math.round(y), 1, 12);
  }
}

export const roof = (ctx, x, y) => ctx.drawImage(images.roof, x, y - SHEETS.roof.h);
export const ground = (ctx, middle, y, width) => tile(ctx, images.ground, middle, y, width);

// ───────────── 한 층 (도트, 층의 왼쪽 위가 (x, y)) ─────────────

const inFloor = (floor, worldY) => H - (worldY - floor * FLOOR.h) * DOT;

// 핏자국에서 번지는 빛. 핏자국 그림을 흐리게 번지게 한 뒤, 도트에 어울리게 몇 단계로 끊고 경계만 점묘로 섞는다
const HALO = 30; // 빛이 번지는 폭
const halos = {};
function halo(frame) {
  if (halos[frame]) return halos[frame];
  const { w, h, x: foot, cols, frames } = SHEETS.fx_blood;
  const k = frames[frame];
  const c = layer(w + HALO * 2, h + HALO * 2);
  for (const [blur, power] of [[11, 0.85], [4, 0.45]]) {
    c.filter = `blur(${blur}px)`;
    c.globalAlpha = power;
    c.drawImage(images.fx_blood, (k % cols) * w, Math.floor(k / cols) * h, w, h, HALO, HALO, w, h);
  }
  const image = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  const color = [1, 3, 5].map((i) => parseInt(BLOOD.slice(i, i + 2), 16));
  for (let i = 0; i < image.data.length; i += 4) {
    const at = i / 4;
    const grain = BAYER[((Math.floor(at / image.width) % 4) * 4) + ((at % image.width) % 4)];
    const alpha = Math.floor((image.data[i + 3] / 255) * 7 + grain) / 7;
    image.data.set([...color, alpha * 255], i);
  }
  c.putImageData(image, 0, 0);
  return (halos[frame] = { canvas: c.canvas, x: -foot - HALO, y: -h - HALO });
}

// 직원이 죽은 자리. 벽과 바닥에 터진 자국이 남고, 들려 있던 몸은 바닥으로 떨어진다.
// dark(0~1) 는 방이 어두운 정도. 어두울수록 핏자국이 네온처럼 빛을 뿜는다
export function stain(ctx, c, x, y, dark) {
  const step = Math.floor(c.age * 14);
  const at = x + c.x * DOT;
  const high = y + GROUND - c.lift * DOT;
  const side = c.id % 2 ? -1 : 1;
  const pieces = [];
  if (step >= 2) pieces.push([`wall${(c.id % 4) + 1}`, high - 22]);
  if (step >= 3) pieces.push([step < 9 ? 'pool1' : `pool${2 + (c.id % 3)}`, y + GROUND + 12]);
  if (step < 5) pieces.push([`burst${Math.min(4, step + 1)}`, high - 14]);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.16 + 0.84 * dark;
  for (const [frame, foot] of pieces) {
    const { canvas, x: left, y: top } = halo(frame);
    ctx.save();
    ctx.translate(Math.round(at), Math.round(foot));
    ctx.scale(side, 1);
    ctx.drawImage(canvas, left, top);
    ctx.restore();
  }
  ctx.restore();
  for (const [frame, foot] of pieces) sprite(ctx, 'fx_blood', frame, at, foot, { side });
}

export function corpse(ctx, c) {
  const drop = Math.max(0, c.lift - 500 * c.age * c.age);
  sprite(ctx, 'staff', `${c.look}_fallen`, c.x * DOT, GROUND + 5 - drop * DOT, { side: c.dir });
}

export function actor(ctx, a, floor, glow = false) {
  const { sheet, frame, side, size } = pose(a);
  sprite(ctx, sheet, frame, (a.x + a.shake) * DOT, inFloor(floor, footY(a)), { side, size, glow });
}

// 폭주가 휩쓸 범위. progress 가 1이 되면 터진다.
export function dangerArea(ctx, x, y, { left, right }, progress, time) {
  const from = x + Math.round(left * DOT);
  const w = Math.round((right - left) * DOT);
  rect(ctx, `rgb(255 40 20 / ${Math.floor(time * 8) % 2 ? 0.12 : 0.2})`, from, y + 16, w, GROUND - 16);
  rect(ctx, '#ff4d3d', from, y + GROUND - 2, Math.round(w * progress), 6);
  for (const edge of [from, from + w - 2]) rect(ctx, '#ff4d3d', edge, y + 16, 2, GROUND - 16);
}

export function shutter(ctx, x, y, cover) {
  const h = Math.round(H * cover);
  ctx.drawImage(images.shutter, 0, H - h, W, h, x, y, W, h);
}

// 여러 장으로 된 효과. 괴물이 터지는 그림자, 바닥에서 솟는 그림자 가시
export function effect(ctx, e, x, y) {
  const frame = Math.floor(e.age * e.fps);
  if (frame >= 0 && frame < 4) sprite(ctx, 'fx_shadow', `${e.kind}${frame + 1}`, x, y, { side: e.side });
}

// 총알이 맞은 자리에서 터지는 고리. 무엇을 맞혔는지 색으로 알려 준다
const TINT = { miss: '#dfe6f0', shutter: '#dfe6f0', head: '#ffe14d', human: '#ff4d3d' };
const tinted = {};
export function impact(ctx, { kind, tint }, frame, x, y) {
  const color = TINT[tint] ?? '#ffb15c';
  tinted[color] ??= colorize(images.fx_hit, color);
  const { w, h, cols, frames } = SHEETS.fx_hit;
  const k = frames[`${kind}${frame}`];
  ctx.drawImage(tinted[color], (k % cols) * w, Math.floor(k / cols) * h, w, h, x - w / 2, y - h / 2, w, h);
}

function colorize(image, color) {
  const c = layer(image.width, image.height);
  c.drawImage(image, 0, 0);
  c.globalCompositeOperation = 'multiply';
  rect(c, color, 0, 0, image.width, image.height);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(image, 0, 0);
  return c.canvas;
}

// 빗나간 총알이 벽에 남긴 구멍
export function hole(ctx, { shape, age }, x, y, light) {
  ctx.globalAlpha = Math.min(1, 9 - age) * (0.35 + 0.65 * light);
  sprite(ctx, 'fx_hit', shape, x, y + SHEETS.fx_hit.h / 2);
  ctx.globalAlpha = 1;
}

// ───────────── 글자와 표식 (화면 해상도, 논리 픽셀) ─────────────

// 계단실 벽의 층 표시
export function floorSign(ctx, floor) {
  const color = floor.devastated ? '#ff8a7a' : 'rgb(226 229 236 / .85)';
  text(ctx, `${floor.index + 1}F`, 25, 26, 16, color, 'center');
  text(ctx, floor.devastated ? '초토화' : ROOMS[floor.room].name, 25, 37, 8, color, 'center');
}

export function repairSign(ctx, floor, remaining) {
  rect(ctx, 'rgb(8 9 13 / .85)', FLOOR.w / 2 - 66, 74, 132, 30);
  text(ctx, `${floor.index + 1}F 복구 중 ${Math.ceil(remaining)}초`, FLOOR.w / 2, 95, 16, '#d8d8d5', 'center');
}

// 발밑이 (0, 0). 체력, 붙잡힌 직원, 층을 초토화한 범인(해골)
export function badge(ctx, a, culprit, time) {
  if (a.type === 'human') {
    if (a.state === 'grabbed') text(ctx, '!', 0, -54, 16, '#ffe14d', 'center');
    return;
  }
  if (a.hp < a.maxHp) {
    rect(ctx, 'rgb(5 6 9 / .8)', -26, -150, 52, 4);
    rect(ctx, '#ff4d3d', -25, -149, (50 * a.hp) / a.maxHp, 2);
  }
  if (culprit) {
    ctx.scale(1 / DOT, 1 / DOT);
    sprite(ctx, 'mark', time % 0.7 < 0.35 ? 'shut' : 'open', 0, (Math.sin(time * 5) * 2 - 153) * DOT);
  }
}

// 실수로 죽인 직원 위로 잠깐 떠오르는 글자. 밝은 핏자국 위에서도 읽히게 획을 두 도트로 굵히고 검은 테두리를 두른다
export function casualty(ctx, age, life) {
  const rise = Math.round(12 * (1 - Math.exp(-age * 7)) * DOT) / DOT;
  ctx.globalAlpha = Math.min(1, (life - age) / 0.3);
  const write = (dx, dy, color) => text(ctx, CASUALTY, dx / DOT, dy / DOT - rise, 10, color, 'center');
  for (let dy = -2; dy <= 3; dy++) for (let dx = -2; dx <= 3; dx++) write(dx, dy, '#08090d');
  write(0, 0, '#ffe14d');
  write(1, 0, '#ffe14d');
}

// 조준점에서 멀수록 짙어지는 어둠. scale 은 좌표 1칸이 논리 픽셀의 몇 배인지
export function vignette(ctx, width, x, y, danger, scale = 1) {
  const g = ctx.createRadialGradient(x, y, (70 - danger * 20) * scale, x, y, width * (0.62 - danger * 0.12) * scale);
  g.addColorStop(0, 'rgb(0 0 0 / 0)');
  g.addColorStop(1, `rgb(0 0 4 / ${0.42 + danger * 0.2})`);
  return g;
}

// 조준점 주변만 또렷하고 가장자리는 어둡다. 위기일수록 좁아지고, 심장 박동에 맞춰 붉게 조여 온다.
export function scope(ctx, width, x, y, danger, beat) {
  ctx.fillStyle = vignette(ctx, width, x, y, danger);
  ctx.fillRect(0, 0, width, VIEW.h);
  const red = danger * (0.22 + beat * 0.3);
  if (red < 0.02) return;
  const r = ctx.createRadialGradient(width / 2, VIEW.h / 2, VIEW.h * 0.4, width / 2, VIEW.h / 2, width * 0.6);
  r.addColorStop(0, 'rgb(160 0 0 / 0)');
  r.addColorStop(1, `rgb(170 0 0 / ${red})`);
  ctx.fillStyle = r;
  ctx.fillRect(0, 0, width, VIEW.h);
}

// 조준경에 튄 피
export function splat(ctx, s, width) {
  // 가운데를 가리지 않도록 화면 가장자리에만 튄다
  const x = width * (s.x < 0.5 ? s.x * 0.3 : 0.7 + s.x * 0.3);
  ctx.globalAlpha = Math.max(0, 1 - s.age / 1.6) * 0.8;
  ctx.save();
  ctx.translate(x, s.y * VIEW.h + s.age * 8);
  ctx.scale(1 / DOT, 1 / DOT);
  sprite(ctx, 'fx_blood', s.shape, 0, 0);
  ctx.restore();
  ctx.globalAlpha = 1;
}

// 화면 밖 위아래에서 비명이 들린 방향
export function cue(ctx, width, side, strength) {
  if (strength <= 0) return;
  const up = side === 'up';
  const g = ctx.createLinearGradient(0, up ? 0 : VIEW.h, 0, up ? 46 : VIEW.h - 46);
  g.addColorStop(0, `rgb(220 20 10 / ${strength * 0.6})`);
  g.addColorStop(1, 'rgb(220 20 10 / 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, up ? 0 : VIEW.h - 46, width, 46);
  ctx.globalAlpha = Math.min(1, strength);
  text(ctx, up ? '▲' : '▼', width / 2, up ? 20 : VIEW.h - 8, 16, '#ffd9d2', 'center');
  ctx.globalAlpha = 1;
}

// 전원이 죽었을 때 화면을 덮치는 괴물. 머리를 가운데 두고 순식간에 다가온다
export function jumpscare(ctx, width, { age, kind }) {
  const near = Math.min(1, age / 0.3);
  const sheet = `m_${ROOMS[kind].id}`;
  const [x, y] = HITS[sheet].charge.headAt;
  rect(ctx, `rgb(3 3 6 / ${near})`, 0, 0, width, VIEW.h);
  ctx.save();
  ctx.translate(width / 2 + Math.sin(age * 70) * 5, VIEW.h * 0.46 + Math.sin(age * 93) * 3);
  const zoom = 0.7 + near * near * 1.7;
  ctx.scale(zoom, zoom);
  ctx.filter = 'brightness(2.6)'; // 검은 몸이 검은 화면에 묻히지 않게
  sprite(ctx, sheet, 'charge', -x, y);
  ctx.filter = 'none';
  sprite(ctx, sheet, 'charge', -x, y, { glow: true });
  ctx.restore();
}

// 조준점. recoil 은 방금 쐈으면 1, 잠시 뒤 0. 튕기며 벌어지지만 가운데는 움직이지 않는다. marker 는 맞혔다는 표시
export function crosshair(ctx, recoil, marker) {
  ctx.save();
  ctx.scale(1 / DOT, 1 / DOT);
  const half = SHEETS.reticle.h / 2;
  const stamp = (frame, size) => sprite(ctx, 'reticle', frame, 0, Math.round(half * size), { size });
  stamp(recoil > 0.3 ? 'fire' : 'rest', 1 + recoil * 0.3);
  if (marker) stamp(marker.crit ? 'crit' : 'hit', 1 + Math.max(0, 0.1 - marker.age) * 6);
  ctx.restore();
}
