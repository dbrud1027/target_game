// 게임을 exe 하나로 만든다: npm run exe → dist/OVERTIME.exe
// 윈도우에 들어 있는 컴파일러를 쓰므로 따로 설치할 것이 없다. 게임을 고친 뒤에는 다시 만들어야 exe 에도 반영된다.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const compiler = join(process.env.WINDIR ?? 'C:/Windows', 'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
if (!existsSync(compiler)) throw new Error(`윈도우의 C# 컴파일러가 없습니다: ${compiler}`);

const DEV_ONLY = ['gallery.html']; // 그림을 모아 보는 개발용 화면
const files = readdirSync(join(root, 'public'), { recursive: true })
  .filter((name) => statSync(join(root, 'public', name)).isFile())
  .map((name) => name.replaceAll('\\', '/'))
  .filter((name) => !DEV_ONLY.includes(name));

const out = join(root, 'dist/OVERTIME.exe');
mkdirSync(join(root, 'dist'), { recursive: true });
mkdirSync(join(root, '.cache'), { recursive: true });
const list = join(root, '.cache/exe.rsp'); // 파일이 많아 명령줄 대신 목록으로 넘긴다
writeFileSync(list, `\ufeff${[
  '/nologo', '/target:winexe', '/optimize+', '/codepage:65001', '/warnaserror+',
  '/reference:System.dll',
  '/reference:System.Windows.Forms.dll',
  `/win32icon:"${join(root, 'desktop/icon.ico')}"`,
  `/out:"${out}"`,
  ...files.map((name) => `/resource:"${join(root, 'public', name)}","${name}"`),
  `"${join(root, 'desktop/launcher.cs')}"`,
].join('\r\n')}`);
try {
  execFileSync(compiler, ['/noconfig', `@${list}`], { stdio: ['ignore', 'pipe', 'pipe'] });
} catch (error) {
  // 컴파일러는 한글 윈도우의 글자 방식(EUC-KR)으로 말한다
  console.error(new TextDecoder('euc-kr').decode(error.stdout ?? Buffer.from(String(error))));
  process.exit(1);
}
console.log(`dist/OVERTIME.exe  ${(statSync(out).size / 1024 / 1024).toFixed(1)}MB, 게임 파일 ${files.length}개`);
