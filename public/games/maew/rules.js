// เกมแมวไม่อาบน้ำในสายตาของห้อง: ตั้งค่าอะไรได้ ผู้เล่นสั่งอะไรได้ แต่ละช่วงกี่วินาที บอททำอะไรเมื่อไหร่
// หน้าตาของไฟล์นี้ต้องเหมือนกันทุกเกม ดูคำอธิบายใน shared/games.js
import { LENGTHS, RuleError, secureRandom } from '../../shared/common.js';
import { decide, prankTarget, wantsNope } from './bots.js';
import { EXTRAS } from './cards.js';
import { Game, MAX_PLAYERS, MIN_PLAYERS } from './engine.js';

const SEC = 1000;
const PHASE_MS = { pending: 4 * SEC, splash: 3.2 * SEC, favor: 25 * SEC, hide: 25 * SEC, sneak: 25 * SEC, arrange: 25 * SEC };
const SHOW_MS = { orange: 3.2 * SEC, laser: 4.6 * SEC, bullseye: 3.2 * SEC, zoom: 2.6 * SEC, parcel: 3.2 * SEC }; // ให้ทันภาพใน table.js
const BOT_PRANK = 0.15; // โอกาสต่อเทิร์นที่บอทเปียกจะลุกมาแกล้ง

const isBot = (room, id) => room.roster[id]?.bot;
const online = (room, id) => room.members.find((m) => m.id === id)?.online;

export default {
  id: 'maew',
  name: 'แมวไม่อาบน้ำ',
  tagline: 'ลุ้นจั่ว ใครเจอขันโดนอาบน้ำ',
  min: MIN_PLAYERS,
  max: MAX_PLAYERS,

  settings: {
    length: { start: 'normal', ok: (v) => Object.hasOwn(LENGTHS, v) },
    ...Object.fromEntries(EXTRAS.map((t) => [t, { start: false, ok: (v) => typeof v === 'boolean' }])),
  },

  create: (ids, settings) => new Game(ids, { length: settings.length, extras: EXTRAS.filter((t) => settings[t]) }),
  restore: (data) => Game.from(data),

  act(room, id, msg) {
    const { game } = room;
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
        if (msg.card === 'dryer' && !msg.set && (msg.n ?? 1) === 1 && !online(room, msg.target)) throw new RuleError('เพื่อนคนนี้ไม่ได้อยู่หน้าจอ');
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
  },

  phaseMs: (game) => SHOW_MS[game.show?.kind] ?? PHASE_MS[game.phase],

  /** บอทจำใบที่ตัวเองส่องไว้ */
  note({ game, bots, roster }, ev) {
    if ((ev.t === 'peek' || ev.t === 'arrange') && roster[ev.by]?.bot) {
      bots.memo[ev.by] = { rev: game.deckRev, top: ev.only[ev.by].cards[0] };
    }
  },

  /** wait(เร็วสุด, ช้ากว่านั้นได้อีก) = เวลาที่บอทจะลงมือ */
  plan(room, wait) {
    const { game } = room;
    if (game.phase === 'pending') {
      return game.alive
        .filter((id) => isBot(room, id) && wantsNope(game.view(id), id, secureRandom))
        .map((id) => ({ id, nope: true, at: wait(1000, 1800) }));
    }
    const actor = game.actor();
    const plan = isBot(room, actor) ? [{ id: actor, at: wait(1100, 1100) }] : [];
    if (game.phase === 'play') {
      const wet = game.out.filter((id) => isBot(room, id) && game.prankState(id) === 'ready');
      for (const id of wet) if (secureRandom() < BOT_PRANK) plan.push({ id, prank: true, at: wait(300, 700) });
    }
    return plan;
  },

  runBot(room, { id, nope, prank }) {
    const { game, bots } = room;
    if (nope) return game.nope(id);
    if (prank) return game.prank(id, prankTarget(game.view(id), secureRandom));
    if (game.actor() !== id) return;
    const wet = game.out.filter((p) => online(room, p)); // คนที่เป่าขนให้กลับมาได้
    const mv = decide({ ...game.view(id), wet }, id, bots.memo[id], bots.played[id] ?? 0, secureRandom);
    bots.played[id] = mv.a === 'play' ? (bots.played[id] ?? 0) + 1 : 0;
    this.act(room, id, { ...mv, stamp: game.stamp });
  },
};
