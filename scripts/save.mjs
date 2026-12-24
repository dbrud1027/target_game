// 수정 내용을 변경 로그에 남기고 커밋한다. 커밋되면 .githooks/post-commit 이 깃허브로 올린다.
// 사용법: npm run save -- "괴물 이동 속도 하향" "이유나 세부 내용(선택)"
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const git = (args, options = {}) =>
  execFileSync('git', ['-c', 'core.quotepath=false', ...args], { cwd: root, encoding: 'utf8', ...options });

const [title, ...details] = process.argv.slice(2).map((s) => s.trim()).filter(Boolean);
if (!title) {
  console.error('무엇을 바꿨는지 적어 주세요. 예: npm run save -- "괴물 이동 속도 하향"');
  process.exit(1);
}

git(['config', 'core.hooksPath', '.githooks']);
git(['add', '-A']);
const files = git(['diff', '--cached', '--name-status']).trim().split('\n').filter(Boolean);
if (files.length === 0) {
  console.log('바뀐 파일이 없어 저장할 것이 없습니다.');
  process.exit(0);
}

const LABEL = { A: '추가', M: '수정', D: '삭제', R: '이름 변경' };
const fileLines = files.map((line) => {
  const [status, ...paths] = line.split('\t');
  return `  - ${LABEL[status[0]] ?? status}: \`${paths.join(' → ')}\``;
});

const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
const entry = [`## ${stamp} · ${title}`, '', ...details.map((d) => `- ${d}`), '- 파일', ...fileLines, ''].join('\n');

const logPath = `${root}/CHANGELOG.md`;
const header = '# 변경 로그\n\n수정할 때마다 `npm run save` 가 맨 위에 기록을 추가합니다.\n';
const previous = existsSync(logPath) ? readFileSync(logPath, 'utf8') : header;
const body = previous.startsWith(header) ? previous.slice(header.length) : `\n${previous}`;
const restoreLog = () => (existsSync(logPath) ? writeFileSync(logPath, previous) : undefined);
writeFileSync(logPath, `${header}\n${entry}${body}`);
git(['add', 'CHANGELOG.md']);

const trailer = process.env.SAVE_TRAILER;
const message = [title, details.join('\n'), trailer].filter(Boolean).join('\n\n');
try {
  git(['commit', '-m', message], { stdio: 'inherit' });
} catch {
  restoreLog();
  console.error('커밋하지 못했습니다. 위 메시지를 확인해 주세요. (변경 로그는 되돌렸습니다)');
  process.exit(1);
}
