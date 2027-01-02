// ภาพของเกมแมวไม่อาบน้ำ: การ์ดทุกใบ ของประกอบฉาก และภาพหน้าแรก
import { CATS, drop, grip, HEAD_BOX, head, INK, line, paw, small, star, symbol, thin, use } from '../../js/art.js';

const [ORANGE, , BLACK, SIAM, KORAT, TUX, COPPER, MANEE] = CATS;
const KONJA = { ...BLACK, fur: '#2c2c3b' };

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

/** แผ่นเป้ากลม */
const bull = (t) => `<g transform="${t}"><circle r="80" fill="#e3202c" ${line}/><circle r="57" fill="#fff" ${line}/><circle r="35" fill="#e3202c" ${line}/></g>`;
/** วงเล็งกลวง ตรงกลางโล่ง ไม่บังหน้าแมว */
const sight = (t) => `<g transform="${t}" fill="none" stroke-linecap="round"><g stroke="${INK}" stroke-width="17"><circle r="76"/><path d="M0 -94V-62M0 94V62M-94 0H-62M94 0H62"/></g><g stroke="#ff3b47" stroke-width="8"><circle r="76"/><path d="M0 -94V-62M0 94V62M-94 0H-62M94 0H62"/></g></g>`;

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

// พื้นการ์ดแต่ละแบบ สีเดียวเต็มใบ จำได้จากหางตา
export const CARD_COLOR = {
  bath: '#15151f', escape: '#48b87c', ignore: '#e3202c', pass: '#ff8f3a', sleep: '#7c6bd6', peek: '#1fb3b0', bottom: '#b5d93a',
  point: '#8fd3f4', arrange: '#d65fae', sneak: '#5a63ad', reverse: '#f3eddc', trade: '#a8ecd0',
  stash: '#c3a6f5', dryer: '#4a9be8', orange: '#2456a6', laser: '#e6dcff', bullseye: '#14695a', zoom: '#1d2266', parcel: '#f59ad0',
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
  bullseye: `${bull('translate(126 104)')}
    ${small('bullseye', SIAM, 'shock', 60, 38, 0.66)}
    <path d="M14 104C16 34 70 6 112 24" stroke="#ffcf3f" stroke-width="9" stroke-linecap="round" stroke-dasharray="2 17" fill="none"/>
    <path d="M100 6L128 32L92 42Z" fill="#ffcf3f" ${line}/>
    ${small('bullseye2', TUX, 'smug', -3, 112, 0.5)}`,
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

export const sprite = () => `${Object.entries(ART).map(([k, v]) => symbol(`art-${k}`, v)).join('')}${
  symbol('dipper', dipper('translate(6 20)'), '0 0 212 146')}${symbol('blower', blower('translate(52 36)'), '0 0 112 140')}${symbol('goofy', goofy('goofy'), HEAD_BOX)}${symbol('dash', dash('dash'), '10 60 190 145')}${symbol('bull', bull('translate(90 90)'), '0 0 180 180')}${symbol('sight', sight('translate(105 105)'), '0 0 210 210')}${symbol('box', box('translate(80 62)'), '0 0 160 132')}${symbol('hero', HERO, '0 0 400 330')}`;

export const cardArt = (type) => use(`art-${type}`, 'art');
export const goofyFace = () => use('goofy', 'face');
export const hero = () => use('hero', 'hero-art');
