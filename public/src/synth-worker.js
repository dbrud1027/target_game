// 소리를 만드는 동안 화면이 멈칫하지 않게 따로 계산해서 넘겨준다
import { RECIPES, build } from './synth.js';

for (const name of Object.keys(RECIPES)) {
  const channels = build(name);
  postMessage({ name, channels }, channels.map((c) => c.buffer));
}
