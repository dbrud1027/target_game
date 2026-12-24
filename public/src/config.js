// 밸런스 수치는 전부 이 파일에 있다. 길이 단위는 논리 픽셀(화면 640x360 기준), 시간 단위는 초.

export const TICK = 1 / 120;

export const VIEW = { w: 640, h: 360 };

// 층 높이가 화면 높이의 절반이라, 한 층이 중앙에 오면 위아래 층이 정확히 절반씩 보인다.
export const FLOOR = { w: 540, h: 180, base: 14, stairX: 24, roomLeft: 60, roomRight: 526 };

export const RULES = {
  startFloors: 3,
  floorsPerLevel: 1,
  staffMin: 5,
  staffMax: 8,
  mistakesToLose: 3,
  monsterRange: 1, // 변한 층에서 위아래로 몇 층까지 오갈 수 있는지
  timeStart: 60,
  timePerLevel: 30,
  timeMax: 300,
};

export const SHUTTER = {
  moveTime: 0.7, // 내려오거나 올라가는 데 걸리는 시간
  refillMin: 2,
  refillMax: 3,
  refillGrace: 6, // 새로 온 직원이 감염되지 않는 시간
};

export const HUMAN = {
  speed: 20,
  workTime: [4, 9],
  talkTime: [3, 6],
  talkGap: 16,
};

export const MONSTER = {
  reach: 14,
  attackTime: 0.9, // 붙잡고 죽이기까지. 이 사이에 쏘면 직원을 구한다
  lingerTime: [2.5, 4.5], // 초토화한 층에 머무는 시간. 셔터로 여럿을 잡을 틈
  climbTime: 1.6,
  leaveChance: 0.25, // 죽인 뒤 직원이 남아 있어도 다른 층으로 떠날 확률
};

// 광역 스킬 '폭주': 힘을 모은 뒤 층의 절반 이상을 한꺼번에 쓸어버린다. 모으는 동안 처치하면 막는다.
export const SKILL = {
  fromLevel: 4,
  area: 0.6, // 층(방) 너비 중 휩쓰는 비율
  minVictims: 3, // 이만큼은 죽일 수 있을 때만 쓴다
};

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function levelParams(level) {
  // heat: 레벨 1에서 0, 오를수록 1에 가까워진다. 완만하게 어려워지고 끝없이 커지지는 않는다.
  const heat = 1 - 1 / (1 + (level - 1) * 0.16);
  const floors = RULES.startFloors + (level - 1) * RULES.floorsPerLevel;
  const duration = Math.min(RULES.timeMax, RULES.timeStart + (level - 1) * RULES.timePerLevel);
  // 난이도를 가장 크게 좌우하는 두 값: 감염 간격(위협이 쌓이는 속도)과 셔터 복구 시간(직원이 충원되는 속도).
  const interval = lerp(6, 1.2, heat); // 레벨 1: 6초, 5: 4.1초, 9: 3.3초, 15: 2.7초
  return {
    level,
    floors,
    duration,
    firstInfection: 2.5,
    infectEvery: [interval * 0.7, interval * 1.3],
    symptomTime: [lerp(5.5, 3.2, heat), lerp(7.5, 4.8, heat)],
    monsterSpeed: lerp(46, 84, heat),
    // 체력별 등장 확률 [1, 2, 3]. 레벨 3부터 두 발, 레벨 7부터 세 발짜리가 섞인다.
    hpChance: [1 - clamp((level - 2) * 0.12, 0, 0.75), clamp((level - 2) * 0.12, 0, 0.75) - clamp((level - 6) * 0.06, 0, 0.45), clamp((level - 6) * 0.06, 0, 0.45)],
    shutterTime: lerp(12, 45, heat), // 셔터가 닫힌 채 복구하는 시간. 레벨 1: 12초, 5: 25초, 9: 31초, 15: 35초
    skillCharge: lerp(4.2, 2.6, heat), // 폭주를 모으는 시간
    skillCooldown: level >= SKILL.fromLevel ? [lerp(12, 6, heat), lerp(20, 11, heat)] : null,
    restTime: [lerp(1.0, 0.4, heat), lerp(1.8, 0.8, heat)], // 한 명 죽인 뒤 다음 사냥까지
  };
}

// 시설 7종. 층마다 하나씩 순서대로 붙고, 8층부터는 처음부터 반복된다.
// spots 는 직원이 일하는 자리의 x 좌표다(직원 최대 8명이 겹치지 않게 8곳).
export const ROOMS = [
  { id: 'office', name: '사무실', spots: [92, 150, 208, 266, 324, 382, 440, 498] },
  { id: 'meeting', name: '회의실', spots: [120, 176, 216, 256, 296, 336, 376, 480] },
  { id: 'pantry', name: '탕비실', spots: [88, 130, 186, 250, 306, 362, 424, 494] },
  { id: 'server', name: '서버실', spots: [96, 154, 212, 270, 328, 386, 444, 502] },
  { id: 'lounge', name: '휴게실', spots: [94, 146, 214, 262, 320, 392, 446, 500] },
  { id: 'archive', name: '자료실', spots: [90, 148, 200, 262, 318, 378, 436, 496] },
  { id: 'executive', name: '임원실', spots: [100, 158, 222, 276, 334, 398, 452, 504] },
];

export const CAMERA = {
  stiffness: 15, // 클수록 층에 빨리 달라붙는다
  notchReset: 0.2, // 이 시간 동안 휠이 멈추면 다음 칸은 새 입력으로 본다
  fastGap: 0.07, // 칸 사이가 이보다 짧으면 빠른 스크롤
  fastAfter: 3, // 빠른 칸이 이만큼 이어지면 가속
  fastStep: 2, // 가속 중 한 칸에 이동하는 층수
};
