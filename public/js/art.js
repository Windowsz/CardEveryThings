// แมวของผู้เล่นกับเครื่องมือวาดที่ทุกเกมใช้ร่วมกัน ภาพเฉพาะเกมอยู่ใน games/<ชื่อเกม>/art.js
// ทุกภาพเป็น SVG ลงทะเบียนครั้งเดียวเป็น <symbol> แล้วเรียกใช้ซ้ำด้วย <use>
import { parseLook, PRESETS } from '../shared/looks.js';

export const INK = '#1b2340';
export const line = `stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`;
export const thin = `stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none"`;

const HEAD = 'M39 112C36 82 37 48 46 26C62 32 78 45 87 57C96 55 104 55 113 57C122 45 138 32 154 26C163 48 164 82 161 112C163 150 133 170 100 170C67 170 37 150 39 112Z';
const EARS = 'M52 58C51 48 52 42 54 37C62 41 70 47 76 54Z M148 58C149 48 148 42 146 37C138 41 130 47 124 54Z';

function eyes(mood, left, right) {
  const both = (f) => f(71, left) + f(129, right);
  const open = (x, color) => `<ellipse cx="${x}" cy="107" rx="15" ry="17" fill="${color}" ${line}/><ellipse cx="${x}" cy="108" rx="5.5" ry="12" fill="${INK}"/><circle cx="${x + 5}" cy="101" r="4" fill="#fff"/>`;
  const shut = (x) => `<path d="M${x - 14} 108q14 12 28 0" ${thin}/>`;
  switch (mood) {
    case 'sleep':
      return both(shut);
    case 'wink':
      return open(71, left) + `<path d="M115 112q14 -14 28 0" ${thin}/>`;
    case 'star':
      return both((x) => `<path d="${star(x, 107, 21, 10)}" fill="#ffcf3f" ${line}/>`);
    case 'shock':
      return both((x, color) => `<circle cx="${x}" cy="105" r="20" fill="#fff" ${line}/><circle cx="${x}" cy="105" r="7" fill="${color}" stroke="${INK}" stroke-width="3.5"/>`);
    case 'beg':
      return both((x, color) => `<circle cx="${x}" cy="106" r="21" fill="${color}" ${line}/><circle cx="${x}" cy="107" r="15" fill="${INK}"/><circle cx="${x + 6}" cy="99" r="6" fill="#fff"/><circle cx="${x - 6}" cy="112" r="3.5" fill="#fff"/>`);
    case 'mad':
      return both((x, color) => `<circle cx="${x}" cy="110" r="14" fill="${color}" ${line}/><circle cx="${x}" cy="111" r="5.5" fill="${INK}"/>`)
        + `<path d="M50 88L88 102M150 88L112 102" ${line} fill="none"/>`;
    case 'smug':
      return both((x, color) => `<path d="M${x - 16} 104H${x + 16}C${x + 14} 122 ${x - 14} 122 ${x - 16} 104Z" fill="${color}" ${line}/><circle cx="${x + 4}" cy="110" r="5.5" fill="${INK}"/>`);
    default:
      return both(open);
  }
}

/** ดาว 5 แฉก */
export function star(cx, cy, R, r, points = 5) {
  const at = (k) => {
    const a = (k * Math.PI) / points - Math.PI / 2;
    const d = k % 2 ? r : R;
    return `${(cx + d * Math.cos(a)).toFixed(1)} ${(cy + d * Math.sin(a)).toFixed(1)}`;
  };
  return `M${Array.from({ length: points * 2 }, (_, k) => at(k)).join('L')}Z`;
}
const heart = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 14L-16 -2C-26 -16 -8 -26 0 -12C8 -26 26 -16 16 -2Z"`;

function mouth(mood) {
  if (mood === 'mad') return `<path d="M82 150q18 -16 36 0" ${thin}/>`;
  if (mood === 'smug') return `<path d="M100 137q8 14 26 4M100 137q-6 9 -16 6" ${thin}/>`;
  if (mood === 'shock') return `<ellipse cx="100" cy="148" rx="8" ry="10" fill="#a8324a" ${line}/>`;
  if (mood === 'star') return `<path d="M82 138H118C116 160 84 160 82 138Z" fill="#a8324a" ${line}/>`;
  if (mood === 'wink') return `<path d="M92 144V153A8 8 0 0 0 108 153V144Q102 143 100 136Q98 143 92 144Z" fill="#f2879b" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="M100 136q-6 13 -20 7M100 136q6 13 20 7" ${thin}/>`;
  return `<path d="M100 136q-6 13 -20 7M100 136q6 13 20 7" ${thin}/>`;
}

/** ลายขน วาดอยู่ในกรอบหัว */
const PATTERNS = {
  solid: () => '',
  tabby: (c) => `<path d="M100 50V76M84 54L87 74M116 54L113 74M36 118H56M38 134L58 128M164 118H144M162 134L142 128" stroke="${c}" stroke-width="9" stroke-linecap="round" fill="none"/>`,
  mask: (c) => `<ellipse cx="100" cy="124" rx="50" ry="44" fill="${c}"/><path d="M36 20H92L70 66L36 76ZM164 20H108L130 66L164 76Z" fill="${c}"/>`,
  tux: (c) => `<path d="M100 84C88 108 66 118 60 142C64 180 136 180 140 142C134 118 112 108 100 84Z" fill="${c}"/>`,
  calico: (c, d) => `<path d="M30 10H104C104 60 84 92 34 98Z" fill="${c}"/><path d="M170 60V130H138C124 110 134 74 170 60Z" fill="${d}"/>`,
  split: (c) => `<path d="M100 0H200V200H100Z" fill="${c}"/>`,
  spot: (c) => `<ellipse cx="129" cy="106" rx="29" ry="31" fill="${c}"/>`,
  cap: (c) => `<path d="M20 10H180V74C150 92 122 84 100 66C78 84 50 92 20 74Z" fill="${c}"/>`,
  blaze: (c) => `<path d="M100 44C84 74 90 108 78 132C74 176 126 176 122 132C110 108 116 74 100 44Z" fill="${c}"/>`,
  dots: (c) => `<g fill="${c}"><circle cx="100" cy="70" r="9"/><circle cx="72" cy="66" r="7"/><circle cx="128" cy="66" r="7"/><circle cx="48" cy="92" r="8"/><circle cx="152" cy="92" r="8"/><circle cx="50" cy="140" r="9"/><circle cx="150" cy="140" r="9"/><circle cx="74" cy="158" r="7"/><circle cx="126" cy="158" r="7"/></g>`,
  heart: (c) => `${heart(100, 80, 1.05)} fill="${c}"/>`,
  panda: (c) => `<ellipse cx="69" cy="109" rx="28" ry="30" fill="${c}" transform="rotate(18 69 109)"/><ellipse cx="131" cy="109" rx="28" ry="30" fill="${c}" transform="rotate(-18 131 109)"/><path d="M30 10H70L62 58L36 66ZM170 10H130L138 58L164 66Z" fill="${c}"/>`,
};

const WHISKERS = `<path d="M22 122L48 126M24 144L50 139M178 122L152 126M176 144L150 139" ${thin} opacity=".75"/>`;
const NOSE = `<path d="M92 126H108L100 136Z" fill="#f2879b" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;

// ---------- ของแต่งตัว วาดทับบนหัวขนาด 200x200 ลำดับตรงกับ public/shared/looks.js ----------

const flower = (x, y, c, r = 9) => `<g fill="${c}" stroke="${INK}" stroke-width="3.5">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${x}" cy="${y - r * 1.15}" r="${r}" transform="rotate(${a} ${x} ${y})"/>`).join('')}</g><circle cx="${x}" cy="${y}" r="${r * 0.75}" fill="#ffcf3f" stroke="${INK}" stroke-width="3.5"/>`;
const beads = (n, y, dip, f) => Array.from({ length: n }, (_, i) => {
  const t = (i / (n - 1)) * 2 - 1;
  return f(100 + t * 46, y + dip * (1 - t * t), i);
}).join('');

const HATS = [
  '',
  `<path d="M142 40L112 22C106 40 108 54 114 60ZM142 40L174 30C176 48 170 62 162 66Z" fill="#ff5d8f" ${line}/><circle cx="141" cy="42" r="10" fill="#ff8fb0" ${line}/>`,
  `<path d="M56 60C52 2 148 2 144 60Z" fill="#2f78c8" ${line}/><path d="M78 22V46M100 16V46M122 22V46" stroke="#8fc3f5" stroke-width="7" stroke-linecap="round"/><rect x="48" y="46" width="104" height="22" rx="11" fill="#fff" ${line}/><circle cx="100" cy="8" r="13" fill="#fff" ${line}/>`,
  `<path d="M62 60L54 14L80 34L100 2L120 34L146 14L138 60Q100 70 62 60Z" fill="#ffcf3f" ${line}/><circle cx="100" cy="46" r="7" fill="#e3202c" stroke="${INK}" stroke-width="3.5"/><circle cx="77" cy="45" r="5" fill="#59b9ee" stroke="${INK}" stroke-width="3"/><circle cx="123" cy="45" r="5" fill="#59b9ee" stroke="${INK}" stroke-width="3"/>`,
  flower(56, 48, '#fff', 11),
  `<path d="M70 60L100 -12L130 60Q100 72 70 60Z" fill="#ff8fb8" ${line}/><path d="M88 18L116 26M79 40L124 48" stroke="#fff" stroke-width="8"/><path d="M70 60L100 -12L130 60Q100 72 70 60Z" fill="none" ${line}/><path d="${star(100, -12, 15, 7)}" fill="#ffcf3f" ${line}/>`,
  `<path d="M22 64C54 44 74 6 100 -4C126 6 146 44 178 64C136 80 64 80 22 64Z" fill="#ecc777" ${line}/><path d="M100 0V72M100 0C88 24 74 52 60 71M100 0C112 24 126 52 140 71" stroke="#b98a3a" stroke-width="3.5" fill="none"/><path d="M52 50Q100 64 148 50" stroke="#b98a3a" stroke-width="3.5" fill="none"/>`,
  `<path d="M34 74C10 6 190 6 166 74C146 88 54 88 34 74Z" fill="#a9e0fa" ${line}/><g fill="#fff"><circle cx="70" cy="46" r="7"/><circle cx="100" cy="36" r="7"/><circle cx="130" cy="46" r="7"/><circle cx="54" cy="64" r="5"/><circle cx="146" cy="64" r="5"/><circle cx="100" cy="62" r="6"/></g><path d="M32 76q9 12 17 2q9 12 17 2q9 12 17 2q9 12 17 1q9 11 17 -1q9 10 17 -2q9 10 17 -2q9 8 17 -2" fill="none" ${line}/>`,
  `<path d="M36 96C30 -4 170 -4 164 96" stroke="${INK}" stroke-width="18" fill="none"/><path d="M36 96C30 -4 170 -4 164 96" stroke="#7c6bd6" stroke-width="9" fill="none"/><rect x="22" y="78" width="26" height="48" rx="12" fill="#ffcf3f" ${line}/><rect x="152" y="78" width="26" height="48" rx="12" fill="#ffcf3f" ${line}/>`,
  `<g transform="rotate(-8 100 40)"><path d="M146 40H196A9 9 0 0 1 196 59H150Z" fill="#b5121c" ${line}/><path d="M42 66L55 6C57 -6 64 -12 76 -12H124C136 -12 143 -6 145 6L158 66Z" fill="#e3202c" ${line}/><path d="M42 66Q100 84 158 66Q100 52 42 66Z" fill="#b5121c" ${line}/><path d="M70 6L64 38" stroke="#ff8d92" stroke-width="7" stroke-linecap="round"/></g>`,
  `<path d="M62 44C34 40 40 2 70 8C78 -16 122 -16 130 8C160 2 166 40 138 44Z" fill="#fff" ${line}/><path d="M62 40H138V66Q100 74 62 66Z" fill="#fff" ${line}/><path d="M82 24V38M100 20V38M118 24V38" ${thin}/>`,
  `<path d="M86 58L104 -18L118 58Q102 66 86 58Z" fill="#ffe9b0" ${line}/><path d="M91 40L113 32M96 18L108 13" stroke="#ff8fb8" stroke-width="6" stroke-linecap="round"/>${flower(76, 58, '#ff8fb8', 7)}${flower(127, 58, '#8fdcc0', 7)}`,
  `<ellipse cx="100" cy="4" rx="42" ry="12" fill="none" stroke="${INK}" stroke-width="17"/><ellipse cx="100" cy="4" rx="42" ry="12" fill="none" stroke="#ffcf3f" stroke-width="8"/>`,
  `<path d="M56 34C60 62 132 66 142 36C146 22 138 18 128 22H98C86 22 76 34 56 34Z" fill="#ffcf3f" ${line}/><circle cx="126" cy="6" r="21" fill="#ffcf3f" ${line}/><path d="M144 4L164 8L145 17Z" fill="#ff8f3a" ${line}/><circle cx="131" cy="1" r="4" fill="${INK}"/><path d="M84 40q12 10 24 0" ${thin}/>`,
];

/** บนหน้า: under วาดก่อนลูกตา, over วาดหลังสุด */
const FACES = [
  {},
  { over: `<g fill="#fff" fill-opacity=".25" ${line}><circle cx="70" cy="107" r="26"/><circle cx="130" cy="107" r="26"/></g><path d="M96 104q4 -4 8 0M44 102L36 98M156 102L164 98" ${line} fill="none"/>` },
  { over: `<path d="M38 92H162L158 104C156 130 116 132 106 106Q100 100 94 106C84 132 44 130 42 104Z" fill="${INK}" ${line}/><path d="M56 101L66 115M118 101L128 115" stroke="#fff" stroke-width="5" stroke-linecap="round"/>` },
  { over: `${heart(69, 110, 1.35)} fill="#ff5d8f" fill-opacity=".72" ${line}/>${heart(131, 110, 1.35)} fill="#ff5d8f" fill-opacity=".72" ${line}/><path d="M93 100H107M46 96L38 93M154 96L162 93" ${line}/>` },
  { under: '<ellipse cx="52" cy="134" rx="15" ry="9" fill="#ff7f9f" opacity=".75"/><ellipse cx="148" cy="134" rx="15" ry="9" fill="#ff7f9f" opacity=".75"/>' },
  { over: `<path d="M100 138C90 128 72 132 62 146C56 152 50 150 46 146C50 164 84 164 100 148C116 164 150 164 154 146C150 150 144 152 138 146C128 132 110 128 100 138Z" fill="#4a2f28" ${line}/>` },
  { over: `<g transform="rotate(-24 144 138)"><rect x="120" y="128" width="48" height="20" rx="10" fill="#f6c38f" ${line}/><rect x="135" y="130" width="18" height="16" fill="#ffe3c4"/><path d="M140 135V141M148 135V141" ${thin}/></g>` },
  { under: `<path d="M38 94C60 82 88 90 100 100C112 90 140 82 162 94C162 126 140 138 118 128C108 122 92 122 82 128C60 138 38 126 38 94Z" fill="${INK}"/>` },
  { over: `<path d="M40 78L160 100" stroke="${INK}" stroke-width="7"/><path d="M106 88H154C156 118 144 128 130 128C116 128 104 118 106 88Z" fill="${INK}" ${line}/>` },
  { over: `<g ${line}><circle cx="70" cy="107" r="23" fill="#d8f0a8"/><circle cx="130" cy="107" r="23" fill="#d8f0a8"/></g><g fill="none" stroke="#5fae4e" stroke-width="5"><circle cx="70" cy="107" r="19"/><circle cx="130" cy="107" r="19"/></g><g fill="#fff"><ellipse cx="70" cy="98" rx="2.5" ry="5"/><ellipse cx="62" cy="112" rx="2.5" ry="5" transform="rotate(-120 62 112)"/><ellipse cx="78" cy="112" rx="2.5" ry="5" transform="rotate(120 78 112)"/><ellipse cx="130" cy="98" rx="2.5" ry="5"/><ellipse cx="122" cy="112" rx="2.5" ry="5" transform="rotate(-120 122 112)"/><ellipse cx="138" cy="112" rx="2.5" ry="5" transform="rotate(120 138 112)"/></g>` },
  { over: `<circle cx="100" cy="130" r="14" fill="#e3202c" ${line}/><circle cx="105" cy="125" r="4" fill="#fff"/>` },
  { over: `<path d="M58 128Q100 112 142 128L138 156Q100 178 62 156Z" fill="#e8f6fd" ${line}/><path d="M70 136H130M70 148H130" stroke="#9fd0ea" stroke-width="4" stroke-linecap="round"/><path d="M58 130L38 120M142 130L162 120" ${thin}/>` },
];

const collar = (c) => `<path d="M54 156Q100 190 146 156L148 172Q100 208 52 172Z" fill="${c}" ${line}/>`;
const NECKS = [
  '',
  `${collar('#e3202c')}<circle cx="100" cy="194" r="13" fill="#ffcf3f" ${line}/><path d="M91 194H109M100 196V204" ${thin}/>`,
  `<path d="M100 182L62 162V204ZM100 182L138 162V204Z" fill="#7c6bd6" ${line}/><circle cx="100" cy="183" r="10" fill="#a596f0" ${line}/>`,
  `<path d="M120 176L134 214H160L146 168Z" fill="#2f9f6e" ${line}/><path d="M46 152Q100 188 154 152L156 176Q100 214 44 176Z" fill="#48b87c" ${line}/><path d="M66 172L62 188M88 180L86 198M112 180L114 198M134 172L138 188" stroke="#fff" stroke-width="6"/>`,
  `${beads(9, 164, 26, (x, y, i) => `<circle cx="${x}" cy="${y}" r="9" fill="${i % 2 ? '#ffcf3f' : '#fff'}" stroke="${INK}" stroke-width="3.5"/>`)}<path d="M100 196V206" ${line}/>${flower(100, 210, '#e3202c', 6)}`,
  beads(11, 164, 26, (x, y) => `<circle cx="${x}" cy="${y}" r="7.5" fill="#fdf6ff" stroke="${INK}" stroke-width="3.5"/>`),
  `<path d="M42 150Q100 184 158 150L166 208H34Z" fill="#fff" ${line}/><path d="M40 184Q100 206 162 184" stroke="#59b9ee" stroke-width="9" fill="none"/><path d="M42 150Q100 184 158 150L166 208H34Z" fill="none" ${line}/>`,
  `<path d="M62 160L100 184L138 160L132 184L100 178L68 184Z" fill="#fff" ${line}/><path d="M90 176H110L106 188L114 214H86L94 188Z" fill="#e3202c" ${line}/>`,
];

export function head(id, { fur, pat = 'solid', c, d = '#3a3440', eye = '#ffcf3f', eye2 = eye, ear = '#f7b3bf', mood: own = 'ok', hat = 0, face = 0, neck = 0 }, mood = own) {
  const { under = '', over = '' } = FACES[face];
  const plain = mood === 'shut'; // เว้นตากับปากไว้ให้วาดเอง
  return `<clipPath id="hc-${id}"><path d="${HEAD}"/></clipPath>${NECKS[neck]}
    <path d="${HEAD}" fill="${fur}"/><g clip-path="url(#hc-${id})">${PATTERNS[pat](c, d)}</g>
    <path d="${EARS}" fill="${ear}"/><path d="${HEAD}" fill="none" ${line}/>${under}${WHISKERS}${plain ? '' : eyes(mood, eye, eye2)}${NOSE}${plain ? '' : mouth(mood)}${over}${HATS[hat]}`;
}

// ---------- หน้าตาแมวของผู้เล่น ----------

const FUR = ['#f59a3c', '#ffffff', '#3a3a4c', '#f3dfc0', '#9fb0c4', '#33384d', '#a65f38', '#ffd9a0', '#b9b3ae', '#f6c3b4', '#8a5a44', '#ff8fb8', '#8fdcc0', '#b9a2f0', '#7fc4f5', '#ffe15a'];
const EAR = { 2: '#8a6b85', 5: '#8a6b85', 9: '#e88f8f', 10: '#d79a86', 11: '#ffd0e0' };
const PAT = ['solid', 'tabby', 'mask', 'tux', 'calico', 'split', 'spot', 'cap', 'blaze', 'dots', 'heart', 'panda'];
const MARK = ['#c96a1b', '#ef8b2f', '#3a3440', '#6e4a3a', '#ffffff', '#6b6570', '#8c8794', '#f5dcc0', '#e3567a', '#3f9f7b', '#6b52c4', '#2f78c8'];
const EYE = [['#bfe05a'], ['#ffcf3f'], ['#8fd0ee'], ['#59b9ee'], ['#7fdca4'], ['#ff9a5a'], ['#c79bf2'], ['#ff8fa8'], ['#59b9ee', '#ffcf3f'], ['#bfe05a', '#ff9a5a'], ['#ff8fa8', '#7fdca4'], ['#d9dde8']];
const MOOD = ['ok', 'smug', 'sleep', 'beg', 'mad', 'wink', 'star', 'shock'];

/** ให้เทสต์เช็กว่าจำนวนภาพตรงกับรายการใน looks.js และให้หน้าแต่งแมวใช้ทำปุ่มสี */
export const LOOK_ART = { fur: FUR, pat: PAT, mark: MARK, eye: EYE, mood: MOOD, hat: HATS, face: FACES, neck: NECKS };

function dress(value) {
  const [fur, pat, mark, eye, mood, hat, face, neck] = parseLook(value) ?? parseLook(0);
  return {
    fur: FUR[fur], pat: PAT[pat], c: MARK[mark], eye: EYE[eye][0], eye2: EYE[eye][1],
    ear: PAT[pat] === 'mask' ? '#a87567' : EAR[fur], mood: MOOD[mood], hat, face, neck,
  };
}

export const CATS = PRESETS.map(dress);

export const drop = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -14C8 -3 11 3 11 8A11 11 0 0 1 -11 8C-11 3 -8 -3 0 -14Z" fill="#6cc7f2" ${line}/>`;

export const paw = (fur, t = '') => `<g transform="${t}"><path d="M-22 60V4C-22 -26 22 -26 22 4V60Z" fill="${fur}" ${line}/><path d="M-8 -2V8M8 -2V8" ${thin}/></g>`;

// อุ้งเท้าเกาะขอบ ปลายเท้าชี้ลง
export const grip = (fur, t) => `<g transform="${t}"><rect x="-23" y="-20" width="46" height="72" rx="22" fill="${fur}" ${line}/><path d="M-8 34V44M8 34V44" ${thin}/></g>`;

export const small = (id, cat, mood, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${head(id, cat, mood)}</g>`;

export const symbol = (id, body, box = '0 0 200 200') => `<symbol id="${id}" viewBox="${box}">${body}</symbol>`;

export const HEAD_BOX = '14 14 172 164'; // กรอบที่เห็นหน้าแมวเต็มพอดี

/** ภาพของทุกเกมรวมไว้ที่เดียวในหน้าเว็บ list = symbol ของแต่ละเกม */
export const sheetOf = (list) => `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${list.join('')}</svg>`;

// แมวแต่งได้หลายล้านแบบ จึงวาดเฉพาะตัวที่ใช้จริง ครั้งแรกที่เจอ
const drawn = new Set();
function catSymbol(value, wet) {
  const key = (parseLook(value) ?? parseLook(0)).join('-');
  const id = `${wet ? 'wet' : 'cat'}-${key}`;
  if (!drawn.has(id)) {
    drawn.add(id);
    const body = wet ? head(id, dress(key), 'mad') + drop(34, 60, 0.9) + drop(168, 82, 0.8) + drop(28, 164, 0.7) : head(id, dress(key));
    document.querySelector('#sprite svg').insertAdjacentHTML('beforeend', symbol(id, body, HEAD_BOX));
  }
  return id;
}

export const use = (id, cls) => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
export const catFace = (look, wet = false, cls = 'face') => use(catSymbol(look, wet), cls);
