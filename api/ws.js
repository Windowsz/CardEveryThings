// Vercel Function ที่รับ WebSocket: https://vercel.com/docs/functions/websockets
import http from 'node:http';
import { attachRealtime } from '../lib/realtime.js';
import { findRedisUrl, RedisStore } from '../lib/redis-store.js';
import { Hub } from '../public/shared/hub.js';

const url = findRedisUrl();

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify({ ok: true, redis: Boolean(url) }));
});

attachRealtime(server, url ? new Hub(new RedisStore(url)) : null);

export default server;
