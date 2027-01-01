// ภาพทั้งหมดในเกมวาดด้วย SVG ในไฟล์นี้ ลงทะเบียนครั้งเดียวเป็น <symbol> แล้วเรียกใช้ซ้ำด้วย <use>
import { parseLook, PRESETS } from '../shared/looks.js';

const INK = '#1b2340';
const line = `stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`;
const thin = `stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none"`;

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
function star(cx, cy, R, r, points = 5) {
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

function head(id, { fur, pat = 'solid', c, d = '#3a3440', eye = '#ffcf3f', eye2 = eye, ear = '#f7b3bf', mood: own = 'ok', hat = 0, face = 0, neck = 0 }, mood = own) {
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

const CATS = PRESETS.map(dress);

const drop = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -14C8 -3 11 3 11 8A11 11 0 0 1 -11 8C-11 3 -8 -3 0 -14Z" fill="#6cc7f2" ${line}/>`;

/** ขันแดง ตัวร้ายของเกม */
const dipper = (t, water = true) => `<g transform="${t}">
  <path d="M122 40H188A9 9 0 0 1 188 60H120Z" fill="#b5121c" ${line}/>
  <path d="M14 34H130L118 92C115 106 106 112 94 112H50C38 112 29 106 26 92Z" fill="#e3202c" ${line}/>
  <ellipse cx="72" cy="35" rx="58" ry="15" fill="${water ? '#6cc7f2' : '#b5121c'}" ${line}/>
  ${water ? '<path d="M36 33q14 -7 28 0M72 38q14 -7 28 0" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>' : ''}
  <path d="M34 66L38 90" stroke="#ff8d92" stroke-width="7" stroke-linecap="round"/></g>`;

const blower = (t) => `<g transform="${t}"><path d="M2 26L18 92C20 102 42 100 40 88L32 22Z" fill="#b5121c" ${line}/>
  <path d="M-44 -18L-6 -30H22A30 30 0 0 1 22 30H-6L-44 18Z" fill="#ff5d5d" ${line}/>
  <path d="M-44 -22V22" ${line}/><circle cx="20" cy="0" r="14" fill="#fff" ${line}/></g>`;

const paw = (fur, t = '') => `<g transform="${t}"><path d="M-22 60V4C-22 -26 22 -26 22 4V60Z" fill="${fur}" ${line}/><path d="M-8 -2V8M8 -2V8" ${thin}/></g>`;

// อุ้งเท้าเกาะขอบ ปลายเท้าชี้ลง
const grip = (fur, t) => `<g transform="${t}"><rect x="-23" y="-20" width="46" height="72" rx="22" fill="${fur}" ${line}/><path d="M-8 34V44M8 34V44" ${thin}/></g>`;

/** กล่องพัสดุ open = ฝาเปิดอยู่ */
const box = (t, open = false) => `<g transform="${t}">${open
  ? `<path d="M-70 -34L-98 -66L-34 -62L-20 -34ZM70 -34L98 -66L34 -62L20 -34Z" fill="#e8b878" ${line}/>` : ''}
  <path d="M-72 -34H72L64 62H-64Z" fill="#d39a58" ${line}/>${open ? '' : `<path d="M-72 -34L-60 -54H60L72 -34Z" fill="#e8b878" ${line}/><path d="M-13 -54H13L15 -6H-15Z" fill="#f6dcae" ${line}/>`}
  <path d="M26 20H50M26 34H50M26 48H42" ${thin}/><path d="M-50 44V22M-50 22L-58 31M-50 22L-42 31M-30 44V22M-30 22L-38 31M-30 22L-22 31" ${thin}/></g>`;

/** แมวส้มหน้าเอ๋อ ตาเหล่คนละทาง ลิ้นห้อย */
const goofy = (id) => `${head(id, ORANGE, 'shut')}
  <circle cx="69" cy="105" r="22" fill="#fff" ${line}/><circle cx="131" cy="105" r="17" fill="#fff" ${line}/><circle cx="78" cy="112" r="7.5" fill="${INK}"/><circle cx="125" cy="98" r="6" fill="${INK}"/>
  <path d="M90 145V154A10 10 0 0 0 110 154V145Q100 149 90 145Z" fill="#f2879b" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="M78 139Q100 154 122 139M100 148V153" ${thin}/>`;

/** แมวขาววิ่งหน้าตื่น */
const dash = (id) => `<path d="M52 132C30 120 22 96 34 78" stroke="${INK}" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M52 132C30 120 22 96 34 78" stroke="#fff" stroke-width="12" fill="none" stroke-linecap="round"/>
    <path d="M56 150L34 184M78 158L66 192M128 158L150 190M146 148L178 176" stroke="${INK}" stroke-width="24" stroke-linecap="round"/><path d="M56 150L34 184M78 158L66 192M128 158L150 190M146 148L178 176" stroke="#fff" stroke-width="14" stroke-linecap="round"/>
    <path d="M44 140C44 112 80 108 110 110C146 112 158 128 154 148C150 170 50 172 44 140Z" fill="#fff" ${line}/>
    ${small(id, MANEE, 'shock', 78, 62, 0.6)}`;

const small = (id, cat, mood, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${head(id, cat, mood)}</g>`;

const [ORANGE, , BLACK, SIAM, KORAT, TUX, COPPER, MANEE] = CATS;
const KONJA = { ...BLACK, fur: '#2c2c3b' };

// พื้นการ์ดแต่ละแบบ สีเดียวเต็มใบ จำได้จากหางตา
export const CARD_COLOR = {
  bath: '#15151f', escape: '#48b87c', ignore: '#e3202c', pass: '#ff8f3a', sleep: '#7c6bd6', peek: '#1fb3b0', bottom: '#b5d93a',
  point: '#8fd3f4', arrange: '#d65fae', sneak: '#5a63ad', reverse: '#f3eddc', trade: '#a8ecd0',
  stash: '#c3a6f5', dryer: '#4a9be8', orange: '#2456a6', laser: '#e6dcff', zoom: '#1d2266', parcel: '#f59ad0',
  scratch: '#c58a4a', beg: '#ff7fa3', siam: '#f1d3a4', korat: '#b9c9da', manee: '#ffd94d', copper: '#eec3a0', konja: '#a9a4c9',
};

const ART = {
  bath: `<path d="M92 66C98 90 80 108 84 134H148C152 108 134 92 142 62Z" fill="#aee3fb" ${line}/>
    ${small('bath', ORANGE, 'mad', 28, 76, 0.72)}
    <path d="M44 116C56 92 84 90 100 98C120 88 146 92 156 116C146 108 134 114 128 124C120 112 108 116 100 126C92 114 78 114 72 124C66 114 54 110 44 116Z" fill="#aee3fb" ${line}/>
    ${dipper('translate(196 16) rotate(28) scale(-.86 .86)')}
    ${drop(24, 122)}${drop(176, 142, 0.9)}${drop(30, 172, 0.7)}`,
  escape: `<rect x="26" y="104" width="148" height="110" rx="6" fill="#d9935a" ${line}/><path d="M100 110V200" ${line}/><circle cx="88" cy="152" r="5" fill="${INK}"/><circle cx="112" cy="152" r="5" fill="${INK}"/>
    <path d="M164 60C196 50 190 14 172 22" stroke="${INK}" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M164 60C196 50 190 14 172 22" stroke="#f59a3c" stroke-width="12" fill="none" stroke-linecap="round"/>
    ${small('escape', ORANGE, 'smug', 32, -14, 0.68)}
    <path d="M14 104H186" stroke="${INK}" stroke-width="16" stroke-linecap="round"/><path d="M14 104H186" stroke="#f0b27c" stroke-width="7" stroke-linecap="round"/>
    ${grip('#f59a3c', 'translate(66 98) scale(.6)')}${grip('#f59a3c', 'translate(134 98) scale(.6)')}`,
  ignore: `<path d="M144 178C190 176 190 122 166 108" stroke="${INK}" stroke-width="26" fill="none" stroke-linecap="round"/><path d="M144 178C190 176 190 122 166 108" stroke="#fff" stroke-width="16" fill="none" stroke-linecap="round"/>
    <path d="M46 196C38 140 58 106 100 106C142 106 162 140 154 196Z" fill="#fff" ${line}/>
    <path d="M52 78C48 54 50 34 57 16C70 21 82 31 89 41C97 39 103 39 111 41C118 31 130 21 143 16C150 34 152 54 148 78C148 108 126 124 100 124C74 124 52 108 52 78Z" fill="#fff" ${line}/>
    <path d="M57 18C70 22 82 32 88 42L60 66C54 50 54 34 57 18Z" fill="#3a3440"/><path d="M126 152A30 30 0 0 1 152 176L153 194H120C112 178 114 160 126 152Z" fill="#ef8b2f"/>
    <path d="M22 60L38 66M18 88H36M178 60L162 66M182 88H164" ${line} fill="none"/>`,
  pass: `<path d="M150 178H200" ${line}/><path d="M0 178H150V204H0Z" fill="#fff" ${line}/>
    ${dipper('translate(74 72) rotate(14) scale(.74)')}
    <path d="M-14 116H64C90 116 90 162 64 162H-14Z" fill="#3a3a4c" ${line}/><path d="M62 130H74M62 146H74" stroke="#a5a5bd" stroke-width="4" stroke-linecap="round"/>
    <path d="M36 36H82M22 58H66M50 84H74" stroke="#fff" stroke-width="8" stroke-linecap="round"/>`,
  point: `<circle cx="100" cy="88" r="76" fill="#e3202c" ${line}/><circle cx="100" cy="88" r="55" fill="#fff" ${line}/><circle cx="100" cy="88" r="34" fill="#e3202c" ${line}/><circle cx="100" cy="88" r="13" fill="#fff" ${line}/>
    <path d="M176 214L128 118" stroke="${INK}" stroke-width="58" stroke-linecap="round"/><path d="M176 214L128 118" stroke="#f59a3c" stroke-width="48" stroke-linecap="round"/>
    <path d="M121 118L107 92" stroke="${INK}" stroke-width="25" stroke-linecap="round"/><path d="M125 124L107 92" stroke="#f59a3c" stroke-width="15" stroke-linecap="round"/>
    <path d="M124 140L116 126M143 131L135 117" ${thin}/>`,
  arrange: `${small('arrange', KORAT, 'sleep', 26, 14, 0.74)}
    <path d="M72 64C83 44 117 44 128 64C117 82 83 82 72 64Z" fill="#c9ec5c" ${line}/><ellipse cx="100" cy="63" rx="6.5" ry="13" fill="${INK}"/>
    <path d="M100 30V12M56 34L42 20M144 34L158 20" stroke="#ffcf3f" stroke-width="9" stroke-linecap="round"/>
    <g ${line}><rect x="18" y="152" width="46" height="66" rx="7" fill="#fff" transform="rotate(-9 41 185)"/><rect x="77" y="151" width="46" height="66" rx="7" fill="#e3202c"/><rect x="136" y="152" width="46" height="66" rx="7" fill="#fff" transform="rotate(9 159 185)"/></g>`,
  sleep: `<ellipse cx="100" cy="182" rx="88" ry="16" fill="#5a49b5"/>
    <path d="M18 160C14 112 56 92 106 94C158 96 188 122 182 164C178 188 24 190 18 160Z" fill="#9fb0c4" ${line}/>
    <path d="M176 142C196 176 150 192 104 180" stroke="${INK}" stroke-width="24" fill="none" stroke-linecap="round"/><path d="M176 142C196 176 150 192 104 180" stroke="#9fb0c4" stroke-width="14" fill="none" stroke-linecap="round"/>
    ${small('sleep', KORAT, 'sleep', 4, 66, 0.62)}
    <path d="M118 62H140L118 88H140M152 22H182L152 56H182" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  peek: `<circle cx="100" cy="100" r="86" fill="#f2b632" ${line}/><circle cx="100" cy="100" r="66" fill="${INK}"/>
    <path d="M36 100C60 58 140 58 164 100C140 142 60 142 36 100Z" fill="#c9ec5c" ${line}/><ellipse cx="100" cy="100" rx="13" ry="33" fill="${INK}"/><circle cx="112" cy="84" r="8" fill="#fff"/>
    <g fill="${INK}"><circle cx="100" cy="24" r="4.5"/><circle cx="100" cy="176" r="4.5"/><circle cx="24" cy="100" r="4.5"/><circle cx="176" cy="100" r="4.5"/></g>`,
  bottom: `${small('bottom', ORANGE, 'smug', 26, -6, 0.62)}
    <g ${line}><rect x="58" y="152" width="112" height="17" rx="5" fill="#fff"/><rect x="24" y="135" width="112" height="17" rx="5" fill="#fff"/><rect x="24" y="118" width="112" height="17" rx="5" fill="#fff"/><rect x="24" y="101" width="112" height="17" rx="5" fill="#fff"/><rect x="24" y="84" width="112" height="17" rx="5" fill="#e3202c"/></g>
    ${paw('#f59a3c', 'translate(168 160) rotate(-90) scale(.92)')}
    <path d="M0 171H128" ${line}/>`,
  scratch: `<g ${line}><rect x="22" y="58" width="62" height="86" rx="8" fill="#fff" transform="rotate(-24 53 101)"/><rect x="118" y="46" width="62" height="86" rx="8" fill="#fff" transform="rotate(22 149 89)"/><rect x="70" y="24" width="62" height="86" rx="8" fill="#e3202c" transform="rotate(-4 101 67)"/></g>
    ${paw('#f59a3c', 'translate(100 142) scale(1.5)')}
    <path d="M78 104L72 88M100 98V80M122 104L128 88" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M78 104L72 88M100 98V80M122 104L128 88" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
  beg: `<path d="M44 206C40 156 66 140 100 140C134 140 160 156 156 206Z" fill="#fff" ${line}/>
    ${small('beg', CATS[14], 'beg', 14, -4, 0.86)}
    ${paw('#fff', 'translate(82 164) rotate(10) scale(.62)')}${paw('#fff', 'translate(118 164) rotate(-10) scale(.62)')}
    <path d="M172 30C164 18 148 28 158 42L172 56L186 42C196 28 180 18 172 30Z" fill="#e3202c" ${line}/>`,
  reverse: `<path d="M170 179V96C170 6 30 6 30 96V112" stroke="${INK}" stroke-width="36" fill="none" stroke-linejoin="round"/><path d="M170 174V96C170 6 30 6 30 96V112" stroke="#e3202c" stroke-width="26" fill="none"/>
    <path d="M-4 108H64L30 154Z" fill="#e3202c" ${line}/><path d="M21 104H39V114H21Z" fill="#e3202c"/>
    ${small('reverse', TUX, 'mad', 40, 62, 0.6)}`,
  trade: `<path d="M24 30H138V12L182 40L138 68V50H24Z" fill="#fff" ${line}/><path d="M176 150H62V132L18 160L62 188V170H176Z" fill="#ffcf3f" ${line}/>
    <g ${line}><rect x="42" y="72" width="38" height="54" rx="6" fill="#e3202c" transform="rotate(-20 61 99)"/><rect x="54" y="70" width="38" height="54" rx="6" fill="#e3202c"/><rect x="108" y="76" width="38" height="54" rx="6" fill="#fff"/><rect x="120" y="78" width="38" height="54" rx="6" fill="#fff" transform="rotate(20 139 105)"/></g>
    ${paw('#f59a3c', 'translate(50 104) rotate(90) scale(.7)')}${paw('#9fb0c4', 'translate(150 104) rotate(-90) scale(.7)')}`,
  sneak: `<circle cx="160" cy="40" r="25" fill="#ffe27a" ${line}/><circle cx="171" cy="33" r="21" fill="#5a63ad"/>
    ${small('sneak', KORAT, 'smug', 4, 24, 0.8)}
    <path d="M37 98C54 90 74 96 84 104C94 96 114 90 131 98C130 124 114 134 98 126C90 121 78 121 70 126C54 134 38 124 37 98Z" fill="${INK}"/>
    <path d="M50 108H74C72 121 52 121 50 108ZM94 108H118C116 121 96 121 94 108Z" fill="#c9ec5c"/><circle cx="66" cy="112" r="4.5" fill="${INK}"/><circle cx="110" cy="112" r="4.5" fill="${INK}"/>
    <g transform="rotate(12 156 144)"><rect x="126" y="102" width="58" height="82" rx="8" fill="#e3202c" ${line}/><circle cx="155" cy="143" r="19" fill="#fff"/></g>
    ${paw('#9fb0c4', 'translate(140 176) rotate(14) scale(.72)')}`,
  stash: `${dipper('translate(118 66) rotate(-34) scale(.62)')}
    ${small('stash', TUX, 'wink', 0, -4, 0.8)}
    <path d="M-8 240V152C10 120 44 110 84 114C132 110 178 120 208 158V240Z" fill="#ffcf3f" ${line}/>
    <path d="M30 240C34 196 30 164 40 140M98 240C94 192 100 164 94 140M160 240C164 196 158 172 164 150" stroke="#e39a1c" stroke-width="6" fill="none" stroke-linecap="round"/>
    ${grip('#33384d', 'translate(36 130) rotate(6) scale(.72)')}${grip('#33384d', 'translate(102 128) rotate(-6) scale(.72)')}`,
  dryer: `<path d="${star(80, 136, 82, 64, 14)}" fill="#fff" ${line}/>
    ${small('dryer', MANEE, 'star', 14, 68, 0.66)}
    <path d="M112 62C108 72 102 76 94 78M92 44C86 54 78 56 68 54M128 82C126 92 122 98 114 102" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round"/>
    ${blower('translate(152 40) rotate(-42) scale(.86)')}`,
  orange: `<g stroke="#ffcf3f" stroke-width="9" stroke-linecap="round" fill="none"><path d="M20 34C14 12 44 8 42 28C41 38 30 38 30 50M30 66V67"/><path d="M160 30C154 8 184 4 182 24C181 34 170 34 170 46M170 62V63"/></g>
    <g transform="translate(6 18) scale(.94)">${goofy('orange')}</g>`,
  laser: `<path d="M-10 190H210V240H-10Z" fill="#cbb8f2"/>
    <path d="M206 -12L104 62" stroke="#ff4d5a" stroke-width="7" stroke-linecap="round" opacity=".55"/>
    ${small('laser', TUX, 'shock', 10, 22, 0.9)}
    <circle cx="100" cy="68" r="24" fill="#ff4d5a" opacity=".35"/><circle cx="100" cy="68" r="12" fill="#ff1f33" ${line}/><circle cx="96" cy="64" r="3.5" fill="#fff"/>
    <g transform="rotate(54 190 6)"><rect x="176" y="-30" width="30" height="50" rx="8" fill="#9fb0c4" ${line}/></g>`,
  zoom: `<g fill="#fff"><circle cx="24" cy="26" r="4"/><circle cx="76" cy="14" r="3"/><circle cx="110" cy="40" r="4"/><circle cx="14" cy="78" r="3"/></g>
    <circle cx="156" cy="44" r="33" fill="#ffe27a" ${line}/><path d="M156 44V22M156 44H174" ${line}/><circle cx="156" cy="44" r="4" fill="${INK}"/>
    <path d="M-6 112H34M-10 138H22M-6 164H30" stroke="#8fd3f4" stroke-width="8" stroke-linecap="round"/>
    ${dash('zoom')}`,
  parcel: `${small('parcel', CATS[14], 'star', 34, -6, 0.66)}
    ${box('translate(100 136) scale(1.06)', true)}
    <g ${line}><rect x="8" y="30" width="30" height="42" rx="6" fill="#fff" transform="rotate(-18 23 51)"/><rect x="162" y="30" width="30" height="42" rx="6" fill="#e3202c" transform="rotate(18 177 51)"/></g>`,
  siam: small('siam', SIAM, 'ok', 0, 4, 1),
  korat: small('korat', KORAT, 'smug', 0, 4, 1),
  manee: small('manee', MANEE, 'ok', 0, 4, 1),
  copper: small('copper', COPPER, 'smug', 0, 4, 1),
  konja: small('konja', KONJA, 'ok', 0, 4, 1),
};

// ภาพหน้าแรก: แมวเกาะขอบอ่างหนีน้ำ ขันรออยู่ข้างบน
const HERO = `<g>
  <g transform="translate(96 62)">${head('hero', ORANGE, 'mad')}</g>
  <path d="M-20 214H420V262H-20Z" fill="#fff" ${line}/><path d="M-20 262H420V420H-20Z" fill="#fde9ed" ${line}/>
  ${grip('#f59a3c', 'translate(124 214)')}${grip('#f59a3c', 'translate(268 214)')}
  <path d="M274 86C262 96 252 104 250 128" stroke="${INK}" stroke-width="17" fill="none" stroke-linecap="round"/><path d="M274 86C262 96 252 104 250 128" stroke="#aee3fb" stroke-width="8" fill="none" stroke-linecap="round"/>
  ${dipper('translate(248 58) rotate(-24)')}
  ${drop(74, 96, 1.1)}${drop(48, 168, 0.8)}${drop(338, 176)}</g>`;

const symbol = (id, body, box = '0 0 200 200') => `<symbol id="${id}" viewBox="${box}">${body}</symbol>`;

export function sprite() {
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${
    Object.entries(ART).map(([k, v]) => symbol(`art-${k}`, v)).join('')}${
    symbol('dipper', dipper('translate(6 20)'), '0 0 212 146')}${symbol('blower', blower('translate(52 36)'), '0 0 112 140')}${symbol('goofy', goofy('goofy'), '14 14 172 164')}${symbol('dash', dash('dash'), '10 60 190 145')}${symbol('box', box('translate(80 62)'), '0 0 160 132')}${symbol('hero', HERO, '0 0 400 330')}</svg>`;
}

// แมวแต่งได้หลายล้านแบบ จึงวาดเฉพาะตัวที่ใช้จริง ครั้งแรกที่เจอ
const drawn = new Set();
function catSymbol(value, wet) {
  const key = (parseLook(value) ?? parseLook(0)).join('-');
  const id = `${wet ? 'wet' : 'cat'}-${key}`;
  if (!drawn.has(id)) {
    drawn.add(id);
    const body = wet ? head(id, dress(key), 'mad') + drop(34, 60, 0.9) + drop(168, 82, 0.8) + drop(28, 164, 0.7) : head(id, dress(key));
    document.querySelector('#sprite svg').insertAdjacentHTML('beforeend', symbol(id, body, '14 14 172 164'));
  }
  return id;
}

const use = (id, cls) => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
export const catFace = (look, wet = false, cls = 'face') => use(catSymbol(look, wet), cls);
export const cardArt = (type) => use(`art-${type}`, 'art');
export const goofyFace = () => use('goofy', 'face');
export const hero = () => use('hero', 'hero-art');
