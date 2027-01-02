// กติกาเกมล้วนๆ ไม่มีเครือข่าย ไม่มีตัวจับเวลา ใช้ร่วมกันทั้งเซิร์ฟเวอร์และเบราว์เซอร์
import { need, RuleError, secureRandom, shuffle } from '../../shared/common.js';
import { CARDS, HAND_TYPES, typesWith } from './cards.js';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 15;

const HAND_SIZE = 7;
const BACK_SIZE = 3; // การ์ดที่ได้ตอนโดนเป่าขนกลับเข้าวง

/** จำนวนการ์ดปลอดภัยสูงสุดในกองจั่ว ยิ่งน้อยเกมยิ่งจบเร็ว */
function safeCap(players, length) {
  return length === 'quick' ? Math.max(6, Math.ceil(players * 1.5)) : Math.max(20, Math.ceil(players * 2.2));
}

/** การ์ดทั้งสำรับที่ใช้แจก ยังไม่รวมหนีทันกับขัน */
function pile(extras, decks) {
  return typesWith(extras).flatMap((type) => Array((CARDS[type].perDeck ?? 0) * decks).fill(type));
}

/**
 * ช่วงของเกม (phase)
 *  play    เจ้าของเทิร์นเลือกเล่นการ์ดหรือจั่ว
 *  pending มีการ์ดเพิ่งถูกเล่น รอว่าจะมีใครเมินไหม
 *  favor   คนโดนอ้อนกำลังเลือกการ์ดให้
 *  sneak   คนเล่นย่องเบากำลังเลือกการ์ดคว่ำจากมือเพื่อน
 *  arrange คนเล่นตาทิพย์กำลังเรียงการ์ดบนกอง
 *  show    การ์ดที่ผลออกแบบสุ่มหรือโดนทั้งวง กำลังโชว์ให้ทุกคนลุ้น จบแล้วค่อยมีผล
 *  splash  เจอขัน กำลังโชว์ให้ทุกคนลุ้น
 *  hide    หนีทัน กำลังเลือกที่ซ่อนขัน
 *  over    จบเกม
 *
 * stamp เพิ่มทุกครั้งที่ต้องเริ่มจับเวลาใหม่ และใช้กันการกดซ้ำหรือกดชนกัน
 *
 * ขันทั้งเกม (ในกอง + ที่ซุกไว้ในมือ + ใบที่กำลังโชว์หรือกำลังหาที่ซ่อน) = จำนวนคนที่ยังแห้ง - 1 เสมอ
 */
export class Game {
  constructor(ids, { length = 'normal', extras = [], rand = secureRandom } = {}) {
    if (ids.length < MIN_PLAYERS || ids.length > MAX_PLAYERS) {
      throw new RuleError(`ต้องมีผู้เล่น ${MIN_PLAYERS}-${MAX_PLAYERS} คน`);
    }
    this.rand = rand;
    this.extras = extras; // การ์ดเสริมที่ห้องนี้เปิดไว้
    this.order = shuffle([...ids], rand);
    this.hands = {};
    this.alive = [...ids];
    this.out = []; // ลำดับคนตกรอบ คนแรกตกก่อน
    this.gone = []; // คนที่ออกจากห้องไปแล้ว เป่าขนให้กลับมาไม่ได้
    this.discard = [];
    this.events = [];
    this.stamp = 1;
    this.phase = 'play';
    this.pending = null;
    this.favor = null;
    this.sneak = null;
    this.show = null; // { kind, by, to, got } การ์ดที่กำลังโชว์
    this.splash = null;
    this.hider = null; // คนที่กำลังหาที่ซ่อนขัน ไม่จำเป็นต้องเป็นเจ้าของเทิร์น
    this.caught = []; // คนที่ได้ขันของเพื่อนมาพร้อมกันหลายคน รอโดนทีละคน [{id, from}]
    this.stay = false; // true = จบเรื่องขันแล้วเจ้าของเทิร์นยังเล่นต่อ ไม่จบเทิร์น
    this.winner = null;

    const n = ids.length;
    const pool = shuffle(pile(extras, Math.ceil(n / 5)), rand);
    for (const id of this.order) {
      this.hands[id] = ['escape', ...pool.splice(0, HAND_SIZE)];
    }
    const spareEscapes = n <= 4 ? 2 : Math.ceil(n / 5);
    this.deck = [
      ...pool.slice(0, safeCap(n, length)),
      ...Array(spareEscapes).fill('escape'),
      ...Array(n - 1).fill('bath'),
    ];
    shuffle(this.deck, rand); // deck[0] คือใบบนสุด

    this.turn = this.order[0];
    this.turnsLeft = 1;
    this.passed = null; // ใครโบ้ยหรือชี้เป้าเทิร์นนี้มาให้
    this.spun = false; // แมวส้มทำให้ต้องจั่วเพิ่มในเทิร์นนี้
    this.sub = null; // เจ้าของเทิร์นเพิ่งโดนเป่าขน กำลังเล่นแทนตาของใคร
    this.spied = {}; // สิ่งที่แต่ละคนส่องไว้ {id: {at, cards, gone, why}} ดู view()
    this.cover = {}; // การ์ดซุกขันที่ใช้เงียบๆ ไปแล้วกี่ใบ {id: n} คนอื่นยังนับเป็นการ์ดในมือ จนกว่าขันจะหลุดมือ
    this.hid = null; // ขันใบล่าสุดที่เพิ่งซ่อน {by, pos} ตราบใดที่ยังรู้แน่ว่าอยู่ตรงไหน
    this.dir = 1; // ทิศที่วงเล่น 1 = ตามลำดับ, -1 = ย้อนทาง
    this.pranks = []; // แมวเปียกที่รอสะบัดน้ำตอนเปลี่ยนตา [{by, target}]
    this.pranked = []; // แมวเปียกที่ใช้สิทธิ์แกล้งไปแล้ว
    this.deckRev = 0; // เปลี่ยนทุกครั้งที่กองจั่วเปลี่ยน ใช้ดูว่าสิ่งที่แอบส่องมายังจริงอยู่ไหม
    this.emit('start', { by: this.turn });
  }

  // เกมทั้งเกมเป็นข้อมูลธรรมดา แปลงเป็น JSON เก็บใน Redis แล้วปลุกกลับมาเล่นต่อได้
  toJSON() {
    const { rand, events, ...data } = this;
    return data;
  }

  static from(data, rand = secureRandom) {
    // ค่าตั้งต้นเผื่อเกมที่เริ่มไว้ก่อนมีการ์ดชุดนี้
    const fresh = {
      dir: 1, pranks: [], pranked: [], spied: {}, hid: null, cover: {}, extras: [], gone: [], sub: null,
      show: null, caught: [], stay: false, spun: false, hider: data.phase === 'hide' ? data.turn : null,
    };
    return Object.assign(Object.create(Game.prototype), fresh, data, { rand, events: [] });
  }

  /** only = ข้อมูลลับที่เห็นเฉพาะบางคน {playerId: {...}} */
  emit(t, data = {}, only = null) {
    this.events.push({ t, ...data, only });
  }

  drainEvents() {
    return this.events.splice(0);
  }

  hand(id) {
    return this.hands[id] ?? [];
  }

  bathsInDeck() {
    return this.deck.filter((c) => c === 'bath').length;
  }

  nextAlive(from) {
    const { length } = this.order;
    const i = this.order.indexOf(from);
    for (let k = 1; k <= length; k++) {
      const id = this.order[(i + k * this.dir + length) % length];
      if (this.alive.includes(id)) return id;
    }
    return null;
  }

  /** คนที่จะได้เล่นต่อจากเทิร์นนี้ คนที่เล่นแทนเพื่อนไม่ทำให้วงข้ามใคร และไม่ได้เล่นติดกันสองตา */
  next() {
    const id = this.nextAlive(this.sub ?? this.turn);
    return this.sub && id === this.turn ? this.nextAlive(id) : id;
  }

  /** คนที่ 2 ถัดจากเจ้าของเทิร์น เป็นเป้าของการ์ดแมวเป้า เหลือกัน 2 คนก็คืออีกคน */
  second() {
    const [first, then = first] = this.circle(this.next()).filter((p) => p !== this.turn);
    return then;
  }

  stashed(id) {
    return this.hand(id).filter((c) => c === 'bath').length;
  }

  take(id, type) {
    const hand = this.hand(id);
    const i = hand.indexOf(type);
    if (i < 0) return false;
    hand.splice(i, 1);
    return true;
  }

  /** จำนวนการ์ดที่คนอื่นเห็น ถ้าซุกขันแล้วการ์ดไม่เพิ่ม เพื่อนจะจับได้ */
  shown(id) {
    return this.hand(id).length + (this.cover[id] ?? 0);
  }

  /** ขันที่ซุกไว้หลุดมือไปแล้ว ไม่ใช่ความลับอีก ทิ้งการ์ดซุกขันที่ใช้ไปให้ทุกคนเห็น */
  uncover() {
    for (const id of Object.keys(this.cover)) {
      while (this.cover[id] > this.stashed(id)) {
        this.cover[id]--;
        this.discard.push('stash');
      }
      if (!this.cover[id]) delete this.cover[id];
    }
  }

  setPhase(phase) {
    this.uncover();
    this.phase = phase;
    this.stamp++;
  }

  /** กองจั่วเปลี่ยนแล้ว สิ่งที่เคยส่องไว้ใช้ไม่ได้ จำเหตุผลไว้บอก (except = คนที่รู้อยู่แล้วว่าเปลี่ยนเป็นอะไร) */
  spoil(why, by, except = null) {
    this.hid = null;
    for (const [id, spy] of Object.entries(this.spied)) if (id !== except) spy.why ??= { t: why, by };
  }

  /** สอดขันเข้ากองแบบสุ่มที่ */
  tuck(n, why, by) {
    if (!n) return;
    for (let i = 0; i < n; i++) this.deck.splice(Math.floor(this.rand() * (this.deck.length + 1)), 0, 'bath');
    this.deckRev++;
    this.spoil(why, by);
  }

  /** ขันที่ซุกไว้ในมือหล่นกลับเข้ากองทั้งหมด */
  spill(id) {
    const n = this.stashed(id);
    if (!n) return;
    this.hands[id] = this.hand(id).filter((c) => c !== 'bath');
    this.uncover();
    this.tuck(n, 'fell', id);
    this.emit('fell', { by: id });
  }

  // ---------- สิ่งที่ผู้เล่นทำได้ ----------

  play(id, { card, n = 1, target = null, want = null, set = null }) {
    need(this.phase === 'play' && this.turn === id, 'ยังไม่ถึงตาคุณ');
    let kind;
    let cards;
    if (set) {
      kind = 'five';
      need(Array.isArray(set) && set.length === 5 && new Set(set).size === 5, 'ต้องเลือกการ์ด 5 แบบที่ไม่ซ้ำกัน');
      need(!set.includes('bath'), 'ขันที่ซุกไว้เล่นไม่ได้');
      need(this.discard.includes(want), 'ไม่มีการ์ดใบนั้นในกองทิ้ง');
      cards = [...set];
    } else {
      need(HAND_TYPES.includes(card), 'ไม่รู้จักการ์ดใบนี้');
      need([1, 2, 3].includes(n), 'เล่นได้ทีละ 1-3 ใบ');
      cards = Array(n).fill(card);
      if (n === 1) {
        need(card !== 'ignore', 'เมินใช้ได้ตอนมีคนเล่นการ์ดเท่านั้น');
        need(card !== 'escape' && card !== 'stash', `${CARDS[card].name}จะถูกใช้เองตอนจั่วเจอขัน`);
        need(!CARDS[card].cat, 'การ์ดแมวต้องใช้ 2 ใบขึ้นไป');
        kind = card;
      } else {
        kind = n === 2 ? 'pair' : 'triple';
      }
    }
    const count = (t) => this.hand(id).filter((c) => c === t).length;
    for (const t of new Set(cards)) {
      need(count(t) >= cards.filter((c) => c === t).length, 'คุณมีการ์ดไม่พอ');
    }
    if (kind === 'triple') need(typesWith(this.extras).includes(want), 'เลือกก่อนว่าอยากได้การ์ดอะไร');
    const aimed = n > 1 ? !set : Boolean(CARDS[kind]?.aim);
    if (kind === 'dryer') {
      need(this.out.includes(target) && !this.gone.includes(target), 'เลือกเพื่อนที่เปียกแล้วและยังอยู่ในห้อง');
    } else if (aimed) {
      need(target !== id && this.alive.includes(target), 'เลือกเพื่อนที่ยังอยู่ในเกม');
      need(kind === 'point' || this.hand(target).length > 0, 'คนนี้ไม่มีการ์ดเหลือแล้ว');
    }
    if (kind === 'parcel') {
      const givers = this.alive.filter((p) => this.hand(p).length > (p === id ? 1 : 0));
      need(givers.length > 1, 'ต้องมีการ์ดในมืออย่างน้อย 2 คนถึงจะแลกกันได้');
    }

    for (const c of cards) {
      this.take(id, c);
      this.discard.push(c);
    }
    this.pending = {
      kind,
      by: id,
      cards,
      target: aimed ? target : kind === 'bullseye' ? this.second() : null,
      want: kind === 'triple' || kind === 'five' ? want : null,
      nopes: 0,
      lastBy: id,
    };
    this.setPhase('pending');
    const { target: to, want: w } = this.pending;
    this.emit('play', { by: id, kind, cards, to, want: w });
  }

  nope(id) {
    need(this.phase === 'pending', 'ไม่มีอะไรให้เมินแล้ว');
    need(this.alive.includes(id), 'คุณตกรอบแล้ว');
    need(this.pending.lastBy !== id, 'เมินการ์ดตัวเองไม่ได้');
    need(this.take(id, 'ignore'), 'คุณไม่มีการ์ดเมิน');
    this.discard.push('ignore');
    this.pending.nopes++;
    this.emit('nope', { by: id, to: this.pending.lastBy, kind: this.pending.kind });
    this.pending.lastBy = id;
    this.setPhase('pending');
  }

  draw(id) {
    need(this.phase === 'play' && this.turn === id, 'ยังไม่ถึงตาคุณ');
    this.drawFrom(id, false);
  }

  drawFrom(id, bottom) {
    const card = bottom ? this.deck.pop() : this.deck.shift();
    this.deckRev++;
    const mine = this.spied[id];
    if (mine && (mine.why || mine.gone >= mine.cards.length)) delete this.spied[id]; // ของเก่า เตือนไปแล้ว
    for (const spy of Object.values(this.spied)) {
      if (!bottom) spy.gone++;
      else if (spy.cards.length - spy.gone > this.deck.length) spy.cards.pop(); // กองเหลือน้อยจนใบล่างสุดคือใบที่เห็น
    }
    if (this.hid) {
      const own = this.hid.pos === (bottom ? this.deck.length : 0);
      if (own) this.hid = null;
      else if (!bottom) this.hid.pos--;
    }
    const kept = card === 'bath' && this.take(id, 'stash');
    if (card === 'bath' && !kept) return this.meetBath(id, { bottom });
    // ซุกขันจากกองต้องเงียบ: ทุกอย่างที่คนอื่นเห็นต้องเหมือนจั่วการ์ดธรรมดา
    if (kept) this.cover[id] = (this.cover[id] ?? 0) + 1;
    this.hand(id).push(card);
    this.emit('draw', { by: id, bottom }, { [id]: kept ? { card, kept, other: this.hid?.by === id } : { card } });
    this.endTurn();
  }

  /** เจอขันต่อหน้าทุกคน จั่วเองหรือไปเอามาจากมือคนที่ซุกไว้ (from) ใช้ซุกขันก่อน แล้วค่อยหนีทัน */
  meetBath(id, { bottom = false, from = null }) {
    const kept = this.take(id, 'stash');
    const saved = kept || this.take(id, 'escape');
    if (saved) this.discard.push(kept ? 'stash' : 'escape');
    this.splash = { by: id, saved, kept, from };
    this.setPhase('splash');
    // คนที่เพิ่งซ่อนขันไปแล้วเจออีก จะได้รู้ว่าเป็นคนละใบ
    const other = !from && this.hid?.by === id;
    this.emit('bath', { by: id, saved, kept, bottom, from }, other ? { [id]: { other } } : null);
  }

  /** pos 0 = บนสุด, deck.length = ล่างสุด */
  hide(id, pos) {
    need(this.phase === 'hide' && this.hider === id, 'ตอนนี้ซ่อนขันไม่ได้');
    need(Number.isInteger(pos) && pos >= 0 && pos <= this.deck.length, 'ตำแหน่งไม่ถูกต้อง');
    this.hider = null;
    this.deck.splice(pos, 0, 'bath');
    this.deckRev++;
    this.spoil('hidden', id, id);
    const spy = this.spied[id];
    if (spy && pos <= spy.cards.length - spy.gone) spy.cards.splice(spy.gone + pos, 0, 'bath');
    this.hid = { by: id, pos };
    this.emit('hidden', { by: id }, { [id]: { pos } });
    this.carryOn();
  }

  give(id, card) {
    need(this.phase === 'favor' && this.favor.target === id, 'ตอนนี้ไม่มีใครขอการ์ดคุณ');
    const { by } = this.favor;
    need(this.take(id, card), 'คุณไม่มีการ์ดใบนี้');
    this.favor = null;
    if (card === 'bath') return this.meetBath(by, { from: id });
    this.hand(by).push(card);
    this.emit('give', { by: id, to: by }, { [id]: { card }, [by]: { card } });
    this.setPhase('play');
  }

  /** หยิบการ์ดคว่ำใบที่ i จากมือเพื่อน (มือถูกสับไว้แล้วตอนเริ่มเลือก ตำแหน่งจึงบอกอะไรไม่ได้) */
  rob(id, i) {
    need(this.phase === 'sneak' && this.sneak.by === id, 'ตอนนี้หยิบการ์ดเพื่อนไม่ได้');
    const { target } = this.sneak;
    need(Number.isInteger(i) && i >= 0 && i < this.shown(target), 'ไม่มีการ์ดใบนั้น');
    this.sneak = null;
    this.setPhase('play');
    const { length } = this.hand(target);
    this.steal(id, target, i < length ? i : Math.floor(this.rand() * length));
  }

  steal(by, to, i) {
    const [card] = this.hand(to).splice(i, 1);
    if (card === 'bath') return this.meetBath(by, { from: to });
    this.hand(by).push(card);
    this.emit('steal', { by, to }, { [by]: { card }, [to]: { card } });
  }

  /** order = ตำแหน่งเดิมของการ์ดบนสุด เรียงตามลำดับใหม่ เช่น [2, 0, 1] */
  arrange(id, order) {
    need(this.phase === 'arrange' && this.turn === id, 'ตอนนี้เรียงการ์ดไม่ได้');
    const top = this.deck.slice(0, 3);
    need(Array.isArray(order) && order.length === top.length && top.every((_, i) => order.includes(i)), 'ลำดับการ์ดไม่ถูกต้อง');
    const cards = order.map((i) => top[i]);
    this.deck.splice(0, top.length, ...cards);
    this.deckRev++;
    this.spoil('arrange', id);
    this.spied[id] = { at: 0, cards: [...cards], gone: 0, why: null };
    this.emit('arrange', { by: id }, { [id]: { cards } });
    this.setPhase('play');
  }

  /** แมวที่เปียกแล้วแกล้งได้ตัวละ 1 ครั้ง: ไม่เลือกใคร = สะบัดใส่กอง, เลือกเพื่อน = ทำการ์ดเขาหล่น */
  prank(id, target = null) {
    need(this.phase !== 'over' && this.out.includes(id), 'ต้องเปียกก่อนถึงจะแกล้งได้');
    need(!this.pranked.includes(id), 'คุณแกล้งไปแล้ว');
    need(target === null || (this.alive.includes(target) && this.hand(target).length > 0), 'เลือกเพื่อนที่ยังมีการ์ดอยู่');
    this.pranked.push(id);
    this.pranks.push({ by: id, target });
  }

  /** ตาละ 1 ตัว คนที่กำลังเล่นอยู่จะได้ไม่โดนขัดกลางคัน และท้ายเกมไม่โดนรุม */
  runPrank() {
    while (this.pranks.length) {
      const { by, target } = this.pranks.shift();
      if (target === null) {
        shuffle(this.deck, this.rand);
        this.deckRev++;
        this.spoil('prank', by);
        this.emit('prank', { by });
        return;
      }
      const hand = this.hand(target);
      if (hand.length) {
        const [card] = hand.splice(Math.floor(this.rand() * hand.length), 1);
        if (card === 'bath') this.tuck(1, 'fell', target);
        else this.discard.push(card);
        this.uncover();
        this.emit('prank', { by, to: target, card });
        return;
      }
      // เป้าหมายตกรอบหรือหมดมือไปก่อน คืนสิทธิ์ให้
      this.pranked = this.pranked.filter((p) => p !== by);
      this.emit('missed', { by, to: target });
    }
  }

  /** ออกจากเกมกลางคัน: การ์ดหายไป และเอาขันออก 1 ใบให้จำนวนยังพอดีคน */
  forfeit(id) {
    if (!this.gone.includes(id)) this.gone.push(id);
    if (this.phase === 'over' || !this.alive.includes(id)) return;
    this.emit('left', { by: id });
    const holder = this.splash?.by ?? this.hider; // ใครถือขันอยู่ตอนนี้
    this.knockOut(id);
    if (this.phase === 'over') return;

    const held = holder && holder !== id ? 1 : 0;
    const hidden = () => this.alive.reduce((sum, p) => sum + this.stashed(p), 0);
    while (this.bathsInDeck() + hidden() + held > this.alive.length - 1) {
      if (!this.bathsInDeck()) { // เหลือแต่ใบที่ซุกไว้
        this.take(this.alive.find((p) => this.stashed(p)), 'bath');
        this.uncover();
        continue;
      }
      this.deck.splice(this.deck.indexOf('bath'), 1);
      this.deckRev++;
      for (const spy of Object.values(this.spied)) if (spy.cards.includes('bath', spy.gone)) spy.why ??= { t: 'left', by: id };
    }
    if (held) return; // รอคนที่ถือขันอยู่ให้จบก่อน แล้วเกมจะเดินต่อเอง
    this.refill();
    if (holder === id) {
      this.splash = this.hider = null;
      this.carryOn();
    } else if (this.turn === id) {
      this.pending = this.favor = this.sneak = this.show = null;
      this.startTurn(this.next());
    } else if ((this.favor ?? this.sneak)?.target === id) {
      this.favor = this.sneak = null;
      this.setPhase('play');
    } else if (this.phase === 'arrange') {
      this.setPhase('arrange'); // ขันอาจเพิ่งหายไปจาก 3 ใบบนสุด ให้ดูใหม่อีกที
    }
  }

  // ---------- หมดเวลา ----------

  /** เรียกเมื่อเวลาของช่วงนั้นหมด เกมจะเดินต่อเองเสมอ */
  tick() {
    const roll = (n) => Math.floor(this.rand() * n);
    switch (this.phase) {
      case 'pending':
        return this.resolve();
      case 'show':
        return this.settleShow();
      case 'splash':
        return this.settleSplash();
      case 'play':
        this.emit('timeup', { by: this.turn });
        return this.draw(this.turn);
      case 'favor':
        return this.give(this.favor.target, this.hand(this.favor.target)[roll(this.hand(this.favor.target).length)]);
      case 'sneak':
        return this.rob(this.sneak.by, roll(this.hand(this.sneak.target).length));
      case 'arrange':
        return this.arrange(this.turn, this.deck.slice(0, 3).map((_, i) => i));
      case 'hide':
        return this.hide(this.hider, roll(this.deck.length + 1));
    }
  }

  resolve() {
    const p = this.pending;
    this.pending = null;
    this.setPhase('play');
    if (p.nopes % 2 === 1) {
      this.emit('cancelled', { by: p.by, kind: p.kind });
      return;
    }
    switch (p.kind) {
      case 'sleep':
        this.emit('sleep', { by: p.by });
        this.endTurn();
        break;
      case 'reverse':
        this.dir = -this.dir;
        this.emit('reverse', { by: p.by });
        this.endTurn();
        break;
      case 'pass':
      case 'point': {
        const turns = this.passed ? this.turnsLeft + 2 : 2;
        // เป้าหมายอาจเพิ่งออกจากเกมไประหว่างรอเมิน
        const to = this.alive.includes(p.target) ? p.target : this.next();
        this.emit('pass', { by: p.by, to, turns, kind: p.kind });
        this.startTurn(to, turns, p.by);
        break;
      }
      case 'dryer':
        this.revive(p.by, p.target);
        break;
      case 'peek':
        this.peek(p.by);
        break;
      case 'orange':
      case 'laser':
      case 'zoom':
      case 'parcel':
        this.startShow(p.kind, p.by);
        break;
      case 'bullseye': // เป้าหมายอาจเพิ่งออกจากเกมไประหว่างรอเมิน
        this.startShow(p.kind, p.by, this.alive.includes(p.target) ? p.target : this.second());
        break;
      case 'arrange':
        this.setPhase('arrange');
        break;
      case 'bottom':
        this.drawFrom(p.by, true);
        break;
      case 'scratch':
        shuffle(this.deck, this.rand);
        this.deckRev++;
        this.spoil('scratch', p.by);
        this.emit('scratch', { by: p.by });
        break;
      case 'beg':
        if (this.hand(p.target).length) {
          this.favor = { by: p.by, target: p.target };
          this.setPhase('favor');
          this.emit('beg', { by: p.by, to: p.target });
        } else this.emit('miss', { by: p.by, to: p.target });
        break;
      case 'sneak':
        if (this.hand(p.target).length) {
          shuffle(this.hand(p.target), this.rand);
          this.sneak = { by: p.by, target: p.target };
          this.setPhase('sneak');
        } else this.emit('miss', { by: p.by, to: p.target });
        break;
      case 'trade':
        if (this.hand(p.target).length) {
          [this.hands[p.by], this.hands[p.target]] = [this.hand(p.target), this.hand(p.by)];
          [this.cover[p.by], this.cover[p.target]] = [this.cover[p.target] ?? 0, this.cover[p.by] ?? 0];
          this.uncover();
          this.emit('trade', { by: p.by, to: p.target }, this.stashed(p.target) ? { [p.target]: { bath: true } } : null);
          if (this.take(p.by, 'bath')) { // ได้ขันที่เพื่อนซุกไว้มาด้วย โดนทีเดียวพอ ถ้ามีอีกให้หล่นเข้ากอง
            this.spill(p.by);
            this.meetBath(p.by, { from: p.target });
          }
        } else this.emit('miss', { by: p.by, to: p.target });
        break;
      case 'pair': {
        const { length } = this.hand(p.target);
        if (length) this.steal(p.by, p.target, Math.floor(this.rand() * length));
        else this.emit('miss', { by: p.by, to: p.target });
        break;
      }
      case 'triple':
        if (this.take(p.target, p.want)) {
          this.hand(p.by).push(p.want);
          this.emit('steal', { by: p.by, to: p.target, card: p.want });
        } else this.emit('miss', { by: p.by, to: p.target, card: p.want });
        break;
      case 'five':
        this.discard.splice(this.discard.lastIndexOf(p.want), 1);
        this.hand(p.by).push(p.want);
        this.emit('pick', { by: p.by, card: p.want });
        break;
    }
  }

  peek(id) {
    this.spied[id] = { at: this.stamp, cards: this.deck.slice(0, 3), gone: 0, why: null };
    this.emit('peek', { by: id }, { [id]: { cards: this.deck.slice(0, 3) } });
  }

  // ---------- การ์ดที่ต้องโชว์ก่อนมีผล ----------

  /** คนที่ยังแห้ง ไล่จาก id ไปตามทิศที่วงเล่น */
  circle(id) {
    const { length } = this.order;
    const i = this.order.indexOf(id);
    return this.order.map((_, k) => this.order[(i + k * this.dir + length) % length]).filter((p) => this.alive.includes(p));
  }

  /** สุ่มผลไว้เลย ภาพบนจอทุกเครื่องจะได้จบตรงกัน */
  startShow(kind, by, to = null) {
    const pick = (list) => list[Math.floor(this.rand() * list.length)];
    const show = { kind, by, to, got: null };
    if (kind === 'laser') show.to = pick(this.alive);
    if (kind === 'orange') {
      const marks = this.alive.filter((p) => p !== by && this.hand(p).length);
      show.got = pick(marks.length ? ['peek', 'steal', 'sleep', 'more'] : ['peek', 'sleep', 'more']);
      if (show.got === 'steal') show.to = pick(marks);
    }
    this.show = show;
    this.setPhase('show');
    this.emit('show', { ...show });
  }

  settleShow() {
    const { kind, by, to, got } = this.show;
    this.show = null;
    this.setPhase('play');
    if (kind === 'laser' || kind === 'bullseye') {
      if (this.alive.includes(to)) {
        this.emit(kind, { by, to });
        this.drawFrom(to, false);
      } else this.endTurn(); // คนที่โดนชี้เพิ่งออกจากห้องไป
    } else if (kind === 'orange') this.pounce(by, got, to);
    else if (kind === 'zoom') this.passHands(by);
    else this.unbox(by);
  }

  /** แมวส้มทำอะไรให้ */
  pounce(by, got, to) {
    this.emit('orange', { by, got });
    if (got === 'peek') this.peek(by);
    else if (got === 'sleep') this.endTurn();
    else if (got === 'more') {
      this.turnsLeft++;
      this.spun = true;
    } else if (this.hand(to).length) this.steal(by, to, Math.floor(this.rand() * this.hand(to).length));
    else this.emit('miss', { by, to });
  }

  /** ทุกคนส่งการ์ดทั้งมือให้คนถัดไป */
  passHands(by) {
    const ring = this.circle(by);
    const hands = ring.map((p) => this.hand(p));
    const cover = ring.map((p) => this.cover[p] ?? 0);
    const only = {};
    ring.forEach((p, i) => {
      const from = (i || ring.length) - 1;
      this.hands[p] = hands[from];
      this.cover[p] = cover[from];
      only[p] = { from: ring[from] };
    });
    this.emit('zoom', { by }, only);
    for (const id of ring) {
      const spare = this.stashed(id) - 1;
      if (spare < 0) continue;
      this.caught.push({ id, from: only[id].from });
      if (!spare) continue;
      for (let i = 0; i < spare; i++) this.take(id, 'bath'); // โดนทีเดียวพอ ที่เหลือหล่นเข้ากอง
      this.tuck(spare, 'fell', id);
      this.emit('fell', { by: id });
    }
    this.stay = true;
    this.carryOn();
  }

  /** หยิบการ์ดจากมือทุกคนคนละใบ แล้วแจกคืนโดยไม่มีใครได้ใบเดิมของตัวเอง */
  unbox(by) {
    const givers = shuffle(this.alive.filter((p) => this.hand(p).length), this.rand);
    const only = {};
    if (givers.length > 1) {
      const cards = givers.map((p) => this.hand(p).splice(Math.floor(this.rand() * this.hand(p).length), 1)[0]);
      givers.forEach((p, i) => {
        const from = (i || givers.length) - 1;
        this.hand(p).push(cards[from]);
        only[p] = { card: cards[from], gave: cards[i] };
        if (cards[from] === 'bath') this.caught.push({ id: p, from: givers[from] });
      });
    }
    this.emit('parcel', { by, n: Object.keys(only).length }, only);
    this.stay = true;
    this.carryOn();
  }

  /** เป่าขนเพื่อนที่เปียกให้กลับมาเล่นตานี้แทน แล้ววงเล่นต่อจากคนที่เป่า */
  revive(by, to) {
    if (this.gone.includes(to)) { // เพิ่งออกจากห้องไประหว่างรอเมิน
      this.discard.splice(this.discard.lastIndexOf('dryer'), 1);
      this.hand(by).push('dryer');
      this.emit('fizzle', { by, to });
      return;
    }
    this.out = this.out.filter((p) => p !== to);
    this.alive.push(to);
    // เปียกอีกเมื่อไหร่ก็แกล้งเพื่อนได้ใหม่ ของที่สั่งค้างไว้ยกเลิก
    this.pranks = this.pranks.filter((p) => p.by !== to);
    this.pranked = this.pranked.filter((p) => p !== to);
    this.hands[to] = shuffle(pile(this.extras, 1).filter((c) => c !== 'dryer'), this.rand).slice(0, BACK_SIZE);
    this.tuck(1, 'dryer', by);
    this.emit('revive', { by, to });
    this.startTurn(to, 1, null, this.sub ?? by);
  }

  settleSplash() {
    const { by, saved, kept } = this.splash;
    this.splash = null;
    if (kept) {
      this.hand(by).push('bath');
      this.emit('stashed', { by });
      this.carryOn();
      return;
    }
    if (saved) {
      this.hider = by;
      this.setPhase('hide');
      return;
    }
    this.emit('out', { by });
    this.knockOut(by);
    if (this.phase !== 'over') this.carryOn();
  }

  /** จบเรื่องขัน 1 ใบแล้ว เดินเกมต่อจากที่ค้างไว้ */
  carryOn() {
    if (!this.stay) return this.endTurn();
    while (this.caught.length) {
      const { id, from } = this.caught.shift();
      if (this.take(id, 'bath')) return this.meetBath(id, { from });
    }
    this.stay = false;
    if (!this.alive.includes(this.turn)) return this.startTurn(this.next());
    this.setPhase('play');
    this.refill();
  }

  knockOut(id) {
    this.alive = this.alive.filter((p) => p !== id);
    if (this.alive.length > 1) this.spill(id);
    this.hands[id] = [];
    delete this.cover[id];
    delete this.spied[id];
    this.out.push(id);
    if (this.alive.length === 1) {
      [this.winner] = this.alive;
      this.pending = this.favor = this.sneak = this.show = this.splash = this.hider = null;
      this.caught = [];
      this.setPhase('over');
      this.emit('win', { by: this.winner });
    }
  }

  endTurn() {
    if (this.turnsLeft > 1 && this.alive.includes(this.turn)) {
      this.turnsLeft--;
      this.setPhase('play');
      this.refill();
    } else {
      this.startTurn(this.next());
    }
  }

  startTurn(id, turns = 1, passed = null, sub = null) {
    this.turn = id;
    this.turnsLeft = turns;
    this.passed = passed;
    this.spun = false;
    this.sub = sub;
    this.setPhase('play');
    this.refill();
    this.runPrank();
  }

  /** ในกองต้องมีขันเสมอ ไม่งั้นเกมไม่จบ: ถ้าไปอยู่ในมือหมด ให้หล่นกลับเข้ากอง */
  refill() {
    if (!this.bathsInDeck()) for (const id of this.alive) this.spill(id);
  }

  // ---------- มุมมองของผู้เล่นแต่ละคน ----------

  /** ใครต้องตัดสินใจอยู่ตอนนี้ (null = ไม่ต้องรอใครคนเดียว) */
  actor() {
    if (this.phase === 'favor') return this.favor.target;
    if (this.phase === 'hide') return this.hider;
    if (['pending', 'show', 'splash', 'over'].includes(this.phase)) return null;
    return this.turn;
  }

  /** สิทธิ์แกล้งของแมวเปียก: ready, queued, used (null = ยังไม่เปียก) */
  prankState(id) {
    if (this.phase === 'over' || !this.out.includes(id)) return null;
    if (this.pranks.some((p) => p.by === id)) return 'queued';
    return this.pranked.includes(id) ? 'used' : 'ready';
  }

  /** เห็นเฉพาะไพ่ตัวเอง ไพ่คนอื่นและลำดับในกองจั่วไม่ถูกส่งออกไปเด็ดขาด */
  view(id) {
    return {
      phase: this.phase,
      stamp: this.stamp,
      deckRev: this.deckRev,
      turn: this.turn,
      turnsLeft: this.turnsLeft,
      passed: this.passed,
      spun: this.spun,
      sub: this.sub,
      hider: this.hider,
      stay: this.stay,
      show: this.show && { ...this.show },
      next: this.phase === 'over' ? null : this.next(),
      second: this.phase === 'over' ? null : this.second(),
      extras: this.extras,
      // at = เลขประจำการส่องครั้งนั้น (0 = เรียงเอง), gone = ถูกจั่วไปแล้วกี่ใบ, why = ทำไมใช้ไม่ได้แล้ว
      spy: this.spied[id] ? { ...this.spied[id] } : null,
      dir: this.dir,
      prank: this.prankState(id),
      players: this.order.map((p) => ({ id: p, alive: this.alive.includes(p), count: p === id ? this.hand(p).length : this.shown(p) })),
      hand: [...this.hand(id)].sort((a, b) => HAND_TYPES.indexOf(a) - HAND_TYPES.indexOf(b)),
      deck: this.deck.length,
      baths: this.bathsInDeck(), // เบาะแสเดียวว่ามีคนซุก: ลดลงโดยไม่มีใครเจอขัน
      discard: [...this.discard],
      pending: this.pending && { ...this.pending },
      favor: this.favor && { ...this.favor },
      sneak: this.sneak && { ...this.sneak },
      top: this.phase === 'arrange' && this.turn === id ? this.deck.slice(0, 3) : null,
      splash: this.splash && { ...this.splash },
      winner: this.winner,
      out: [...this.out],
    };
  }
}
