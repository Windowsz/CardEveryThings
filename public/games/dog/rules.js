// เกมระวังหมาดุในสายตาของห้อง หน้าตาของไฟล์นี้ต้องเหมือนกันทุกเกม ดูคำอธิบายใน shared/games.js
import { LENGTHS, RuleError, secureRandom } from '../../shared/common.js';
import { decide } from './bots.js';
import { fits } from './cards.js';
import { BARK_GRACE, Game, MAX_PLAYERS, MIN_PLAYERS } from './engine.js';

const isBot = (room, id) => room.roster[id]?.bot;
const FORGET = 0.2; // โอกาสที่บอทลืมเห่า
const NOTICE = 0.5; // โอกาสที่จะมีบอทสักตัวจับได้ว่าเพื่อนลืมเห่า
// บอทคิดนานแค่ไหน [เร็วสุด, ช้ากว่านั้นได้อีก] บอทน้อยตัวเล่นช้าลงให้ตามทัน บอทเต็มโต๊ะเร็วขึ้นจะได้ไม่ต้องรอนาน
const CALM = [1900, 1500];
const BRISK = [1100, 1100];
const FEW = 4;

export default {
  id: 'dog',
  name: 'ระวังหมาดุ',
  tagline: 'ทิ้งให้หมดมือ เหลือใบเดียวต้องเห่า',
  min: MIN_PLAYERS,
  max: MAX_PLAYERS,

  settings: {
    length: { start: 'normal', ok: (v) => Object.hasOwn(LENGTHS, v) },
    stack: { start: false, ok: (v) => typeof v === 'boolean' },
  },

  canPlay: fits,
  create: (ids, { length, stack }) => new Game(ids, { length, stack }),
  restore: (data) => Game.restore(data),

  act({ game }, id, msg, now) {
    // เห่ากับจับ กดได้ทุกจังหวะ ไม่ต้องเช็กว่าตาเดินไปถึงไหน
    if (msg.a === 'bark') return game.bark(id);
    if (msg.a === 'catch') return game.catch(id, msg.target, now);
    if (msg.stamp !== game.stamp) throw new RuleError('เกมเดินไปแล้ว ลองดูใหม่อีกที');
    switch (msg.a) {
      case 'play':
        return game.play(id, msg, now);
      case 'draw':
        return game.draw(id);
      case 'keep':
        return game.keep(id);
      default:
        throw new RuleError('ไม่รู้จักคำสั่งนี้');
    }
  },

  phaseMs: () => undefined, // ทุกช่วงใช้เวลาต่อเทิร์นที่ห้องตั้งไว้

  /** มีคนเหลือใบเดียว: คิดไว้เลยว่าบอทจะเห่าเมื่อไหร่ และจะมีบอทมาจับไหม */
  note(room, ev, now) {
    if (ev.t !== 'play' || ev.rest !== 1) return;
    const { game, bots } = room;
    const soon = (min, spread) => now + min + secureRandom() * spread;
    const memo = { one: game.one[ev.by] };
    if (isBot(room, ev.by)) memo.bark = secureRandom() < FORGET ? soon(4500, 2500) : soon(600, 1000);
    const hunters = game.alive.filter((id) => id !== ev.by && isBot(room, id));
    if (hunters.length && secureRandom() < NOTICE) {
      memo.hunter = hunters[Math.floor(secureRandom() * hunters.length)];
      memo.catch = soon(BARK_GRACE + 1500, 2500);
    }
    bots.memo[ev.by] = memo;
  },

  plan(room, wait) {
    const { game, bots } = room;
    const actor = game.actor();
    const pace = game.alive.filter((id) => isBot(room, id)).length <= FEW ? CALM : BRISK;
    const plan = isBot(room, actor) ? [{ id: actor, at: wait(...pace) }] : [];
    for (const [id, since] of Object.entries(game.one)) {
      const memo = bots.memo[id];
      if (memo?.one !== since) continue;
      if (memo.bark) plan.push({ id, bark: true, at: memo.bark });
      if (memo.catch) plan.push({ id: memo.hunter, target: id, at: memo.catch });
    }
    return plan;
  },

  runBot(room, { id, bark, target }, now) {
    const { game } = room;
    if (bark) return game.bark(id);
    if (target) return game.catch(id, target, now);
    if (game.actor() !== id) return;
    const mv = decide(game.view(id), secureRandom);
    this.act(room, id, { ...mv, stamp: game.stamp }, now);
  },
};
