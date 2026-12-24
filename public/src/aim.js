// 조준점. 게임 중에는 마우스를 화면에 붙잡아 두고, 움직인 거리에 감도를 곱해 조준점을 옮긴다.
// 마우스를 붙잡을 수 없는 환경이면 평소 마우스 위치를 그대로 따라간다(이때 감도는 듣지 않는다).
const GIVE_UP = 4; // 이만큼 거절당하면 다시 시작할 때까지 조르지 않는다

export class Aim {
  constructor(target) {
    this.target = target;
    this.x = innerWidth / 2;
    this.y = innerHeight / 2;
    this.sensitivity = 1;
    this.refused = 0;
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

  // 조준점은 (left, top) ~ (right, bottom) 밖으로 나가지 않는다
  move(e, { left, top, right, bottom }) {
    if (!this.locked) {
      this.x = e.clientX;
      this.y = e.clientY;
      return;
    }
    this.x = Math.min(right, Math.max(left, this.x + e.movementX * this.sensitivity));
    this.y = Math.min(bottom, Math.max(top, this.y + e.movementY * this.sensitivity));
  }
}
