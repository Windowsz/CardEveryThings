// ค่ากลางที่ทุกเกมและห้องใช้ร่วมกัน
export const MAX_PLAYERS = 15; // คนในห้อง แต่ละเกมกำหนดจำนวนคนเล่นของตัวเองได้ ดู min/max ใน rules.js
export const TURN_SECS = [15, 30, 60];
export const LENGTHS = { quick: 'เร็ว', normal: 'ปกติ' };

export const EMOTES = ['เมี้ยว!', '555', 'ฝากไว้ก่อนเถอะ', 'รอดแล้ว!', 'เร็วๆ หน่อย', 'ขอโทษน้า',
  'กากๆ', 'บ๊ายบายนะจ้ะ', 'ไหวป่าวน้อง', 'ก็มาดิค๊าบ', 'สบายๆป่ะ', 'โดนแน่ อิอิ', 'ไม่ร้องน๊า โอ๋เอ๋ โอ๋เอ๋',
  'เอาเรื่อง', 'อย่าแม้แต่จะคิด', 'สำนึกบุญคุณฉันด้วยนะ',
];

export const BOT_NAMES = [
  'โมจิ', 'ชาเย็น', 'หมูแฮม', 'เฉาก๊วย', 'ถุงเงิน', 'บัวลอย', 'ข้าวปั้น', 'กะทิ',
  'ทองหยอด', 'มะลิ', 'ถั่วดำ', 'ส้มจี๊ด', 'น้ำพริก', 'ปาท่องโก๋', 'ลูกชุบ',
];

/** เล่นผิดกติกา ข้อความนี้ส่งให้ผู้เล่นเห็นได้เลย */
export class RuleError extends Error {}

export const need = (ok, msg) => {
  if (!ok) throw new RuleError(msg);
};

export function secureRandom() {
  return globalThis.crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}

export function shuffle(list, rand) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
