// รายละเอียดการ์ดทั้งหมด อยากเปลี่ยนชื่อหรือคำอธิบายการ์ด แก้ที่ไฟล์นี้ที่เดียว
export const MAX_PLAYERS = 15;
export const MIN_PLAYERS = 2;

// perDeck = จำนวนใบต่อ 1 สำรับ (ใช้ 1 สำรับต่อผู้เล่น 5 คน), aim = ต้องเลือกเพื่อน 1 คน
// extra = การ์ดเสริม มีเฉพาะห้องที่หัวห้องเปิดไว้
export const CARDS = {
  escape: {
    name: 'หนีทัน',
    desc: 'รอดจากการโดนอาบน้ำ 1 ครั้ง แล้วเอาขันไปซ่อนในกองตรงไหนก็ได้ เกมใช้ให้เองตอนจั่วเจอขัน',
  },
  stash: {
    name: 'ซุกขัน',
    // \u2060 = ห้ามตัดบรรทัดกลางคำว่าซุกขัน
    desc: 'จั่วเจอขันแล้วไม่เปียก เก็บขันไว้ในมือแทน ใครมาหยิบหรือสลับมือเอาไป คนนั้นโดนแทน ไม่ต้องกดใช้เอง ถ้ามีหนีทันด้วย ซุก\u2060ขันจะถูกใช้ก่อน',
    extra: true,
    perDeck: 2,
  },
  ignore: {
    name: 'เมิน',
    desc: 'ยกเลิกการ์ดที่คนอื่นเพิ่งเล่น ใช้ได้แม้ไม่ใช่ตาคุณ และเมินซ้อนเมินได้',
    perDeck: 5,
  },
  pass: {
    name: 'โบ้ย',
    desc: 'จบเทิร์นโดยไม่ต้องจั่ว คนถัดไปต้องเล่นแทน 2 เทิร์น',
    perDeck: 4,
  },
  point: {
    name: 'ชี้เป้า',
    desc: 'จบเทิร์นโดยไม่ต้องจั่ว แล้วเลือกเพื่อน 1 คนให้เล่นแทน 2 เทิร์น',
    aim: true,
    perDeck: 3,
  },
  sleep: {
    name: 'แกล้งหลับ',
    desc: 'จบเทิร์นนี้โดยไม่ต้องจั่ว',
    perDeck: 4,
  },
  reverse: {
    name: 'กลับหลังหัน',
    desc: 'จบเทิร์นนี้โดยไม่ต้องจั่ว แล้ววงเปลี่ยนไปเล่นย้อนทาง',
    perDeck: 3,
  },
  dryer: {
    name: 'ไดร์เป่าขน',
    desc: 'ช่วยเพื่อนที่เปียก 1 คนกลับมาเล่นด้วยกันต่อ เพื่อนได้การ์ดใหม่ 3 ใบ คุณไม่ต้องจั่ว แต่ขันในกองเพิ่ม 1 ใบ',
    aim: true,
    extra: true,
    perDeck: 2,
  },
  peek: {
    name: 'ตาแมว',
    desc: 'แอบส่องการ์ด 3 ใบบนสุดของกองจั่ว',
    perDeck: 5,
  },
  arrange: {
    name: 'ตาทิพย์',
    desc: 'ส่องการ์ด 3 ใบบนสุดของกองจั่ว แล้วเรียงลำดับใหม่ได้ตามใจ',
    perDeck: 3,
  },
  bottom: {
    name: 'ล้วงใต้กอง',
    desc: 'จบเทิร์นด้วยการจั่วใบล่างสุดแทนใบบนสุด แต่ถ้าใบล่างเป็นขันก็โดนเหมือนกัน',
    perDeck: 4,
  },
  scratch: {
    name: 'ตะกุย',
    desc: 'สับกองจั่วใหม่ทั้งกอง',
    perDeck: 4,
  },
  beg: {
    name: 'อ้อน',
    desc: 'เลือกเพื่อน 1 คน เขาต้องเลือกการ์ดให้คุณ 1 ใบ',
    aim: true,
    perDeck: 4,
  },
  sneak: {
    name: 'ย่องเบา',
    desc: 'เลือกหยิบการ์ดจากมือเพื่อน 1 ใบด้วยตัวเอง แต่การ์ดคว่ำอยู่ ไม่รู้ว่าใบไหนเป็นใบไหน',
    aim: true,
    perDeck: 3,
  },
  trade: {
    name: 'สลับมือ',
    desc: 'เลือกเพื่อน 1 คน แล้วแลกการ์ดกันทั้งมือ',
    aim: true,
    perDeck: 2,
  },
  siam: { name: 'วิเชียรมาศ', cat: true, perDeck: 4 },
  korat: { name: 'สีสวาด', cat: true, perDeck: 4 },
  manee: { name: 'ขาวมณี', cat: true, perDeck: 4 },
  copper: { name: 'ศุภลักษณ์', cat: true, perDeck: 4 },
  konja: { name: 'โกนจา', cat: true, perDeck: 4 },
  bath: {
    name: 'อาบน้ำ!',
    desc: 'จั่วเจอแล้วไม่มีการ์ดหนีทัน เปียกและตกรอบทันที',
  },
};

const CAT_DESC = 'แมวไทย ใช้เดี่ยวๆ ไม่ได้ ต้องมีเหมือนกัน 2 ใบขึ้นไป';
for (const c of Object.values(CARDS)) if (c.cat) c.desc = CAT_DESC;

export const TYPES = Object.keys(CARDS);
// การ์ดทุกแบบที่เล่นหรือขอกันได้ (ทุกแบบยกเว้นขันอาบน้ำ)
export const HAND_TYPES = TYPES.filter((t) => t !== 'bath');
export const EXTRAS = TYPES.filter((t) => CARDS[t].extra);
/** การ์ดที่มีในเกมนี้ extras = การ์ดเสริมที่ห้องเปิดไว้ */
export const typesWith = (extras) => HAND_TYPES.filter((t) => !CARDS[t].extra || extras.includes(t));

export const EMOTES = ['เมี้ยว!', '555', 'ฝากไว้ก่อนเถอะ', 'รอดแล้ว!', 'เร็วๆ หน่อย', 'ขอโทษน้า',
  'กากๆ', 'บ๊ายบายนะจ้ะ', 'ไหวป่าวน้อง', 'ก็มาดิค๊าบ', 'สบายๆป่ะ'];

export const LENGTHS = { quick: 'เร็ว', normal: 'ปกติ' };
export const TURN_SECS = [15, 30, 60];
