// 봇으로 난이도를 잰다. 사용법: npm run balance [판수]
//  1) 레벨 1부터 리타이어까지 이어서 했을 때 도달한 레벨
//  2) 각 레벨만 따로 했을 때 버텨 낸 비율
// 작업마다 따로 계산할 수 있어 코어 절반을 나눠 쓴다.
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { levelParams } from '../public/src/config.js';
import { SKILLS, play } from './bot.mjs';

const LEVELS = [1, 2, 3, 4, 5, 7, 9, 12];
const BOTS = { 방치: null, ...SKILLS };
const FULL_RUN = 0;

function measure({ level, bot, runs }) {
  const skill = BOTS[bot];
  const reached = [];
  const tally = { cleared: 0, wiped: 0, mistakes: 0, shots: 0, time: 0 };
  for (let seed = 1; seed <= runs; seed++) {
    if (level === FULL_RUN) {
      const { state } = play({ seed, skill, lastLevel: 30 });
      reached.push(state.params.level);
      continue;
    }
    const { state } = play({ level, lastLevel: level, seed, skill });
    tally[state.over?.reason ?? 'cleared']++;
    tally.shots += state.shots;
    tally.time += state.totalTime;
  }
  return { level, bot, reached: reached.sort((a, b) => a - b), ...tally };
}

async function runAll(jobs) {
  const queue = [...jobs];
  const results = [];
  const size = Math.max(1, Math.min(8, Math.floor(availableParallelism() / 2)));
  const work = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      results.push(
        await new Promise((resolve, reject) => {
          const worker = new Worker(fileURLToPath(import.meta.url), { workerData: job });
          worker.once('message', resolve).once('error', reject);
        }),
      );
    }
  };
  await Promise.all(Array.from({ length: size }, work));
  return results;
}

if (!isMainThread) {
  if (workerData?.bot) parentPort.postMessage(measure(workerData));
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const runs = Number(process.argv[2] ?? 100);
  const names = Object.keys(BOTS);
  const results = await runAll([FULL_RUN, ...LEVELS].flatMap((level) => names.map((bot) => ({ level, bot, runs }))));
  const find = (level, bot) => results.find((r) => r.level === level && r.bot === bot);
  const pct = (n) => `${Math.round((n / runs) * 100)}%`;
  console.log(`이어서 하기 ${runs}판: 리타이어한 레벨`);
  for (const bot of names) {
    const { reached } = find(FULL_RUN, bot);
    const at = (q) => reached[Math.min(runs - 1, Math.floor(runs * q))];
    console.log(`  ${bot}\t보통 ${at(0.5)}  (하위 10% ${at(0.1)}, 상위 10% ${at(0.9)}, 최고 ${reached.at(-1)})`);
  }
  console.log(`레벨별 버텨 낸 비율  [전멸/오사]  분당 발사 수`);
  for (const level of LEVELS) {
    const p = levelParams(level);
    const cells = names.map((bot) => {
      const r = find(level, bot);
      return `${bot} ${pct(r.cleared)} [${pct(r.wiped)}/${pct(r.mistakes)}] ${Math.round((r.shots / r.time) * 60)}발`.padEnd(30);
    });
    console.log(`  Lv${level} ${p.floors}층 ${p.duration}s`.padEnd(18), cells.join(''));
  }
}
