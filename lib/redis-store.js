import Redis from 'ioredis';
import { ROOM_TTL_MS } from '../public/shared/hub.js';

// บันทึกเฉพาะเมื่อยังไม่มีใครแก้ไปก่อน ถ้ามีคนแก้แล้ว คืนข้อมูลล่าสุดกลับไปให้ลองใหม่
const SAVE = `
local v = redis.call('HGET', KEYS[1], 'v')
if (v or '0') ~= ARGV[1] then
  return {0, redis.call('HGET', KEYS[1], 'json') or ''}
end
redis.call('HSET', KEYS[1], 'v', ARGV[2], 'json', ARGV[3])
redis.call('PEXPIRE', KEYS[1], ARGV[4])
return {1, ''}`;

/** ชื่อตัวแปรขึ้นกับผู้ให้บริการและ prefix ที่ตั้งไว้ใน Vercel */
export function findRedisUrl(env = process.env) {
  const names = Object.keys(env);
  const candidates = ['REDIS_URL', 'KV_URL', ...names.filter((n) => /_(REDIS|KV)_URL$/.test(n))];
  return candidates.map((n) => env[n]).find((url) => /^rediss?:\/\//.test(url ?? '')) ?? null;
}

const key = (code) => `maew:room:${code}`;

export class RedisStore {
  constructor(url) {
    const { hostname } = new URL(url);
    const options = {
      maxRetriesPerRequest: 3,
      connectTimeout: 8000,
      // Upstash รับเฉพาะ TLS แม้บาง URL จะขึ้นต้นด้วย redis://
      ...(/(upstash\.io|vercel-storage\.com)$/.test(hostname) && { tls: {} }),
    };
    this.db = new Redis(url, options);
    this.sub = new Redis(url, { ...options, maxRetriesPerRequest: null });
    this.watchers = new Map();
    for (const [name, client] of [['db', this.db], ['sub', this.sub]]) {
      client.on('error', (err) => console.error(`redis ${name}:`, err.message));
    }
    this.sub.on('message', (channel, json) => this.watchers.get(channel)?.(json));
  }

  load(code) {
    return this.db.hget(key(code), 'json');
  }

  async save(code, prev, v, json) {
    const [ok, current] = await this.db.eval(SAVE, 1, key(code), prev, v, json, ROOM_TTL_MS);
    if (!ok) return { ok: false, json: current || null };
    // ไม่ต้องรอ: ถ้าข้อความหาย เครื่องอื่นจะตามทันเองตอนบันทึกครั้งถัดไป
    this.db.publish(key(code), json).catch((err) => console.error('redis publish:', err.message));
    return { ok: true };
  }

  async watch(code, fn) {
    this.watchers.set(key(code), fn);
    await this.sub.subscribe(key(code));
    return () => {
      if (this.watchers.get(key(code)) !== fn) return;
      this.watchers.delete(key(code));
      this.sub.unsubscribe(key(code)).catch(() => {});
    };
  }

  async close() {
    this.db.disconnect();
    this.sub.disconnect();
  }
}
