// กติกาเกมระวังหมาดุ: วางการ์ดสีหรือเลขตรงกับกอง ใครหมดมือก่อนชนะ เหลือใบเดียวต้องเห่า
// ไม่มีเครือข่าย ไม่มีตัวจับเวลา ใช้ร่วมกันทั้งเซิร์ฟเวอร์และเบราว์เซอร์
import { need, secureRandom, shuffle } from '../../shared/common.js';
import { DECK, fits, isCard, parse, sortHand, SUIT_KEYS } from './cards.js';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 15;
export const BARK_GRACE = 2000; // เพิ่งเหลือใบเดียว มีเวลาเห่าก่อนเพื่อนจับได้
const CAUGHT = 2; // ลืมเห่าแล้วโดนจับ จั่วเพิ่มกี่ใบ

export class Game {
  constructor(ids, { length = 'normal', stack = false, rand = secureRandom } = {}) {
    need(ids.length >= MIN_PLAYERS && ids.length <= MAX_PLAYERS, `ต้องมีผู้เล่น ${MIN_PLAYERS}-${MAX_PLAYERS} คน`);
    this.rand = rand;
    this.events = [];
    this.stack = stack;
    this.order = shuffle([...ids], rand);
    this.alive = [...this.order]; // คนที่ยังอยู่ในเกม
    this.deck = shuffle(Array(Math.ceil(ids.length / 5)).fill(DECK).flat(), rand); // ใบท้ายสุดคือใบบนสุด
    const size = length === 'quick' ? 5 : 7;
    this.hands = Object.fromEntries(this.order.map((id) => [id, this.deck.splice(-size)]));
    // ใบแรกต้องเป็นเลขธรรมดา
    const first = this.deck.findLastIndex((c) => /\d$/.test(c));
    this.discard = this.deck.splice(first, 1);
    this.suit = parse(this.discard[0]).suit; // สีที่ต้องวางต่อ ใบเลือกสีทำให้ไม่ตรงกับใบบนกอง
    this.turn = this.order[0];
    this.dir = 1;
    this.phase = 'play';
    this.stamp = 1; // เปลี่ยนทุกครั้งที่ตาเดิน
    this.owed = 0; // การ์ดบวกที่ทบกันอยู่ รอคนในตานี้
    this.drew = null; // เพิ่งจั่วใบนี้มาและวางได้ รอตัดสินใจ
    this.one = {}; // ใครเหลือใบเดียวแล้วยังไม่เห่า {id: ตั้งแต่เมื่อไหร่}
    this.winner = null;
    this.emit('start', { by: this.turn });
  }

  toJSON() {
    const { rand, events, ...data } = this;
    return data;
  }

  static restore(data, rand = secureRandom) {
    return Object.assign(Object.create(Game.prototype), data, { rand, events: [] });
  }

  /** only = ข้อมูลลับที่เห็นเฉพาะบางคน {playerId: {...}} */
  emit(t, data = {}, only = null) {
    this.events.push({ t, ...data, only });
  }

  drainEvents() {
    return this.events.splice(0);
  }

  get top() {
    return this.discard.at(-1);
  }

  actor() {
    return this.phase === 'play' ? this.turn : null;
  }

  nextOf(from) {
    const { length } = this.order;
    const i = this.order.indexOf(from);
    for (let k = 1; k <= length; k++) {
      const id = this.order[(((i + k * this.dir) % length) + length) % length];
      if (this.alive.includes(id)) return id;
    }
    return null;
  }

  /** จั่วเข้ามือ ถ้ากองหมดเอากองทิ้งมาสับใหม่ เหลือใบบนสุดไว้ */
  take(id, n) {
    const got = [];
    while (got.length < n) {
      if (!this.deck.length) {
        this.deck = shuffle(this.discard.splice(0, this.discard.length - 1), this.rand);
        if (!this.deck.length) break; // การ์ดอยู่ในมือทุกคนหมดแล้ว
        this.emit('shuffle');
      }
      got.push(this.deck.pop());
    }
    this.hands[id].push(...got);
    if (this.hands[id].length !== 1) delete this.one[id];
    return got;
  }

  myTurn(id) {
    need(this.phase === 'play', 'เกมจบแล้ว');
    need(this.turn === id, 'ยังไม่ถึงตาคุณ');
  }

  play(id, { card, suit }, now = 0) {
    this.myTurn(id);
    const hand = this.hands[id];
    need(isCard(card) && hand.includes(card), 'ไม่มีการ์ดใบนี้ในมือ');
    need(!this.drew || this.drew === card, 'จั่วมาแล้ว วางได้เฉพาะใบที่เพิ่งจั่ว');
    need(fits(card, this), this.owed ? 'ต้องวางการ์ดบวกทับเท่านั้น' : 'สีหรือเลขไม่ตรงกับกอง');
    const c = parse(card);
    if (c.wild) need(SUIT_KEYS.includes(suit), 'เลือกสีก่อนนะ');
    hand.splice(hand.indexOf(card), 1);
    this.discard.push(card);
    this.suit = c.wild ? suit : c.suit;
    this.drew = null;
    this.emit('play', { by: id, card, suit: c.wild ? suit : undefined, rest: hand.length });
    if (!hand.length) return this.finish(id);
    if (hand.length === 1) this.one[id] = now;
    else delete this.one[id];

    if (c.face === 'turn') {
      this.dir = -this.dir;
      this.emit('flip');
      if (this.alive.length === 2) return this.go(id); // 2 คน ย้อนทาง = ได้เล่นอีกตา
    }
    const next = this.nextOf(id);
    if (c.face === 'skip') {
      this.emit('skip', { by: id, to: next });
      return this.go(this.nextOf(next));
    }
    if (c.plus) {
      const owed = this.owed + c.plus;
      this.owed = 0;
      if (this.stack && this.hands[next].some((x) => parse(x).plus)) {
        this.owed = owed;
        return this.go(next);
      }
      return this.hit(next, owed);
    }
    this.go(next);
  }

  /** โดนการ์ดบวก: จั่วแล้วอดเล่น */
  hit(id, n) {
    this.owed = 0;
    const cards = this.take(id, n);
    this.emit('hit', { to: id, n: cards.length }, { [id]: { cards } });
    this.go(this.nextOf(id));
  }

  draw(id) {
    this.myTurn(id);
    need(!this.drew, 'จั่วไปแล้ว วางหรือเก็บไว้ก็ได้');
    if (this.owed) return this.hit(id, this.owed);
    const [card] = this.take(id, 1);
    this.emit('draw', { by: id, n: card ? 1 : 0 }, card ? { [id]: { card } } : null);
    if (!card || !fits(card, this)) return this.go(this.nextOf(id));
    this.drew = card;
    this.stamp++;
  }

  /** เก็บใบที่เพิ่งจั่วไว้ ไม่วาง */
  keep(id) {
    this.myTurn(id);
    need(this.drew, 'ต้องวางหรือจั่วก่อน');
    this.emit('keep', { by: id });
    this.go(this.nextOf(id));
  }

  /** เห่า! กดได้ตลอดตั้งแต่เหลือใบเดียว ไม่เกี่ยวกับว่าตาใคร */
  bark(id) {
    need(this.phase === 'play' && id in this.one, 'เห่าได้ตอนเหลือใบเดียว');
    delete this.one[id];
    this.emit('bark', { by: id });
  }

  /** จับได้ว่าเพื่อนลืมเห่า */
  catch(id, target, now = 0) {
    need(this.phase === 'play' && this.alive.includes(id) && id !== target, 'กดไม่ได้ตอนนี้');
    need(target in this.one && now - this.one[target] >= BARK_GRACE, 'ช้าไปนิด เขาเห่าไปแล้ว');
    const cards = this.take(target, CAUGHT);
    delete this.one[target];
    this.emit('caught', { by: id, to: target, n: cards.length }, { [target]: { cards } });
  }

  go(id) {
    this.turn = id;
    this.drew = null;
    this.stamp++;
  }

  /** หมดเวลา: จั่วให้ 1 ใบแล้วผ่านตา */
  tick() {
    const id = this.turn;
    this.emit('timeup', { by: id });
    if (!this.drew) this.draw(id);
    if (this.phase === 'play' && this.turn === id && this.drew) this.keep(id);
  }

  /** ออกจากเกมกลางคัน การ์ดในมือกลับเข้ากอง */
  forfeit(id) {
    if (this.phase === 'over' || !this.alive.includes(id)) return;
    const next = this.nextOf(id);
    this.alive = this.alive.filter((p) => p !== id);
    this.deck = shuffle([...this.deck, ...this.hands[id]], this.rand);
    this.hands[id] = [];
    delete this.one[id];
    this.emit('left', { by: id });
    if (this.alive.length === 1) return this.finish(this.alive[0]);
    if (this.turn !== id) return;
    this.owed = 0; // การ์ดบวกที่ค้างอยู่ไปกับคนที่ออก
    this.go(next);
  }

  finish(id) {
    this.phase = 'over';
    this.winner = id;
    this.one = {};
    this.drew = null;
    this.owed = 0;
    this.stamp++;
    this.emit('win', { by: id });
  }

  /** ทุกอย่างที่ผู้เล่นคนนี้เห็นได้ */
  view(id, now = 0) {
    const mine = this.turn === id;
    return {
      phase: this.phase,
      stamp: this.stamp,
      turn: this.turn,
      dir: this.dir,
      winner: this.winner,
      players: this.order.map((p) => ({ id: p, alive: this.alive.includes(p), count: this.hands[p].length })),
      hand: sortHand(this.hands[id] ?? []),
      top: this.top,
      suit: this.suit,
      deck: this.deck.length,
      owed: this.owed,
      drew: mine ? this.drew : null,
      // ใครยังไม่เห่า in = อีกกี่มิลลิวินาทีถึงจะจับได้
      quiet: Object.entries(this.one).map(([p, at]) => ({ id: p, in: Math.max(0, at + BARK_GRACE - now) })),
    };
  }
}
