import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decide } from '../public/games/dog/bots.js';
import { DECK, fits, parse, SUIT_KEYS } from '../public/games/dog/cards.js';
import { BARK_GRACE, Game } from '../public/games/dog/engine.js';
import { RuleError } from '../public/shared/common.js';
import { seeded } from './helpers/seeded.js';

const IDS = ['a', 'b', 'c', 'd'];

/** จัดเกมให้อยู่ในสถานการณ์ที่อยากเทสต์ a เล่นก่อน */
function table(n, { hands, top = 'r-5', suit, deck, ...opts }) {
  const ids = IDS.slice(0, n);
  const g = new Game(ids, { rand: seeded(1), ...opts });
  Object.assign(g, { order: ids, alive: [...ids], turn: 'a', discard: [top], suit: suit ?? parse(top).suit });
  ids.forEach((id, i) => (g.hands[id] = [...(hands[i] ?? ['y-1', 'y-2', 'y-3'])]));
  if (deck) g.deck = [...deck];
  g.drainEvents();
  return g;
}
const types = (g) => g.drainEvents().map((e) => e.t);
const size = (g) => g.deck.length + g.discard.length + Object.values(g.hands).flat().length;

test('สำรับ 108 ใบ แจกคนละ 7 ใบ (เร็ว 5 ใบ) ใบแรกเป็นเลข', () => {
  assert.equal(DECK.length, 108);
  for (const [n, decks] of [[2, 1], [5, 1], [6, 2], [15, 3]]) {
    const g = new Game(Array.from({ length: n }, (_, i) => `p${i}`), { rand: seeded(n) });
    assert.equal(size(g), 108 * decks);
    assert.ok(g.order.every((id) => g.hands[id].length === 7));
    assert.match(g.top, /^[rygb]-\d$/);
    assert.equal(g.suit, g.top[0]);
  }
  assert.equal(new Game(IDS, { length: 'quick', rand: seeded(3) }).hands.a.length, 5);
  assert.throws(() => new Game(['a']), RuleError);
});

test('วางได้เมื่อสีตรง เลขตรง หรือเป็นใบเลือกสี', () => {
  const on = { top: 'r-5', suit: 'r', owed: 0 };
  for (const c of ['r-1', 'b-5', 'r-skip', 'w-sniff', 'w-pack']) assert.ok(fits(c, on), c);
  for (const c of ['b-1', 'y-skip', 'g-two']) assert.ok(!fits(c, on), c);
  assert.ok(fits('b-skip', { top: 'y-skip', suit: 'y', owed: 0 }));
  // ใบเลือกสีอยู่บนกอง: ยึดสีที่เลือก
  assert.ok(fits('g-3', { top: 'w-sniff', suit: 'g', owed: 0 }));
  assert.ok(!fits('r-3', { top: 'w-sniff', suit: 'g', owed: 0 }));

  const g = table(3, { hands: [['b-1', 'r-2', 'y-9']] });
  assert.throws(() => g.play('a', { card: 'b-1' }), /ไม่ตรง/);
  assert.throws(() => g.play('a', { card: 'g-5' }), /ไม่มีการ์ดใบนี้/);
  assert.throws(() => g.play('a', { card: '__proto__' }), RuleError);
  assert.throws(() => g.play('b', { card: 'y-1' }), /ยังไม่ถึงตา/);
  g.play('a', { card: 'r-2' });
  assert.equal(g.turn, 'b');
});

test('คอย งับหาง และเล่นกัน 2 คน', () => {
  let g = table(4, { hands: [['r-skip', 'r-1', 'r-2']] });
  g.play('a', { card: 'r-skip' });
  assert.equal(g.turn, 'c');

  g = table(4, { hands: [['r-turn', 'r-1', 'r-2'], ['r-1', 'r-2']] });
  g.play('a', { card: 'r-turn' });
  assert.equal(g.turn, 'd');
  assert.equal(g.dir, -1);

  for (const card of ['r-turn', 'r-skip', 'r-two']) {
    g = table(2, { hands: [[card, 'r-1', 'r-2']] });
    g.play('a', { card });
    assert.equal(g.turn, 'a', `2 คน ${card} ได้เล่นอีกตา`);
  }
});

test('การ์ดบวก: คนถัดไปจั่วแล้วอดเล่น คนอื่นไม่เห็นว่าได้ใบอะไร', () => {
  const g = table(3, { hands: [['r-two', 'r-1', 'r-2'], ['b-two', 'y-1']] });
  g.play('a', { card: 'r-two' });
  assert.equal(g.hands.b.length, 4);
  assert.equal(g.turn, 'c', 'ไม่ได้เปิดบวกซ้อน มีการ์ดบวกก็ต้องจั่ว');
  const hit = g.drainEvents().find((e) => e.t === 'hit');
  assert.equal(hit.n, 2);
  assert.deepEqual(Object.keys(hit.only), ['b']);

  const w = table(3, { hands: [['w-pack', 'r-1', 'r-2']] });
  assert.throws(() => w.play('a', { card: 'w-pack' }), /เลือกสี/);
  assert.throws(() => w.play('a', { card: 'w-pack', suit: 'w' }), /เลือกสี/);
  w.play('a', { card: 'w-pack', suit: 'g' });
  assert.equal(w.hands.b.length, 7);
  assert.equal(w.suit, 'g');
  assert.equal(w.turn, 'c');
});

test('บวกซ้อนกันได้ เมื่อห้องเปิดไว้', () => {
  const g = table(3, { stack: true, hands: [['r-two', 'r-1', 'r-2'], ['w-pack', 'r-9', 'y-1'], ['r-1', 'r-2', 'r-3']] });
  g.play('a', { card: 'r-two' });
  assert.equal(g.turn, 'b');
  assert.equal(g.owed, 2);
  assert.throws(() => g.play('b', { card: 'r-9' }), /การ์ดบวก/);
  g.play('b', { card: 'w-pack', suit: 'y' });
  // c ไม่มีการ์ดบวก จั่วรวด 6 ใบ แล้วข้ามไป a
  assert.equal(g.hands.c.length, 9);
  assert.equal(g.owed, 0);
  assert.equal(g.turn, 'a');

  const take = table(2, { stack: true, hands: [['r-two', 'r-1', 'r-2'], ['b-two', 'y-1']] });
  take.play('a', { card: 'r-two' });
  take.draw('b'); // มีการ์ดบวกแต่ยอมจั่ว
  assert.equal(take.hands.b.length, 4);
  assert.equal(take.turn, 'a');
});

test('จั่วแล้ววางได้: วางเลยหรือเก็บไว้ก็ได้ แต่วางใบอื่นไม่ได้', () => {
  const make = () => table(2, { hands: [['r-1', 'b-9', 'b-8']], deck: ['y-1', 'y-2', 'r-7'] });
  const g = make();
  g.draw('a');
  assert.equal(g.view('a').drew, 'r-7');
  assert.equal(g.view('b').drew, null);
  assert.throws(() => g.play('a', { card: 'r-1' }), /เพิ่งจั่ว/);
  assert.throws(() => g.draw('a'), /จั่วไปแล้ว/);
  g.play('a', { card: 'r-7' });
  assert.equal(g.turn, 'b');

  const k = make();
  k.draw('a');
  k.keep('a');
  assert.equal(k.hands.a.length, 4);
  assert.equal(k.turn, 'b');

  const no = table(2, { hands: [['b-9', 'b-8']], deck: ['g-3'] });
  no.draw('a');
  assert.equal(no.turn, 'b', 'วางไม่ได้ก็ผ่านตาไปเลย');
});

test('เห่าตอนเหลือใบเดียว ลืมแล้วโดนจับต้องจั่ว 2 ใบ', () => {
  const g = table(3, { hands: [['r-1', 'b-9']] });
  assert.throws(() => g.bark('a'), /เหลือใบเดียว/);
  g.play('a', { card: 'r-1' }, 1000);
  assert.deepEqual(g.view('b', 1500).quiet, [{ id: 'a', in: BARK_GRACE - 500 }]);
  assert.throws(() => g.catch('b', 'a', 1000 + BARK_GRACE - 1), RuleError, 'มีเวลาเห่าก่อน');
  assert.throws(() => g.catch('a', 'a', 9999), RuleError);
  const { stamp } = g;
  g.catch('c', 'a', 1000 + BARK_GRACE);
  assert.equal(g.hands.a.length, 3);
  assert.equal(g.stamp, stamp, 'ไม่กวนตาที่กำลังเล่นอยู่');
  assert.throws(() => g.catch('b', 'a', 9999), RuleError, 'จับซ้ำไม่ได้');

  const ok = table(3, { hands: [['r-1', 'b-9']] });
  ok.play('a', { card: 'r-1' }, 1000);
  ok.bark('a');
  assert.throws(() => ok.catch('b', 'a', 99_999), RuleError);
  assert.throws(() => ok.bark('a'), RuleError);

  // โดนบวกจนเกินใบเดียวแล้วลงมาเหลือใบเดียวใหม่ ต้องเห่าใหม่
  ok.hands.a.push('g-1');
  ok.take('a', 1);
  assert.deepEqual(ok.one, {});
});

test('หมดมือก่อนชนะทันที ใบสุดท้ายเป็นการ์ดบวกก็ชนะ', () => {
  const g = table(3, { hands: [['r-two']] });
  g.play('a', { card: 'r-two' });
  assert.equal(g.phase, 'over');
  assert.equal(g.winner, 'a');
  assert.deepEqual(types(g), ['play', 'win']);
  assert.throws(() => g.draw('b'), /จบแล้ว/);
});

test('กองหมด: สับกองทิ้งมาใช้ต่อ เหลือใบบนสุดไว้ ไม่มีเลยก็ผ่านตา', () => {
  const g = table(2, { hands: [['b-9', 'b-8']], deck: [] });
  g.discard = ['g-1', 'g-2', 'r-5'];
  g.draw('a');
  assert.equal(g.top, 'r-5');
  assert.equal(g.hands.a.length, 3);
  assert.equal(g.deck.length, 1);

  const none = table(2, { hands: [['b-9', 'b-8']], deck: [] });
  none.draw('a');
  assert.equal(none.turn, 'b');
  assert.equal(none.hands.a.length, 2);
});

test('หมดเวลาจั่วให้แล้วผ่านตา คนออกกลางเกมการ์ดกลับเข้ากอง', () => {
  const g = table(3, { hands: [['b-9', 'b-8']], deck: ['r-1', 'r-2'] });
  g.tick();
  assert.equal(g.turn, 'b');
  assert.equal(g.hands.a.length, 3);

  const before = size(g);
  g.forfeit('b');
  assert.equal(g.turn, 'c');
  assert.equal(size(g), before);
  g.forfeit('c');
  assert.equal(g.winner, 'a');
});

test('เล่นสุ่มจนจบหลายพันเกม: การ์ดไม่หายไม่เพิ่ม ปลุกจาก JSON ได้ตลอด ไม่มีใครเห็นการ์ดคนอื่น', () => {
  const games = 2400;
  let steps = 0;
  for (let s = 0; s < games; s++) {
    const rand = seeded(s + 1);
    const n = 2 + (s % 14);
    const ids = Array.from({ length: n }, (_, i) => `p${i}`);
    let g = new Game(ids, { length: s % 3 ? 'normal' : 'quick', stack: s % 2 === 0, rand });
    const total = size(g);
    let now = 0;
    for (let k = 0; g.phase === 'play'; k++) {
      assert.ok(k < 20_000, `เกมที่ ${s} ไม่จบสักที`);
      steps++;
      now += 1500;
      const id = g.turn;
      assert.ok(g.alive.includes(id));
      if (k % 50 === 0) g = Game.restore(JSON.parse(JSON.stringify(g)), rand);
      const roll = rand();
      const exposed = Object.keys(g.one);
      if (exposed.length && roll < 0.3) g.bark(exposed[0]);
      else if (exposed.length && roll < 0.4 && now - g.one[exposed[0]] >= BARK_GRACE) {
        g.catch(g.alive.find((p) => p !== exposed[0]), exposed[0], now);
      } else if (roll > 0.998 && g.alive.length > 2) g.forfeit(g.alive[Math.floor(rand() * g.alive.length)]);
      else if (roll > 0.97) g.tick();
      else {
        const { a, ...mv } = decide(g.view(id, now), rand);
        if (a === 'play') g.play(id, mv, now);
        else g[a](id);
      }
      assert.equal(size(g), total);
      assert.ok(SUIT_KEYS.includes(g.suit));
      for (const p of Object.keys(g.one)) assert.equal(g.hands[p].length, 1);
      for (const ev of g.drainEvents()) {
        const { only, ...open } = ev;
        if (ev.t === 'draw' || ev.t === 'hit' || ev.t === 'caught') assert.ok(!('card' in open) && !('cards' in open));
      }
    }
    const view = g.view('p0');
    assert.ok(!('hands' in view) && !Array.isArray(view.deck));
    assert.ok(g.alive.length === 1 || g.hands[g.winner].length === 0);
  }
  assert.ok(steps > games * 20);
});

test('บอทสกัดเฉพาะคนถัดไปที่ใกล้หมดมือ และไม่ซ้ำเติมคนที่ถือเยอะอยู่แล้ว', () => {
  const mine = ['r-two', 'r-skip', 'r-3', 'w-pack'];
  const many = Array.from({ length: 12 }, (_, i) => `y-${i % 9}`);
  const picks = (hands, change = {}) => {
    const g = table(4, { hands });
    Object.assign(g, change);
    const rand = seeded(7);
    return new Set(Array.from({ length: 200 }, () => decide(g.view('a'), rand).card));
  };
  assert.deepEqual([...picks([mine, ['y-1']])].sort(), ['r-skip', 'r-two', 'w-pack'], 'คนถัดไปเหลือใบเดียว สกัดทันที');
  assert.ok(picks([mine, undefined, ['y-1']]).has('r-3'), 'คนอื่นใกล้ชนะ ไม่ลงที่คนถัดไป');
  assert.deepEqual([...picks([mine, many, ['y-1']])].sort(), ['r-3', 'r-skip'], 'คนถัดไปถือเยอะแล้ว ไม่ใส่ +2 เพิ่ม');
  assert.deepEqual([...picks([['r-two', 'b-1'], many])], ['r-two'], 'ไม่มีใบอื่นให้วาง ก็ต้องวาง');
  assert.deepEqual([...picks([mine, many, many, ['y-1']], { dir: -1 })].sort(), ['r-skip', 'r-two', 'w-pack'], 'วงย้อนทาง ดูคนอีกฝั่ง');
  assert.deepEqual([...picks([mine, ['y-1'], many], { alive: ['a', 'c', 'd'] })].sort(), ['r-3', 'r-skip'], 'ข้ามคนที่ออกไปแล้ว');
});
