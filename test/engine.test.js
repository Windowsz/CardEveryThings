import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXTRAS, HAND_TYPES } from '../public/games/maew/cards.js';
import { Game } from '../public/games/maew/engine.js';
import { RuleError, shuffle } from '../public/shared/common.js';
import { seeded } from './helpers/seeded.js';

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i}`);

/** เกม 3 คน a -> b -> c โดยกำหนดไพ่เอง */
function table(hands, deck) {
  const g = new Game(['a', 'b', 'c'], { rand: seeded(1) });
  Object.assign(g, { order: ['a', 'b', 'c'], turn: 'a', hands, deck, events: [] });
  return g;
}
const count = (list, x) => list.filter((c) => c === x).length;

test('แจกไพ่ครบทุกขนาดโต๊ะ 2-15 คน', () => {
  for (let n = 2; n <= 15; n++) {
    for (const length of ['quick', 'normal']) {
      const g = new Game(ids(n), { length, rand: seeded(n) });
      for (const id of ids(n)) {
        assert.equal(g.hand(id).length, 8);
        assert.ok(g.hand(id).includes('escape'));
        assert.ok(!g.hand(id).includes('bath'));
      }
      assert.equal(count(g.deck, 'bath'), n - 1);
      assert.ok(g.deck.length > n, `กองจั่วต้องพอสำหรับ ${n} คน`);
    }
  }
  assert.throws(() => new Game(ids(1)), RuleError);
  assert.throws(() => new Game(ids(16)), RuleError);
});

test('จั่วใบปลอดภัยแล้วเปลี่ยนตา และคนอื่นไม่เห็นว่าได้อะไร', () => {
  const g = table({ a: [], b: [], c: [] }, ['siam', 'bath', 'bath']);
  assert.throws(() => g.draw('b'), RuleError);
  g.draw('a');
  assert.deepEqual(g.hand('a'), ['siam']);
  assert.equal(g.turn, 'b');
  const [ev] = g.drainEvents();
  assert.equal(ev.card, undefined);
  assert.deepEqual(ev.only, { a: { card: 'siam' } });
});

test('จั่วเจอขัน: มีหนีทันก็รอดและซ่อนขันได้ ไม่มีก็ตกรอบ', () => {
  const g = table({ a: ['escape'], b: ['korat'], c: [] }, ['bath', 'siam', 'bath']);
  g.draw('a');
  assert.equal(g.phase, 'splash');
  g.tick();
  assert.equal(g.phase, 'hide');
  g.hide('a', 0);
  assert.equal(g.turn, 'b');
  assert.equal(g.deck[0], 'bath');
  g.draw('b');
  g.tick();
  assert.ok(!g.alive.includes('b'));
  assert.equal(g.turn, 'c');
  g.draw('c'); // siam
  g.draw('a'); // bath ไม่มีหนีทันแล้ว
  g.tick();
  assert.equal(g.phase, 'over');
  assert.equal(g.winner, 'c');
  assert.deepEqual(g.out, ['b', 'a']);
});

test('โบ้ยทำให้คนถัดไปเล่น 2 เทิร์น และโบ้ยต่อทบเพิ่ม', () => {
  const g = table({ a: ['pass'], b: ['pass'], c: [] }, Array(9).fill('siam'));
  g.play('a', { card: 'pass' });
  g.tick();
  assert.deepEqual([g.turn, g.turnsLeft], ['b', 2]);
  g.play('b', { card: 'pass' });
  g.tick();
  assert.deepEqual([g.turn, g.turnsLeft], ['c', 4]);
  for (let i = 0; i < 4; i++) g.draw('c');
  assert.deepEqual([g.turn, g.turnsLeft], ['a', 1]);
});

test('แกล้งหลับลดแค่ 1 เทิร์นจากที่โดนโบ้ยมา', () => {
  const g = table({ a: ['pass'], b: ['sleep'], c: [] }, Array(9).fill('siam'));
  g.play('a', { card: 'pass' });
  g.tick();
  g.play('b', { card: 'sleep' });
  g.tick();
  assert.deepEqual([g.turn, g.turnsLeft], ['b', 1]);
});

test('เมินยกเลิกการ์ด และเมินซ้อนเมินทำให้การ์ดกลับมามีผล', () => {
  const g = table({ a: ['sleep', 'sleep', 'ignore'], b: ['ignore', 'ignore'], c: [] }, Array(9).fill('siam'));
  g.play('a', { card: 'sleep' });
  assert.throws(() => g.nope('a'), RuleError); // เมินการ์ดตัวเองไม่ได้
  assert.throws(() => g.nope('c'), RuleError); // ไม่มีการ์ด
  g.nope('b');
  g.tick();
  assert.equal(g.turn, 'a');
  assert.equal(g.phase, 'play');
  g.play('a', { card: 'sleep' });
  g.nope('b');
  g.nope('a');
  g.tick();
  assert.equal(g.turn, 'b');
});

test('อ้อน: คนโดนขอเลือกการ์ดให้เอง', () => {
  const g = table({ a: ['beg'], b: ['escape', 'siam'], c: [] }, Array(9).fill('siam'));
  assert.throws(() => g.play('a', { card: 'beg', target: 'c' }), RuleError); // มือเปล่า
  assert.throws(() => g.play('a', { card: 'beg', target: 'a' }), RuleError);
  g.play('a', { card: 'beg', target: 'b' });
  g.tick();
  assert.equal(g.actor(), 'b');
  assert.throws(() => g.give('b', 'peek'), RuleError);
  g.give('b', 'siam');
  assert.deepEqual(g.hand('a'), ['siam']);
  assert.deepEqual([g.turn, g.phase], ['a', 'play']);
});

test('คู่ ตอง และชุด 5 แบบ', () => {
  const g = table(
    { a: ['siam', 'siam', 'korat', 'korat', 'korat', 'manee', 'copper', 'konja', 'peek', 'beg'], b: ['escape'], c: ['sleep'] },
    Array(9).fill('siam'),
  );
  assert.throws(() => g.play('a', { card: 'siam', n: 1 }), RuleError);
  assert.throws(() => g.play('a', { card: 'siam', n: 3, target: 'b', want: 'escape' }), RuleError);
  g.play('a', { card: 'siam', n: 2, target: 'c' });
  g.tick();
  assert.ok(g.hand('a').includes('sleep'));
  g.play('a', { card: 'korat', n: 3, target: 'b', want: 'escape' });
  g.tick();
  assert.ok(g.hand('a').includes('escape'));
  assert.deepEqual(g.hand('b'), []);
  g.play('a', { set: ['manee', 'copper', 'konja', 'peek', 'beg'], want: 'korat' });
  g.tick();
  assert.deepEqual(g.hand('a').sort(), ['escape', 'korat', 'sleep']);
});

test('ตาแมวเห็นคนเดียว และ view ไม่เผยไพ่คนอื่นหรือกองจั่ว', () => {
  const g = table({ a: ['peek'], b: ['copper'], c: ['konja'] }, ['siam', 'bath', 'korat', 'bath']);
  g.play('a', { card: 'peek' });
  g.tick();
  const ev = g.drainEvents().find((e) => e.t === 'peek');
  assert.deepEqual(ev.only, { a: { cards: ['siam', 'bath', 'korat'] } });
  assert.deepEqual(g.view('a').spy.cards, ['siam', 'bath', 'korat']);
  for (const secret of ['copper', 'konja']) assert.ok(!JSON.stringify(g.view('a')).includes(secret), secret);
  for (const secret of ['konja', 'korat', 'siam']) assert.ok(!JSON.stringify(g.view('b')).includes(secret), secret);
});

test('สิ่งที่ส่องไว้ตรงกับกองเสมอ ถ้าไม่ตรงแล้วต้องบอกเหตุผล และจั่วซ้ำได้เฉพาะตอนโดน ×2', () => {
  const why = new Set();
  for (let seed = 1; seed <= 250; seed++) {
    const rand = seeded(seed);
    const pick = (list) => list[Math.floor(rand() * list.length)];
    const g = new Game(ids(2 + (seed % 5)), { rand });
    for (const id of g.order) g.hands[id].push('peek', 'peek');
    for (let i = 0; i < 600 && g.phase !== 'over'; i++) {
      const { turn, turnsLeft, deck, phase } = g;
      const wet = g.out.find((id) => g.prankState(id) === 'ready');
      const card = pick([...g.hand(turn), 'peek']);
      try {
        if (rand() < 0.01) g.forfeit(pick(g.alive));
        else if (wet && rand() < 0.1) g.prank(wet, null);
        else if (phase === 'hide') g.hide(g.hider, pick([0, 1, 2, deck.length]));
        else if (phase === 'arrange' && deck.length > 2) g.arrange(turn, shuffle([0, 1, 2], rand));
        else if (phase === 'play' && rand() < 0.6) g.play(turn, { card, target: pick(g.alive) });
        else g.tick();
      } catch (err) {
        if (!(err instanceof RuleError)) throw err;
      }
      const draws = g.drainEvents().filter((e) => e.t === 'draw');
      assert.ok(draws.length <= 1);
      if (draws.length && g.phase === 'play' && g.turn === turn) {
        assert.equal(g.turnsLeft, turnsLeft - 1);
        assert.ok(g.view(turn).passed, 'ต้องบอกได้ว่าใครส่งตามา');
      }
      for (const [id, spy] of Object.entries(g.spied)) {
        assert.ok(g.alive.includes(id));
        if (spy.why) why.add(spy.why.t);
        else {
          const rest = spy.cards.slice(spy.gone);
          assert.deepEqual(g.deck.slice(0, rest.length), rest, `seed ${seed} step ${i}`);
        }
      }
    }
  }
  assert.deepEqual([...why].sort(), ['arrange', 'hidden', 'left', 'prank', 'scratch']);
});

test('คนออกกลางเกมทุกจังหวะ จำนวนขันยังพอดีเสมอ', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const rand = seeded(seed);
    const g = new Game(ids(6), { rand });
    for (let i = 0; i < 400 && g.phase !== 'over'; i++) {
      if (rand() < 0.05) g.forfeit(g.alive[Math.floor(rand() * g.alive.length)]);
      else g.tick();
      if (g.phase === 'over') break;
      const held = ['splash', 'hide'].includes(g.phase) ? 1 : 0;
      assert.equal(g.bathsInDeck() + held, g.alive.length - 1, `seed ${seed} phase ${g.phase}`);
      assert.ok(g.alive.includes(g.turn));
    }
    assert.equal(g.phase, 'over');
    assert.equal(g.out.length, 5);
  }
});

test('แปลงเป็น JSON แล้วเล่นต่อได้เหมือนเดิม', () => {
  const a = new Game(ids(4), { rand: seeded(9) });
  a.tick();
  const b = Game.from(JSON.parse(JSON.stringify(a)), seeded(5));
  assert.deepEqual(b.view('p1'), a.view('p1'));
  b.tick();
});

test('ล้วงใต้กอง: ได้ใบล่างสุด ใช้ไป 1 เทิร์น และโดนเมินได้', () => {
  const g = table({ a: ['bottom', 'bottom'], b: ['ignore'], c: [] }, ['bath', 'korat', 'bath', 'manee']);
  g.play('a', { card: 'bottom' });
  g.nope('b');
  g.tick();
  assert.deepEqual([g.turn, g.phase, g.deck.length], ['a', 'play', 4]);
  g.play('a', { card: 'bottom' });
  g.tick();
  assert.deepEqual(g.hand('a'), ['manee']);
  assert.deepEqual(g.deck, ['bath', 'korat', 'bath']);
  assert.equal(g.turn, 'b');
  const ev = g.drainEvents().find((e) => e.t === 'draw');
  assert.equal(ev.card, undefined);
  assert.deepEqual(ev.only, { a: { card: 'manee' } });
});

test('ล้วงใต้กองเจอขันก็โดนเหมือนจั่วปกติ และตอนโดนโบ้ยยังเหลือเทิร์นต่อ', () => {
  const g = table({ a: ['bottom', 'escape'], b: ['bottom'], c: [] }, ['siam', 'siam', 'bath', 'bath']);
  g.turnsLeft = 2;
  g.play('a', { card: 'bottom' });
  g.tick();
  assert.deepEqual(g.splash, { by: 'a', saved: true, kept: false, from: null });
  g.tick();
  g.hide('a', g.deck.length);
  assert.deepEqual([g.turn, g.turnsLeft], ['a', 1]);
  g.draw('a');
  g.play('b', { card: 'bottom' });
  g.tick();
  g.tick();
  assert.ok(!g.alive.includes('b'));
  assert.equal(g.turn, 'c');
});

test('ชี้เป้า: เลือกได้ว่าใครเล่น 2 เทิร์น แล้วเกมวนต่อจากคนนั้น', () => {
  const g = table({ a: ['point', 'point'], b: ['point'], c: [] }, ['siam', 'siam', 'siam', 'bath', 'bath']);
  assert.throws(() => g.play('a', { card: 'point' }), RuleError);
  assert.throws(() => g.play('a', { card: 'point', target: 'a' }), RuleError);
  g.play('a', { card: 'point', target: 'c' }); // c หมดมือแล้วก็ยังโดนชี้ได้
  g.tick();
  assert.deepEqual([g.turn, g.turnsLeft], ['c', 2]);
  g.draw('c');
  g.draw('c');
  assert.equal(g.turn, 'a');
  g.play('a', { card: 'point', target: 'b' });
  g.tick();
  g.play('b', { card: 'point', target: 'a' });
  g.tick();
  assert.deepEqual([g.turn, g.turnsLeft], ['a', 4]);
});

test('ชี้เป้าใส่คนที่ออกจากเกมไปก่อนการ์ดมีผล: ตกไปที่คนถัดไปแทน', () => {
  const g = table({ a: ['point'], b: ['siam'], c: ['siam'] }, ['siam', 'bath', 'bath']);
  g.play('a', { card: 'point', target: 'c' });
  g.forfeit('c');
  g.tick();
  assert.deepEqual([g.turn, g.turnsLeft], ['b', 2]);
});

test('ตาทิพย์: เห็นคนเดียว เรียงใหม่ได้ และหมดเวลาแล้วกองเหมือนเดิม', () => {
  const g = table({ a: ['arrange', 'arrange'], b: [], c: [] }, ['bath', 'korat', 'siam', 'manee', 'bath']);
  g.play('a', { card: 'arrange' });
  g.tick();
  assert.equal(g.actor(), 'a');
  assert.deepEqual(g.view('a').top, ['bath', 'korat', 'siam']);
  assert.equal(g.view('b').top, null);
  for (const bad of [null, [0, 1], [0, 1, 1], [0, 1, 3], [0, 1, 2, 2], ['0', 1, 2]]) assert.throws(() => g.arrange('a', bad), RuleError);
  assert.throws(() => g.arrange('b', [0, 1, 2]), RuleError);
  g.arrange('a', [2, 0, 1]);
  assert.deepEqual(g.deck, ['siam', 'bath', 'korat', 'manee', 'bath']);
  assert.deepEqual([g.turn, g.phase], ['a', 'play']);
  g.play('a', { card: 'arrange' });
  g.tick();
  g.tick();
  assert.deepEqual([g.phase, ...g.deck], ['play', 'siam', 'bath', 'korat', 'manee', 'bath']);
});

test('ตาทิพย์: เพื่อนออกระหว่างเรียง ขันที่หายไปทำให้ต้องดูใหม่', () => {
  const g = table({ a: ['arrange'], b: [], c: [] }, ['bath', 'bath']);
  g.play('a', { card: 'arrange' });
  g.tick();
  const { stamp } = g;
  g.forfeit('b');
  assert.ok(g.stamp > stamp);
  assert.deepEqual(g.view('a').top, ['bath']);
  g.arrange('a', [0]);
  assert.equal(g.phase, 'play');
});

test('ย่องเบา: หยิบใบที่เลือก แต่ไม่มีทางรู้ล่วงหน้าว่าเป็นใบไหน', () => {
  const first = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const g = table({ a: ['sneak'], b: ['escape', 'copper', 'konja'], c: [] }, ['siam', 'bath', 'bath']);
    g.rand = seeded(seed);
    g.play('a', { card: 'sneak', target: 'b' });
    g.tick();
    assert.equal(g.actor(), 'a');
    const seen = JSON.stringify([g.view('a'), g.view('c'), g.drainEvents()]);
    for (const secret of ['escape', 'copper', 'konja']) assert.ok(!seen.includes(secret), secret);
    for (const bad of [-1, 3, 0.5, '0', null]) assert.throws(() => g.rob('a', bad), RuleError);
    assert.throws(() => g.rob('c', 0), RuleError);
    const picked = g.hand('b')[0];
    g.rob('a', 0);
    assert.deepEqual(g.hand('a'), [picked]);
    assert.equal(g.hand('b').length, 2);
    assert.deepEqual([g.turn, g.phase], ['a', 'play']);
    assert.deepEqual(g.drainEvents(), [{ t: 'steal', by: 'a', to: 'b', only: { a: { card: picked }, b: { card: picked } } }]);
    first.add(picked);
  }
  assert.equal(first.size, 3, 'ตำแหน่งแรกต้องเป็นใบไหนก็ได้');
});

test('ย่องเบา: คนโดนหยิบออกกลางคัน หรือหมดเวลา เกมเดินต่อ', () => {
  const start = () => {
    const g = table({ a: ['sneak'], b: ['korat'], c: [] }, ['siam', 'bath', 'bath']);
    g.play('a', { card: 'sneak', target: 'b' });
    g.tick();
    return g;
  };
  const gone = start();
  gone.forfeit('b');
  assert.deepEqual([gone.phase, gone.turn, gone.sneak], ['play', 'a', null]);
  const slow = start();
  slow.tick();
  assert.deepEqual([slow.phase, slow.hand('a')], ['play', ['korat']]);
});

test('กลับหลังหัน: ไม่ต้องจั่ว เปลี่ยนทิศ และใช้ไปแค่ 1 เทิร์น', () => {
  const g = table({ a: ['reverse'], b: ['reverse'], c: ['pass'] }, Array(9).fill('siam'));
  g.play('a', { card: 'reverse' });
  g.tick();
  assert.deepEqual([g.turn, g.dir, g.deck.length], ['c', -1, 9]);
  g.play('c', { card: 'pass' }); // โบ้ยไปตามทิศใหม่
  g.tick();
  assert.deepEqual([g.turn, g.turnsLeft], ['b', 2]);
  g.play('b', { card: 'reverse' });
  g.tick();
  assert.deepEqual([g.turn, g.turnsLeft, g.dir], ['b', 1, 1]);
  g.draw('b');
  assert.equal(g.turn, 'c');
});

test('สลับมือ: แลกกันทั้งมือ ไม่บอกคนอื่นว่ามีอะไร และหมดมือก่อนก็ไม่แลก', () => {
  const g = table({ a: ['trade', 'trade', 'siam'], b: ['escape', 'copper', 'ignore'], c: [] }, ['siam', 'bath', 'bath']);
  assert.throws(() => g.play('a', { card: 'trade', target: 'c' }), RuleError);
  g.play('a', { card: 'trade', target: 'b' });
  g.tick();
  assert.deepEqual([g.hand('a'), g.hand('b')], [['escape', 'copper', 'ignore'], ['trade', 'siam']]);
  assert.equal(g.turn, 'a');
  assert.deepEqual(g.drainEvents().at(-1), { t: 'trade', by: 'a', to: 'b', only: null });
  const h = table({ a: ['trade', 'siam'], b: ['ignore'], c: ['ignore'] }, ['siam', 'bath', 'bath']);
  h.play('a', { card: 'trade', target: 'b' });
  h.nope('b');
  h.nope('c');
  h.tick(); // เมินซ้อนเมิน การ์ดมีผล แต่ b ไม่เหลืออะไรให้แลกแล้ว
  assert.deepEqual([h.hand('a'), h.hand('b')], [['siam'], []]);
});

/** a เปียกแล้ว ตอนนี้เป็นตา b */
function wetTable(hands, deck) {
  const g = table({ a: [], ...hands }, ['bath', ...deck]);
  g.draw('a');
  g.tick();
  assert.deepEqual([g.turn, g.out], ['b', ['a']]);
  g.drainEvents();
  return g;
}

test('แมวเปียกสะบัดน้ำใส่เพื่อน: มีผลตอนเปลี่ยนตา ทำการ์ดหล่น 1 ใบ ใช้ได้ครั้งเดียว', () => {
  const g = wetTable({ b: ['siam'], c: ['korat', 'manee'] }, ['copper', 'copper', 'copper', 'bath']);
  assert.throws(() => g.prank('b'), RuleError);
  assert.throws(() => g.prank('a', 'a'), RuleError);
  assert.deepEqual([g.view('a').prank, g.view('b').prank], ['ready', null]);
  const { stamp } = g;
  g.prank('a', 'c');
  assert.equal(g.stamp, stamp, 'ไม่ขัดคนที่กำลังเล่น');
  assert.equal(g.view('a').prank, 'queued');
  assert.throws(() => g.prank('a', 'c'), RuleError);
  assert.equal(g.hand('c').length, 2);
  g.draw('b');
  assert.equal(g.hand('c').length, 1);
  const ev = g.drainEvents().find((e) => e.t === 'prank');
  assert.deepEqual([ev.by, ev.to, g.discard.at(-1)], ['a', 'c', ev.card]);
  assert.equal(g.view('a').prank, 'used');
  assert.throws(() => g.prank('a'), RuleError);
});

test('แมวเปียกสะบัดน้ำใส่กอง: สับใหม่ ความลับที่ส่องไว้ใช้ไม่ได้แล้ว', () => {
  const g = wetTable({ b: [], c: [] }, ['siam', 'korat', 'manee', 'copper', 'konja', 'bath']);
  const { deckRev } = g;
  g.prank('a');
  g.draw('b');
  assert.deepEqual([...g.deck].sort(), ['bath', 'copper', 'konja', 'korat', 'manee']);
  assert.ok(g.deckRev > deckRev + 1);
});

test('แมวเปียกแกล้งได้ตาละ 1 ตัว และได้สิทธิ์คืนถ้าเป้าหมายไม่อยู่แล้ว', () => {
  const g = new Game(['a', 'b', 'c', 'd', 'e'], { rand: seeded(3) });
  Object.assign(g, { order: ['a', 'b', 'c', 'd', 'e'], turn: 'c', alive: ['c', 'd', 'e'], out: ['a', 'b'], events: [],
    hands: { a: [], b: [], c: ['siam'], d: ['siam', 'korat', 'manee'], e: ['siam'] }, deck: ['copper', 'copper', 'copper', 'bath', 'bath'] });
  g.prank('a', 'd');
  g.prank('b', 'd');
  g.draw('c');
  assert.equal(g.hand('d').length, 2);
  assert.deepEqual([g.view('a').prank, g.view('b').prank], ['used', 'queued']);
  g.forfeit('d');
  assert.deepEqual([g.turn, g.view('b').prank], ['e', 'ready']);
  assert.ok(g.drainEvents().some((e) => e.t === 'missed' && e.by === 'b'));
});

test('เกมที่เริ่มไว้ก่อนอัปเดตเล่นต่อได้', () => {
  const data = JSON.parse(JSON.stringify(new Game(ids(4), { rand: seeded(2) })));
  for (const key of ['dir', 'pranks', 'pranked', 'sneak', 'spied', 'extras', 'gone', 'sub', 'show', 'hider', 'caught', 'stay', 'spun']) delete data[key];
  const g = Game.from(data, seeded(4));
  while (g.phase !== 'over') {
    for (const id of g.out) if (g.prankState(id) === 'ready') g.prank(id);
    g.tick();
  }
  assert.equal(g.out.length, 3);
});

// ---------- การ์ดเสริม ----------

test('การ์ดเสริมมีเฉพาะห้องที่เปิดไว้ และเปิดแยกทีละใบได้', () => {
  const seen = (extras) => {
    const types = new Set();
    for (let seed = 1; seed <= 30; seed++) {
      const g = new Game(ids(8), { extras, rand: seeded(seed) });
      for (const c of [...g.deck, ...Object.values(g.hands).flat()]) types.add(c);
      assert.deepEqual(g.view('p0').extras, extras);
    }
    return EXTRAS.filter((t) => types.has(t));
  };
  assert.deepEqual(EXTRAS, ['stash', 'dryer', 'orange', 'laser', 'bullseye', 'zoom', 'parcel']);
  assert.deepEqual(seen([]), []);
  for (const t of EXTRAS) assert.deepEqual(seen([t]), [t]);
  assert.deepEqual(seen(EXTRAS), EXTRAS);
  const g = table({ a: ['siam', 'siam', 'siam'], b: ['korat'], c: [] }, ['siam', 'bath', 'bath']);
  assert.throws(() => g.play('a', { card: 'siam', n: 3, target: 'b', want: 'stash' }), RuleError);
});

/** วง a -> b -> c -> d ที่บางคนเปียกไปแล้ว */
function dryTable(hands, deck, out) {
  const order = ['a', 'b', 'c', 'd'];
  const g = new Game(order, { extras: EXTRAS, rand: seeded(7) });
  const alive = order.filter((id) => !out.includes(id));
  Object.assign(g, { order, turn: 'a', hands: { a: [], b: [], c: [], d: [], ...hands }, deck, alive, out, events: [] });
  return g;
}

test('ไดร์เป่าขน: เพื่อนกลับมาเล่นแทนตานี้ แล้ววงวนต่อจากคนที่เป่า ไม่ว่าเพื่อนนั่งตรงไหน', () => {
  for (const wet of ['b', 'c', 'd']) {
    const g = dryTable({ a: ['dryer', 'korat'] }, Array(20).fill('siam').concat('bath', 'bath'), [wet]);
    g.play('a', { card: 'dryer', target: wet });
    g.tick();
    assert.deepEqual([g.turn, g.turnsLeft, g.sub, g.phase], [wet, 1, 'a', 'play']);
    assert.deepEqual([g.out, g.alive.length, g.bathsInDeck()], [[], 4, 3]);
    assert.equal(g.hand(wet).length, 3);
    assert.ok(!g.hand(wet).includes('bath') && !g.hand(wet).includes('dryer'));
    assert.deepEqual(g.hand('a'), ['korat']);
    assert.ok(g.drainEvents().some((e) => e.t === 'revive' && e.by === 'a' && e.to === wet && !e.only));
    g.deck = Array(20).fill('siam').concat('bath', 'bath', 'bath');
    const turns = [];
    for (let i = 0; i < 6; i++) {
      assert.equal(g.view('a').next, (g.draw(g.turn), g.turn));
      turns.push(g.turn);
    }
    // คนที่กลับมาไม่ได้เล่นติดกันสองตา และทุกคนที่เหลือได้เล่นก่อนวนกลับมาถึงคนเป่า
    const want = { b: 'cdabcd', c: 'bcdabc', d: 'bcdabc' }[wet];
    assert.equal(turns.join(''), want);
  }
});

test('ไดร์เป่าขน: โดน ×2 มาก็จบเทิร์นเลย เมินได้ ใช้กับคนที่ยังแห้งหรือออกไปแล้วไม่ได้', () => {
  const g = dryTable({ a: ['dryer', 'dryer'], b: ['ignore'] }, ['siam', 'siam', 'bath'], ['c', 'd']);
  g.turnsLeft = 2;
  g.passed = 'b';
  g.forfeit('d');
  for (const target of ['a', 'b', 'd', 'x', null]) assert.throws(() => g.play('a', { card: 'dryer', target }), RuleError);
  g.play('a', { card: 'dryer', target: 'c' });
  g.nope('b');
  g.tick();
  assert.deepEqual([g.turn, g.turnsLeft, g.out], ['a', 2, ['c', 'd']]);
  g.play('a', { card: 'dryer', target: 'c' });
  g.tick();
  assert.deepEqual([g.turn, g.turnsLeft, g.passed, g.out], ['c', 1, null, ['d']]);
});

test('ไดร์เป่าขน: เพื่อนออกจากห้องระหว่างรอเมิน ได้การ์ดคืน', () => {
  const g = dryTable({ a: ['dryer'], b: ['ignore'], d: ['ignore'] }, ['siam', 'bath', 'bath'], ['c']);
  g.play('a', { card: 'dryer', target: 'c' });
  g.nope('b');
  g.nope('d');
  g.forfeit('c');
  g.tick();
  assert.deepEqual([g.turn, g.phase, g.hand('a'), g.discard], ['a', 'play', ['dryer'], ['ignore', 'ignore']]);
  assert.equal(g.bathsInDeck(), 2);
});

test('ไดร์เป่าขน: คนที่กลับมาเปียกอีกก็แกล้งได้ใหม่ และโบ้ยต่อไปหาคนถัดจากคนเป่า', () => {
  const g = dryTable({ a: ['dryer'] }, ['siam', 'bath', 'bath'], ['d']);
  g.prank('d', null);
  g.play('a', { card: 'dryer', target: 'd' });
  g.tick();
  assert.equal(g.view('d').prank, null);
  assert.deepEqual([g.pranks, g.pranked], [[], []]);
  g.hands.d = ['pass'];
  g.play('d', { card: 'pass' });
  g.tick();
  assert.deepEqual([g.turn, g.turnsLeft, g.sub], ['b', 2, null]);

  const h = dryTable({ a: ['dryer'] }, ['bath', 'bath'], ['b']);
  h.play('a', { card: 'dryer', target: 'b' });
  h.tick();
  Object.assign(h, { deck: ['bath', 'bath', 'siam', 'bath'], hands: { ...h.hands, b: [] } });
  h.draw('b');
  h.tick();
  assert.deepEqual([h.turn, h.out, h.view('b').prank], ['c', ['b'], 'ready']);
});

/** a ซุกขันไว้แล้ว 1 ใบ ตอนนี้เป็นตา b ในกองเหลือขัน 1 ใบ */
function stashTable(hands, deck) {
  const g = table({ a: ['stash'], b: [], c: [], ...hands }, ['bath', ...deck]);
  g.extras = EXTRAS;
  g.draw('a');
  assert.deepEqual([g.turn, g.phase, g.hand('a').at(-1)], ['b', 'play', 'bath']);
  g.drainEvents();
  return g;
}

test('ซุกขัน: จั่วเจอขันแล้วเก็บไว้ในมือ ใช้ก่อนหนีทัน', () => {
  const g = stashTable({ a: ['escape', 'stash'] }, ['siam', 'bath']);
  assert.deepEqual(g.hand('a'), ['escape', 'bath']);
  assert.deepEqual([g.discard, g.bathsInDeck()], [[], 1]);
  assert.equal(g.view('c').baths, 1);
  g.draw('b');
  g.draw('c');
  g.tick(); // c เปียก เหลือ 2 คน ขันใบสุดท้ายอยู่ในมือ a ต้องหล่นกลับเข้ากอง
  assert.deepEqual([g.turn, g.hand('a'), g.deck], ['a', ['escape'], ['bath']]);
  assert.deepEqual([g.discard, g.cover, g.shown('a')], [['stash'], {}, 1]); // ไม่ลับแล้ว ทิ้งการ์ดที่ใช้ไป
});

test('ซุกขันเงียบ: คนอื่นเห็นเหมือนเพื่อนจั่วการ์ดธรรมดาทุกอย่าง ยกเว้นจำนวนขันในกอง', () => {
  const ways = {
    draw: (g) => g.draw('a'),
    bottom: (g) => { g.play('a', { card: 'bottom' }); g.tick(); },
    laser: (g) => { g.rand = () => 0; g.play('a', { card: 'laser' }); g.tick(); g.tick(); },
    bullseye: (g) => { Object.assign(g, { turn: 'b', order: ['b', 'c', 'a', 'd'] }); g.hands.b.push('bullseye'); g.play('b', { card: 'bullseye' }); g.tick(); g.tick(); },
    timeup: (g) => g.tick(),
  };
  for (const [way, go] of Object.entries(ways)) for (const turnsLeft of [1, 2]) {
    const seenBy = (card) => {
      const g = new Game(['a', 'b', 'c', 'd'], { rand: () => 0.5, extras: EXTRAS });
      Object.assign(g, { turn: 'a', turnsLeft, out: ['d'], alive: ['a', 'b', 'c'], discard: ['siam'] });
      g.hands = { a: ['stash', 'escape', 'bottom', 'laser'], b: ['korat'], c: ['manee'], d: [] };
      g.deck = [card, 'siam', 'bath', 'siam', card];
      g.drainEvents();
      go(g);
      const events = g.drainEvents();
      assert.equal(g.hand('a').includes('bath'), card === 'bath', way);
      const mine = events.find((e) => e.t === 'draw').only.a;
      assert.deepEqual(mine, card === 'bath' ? { card, kept: true, other: false } : { card });
      return ['b', 'c', 'd'].map((id) => {
        const { baths, ...view } = g.view(id);
        return { view, events: events.map(({ only, ...e }) => ({ ...e, ...only?.[id] })) };
      });
    };
    assert.deepEqual(seenBy('bath'), seenBy('korat'), `${way} ${turnsLeft}`);
  }
});

test('ซุกขันเงียบ: หยิบการ์ดคว่ำได้ทุกใบที่เห็น และความลับย้ายตามมือที่สลับไป', () => {
  for (let i = 0; i < 3; i++) {
    const g = stashTable({ a: ['stash', 'siam'], b: ['sneak'] }, ['korat', 'bath']);
    g.play('b', { card: 'sneak', target: 'a' });
    g.tick();
    assert.equal(g.view('b').players[0].count, 3); // siam + ขัน + การ์ดซุกขันที่ใช้ไปแล้ว
    assert.equal(g.view('a').players[0].count, 2); // เจ้าตัวเห็นเท่าที่มีจริง
    g.rob('b', i);
    assert.ok(g.hand('b').includes('siam') || g.splash?.from === 'a', `ใบที่ ${i}`);
  }
  const g = stashTable({ a: ['stash', 'trade'], b: ['siam'], c: ['korat'] }, ['manee', 'manee', 'manee', 'bath']);
  g.draw('b');
  g.draw('c');
  g.drainEvents();
  g.play('a', { card: 'trade', target: 'c' });
  g.tick();
  assert.deepEqual(g.drainEvents().find((e) => e.t === 'trade').only, { c: { bath: true } }); // คนที่ได้ขันไปต้องรู้ตัว คนเดียว
  assert.deepEqual([g.cover, g.view('b').players.map((p) => p.count), g.discard], [{ c: 1 }, [2, 2, 2], ['trade']]);
});

test('ซุกขัน: เล่นเอง ใช้เป็นคู่ หรือใช้ในชุด 5 แบบไม่ได้', () => {
  const g = table({ a: ['stash', 'bath', 'bath', 'siam', 'korat', 'manee', 'copper'], b: ['siam'], c: [] }, ['siam', 'bath']);
  g.discard = ['siam'];
  assert.throws(() => g.play('a', { card: 'stash' }), RuleError);
  assert.throws(() => g.play('a', { card: 'bath' }), RuleError);
  assert.throws(() => g.play('a', { card: 'bath', n: 2, target: 'b' }), RuleError);
  assert.throws(() => g.play('a', { set: ['bath', 'siam', 'korat', 'manee', 'copper'], want: 'siam' }), RuleError);
  assert.equal(g.hand('a').length, 7);
});

test('ซุกขัน: ใครมาหยิบ ขอ หรือสลับมือเอาขันไป คนนั้นโดนแทน', () => {
  const ways = {
    sneak: (g) => { g.play('b', { card: 'sneak', target: 'a' }); g.tick(); g.rob('b', 0); },
    pair: (g) => { g.play('b', { card: 'siam', n: 2, target: 'a' }); g.tick(); },
    beg: (g) => { g.play('b', { card: 'beg', target: 'a' }); g.tick(); g.give('a', 'bath'); },
    trade: (g) => { g.play('b', { card: 'trade', target: 'a' }); g.tick(); },
  };
  for (const [way, take] of Object.entries(ways)) {
    const cards = way === 'pair' ? ['siam', 'siam'] : [way];
    const wet = stashTable({ b: [...cards] }, ['korat', 'bath']);
    take(wet);
    assert.deepEqual(wet.splash, { by: 'b', saved: false, kept: false, from: 'a' }, way);
    assert.ok(wet.drainEvents().every((e) => e.t !== 'steal' && e.t !== 'give'));
    wet.tick();
    assert.deepEqual([wet.turn, wet.out, wet.bathsInDeck(), wet.stashed('a')], ['c', ['b'], 1, 0], way);
    assert.ok(wet.discard.includes('stash') && wet.shown('a') === wet.hand('a').length, way); // ความลับแตกแล้ว

    const dry = stashTable({ b: ['escape', ...cards] }, ['korat', 'bath']);
    take(dry);
    dry.tick();
    if (way === 'trade') { // หนีทันของ b ไปอยู่กับ a แล้ว
      assert.deepEqual([dry.out, dry.hand('a')], [['b'], ['escape']]);
      continue;
    }
    assert.equal(dry.phase, 'hide', way);
    dry.hide('b', 0);
    assert.deepEqual([dry.turn, dry.deck], ['c', ['bath', 'korat', 'bath']], way);
  }
});

test('ซุกขัน: คนที่ซุกอยู่ไปสลับมือเอง เพื่อนได้ขันไปถือเฉยๆ ไม่โดน', () => {
  const g = stashTable({ a: ['stash', 'trade'], b: ['siam'], c: ['korat'] }, ['manee', 'manee', 'manee', 'bath']);
  g.draw('b');
  g.draw('c');
  g.play('a', { card: 'trade', target: 'c' });
  g.tick();
  assert.deepEqual([g.phase, g.turn, g.hand('a'), g.hand('c')], ['play', 'a', ['korat', 'manee'], ['bath']]);
});

test('ซุกขัน: ในกองไม่เหลือขัน คนซุกตกรอบ หรือโดนสะบัดน้ำ ขันหล่นกลับเข้ากอง', () => {
  const g = stashTable({ b: ['stash'] }, ['bath', 'siam', 'siam', 'siam']);
  g.draw('b'); // ทั้ง 2 ใบอยู่ในมือหมดแล้ว
  assert.deepEqual([g.turn, g.bathsInDeck(), g.stashed('a'), g.stashed('b')], ['c', 2, 0, 0]);
  assert.deepEqual(g.drainEvents().filter((e) => e.t === 'fell').map((e) => e.by), ['a', 'b']);

  const h = stashTable({}, ['siam', 'siam', 'bath']);
  h.draw('b');
  h.draw('c');
  h.draw('a');
  h.tick();
  assert.deepEqual([h.out, h.bathsInDeck()], [['a'], 1]);

  const p = dryTable({ a: ['bath'], b: [] }, ['siam', 'siam', 'siam', 'bath'], ['d']);
  p.prank('d', 'a');
  p.draw('a');
  p.hands.a = ['bath'];
  p.pranks = [{ by: 'd', target: 'a' }];
  p.deck = ['siam', 'bath'];
  p.draw('b');
  assert.deepEqual([p.hand('a'), p.bathsInDeck(), p.discard.includes('bath')], [[], 2, false]);
});

test('เล่นสุ่มทุกท่าพร้อมการ์ดเสริม: ขันครบเสมอ ในกองมีขันทุกตา การ์ดที่ปิดไว้ไม่โผล่ และเกมจบ', () => {
  const met = new Set();
  for (let seed = 1; seed <= 2400; seed++) {
    const rand = seeded(seed);
    const pick = (list) => list[Math.floor(rand() * list.length)];
    const extras = [[], ['stash'], ['dryer'], EXTRAS, ['orange', 'dryer'], ['laser', 'stash'], ['zoom', 'stash'], ['parcel', 'stash'], ['bullseye', 'stash']][seed % 9];
    let g = new Game(ids(2 + (seed % 14)), { rand, extras, length: seed % 3 ? 'quick' : 'normal' });
    for (const id of g.order) g.hands[id].push(...extras, ...extras);
    let steps = 0;
    while (g.phase !== 'over') {
      assert.ok(++steps < 6000, `seed ${seed} ไม่จบ`);
      const { turn, phase } = g;
      const wet = g.out.find((id) => g.prankState(id) === 'ready');
      try {
        const roll = rand();
        if (roll < 0.004) g.forfeit(pick(g.order));
        else if (wet && roll < 0.08) g.prank(wet, rand() < 0.5 ? null : pick(g.alive));
        else if (phase === 'hide') g.hide(g.hider, Math.floor(rand() * (g.deck.length + 1)));
        else if (phase === 'sneak') g.rob(turn, Math.floor(rand() * g.shown(g.sneak.target)));
        else if (phase === 'favor') g.give(g.favor.target, pick(g.hand(g.favor.target)));
        else if (phase === 'pending' && roll < 0.3) g.nope(pick(g.alive));
        else if (phase === 'play' && roll < 0.65) {
          const card = pick(g.hand(turn)) ?? 'peek';
          const n = pick([1, 1, 2, 3]);
          g.play(turn, { card, n, target: pick(g.order), want: pick(HAND_TYPES) });
        } else if (phase === 'play' && roll < 0.7) g.play(turn, { set: shuffle([...new Set(g.hand(turn))], rand).slice(0, 5), want: pick(g.discard) });
        else g.tick();
      } catch (err) {
        if (!(err instanceof RuleError)) throw err;
      }
      const where = `seed ${seed} step ${steps} ${g.phase}`;
      for (const e of g.drainEvents()) met.add(e.only && Object.values(e.only).some((x) => x.kept) ? 'quiet' : e.kept ? 'kept' : e.from ? 'trap' : e.t);
      const all = [...g.deck, ...g.discard, ...Object.values(g.hands).flat()];
      for (const t of EXTRAS) if (!extras.includes(t)) assert.ok(!all.includes(t), `${where} มี ${t}`);
      assert.ok(all.every((c) => typeof c === 'string') && !g.discard.includes('bath'), where);
      assert.equal(g.alive.length + g.out.length, g.order.length, where);
      if (g.phase === 'over') break;
      const held = ['splash', 'hide'].includes(g.phase) ? 1 : 0;
      assert.equal(Boolean(g.hider), g.phase === 'hide', where);
      assert.equal(Boolean(g.show), g.phase === 'show', where);
      const hidden = g.alive.reduce((sum, id) => sum + g.stashed(id), 0);
      assert.equal(g.bathsInDeck() + hidden + held, g.alive.length - 1, where);
      if (!held) assert.ok(g.bathsInDeck() > 0, where);
      for (const [id, n] of Object.entries(g.cover)) assert.ok(n > 0 && n <= g.stashed(id) && g.alive.includes(id), `${where} cover`);
      assert.ok(held || g.alive.includes(g.turn), where); // เจ้าของเทิร์นตกรอบหรือออกไประหว่างที่คนอื่นถือขันอยู่ได้
      assert.ok(g.alive.includes(g.next()), where);
      assert.ok(g.next() !== g.turn, where);
      if (steps % 40 === 0) g = Game.from(JSON.parse(JSON.stringify(g)), rand); // เหมือนเก็บใน Redis แล้วปลุกกลับมา
    }
    assert.deepEqual([...g.out, g.winner].sort(), [...g.order].sort());
  }
  for (const t of ['quiet', 'kept', 'trap', 'stashed', 'fell', 'revive', 'fizzle', 'prank', 'left', 'win', 'show', 'orange', 'bullseye', 'zoom', 'parcel']) assert.ok(met.has(t), t);
});

/** เล่นการ์ดที่ต้องโชว์ แล้วเดินไปถึงตอนโชว์ rolls = ผลสุ่มที่อยากได้ */
function onStage(g, by, card, rolls = []) {
  g.play(by, { card });
  const { rand } = g;
  g.rand = () => rolls.shift() ?? rand();
  g.tick();
  assert.equal(g.phase, 'show');
  assert.equal(g.actor(), null);
  return g.view(by).show;
}

test('แมวส้ม: สุ่มได้ครบ 4 แบบ และแต่ละแบบมีผลถูกต้อง', () => {
  const start = () => table({ a: ['orange'], b: ['korat'], c: [] }, ['siam', 'manee', 'copper', 'bath', 'bath']);
  let g = start();
  assert.deepEqual(onStage(g, 'a', 'orange', [0]), { kind: 'orange', by: 'a', to: null, got: 'peek' });
  assert.throws(() => g.draw('a'), RuleError);
  g.tick();
  assert.deepEqual([g.turn, g.phase, g.view('a').spy.cards], ['a', 'play', ['siam', 'manee', 'copper']]);
  assert.equal(g.view('b').spy, null);

  g = start();
  assert.deepEqual(onStage(g, 'a', 'orange', [0.3, 0]), { kind: 'orange', by: 'a', to: 'b', got: 'steal' });
  g.tick();
  assert.deepEqual([g.turn, g.hand('a'), g.hand('b')], ['a', ['korat'], []]);

  g = start();
  assert.equal(onStage(g, 'a', 'orange', [0.6]).got, 'sleep');
  g.tick();
  assert.deepEqual([g.turn, g.deck.length], ['b', 5]);

  g = start();
  assert.equal(onStage(g, 'a', 'orange', [0.9]).got, 'more');
  g.tick();
  assert.deepEqual([g.turn, g.turnsLeft, g.view('a').spun], ['a', 2, true]);
  g.draw('a');
  assert.equal(g.turn, 'a');
  g.draw('a');
  assert.deepEqual([g.turn, g.turnsLeft, g.spun], ['b', 1, false]);

  g = table({ a: ['orange'], b: [], c: [] }, ['siam', 'bath', 'bath']); // ไม่มีใครมีการ์ดให้หยิบ
  assert.notEqual(onStage(g, 'a', 'orange', [0.3]).got, 'steal');
});

test('แมวส้ม: เพื่อนที่จะโดนหยิบออกไปก่อน หรือโดนเมิน ก็ไม่พัง', () => {
  const g = table({ a: ['orange'], b: ['korat'], c: [] }, ['siam', 'manee', 'bath', 'bath']);
  onStage(g, 'a', 'orange', [0.3, 0]);
  g.forfeit('b');
  assert.equal(g.phase, 'show');
  g.tick();
  assert.deepEqual([g.turn, g.phase, g.bathsInDeck()], ['a', 'play', 1]);
  const h = table({ a: ['orange'], b: ['ignore'], c: [] }, ['siam', 'bath', 'bath']);
  h.play('a', { card: 'orange' });
  h.nope('b');
  h.tick();
  assert.deepEqual([h.turn, h.phase, h.show], ['a', 'play', null]);
});

test('เลเซอร์แดง: คนที่โดนชี้จั่วแทน แล้ววงเดินต่อจากคนเล่น', () => {
  let g = table({ a: ['laser'], b: [], c: [] }, ['siam', 'bath', 'bath']);
  assert.equal(onStage(g, 'a', 'laser', [0.99]).to, 'c');
  g.tick();
  assert.deepEqual([g.hand('c'), g.hand('a'), g.turn], [['siam'], [], 'b']);

  g = table({ a: ['laser'], b: [], c: [] }, ['siam', 'bath', 'bath']); // หยุดที่ตัวเอง
  assert.equal(onStage(g, 'a', 'laser', [0]).to, 'a');
  g.tick();
  assert.deepEqual([g.hand('a'), g.turn], [['siam'], 'b']);

  g = table({ a: ['laser'], b: [], c: [] }, ['siam', 'bath', 'bath']); // โดนโบ้ยมา 2 เทิร์น ใช้ไปแค่เทิร์นเดียว
  g.turnsLeft = 2;
  onStage(g, 'a', 'laser', [0.5]);
  g.tick();
  assert.deepEqual([g.hand('b'), g.turn, g.turnsLeft], [['siam'], 'a', 1]);
});

test('เลเซอร์แดง: คนที่โดนชี้เจอขัน ตกรอบเองหรือได้ซ่อนขันเอง', () => {
  let g = table({ a: ['laser'], b: [], c: [] }, ['bath', 'siam', 'bath']);
  onStage(g, 'a', 'laser', [0.99]);
  g.tick();
  assert.equal(g.splash.by, 'c');
  g.tick();
  assert.deepEqual([g.out, g.turn, g.phase, g.bathsInDeck()], [['c'], 'b', 'play', 1]);

  const held = () => {
    const t = table({ a: ['laser'], b: [], c: ['escape'] }, ['bath', 'siam', 'bath']);
    onStage(t, 'a', 'laser', [0.99]);
    t.tick();
    t.tick();
    assert.deepEqual([t.phase, t.turn, t.actor(), t.view('b').hider], ['hide', 'a', 'c', 'c']);
    return t;
  };
  g = held();
  assert.throws(() => g.hide('a', 0), RuleError);
  g.hide('c', 0);
  assert.deepEqual([g.turn, g.deck[0], g.bathsInDeck(), g.hider], ['b', 'bath', 2, null]);

  g = held(); // คนเล่นออกไประหว่างที่เพื่อนซ่อนขัน
  g.forfeit('a');
  assert.deepEqual([g.phase, g.actor(), g.bathsInDeck()], ['hide', 'c', 0]);
  g.tick();
  assert.deepEqual([g.phase, g.turn, g.bathsInDeck()], ['play', 'b', 1]);

  g = held(); // คนที่ถือขันอยู่ออกไปเอง
  g.forfeit('c');
  assert.deepEqual([g.phase, g.turn, g.hider, g.bathsInDeck()], ['play', 'b', null, 1]);

  g = table({ a: ['laser'], b: [], c: [] }, ['siam', 'bath', 'bath']); // โดนชี้แล้วออกไปก่อนจั่ว
  onStage(g, 'a', 'laser', [0.99]);
  g.forfeit('c');
  g.tick();
  assert.deepEqual([g.phase, g.turn, g.deck.length], ['play', 'b', 2]);
});

/** โต๊ะ 4 คน เรา → บี → ซี → ดี */
function four(hands, deck, more = {}) {
  const g = new Game(['a', 'b', 'c', 'd'], { rand: seeded(1) });
  return Object.assign(g, { order: ['a', 'b', 'c', 'd'], turn: 'a', hands: { a: [], b: [], c: [], d: [], ...hands }, deck, events: [], ...more });
}

test('แมวเป้า: คนที่ 2 ถัดไปจั่วแทน แล้วเป็นตาคนถัดไปตามเดิม', () => {
  const play = (more, hands) => {
    const g = four({ a: ['bullseye'], ...hands }, ['siam', 'bath', 'bath', 'bath'], more);
    const aim = g.view('a').second;
    g.play('a', { card: 'bullseye' });
    assert.equal(g.pending.target, aim); // ทุกคนเห็นตั้งแต่ตอนรอเมินว่าใครจะโดน
    g.tick();
    assert.deepEqual(g.view('d').show, { kind: 'bullseye', by: 'a', to: aim, got: null });
    g.tick();
    const got = g.order.filter((p) => g.hand(p).includes('siam'));
    assert.deepEqual([got, g.hand('a'), g.phase], [[aim], [], 'play']);
    return [aim, g.turn, g.turnsLeft];
  };
  assert.deepEqual(play(), ['c', 'b', 1]);
  assert.deepEqual(play({ dir: -1 }), ['c', 'd', 1]); // ย้อนทาง: ดี ซี
  assert.deepEqual(play({ order: ['a', 'b', 'c', 'd'], dir: -1, alive: ['a', 'b', 'd'], out: ['c'] }), ['b', 'd', 1]);
  assert.deepEqual(play({ alive: ['a', 'c', 'd'], out: ['b'] }), ['d', 'c', 1]); // คนเปียกไม่นับ
  assert.deepEqual(play({ alive: ['a', 'c'], out: ['b', 'd'] }), ['c', 'c', 1]); // เหลือ 2 คน อีกคนจั่วแทน
  assert.deepEqual(play({ turnsLeft: 2 }), ['c', 'a', 1]); // โดนโบ้ยมา 2 เทิร์น ใช้ไปแค่เทิร์นเดียว
  assert.deepEqual(play({ sub: 'b' }), ['d', 'c', 1]); // เพิ่งโดนบีเป่าขน กำลังเล่นแทนตาบี ตาต่อไปคือซี
  assert.deepEqual(play({ sub: 'c', alive: ['a', 'c', 'd'], out: ['b'] }), ['c', 'd', 1]); // ไม่วนกลับมาโดนคนเล่นเอง
});

test('แมวเป้า: เป้าเจอขันโดนเอง เมินได้ และคนออกกลางทางเกมไม่ค้าง', () => {
  const start = (hands = {}, deck = ['bath', 'siam', 'bath', 'bath']) => {
    const g = four({ a: ['bullseye'], ...hands }, deck);
    g.play('a', { card: 'bullseye' });
    return g;
  };
  let g = start();
  g.tick();
  g.tick();
  assert.equal(g.splash.by, 'c');
  g.tick();
  assert.deepEqual([g.out, g.turn, g.phase], [['c'], 'b', 'play']);

  g = start({ c: ['escape'] }); // มีหนีทัน ซ่อนขันเอง
  for (let i = 0; i < 3; i++) g.tick();
  assert.deepEqual([g.phase, g.actor()], ['hide', 'c']);
  g.hide('c', 0);
  assert.deepEqual([g.turn, g.deck[0], g.alive.length], ['b', 'bath', 4]);

  g = start({ c: ['stash'] }); // ซุกขันต้องเงียบ
  g.tick();
  g.drainEvents();
  g.tick();
  assert.deepEqual(g.drainEvents().map((e) => [e.t, Object.keys(e.only ?? {})]), [['bullseye', []], ['draw', ['c']]]);
  assert.deepEqual([g.hand('c'), g.turn], [['bath'], 'b']);

  g = start({ c: ['ignore'] });
  g.nope('c');
  g.tick();
  assert.deepEqual([g.phase, g.turn, g.turnsLeft, g.deck.length], ['play', 'a', 1, 4]); // โดนเมิน ยังต้องจั่วเอง

  g = start(); // เป้าออกไประหว่างรอเมิน เลื่อนไปคนที่ 2 คนใหม่
  g.forfeit('c');
  g.tick();
  assert.equal(g.show.to, 'd');

  for (const [who, turn] of [['c', 'b'], ['a', 'b'], ['b', 'c']]) { // ออกไปตอนเป้ากำลังลอย
    g = start({}, ['siam', 'siam', 'bath', 'bath', 'bath']);
    g.tick();
    g.forfeit(who);
    g.tick();
    assert.deepEqual([g.phase, g.alive.includes(g.turn)], ['play', true], who);
    if (who !== 'a') assert.equal(g.turn, turn);
  }
});

test('แมวดีดตีสาม: ส่งการ์ดทั้งมือให้คนถัดไปตามทิศ แล้วยังเป็นตาเดิม', () => {
  for (const [dir, want] of [[1, [['manee'], ['siam'], ['korat', 'korat']]], [-1, [['korat', 'korat'], ['manee'], ['siam']]]]) {
    const g = table({ a: ['siam', 'zoom'], b: ['korat', 'korat'], c: ['manee'] }, ['siam', 'bath', 'bath']);
    g.dir = dir;
    onStage(g, 'a', 'zoom');
    g.tick();
    assert.deepEqual([g.hand('a'), g.hand('b'), g.hand('c')], want);
    assert.deepEqual([g.turn, g.phase, g.turnsLeft], ['a', 'play', 1]);
    assert.equal(g.drainEvents().find((e) => e.t === 'zoom').only.b.from, dir > 0 ? 'a' : 'c');
  }
});

test('แมวดีดตีสาม: ได้ขันที่ซุกไว้พร้อมกันหลายคน โดนทีละคนจนครบ แล้วกลับมาตาเดิม', () => {
  const make = () => {
    const g = new Game(['a', 'b', 'c', 'd', 'e'], { extras: EXTRAS, rand: seeded(3) });
    Object.assign(g, {
      order: ['a', 'b', 'c', 'd', 'e'], turn: 'a', events: [], deck: ['siam', 'bath'],
      hands: { a: ['zoom', 'bath'], b: ['escape', 'bath', 'bath'], c: ['siam'], d: [], e: ['stash', 'siam'] },
    });
    return g;
  };
  // a -> b ได้ขัน 1, b -> c ได้ขัน 2 (โดนทีเดียว อีกใบหล่นเข้ากอง) พร้อมหนีทันของ b
  const g = make();
  onStage(g, 'a', 'zoom');
  g.tick();
  assert.deepEqual([g.phase, g.splash.by, g.splash.from, g.splash.saved], ['splash', 'b', 'a', false]);
  g.tick();
  assert.deepEqual([g.out, g.phase, g.splash.by, g.splash.from, g.splash.saved], [['b'], 'splash', 'c', 'b', true]);
  g.tick();
  assert.deepEqual([g.phase, g.actor(), g.view('c').stay], ['hide', 'c', true]);
  g.hide('c', 0);
  assert.deepEqual([g.phase, g.turn, g.turnsLeft, g.stay, g.bathsInDeck(), g.alive.length], ['play', 'a', 1, false, 3, 4]);

  // คนเล่นการ์ดเองตกรอบ: ที่เหลือโดนต่อจนครบ แล้วไปตาคนถัดไป
  const h = make();
  Object.assign(h.hands, { a: ['zoom'], b: ['bath'], c: ['siam'], d: ['siam'], e: ['bath', 'bath'] });
  onStage(h, 'a', 'zoom');
  h.tick();
  assert.equal(h.splash.by, 'a');
  h.tick();
  assert.deepEqual([h.out, h.splash.by], [['a'], 'c']);
  h.tick();
  assert.deepEqual([h.out, h.phase, h.turn, h.bathsInDeck()], [['a', 'c'], 'play', 'b', 2]);
});

test('กล่องพัสดุ: ทุกคนที่มีการ์ดได้ของคนอื่น จำนวนเท่าเดิม และรู้เฉพาะของตัวเอง', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const g = table({ a: ['parcel', 'siam'], b: ['korat'], c: ['manee'] }, ['siam', 'bath', 'bath']);
    g.rand = seeded(seed);
    onStage(g, 'a', 'parcel');
    g.tick();
    const now = [g.hand('a'), g.hand('b'), g.hand('c')];
    assert.ok(now.every((h) => h.length === 1));
    assert.ok(now[0][0] !== 'siam' && now[1][0] !== 'korat' && now[2][0] !== 'manee');
    assert.deepEqual([g.turn, g.phase], ['a', 'play']);
    const ev = g.drainEvents().find((e) => e.t === 'parcel');
    assert.deepEqual(ev.only.b, { card: now[1][0], gave: 'korat' });
    assert.ok(!('card' in ev) && ev.n === 3);
  }
  const alone = table({ a: ['parcel', 'siam'], b: [], c: [] }, ['siam', 'bath', 'bath']);
  assert.throws(() => alone.play('a', { card: 'parcel' }), RuleError);
  assert.deepEqual(alone.hand('a'), ['parcel', 'siam']);
});

test('กล่องพัสดุ: ได้ขันที่เพื่อนซุกไว้ก็โดน แล้วยังเป็นตาเดิม', () => {
  const g = table({ a: ['parcel', 'siam'], b: ['bath'], c: [] }, ['siam', 'bath']);
  onStage(g, 'a', 'parcel');
  g.tick();
  assert.deepEqual([g.splash.by, g.splash.from, g.hand('b')], ['a', 'b', ['siam']]);
  g.tick();
  assert.deepEqual([g.out, g.turn, g.phase, g.bathsInDeck()], [['a'], 'b', 'play', 1]);

  const h = table({ a: ['parcel', 'bath'], b: ['stash'], c: [] }, ['siam', 'bath']);
  onStage(h, 'a', 'parcel');
  h.tick();
  assert.deepEqual([h.splash.by, h.splash.kept, h.hand('a')], ['b', false, ['stash']]); // ซุกขันของ b เพิ่งถูกส่งไปให้ a
  h.tick();
  assert.deepEqual([h.out, h.turn, h.phase], [['b'], 'a', 'play']);
});

test('ซ่อนขันแล้วต้องจั่วอีก: บอกเจ้าตัวคนเดียวว่าขันที่เจอเป็นคนละใบ และไม่บอกผิดเมื่อกองถูกยุ่ง', () => {
  const start = (deck) => {
    const g = new Game(['a', 'b', 'c', 'd']);
    Object.assign(g, { turn: 'a', turnsLeft: 2, deck: [...deck], hands: { a: ['escape', 'escape', 'siam'], b: [], c: [], d: [] } });
    g.drainEvents();
    return g;
  };
  const last = (g, t) => g.drainEvents().findLast((e) => e.t === t);

  let g = start(['bath', 'bath', 'siam', 'korat', 'bath']);
  g.draw('a');
  assert.equal(last(g, 'bath').only, null);
  g.tick();
  g.hide('a', 1);
  assert.deepEqual(last(g, 'hidden'), { t: 'hidden', by: 'a', only: { a: { pos: 1 } } });
  assert.deepEqual(g.deck, ['bath', 'bath', 'siam', 'korat', 'bath']);
  g.draw('a');
  const { other, only } = last(g, 'bath');
  assert.equal(other, undefined); // คนอื่นไม่เห็น
  assert.deepEqual(only, { a: { other: true } });

  g = start(['bath', 'siam', 'bath']); // จั่วเจอใบที่ตัวเองซ่อนเอง
  g.draw('a');
  g.tick();
  g.hide('a', 0);
  g.draw('a');
  assert.equal(last(g, 'bath').only, null);

  g = start(['bath', 'bath', 'siam', 'korat']); // กองโดนสับไปแล้ว ไม่รู้ว่าใบไหน ก็ไม่บอก
  g.draw('a');
  g.tick();
  g.hide('a', 1);
  g.spoil('scratch', 'b');
  g.draw('a');
  assert.equal(last(g, 'bath').only, null);

  g = start(['bath', 'siam', 'korat', 'bath']); // ล้วงใต้กองเจออีกใบ
  g.draw('a');
  g.tick();
  g.hide('a', 2);
  g.drawFrom('a', true);
  assert.deepEqual(last(g, 'bath').only, { a: { other: true } });
});
