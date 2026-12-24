// 창 크기에 맞춰 화면을 채우는 배율과 좌표 변환.
import { FLOOR, VIEW } from './config.js';

const MIN_WIDTH = FLOOR.w + 12; // 건물이 잘리지 않는 최소 폭

// 세로를 꽉 채우고 남는 가로는 도시 배경으로 채운다. 창이 유난히 좁으면 위아래에 여백을 둬서
// "한 층이 중앙, 위아래 층은 절반" 배치를 지킨다.
export function fitView(width, height) {
  const scale = Math.min(height / VIEW.h, width / MIN_WIDTH);
  return { width, height, scale, w: width / scale, top: (height - VIEW.h * scale) / 2 };
}

export function screenToWorld(view, camera, px, py) {
  return {
    x: px / view.scale - (view.w - FLOOR.w) / 2,
    y: (camera + 0.5) * FLOOR.h + VIEW.h / 2 - (py - view.top) / view.scale,
  };
}

export function worldToScreen(view, camera, x, y) {
  return {
    px: (x + (view.w - FLOOR.w) / 2) * view.scale,
    py: ((camera + 0.5) * FLOOR.h + VIEW.h / 2 - y) * view.scale + view.top,
  };
}
