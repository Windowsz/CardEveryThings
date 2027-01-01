// Vercel Function ที่รับ WebSocket: https://vercel.com/docs/functions/websockets
import http from 'node:http';
import { buildId } from '../lib/build.js';
import { attachRealtime } from '../lib/realtime.js';
import { findRedisUrl, RedisStore } from '../lib/redis-store.js';
import { Hub } from '../public/shared/hub.js';
import { REST_MS } from '../public/shared/room.js';

const url = findRedisUrl();
const build = buildId();

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify({ ok: true, redis: Boolean(url), build }));
});

attachRealtime(server, url ? new Hub(new RedisStore(url), { restMs: REST_MS }) : null);

export default server;
