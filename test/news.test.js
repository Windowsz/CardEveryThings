import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NEWS, unseen } from '../public/js/news.js';
import { DECK } from '../public/games/dog/cards.js';
import { CARDS } from '../public/games/maew/cards.js';

test('ประกาศของใหม่: รหัสไม่ซ้ำ ข้อความครบ การ์ดที่อ้างถึงมีจริง', () => {
  assert.equal(new Set(NEWS.map((n) => n.id)).size, NEWS.length);
  for (const n of NEWS) {
    assert.ok(n.id && n.title && n.text);
    for (const c of n.cards ?? []) assert.ok(n.game === 'dog' ? DECK.includes(c) : CARDS[c], c);
  }
});

test('ประกาศของใหม่: นับเฉพาะอันที่เครื่องนี้ยังไม่เคยเห็น', () => {
  assert.equal(unseen(NEWS[0].id), 0);
  assert.equal(unseen(NEWS[2].id), 2);
  assert.equal(unseen(null), 1);
  assert.equal(unseen('อันที่ลบไปแล้ว'), NEWS.length);
});
