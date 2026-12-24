// 레벨별 봇 승률표. 사용법: npm run balance [판수]
// 레벨마다 따로 계산할 수 있어 코어 절반을 나눠 쓴다.
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { levelParams } from '../public/src/config.js';
import { SKILLS, play } from './bot.mjs';

const LEVELS = [1, 2, 3, 4, 5, 7, 9, 12, 15];
const BOTS = { 방치: null, ...SKILLS };

function measure({ level, bot, runs }) {
  const tally = { time: 0, wiped: 0, mistakes: 0, kept: 0 };
  const staff = levelParams(level).floors * 6.5;
  for (let seed = 1; seed <= runs; seed++) {
    const { state, alive } = play({ level, seed, skill: BOTS[bot] });
    tally[state.over.reason]++;
    if (state.over.result === 'clear') tally.kept += alive / staff;
  }
  return { level, bot, ...tally };
}

export async function balanceTable(runs, levels = LEVELS) {
  const jobs = levels.flatMap((level) => Object.keys(BOTS).map((bot) => ({ level, bot, runs }))).reverse();
  const results = [];
  const size = Math.max(1, Math.min(8, Math.floor(availableParallelism() / 2)));
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let job = jobs.pop(); job; job = jobs.pop()) {
        results.push(
          await new Promise((resolve, reject) => {
            const worker = new Worker(fileURLToPath(import.meta.url), { workerData: job });
            worker.once('message', resolve).once('error', reject);
          }),
        );
      }
    }),
  );
  return results;
}

if (!isMainThread) {
  if (workerData?.bot) parentPort.postMessage(measure(workerData));
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const runs = Number(process.argv[2] ?? 100);
  const results = await balanceTable(runs);
  const pct = (n) => `${Math.round((n / runs) * 100)}%`;
  console.log(`봇 ${runs}판 승률  [전멸 패배 / 오사 패배]  생존: 클리어 시 남은 직원 비율`);
  for (const level of LEVELS) {
    const p = levelParams(level);
    const cells = Object.keys(BOTS).map((bot) => {
      const r = results.find((x) => x.level === level && x.bot === bot);
      const kept = r.time ? ` 생존${Math.round((r.kept / r.time) * 100)}%` : '';
      return `${bot} ${pct(r.time)} [${pct(r.wiped)}/${pct(r.mistakes)}]${kept}`.padEnd(32);
    });
    console.log(`Lv${level} ${p.floors}층 ${p.duration}s`.padEnd(16), cells.join(''));
  }
}
