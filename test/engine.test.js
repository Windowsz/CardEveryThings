import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game, RuleError, shuffle } from '../public/shared/engine.js';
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
        else if (phase === 'hide') g.hide(turn, pick([0, 1, 2, deck.length]));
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
  assert.deepEqual(g.splash, { by: 'a', saved: true });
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
  for (const key of ['dir', 'pranks', 'pranked', 'sneak', 'spied']) delete data[key];
  const g = Game.from(data, seeded(4));
  while (g.phase !== 'over') {
    for (const id of g.out) if (g.prankState(id) === 'ready') g.prank(id);
    g.tick();
  }
  assert.equal(g.out.length, 3);
});
