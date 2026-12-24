// 휠 입력을 층 이동으로 바꾼다. 목표가 항상 정수 층이라, 어떻게 굴려도 한 층이 중앙에 온 상태로 멈춘다.
import { CAMERA } from './config.js';

// 휠 이벤트를 "칸" 단위로 바꾼다. 위로 굴리면 양수.
// 한 칸은 120 이지만 브라우저가 확대 비율로 나눠서 주므로(125% 확대면 96) 다시 곱해 되돌린다.
export function wheelNotches(event, zoom = 1) {
  if (event.wheelDeltaY) return (event.wheelDeltaY / 120) * zoom;
  if (event.deltaMode === 1) return -event.deltaY / 3;
  if (event.deltaMode === 2) return -event.deltaY;
  return -event.deltaY / 100;
}

// 브라우저 확대 비율. 창의 바깥 크기는 확대의 영향을 받지 않으므로 안쪽 크기와 견줘 알아낸다.
// 미리보기 창이나 옆에 도구를 띄운 창은 폭만 줄어들어 확대로 착각하기 쉬워, 가로와 세로가 모두 맞는 단계만 인정한다.
const ZOOM_LEVELS = [1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5, 0.9, 0.8, 0.75, 2 / 3, 0.5, 1 / 3, 0.25];
export function browserZoom({ outerWidth, outerHeight, innerWidth, innerHeight }) {
  const fits = (outer, inner, zoom, frame) => outer - inner * zoom > -6 && outer - inner * zoom < frame;
  return ZOOM_LEVELS.find((z) => fits(outerWidth, innerWidth, z, 24) && fits(outerHeight, innerHeight, z, 300)) ?? 1;
}

export class FloorCamera {
  constructor(floors, start = 0) {
    this.floors = floors;
    this.position = start; // 현재 위치(층 단위 실수)
    this.target = start; // 멈출 층(정수)
    this.velocity = 0;
    this.partial = 0; // 정밀 휠·트랙패드가 보내는 한 칸 미만의 입력
    this.streak = 0;
    this.lastInput = -Infinity;
    this.lastNotch = -Infinity;
  }

  wheel(notches, now) {
    const idle = now - this.lastInput;
    if (idle > CAMERA.partialReset || Math.sign(notches) !== Math.sign(this.partial)) this.partial = 0;
    this.lastInput = now;
    // 확대 비율을 정확히 알 수 없는 브라우저에서도, 따로 굴린 한 칸이 무시되지는 않게 한다.
    const alone = idle > CAMERA.notchReset && Math.abs(notches) >= CAMERA.minNotch;
    this.partial += alone ? Math.sign(notches) * Math.max(1, Math.abs(notches)) : notches;
    // 브라우저가 조각마다 소수점을 버려서 한 칸이 0.9 정도로 모이기도 한다
    const whole = Math.trunc(this.partial + Math.sign(this.partial) * 0.12);
    if (whole === 0) return;
    this.partial -= whole;
    if (Math.abs(this.partial) < 0.12) this.partial = 0;

    const direction = Math.sign(whole);
    const sameWay = direction === Math.sign(this.target - this.position) || this.target === this.position;
    this.streak = now - this.lastNotch < CAMERA.fastGap && sameWay ? this.streak + 1 : 0;
    this.lastNotch = now;
    const step = this.streak >= CAMERA.fastAfter ? CAMERA.fastStep : 1;
    this.target = Math.min(this.floors - 1, Math.max(0, this.target + whole * step));
  }

  // 임계 감쇠 스프링: 멀수록 빠르게 지나가고, 넘치거나 튕기지 않고 층에 붙는다.
  update(dt) {
    const k = CAMERA.stiffness;
    const gap = this.position - this.target;
    const pull = (this.velocity + k * gap) * dt;
    const decay = Math.exp(-k * dt);
    this.velocity = (this.velocity - k * pull) * decay;
    this.position = this.target + (gap + pull) * decay;
    if (Math.abs(this.position - this.target) < 0.0015 && Math.abs(this.velocity) < 0.03) {
      this.position = this.target;
      this.velocity = 0;
    }
  }

  get settled() {
    return this.position === this.target;
  }
}
