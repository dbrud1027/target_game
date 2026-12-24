// 더미 그림. 도트 그래픽이 나오면 이 파일의 함수 안쪽만 drawImage 로 바꾸면 된다.
// 좌표 약속 (단위: 논리 픽셀, 640x360 기준)
//   room / shutter : 층의 왼쪽 위가 (0, 0). 층 그림은 540x180, 바닥선은 y = 166
//   actor / corpse : 발밑 가운데가 (0, 0). 위로 갈수록 y 가 작아진다. 몸 크기는 geometry.js 의 BODY
import { FLOOR, ROOMS, VIEW } from './config.js';
import { BODY } from './geometry.js';

const FONT = '"Malgun Gothic", sans-serif';
const GROUND = FLOOR.h - FLOOR.base;
const WALLS = {
  office: '#39445a', meeting: '#4a4258', pantry: '#4d4a3a', server: '#233746',
  lounge: '#3b4d45', archive: '#4a3d36', executive: '#3f3042',
};
const SHIRTS = ['#7fa8d9', '#d9d3c4', '#8fbf9a', '#c9a0c4', '#d8b86a', '#9aa4b8'];
const SKIN = '#f0c9a0';

const rect = (ctx, color, x, y, w, h) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};
const text = (ctx, value, x, y, size, color, align = 'left') => {
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
};
function mix(from, to, t) {
  const c = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(c(from, i) + (c(to, i) - c(from, i)) * t)).join(' ')})`;
}

export function backdrop(ctx, width, camera) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  sky.addColorStop(0, '#0a0d1a');
  sky.addColorStop(1, '#1a1c30');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, VIEW.h);
  // 멀리 있는 도시. 건물보다 느리게 움직여 거리감을 준다.
  for (let i = 0; i * 34 < width; i++) {
    const h = 90 + ((i * 73) % 110);
    const y = VIEW.h - h + camera * 14;
    rect(ctx, '#11142a', i * 34, y, 30, h + 400);
    for (let w = 0; w < 8; w++) if ((i * 7 + w * 5) % 4 === 0) rect(ctx, '#4d4a3f', i * 34 + 5 + (w % 3) * 8, y + 10 + w * 12, 3, 4);
  }
}

const FURNITURE = {
  office(ctx, spots) {
    for (const x of spots) {
      rect(ctx, '#8a6f52', x - 20, GROUND - 18, 40, 4);
      rect(ctx, '#5d4a37', x - 18, GROUND - 14, 3, 14);
      rect(ctx, '#5d4a37', x + 15, GROUND - 14, 3, 14);
      rect(ctx, '#161a22', x + 4, GROUND - 33, 16, 12);
      rect(ctx, '#7fc4e8', x + 5, GROUND - 32, 14, 10);
    }
  },
  meeting(ctx) {
    rect(ctx, '#d9dde3', 196, 52, 120, 46);
    rect(ctx, '#c7352b', 206, 80, 10, 12);
    rect(ctx, '#4b7bbd', 222, 70, 10, 22);
    rect(ctx, '#5aa469', 238, 62, 10, 30);
    rect(ctx, '#7a5a40', 104, GROUND - 20, 288, 6);
    rect(ctx, '#523c2b', 130, GROUND - 14, 8, 14);
    rect(ctx, '#523c2b', 358, GROUND - 14, 8, 14);
    rect(ctx, '#3f7a4c', 494, GROUND - 40, 20, 26);
    rect(ctx, '#8a5a3a', 498, GROUND - 14, 12, 14);
  },
  pantry(ctx) {
    rect(ctx, '#cfd6d9', 66, GROUND - 66, 32, 66);
    rect(ctx, '#8b9599', 92, GROUND - 48, 3, 18);
    rect(ctx, '#9a8462', 112, GROUND - 26, 150, 26);
    rect(ctx, '#d8cfb8', 112, GROUND - 30, 150, 4);
    rect(ctx, '#2c2f36', 128, GROUND - 50, 18, 20);
    rect(ctx, '#e7e2d2', 172, GROUND - 42, 26, 12);
    rect(ctx, '#7d6a4e', 112, 58, 150, 22);
    for (const x of [306, 394, 468]) {
      rect(ctx, '#b08a5e', x - 20, GROUND - 22, 40, 4);
      rect(ctx, '#6d553a', x - 2, GROUND - 18, 4, 18);
    }
  },
  server(ctx, spots, time) {
    spots.forEach((x, i) => {
      rect(ctx, '#10151b', x - 20, GROUND - 90, 40, 90);
      for (let n = 0; n < 7; n++) {
        rect(ctx, '#1f2a33', x - 17, GROUND - 85 + n * 12, 34, 8);
        const on = Math.floor(time * 3 + i * 5 + n * 3) % 4 !== 0;
        rect(ctx, on ? '#58e08a' : '#24503a', x + 10, GROUND - 83 + n * 12, 4, 3);
      }
    });
  },
  lounge(ctx) {
    for (const x of [120, 238]) {
      rect(ctx, '#a5534a', x - 34, GROUND - 26, 68, 14);
      rect(ctx, '#8a433b', x - 38, GROUND - 18, 76, 18);
    }
    rect(ctx, '#12151b', 292, 58, 70, 40);
    rect(ctx, '#4b6f8a', 295, 61, 64, 34);
    rect(ctx, '#2f63a8', 374, GROUND - 72, 38, 72);
    rect(ctx, '#bcd7f0', 379, GROUND - 66, 20, 44);
    rect(ctx, '#5d7a4c', 440, GROUND - 22, 70, 22);
  },
  archive(ctx, spots) {
    spots.forEach((x, i) => {
      rect(ctx, '#6d4f37', x - 23, GROUND - 92, 46, 92);
      for (let n = 0; n < 4; n++) {
        rect(ctx, '#2c2019', x - 20, GROUND - 88 + n * 22, 40, 18);
        for (let b = 0; b < 5; b++) rect(ctx, ['#b08d57', '#8c9a8a', '#a35d4a'][(i + n + b) % 3], x - 18 + b * 7, GROUND - 84 + n * 22, 6, 14);
      }
    });
  },
  executive(ctx) {
    rect(ctx, '#7a2b34', 70, GROUND - 2, 440, 3);
    rect(ctx, '#c9a24b', 226, 46, 80, 50);
    rect(ctx, '#39566b', 231, 51, 70, 40);
    rect(ctx, '#5c3a26', 206, GROUND - 26, 120, 26);
    rect(ctx, '#7d5135', 200, GROUND - 30, 132, 5);
    rect(ctx, '#4a2f20', 70, GROUND - 86, 60, 86);
    for (let n = 0; n < 3; n++) rect(ctx, '#b8965a', 75, GROUND - 80 + n * 26, 50, 16);
    rect(ctx, '#5e4a63', 420, GROUND - 30, 80, 30);
  },
};

export function room(ctx, floor, time) {
  const { id, name, spots } = ROOMS[floor.room];
  rect(ctx, WALLS[id], 0, 0, FLOOR.w, FLOOR.h);
  rect(ctx, 'rgb(255 255 255 / .05)', FLOOR.stairX + 24, 0, FLOOR.w, 40);
  for (let x = 95; x < FLOOR.w - 50; x += 130) rect(ctx, floor.devastated ? '#5c1f1c' : '#fff3c9', x, 12, 50, 4);
  FURNITURE[id](ctx, spots, time);

  // 계단실
  rect(ctx, '#1c2029', 0, 0, FLOOR.stairX * 2, FLOOR.h);
  for (let n = 0; n < 9; n++) rect(ctx, '#39404f', 6, FLOOR.h - 14 - n * 20, FLOOR.stairX * 2 - 12, 3);
  rect(ctx, '#0b0d12', FLOOR.stairX * 2, 0, 3, FLOOR.h - 62);

  if (floor.devastated) rect(ctx, `rgb(150 0 0 / ${Math.floor(time * 2) % 2 ? 0.3 : 0.2})`, 0, 0, FLOOR.w, FLOOR.h);
  text(ctx, `${floor.index + 1}F ${name}`, 60, 34, 11, floor.devastated ? '#ff8a7a' : '#e8e6df');
  if (floor.devastated) text(ctx, '초토화', FLOOR.w - 14, 34, 11, '#ff8a7a', 'right');

  rect(ctx, '#0b0d12', 0, GROUND, FLOOR.w, FLOOR.base);
  rect(ctx, '#5a6072', 0, GROUND, FLOOR.w, 2);
}

// 폭주가 휩쓸 범위. progress 가 1이 되면 터진다.
export function dangerArea(ctx, left, right, progress, time) {
  const w = right - left;
  rect(ctx, `rgb(255 40 20 / ${Math.floor(time * 8) % 2 ? 0.16 : 0.24})`, left, 0, w, GROUND);
  rect(ctx, '#ff4d3d', left, GROUND - 3, w * progress, 5);
  for (const x of [left, right - 2]) rect(ctx, '#ff4d3d', x, 0, 2, GROUND);
}

export function roof(ctx) {
  rect(ctx, '#2a2f3d', -6, -12, FLOOR.w + 12, 12);
  rect(ctx, '#20242f', 60, -40, 70, 28);
  rect(ctx, '#20242f', 420, -60, 6, 48);
  rect(ctx, '#ff4d3d', 420, -64, 6, 5);
}

export function ground(ctx, width, buildingX) {
  rect(ctx, '#15171f', -buildingX, 0, width, 200);
  rect(ctx, '#2b2f3b', -buildingX, 0, width, 5);
}

export function actor(ctx, a, time, culpritFloor) {
  const b = BODY[a.type];
  ctx.save();
  if (a.dir < 0) ctx.scale(-1, 1);
  if (a.type === 'monster') {
    rect(ctx, '#7d1420', -b.w / 2, -b.h, b.w, b.h);
    rect(ctx, '#4a0b13', -b.w / 2, -9, b.w, 9);
    rect(ctx, '#a51d2c', -b.w / 2, -b.h - b.headH, b.headW + 2, b.headH + 1);
    rect(ctx, '#a51d2c', -b.headW / 2, -b.h - b.headH, b.headW, b.headH + 1);
    rect(ctx, '#ffe14d', 0, -b.h - 9, 3, 3);
    rect(ctx, '#ffe14d', 5, -b.h - 9, 3, 3);
    rect(ctx, '#fff', -1, -b.h - 3, 9, 2);
    if (a.state === 'charge') rect(ctx, '#ffe14d', -b.w / 2, -b.h, b.w, 3);
    const reach = a.state === 'attack' || a.state === 'charge' ? 5 : Math.floor(time * 6 + a.id) % 2;
    rect(ctx, '#d13a48', b.w / 2 - 8, -b.h + 6 - reach, 8, 5);
    rect(ctx, '#d13a48', b.w / 2 - 8, -b.h + 16 + reach, 8, 5);
  } else {
    const sick = a.infection ? Math.min(1, a.infection.t / a.infection.total) : 0;
    const flicker = sick > 0 && Math.floor(time * 10) % 3 === 0 ? 0.25 : 0;
    const tone = Math.min(1, sick * 0.8 + flicker);
    rect(ctx, mix(SHIRTS[a.id % SHIRTS.length], '#5a1030', tone), -b.w / 2, -b.h, b.w, b.h);
    rect(ctx, '#2b3042', -b.w / 2, -10, b.w, 10);
    rect(ctx, mix(SKIN, '#6fae4a', tone), -b.headW / 2, -b.h - b.headH, b.headW, b.headH);
    rect(ctx, '#33261f', -b.headW / 2, -b.h - b.headH, b.headW, 3);
    rect(ctx, sick >= 0.5 ? '#ff3020' : '#1a1a1a', 2, -b.h - 6, 2, 2);
    const typing = a.state === 'work' ? Math.floor(time * 5 + a.id) % 2 : 0;
    rect(ctx, mix(SKIN, '#6fae4a', tone), 1, -b.h + 8 + typing, 5, 3);
  }
  ctx.restore();

  const top = -b.h - b.headH;
  if (a.state === 'talk' && Math.floor(time * 1.5 + a.id) % 2) {
    rect(ctx, '#f4f1e6', -8, top - 13, 16, 9);
    for (let i = 0; i < 3; i++) rect(ctx, '#39404f', -5 + i * 4, top - 9, 2, 2);
  }
  if (a.state === 'grabbed') text(ctx, '!', 0, top - 4, 14, '#ffe14d', 'center');
  if (a.maxHp > 1) {
    for (let i = 0; i < a.maxHp; i++) rect(ctx, i < a.hp ? '#ff4d3d' : '#2a1114', (i - a.maxHp / 2) * 8 + 1, top - 6, 6, 3);
  }
  if (culpritFloor) text(ctx, `▼ ${culpritFloor}F 초토화범`, 0, top - 10, 8, '#ffe14d', 'center');
}

export function corpse(ctx, c) {
  rect(ctx, '#6b0f16', -15, -2, 30, 3);
  rect(ctx, '#4b5060', -10, -7, 16, 6);
  rect(ctx, '#a98a6d', c.dir > 0 ? 6 : -16, -7, 6, 6);
}

export function shutter(ctx, floor, remaining) {
  const h = FLOOR.h * floor.cover;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, FLOOR.w, h);
  ctx.clip();
  rect(ctx, '#6a7080', 0, 0, FLOOR.w, h);
  for (let y = h % 12; y < h; y += 12) rect(ctx, '#4b505e', 0, y, FLOOR.w, 3);
  for (let x = 0; x < FLOOR.w; x += 36) rect(ctx, (x / 36) % 2 ? '#1a1c22' : '#e0b030', x, h - 8, 36, 8);
  if (floor.status === 'closed') {
    rect(ctx, '#15171f', FLOOR.w / 2 - 70, 70, 140, 34);
    text(ctx, `${floor.index + 1}F 복구 중 ${Math.ceil(remaining)}초`, FLOOR.w / 2, 92, 13, '#e0b030', 'center');
  }
  ctx.restore();
}

export function scope(ctx, width) {
  const g = ctx.createRadialGradient(width / 2, VIEW.h / 2, VIEW.h * 0.45, width / 2, VIEW.h / 2, width * 0.62);
  g.addColorStop(0, 'rgb(0 0 0 / 0)');
  g.addColorStop(1, 'rgb(0 0 0 / .55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, VIEW.h);
}

// recoil: 방금 쐈으면 1, 잠시 뒤 0. 조준점 자체는 움직이지 않는다.
export function crosshair(ctx, recoil) {
  const gap = 4 + recoil * 5;
  for (const [color, w] of [['rgb(0 0 0 / .7)', 2.2], ['#7dff9b', 1]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ctx.moveTo(dx * gap, dy * gap);
      ctx.lineTo(dx * (gap + 9), dy * (gap + 9));
    }
    ctx.stroke();
  }
  rect(ctx, '#ff4d3d', -0.75, -0.75, 1.5, 1.5);
}
