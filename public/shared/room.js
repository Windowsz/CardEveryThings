// ห้องเกม: ข้อมูลธรรมดา + ฟังก์ชันที่แก้ข้อมูลนั้น ไม่มีตัวจับเวลาหรือเครือข่ายในไฟล์นี้
// ทุกฟังก์ชันรับ now เข้ามา เพื่อให้เครื่องไหนก็เดินเกมต่อจากเครื่องอื่นได้
import { EMOTES, EXTRAS, LENGTHS, MAX_PLAYERS, MIN_PLAYERS, TURN_SECS } from './cards.js';
import { Game, RuleError, secureRandom } from './engine.js';
import { cleanLook, parseLook } from './looks.js';
import { BOT_NAMES, decide, prankTarget, wantsNope } from './bots.js';

const SEC = 1000;
const PHASE_MS = { pending: 4 * SEC, splash: 3.2 * SEC, favor: 25 * SEC, hide: 25 * SEC, sneak: 25 * SEC, arrange: 25 * SEC };
const SHOW_MS = { orange: 3.2 * SEC, laser: 4.6 * SEC, zoom: 2.6 * SEC, parcel: 3.2 * SEC }; // ให้ทันภาพใน app.js
const OFFLINE_ACTOR_MS = 8 * SEC; // คนที่หลุดไปได้เวลาแค่นี้ เพื่อนจะได้ไม่ต้องรอนาน
const RETURN_MS = 12 * SEC; // กลับมาทันตอนเป็นตาตัวเอง ได้เวลาอย่างน้อยเท่านี้
const SEEN_TIMEOUT = 75 * SEC;
const HOST_AWAY = 60 * SEC;
const LOBBY_AWAY = 5 * 60 * SEC;
export const REST_MS = 15 * 60 * SEC; // ไม่มีใครทำอะไรนานเท่านี้ ห้องพักเอง
const CHAT_KEEP = 20; // เก็บย้อนหลังไว้ให้คนที่เพิ่งเข้ามาหรือเน็ตหลุด
const CHAT_MAX = 100;
const CHAT_GAP = 0.7 * SEC;
const ASK_GAP = 10 * SEC; // ขอรีเกมซ้ำได้ห่างกันเท่านี้
const BOT_PRANK = 0.15; // โอกาสต่อเทิร์นที่บอทเปียกจะลุกมาแกล้ง

const uid = () => globalThis.crypto.randomUUID().replaceAll('-', '');

export function hydrate(data) {
  return { ...data, game: data.game && Game.from(data.game) };
}

export function createRoom(code) {
  return {
    code,
    v: 0,
    hostId: null,
    settings: { length: 'normal', turnSecs: 30, ...Object.fromEntries(EXTRAS.map((t) => [t, false])) },
    members: [],
    roster: {}, // ชื่อกับหน้าแมวของคนที่เล่นรอบนี้ (เผื่อเขาออกไปกลางเกม)
    game: null,
    clock: { stamp: 0, deadline: 0, total: 0 },
    bots: { stamp: 0, plan: [], memo: {}, played: {} },
    events: [],
    acted: null, // คนทำอะไรในห้องครั้งล่าสุดเมื่อไหร่
  };
}

const memberOf = (room, id) => room.members.find((m) => m.id === id);
const humans = (room) => room.members.filter((m) => !m.bot);
const inGame = (room) => Boolean(room.game && room.game.phase !== 'over');
/** ไม่มีใครทำอะไรมานานแค่ไหนแล้ว ระหว่างเกมไม่นับ คนที่เปียกแล้วนั่งดูเฉยๆ ได้ */
export const idleFor = (room, now) => (inGame(room) || !room.acted ? 0 : now - room.acted);

function cleanName(raw) {
  const name = String(raw ?? '')
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return [...name].slice(0, 14).join('');
}

/** ข้อความแชท: เก็บอีโมจิแบบต่อกันได้ แต่ตัดอักขระที่มองไม่เห็นทิ้ง */
function cleanChat(raw) {
  const text = String(raw ?? '')
    .normalize('NFC')
    .replace(/(?!\u200d)[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(text) ? [...text].slice(0, CHAT_MAX).join('') : '';
}

function uniqueName(room, wanted, ownId = null) {
  const taken = new Set(room.members.filter((m) => m.id !== ownId).map((m) => m.name));
  if (!taken.has(wanted)) return wanted;
  for (let i = 2; ; i++) if (!taken.has(`${wanted} ${i}`)) return `${wanted} ${i}`;
}

function addMember(room, { name, avatar, bot = false, sid = null }, now) {
  if (room.members.length >= MAX_PLAYERS) throw new RuleError(`ห้องเต็มแล้ว (${MAX_PLAYERS} คน)`);
  const member = {
    id: `p${uid().slice(0, 8)}`,
    token: bot ? null : uid(),
    name: uniqueName(room, name),
    avatar: cleanLook(avatar),
    bot,
    sid,
    online: true,
    seen: now,
    wins: 0,
  };
  room.members.push(member);
  return member;
}

/** เข้าห้อง หรือกลับเข้าที่เดิมถ้ามี token */
export function join(room, { name, avatar, token, sid, resume }, now) {
  const wasEmpty = !humans(room).some((m) => m.online);
  let member = token ? room.members.find((m) => m.token === token) : null;
  // เปิดแท็บใหม่ในเครื่องเดิมขณะที่แท็บเก่ายังเล่นอยู่ = ผู้เล่นคนใหม่
  if (member?.online && !resume) member = null;
  if (!member?.online) room.acted = now; // ไม่นับตอนเครื่องต่อสายใหม่เองทั้งที่ยังอยู่ในห้อง
  if (member) {
    Object.assign(member, { sid, online: true, seen: now });
    if (!resume && parseLook(avatar)) member.avatar = cleanLook(avatar); // แต่งแมวมาใหม่จากหน้าแรก
  } else {
    const clean = cleanName(name);
    if (!clean) throw new RuleError('ใส่ชื่อก่อนนะ');
    member = addMember(room, { name: clean, avatar, sid }, now);
    if (inGame(room)) room.events.push({ t: 'waiting', name: member.name, only: null });
  }
  room.hostId ??= member.id;
  if (wasEmpty) {
    for (const m of humans(room)) if (!m.online) m.seen = now; // ห้องเพิ่งตื่น ให้เวลาเพื่อนกลับมานั่งที่เดิม
    resumeClock(room, now);
  }
  else if (room.game?.actor() === member.id) {
    room.clock.deadline = Math.max(room.clock.deadline, now + RETURN_MS);
  }
  return member;
}

/** ไม่มีคนจริงออนไลน์ = เกมหยุดรอ พอมีคนกลับมาก็เริ่มจับเวลาช่วงนั้นใหม่ */
function resumeClock(room, now) {
  room.clock.stamp = 0;
  room.bots.stamp = 0;
  settle(room, now);
}

export function disconnect(room, id, sid, now) {
  const member = memberOf(room, id);
  if (!member || member.sid !== sid || !member.online) return false;
  goOffline(room, member, now);
  return true;
}

function goOffline(room, member, now) {
  member.online = false;
  member.seen = now;
  if (room.game?.actor() === member.id) {
    room.clock.deadline = Math.min(room.clock.deadline, now + OFFLINE_ACTOR_MS);
  }
}

/** เรียกเป็นระยะ บอกว่าใครยังต่ออยู่ คืนค่า true ถ้ามีอะไรที่ผู้เล่นควรเห็น */
export function touch(room, ids, now) {
  let visible = false;
  for (const m of humans(room)) {
    if (ids.includes(m.id)) {
      m.seen = now;
      visible ||= !m.online;
      m.online = true;
    } else if (m.online && now - m.seen > SEEN_TIMEOUT) {
      goOffline(room, m, now);
      visible = true;
    }
  }
  if (!inGame(room)) {
    const gone = humans(room).filter((m) => !m.online && now - m.seen > LOBBY_AWAY);
    for (const m of gone) {
      remove(room, m.id);
      visible = true;
    }
  }
  const host = memberOf(room, room.hostId);
  if (!host || (!host.online && now - host.seen > HOST_AWAY)) {
    const next = humans(room).find((m) => m.online);
    if (next && next.id !== room.hostId) {
      room.hostId = next.id;
      visible = true;
    }
  }
  return visible;
}

function remove(room, id) {
  if (inGame(room)) room.game.forfeit(id);
  room.members = room.members.filter((m) => m.id !== id);
  if (room.hostId === id) {
    const rest = humans(room);
    room.hostId = (rest.find((m) => m.online) ?? rest[0])?.id ?? null;
  }
}

/** คำสั่งจากผู้เล่น ผิดกติกาจะ throw RuleError และห้องไม่เปลี่ยน */
export function command(room, id, msg, now) {
  const me = memberOf(room, id);
  if (!me) throw new RuleError('คุณไม่ได้อยู่ในห้องนี้แล้ว');
  room.acted = now;
  const hostOnly = () => {
    if (room.hostId !== id) throw new RuleError('เฉพาะหัวห้องเท่านั้น');
  };
  const betweenGames = () => {
    if (inGame(room)) throw new RuleError('รอเกมนี้จบก่อนนะ');
  };

  switch (msg.type) {
    case 'act':
      act(room, id, msg);
      break;
    case 'emote':
      if (!Number.isInteger(msg.e) || !EMOTES[msg.e]) return;
      room.events.push({ t: 'emote', by: id, e: msg.e, only: null });
      break;
    case 'chat': {
      const text = cleanChat(msg.text);
      if (!text) return;
      if (now - (me.spoke ?? 0) < CHAT_GAP) throw new RuleError('พิมพ์เร็วไปนิด รอแป๊บนึง');
      me.spoke = now;
      const past = room.chat ?? [];
      const n = (past.at(-1)?.n ?? 0) + 1;
      room.chat = [...past.slice(1 - CHAT_KEEP), { n, by: id, name: me.name, text }];
      break;
    }
    case 'look': // มีผลกับหน้าตาในห้องรอทันที ส่วนเกมที่กำลังเล่นอยู่ใช้หน้าเดิมจนจบ
      me.avatar = cleanLook(msg.avatar);
      break;
    case 'leave':
      remove(room, id);
      break;
    case 'ask': // อยากรีเกมแต่ไม่ใช่หัวห้อง: บอกให้ทุกคนรู้
      if (!inGame(room)) return;
      if (now - (me.asked ?? 0) < ASK_GAP) throw new RuleError('ขอไปแล้ว รอหัวห้องแป๊บนึง');
      me.asked = now;
      room.events.push({ t: 'ask', by: id, only: null });
      break;
    case 'start': {
      hostOnly();
      betweenGames();
      const ready = room.members.filter((m) => m.online);
      if (ready.length < MIN_PLAYERS) throw new RuleError('ต้องมีอย่างน้อย 2 คน ชวนเพื่อนหรือเพิ่มบอทก่อนนะ');
      const extras = EXTRAS.filter((t) => room.settings[t]);
      const game = new Game(ready.map((m) => m.id), { length: room.settings.length, extras });
      if (room.game) game.stamp = room.game.stamp + 1; // การกดที่ค้างมาจากเกมเก่าต้องไม่มีผลกับเกมใหม่
      room.game = game;
      room.roster = Object.fromEntries(
        ready.map(({ id: pid, name, avatar, bot }) => [pid, { name, avatar, bot }]),
      );
      room.clock.stamp = 0;
      room.bots = { stamp: 0, plan: [], memo: {}, played: {} };
      break;
    }
    case 'lobby': // force = รีเกม ทิ้งเกมที่เล่นค้างอยู่ แล้วไปรอคนครบในห้องรอก่อน
      hostOnly();
      if (!msg.force) betweenGames();
      if (inGame(room)) {
        for (const m of humans(room)) if (!m.online) m.seen = now; // คนที่หลุดอยู่ได้เวลากลับมานั่งที่เดิม
        room.events.push({ t: 'reset', by: id, only: null });
      }
      room.game = null;
      break;
    case 'settings':
      hostOnly();
      betweenGames();
      if (Object.hasOwn(LENGTHS, msg.length)) room.settings.length = msg.length;
      if (TURN_SECS.includes(msg.turnSecs)) room.settings.turnSecs = msg.turnSecs;
      for (const t of EXTRAS) if (typeof msg[t] === 'boolean') room.settings[t] = msg[t];
      break;
    case 'bot': {
      hostOnly();
      betweenGames();
      const used = new Set(room.members.map((m) => m.name));
      const names = BOT_NAMES.filter((n) => !used.has(n));
      const name = names[Math.floor(secureRandom() * names.length)] ?? 'บอท';
      addMember(room, { name, bot: true }, now);
      break;
    }
    case 'kick':
      hostOnly();
      betweenGames();
      if (msg.id !== id) remove(room, msg.id);
      break;
    default:
      throw new RuleError('ไม่รู้จักคำสั่งนี้');
  }
  settle(room, now);
}

function act(room, id, msg) {
  const { game } = room;
  if (!inGame(room)) throw new RuleError('เกมยังไม่เริ่ม');
  // แมวเปียกกดได้ทุกจังหวะ มีผลตอนเปลี่ยนตา จึงไม่ต้องเช็กว่าเกมเดินไปถึงไหน
  if (msg.a === 'prank') return game.prank(id, msg.target ?? null);
  // กดสองครั้งติดกัน หรือกดพร้อมเพื่อน: สิ่งที่เห็นบนจอเก่าไปแล้ว ไม่ควรมีผล
  if (msg.stamp !== game.stamp) {
    throw new RuleError(msg.a === 'nope' ? 'ช้าไปนิด มีคนกดไปก่อนแล้ว' : 'เกมเดินไปแล้ว ลองดูใหม่อีกที');
  }
  switch (msg.a) {
    case 'draw':
      return game.draw(id);
    case 'play':
      if (msg.card === 'dryer' && !msg.set && (msg.n ?? 1) === 1 && !memberOf(room, msg.target)?.online) throw new RuleError('เพื่อนคนนี้ไม่ได้อยู่หน้าจอ');
      return game.play(id, msg);
    case 'nope':
      return game.nope(id);
    case 'give':
      return game.give(id, msg.card);
    case 'hide':
      return game.hide(id, msg.pos);
    case 'rob':
      return game.rob(id, msg.i);
    case 'arrange':
      return game.arrange(id, msg.order);
    default:
      throw new RuleError('ไม่รู้จักคำสั่งนี้');
  }
}

/** เวลาที่ห้องนี้ต้องเดินต่อเอง (null = ไม่มีอะไรต้องรอ) */
export function wakeAt(room) {
  if (!inGame(room)) return null;
  return Math.min(room.clock.deadline, ...room.bots.plan.map((p) => p.at));
}

/** เดินเกมต่อเมื่อถึงเวลา คืนค่า true ถ้ามีอะไรเปลี่ยน */
export function step(room, now) {
  if (!inGame(room)) return false;
  const { game, bots } = room;
  const due = bots.plan.find((p) => p.at <= now);
  if (due) {
    bots.plan = bots.plan.filter((p) => p !== due);
    try {
      runBot(room, due);
    } catch (err) {
      if (!(err instanceof RuleError)) throw err;
      // บอทเลือกพลาด: ปล่อยให้หมดเวลาแล้วเกมเดินต่อเอง
    }
  } else if (now >= room.clock.deadline) {
    game.tick();
  } else return false;
  settle(room, now);
  return true;
}

function runBot(room, { id, nope, prank }) {
  const { game, bots } = room;
  if (nope) return game.nope(id);
  if (prank) return game.prank(id, prankTarget(game.view(id), secureRandom));
  if (game.actor() !== id) return;
  const wet = game.out.filter((p) => memberOf(room, p)?.online); // คนที่เป่าขนให้กลับมาได้
  const mv = decide({ ...game.view(id), wet }, id, bots.memo[id], bots.played[id] ?? 0, secureRandom);
  bots.played[id] = mv.a === 'play' ? (bots.played[id] ?? 0) + 1 : 0;
  act(room, id, { ...mv, stamp: game.stamp });
}

/** หลังเกมเปลี่ยน: เก็บเหตุการณ์ ตั้งเวลาใหม่ และวางแผนให้บอท */
function settle(room, now) {
  const { game, clock, bots } = room;
  if (!game) return;
  for (const ev of game.drainEvents()) {
    room.events.push(ev);
    if ((ev.t === 'peek' || ev.t === 'arrange') && room.roster[ev.by]?.bot) {
      bots.memo[ev.by] = { rev: game.deckRev, top: ev.only[ev.by].cards[0] };
    }
    if (ev.t === 'win') {
      const champ = memberOf(room, ev.by);
      if (champ) champ.wins++;
    }
  }
  if (game.phase === 'over') {
    room.acted = now;
    bots.plan = [];
    return;
  }
  if (clock.stamp !== game.stamp) {
    const actor = memberOf(room, game.actor());
    let total = SHOW_MS[game.show?.kind] ?? PHASE_MS[game.phase] ?? room.settings.turnSecs * SEC;
    if (actor && !actor.bot && !actor.online) total = Math.min(total, OFFLINE_ACTOR_MS);
    Object.assign(clock, { stamp: game.stamp, total, deadline: now + total });
  }
  if (bots.stamp !== game.stamp) {
    bots.stamp = game.stamp;
    bots.plan = planBots(room, now);
  }
}

function planBots(room, now) {
  const { game, roster } = room;
  const wait = (min, spread) => now + min + secureRandom() * spread;
  if (game.phase === 'pending') {
    return game.alive
      .filter((id) => roster[id]?.bot && wantsNope(game.view(id), id, secureRandom))
      .map((id) => ({ id, nope: true, at: wait(1000, 1800) }));
  }
  const actor = game.actor();
  const plan = actor && roster[actor]?.bot ? [{ id: actor, at: wait(1100, 1100) }] : [];
  if (game.phase === 'play') {
    const wet = game.out.filter((id) => roster[id]?.bot && game.prankState(id) === 'ready');
    for (const id of wet) if (secureRandom() < BOT_PRANK) plan.push({ id, prank: true, at: wait(300, 700) });
  }
  return plan;
}

/**
 * ข้อความสถานะทั้งหมดที่ส่งให้ผู้เล่นคนหนึ่ง ไม่มี token หรือไพ่คนอื่นหลุดไป
 * heard = เลขข้อความแชทล่าสุดที่สายนี้ได้ไปแล้ว จะได้ไม่ต้องส่งประวัติซ้ำทุกครั้ง
 */
export function viewFor(room, id, now, heard = 0, seen = null) {
  const { game } = room;
  // seen = เวอร์ชันล่าสุดที่คนนี้เห็น ถ้าข้ามมาหลายเวอร์ชัน ส่งเหตุการณ์ที่พลาดไปด้วย
  const missed = seen === null ? [] : (room.past ?? []).filter((e) => e.v > seen).flatMap((e) => e.events);
  return {
    type: 'state',
    you: id,
    code: room.code,
    host: room.hostId,
    settings: room.settings,
    members: room.members.map((m) => ({
      id: m.id, name: m.name, avatar: m.avatar, bot: m.bot, online: m.online, wins: m.wins,
    })),
    roster: game ? room.roster : {},
    game: game && game.view(id),
    left: game ? Math.max(0, room.clock.deadline - now) : 0,
    total: room.clock.total,
    chat: (room.chat ?? []).filter((c) => c.n > heard),
    events: [...missed, ...room.events].map(({ only, ...ev }) => ({ ...ev, ...only?.[id] })),
  };
}
