// ภาพของเกมระวังหมาดุ: หมาเฝ้าบ้าน ของรักของมัน 4 อย่าง และการ์ดทุกใบ
import { CATS, head, INK, line, star, symbol, thin, use } from '../../js/art.js';
import { parse, SUIT_KEYS, SUITS } from './cards.js';

export const SUIT_COLOR = { r: '#f0524f', y: '#ffcf3f', g: '#48b87c', b: '#4a9be8', w: '#fff4dc' };

// ---------- หมาดุ ----------

const BROWN = { fur: '#b9764a', ear: '#7c4a30', snout: '#f3dcc0' };
const DOG_HEAD = 'M100 30C142 30 160 58 160 98C160 146 136 174 100 174C64 174 40 146 40 98C40 58 58 30 100 30Z';
const flop = (c) => `<path d="M58 48C34 34 14 58 14 98C14 124 34 134 46 116C56 100 52 76 68 60Z" fill="${c}" ${line}/>`;
const both = (html) => `${html}<g transform="matrix(-1 0 0 1 200 0)">${html}</g>`;
const eye = (x, y, r, dx, dy) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" ${line}/><circle cx="${x + dx}" cy="${y + dy}" r="${r * 0.48}" fill="${INK}"/>`;
const teeth = (x, y, w, n) => Array.from({ length: n }, (_, i) => `M${x + (i * w) / n} ${y}l${w / n / 2} 11l${w / n / 2} -11`).join('');

const FACE = {
  // แยกเขี้ยว คิ้วขมวด
  mad: `${eye(74, 92, 15, 4, 3)}${eye(126, 92, 15, -4, 3)}<path d="M50 66L90 84M150 66L110 84" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>`,
  // จ้องขนมบนจมูก ตาเหล่
  wait: `${eye(74, 92, 17, 4, -7)}${eye(126, 92, 17, -4, -7)}`,
  // สงสัย หรี่ตาข้างเดียว
  hmm: `${eye(74, 92, 16, -6, 2)}${eye(126, 92, 16, -6, 2)}<path d="M54 70L92 76" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M110 64Q128 52 146 62" ${line} fill="none"/>`,
  // ตาเหล่มองหางตัวเอง
  chase: `${eye(74, 90, 17, 6, 7)}${eye(126, 90, 17, -6, 7)}<path d="M52 62Q70 50 88 60M112 60Q130 50 148 62" stroke="${INK}" stroke-width="8" stroke-linecap="round" fill="none"/>`,
  // หลับตาดม
  sniff: '<path d="M58 92q16 -14 32 0M110 92q16 -14 32 0" stroke="#1b2340" stroke-width="7" stroke-linecap="round" fill="none"/>',
};
const MUZZLE = {
  mad: `<path d="M68 138Q100 126 132 138Q134 164 100 166Q66 164 68 138Z" fill="#8f2637" ${line}/><path d="${teeth(71, 137, 58, 5)}" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
  chase: `<path d="M64 136Q100 124 136 136Q138 166 100 170Q62 166 64 136Z" fill="#8f2637" ${line}/><path d="${teeth(68, 135, 64, 5)}" fill="#fff" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`,
  wait: `<path d="M84 150Q100 160 116 150" ${thin}/>`,
  hmm: `<path d="M80 154Q98 146 120 150" ${thin}/>`,
  sniff: `<path d="M86 152Q100 158 114 152" ${thin}/>`,
};
const NOSE = `<path d="M82 112Q100 102 118 112Q116 130 100 132Q84 130 82 112Z" fill="${INK}"/><ellipse cx="93" cy="114" rx="5" ry="3" fill="#fff" opacity=".7"/>`;

function dog(mood, { fur, ear, snout } = BROWN) {
  return `${both(flop(ear))}<path d="${DOG_HEAD}" fill="${fur}" ${line}/>
    <path d="M100 100C128 100 142 120 140 142C138 164 120 174 100 174C80 174 62 164 60 142C58 120 72 100 100 100Z" fill="${snout}"/>${FACE[mood]}${MUZZLE[mood]}${NOSE}`;
}
/** ปลอกคอหนาม */
const collar = (c = '#e3202c') => `<path d="M56 166Q100 196 144 166L148 184Q100 216 52 184Z" fill="${c}" ${line}/>${[[70, 184], [100, 193], [130, 184]].map(([x, y]) =>
  `<path d="M${x - 8} ${y + 4}L${x} ${y - 12}L${x + 8} ${y + 4}Z" fill="#fff" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`).join('')}`;
const at = (x, y, s, html, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s}) translate(-100 -100)">${html}</g>`;

// ---------- ของรักของหมา (วาดรอบจุด 0,0 กว้างราว 110) ----------

const THING = {
  r: `<path d="M-58 50L58 -50" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M-58 50L58 -50" stroke="#f0c98a" stroke-width="5" stroke-linecap="round"/>
    ${[[-30, 26], [0, 0], [30, -26]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="23" fill="#b5652f" ${line}/><path d="M${x - 11} ${y - 8}q6 -8 14 -8" stroke="#f0c39a" stroke-width="5" stroke-linecap="round" fill="none"/>`).join('')}`,
  y: `<g transform="rotate(-28)"><path d="M-30 -12H30C26 -34 52 -40 57 -20C76 -18 76 18 57 20C52 40 26 34 30 12H-30C-26 34 -52 40 -57 20C-76 18 -76 -18 -57 -20C-52 -40 -26 -34 -30 -12Z" fill="#fff" ${line}/><path d="M-22 -4H10" stroke="#e7dccb" stroke-width="6" stroke-linecap="round"/></g>`,
  g: `<circle r="48" fill="#d9f25a" ${line}/><path d="M-36 -32C-8 -16 -8 16 -36 32M36 -32C8 -16 8 16 36 32" stroke="${INK}" stroke-width="13" fill="none"/><path d="M-36 -32C-8 -16 -8 16 -36 32M36 -32C8 -16 8 16 36 32" stroke="#fff" stroke-width="6" fill="none"/><circle r="48" fill="none" ${line}/>`,
  b: `<g transform="rotate(24)"><path d="M0 -60C26 -60 36 -40 33 -14C31 4 29 20 29 36C29 52 16 60 0 60C-16 60 -29 52 -29 36C-29 20 -31 4 -33 -14C-36 -40 -26 -60 0 -60Z" fill="#fff" ${line}/>
    <path d="M0 -34C-8 -20 -24 -8 -30 8M0 -34C8 -20 24 -8 30 8" stroke="${INK}" stroke-width="19" stroke-linecap="round" fill="none"/><path d="M0 -34C-8 -20 -24 -8 -30 8M0 -34C8 -20 24 -8 30 8" stroke="#2456a6" stroke-width="10" stroke-linecap="round" fill="none"/></g>`,
};
const thing = (suit, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${THING[suit]}</g>`;

// ---------- การ์ด ----------

// ตัวเลขอยู่ซ้ายบนเสมอ ถือการ์ดเยอะจนต้องซ้อนกันก็ยังอ่านออก
const big = (text, size = 128, y = 104) => `<text x="14" y="${y}" font-family="Pattaya" font-size="${size}" fill="#fff" stroke="${INK}" stroke-width="13" stroke-linejoin="round" paint-order="stroke">${text}</text>`;
const mark = {
  skip: `<g transform="translate(52 58)" fill="none"><circle r="32" stroke="${INK}" stroke-width="24"/><path d="M-21 -21L21 21" stroke="${INK}" stroke-width="24"/><circle r="32" stroke="#fff" stroke-width="13"/><path d="M-21 -21L21 21" stroke="#fff" stroke-width="13"/></g>`,
  turn: `<g transform="translate(51 58)">${[0, 180].map((r) => `<g transform="rotate(${r})"><path d="M-27 13A30 30 0 0 1 15 -26" stroke="${INK}" stroke-width="21" fill="none"/><path d="M8 -48L40 -22L4 -4Z" fill="#fff" ${line}/><path d="M-27 13A30 30 0 0 1 15 -26" stroke="#fff" stroke-width="11" fill="none"/></g>`).join('')}</g>`,
  two: big('+2', 104, 94),
  sniff: `<g transform="translate(52 58)">${SUIT_KEYS.map((s, i) => `<circle cx="${i % 2 ? 19 : -19}" cy="${i < 2 ? -19 : 19}" r="17" fill="${SUIT_COLOR[s]}" ${line}/>`).join('')}</g>`,
  pack: big('+4', 104, 94),
};
const PACK = [
  { fur: '#3a3a4c', ear: '#22222f', snout: '#c9a27c' }, { fur: '#f3dfc0', ear: '#c98f5a', snout: '#fff' }, BROWN,
];
const scene = {
  // ขนมอยู่บนหัว ห้ามขยับจนกว่าจะสั่ง
  skip: () => at(132, 152, 0.7, `${dog('wait')}<g transform="translate(100 20) scale(.74)">${THING.y}</g>`),
  // หันกลับมาอ้าปาก กำลังจะงับหางตัวเอง
  turn: () => `<path d="M196 84C226 110 226 214 176 214H136C118 176 140 84 196 84Z" fill="${BROWN.fur}" ${line}/>${at(132, 96, 0.64, dog('chase'), -8)}
    <path d="M214 204C170 212 140 202 132 178C126 162 118 154 104 152C90 150 78 142 70 130C62 144 66 164 84 172C98 178 100 182 104 192C110 210 130 222 214 224Z" fill="${BROWN.fur}" ${line}/><path d="M70 130C62 144 66 164 84 172C88 166 90 158 92 149C82 145 75 138 70 130Z" fill="#fff" ${line}/>
    <path d="M60 128l-9 -8M55 143l-11 -2" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`,
  // คาบการ์ดไว้ในปาก
  two: () => `${at(134, 132, 0.68, dog('hmm'))}<g ${line}><rect x="92" y="150" width="44" height="62" rx="7" fill="#fff" transform="rotate(-16 114 181)"/><rect x="134" y="150" width="44" height="62" rx="7" fill="#fff" transform="rotate(14 156 181)"/></g>`,
  // จมูกดมกลิ่น 4 สี
  sniff: () => `${at(128, 156, 0.74, dog('sniff'))}<g fill="none" stroke-width="9" stroke-linecap="round">${SUIT_KEYS.map((s, i) =>
    `<path d="M${104 + i * 24} 70q-12 -14 0 -28t0 -28" stroke="${INK}" stroke-width="17"/><path d="M${104 + i * 24} 70q-12 -14 0 -28t0 -28" stroke="${SUIT_COLOR[s]}"/>`).join('')}</g>`,
  // มากันทั้งฝูง
  pack: () => `${at(84, 142, 0.46, dog('mad', PACK[0]), -8)}${at(174, 126, 0.46, dog('mad', PACK[1]), 8)}${at(132, 166, 0.56, dog('mad', PACK[2]))}`,
};

const art = (card) => {
  const { suit, face } = parse(card);
  if (!scene[face]) return `${thing(suit, 132, 128, 1.12)}${big(face)}`;
  return `${scene[face]()}${mark[face]}${suit === 'w' ? '' : thing(suit, 32, 168, 0.4)}`;
};

// ---------- ภาพใหญ่ ----------

/** แมวคาดผมหูหมา ปลอมตัวเนียนๆ */
const disguise = (id, cat, mood) => `${head(id, cat, mood)}<path d="M52 60Q100 24 148 60" stroke="${INK}" stroke-width="15" fill="none" stroke-linecap="round"/><path d="M52 60Q100 24 148 60" stroke="#e3202c" stroke-width="6" fill="none" stroke-linecap="round"/>
  ${both('<g transform="translate(18 2) scale(.72) rotate(6)">' + flop(BROWN.ear) + '</g>')}`;

const grip = (fur, x) => `<g transform="translate(${x} 216)"><rect x="-21" y="-18" width="42" height="62" rx="20" fill="${fur}" ${line}/><path d="M-7 28V38M7 28V38" ${thin}/></g>`;
// แมวปลอมเป็นหมา เกาะกำแพงข้างหมาตัวจริงที่เริ่มสงสัย
const HERO = `<g transform="translate(18 44) scale(.94)">${disguise('dh', CATS[0], 'smug')}</g>${at(300, 128, 1, dog('hmm'))}
  <path d="M-20 214H420V420H-20Z" fill="#dfe7e2" ${line}/><path d="M-20 262H420M60 214V262M200 214V262M340 214V262" ${line} fill="none"/>
  ${grip('#f59a3c', 62)}${grip('#f59a3c', 164)}${grip(BROWN.fur, 250)}${grip(BROWN.fur, 350)}
  <path d="M196 40V10M172 46L156 26M220 46L236 26" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>`;
const COVER = `<path d="${star(100, 92, 104, 82, 16)}" fill="#fff" ${line}/>${at(100, 92, 0.78, `${collar()}${dog('mad')}`)}`;

const CARDS = [...new Set(['w-sniff', 'w-pack', ...SUIT_KEYS.flatMap((s) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 'skip', 'turn', 'two'].map((f) => `${s}-${f}`))])];
export const sprite = () => `${CARDS.map((c) => symbol(`dog-${c}`, art(c))).join('')}${SUIT_KEYS.map((s) => symbol(`thing-${s}`, THING[s], '-66 -66 132 132')).join('')}${
  symbol('dog-mad', `${collar()}${dog('mad')}`, '8 24 184 190')}${symbol('dog-cover', COVER)}${symbol('dog-hero', HERO, '0 0 400 330')}${
  symbol('dog-paw', `<g fill="#fff"><path d="M50 52C68 52 82 68 78 82C74 94 62 88 50 88C38 88 26 94 22 82C18 68 32 52 50 52Z"/><ellipse cx="18" cy="48" rx="10" ry="13"/><ellipse cx="38" cy="28" rx="10" ry="14"/><ellipse cx="62" cy="28" rx="10" ry="14"/><ellipse cx="82" cy="48" rx="10" ry="13"/></g>`, '0 0 100 100')}`;

export const cardArt = (card) => use(`dog-${card}`, 'art');
export const thingArt = (suit) => use(`thing-${suit}`, 'thing');
export const dogFace = () => use('dog-mad', 'face');
export const cover = () => use('dog-cover', 'art');
export const hero = () => use('dog-hero', 'hero-art');
export const suitName = (suit) => SUITS[suit].name;
