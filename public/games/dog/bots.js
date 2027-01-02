// บอทเห็นเฉพาะสิ่งที่ผู้เล่นคนหนึ่งเห็น (game.view) ไม่แอบดูไพ่คนอื่น
import { fits, parse, SUIT_KEYS } from './cards.js';

const pickFrom = (list, rand) => list[Math.floor(rand() * list.length)];
const NEAR = 2; // คนถัดไปเหลือไม่เกินนี้ ต้องรีบสกัด
const LOADED = 10; // คนถัดไปถือเยอะขนาดนี้แล้ว ไม่ซ้ำเติมถ้ามีใบอื่นให้วาง

/** คนถัดไปถือกี่ใบ */
function nextCount({ players, turn, dir }) {
  const { length } = players;
  let i = players.findIndex((p) => p.id === turn);
  do i = (i + dir + length) % length; while (!players[i].alive);
  return players[i].count;
}

/** สีที่ตัวเองถือเยอะสุด */
function bestSuit(hand, rand) {
  const count = (s) => hand.filter((c) => c.startsWith(s)).length;
  const most = Math.max(...SUIT_KEYS.map(count));
  return pickFrom(SUIT_KEYS.filter((s) => count(s) === most), rand);
}

export function decide(view, rand) {
  const { hand, drew, owed } = view;
  const can = (drew ? [drew] : hand).filter((c) => fits(c, view));
  const choose = (card) => {
    const rest = [...hand];
    rest.splice(rest.indexOf(card), 1);
    return { a: 'play', card, suit: parse(card).wild ? bestSuit(rest, rand) : undefined };
  };
  if (!can.length) return { a: drew ? 'keep' : 'draw' };
  if (drew || owed) return choose(can[0]);

  const next = nextCount(view);
  const mean = can.filter((c) => parse(c).plus || ['skip', 'turn'].includes(parse(c).face));
  if (next <= NEAR && mean.length) return choose(pickFrom(mean, rand));
  // เก็บใบเลือกสีไว้ใช้ตอนไม่มีทางไป
  const plain = can.filter((c) => !parse(c).wild);
  const soft = next >= LOADED ? plain.filter((c) => !parse(c).plus) : [];
  return choose(pickFrom([soft, plain, can].find((l) => l.length), rand));
}
