// 게임 실행용 로컬 서버. public 폴더만 내보내므로 .env 는 브라우저에서 열 수 없다.
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../public', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

export function startServer(port = 0) {
  const server = createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      const file = normalize(join(root, decodeURIComponent(pathname === '/' ? '/index.html' : pathname)));
      if (!file.startsWith(root + sep)) throw new Error('outside');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const wanted = Number(process.env.PORT ?? 5173);
  const open = (url) => process.argv.includes('--open') && process.platform === 'win32' && spawn('cmd', ['/c', 'start', '', url]);
  // localhost 는 같은 포트의 다른 앱(IPv6)으로 연결될 수 있어 주소를 숫자로 적는다
  const address = (port) => `http://127.0.0.1:${port}/`;
  const server = await startServer(wanted).catch(async (error) => {
    if (error.code !== 'EADDRINUSE') throw error;
    const page = await fetch(address(wanted), { signal: AbortSignal.timeout(1000) }).then((r) => r.text()).catch(() => '');
    return page.includes('<title>OVERTIME</title>') ? null : startServer(0); // 다른 앱이 쓰는 포트면 빈 포트로
  });
  if (server) console.log(`게임 주소: ${address(server.address().port)}  (끄려면 Ctrl+C)`);
  else console.log(`이미 실행 중입니다: ${address(wanted)}`);
  open(address(server ? server.address().port : wanted));
}
