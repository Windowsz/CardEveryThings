// รันบนเครื่องตัวเอง: npm start แล้วเปิด http://localhost:3000
// ไม่ต้องมี Redis (เก็บห้องในหน่วยความจำ) แต่ถ้าตั้ง REDIS_URL ไว้จะใช้ Redis ให้
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildId } from '../lib/build.js';
import { attachRealtime } from '../lib/realtime.js';
import { findRedisUrl, RedisStore } from '../lib/redis-store.js';
import { Hub, MemoryStore } from '../public/shared/hub.js';
import { GAMES } from '../public/shared/games.js';
import { REST_MS } from '../public/shared/room.js';

const ROOT = fileURLToPath(new URL('../public', import.meta.url));
// เหมือน rewrites ใน vercel.json
const PAGES = { '/': '/index.html', ...Object.fromEntries(Object.keys(GAMES).map((k) => [`/${k}`, '/index.html'])), '/mic': '/mic/index.html' };
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
};

export function startDev({ port = 3000, store, restMs = REST_MS } = {}) {
  const server = http.createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    if (pathname === '/api/ws') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return res.end(JSON.stringify({ ok: true, build: buildId() }));
    }
    const file = path.join(ROOT, decodeURIComponent(PAGES[pathname] ?? pathname));
    try {
      if (!file.startsWith(ROOT + path.sep)) throw new Error('outside');
      const body = await readFile(file);
      res.writeHead(200, {
        'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
        'cache-control': 'no-cache',
      });
      res.end(body);
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  attachRealtime(server, new Hub(store, { restMs }));
  return new Promise((resolve) => {
    server.listen(port, () => resolve(server));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  const url = findRedisUrl();
  await startDev({ port, store: url ? new RedisStore(url) : new MemoryStore() });
  console.log(`เปิดเล่นที่ http://localhost:${port}  (เก็บห้องใน ${url ? 'Redis' : 'หน่วยความจำ'})`);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list) {
      if (i.family === 'IPv4' && !i.internal) console.log(`เพื่อนใน Wi-Fi เดียวกันเข้า http://${i.address}:${port}`);
    }
  }
}
