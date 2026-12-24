// 이 컴퓨터에 남기는 값(최고 기록, 옵션). 저장이 막힌 브라우저에서는 이번 실행 동안만 유지된다.
const PREFIX = 'nightshift.';

export function load(name) {
  try {
    return localStorage.getItem(PREFIX + name);
  } catch {
    return null;
  }
}

export function save(name, value) {
  try {
    localStorage.setItem(PREFIX + name, String(value));
  } catch {
    // 저장하지 못해도 게임은 그대로 할 수 있다
  }
}

// 범위 안의 숫자만 믿는다. 없거나 망가진 값이면 기본값
export function loadNumber(name, min, max, fallback) {
  const saved = load(name);
  const value = saved === null || saved.trim() === '' ? NaN : Number(saved);
  return value >= min && value <= max ? value : fallback;
}
