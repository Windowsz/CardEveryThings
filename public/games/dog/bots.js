// บอทเห็นเฉพาะสิ่งที่ผู้เล่นคนหนึ่งเห็น (game.view) ไม่แอบดูไพ่คนอื่น
import { fits, parse, SUIT_KEYS } from './cards.js';

const pickFrom = (list, rand) => list[Math.floor(rand() * list.length)];

/** สีที่ตัวเองถือเยอะสุด */
function bestSuit(hand, rand) {
  const count = (s) => hand.filter((c) => c.startsWith(s)).length;
  const most = Math.max(...SUIT_KEYS.map(count));
  return pickFrom(SUIT_KEYS.filter((s) => count(s) === most), rand);
}

export function decide(view, id, rand) {
  const { hand, drew, owed, players, turn } = view;
  const can = (drew ? [drew] : hand).filter((c) => fits(c, view));
  const choose = (card) => {
    const rest = [...hand];
    rest.splice(rest.indexOf(card), 1);
    return { a: 'play', card, suit: parse(card).wild ? bestSuit(rest, rand) : undefined };
  };
  if (!can.length) return { a: drew ? 'keep' : 'draw' };
  if (drew || owed) return choose(can[0]);

  // คนถัดไปใกล้หมดมือ: เอาการ์ดแกล้งออกมาก่อน
  const danger = players.some((p) => p.id !== id && p.id !== turn && p.alive && p.count <= 2);
  const mean = can.filter((c) => parse(c).plus || ['skip', 'turn'].includes(parse(c).face));
  if (danger && mean.length) return choose(pickFrom(mean, rand));
  // เก็บใบเลือกสีไว้ใช้ตอนไม่มีทางไป
  const plain = can.filter((c) => !parse(c).wild);
  return choose(pickFrom(plain.length ? plain : can, rand));
}
