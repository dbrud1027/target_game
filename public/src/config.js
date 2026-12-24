// 밸런스 수치는 전부 이 파일에 있다. 길이 단위는 논리 픽셀(화면 640x360 기준), 시간 단위는 초.

export const TICK = 1 / 120;

export const VIEW = { w: 640, h: 360 };
export const DOT = 1.5; // 논리 픽셀 1칸 = 그림의 도트 1.5개. 화면 전체는 960x540 도트

// 층 높이가 화면 높이의 절반이라, 한 층이 중앙에 오면 위아래 층이 정확히 절반씩 보인다.
export const FLOOR = { w: 540, h: 180, base: 14, stairX: 24, roomLeft: 60, roomRight: 526, monsterRight: 500 };

export const RULES = {
  startFloors: 3,
  floorsPerLevel: 1,
  staffMin: 5,
  staffMax: 8,
  mistakesToLose: 3, // 레벨이 오르면 0으로 돌아간다
  monsterRange: 1, // 변한 층에서 위아래로 몇 층까지 오갈 수 있는지
  timeStart: 40,
  timePerLevel: 20,
  timeMax: 300,
  buildTime: 3.2, // 레벨이 오를 때 새 층이 내려와 쌓이는 시간
};

export const SHUTTER = {
  moveTime: 0.7, // 내려오거나 올라가는 데 걸리는 시간
  refillMin: 2,
  refillMax: 3,
  refillGrace: 6, // 새로 온 직원이 감염되지 않는 시간
};

export const HUMAN = {
  speed: 22,
  fleeSpeed: 58,
  workTime: [3, 7],
  talkTime: [3, 6],
  talkGap: 22,
  fallSpeed: 260, // 괴물 손에서 풀려나 떨어지는 속도
  calmTime: 1.2, // 괴물이 사라진 뒤 진정하는 시간
  boltChance: 0.9, // 구석에 몰렸을 때 1초에 괴물 앞을 가로질러 뛸 확률
};

export const MONSTER = {
  dragSpeed: 170, // 잡은 직원을 손끝에 맞추려고 물러서는 속도
  liftSpeed: 240, // 잡은 직원을 들어 올리는 속도
  bodyDamage: 1,
  headDamage: 3, // 머리가 급소
  growTime: 0.45, // 사람 크기에서 천장까지 부풀어 오르는 시간
  flinchTime: 0.09, // 맞을 때마다 움찔하며 멈추는 시간. 연사로 붙들어 둘 수 있다
  knockback: 4,
  lingerTime: [2.5, 4.5], // 초토화한 층에 머무는 시간. 셔터로 여럿을 잡을 틈
  climbTime: 1.1,
  leaveChance: 0.25, // 죽인 뒤 직원이 남아 있어도 다른 층으로 떠날 확률
};

// 광역 스킬 '폭주': 힘을 모은 뒤 층의 절반 이상을 한꺼번에 쓸어버린다. 모으는 동안 처치하면 막는다.
export const SKILL = {
  fromLevel: 3,
  area: 0.6, // 층(방) 너비 중 휩쓰는 비율
  minVictims: 3, // 이만큼은 죽일 수 있을 때만 쓴다
};

const lerp = (a, b, t) => a + (b - a) * t;

export function levelParams(level) {
  // heat: 레벨 1에서 0, 오를수록 1에 가까워진다.
  const heat = 1 - 1 / (1 + (level - 1) * 0.16);
  // 버티는 시간은 레벨 14(5분)에서 멈추지만 직원은 계속 늘어난다. 레벨 9를 넘기면 감염을 더 빠르게 해 난이도를 이어 간다.
  const squeeze = 1 + Math.max(0, level - 9) * 0.14;
  const interval = lerp(4.6, 1.2, heat) / squeeze; // 감염 간격. 레벨 1: 4.6초, 5: 3.3초, 9: 2.7초, 15: 1.2초
  const toughness = 4 + Math.min(9, Math.floor((level - 1) * 0.7)); // 레벨 1: 4 (머리 2발·몸통 4발), 최대 13
  return {
    level,
    floors: RULES.startFloors + (level - 1) * RULES.floorsPerLevel,
    duration: Math.min(RULES.timeMax, RULES.timeStart + (level - 1) * RULES.timePerLevel),
    firstInfection: 1.5,
    infectEvery: [interval * 0.7, interval * 1.3],
    rush: [1.25, 0.65], // 레벨 시작과 끝의 감염 간격 배율. 끝날수록 몰아친다
    symptomTime: [lerp(4.6, 0.7, heat), lerp(6.2, 1.5, heat)], // 레벨이 오를수록 증상에서 괴물화까지가 짧아진다
    monsterSpeed: lerp(60, 150, heat),
    attackTime: lerp(2.1, 0.7, heat), // 붙잡아 들어 올리고 죽이기까지. 이 사이에 처치하면 직원을 구한다
    restTime: [lerp(1.1, 0.15, heat), lerp(2.1, 0.4, heat)], // 한 명 죽인 뒤 다음 사냥까지
    hp: [level >= 3 ? toughness - 1 : toughness, level >= 3 ? toughness + 1 : toughness],
    shutterTime: lerp(6, 20, heat), // 셔터가 닫힌 채 복구하는 시간
    skillCharge: lerp(3.6, 2.0, heat), // 폭주를 모으는 시간
    skillCooldown: level >= SKILL.fromLevel ? [lerp(11, 6, heat), lerp(18, 11, heat)] : null,
  };
}

// 시설 7종. 층마다 하나씩 순서대로 붙고, 8층부터는 처음부터 반복된다.
// spots 는 직원이 일하는 자리의 x 좌표다(직원 최대 8명이 겹치지 않게 8곳).
// monster 는 그 시설에서 변한 직원의 모습. reach: 팔이 닿는 거리, grip: 잡은 직원을 들어 올리는 높이(그림의 손 위치), flies: 떠다님
export const ROOMS = [
  { id: 'office', name: '사무실', spots: [92, 150, 208, 266, 324, 382, 440, 498], monster: { name: '야근 거인', reach: 93, grip: 53 } },
  { id: 'meeting', name: '회의실', spots: [120, 176, 216, 256, 296, 336, 376, 480], monster: { name: '수군대는 무리', reach: 103, grip: 48 } },
  { id: 'pantry', name: '탕비실', spots: [88, 130, 186, 250, 306, 362, 424, 494], monster: { name: '끓는 타르', reach: 103, grip: 64 } },
  { id: 'server', name: '서버실', spots: [96, 154, 212, 270, 328, 386, 444, 502], monster: { name: '케이블 거미', reach: 100, grip: 62 } },
  { id: 'lounge', name: '휴게실', spots: [94, 146, 214, 262, 320, 392, 446, 500], monster: { name: '외눈 날개', reach: 103, grip: 61, flies: true } },
  { id: 'archive', name: '자료실', spots: [90, 148, 200, 262, 318, 378, 436, 496], monster: { name: '목 긴 사서', reach: 103, grip: 67 } },
  { id: 'executive', name: '임원실', spots: [100, 158, 222, 276, 334, 398, 452, 504], monster: { name: '뿔 난 상사', reach: 80, grip: 59 } },
];

export const CAMERA = {
  stiffness: 20, // 클수록 층에 빨리 달라붙는다
  notchReset: 0.2, // 이 시간 동안 휠이 멈추면 다음 칸은 새 입력으로 본다
  partialReset: 0.5, // 한 칸이 안 되는 조각을 모아 두는 시간
  minNotch: 0.45, // 이보다 작은 입력은 트랙패드나 정밀 휠의 조각으로 보고 모은다
  fastGap: 0.07, // 칸 사이가 이보다 짧으면 빠른 스크롤
  fastAfter: 3, // 빠른 칸이 이만큼 이어지면 가속
  fastStep: 2, // 가속 중 한 칸에 이동하는 층수
};
