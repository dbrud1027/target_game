// 스프라이트 그림을 불러오고, 도트 단위로 찍는다.
import { ROOMS } from './config.js';
import { SHEETS } from './sheets.js';

const rooms = ROOMS.map((r) => `room_${r.id}`);
const names = [
  ...Object.keys(SHEETS),
  ...['staff', 'lamps', ...ROOMS.map((r) => `m_${r.id}`), ...rooms].map((name) => `${name}_glow`),
  ...rooms.map((name) => `${name}_light`),
  'title_glow',
  'title_eye',
];
export const images = {};

export async function loadImages() {
  await Promise.all(
    names.map(async (name) => {
      const image = new Image();
      image.src = `sprites/${name}.png`;
      await image.decode();
      images[name] = image;
    }),
  );
}

export function layer(width, height) {
  return Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
}

// 발밑 가운데가 (x, y) 에 오도록 찍는다. layer 가 'glow' 면 어둠 속에서도 빛나는 부분만
export function sprite(ctx, sheet, frame, x, y, { side = 1, size = 1, glow = false } = {}) {
  const { w, h, x: foot, cols, frames } = SHEETS[sheet];
  const k = frames[frame];
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(side * size, size);
  ctx.drawImage(images[glow ? `${sheet}_glow` : sheet], (k % cols) * w, Math.floor(k / cols) * h, w, h, -foot, -h, w, h);
  ctx.restore();
}
