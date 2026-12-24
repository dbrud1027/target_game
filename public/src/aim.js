// 조준점. 게임 중에는 마우스를 화면에 붙잡아 두고, 움직인 거리에 감도를 곱해 조준점을 옮긴다.
// 마우스를 붙잡을 수 없는 환경에서도 움직인 거리에 감도를 곱하되, 마우스가 창 끝에 닿으면 조준점도 화면 끝에 닿게 맞춘다.
const GIVE_UP = 4; // 이만큼 거절당하면 다시 시작할 때까지 조르지 않는다
const EDGE = 0.12; // 붙잡지 못했을 때, 마우스가 창 끝에서 이 비율 안에 들어오면 남은 거리를 맞추기 시작한다

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// 붙잡지 못한 마우스가 from 에서 to 로 움직였을 때(창은 0 ~ end) 조준점의 새 자리
function follow(at, from, to, end, low, high, sensitivity) {
  const step = to - from;
  if (step === 0) return at;
  const wall = step > 0 ? end : 0;
  const near = clamp(2 - (2 * Math.abs(wall - to)) / (end * EDGE), 0, 1);
  // 감도가 낮으면 마우스가 먼저 창 끝에 닿는다. 끝에 가까울수록 빨라져 구석까지 겨눌 수 있게 한다
  const needed = Math.abs((step > 0 ? high : low) - at) / Math.max(1, Math.abs(wall - from));
  return clamp(at + step * (sensitivity + Math.max(0, needed - sensitivity) * near), low, high);
}

export class Aim {
  constructor(target) {
    this.target = target;
    this.x = innerWidth / 2;
    this.y = innerHeight / 2;
    this.sensitivity = 1;
    this.refused = 0;
    this.mouse = { x: this.x, y: this.y };
    document.addEventListener('pointerlockerror', () => this.refused++);
  }

  get locked() {
    return document.pointerLockElement === this.target;
  }

  // 클릭 직후에만 허락된다. 전체화면 요청보다 먼저 불러야 한다
  lock(fresh = false) {
    if (fresh) this.refused = 0;
    if (this.locked || this.refused >= GIVE_UP) return;
    this.target.requestPointerLock?.()?.catch?.(() => {});
  }

  release() {
    if (this.locked) document.exitPointerLock();
  }

  // 조준점은 (left, top) ~ (right, bottom) 밖으로 나가지 않는다. 게임 중이 아니면(playing) 마우스와 나란히 둔다
  move(e, { left, top, right, bottom }, playing) {
    const from = this.mouse;
    this.mouse = { x: e.clientX, y: e.clientY };
    if (this.locked) {
      this.x = clamp(this.x + e.movementX * this.sensitivity, left, right);
      this.y = clamp(this.y + e.movementY * this.sensitivity, top, bottom);
    } else if (!playing || this.sensitivity === 1) {
      this.x = e.clientX;
      this.y = e.clientY;
    } else {
      this.x = follow(this.x, from.x, e.clientX, innerWidth - 1, left, right, this.sensitivity);
      this.y = follow(this.y, from.y, e.clientY, innerHeight - 1, top, bottom, this.sensitivity);
    }
  }
}
