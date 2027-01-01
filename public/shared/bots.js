// บอทเห็นเฉพาะสิ่งที่ผู้เล่นคนหนึ่งเห็น (game.view) ไม่แอบดูกองจั่วหรือไพ่คนอื่น
import { CARDS } from './cards.js';

export const BOT_NAMES = [
  'โมจิ', 'ชาเย็น', 'หมูแฮม', 'เฉาก๊วย', 'ถุงเงิน', 'บัวลอย', 'ข้าวปั้น', 'กะทิ',
  'ทองหยอด', 'มะลิ', 'ถั่วดำ', 'ส้มจี๊ด', 'น้ำพริก', 'ปาท่องโก๋', 'ลูกชุบ',
];

// การ์ดที่บอทยอมเสียก่อน -> หวงที่สุด
const VALUE = ['bath', 'siam', 'korat', 'manee', 'copper', 'konja', 'scratch', 'bottom', 'zoom', 'parcel', 'beg', 'sneak', 'trade', 'orange', 'peek', 'arrange', 'pass', 'point', 'reverse', 'sleep', 'laser', 'dryer', 'ignore', 'stash', 'escape'];

const pickFrom = (list, rand) => list[Math.floor(rand() * list.length)];

/** บอทจะเมินการ์ดที่เพิ่งเล่นไหม */
export function wantsNope(view, id, rand) {
  const p = view.pending;
  if (!p || p.lastBy === id || !view.hand.includes('ignore')) return false;
  const live = p.nopes % 2 === 0; // การ์ดยังจะมีผลอยู่
  if (p.by === id) return !live && rand() < 0.6;
  if (!live) return false;
  if (p.target === id) return rand() < 0.6;
  if (p.kind === 'zoom') return (view.hand.includes('escape') || view.hand.includes('stash')) && rand() < 0.3;
  return p.kind === 'pass' && view.next === id && rand() < 0.65;
}

/** บอทที่เปียกแล้วจะสะบัดน้ำใส่ใคร (null = ใส่กองจั่ว) */
export function prankTarget(view, rand) {
  const dry = view.players.filter((p) => p.alive && p.count > 0);
  return dry.length && rand() < 0.6 ? pickFrom(dry, rand).id : null;
}

/** view.wet = เพื่อนที่เปียกและยังอยู่ในห้อง, memo = { rev, top } สิ่งที่บอทแอบส่องไว้, played = เล่นไปกี่ใบแล้วในเทิร์นนี้ */
export function decide(view, id, memo, played, rand) {
  const { hand, phase } = view;
  if (phase === 'favor') return { a: 'give', card: VALUE.find((c) => hand.includes(c)) };
  if (phase === 'hide') {
    // คนถัดไปจะเจอทันที ถ้าซ่อนไว้บนสุด
    const pos = rand() < 0.4 ? 0 : Math.floor(rand() * (view.deck + 1));
    return { a: 'hide', pos };
  }
  if (phase === 'sneak') {
    return { a: 'rob', i: Math.floor(rand() * view.players.find((p) => p.id === view.sneak.target).count) };
  }
  if (phase === 'arrange') {
    // ใบปลอดภัยไว้ให้ตัวเอง แล้วดันขันไปให้คนถัดไป
    const at = view.top.map((_, i) => i);
    const safe = at.filter((i) => view.top[i] !== 'bath');
    const baths = at.filter((i) => view.top[i] === 'bath');
    return { a: 'arrange', order: [...safe.slice(0, view.turnsLeft), ...baths, ...safe.slice(view.turnsLeft)] };
  }

  const has = (c) => hand.includes(c);
  const count = (c) => hand.filter((x) => x === c).length;
  const known = memo && memo.rev === view.deckRev ? memo.top : null;
  const risk = known ? (known === 'bath' ? 1 : 0) : view.baths / view.deck;
  const scared = risk > (has('escape') || has('stash') ? 0.45 : 0.18);

  const rivals = view.players.filter((p) => p.alive && p.id !== id);

  if (risk < 1 && risk > 0.12 && !known && has('peek')) return { a: 'play', card: 'peek', n: 1 };
  if (scared) {
    if (has('arrange')) return { a: 'play', card: 'arrange', n: 1 };
    if (has('point')) return { a: 'play', card: 'point', n: 1, target: pickFrom(rivals, rand).id };
    if (has('pass')) return { a: 'play', card: 'pass', n: 1 };
    if (has('dryer') && view.wet?.length) return { a: 'play', card: 'dryer', n: 1, target: pickFrom(view.wet, rand) };
    if (has('laser')) return { a: 'play', card: 'laser', n: 1 };
    if (has('sleep')) return { a: 'play', card: 'sleep', n: 1 };
    if (has('reverse')) return { a: 'play', card: 'reverse', n: 1 };
    if (risk === 1 && has('bottom')) return { a: 'play', card: 'bottom', n: 1 };
    if (risk === 1 && has('scratch')) return { a: 'play', card: 'scratch', n: 1 };
    if (risk < 1 && has('orange')) return { a: 'play', card: 'orange', n: 1 };
  }

  // ไม่มีหนีทันแล้ว: ขอแลกมือกับคนที่มีการ์ดเยอะสุด
  const rich = rivals.reduce((a, b) => (b.count > a.count ? b : a));
  if (has('trade') && !has('escape') && !rich.stash && rich.count >= hand.length) return { a: 'play', card: 'trade', n: 1, target: rich.id };

  // มือตัวเองไม่มีอะไรน่าหวง ค่อยชวนแลกทั้งวง
  if (!has('escape') && !has('stash') && played < 2) {
    if (has('zoom') && rivals.every((p) => !p.stash) && rivals.some((p) => p.count > hand.length)) return { a: 'play', card: 'zoom', n: 1 };
    if (has('parcel') && hand.length > 1 && rivals.some((p) => p.count) && rand() < 0.5) return { a: 'play', card: 'parcel', n: 1 };
  }
  if (has('orange') && !scared && played < 2 && rand() < 0.3) return { a: 'play', card: 'orange', n: 1 };

  const others = rivals.filter((p) => p.count > 0 && !p.stash); // ไม่หยิบจากคนที่ซุกขันไว้
  if (others.length && played < 2 && rand() < 0.5) {
    const target = pickFrom(others, rand).id;
    const cats = [...new Set(hand)].filter((c) => CARDS[c].cat);
    const triple = cats.find((c) => count(c) >= 3);
    if (triple) return { a: 'play', card: triple, n: 3, target, want: 'escape' };
    const pair = cats.find((c) => count(c) >= 2);
    if (pair) return { a: 'play', card: pair, n: 2, target };
    if (has('sneak')) return { a: 'play', card: 'sneak', n: 1, target };
    if (has('beg')) return { a: 'play', card: 'beg', n: 1, target };
  }
  return { a: 'draw' };
}
