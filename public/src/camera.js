// 휠 입력을 층 이동으로 바꾼다. 목표가 항상 정수 층이라, 어떻게 굴려도 한 층이 중앙에 온 상태로 멈춘다.
import { CAMERA } from './config.js';

// 휠 이벤트를 대략적인 "칸" 단위로 바꾼다. 위로 굴리면 양수.
// 브라우저 확대 비율에 따라 실제 한 칸이 0.2~4 로 달라지므로(125% 확대면 0.8), 정확한 크기는 FloorCamera 가 익힌다.
export function wheelNotches(event) {
  if (event.wheelDeltaY) return event.wheelDeltaY / 120;
  if (event.deltaMode === 1) return -event.deltaY / 3;
  if (event.deltaMode === 2) return -event.deltaY;
  return -event.deltaY / 100;
}

export class FloorCamera {
  constructor(floors, start = 0) {
    this.floors = floors;
    this.position = start; // 현재 위치(층 단위 실수)
    this.target = start; // 멈출 층(정수)
    this.velocity = 0;
    this.partial = 0; // 정밀 휠·트랙패드가 보내는 한 칸 미만의 입력
    this.notchSize = 1; // 이 마우스와 확대 비율에서 실제 한 칸의 크기
    this.streak = 0;
    this.lastInput = -Infinity;
    this.lastNotch = -Infinity;
  }

  wheel(notches, now) {
    const alone = now - this.lastInput > CAMERA.notchReset;
    if (alone || Math.sign(notches) !== Math.sign(this.partial)) this.partial = 0;
    this.lastInput = now;
    // 따로 떨어져 들어온 큰 입력 하나는 마우스 휠 한 칸이다. 그 크기를 기준으로 삼아 항상 정확히 한 층 움직인다.
    if (alone && Math.abs(notches) >= CAMERA.minNotch) this.notchSize = Math.abs(notches);
    this.partial += notches / this.notchSize;
    const whole = Math.trunc(this.partial + Math.sign(this.partial) * 0.01); // 부동소수점 오차 흡수
    if (whole === 0) return;
    this.partial -= whole;
    if (Math.abs(this.partial) < 0.02) this.partial = 0;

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
