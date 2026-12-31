// ภาพทั้งหมดในเกมวาดด้วย SVG ในไฟล์นี้ ลงทะเบียนครั้งเดียวเป็น <symbol> แล้วเรียกใช้ซ้ำด้วย <use>
const INK = '#1b2340';
const line = `stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`;
const thin = `stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none"`;

const HEAD = 'M39 112C36 82 37 48 46 26C62 32 78 45 87 57C96 55 104 55 113 57C122 45 138 32 154 26C163 48 164 82 161 112C163 150 133 170 100 170C67 170 37 150 39 112Z';
const EARS = 'M52 58C51 48 52 42 54 37C62 41 70 47 76 54Z M148 58C149 48 148 42 146 37C138 41 130 47 124 54Z';

function eyes(mood, color) {
  const both = (f) => f(71) + f(129);
  switch (mood) {
    case 'sleep':
      return both((x) => `<path d="M${x - 14} 108q14 12 28 0" ${thin}/>`);
    case 'beg':
      return both((x) => `<circle cx="${x}" cy="106" r="21" fill="${color}" ${line}/><circle cx="${x}" cy="107" r="15" fill="${INK}"/><circle cx="${x + 6}" cy="99" r="6" fill="#fff"/><circle cx="${x - 6}" cy="112" r="3.5" fill="#fff"/>`);
    case 'mad':
      return both((x) => `<circle cx="${x}" cy="110" r="14" fill="${color}" ${line}/><circle cx="${x}" cy="111" r="5.5" fill="${INK}"/>`)
        + `<path d="M50 88L88 102M150 88L112 102" ${line} fill="none"/>`;
    case 'smug':
      return both((x) => `<path d="M${x - 16} 104H${x + 16}C${x + 14} 122 ${x - 14} 122 ${x - 16} 104Z" fill="${color}" ${line}/><circle cx="${x + 4}" cy="110" r="5.5" fill="${INK}"/>`);
    default:
      return both((x) => `<ellipse cx="${x}" cy="107" rx="15" ry="17" fill="${color}" ${line}/><ellipse cx="${x}" cy="108" rx="5.5" ry="12" fill="${INK}"/><circle cx="${x + 5}" cy="101" r="4" fill="#fff"/>`);
  }
}

function mouth(mood) {
  if (mood === 'mad') return `<path d="M82 150q18 -16 36 0" ${thin}/>`;
  if (mood === 'smug') return `<path d="M100 137q8 14 26 4M100 137q-6 9 -16 6" ${thin}/>`;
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
};

const WHISKERS = `<path d="M22 122L48 126M24 144L50 139M178 122L152 126M176 144L150 139" ${thin} opacity=".75"/>`;
const NOSE = `<path d="M92 126H108L100 136Z" fill="#f2879b" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;

function head(id, { fur, pat = 'solid', c, d, eye = '#ffcf3f', eye2, ear = '#f7b3bf' }, mood = 'ok') {
  let e = eyes(mood, eye);
  if (eye2) e = e.replace(new RegExp(`(<(?:ellipse|circle) cx="129"[^>]*fill=")${eye}`), `$1${eye2}`);
  return `<clipPath id="hc-${id}"><path d="${HEAD}"/></clipPath>
    <path d="${HEAD}" fill="${fur}"/><g clip-path="url(#hc-${id})">${PATTERNS[pat](c, d)}</g>
    <path d="${EARS}" fill="${ear}"/><path d="${HEAD}" fill="none" ${line}/>${WHISKERS}${e}${NOSE}${mouth(mood)}`;
}

const CATS = [
  { fur: '#f59a3c', pat: 'tabby', c: '#c96a1b', eye: '#bfe05a' },
  { fur: '#ffffff', pat: 'calico', c: '#ef8b2f', d: '#3a3440', eye: '#8fd0ee' },
  { fur: '#3a3a4c', eye: '#ffcf3f', ear: '#8a6b85' },
  { fur: '#f3dfc0', pat: 'mask', c: '#6e4a3a', eye: '#59b9ee', ear: '#a87567' },
  { fur: '#9fb0c4', eye: '#b6dd4f' },
  { fur: '#33384d', pat: 'tux', c: '#ffffff', eye: '#7fdca4', ear: '#8a6b85' },
  { fur: '#a65f38', eye: '#ffcf3f' },
  { fur: '#ffffff', eye: '#59b9ee', eye2: '#ffcf3f' },
  { fur: '#ffd9a0', pat: 'spot', c: '#c97a35', eye: '#bfe05a' },
  { fur: '#b9b3ae', pat: 'tabby', c: '#6b6570', eye: '#ffcf3f' },
  { fur: '#f59a3c', pat: 'split', c: '#3a3440', eye: '#bfe05a' },
  { fur: '#f6c3b4', eye: '#59b9ee', ear: '#e88f8f' },
  { fur: '#ffffff', pat: 'cap', c: '#8c8794', eye: '#7fdca4' },
  { fur: '#8a5a44', pat: 'tux', c: '#f5dcc0', eye: '#ffcf3f', ear: '#d79a86' },
  { fur: '#ffffff', pat: 'cap', c: '#f0a04a', eye: '#8fd0ee' },
];

const drop = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -14C8 -3 11 3 11 8A11 11 0 0 1 -11 8C-11 3 -8 -3 0 -14Z" fill="#6cc7f2" ${line}/>`;

/** ขันแดง ตัวร้ายของเกม */
const dipper = (t, water = true) => `<g transform="${t}">
  <path d="M122 40H188A9 9 0 0 1 188 60H120Z" fill="#b5121c" ${line}/>
  <path d="M14 34H130L118 92C115 106 106 112 94 112H50C38 112 29 106 26 92Z" fill="#e3202c" ${line}/>
  <ellipse cx="72" cy="35" rx="58" ry="15" fill="${water ? '#6cc7f2' : '#b5121c'}" ${line}/>
  ${water ? '<path d="M36 33q14 -7 28 0M72 38q14 -7 28 0" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>' : ''}
  <path d="M34 66L38 90" stroke="#ff8d92" stroke-width="7" stroke-linecap="round"/></g>`;

const paw = (fur, t = '') => `<g transform="${t}"><path d="M-22 60V4C-22 -26 22 -26 22 4V60Z" fill="${fur}" ${line}/><path d="M-8 -2V8M8 -2V8" ${thin}/></g>`;

// อุ้งเท้าเกาะขอบ ปลายเท้าชี้ลง
const grip = (fur, t) => `<g transform="${t}"><rect x="-23" y="-20" width="46" height="72" rx="22" fill="${fur}" ${line}/><path d="M-8 34V44M8 34V44" ${thin}/></g>`;

const small = (id, cat, mood, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${head(id, cat, mood)}</g>`;

const [ORANGE, , BLACK, SIAM, KORAT, , COPPER, MANEE] = CATS;
const KONJA = { ...BLACK, fur: '#2c2c3b' };

// พื้นการ์ดแต่ละแบบ สีเดียวเต็มใบ จำได้จากหางตา
export const CARD_COLOR = {
  bath: '#1f8fc4', escape: '#48b87c', ignore: '#e3202c', pass: '#ff8f3a', sleep: '#7c6bd6', peek: '#1fb3b0', bottom: '#b5d93a',
  point: '#8fd3f4', arrange: '#d65fae', sneak: '#5a63ad', reverse: '#f3eddc', trade: '#a8ecd0',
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
    ${small('beg', { fur: '#ffffff', pat: 'cap', c: '#f0a04a', eye: '#8fd0ee' }, 'beg', 14, -4, 0.86)}
    ${paw('#fff', 'translate(82 164) rotate(10) scale(.62)')}${paw('#fff', 'translate(118 164) rotate(-10) scale(.62)')}
    <path d="M172 30C164 18 148 28 158 42L172 56L186 42C196 28 180 18 172 30Z" fill="#e3202c" ${line}/>`,
  reverse: `<path d="M170 179V96C170 6 30 6 30 96V112" stroke="${INK}" stroke-width="36" fill="none" stroke-linejoin="round"/><path d="M170 174V96C170 6 30 6 30 96V112" stroke="#e3202c" stroke-width="26" fill="none"/>
    <path d="M-4 108H64L30 154Z" fill="#e3202c" ${line}/><path d="M21 104H39V114H21Z" fill="#e3202c"/>
    ${small('reverse', CATS[5], 'mad', 40, 62, 0.6)}`,
  trade: `<path d="M24 30H138V12L182 40L138 68V50H24Z" fill="#fff" ${line}/><path d="M176 150H62V132L18 160L62 188V170H176Z" fill="#ffcf3f" ${line}/>
    <g ${line}><rect x="42" y="72" width="38" height="54" rx="6" fill="#e3202c" transform="rotate(-20 61 99)"/><rect x="54" y="70" width="38" height="54" rx="6" fill="#e3202c"/><rect x="108" y="76" width="38" height="54" rx="6" fill="#fff"/><rect x="120" y="78" width="38" height="54" rx="6" fill="#fff" transform="rotate(20 139 105)"/></g>
    ${paw('#f59a3c', 'translate(50 104) rotate(90) scale(.7)')}${paw('#9fb0c4', 'translate(150 104) rotate(-90) scale(.7)')}`,
  sneak: `<circle cx="160" cy="40" r="25" fill="#ffe27a" ${line}/><circle cx="171" cy="33" r="21" fill="#5a63ad"/>
    ${small('sneak', KORAT, 'smug', 4, 24, 0.8)}
    <path d="M37 98C54 90 74 96 84 104C94 96 114 90 131 98C130 124 114 134 98 126C90 121 78 121 70 126C54 134 38 124 37 98Z" fill="${INK}"/>
    <path d="M50 108H74C72 121 52 121 50 108ZM94 108H118C116 121 96 121 94 108Z" fill="#c9ec5c"/><circle cx="66" cy="112" r="4.5" fill="${INK}"/><circle cx="110" cy="112" r="4.5" fill="${INK}"/>
    <g transform="rotate(12 156 144)"><rect x="126" y="102" width="58" height="82" rx="8" fill="#e3202c" ${line}/><circle cx="155" cy="143" r="19" fill="#fff"/></g>
    ${paw('#9fb0c4', 'translate(140 176) rotate(14) scale(.72)')}`,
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

export function sprite() {
  const symbol = (id, body, box = '0 0 200 200') => `<symbol id="${id}" viewBox="${box}">${body}</symbol>`;
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${
    CATS.map((c, i) => symbol(`cat-${i}`, head(`c${i}`, c), '14 14 172 164')
      + symbol(`wet-${i}`, head(`w${i}`, c, 'mad') + drop(34, 60, 0.9) + drop(168, 82, 0.8) + drop(28, 164, 0.7), '14 14 172 164')).join('')
  }${Object.entries(ART).map(([k, v]) => symbol(`art-${k}`, v)).join('')}${
    symbol('dipper', dipper('translate(6 20)'), '0 0 212 146')
  }${symbol('hero', HERO, '0 0 400 330')}</svg>`;
}

const use = (id, cls) => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
export const catFace = (i, wet = false, cls = 'face') => use(`${wet ? 'wet' : 'cat'}-${i}`, cls);
export const cardArt = (type) => use(`art-${type}`, 'art');
export const hero = () => use('hero', 'hero-art');
export const AVATARS = CATS.length;
