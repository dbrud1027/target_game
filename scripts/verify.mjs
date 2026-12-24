// 전체 검증: 규칙 테스트, 실제 브라우저 테스트, 재현성(기준값과 비교)을 함께 돌린다.
// 규칙이나 수치를 일부러 바꿨다면 `npm run verify -- --update` 로 기준값을 갱신한다.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SKILLS, play } from './bot.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const baselinePath = `${root}/tests/baseline.json`;

function run(name, files) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ['--test', files], { cwd: root });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('close', (code) => {
      const count = (key) => Number(output.match(new RegExp(`^(?:ℹ|#) ${key} (\\d+)`, 'm'))?.[1] ?? 0);
      const ok = code === 0 && count('pass') > 0;
      resolve({ name, ok, detail: `${count('pass')}개 통과, ${count('fail')}개 실패`, output: ok ? '' : output });
    });
  });
}

// 봇이 플레이한 판을 1초마다 기록해 지문으로 만든다. 규칙이 한 군데라도 다르게 돌면 값이 달라진다.
function fingerprint(level, seed) {
  const hash = createHash('sha256');
  let next = 0;
  const { state } = play({
    level,
    seed,
    lastLevel: level + 1,
    skill: SKILLS.숙련,
    onTick(s) {
      if (s.totalTime < next && !s.over) return;
      next = s.totalTime + 1;
      hash.update(JSON.stringify({ ...s, events: undefined }));
    },
  });
  return `레벨${state.params.level} ${state.over?.reason ?? '생존'} ${state.totalTime.toFixed(2)}초 처치${state.kills} ${hash.digest('hex').slice(0, 16)}`;
}

function reproduce() {
  const now = {};
  for (const level of [1, 2, 3, 5, 7, 9, 12]) for (const seed of [1, 2]) now[`레벨${level}-시드${seed}`] = fingerprint(level, seed);
  if (process.argv.includes('--update')) {
    writeFileSync(baselinePath, `${JSON.stringify(now, null, 2)}\n`);
    return { name: '재현성', ok: true, detail: '기준값을 새로 저장했습니다' };
  }
  const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
  const different = Object.keys({ ...baseline, ...now }).filter((k) => baseline[k] !== now[k]);
  return {
    name: '재현성',
    ok: different.length === 0,
    detail: `${Object.keys(now).length}판 중 ${different.length}판이 기준값과 다름`,
    output: different.map((k) => `${k}: 기준 ${baseline[k]} / 지금 ${now[k]}`).join('\n'),
  };
}

const pending = [run('규칙 테스트', 'tests/unit/*.test.mjs'), run('브라우저 테스트', 'tests/e2e/*.test.mjs')];
const results = [reproduce(), ...(await Promise.all(pending))];
for (const r of results) {
  console.log(`${r.ok ? '통과' : '실패'}  ${r.name}: ${r.detail}`);
  if (r.output) console.log(r.output);
}
process.exitCode = results.every((r) => r.ok) ? 0 : 1;
