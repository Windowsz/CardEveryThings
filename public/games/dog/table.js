// หน้าโต๊ะของเกมระวังหมาดุ ส่วนที่ทุกเกมใช้ร่วมกันอยู่ใน js/app.js กับ js/kit.js
import {
  $, act, btn, bubble, core, esc, flashCard, fly, fx, me, middle, nameOf, S, seatAt, sp, subject, toast,
} from '../../js/kit.js';
import * as sfx from '../../js/sound.js';
import { LENGTHS } from '../../shared/common.js';
import { cardArt, cover, dogFace, hero, sprite, SUIT_COLOR, thingArt } from './art.js';
import { cardName, fits, label, parse, SPECIALS, SUIT_KEYS, SUITS } from './cards.js';
import rules from './rules.js';

// sel = ใบที่ยกไว้, land = การ์ดเพิ่งลงกอง ให้ภาพตกลงมา, quiet = ใครยังไม่เห่า และจับได้ตั้งแต่เมื่อไหร่ (เวลาของจอนี้)
const ui = { sel: null, land: false, quiet: {} };
let wake;
const render = () => core.render();

const mine = (g) => g.phase === 'play' && g.turn === S.you;
const wild = (card) => parse(card).wild;
/** ใครลืมเห่าและจับได้แล้วตอนนี้ */
const caughtable = (id) => id !== S.you && id in ui.quiet && performance.now() >= ui.quiet[id] && me()?.alive;

function card(c, { tag = 'div', attrs = '', cls = '' } = {}) {
  return `<${tag} class="card ${cls}" style="--c:${SUIT_COLOR[parse(c).suit]}" ${attrs}>${cardArt(c)}<span class="card-name">${label(c)}</span></${tag}>`;
}

// ---------- โต๊ะ ----------

/** ตอนนี้วางอะไรได้บ้าง */
function needHtml({ top, suit, owed }) {
  if (owed) return `<div class="need"><strong>+${owed}</strong><span>ทับหรือจั่ว</span></div>`;
  const { wild: any, face, name = face, plus } = parse(top);
  const same = plus ? `+${plus}` : name;
  return `<div class="need" aria-label="วางสี${SUITS[suit].name}${any ? '' : ` หรือ ${same}`}"><i style="--c:${SUIT_COLOR[suit]}">${thingArt(suit)}</i><span>สี${SUITS[suit].name}</span>${
    any ? '' : `<span>หรือ ${same}</span>`}</div>`;
}

function pilesHtml() {
  const g = S.game;
  const canDraw = mine(g) && !g.drew;
  return `<div class="pile"><button type="button" class="deck" data-do="draw" data-k="deck" ${canDraw ? '' : 'disabled'} aria-label="กองจั่ว ${g.deck} ใบ"><svg aria-hidden="true"><use href="#dog-paw"/></svg><span class="card-name">จั่ว</span></button></div>
    ${needHtml(g)}
    <div class="pile" aria-label="กองทิ้ง ใบบนสุด ${cardName(g.top)}"><small>ใบล่าสุด</small>${card(g.top, { cls: ui.land ? 'top' : '' })}</div>`;
}

const suitRow = (action, arg) => SUIT_KEYS.map((s) =>
  `<button type="button" class="suit" style="--c:${SUIT_COLOR[s]}" data-do="${action}" data-arg="${arg}:${s}" data-k="suit${s}">${thingArt(s)}<span>${SUITS[s].name}</span></button>`).join('');

function panelHtml() {
  const g = S.game;
  const box = (title, text = '', buttons = '') => `<h2>${title}</h2>${text ? `<p>${text}</p>` : ''}${buttons ? `<div class="row">${buttons}</div>` : ''}`;
  const bark = S.you in ui.quiet ? btn('bark', 'โฮ่ง!', { cls: 'bark' }) : '';
  const grabs = g.quiet.filter((q) => caughtable(q.id)).map((q) => btn('grab', `จับ ${esc(nameOf(q.id))}!`, { arg: q.id, cls: 'grab' })).join('');

  if (!mine(g)) {
    if (bark) return box('เหลือใบเดียวแล้ว!', 'รีบเห่าก่อนเพื่อนจับได้', bark);
    if (grabs) return box('มีคนลืมเห่า!', 'กดก่อนเขานึกได้ เขาต้องจั่วเพิ่ม 2 ใบ', grabs);
    const online = S.members.find((m) => m.id === g.turn)?.online;
    return box(`ตาของ ${esc(nameOf(g.turn))}`, online === false ? 'หลุดอยู่ เดี๋ยวเกมจั่วให้' : '');
  }
  const more = bark + grabs;
  const sel = ui.sel && g.hand.includes(ui.sel) ? ui.sel : null;
  const keep = g.drew ? btn('keep', 'เก็บไว้') : '';
  if (sel && fits(sel, g) && (!g.drew || sel === g.drew)) {
    return wild(sel)
      ? `<h2>${label(sel)} เล่นต่อสีอะไร</h2><div class="suits">${suitRow('put', sel)}</div>${keep + more ? `<div class="row">${keep + more}</div>` : ''}`
      : box(g.drew ? `จั่วได้ ${cardName(sel)}` : cardName(sel), g.drew ? 'วางได้เลย หรือเก็บไว้ก็ได้' : 'แตะการ์ดซ้ำเพื่อวางเลยก็ได้', btn('put', 'วางเลย', { arg: sel, cls: 'main' }) + keep + more);
  }
  if (g.owed) return box(`โดน +${g.owed}!`, 'วางการ์ดบวกทับให้คนถัดไปโดนแทน หรือยอมจั่ว', btn('draw', `จั่ว ${g.owed} ใบ`, { cls: 'main' }) + more);
  const can = g.hand.some((c) => fits(c, g));
  return box('ตาคุณแล้ว', can ? 'เลือกการ์ดที่สีหรือเลขตรงกับกอง' : 'ไม่มีใบที่วางได้ จั่ว 1 ใบ', btn('draw', 'จั่ว 1 ใบ', { cls: can ? '' : 'main' }) + more);
}

function handHtml() {
  const g = S.game;
  if (!me()?.alive) return '<p class="nohand">ดูเพื่อนเล่นไปก่อน รอบหน้าได้เล่นด้วย</p>';
  if (!g.hand.length) return '<p class="nohand">หมดมือแล้ว!</p>';
  const first = g.hand.indexOf(ui.sel);
  return `<div class="cards ${g.hand.length > 12 ? 'lots' : g.hand.length > 8 ? 'many' : ''}" style="--n:${g.hand.length}">${g.hand.map((c, i) => {
    const ok = mine(g) && fits(c, g) && (!g.drew || c === g.drew);
    return card(c, {
      tag: 'button', cls: `${i === first ? 'on' : ''} ${mine(g) && !ok ? 'no' : ''}`,
      attrs: `type="button" data-do="sel" data-arg="${c}" data-k="sel${i}" aria-pressed="${i === first}" aria-label="${cardName(c)}${ok ? ' วางได้' : ''}"`,
    });
  }).join('')}</div>`;
}

/** ไพ่เยอะจนล้นจอ: เลื่อนให้เห็นใบที่วางได้ ไม่งั้นนึกว่าไม่มีแล้วจั่วเพิ่มฟรีๆ */
function reveal() {
  const row = $('#hand .cards');
  const can = [...(row?.querySelectorAll('.card:not(.no)') ?? [])];
  if (!can.length) return;
  const { left, right, width } = row.getBoundingClientRect();
  const x = (c) => c.getBoundingClientRect().left;
  if (can.some((c) => x(c) >= left && x(c) + 24 <= right)) return; // ไพ่ซ้อนกัน เห็นขอบซ้ายก็รู้แล้วว่าใบอะไร
  row.scrollTo({ left: row.scrollLeft + x(can[0]) - left - (width - can[0].offsetWidth) / 2, behavior: 'instant' });
}

// ---------- เหตุการณ์ ----------

const fromDeck = (id, n) => {
  const deck = middle($('#piles .deck'));
  for (let k = 0; k < Math.min(n, 6); k++) fly(deck, seatAt(id), k * 110, 480);
};
/** ฟองคำพูดทับป้ายชื่อแทน ไม่บังหน้าแมว */
const shout = (id, text, cls = '', ms = 2000) => bubble(id, text, cls, ms, 0.7);
/** ป้ายหมาดุโผล่มากลางโต๊ะแวบเดียว */
function sign(title, text) {
  const { left, top, width, height } = $('.center').getBoundingClientRect();
  const w = Math.min(width, 260);
  const h = Math.min(height, 190);
  fx(`<div class="sign" style="left:${left + (width - w) / 2}px;top:${top + (height - h) / 2}px;width:${w}px;height:${h}px">${dogFace()}<p>${esc(title.trim())}<br>${esc(text)}</p></div>`, 1700);
}

function playText({ card: c, suit }) {
  const { face } = parse(c);
  if (face === 'sniff') return `ดมกลิ่น เปลี่ยนเป็นสี${SUITS[suit].name}`;
  if (face === 'pack') return `ยกฝูงมา เปลี่ยนเป็นสี${SUITS[suit].name}`;
  return `วาง ${cardName(c)}`;
}

function react(ev, { by, mine: me_, say }) {
  switch (ev.t) {
    case 'play':
      say(`${by}${playText(ev)}`);
      sfx.play('card');
      sfx.call(parse(ev.card).face, ev.by);
      if (parse(ev.card).wild && !me_) toast(`${by}เปลี่ยนเป็นสี${SUITS[ev.suit].name}`);
      break;
    case 'draw':
      say(`${by}${ev.card ? `จั่วได้ ${cardName(ev.card)}` : ev.n ? 'จั่ว 1 ใบ' : 'ไม่มีการ์ดให้จั่วแล้ว'}`);
      if (ev.card && S.game.drew !== ev.card) flashCard(card(ev.card), 'จั่วได้ แต่ยังวางไม่ได้', 1300);
      if (ev.n && !me_) fromDeck(ev.by, 1);
      if (ev.n) sfx.play('draw');
      break;
    case 'keep':
      say(`${by}เก็บไว้ ไม่วาง`);
      break;
    case 'flip':
      say('งับหาง! วงเล่นย้อนทาง');
      break;
    case 'skip':
      say(`${sp(ev.to).trim()}โดนสั่งให้คอย อดเล่น 1 ตา`);
      shout(ev.to, 'คอย!');
      if (ev.to === S.you) toast(`${by}สั่งให้คุณคอย อดเล่นตานี้`);
      break;
    case 'hit':
      say(`${sp(ev.to).trim()}โดน +${ev.n} อดเล่น 1 ตา`);
      shout(ev.to, `+${ev.n}`);
      fromDeck(ev.to, ev.n);
      sfx.play('nope');
      if (ev.to === S.you) {
        toast(`คุณจั่ว ${ev.n} ใบ และอดเล่นตานี้`);
        navigator.vibrate?.([120, 60, 120]);
      }
      break;
    case 'bark':
      say(`${by}เห่า โฮ่ง! เหลือใบเดียว`);
      shout(ev.by, 'โฮ่ง!', 'woof', Math.max(1800, sfx.say('bark', ev.by) * 1000 + 300));
      break;
    case 'caught':
      say(`${by}จับได้ว่า${sp(ev.to)}ลืมเห่า จั่วเพิ่ม ${ev.n} ใบ`);
      sign(`${subject(ev.to)}ลืมเห่า!`, `จั่วเพิ่ม ${ev.n} ใบ`);
      fromDeck(ev.to, ev.n);
      sfx.play('woof');
      if (ev.to === S.you) navigator.vibrate?.([300]);
      break;
    case 'shuffle':
      say('กองหมด สับกองทิ้งมาใช้ใหม่');
      break;
    case 'timeup':
      if (me_) toast('หมดเวลา เกมเล่นผ่านตาให้แล้ว');
      break;
  }
}

// ---------- คำอธิบาย ----------

const glossary = (cards) => `<dl>${cards.map((c) => `<div>${card(c)}<dt>${label(c)}</dt><dd>${SPECIALS[parse(c).face].desc}</dd></div>`).join('')}</dl>`;
const helpHtml = () => `<h2>วิธีเล่น</h2>
  <p>แมวทั้งแก๊งขโมยของหมาข้างบ้านมาเต็มมือ รีบทิ้งให้หมดก่อนโดนจับได้ ใครหมดมือก่อนชนะ</p>
  <ol><li>ถึงตาคุณ วางการ์ด 1 ใบที่<b>สีหรือเลข</b>ตรงกับใบบนกอง</li>
  <li>ไม่มีใบที่วางได้ ให้จั่ว 1 ใบ ถ้าใบนั้นวางได้จะวางเลยหรือเก็บไว้ก็ได้</li>
  <li>เหลือใบเดียวต้องปลอมเป็นหมา กด <b>โฮ่ง!</b> ถ้าลืมแล้วเพื่อนกดจับได้ก่อน ต้องจั่วเพิ่ม 2 ใบ</li></ol>
  <h3>การ์ดพิเศษ</h3>${glossary(['g-skip', 'b-turn', 'r-two', 'w-sniff', 'w-pack'])}
  <h3>ตั้งค่า: บวกซ้อนกันได้</h3><p>ปกติปิดอยู่ ถ้าหัวห้องเปิด คนที่โดน +2 หรือ +4 วางการ์ดบวกทับได้ ยอดรวมจะไปตกที่คนถัดไป</p>
  ${btn('close', 'เข้าใจแล้ว', { cls: 'main' })}`;

const settingsHtml = ({ seg, turns }) => `<div><h3>การ์ดเริ่มต้น</h3><div class="segs">${Object.keys(LENGTHS).map((k) => seg('length', k, k === 'quick' ? '5 ใบ' : '7 ใบ')).join('')}</div></div>
  ${turns}
  <div class="extras"><h3>กติกาเสริม</h3><div class="extra"><i style="--c:${SUIT_COLOR.g}">${cardArt('g-two')}</i><p><b>บวกซ้อนกันได้</b>โดน +2 หรือ +4 วางการ์ดบวกทับ ให้คนถัดไปโดนแทน</p>
    <div class="segs" role="group" aria-label="บวกซ้อนกันได้">${seg('stack', false, 'ปิด')}${seg('stack', true, 'เปิด')}</div></div></div>`;

// ---------- ปุ่ม ----------

const DO = {
  sel(c) {
    const g = S.game;
    // แตะใบที่ยกไว้ซ้ำ = วางเลย
    if (ui.sel === c && mine(g) && fits(c, g) && !wild(c) && (!g.drew || c === g.drew)) return DO.put(c);
    ui.sel = ui.sel === c ? null : c;
    if (ui.sel && mine(g) && g.drew && c !== g.drew) toast('จั่วมาแล้ว วางได้เฉพาะใบที่เพิ่งจั่ว');
    else if (ui.sel && mine(g) && !fits(c, g)) toast(g.owed ? 'ต้องวางการ์ดบวกทับเท่านั้น' : 'ใบนี้ยังวางไม่ได้ สีหรือเลขไม่ตรงกับกอง');
    render();
  },
  put(arg) {
    const [c, suit] = arg.split(':');
    ui.sel = null;
    act({ a: 'play', card: c, suit });
  },
  draw() {
    ui.sel = null;
    act({ a: 'draw' });
  },
  keep() {
    ui.sel = null;
    act({ a: 'keep' });
  },
  bark: () => act({ a: 'bark' }),
  grab: (id) => act({ a: 'catch', target: id }),
  cancel() {
    ui.sel = null;
    render();
  },
};

export default {
  ...rules,
  sprite,
  DO,
  react,
  glossary,
  help: helpHtml,
  settings: settingsHtml,
  piles: pilesHtml,
  panel: panelHtml,
  hand: handHtml,
  cover,
  poster: (solo) => `<h1>ระวัง<br>หมาดุ</h1>
      <p><span>รีบทิ้งของให้หมดมือ</span> <span>เหลือใบเดียวต้องเห่า</span>${solo ? '' : ' <span>เล่นออนไลน์พร้อมกันได้ 15 คน</span>'}</p>
      ${hero()}`,
  waiting: (g) => (g?.phase === 'play' ? g.turn : null),
  called: () => 'ถึงตาคุณแล้ว',
  busy: () => false,
  untimed: [],
  away: () => false,
  level: () => 0.05,
  champ: 'หมดมือคนแรก!',
  result(g) {
    if (g.winner === S.you) return g.players.filter((p) => p.alive).length > 1 ? 'เนียนมาก หมาจับไม่ได้' : 'เหลือคุณคนเดียวแล้ว';
    const self = g.players.find((p) => p.id === S.you);
    if (!self?.alive) return '';
    return `คุณได้ที่ ${1 + g.players.filter((p) => p.alive && p.count < self.count).length} เหลือ ${self.count} ใบ`;
  },
  arrow: () => true,
  seat(p) {
    const grab = caughtable(p.id);
    return { aim: grab, tap: 'grab', wet: false, cls: [!p.alive && 'out', grab && 'aim', p.alive && p.count === 1 && 'last'] };
  },

  reset() {
    ui.sel = null;
    ui.land = false;
    ui.quiet = {};
    clearTimeout(wake);
  },
  refused() {},

  update(was, g) {
    const now = performance.now();
    ui.quiet = Object.fromEntries((g?.quiet ?? []).map((q) => [q.id, now + q.in]));
    clearTimeout(wake);
    // ปุ่มจับโผล่เองเมื่อหมดเวลาที่ให้เขาเห่าก่อน
    const next = Object.entries(ui.quiet).filter(([id, at]) => id !== S.you && at > now).map(([, at]) => at - now);
    if (next.length) wake = setTimeout(render, Math.min(...next) + 30);
    if (!g) return;
    ui.land = S.events.some((ev) => ev.t === 'play') || (ui.land && was?.stamp === g.stamp && was.deck === g.deck);
    if (ui.sel && !g.hand.includes(ui.sel)) ui.sel = null;
    if (g.drew && was?.drew !== g.drew) ui.sel = g.drew;
  },
  after(was, g) {
    if (g && mine(g) && (was?.stamp !== g.stamp || !was)) reveal();
  },
  input() {},
};
