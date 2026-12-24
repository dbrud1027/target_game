// 사람을 흉내 낸 봇. 화면에 보이는 층만 보고, 반응·조준·스크롤에 시간이 걸리고, 조준이 빗나간다.
// 밸런스 비교용 추정치일 뿐이며 실제 사람의 승률이 아니다.
import { footY, partCenter } from '../public/src/geometry.js';
import { FLOOR, TICK } from '../public/src/config.js';
import { between, random } from '../public/src/rng.js';
import { createGame, shoot, staffAlive, step } from '../public/src/sim.js';

// notice: 증상이 이만큼 진행돼야 알아챈다(1이면 괴물만 알아봄). wide: 반쯤 보이는 위아래 층까지 살피는지. heed: 폭주 경고를 보고 달려갈 확률.
// head: 급소를 노릴 확률, click: 이어 쏠 때 클릭 간격
export const SKILLS = {
  초보: { react: [0.6, 1.0], aim: [0.8, 1.3], error: 12, dwell: 1.1, scroll: 0.4, notice: 1, wide: false, heed: 0.35, head: 0.15, click: 0.26 },
  보통: { react: [0.35, 0.6], aim: [0.45, 0.8], error: 8.5, dwell: 0.7, scroll: 0.3, notice: 0.6, wide: false, heed: 0.7, head: 0.6, click: 0.2 },
  숙련: { react: [0.2, 0.35], aim: [0.25, 0.45], error: 6, dwell: 0.45, scroll: 0.25, notice: 0.4, wide: true, heed: 0.95, head: 0.95, click: 0.15 },
};

// 리타이어하거나 lastLevel 을 넘길 때까지 플레이한다.
export function play({ level = 1, lastLevel = Infinity, seed, skill, tune, onTick }) {
  const s = createGame({ level, seed, tune });
  const bot = { rng: (seed * 7919 + 13) | 0 };
  let view = 0;
  let direction = 1;
  let wait = 0.5;
  let target = null;

  while (!s.over && s.params.level <= lastLevel) {
    step(s, TICK);
    onTick?.(s);
    const alarm = s.events.find((e) => e.type === 'charge');
    if (skill && alarm && target === null && random(bot) < skill.heed) {
      wait = skill.react[1] + skill.scroll + Math.abs(alarm.floor - view) * 0.06;
      view = alarm.floor;
    }
    s.events.length = 0;
    if (skill === null || s.over) continue;
    wait -= TICK;
    if (wait > 0) continue;

    if (target !== null) {
      const a = s.actors.find((b) => b.id === target && notices(skill, b, view));
      target = null;
      if (a) {
        const spread = () => (random(bot) + random(bot) - 1) * skill.error;
        const spot = partCenter(a, random(bot) < skill.head ? 'head' : 'body');
        const kind = shoot(s, spot.x + spread(), spot.y + spread());
        if (kind === 'hurt' || kind === 'miss') target = a.id; // 이미 겨눈 채로 이어 쏜다
        wait = skill.click;
        continue;
      }
    }
    const seen = s.actors.filter((a) => notices(skill, a, view));
    if (seen.length > 0) {
      target = seen[0].id;
      wait = between(bot, skill.react) + between(bot, skill.aim);
      continue;
    }
    if (view + direction < 0 || view + direction >= s.floors.length) direction *= -1;
    view += direction;
    wait = skill.scroll + skill.dwell;
  }
  return { state: s, alive: staffAlive(s) };
}

function notices(skill, a, view) {
  const threat = a.type === 'monster' || (a.infection && a.infection.t / a.infection.total >= skill.notice);
  if (!threat) return false;
  const center = (view + 0.5) * FLOOR.h;
  return Math.abs(footY(a) + 16 - center) <= (skill.wide ? FLOOR.h : FLOOR.h / 2);
}
