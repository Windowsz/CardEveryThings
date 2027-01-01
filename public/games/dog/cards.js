// การ์ดเกมระวังหมาดุ เขียนเป็นข้อความ "สี-หน้าการ์ด" เช่น "r-7", "g-skip" ใบเลือกสีขึ้นต้นด้วย w
export const SUITS = {
  r: { name: 'แดง', thing: 'ลูกชิ้นปิ้ง' },
  y: { name: 'เหลือง', thing: 'กระดูก' },
  g: { name: 'เขียว', thing: 'ลูกบอล' },
  b: { name: 'ฟ้า', thing: 'รองเท้าแตะ' },
};
export const SUIT_KEYS = Object.keys(SUITS);

/** การ์ดพิเศษ plus = คนถัดไปต้องจั่วกี่ใบ, wild = เลือกสีได้ */
export const SPECIALS = {
  skip: { name: 'คอย', desc: 'สั่งคนถัดไปให้ "คอย" อดเล่น 1 ตา' },
  turn: { name: 'งับหาง', desc: 'วงเล่นย้อนทาง ถ้าเหลือ 2 คน คุณได้เล่นอีกตา' },
  two: { name: 'คาบไป +2', plus: 2, desc: 'คนถัดไปจั่ว 2 ใบ แล้วอดเล่น' },
  sniff: { name: 'ดมกลิ่น', wild: true, desc: 'วางได้ทุกเมื่อ แล้วเลือกสีที่จะเล่นต่อ' },
  pack: { name: 'ยกฝูง +4', wild: true, plus: 4, desc: 'วางได้ทุกเมื่อ เลือกสี แล้วคนถัดไปจั่ว 4 ใบและอดเล่น' },
};

export const parse = (card) => {
  const [suit, face] = card.split('-');
  return { suit, face, ...SPECIALS[face] };
};
export const isCard = (v) => typeof v === 'string' && SET.has(v);

/** วางใบนี้ตอนนี้ได้ไหม (ทั้งเซิร์ฟเวอร์ บอท และหน้าจอใช้ตัวเดียวกัน) */
export function fits(card, { top, suit, owed }) {
  const c = parse(card);
  if (owed) return Boolean(c.plus); // โดนบวกอยู่ วางทับได้เฉพาะการ์ดบวก
  return Boolean(c.wild) || c.suit === suit || c.face === parse(top).face;
}

/** สำรับละ 108 ใบ */
export const DECK = [
  ...SUIT_KEYS.flatMap((s) => [
    `${s}-0`, ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 'skip', 'turn', 'two'].flatMap((f) => [`${s}-${f}`, `${s}-${f}`]),
  ]),
  ...Array(4).fill('w-sniff'), ...Array(4).fill('w-pack'),
];
const SET = new Set(DECK);

const ORDER = [...SET];
export const sortHand = (hand) => [...hand].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));

/** ชื่อบนการ์ด เลขตัวใหญ่อยู่บนภาพแล้ว เลยบอกแค่สี */
export const label = (card) => parse(card).name ?? SUITS[parse(card).suit].name;

/** ชื่ออ่านออกเสียงได้ ใช้ในประวัติการเล่น */
export function cardName(card) {
  const { suit, face, name, wild } = parse(card);
  return wild ? name : `${name ?? face} ${SUITS[suit].name}`;
}
