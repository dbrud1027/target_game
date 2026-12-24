// 라이트 기능. 방 그림(재질)에 전등과 빛나는 물건의 빛을 실시간으로 비춘다. 단위는 도트.
// 밝기 = 재질 × (주변광 + 전등 + 빛나는 물건) + 공기 중에 번지는 빛
import { DOT, FLOOR } from './config.js';
import { images, layer } from './images.js';
import { SHEETS } from './sheets.js';

const W = FLOOR.w * DOT;
const H = FLOOR.h * DOT;
const GROUND = (FLOOR.h - FLOOR.base) * DOT; // 바닥선
const CEILING = 18; // 등기구가 달리는 높이
const WHITE = [196, 218, 245];
const GREEN = [140, 255, 185];

// 공간마다 등기구, 자리, 밝기, 빛의 폭이 다르다. 서버실만 초록, 나머지는 사무실 톤의 백색.
// lamp: 등기구 그림,  at: [가운데 x, 밝기],  half: 등에서의 반 폭,  reach: 바닥에서의 반 폭,  soft: 가장자리가 흐려지는 폭,  dim: 전등이 닿지 않는 곳의 밝기
export const LIGHTS = {
  office: { tint: WHITE, lamp: 'tube', at: [[163, 0.52], [329, 0.4], [497, 0], [666, 0.34]], half: 38, reach: 112, soft: 74, dim: 118 }, // 넓고 고른 형광등, 하나는 나갔다
  meeting: { tint: WHITE, lamp: 'spot', at: [[120, 0.3], [205, 0.3], [310, 0.22], [590, 0.22], [675, 0.3], [760, 0.3]], half: 5, reach: 25, soft: 12, dim: 108 }, // 가늘고 약한 매입등
  pantry: { tint: WHITE, lamp: 'dome', at: [[205, 0.62], [310, 0.62], [584, 0.46]], half: 15, reach: 66, soft: 14, dim: 133 }, // 조리대와 탁자 위 갓등
  server: { tint: GREEN, lamp: 'cage', at: [[262, 0.36], [560, 0.36]], half: 12, reach: 190, soft: 150, dim: 90 }, // 넓게 깔리는 어두운 비상등
  lounge: { tint: WHITE, lamp: 'disc', at: [[462, 0.5]], half: 40, reach: 210, soft: 120, dim: 125 }, // 가운데 큰 원반등 하나
  archive: { tint: WHITE, lamp: 'cone', at: [[285, 0.66], [482, 0.5]], half: 7, reach: 44, soft: 10, dim: 133 }, // 좁고 또렷한 고깔등
  executive: { tint: WHITE, lamp: 'track', at: [[388, 0.8], [150, 0.34]], half: 5, reach: 58, soft: 8, dim: 118 }, // 책상만 비추는 강한 스포트라이트
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const smooth = (t) => {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
};

// 전등 하나가 만드는 빛기둥. 도트에 어울리게 몇 단계로 끊고 경계만 점묘로 섞는다.
function beam({ tint, half, reach, soft }, top, steps = 12) {
  const span = 2 * Math.ceil(reach + soft + 20);
  const c = layer(span, H);
  const image = c.createImageData(span, H);
  for (let y = top; y < H; y++) {
    const down = (y - top) / (GROUND - top);
    const wide = half + down * (reach - half);
    const edge = 3 + soft * (0.35 + 0.65 * down);
    for (let x = 0; x < span; x++) {
      const side = Math.abs(x + 0.5 - span / 2);
      const core = smooth((wide + edge / 2 - side) / edge) * (1 - down * 0.45);
      const near = Math.exp(-((side / (half + 1)) ** 4 + ((y - top) / (10 + half * 0.35)) ** 2)) * 0.6; // 등 바로 아래의 강한 빛
      const value = Math.min(1, (core + near) * (y > GROUND ? 0.4 : 1));
      const bright = Math.min(1, Math.floor(value * steps + BAYER[(y % 4) * 4 + (x % 4)] * 0.8) / steps);
      const i = (y * span + x) * 4;
      for (let k = 0; k < 3; k++) image.data[i + k] = 255 * bright * (tint[k] / 255) ** (2 - 0.9 * bright);
      image.data[i + 3] = 255;
    }
  }
  c.putImageData(image, 0, 0);
  return c.canvas;
}

const beams = {};
const lit = {}; // 켜진 등기구. 방마다 전등 색으로 물들여 둔다
const { heights, frames } = SHEETS.lamps;
const drop = (lamp) => CEILING + heights[frames[lamp]]; // 등기구 아래쪽 끝의 높이

// 그림을 불러온 뒤 한 번 부른다
export function setup() {
  const { width, height } = images.lamps;
  for (const [id, spec] of Object.entries(LIGHTS)) {
    beams[id] = beam(spec, drop(spec.lamp));
    const c = layer(width, height);
    c.drawImage(images.lamps_glow, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = `rgb(${spec.tint.map((v) => Math.round(v + (255 - v) * 0.6)).join(' ')})`;
    c.fillRect(0, 0, width, height);
    lit[id] = c.canvas;
  }
}

function fixture(ctx, sheet, lamp, x) {
  const { w, h, cols, x: anchor } = SHEETS.lamps;
  const k = frames[lamp];
  ctx.drawImage(sheet, (k % cols) * w, Math.floor(k / cols) * h, w, h, x - anchor, drop(lamp) - h, w, h);
}

const clear = (c) => {
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.clearRect(0, 0, W, H);
};

function paintRoom(entry, id, value, dying) {
  const { scene, light } = entry;
  const { tint, at, lamp, dim } = LIGHTS[id];
  const level = (i) => (i === dying ? value * 0.15 : value);
  const power = value < 0.3 ? 0.35 + value : 1; // 정전이면 모니터와 네온도 힘을 잃는다
  const shine = (ctx, k) =>
    at.forEach(([x, v], i) => {
      ctx.globalAlpha = Math.min(1, v * level(i) * k);
      ctx.drawImage(beams[id], x - beams[id].width / 2, 0);
    });
  clear(light);
  light.fillStyle = `rgb(${tint.map((c) => dim * (c / 255) ** 1.6 * (0.2 + 0.8 * value)).join(' ')})`;
  light.fillRect(0, 0, W, H);
  light.globalCompositeOperation = 'lighter';
  shine(light, 1);
  light.globalAlpha = power;
  light.drawImage(images[`room_${id}_light`], 0, 0);

  clear(scene);
  scene.drawImage(images[`room_${id}`], 0, 0);
  scene.globalCompositeOperation = 'multiply';
  scene.drawImage(light.canvas, 0, 0);
  // 공기 중에 번지는 빛. 사람과 괴물보다 뒤에 깔아야 검은색이 뜨지 않는다
  scene.globalCompositeOperation = 'lighter';
  shine(scene, 0.17);
  scene.globalAlpha = 0.3 * power;
  scene.drawImage(images[`room_${id}_light`], 0, 0);

  // 스스로 빛나는 것은 어둠과 상관없이 제 색으로
  scene.globalCompositeOperation = 'source-over';
  scene.globalAlpha = power;
  scene.drawImage(images[`room_${id}_glow`], 0, 0);
  at.forEach(([x, v], i) => {
    scene.globalAlpha = 1;
    fixture(scene, images.lamps, lamp, x);
    scene.globalAlpha = level(i) * Math.min(1, v * 2.2);
    fixture(scene, lit[id], lamp, x);
  });

  // 사람과 괴물이 받는 빛. 어두운 곳에서도 알아볼 수 있게 최소 밝기를 더한다
  const least = 64 + 116 * value;
  light.globalCompositeOperation = 'lighter';
  light.globalAlpha = 1;
  light.fillStyle = `rgb(${least} ${least} ${least + 8})`;
  light.fillRect(0, 0, W, H);
}

// 빛을 입힌 방. 전등 밝기(value 0~1)가 바뀔 때만 다시 그린다. floor 는 층 번호(같은 방이 여러 층에 나온다)
const cache = new Map();
const KEEP = 6;
export function litRoom(floor, id, value, time) {
  const step = Math.round(Math.min(1, Math.max(0, value)) * 14) / 14;
  // 방마다 전등 하나는 수명이 다해 가끔 껌뻑인다
  const seed = floor * 5 + 1;
  const blinking = Math.floor(time * 0.4 + seed) % 5 === 0 && Math.floor(time * 10) % 5 < 2;
  const dying = blinking ? seed % LIGHTS[id].at.length : -1;
  const key = `${id} ${step} ${dying}`;
  let entry = cache.get(floor);
  if (entry?.key === key) return entry;
  if (entry) cache.delete(floor);
  else if (cache.size >= KEEP) {
    const [oldest] = cache.keys();
    entry = cache.get(oldest);
    cache.delete(oldest);
  } else entry = { scene: layer(W, H), light: layer(W, H) };
  entry.key = key;
  entry.id = id;
  paintRoom(entry, id, step, dying);
  cache.set(floor, entry);
  return entry;
}

let work; // 사람과 괴물에 빛을 입히는 임시 그림판
const workspace = () => (work ??= { people: layer(W, H), shape: layer(W, H) });

// draw(ctx) 가 그리는 것의 윤곽을 따라 뒤에서 새어 나오는 빛. power(0~1) 는 세기
export function aura(target, x, y, color, power, draw) {
  const { people, shape } = workspace();
  clear(shape);
  draw(shape);
  shape.globalCompositeOperation = 'source-in';
  shape.fillStyle = color;
  shape.fillRect(0, 0, W, H);
  for (const [far, alpha] of [[5, 0.3], [2, 0.95]]) {
    clear(people);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
      people.drawImage(shape.canvas, Math.round(dx * far), Math.round(dy * far));
    }
    target.globalAlpha = alpha * power;
    target.drawImage(people.canvas, x, y);
  }
  target.globalAlpha = 1;
}

// draw(ctx) 가 그리는 사람과 괴물에 방의 빛을 입혀 target 의 (x, y) 에 놓는다. 그린 것의 윤곽을 돌려준다
export function drawLit(target, x, y, { light }, draw) {
  const { people, shape } = workspace();
  clear(people);
  draw(people);
  clear(shape);
  shape.drawImage(people.canvas, 0, 0);
  people.globalCompositeOperation = 'multiply';
  people.drawImage(light.canvas, 0, 0);
  people.globalCompositeOperation = 'destination-in';
  people.drawImage(shape.canvas, 0, 0);
  target.drawImage(people.canvas, x, y);

  // 위에서 떨어지는 빛이 머리와 어깨 끝에 걸린다. 검은 괴물과 정장이 배경에 묻히지 않는다
  clear(people);
  people.drawImage(shape.canvas, 0, 0);
  people.globalCompositeOperation = 'destination-out';
  people.drawImage(shape.canvas, 0, 1);
  people.globalCompositeOperation = 'source-in';
  people.drawImage(light.canvas, 0, 0);
  target.globalAlpha = 0.45;
  target.drawImage(people.canvas, x, y);
  target.globalAlpha = 1;
  return shape.canvas;
}

// 전등 아래 떠다니는 먼지
export function dust(target, x, y, id, value, time) {
  const { at, tint, reach } = LIGHTS[id];
  target.fillStyle = `rgb(${tint.join(' ')})`;
  for (let i = 0; i < 22; i++) {
    const [lampX, bright] = at[i % at.length];
    target.globalAlpha = value * bright * 0.4 * (0.5 + 0.5 * Math.sin(time * 1.3 + i));
    const dx = ((i * 37 + time * (4 + (i % 3))) % (reach * 1.2)) - reach * 0.6;
    const dy = 60 + ((i * 53 + time * (6 + (i % 4))) % 180);
    target.fillRect(x + Math.round(lampX + dx), y + Math.round(dy), 1, 1);
  }
  target.globalAlpha = 1;
}
