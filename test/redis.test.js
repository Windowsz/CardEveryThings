// ใช้ redis-server ที่มีในเครื่อง หรือ TEST_REDIS_URL ถ้าไม่มีทั้งคู่จะข้ามไป
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { findRedisUrl, RedisStore } from '../lib/redis-store.js';
import { Hub } from '../public/shared/hub.js';

const PORT = 16399;
const external = process.env.TEST_REDIS_URL;
const skip = !external && spawnSync('redis-server', ['--version']).error ? 'ไม่มี redis-server' : false;
const url = external ?? `redis://127.0.0.1:${PORT}`;
let proc;

before(async () => {
  if (skip || external) return;
  proc = spawn('redis-server', ['--port', PORT, '--save', '', '--appendonly', 'no'], { stdio: 'ignore' });
  await sleep(400);
});
after(async () => {
  if (!proc) return;
  proc.kill();
  await once(proc, 'exit');
});

test('บันทึกชนกัน: คนแรกชนะ คนที่สองได้ข้อมูลล่าสุดกลับไป', { skip }, async () => {
  const [a, b] = [new RedisStore(url), new RedisStore(url)];
  const code = `t${Date.now()}`;
  const heard = [];
  const stop = await b.watch(code, (json) => heard.push(json));
  assert.equal(await a.load(code), null);
  assert.deepEqual(await a.save(code, 0, 1, 'one'), { ok: true });
  assert.deepEqual(await b.save(code, 0, 1, 'two'), { ok: false, json: 'one' });
  assert.deepEqual(await b.save(code, 1, 2, 'two'), { ok: true });
  assert.equal(await a.load(code), 'two');
  assert.deepEqual(await a.save('missing', 3, 4, 'x'), { ok: false, json: null });
  await sleep(50);
  assert.deepEqual(heard, ['one', 'two']);
  await stop();
  await Promise.all([a.close(), b.close()]);
});

test('ผู้เล่น 2 เครื่องผ่าน Redis จริง กดพร้อมกันแล้วไม่มีคำสั่งหาย', { skip }, async (t) => {
  const stores = [new RedisStore(url), new RedisStore(url)];
  t.after(() => Promise.all(stores.map((s) => s.close()))); // ปิดเสมอ ไม่งั้นถ้าเทสต์ล้มจะค้างไม่จบ
  const hubs = stores.map((s) => new Hub(s));
  const player = (hub) => {
    const c = { log: [], conn: { send: (m) => c.log.push(m), close() {} } };
    c.send = (m) => hub.handle(c.conn, m);
    c.state = () => c.log.findLast((m) => m.type === 'state');
    return c;
  };
  const [a, b] = hubs.map(player);
  await a.send({ type: 'create', name: 'ก' });
  const { code } = a.log.find((m) => m.type === 'joined');
  await b.send({ type: 'join', code, name: 'ข' });
  await Promise.all(Array.from({ length: 10 }, (_, i) => (i % 2 ? a : b).send({ type: 'emote', e: 0 })));
  await sleep(100);
  for (const c of [a, b]) {
    const emotes = c.log.flatMap((m) => m.events ?? []).filter((e) => e.t === 'emote');
    assert.equal(emotes.length, 10);
    assert.equal(c.state().members.length, 2);
  }
  await Promise.all([hubs[0].leave(a.conn), hubs[1].leave(b.conn)]);
});

test('หา URL ของ Redis เจอไม่ว่า Vercel จะตั้งชื่อตัวแปรแบบไหน', () => {
  assert.equal(findRedisUrl({}), null);
  assert.equal(findRedisUrl({ REDIS_URL: 'https://x' }), null);
  assert.equal(findRedisUrl({ KV_URL: 'rediss://a' }), 'rediss://a');
  assert.equal(findRedisUrl({ STORAGE_REDIS_URL: 'rediss://b' }), 'rediss://b');
});
