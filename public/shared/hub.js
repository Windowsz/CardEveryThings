// Hub เชื่อมผู้เล่นที่ต่ออยู่กับห้องที่เก็บไว้ใน store
// บน Vercel อาจมีหลาย Hub (หลายเครื่อง) ดูแลห้องเดียวกัน ทุกการแก้ไขจึงบันทึกแบบเช็กเวอร์ชัน
// ถ้าเครื่องอื่นแก้ไปก่อน จะได้ข้อมูลล่าสุดกลับมาแล้วลองใหม่
import { RuleError } from './common.js';
import { command, createRoom, disconnect, hydrate, idleFor, join, step, touch, viewFor, wakeAt } from './room.js';

const HEARTBEAT = 30_000;
const MAX_TRIES = 12;
const PAST_KEEP = 16; // เก็บเหตุการณ์ย้อนหลังไว้กี่เวอร์ชัน เผื่อเครื่องที่ตามข่าวไม่ทัน
export const ROOM_TTL_MS = 3 * 60 * 60 * 1000; // ห้องที่ไม่มีคนอยู่เกินนี้จะถูกลบ

/** เก็บห้องไว้ในหน่วยความจำ ใช้ตอนเล่นกับบอทในเบราว์เซอร์ และตอนรันบนเครื่องตัวเอง */
export class MemoryStore {
  rooms = new Map();
  watchers = new Map();

  async load(code) {
    return this.rooms.get(code)?.json ?? null;
  }

  async save(code, prev, v, json) {
    const cur = this.rooms.get(code);
    if ((cur?.v ?? 0) !== prev) return { ok: false, json: cur?.json ?? null };
    if (!cur) this.sweep();
    this.rooms.set(code, { v, json, at: Date.now() });
    for (const fn of this.watchers.get(code) ?? []) queueMicrotask(() => fn(json));
    return { ok: true };
  }

  async watch(code, fn) {
    if (!this.watchers.has(code)) this.watchers.set(code, new Set());
    this.watchers.get(code).add(fn);
    return () => {
      const set = this.watchers.get(code);
      set?.delete(fn);
      if (set?.size === 0) this.watchers.delete(code);
    };
  }

  sweep() {
    for (const [code, r] of this.rooms) if (Date.now() - r.at > ROOM_TTL_MS) this.rooms.delete(code);
  }
}

/** conn ต้องมี send(obj) และ close() ส่วน code/id/sid Hub เป็นคนใส่ให้ */
export class Hub {
  /** restMs = ห้องที่ไม่มีใครทำอะไรนานเท่านี้จะพัก (วางสายทุกคน) ไม่ใส่ = ไม่พัก */
  constructor(store, { onError = console.error, restMs = Infinity } = {}) {
    this.store = store;
    this.restMs = restMs;
    this.onError = onError;
    this.live = new Map(); // code -> { room, conns, timer, beat, queue, unwatch }
  }

  // ---------- ข้อความเข้า ----------

  async handle(conn, msg) {
    try {
      if (msg.type === 'ping') conn.send({ type: 'pong' });
      else if (msg.type === 'create' || msg.type === 'join') await this.enter(conn, msg);
      else if (!conn.id) throw new RuleError('เข้าห้องก่อนนะ');
      else await this.mutate(conn.code, (room) => command(room, conn.id, msg, Date.now()));
    } catch (err) {
      if (!(err instanceof RuleError)) this.onError(err);
      conn.send({
        type: 'error',
        code: err.code ?? null,
        msg: err instanceof RuleError ? err.message : 'ระบบขัดข้อง ลองใหม่อีกครั้ง',
      });
    }
  }

  async enter(conn, msg) {
    if (conn.id) return;
    conn.sid = globalThis.crypto.randomUUID();
    conn.heard = 0;
    conn.seen = null;
    const code = msg.type === 'create' ? await this.create(msg.game) : String(msg.code ?? '');
    let live;
    do live = await this.open(code);
    while (live.closed); // ห้องเพิ่งถูกปิดไประหว่างรอ เปิดใหม่
    live.conns.add(conn);
    conn.code = code;
    try {
      let member;
      await this.mutate(
        code,
        (room) => {
          member = join(room, { ...msg, sid: conn.sid }, Date.now());
        },
        () => {
          conn.id = member.id;
          conn.send({ type: 'joined', code, id: member.id, token: member.token });
        },
      );
    } catch (err) {
      conn.code = null;
      this.detach(live, conn);
      throw err;
    }
    if (conn.closed) await this.leave(conn);
  }

  async create(kind) {
    for (let i = 0; i < 20; i++) {
      const n = globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
      const code = String(10000 + (n % 90000));
      const room = { ...createRoom(code, kind), v: 1 };
      if ((await this.store.save(code, 0, 1, JSON.stringify(room))).ok) return code;
    }
    throw new Error('no free room code');
  }

  /** การเชื่อมต่อหลุด (ไม่ใช่การกดออกจากห้อง) */
  async leave(conn) {
    conn.closed = true;
    const live = this.live.get(conn.code);
    if (!live || !conn.id) return;
    const { id, sid } = conn;
    conn.id = null;
    live.conns.delete(conn);
    try {
      await this.mutate(conn.code, (room) => disconnect(room, id, sid, Date.now()));
    } catch (err) {
      if (!(err instanceof RuleError)) this.onError(err);
    }
    this.detach(live, conn);
  }

  // ---------- ห้องที่เครื่องนี้ดูแลอยู่ ----------

  open(code) {
    let live = this.live.get(code);
    if (!live) {
      live = { code, room: null, conns: new Set(), queue: Promise.resolve(), timer: null };
      this.live.set(code, live);
      live.ready = this.load(live).catch((err) => {
        this.close(live);
        throw err;
      });
    }
    return live.ready;
  }

  async load(live) {
    live.unwatch = await this.store.watch(live.code, (json) => {
      if (json !== live.saving) this.apply(live, json); // ข้ามเสียงสะท้อนของที่เครื่องนี้บันทึกเอง
    });
    const json = /^\d{5}$/.test(live.code) && (await this.store.load(live.code));
    if (!json) throw Object.assign(new RuleError('ไม่พบห้องนี้ เช็กเลขห้องอีกที'), { code: 'no-room' });
    this.apply(live, json);
    live.beat = setInterval(() => this.heartbeat(live), HEARTBEAT);
    return live;
  }

  detach(live, conn) {
    live.conns.delete(conn);
    if (live.conns.size === 0) this.close(live);
  }

  close(live) {
    live.closed = true;
    clearTimeout(live.timer);
    clearInterval(live.beat);
    live.unwatch?.();
    if (this.live.get(live.code) === live) this.live.delete(live.code);
  }

  heartbeat(live) {
    if (idleFor(live.room, Date.now()) >= this.restMs) return this.rest(live);
    const ids = [...live.conns].map((c) => c.id).filter(Boolean);
    this.mutate(live.code, (room) => {
      room.quiet = !touch(room, ids, Date.now());
    }).catch(this.onError);
  }

  /** ห้องยังอยู่ใน store กลับเข้ามาเมื่อไหร่ก็เล่นต่อได้จนกว่าจะหมดอายุ */
  rest(live) {
    for (const conn of [...live.conns]) {
      conn.send({ type: 'rest' });
      conn.close();
    }
  }

  /**
   * แก้ห้องทีละคำสั่ง fn คืนค่า false = ไม่ต้องบันทึก
   * onSaved ทำงานหลังบันทึกสำเร็จ แต่ก่อนส่งสถานะใหม่ให้ผู้เล่น
   */
  mutate(code, fn, onSaved) {
    const live = this.live.get(code);
    if (!live) return Promise.reject(new RuleError('ห้องนี้ปิดไปแล้ว'));
    const run = live.queue.then(async () => {
      for (let i = 0; i < MAX_TRIES; i++) {
        const prev = live.json;
        const room = hydrate(JSON.parse(prev));
        const { v } = room;
        if (room.events.length) room.past = [...(room.past ?? []), { v, events: room.events }];
        room.past = (room.past ?? []).filter((e) => e.v > v - PAST_KEEP);
        room.events = [];
        room.quiet = false;
        if (fn(room) === false) return;
        room.v = v + 1;
        const json = JSON.stringify(room);
        live.saving = json;
        const res = await this.store.save(code, v, room.v, json);
        if (res.ok) {
          onSaved?.();
          this.apply(live, json);
          return;
        }
        if (!res.json) throw Object.assign(new RuleError('ห้องนี้หมดอายุแล้ว'), { code: 'no-room' });
        this.apply(live, res.json);
      }
      throw new Error(`room ${code}: too many conflicts`);
    });
    live.queue = run.catch(() => {});
    return run;
  }

  /** รับห้องเวอร์ชันใหม่ ไม่ว่าจะแก้จากเครื่องนี้หรือเครื่องอื่น */
  apply(live, json) {
    const room = hydrate(JSON.parse(json));
    if (live.closed || (live.room && room.v <= live.room.v)) return;
    // กดชนกับเครื่องอื่นแล้วได้เวอร์ชันล่าสุดมาเลย ตรงกลางที่ข้ามไปอาจมีเรื่องที่ผู้เล่นยังไม่เห็น
    const skipped = live.room && room.v > live.room.v + 1;
    live.room = room;
    live.json = json;
    if (!room.quiet || skipped) this.broadcast(live);
    this.arm(live);
  }

  broadcast(live) {
    const { room } = live;
    const now = Date.now();
    for (const conn of [...live.conns]) {
      if (!conn.id) continue;
      const me = room.members.find((m) => m.id === conn.id);
      if (me?.sid === conn.sid) {
        conn.send(viewFor(room, conn.id, now, conn.heard, conn.seen));
        conn.seen = room.v;
        conn.heard = room.chat?.at(-1)?.n ?? 0;
        continue;
      }
      conn.send({ type: me ? 'replaced' : 'bye' });
      conn.id = null;
      this.detach(live, conn);
      conn.close();
    }
  }

  arm(live) {
    clearTimeout(live.timer);
    const at = wakeAt(live.room);
    if (at === null || live.closed || !live.room.members.some((m) => !m.bot && m.online)) return;
    // ทุกเครื่องปลุกพร้อมกันได้ เครื่องแรกที่บันทึกสำเร็จเป็นคนเดินเกม ที่เหลือจะเห็นว่าไม่ต้องทำอะไรแล้ว
    live.timer = setTimeout(() => {
      this.mutate(live.code, (room) => {
        const moved = step(room, Date.now());
        if (!moved) this.arm(live);
        return moved;
      }).catch((err) => {
        if (err.code === 'no-room') return;
        this.onError(err);
        clearTimeout(live.timer);
        live.timer = setTimeout(() => this.arm(live), 2000); // store สะดุด: เดี๋ยวลองใหม่
      });
    }, Math.max(0, at - Date.now()) + 15);
  }
}
