// 시드가 같으면 항상 같은 순서를 내는 난수(mulberry32). 상태를 s.rng 에 보관한다.
export function random(s) {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const between = (s, [min, max]) => min + random(s) * (max - min);
export const intBetween = (s, min, max) => min + Math.floor(random(s) * (max - min + 1));
export const pickOne = (s, list) => list[Math.floor(random(s) * list.length)];
