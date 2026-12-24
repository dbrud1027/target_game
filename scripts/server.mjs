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
  const server = await startServer(wanted).catch((error) => {
    if (error.code === 'EADDRINUSE') return startServer(0); // 이미 쓰는 포트면 빈 포트로
    throw error;
  });
  const url = `http://localhost:${server.address().port}/`;
  console.log(`게임 주소: ${url}  (끄려면 Ctrl+C)`);
  if (process.argv.includes('--open') && process.platform === 'win32') spawn('cmd', ['/c', 'start', '', url]);
}
