// หน้าโต๊ะของเกมแมวไม่อาบน้ำ: การ์ด แผงปุ่ม ข้อความ และเอฟเฟกต์ ส่วนที่ทุกเกมใช้ร่วมกันอยู่ใน js/app.js กับ js/kit.js
import { catFace } from '../../js/art.js';
import {
  $, act, bubble, btn, closeSheet, closeX, core, esc, flashCard, fly, fx, me, middle, nameOf, openSheet, patch, prop, S, seatAt, sheet, skit, sp, still, subject, taskClock, toast, who,
} from '../../js/kit.js';
import * as sfx from '../../js/sound.js';
import { LENGTHS } from '../../shared/common.js';
import { CARD_COLOR, cardArt, goofyFace, hero, sprite } from './art.js';
import { CARDS, EXTRAS, typesWith } from './cards.js';
import rules from './rules.js';

const ui = { sel: null, aim: null, hidePos: 0, hideSet: false, five: null, order: [] };
const render = () => core.render();

const cardName = (t) => CARDS[t].name;
/** ตอนนี้เกมรอใครกดอยู่ */
const hiderOf = (g) => g.hider ?? g.turn; // คนที่กำลังซ่อนขัน ปกติคือเจ้าของเทิร์น แต่อาจเป็นคนที่โดนเลเซอร์หรือได้ขันจากเพื่อน
const waitingFor = (g) => (g?.phase === 'favor' ? g.favor.target : g?.phase === 'hide' ? hiderOf(g) : g?.phase === 'over' ? null : g?.turn);
const countOf = (t) => S.game.hand.filter((c) => c === t).length;

function card(type, { count = 1, tag = 'div', attrs = '', cls = '', note = '' } = {}) {
  return `<${tag} class="card ${type} ${cls}" style="--c:${CARD_COLOR[type]}" ${attrs}>${cardArt(type)}
    <span class="card-name">${cardName(type)}</span>${count > 1 ? `<span class="count">${count}</span>` : ''}${
    note ? `<span class="note">${note}</span>` : ''}</${tag}>`;
}

function playText({ kind, cards, to, want }) {
  const [c] = cards;
  if (kind === 'pair') return `ใช้คู่${cardName(c)} หยิบการ์ดจาก${sp(to)}`;
  if (kind === 'triple') return `ใช้ตอง${cardName(c)} ขอ${cardName(want)}จาก${sp(to)}`;
  if (kind === 'five') return `ใช้ชุด 5 แบบ เก็บ${cardName(want)}จากกองทิ้ง`;
  if (kind === 'beg') return `อ้อนขอการ์ดจาก${sp(to)}`;
  if (kind === 'sneak') return `ย่องเบาไปหา${sp(to)}`;
  if (kind === 'trade') return `ขอสลับมือกับ${sp(to)}`;
  if (kind === 'point') return `ชี้เป้าไปที่${sp(to)}`;
  if (kind === 'bullseye') return `ใช้แมวเป้า เล็งไปที่${sp(to)}`;
  if (kind === 'dryer') return `เป่าขน${sp(to)}ให้กลับมาเล่น`;
  return `เล่น${cardName(kind)}`;
}

/** เล่าเหตุการณ์ในเกม by = ชื่อคนทำ (ใช้ขึ้นต้นประโยค), mine = เราเป็นคนทำ, say = จดลงประวัติ */
function react(ev, { by, mine, say }) {
  switch (ev.t) {
    case 'draw':
      if (ev.kept) {
        // ภาพกับเสียงต้องคล้ายจั่วธรรมดา คนนั่งข้างๆ จะได้ไม่รู้
        say(`คุณจั่วเจอขัน${ev.other ? 'อีกใบ' : ''} แอบซุกไว้แล้ว`);
        flash('bath', 'แอบซุกไว้แล้ว มีแค่คุณที่รู้', 2800);
        sfx.play('draw');
        break;
      }
      say(`${by}${ev.bottom ? 'ล้วงใต้กอง' : 'จั่ว'}${ev.card ? `ได้${cardName(ev.card)}` : ev.bottom ? 'ไป 1 ใบ' : 'การ์ด'}`);
      if (ev.card) flash(ev.card, ev.bottom ? 'ล้วงใต้กองได้' : 'จั่วได้');
      sfx.play('draw');
      break;
    case 'play':
      say(`${by}${playText(ev)}`);
      sfx.play('card');
      sfx.call(ev.kind, ev.by);
      break;
    case 'nope':
      say(`${by}เมินใส่${sp(ev.to)}`);
      bubble(ev.by, 'เมิน!');
      sfx.play('nope');
      sfx.call('ignore', ev.by);
      break;
    case 'cancelled':
      say(`การ์ดของ${sp(ev.by)}ไม่มีผล`);
      if (mine) toast('โดนเมิน! การ์ดของคุณไม่มีผล');
      break;
    case 'pass':
      say(`${by}${ev.kind === 'point' ? 'ชี้เป้า' : 'โบ้ย'}ให้${sp(ev.to)}เล่น ${ev.turns} เทิร์น`);
      if (ev.to === S.you) toast(`${by}${ev.kind === 'point' ? 'ชี้เป้ามาที่คุณ' : 'โบ้ยใส่คุณ'} ต้องเล่น ${ev.turns} เทิร์น`);
      break;
    case 'sleep':
      say(`${by}แกล้งหลับ ไม่ต้องจั่ว`);
      break;
    case 'reverse':
      say(`${by}กลับหลังหัน วงเล่นย้อนทางแล้ว`);
      break;
    case 'trade':
      say(`${by}สลับการ์ดทั้งมือกับ${sp(ev.to)}`);
      if (mine) toast(`นี่คือการ์ดที่ได้จาก ${nameOf(ev.to)}`);
      else if (ev.to === S.you) toast(ev.bath ? `มือที่ได้จาก ${nameOf(ev.by)} มีขันซุกอยู่! ใครหยิบไปคนนั้นโดน` : `${by}สลับการ์ดทั้งมือกับคุณแล้ว`);
      break;
    case 'prank':
      say(ev.to ? `${by}สะบัดน้ำใส่${sp(ev.to)}ทำ${cardName(ev.card)}หล่น` : `${by}สะบัดน้ำใส่กองจั่ว การ์ดสับใหม่หมด`);
      prankFx(ev);
      break;
    case 'missed':
      if (mine) toast(`${nameOf(ev.to)} ไม่มีการ์ดให้หล่นแล้ว เลือกแกล้งใหม่ได้`);
      break;
    case 'peek':
      say(`${by}แอบส่องกองจั่ว`);
      break;
    case 'arrange':
      say(`${by}เรียงการ์ดบนกองใหม่แล้ว`);
      break;
    case 'scratch':
      say(`${by}ตะกุยกองจั่วจนเละ`);
      break;
    case 'give':
      if (ev.to === S.you) flash(ev.card, `${by}ให้คุณ`);
      say(ev.card ? `${by}ให้${cardName(ev.card)}กับ${sp(ev.to)}` : `${by}ให้การ์ดกับ${sp(ev.to)}`);
      break;
    case 'steal':
      if (mine) flash(ev.card, `ได้จาก ${nameOf(ev.to)}`);
      else if (ev.to === S.you) toast(`${by}เอา${cardName(ev.card)}ของคุณไป`);
      say(ev.card ? `${by}ได้${cardName(ev.card)}จาก${sp(ev.to)}` : `${by}หยิบการ์ดของ${sp(ev.to)}ไป 1 ใบ`);
      break;
    case 'miss':
      say(`${by}ไม่ได้อะไรจาก${sp(ev.to)}`);
      if (mine) toast(ev.card ? `${nameOf(ev.to)} ไม่มี${cardName(ev.card)}` : `${nameOf(ev.to)} ไม่มีการ์ดเหลือแล้ว`);
      break;
    case 'pick':
      if (mine) flash(ev.card, 'เก็บจากกองทิ้ง');
      say(`${by}เก็บ${cardName(ev.card)}จากกองทิ้ง`);
      break;
    case 'bath':
      say(`${by}${ev.from ? `ได้ขันที่${sp(ev.from)}ซุกไว้` : `${ev.bottom ? 'ล้วงใต้กอง' : 'จั่ว'}เจอขัน${ev.other ? 'อีกใบ' : ''}`}${ev.kept ? ' แต่ซุกไว้ทัน!' : ev.saved ? ' แต่หนีทัน!' : '!'}`);
      splash(ev);
      break;
    case 'stashed':
      say(`${by}ซุกขันไว้ในมือ ใครหยิบไปคนนั้นโดน`);
      break;
    case 'fell':
      say(`ขันที่${sp(ev.by)}ซุกไว้ หล่นกลับเข้ากอง`);
      if (mine) toast('ขันที่คุณซุกไว้ หล่นกลับเข้ากองแล้ว');
      break;
    case 'revive':
      say(`${by}เป่าขน${sp(ev.to)}จนแห้ง กลับมาเล่นแล้ว`);
      reviveFx(ev);
      break;
    case 'fizzle':
      say(`${sp(ev.to)}ออกไปแล้ว ไดร์เป่าขนกลับเข้ามือ${sp(ev.by)}`);
      if (mine) toast(`${nameOf(ev.to)} ออกไปแล้ว ได้ไดร์เป่าขนคืน`);
      break;
    case 'show':
      showFx(ev);
      break;
    case 'laser':
      say(`เลเซอร์แดงหยุดที่${sp(ev.to).trimEnd()} เลยต้องเป็นคนจั่ว`);
      break;
    case 'bullseye':
      say(`แมวเป้าลงที่${sp(ev.to).trimEnd()} เลยต้องเป็นคนจั่ว`);
      break;
    case 'orange':
      say(`แมวส้ม${{ peek: 'ไปแอบส่องกองมาให้', steal: 'ไปคาบการ์ดเพื่อนมาให้', sleep: 'นอนทับกอง ไม่ต้องจั่ว', more: 'ป่วน จั่วเพิ่ม 1 ใบ' }[ev.got]}`);
      break;
    case 'zoom':
      say('ทุกคนส่งการ์ดทั้งมือให้คนถัดไป');
      if (ev.from && S.game.phase !== 'splash') toast(S.game.hand.length ? `การ์ดมือนี้มาจาก ${nameOf(ev.from)}` : `${nameOf(ev.from)} ไม่มีการ์ดส่งมาให้`);
      break;
    case 'parcel':
      if (ev.card && ev.card !== 'bath' && S.game.phase !== 'splash') flash(ev.card, 'ได้จากกล่อง');
      if (ev.gave === 'bath') toast('ขันที่คุณซุกไว้ ไปอยู่กับคนอื่นแล้ว!');
      say(ev.card ? `คุณใส่${cardName(ev.gave)}ลงกล่อง ได้${cardName(ev.card)}` : ev.n ? 'กล่องพัสดุแจกการ์ดคืนครบแล้ว' : 'กล่องพัสดุว่างเปล่า');
      break;
    case 'hidden':
      say(mine && ev.pos !== undefined ? `คุณซ่อนขันไว้${ev.pos ? (ev.pos >= S.game.deck - 1 ? 'ล่างสุด' : `ใบที่ ${ev.pos + 1} จากบน`) : 'บนสุด'}` : `${by}แอบซ่อนขันไว้ในกองแล้ว`);
      break;
    case 'out':
      say(`${by}โดนอาบน้ำ ตกรอบ`);
      break;
    case 'left':
      say(`${by}ออกจากเกม`);
      break;
    case 'win':
      say(`${by}ชนะ!`);
      sfx.play('win');
      break;
  }
}

// ---------- ห้องรอ ----------

const EXTRA_HINT = {
  stash: 'เจอขันแล้วแอบเก็บไว้ในมือ ใครมาหยิบไปโดนแทน',
  dryer: 'เป่าเพื่อนที่เปียกให้กลับมาเล่น แต่ขันเพิ่ม 1 ใบ',
  orange: 'สุ่มว่าจะช่วยหรือจะป่วน เอาแน่เอานอนไม่ได้',
  laser: 'จุดแดงหยุดที่ใคร คนนั้นต้องจั่วแทน',
  bullseye: 'คนที่ 2 ถัดจากเราต้องจั่วแทน',
  zoom: 'ทุกคนส่งการ์ดทั้งมือให้คนถัดไป',
  parcel: 'สุ่มการ์ดทุกคนใส่กล่อง เขย่าแล้วแจกคืน',
};

function settingsHtml({ seg, turns }) {
  return `<div><h3>ความยาวเกม</h3><div class="segs">${Object.entries(LENGTHS).map(([k, v]) => seg('length', k, v)).join('')}</div></div>
      ${turns}
      <div class="extras"><h3>การ์ดเสริม</h3>${EXTRAS.map((t) => `<div class="extra"><i style="--c:${CARD_COLOR[t]}">${cardArt(t)}</i><p><b>${cardName(t)}</b>${EXTRA_HINT[t]}</p>
        <div class="segs" role="group" aria-label="${cardName(t)}">${seg(t, false, 'ปิด')}${seg(t, true, 'เปิด')}</div></div>`).join('')}</div>`;
}

// ---------- โต๊ะ ----------

function pilesHtml() {
  const g = S.game;
  const top = g.discard.at(-1);
  const risk = Math.round((g.baths / Math.max(1, g.deck)) * 100);
  const myDraw = g.phase === 'play' && g.turn === S.you;
  return `<div class="pile"><button type="button" class="deck" data-do="draw" data-k="deck" ${myDraw ? '' : 'disabled'} aria-label="กองจั่ว ${g.deck} ใบ"><svg aria-hidden="true"><use href="#dipper"/></svg></button></div>
    <div class="risk" aria-label="โอกาสเจอขัน ${risk}%"><strong>${risk}%</strong><span>เจอขัน</span></div>
    <div class="pile" aria-label="กองทิ้ง">${top ? card(top, { cls: 'top' }) : '<div class="card empty"></div>'}</div>
    <p class="left"><b>${g.deck} ใบ</b> มีขัน ${g.baths}</p>`;
}

function panelHtml() {
  const g = S.game;
  const mine = g.turn === S.you;
  const box = (title, text = '', buttons = '') => `<h2>${title}</h2>${text ? `<p>${text}</p>` : ''}${buttons ? `<div class="row">${buttons}</div>` : ''}`;
  const name = (id) => esc(nameOf(id));
  const sub = (id) => esc(subject(id));

  if (g.phase === 'pending') {
    const p = g.pending;
    const off = p.nopes % 2 === 1;
    const can = me()?.alive && p.lastBy !== S.you && g.hand.includes('ignore');
    const label = off ? 'เมินกลับ ให้การ์ดมีผล' : 'เมิน! ยกเลิกการ์ดนี้';
    return box(`${sub(p.by)}${esc(playText({ ...p, to: p.target }))}`,
      p.nopes ? (off ? `${sub(p.lastBy)}เมินใส่ การ์ดนี้จะไม่มีผล` : `${sub(p.lastBy)}เมินกลับ การ์ดนี้จะมีผล`) : 'กำลังรอว่ามีใครจะเมินไหม',
      can ? btn('nope', label, { cls: 'main' }) : '');
  }

  if (g.phase === 'show') {
    return box(...{
      orange: ['แมวส้มกำลังคิดว่าจะทำอะไร', 'ผลออกมาแบบสุ่ม ลุ้นเอา'],
      laser: ['เลเซอร์แดงกำลังวิ่ง!', 'หยุดที่ใคร คนนั้นต้องจั่ว'],
      bullseye: [g.next === g.show.to ? 'เป้ากำลังลอยไป!' : 'เป้ากำลังลอยข้ามหัว!', 'ลงที่ใคร คนนั้นต้องจั่วแทน'],
      zoom: ['ตีสามแล้ว แมวดีด!', 'ทุกคนส่งการ์ดทั้งมือให้คนถัดไป'],
      parcel: ['กำลังเขย่ากล่องพัสดุ', 'สุ่มการ์ดมาคนละใบ แล้วแจกคืน'],
    }[g.show.kind]);
  }

  if (g.phase === 'splash') return box(`${sub(g.splash.by)}${g.splash.from ? `เจอขันที่${esc(sp(g.splash.from))}ซุกไว้!` : 'จั่วเจอขัน!'}`);

  if (g.phase === 'favor') {
    const { by, target } = g.favor;
    if (target !== S.you) return box(`รอ ${name(target)} เลือกการ์ดให้${esc(sp(by))}`);
    return ui.sel
      ? box(`${sub(by)}อ้อนขอการ์ดคุณ`, ui.sel === 'bath' ? `ให้ขันไปเลยไหม ${name(by)} โดนแทนแน่` : `ให้${cardName(ui.sel)}ไหม`, btn('give', `ให้${cardName(ui.sel)}`, { cls: 'main' }))
      : box(`${sub(by)}อ้อนขอการ์ดคุณ`, 'แตะเลือกการ์ดที่จะให้ 1 ใบ');
  }

  if (g.phase === 'sneak') {
    const { by, target } = g.sneak;
    if (mine) return box('ย่องเบาสำเร็จ', `เลือกการ์ดจากมือ ${name(target)} 1 ใบ`, btn('task', 'เลือกการ์ด', { cls: 'main' }));
    return box(`${sub(by)}กำลังเลือกหยิบการ์ดจากมือ${esc(sp(target))}`, 'การ์ดคว่ำอยู่ ไม่มีใครรู้ว่าจะได้ใบไหน');
  }

  if (g.phase === 'arrange') {
    if (mine) return box('ตาทิพย์เปิดแล้ว', 'เรียงการ์ด 3 ใบบนสุดได้ตามใจ', btn('task', 'เรียงการ์ด', { cls: 'main' }));
    return box(`${name(g.turn)} กำลังเรียงการ์ดบนกองใหม่`, 'ใบต่อไปอาจไม่ใช่ใบเดิมแล้ว');
  }

  if (g.phase === 'hide') {
    if (hiderOf(g) !== S.you) return box(`${name(hiderOf(g))} กำลังเอาขันไปซ่อนในกอง`, 'ไม่มีใครรู้ว่าซ่อนไว้ตรงไหน');
    const quick = [[0, 'บนสุด'], [1, 'ใบที่ 2'], [g.deck, 'ล่างสุด']].filter(([p], i, all) => p <= g.deck && all.findIndex(([q]) => q === p) === i);
    const again = g.turn === S.you && drawsNext(g) === S.you ? g.turnsLeft - (g.stay ? 0 : 1) : 0;
    return `<h2>หนีทัน! เอาขันไปซ่อนตรงไหนดี</h2>
      <p class="tally">${g.baths ? `ในกองยังมีขันใบอื่นอีก ${g.baths} ใบ` : 'ในกองไม่มีขันใบอื่นแล้ว'}${again ? ` ${g.baths ? 'และ' : 'แต่'}คุณต้องจั่วอีก ${again} ใบ` : ''}</p>
      <div class="hide"><input type="range" id="hidepos" min="0" max="${g.deck}" value="${ui.hidePos}" aria-label="ตำแหน่งที่ซ่อนขัน"><output id="hidelabel">${hideLabel()}</output></div>
      <div class="row">${quick.map(([p, t]) => btn('hidepos', t, { arg: p })).join('')}${btn('hide', 'ซ่อนตรงนี้', { cls: 'main' })}</div>`;
  }

  const my = me();
  if (!my) return box(`ตาของ ${name(g.turn)}`, 'เกมเริ่มไปแล้ว รอบหน้าคุณได้เล่นแน่นอน');
  if (!my.alive) return box(`ตาของ ${name(g.turn)}`, g.prank === 'ready' ? 'คุณเปียกแล้ว แต่ยังแกล้งเพื่อนได้' : 'คุณเปียกแล้ว ดูเพื่อนเล่นต่อ หรือส่งเสียงแซวได้');

  if (ui.aim) return box(`แตะเลือกเพื่อนที่จะ${ui.aim.n > 1 ? 'เอาการ์ด' : { beg: 'อ้อน', sneak: 'ย่องไปหา', point: 'ให้เล่นแทน', trade: 'สลับมือด้วย', dryer: 'เป่าขนให้' }[ui.aim.card]}`, '', btn('cancel', 'ยกเลิก'));

  if (ui.sel) {
    const t = ui.sel;
    const n = countOf(t);
    const c = CARDS[t];
    const acts = [];
    if (t === 'bath') return `${closeX('cancel')}${box('ขันที่ซุกไว้', 'ใครมาหยิบ ขอ หรือสลับมือเอาไป คนนั้นโดนแทน ถ้าในกองไม่เหลือขัน ใบนี้จะหล่นกลับเข้ากอง')}`;
    if (mine) {
      if (!c.cat && !['ignore', 'escape', 'stash'].includes(t)) acts.push(btn('play', `เล่น${c.name}`, { arg: 1, cls: 'main' }));
      if (n >= 2) acts.push(btn('play', 'ใช้ 2 ใบ สุ่มหยิบ', { arg: 2, cls: c.cat ? 'main' : '' }));
      if (n >= 3) acts.push(btn('play', 'ใช้ 3 ใบ เจาะจงขอ', { arg: 3 }));
    }
    const aimed = t === 'bullseye' && mine ? `<br><b>ตอนนี้เล็งไปที่${esc(sp(g.second).trimEnd())}</b>` : '';
    return `${closeX('cancel')}${box(c.name, c.desc + aimed, acts.join(''))}`;
  }

  if (mine) {
    const kinds = playable(g.hand).length;
    const title = g.spun && g.turnsLeft > 1 ? `ต้องจั่ว ${g.turnsLeft} ใบ` : g.sub ? 'คุณแห้งแล้ว กลับมาเล่นต่อเลย!' : g.turnsLeft > 1 ? `โดน ×${g.turnsLeft} ต้องเล่น ${g.turnsLeft} รอบ` : g.passed || g.spun ? 'ยังเป็นตาคุณ เหลืออีก 1 รอบ' : 'ตาคุณแล้ว';
    const notes = [S.roster[g.sub] ? `${subject(g.sub)}เป่าขนให้ ถึงตาคุณเลย` : '', S.roster[g.passed] ? `เพราะ${sp(g.passed)}ส่งตามาให้` : '', g.spun ? 'แมวส้มป่วน เลยต้องจั่วเพิ่ม' : '', spyNote(g.spy)].filter(Boolean);
    return box(title, esc(notes.join(' ').trim()) || 'แตะการ์ดเพื่อเล่นกี่ใบก็ได้ แล้วจั่วเพื่อจบเทิร์น',
      btn('draw', 'จั่วการ์ด', { cls: 'main' }) + (kinds >= 5 && g.discard.length ? btn('five', 'ใช้ชุด 5 แบบ') : ''));
  }
  // นับจากคนต่อไปวนตามทิศจนถึงเรา
  const alive = g.players.filter((p) => p.alive).map((p) => p.id);
  const gap = ((alive.indexOf(S.you) - alive.indexOf(g.next)) * (g.dir ?? 1) + alive.length) % alive.length + 1;
  return box(`ตาของ ${name(g.turn)}${g.turnsLeft > 1 ? ` เหลือ ${g.turnsLeft} เทิร์น` : ''}`, `${g.sub ? `${esc(subject(g.sub))}เป่าขนให้กลับมา ` : ''}${gap === 1 ? 'คนต่อไปคือคุณ' : `อีก ${gap} คนจะถึงตาคุณ`}`);
}

/** สิ่งที่ส่องไว้ไม่ตรงกับกองแล้ว บอกเหตุผล จะได้ไม่คิดว่าตาแมวหลอก */
function spyNote(spy) {
  if (!spy) return '';
  if (spy.why) {
    const what = { hidden: 'ซ่อนขันกลับเข้ากอง', scratch: 'ตะกุยกอง', prank: 'สะบัดน้ำใส่กอง', arrange: 'เรียงกองใหม่', left: 'ออกจากเกม', dryer: 'เป่าขนเพื่อน ขันเพิ่มเข้ากอง', fell: 'ทำขันที่ซุกไว้หล่นเข้ากอง' }[spy.why.t];
    return `ที่ส่องไว้ไม่ตรงแล้ว ${subject(spy.why.by)}${what}`;
  }
  return spy.gone >= spy.cards.length ? 'ใบที่ส่องไว้ถูกจั่วไปหมดแล้ว' : '';
}

/** ซ่อนขันเสร็จแล้วใครต้องจั่วต่อ */
function drawsNext({ turn, next, stay, turnsLeft, players }) {
  return (stay || turnsLeft > 1) && players.find((p) => p.id === turn).alive ? turn : next;
}
const hideTop = (g) => (drawsNext(g) !== S.you ? 'บนสุด คนต่อไปเจอแน่' : g.turn === S.you ? 'บนสุด แต่คุณต้องจั่วอีก ระวังเจอเอง' : 'บนสุด แต่ตาต่อไปคือคุณ ระวังเจอเอง');
const hideLabel = () => (ui.hidePos === 0 ? hideTop(S.game) : ui.hidePos >= S.game.deck ? 'ล่างสุดของกอง' : `ใบที่ ${ui.hidePos + 1} จากบน`);

/** การ์ดแบบต่างๆ ในมือที่เล่นได้ ไม่นับขันที่ซุกไว้ */
const playable = (hand) => [...new Set(hand)].filter((t) => t !== 'bath');

function handHtml() {
  const { hand } = S.game;
  if (!me()?.alive) return ghostHtml();
  if (!hand.length) return '<p class="nohand">ไม่มีการ์ดในมือ</p>';
  return `<div class="cards">${[...new Set(hand)].map((t) =>
    card(t, {
      count: countOf(t), tag: 'button', cls: ui.sel === t ? 'on' : '',
      attrs: `type="button" data-do="sel" data-arg="${t}" data-k="sel${t}" aria-pressed="${ui.sel === t}" aria-label="${t === 'bath' ? 'ขันที่ซุกไว้' : cardName(t)} ${countOf(t)} ใบ"`,
    })).join('')}</div>`;
}

/** แมวเปียก: ใช้ที่ว่างตรงการ์ดในมือ กดได้ตลอดไม่ว่าเกมอยู่ช่วงไหน */
function ghostHtml() {
  const box = (text, buttons = '') => `<div class="ghost"><p>${text}</p>${buttons && `<div class="row">${buttons}</div>`}</div>`;
  if (ui.aim?.prank) return box('แตะแมวที่จะสะบัดน้ำใส่', btn('cancel', 'ยกเลิก'));
  switch (S.game.prank) {
    case 'ready':
      return box('แกล้งเพื่อนได้ 1 ครั้ง สะบัดน้ำใส่อะไรดี', btn('shake', 'กองจั่ว ให้สับใหม่') + btn('soak', 'เพื่อน ให้การ์ดหล่น'));
    case 'queued':
      return box('ตัวเปียกพร้อมแล้ว รอเปลี่ยนตาจะสะบัดทันที');
    case 'used':
      return box('แกล้งไปแล้ว นั่งลุ้นว่าใครเปียกคนต่อไป');
  }
  return '';
}

// ---------- หน้าต่างซ้อน ----------

const peekHtml = (cards) => `<h2>ตาแมวเห็นว่า</h2><p>เรียงจากใบบนสุดของกอง มีแค่คุณที่เห็น</p>
  <div class="spread">${cards.map((c, i) => card(c, { note: i ? `ใบที่ ${i + 1}` : 'บนสุด' })).join('')}</div>${btn('close', 'จำได้แล้ว', { cls: 'main' })}`;

/** ช่วงที่ต้องเลือกในหน้าต่าง: เปิดให้เอง ถ้าเผลอปิดกดเปิดใหม่จากแผงได้ */
function openTask() {
  const g = S.game;
  if (g.turn !== S.you || !(g.phase === 'sneak' || g.phase === 'arrange')) return;
  openSheet(g.phase === 'sneak' ? sneakHtml() : arrangeHtml(), { phase: g.phase });
}
function sneakHtml() {
  const { target } = S.game.sneak;
  const { count } = S.game.players.find((p) => p.id === target);
  return `<h2>การ์ดในมือ ${esc(nameOf(target))}</h2><p>แตะหยิบ 1 ใบ สับแล้ว เดาจากตำแหน่งไม่ได้</p>${taskClock()}
    <div class="grid">${Array.from({ length: count }, (_, i) => `<button type="button" class="card facedown" data-do="rob" data-arg="${i}" aria-label="ใบที่ ${i + 1}"><svg aria-hidden="true"><use href="#dipper"/></svg></button>`).join('')}</div>`;
}

const arrangeHtml = () => `<h2>เรียงการ์ดบนกอง</h2><p>ใบซ้ายสุดจะถูกจั่วก่อน กดลูกศรเพื่อสลับที่</p>${taskClock()}
  <div class="spread" id="order">${orderHtml()}</div>${btn('arrange', 'วางตามนี้', { cls: 'main' })}`;
const orderHtml = () => ui.order.map((from, i) => `${i ? `<button type="button" class="swap" data-do="swap" data-arg="${i}" data-k="swap${i}" aria-label="สลับใบที่ ${i} กับใบที่ ${i + 1}">⇄</button>` : ''}${
  `<div class="slot"><b>${i ? `ใบที่ ${i + 1}` : 'บนสุด'}</b>${card(S.game.top[from])}</div>`}`).join('');

const wantHtml = () => `<h2>อยากได้การ์ดอะไร</h2><p>ถ้าเพื่อนมี เขาต้องให้ ถ้าไม่มีก็อด</p>
  <div class="grid">${typesWith(S.game.extras ?? []).map((t) => card(t, { tag: 'button', attrs: `type="button" data-do="want" data-arg="${t}"` })).join('')}</div>${btn('close', 'ยกเลิก')}`;

function fiveHtml() {
  const kinds = playable(S.game.hand);
  const { set } = ui.five;
  if (set.length < 5 || !ui.five.ok) {
    return `<h2>เลือกการ์ด 5 แบบที่จะทิ้ง</h2><p>แลกกับการ์ดใบไหนก็ได้จากกองทิ้ง เลือกแล้ว ${set.length} จาก 5</p>
      <div class="grid">${kinds.map((t) => card(t, { tag: 'button', cls: set.includes(t) ? 'on' : '', attrs: `type="button" data-do="fivepick" data-arg="${t}" data-k="five${t}" aria-pressed="${set.includes(t)}"` })).join('')}</div>
      <div class="row">${btn('fiveok', 'เลือกการ์ดที่อยากได้', { cls: 'main', off: set.length !== 5 })}${btn('close', 'ยกเลิก')}</div>`;
  }
  return `<h2>เก็บใบไหนจากกองทิ้ง</h2><div class="grid">${[...new Set(S.game.discard)].map((t) => card(t, { tag: 'button', attrs: `type="button" data-do="fivewant" data-arg="${t}"` })).join('')}</div>${btn('close', 'ยกเลิก')}`;
}

const glossary = (types) => `<dl>${types.map((t) => `<div>${card(t)}<dt>${cardName(t)}</dt><dd>${CARDS[t].desc}</dd></div>`).join('')}</dl>`;
/** การ์ดเสริม: ระหว่างเกมบอกเฉพาะใบที่เปิดใช้อยู่ */
function extraHelp() {
  const on = S?.game ? S.game.extras ?? [] : EXTRAS;
  if (!on.length) return '';
  return `<h3>การ์ดเสริม</h3><p>${S?.game ? 'เกมนี้เปิดใช้อยู่' : 'ปิดไว้ก่อน หัวห้องเปิดได้ทีละใบในห้องรอ'}</p>${glossary(on)}`;
}

const helpHtml = () => `<h2>วิธีเล่น</h2>
  <ol><li>ถึงตาคุณ จะเล่นการ์ดกี่ใบก็ได้ หรือไม่เล่นเลยก็ได้</li><li>จบเทิร์นด้วยการจั่ว 1 ใบ</li><li>จั่วเจอขันแล้วไม่มีการ์ดหนีทัน โดนอาบน้ำ ตกรอบ</li><li>คนสุดท้ายที่ตัวแห้งชนะ</li></ol>
  <p>น้ำข้างหลังยิ่งสูง แปลว่าใบต่อไปยิ่งมีโอกาสเป็นขัน</p>
  ${glossary(['bath', 'escape', 'ignore', 'pass', 'point', 'sleep', 'reverse', 'peek', 'arrange', 'bottom', 'scratch', 'beg', 'sneak', 'trade'])}
  ${extraHelp()}
  <h3>ใช้การ์ดเหมือนกันหลายใบ</h3>
  <ul><li><b>2 ใบเหมือนกัน</b> สุ่มหยิบการ์ดจากมือเพื่อน 1 ใบ</li><li><b>3 ใบเหมือนกัน</b> ขอการ์ดที่ระบุชื่อ ถ้าเพื่อนมีต้องให้</li><li><b>5 ใบไม่ซ้ำแบบ</b> เก็บการ์ดใบไหนก็ได้จากกองทิ้ง</li></ul>
  <h3>เปียกแล้วยังแกล้งได้</h3>
  <p>คนตกรอบสะบัดน้ำได้คนละ 1 ครั้ง ใส่กองจั่วให้สับใหม่ หรือใส่เพื่อนให้การ์ดหล่น 1 ใบ มีผลตอนเปลี่ยนตา</p>
  ${btn('close', 'เข้าใจแล้ว', { cls: 'main' })}`;

// ---------- เอฟเฟกต์ ----------

const flash = (type, caption, ms) => flashCard(card(type), caption, ms);

function prankFx({ by, to, card: lost }) {
  const { avatar } = who(by);
  const text = to ? `${subject(by)}ทำ${cardName(lost)}ของ${sp(to)}หล่น` : `${subject(by)}สะบัดน้ำใส่กองจั่ว`;
  // ให้คนที่เพิ่งได้การ์ดเห็นการ์ดตัวเองก่อน และไม่ทับตอนเพื่อนเพิ่งกลับมา
  setTimeout(() => {
    if (!S?.game) return;
    fx(`<div class="prank">${catFace(avatar, true)}<p>${esc(text)}</p></div>`, 2000);
    sfx.play('shake');
  }, $('#fx .revive') ? 2600 : $('#fx .flash') ? 1400 : 0);
}

/** เพื่อนที่เปียกกลับมาแห้ง */
function reviveFx({ by, to }) {
  const { avatar } = who(to);
  fx(`<div class="revive"><div class="blow">${catFace(avatar, true, 'face damp')}${catFace(avatar, false, 'face fluffy')}<svg class="blower" aria-hidden="true"><use href="#blower"/></svg></div>
    <p>${esc(`${subject(by)}เป่าขนให้${sp(to)}`)}</p><h2>${esc(subject(to))}กลับมาแล้ว!</h2></div>`, 2700);
  sfx.play('safe');
}

// ---------- การ์ดที่ต้องลุ้นพร้อมกันทั้งวง (เวลารวมอยู่ใน SHOW_MS ของ rules.js) ----------

function showFx(ev) {
  const { players, dir } = S.game;
  const i = players.findIndex((p) => p.id === ev.by);
  const ring = players.map((_, k) => players[(i + k * dir + players.length) % players.length]).filter((p) => p.alive);
  ({ orange: orangeFx, laser: laserFx, bullseye: bullseyeFx, zoom: zoomFx, parcel: parcelFx })[ev.kind](ev, ring);
}

function orangeFx({ by, to, got }) {
  const what = {
    peek: `แอบส่องกองมาให้${sp(by)}`, steal: `ไปคาบการ์ดของ${sp(to)}มา!`, sleep: 'นอนทับกอง ไม่ต้องจั่ว!', more: `ป่วน! ${subject(by)}ต้องจั่วเพิ่ม`,
  }[got];
  skit(goofyFace(), what.replace(/\s+/g, ' ').trim(), 3000, 'think');
  sfx.say(0, by);
}

/** จุดแดงวิ่งผ่านหน้าแมวทีละตัว เร็วแล้วค่อยๆ ช้าลงจนหยุด */
function laserFx({ by, to }, ring) {
  const ids = ring.map((p) => p.id);
  const hops = Math.max(1, Math.round(16 / ids.length)) * ids.length + ids.indexOf(to);
  // ชี้ที่หน้าผาก จะได้ไม่บังตา
  const size = $('#cats .ring')?.offsetHeight ?? 64;
  const stops = Array.from({ length: hops + 1 }, (_, k) => seatAt(ids[k % ids.length])).map((p) => p && [p[0], p[1] - size * 0.24]);
  const run = still() ? 1 : 2900;
  if (stops.every(Boolean)) {
    fx(`<i class="beam" style="--s:${Math.min(18, size * 0.24)}px"></i>`, 4400).animate(
      stops.map(([x, y], k) => ({ transform: `translate(${x}px, ${y}px)`, offset: 1 - (1 - k / hops) ** (1 / 2.4) })),
      { duration: run, fill: 'both' },
    );
  }
  setTimeout(() => {
    if (S?.game?.show?.kind !== 'laser') return;
    skit(`<div class="zapped">${catFace(who(to).avatar)}<i class="beam"></i></div>`, to === by ? `วนกลับมาโดน${sp(to)}เอง!` : `${subject(to)}ต้องจั่วแทน${sp(by).trimEnd()}!`, 1400);
    sfx.play('nope');
    if (to === S.you) navigator.vibrate?.([120, 60, 120]);
  }, run + 100);
}

/** เป้าลอยโค้งข้ามหัวคนถัดไป ไปลงที่คนที่ 2 */
function bullseyeFx({ by, to }) {
  const size = ($('#cats .ring')?.offsetHeight ?? 64) * 1.24;
  const [from, at] = [seatAt(by), seatAt(to)];
  const skipped = S.game.next !== to && seatAt(S.game.next);
  const run = still() ? 1 : 1400;
  if (from && at) {
    // ผ่านเหนือหัวคนที่ถูกข้าม ไม่ทับหน้า
    const over = skipped ? [skipped[0], skipped[1] - size * 0.85] : [(from[0] + at[0]) / 2, (from[1] + at[1]) / 2];
    const put = ([x, y], s, turn) => `translate(${x - size / 2}px, ${y - size / 2}px) scale(${s}) rotate(${turn}deg)`;
    fx(`<svg class="sight" aria-hidden="true" style="width:${size}px;height:${size}px"><use href="#sight"/></svg>`, 3000).animate([
      { transform: put(from, 0.3, -180), opacity: 0 },
      { transform: put(from, 1, -120), opacity: 1, offset: 0.25, easing: 'ease-out' },
      { transform: put(over, 1.1, -60), offset: 0.55, easing: 'ease-in-out' },
      { transform: put(at, 1, 0), offset: 0.92 }, { transform: put(at, 1, 0), opacity: 1 },
    ], { duration: run, fill: 'both' });
  }
  setTimeout(() => {
    if (S?.game?.show?.kind !== 'bullseye') return;
    skit(`<div class="marked"><svg aria-hidden="true"><use href="#bull"/></svg>${catFace(who(to).avatar)}</div>`, `${subject(to)}ต้องจั่วแทน${sp(by).trimEnd()}!`, 1600);
    sfx.play('nope');
    if (to === S.you) navigator.vibrate?.([120, 60, 120]);
  }, run + 250);
}

function zoomFx(_, ring) {
  prop('dash', 2400);
  ring.forEach((p, i) => {
    for (let k = 0; k < Math.min(3, p.count); k++) fly(seatAt(p.id), seatAt(ring[(i + 1) % ring.length].id), 900 + k * 160, 800);
  });
  for (const ms of [900, 1100, 1300]) setTimeout(() => sfx.play('draw'), ms);
}

function parcelFx(_, ring) {
  const inBox = middle($('.center'));
  const givers = ring.filter((p) => p.count);
  prop('box', 2900);
  for (const p of givers) {
    fly(seatAt(p.id), inBox, 100);
    fly(inBox, seatAt(p.id), 2100);
  }
  for (const ms of [200, 2200]) setTimeout(() => sfx.play('draw'), ms);
}

function splash({ by, saved, kept, from, other }) {
  const { avatar } = who(by);
  const name = esc(subject(by));
  const why = from ? `ขันที่${sp(from)}ซุกไว้` : other ? 'คนละใบกับที่คุณซ่อนไว้' : '';
  fx(`<div class="splash ${saved ? 'saved' : 'wet'} ${kept ? 'kept' : ''} ${why ? 'why' : ''}"><div class="flood"></div>
    <h2 class="first">${name}${from ? 'เจอขัน' : other ? 'จั่วเจอขันอีกใบ' : 'จั่วเจอขัน'}!</h2>
    <div class="victim"><svg class="pour" aria-hidden="true"><use href="#dipper"/></svg>${catFace(avatar, false, 'face dry')}${catFace(avatar, !saved, 'face after')}</div>
    <h2 class="then">${name}${kept ? 'ซุกขันไว้ทัน!' : saved ? 'หนีทัน!' : 'โดนอาบน้ำ!'}</h2>${why ? `<p>${esc(why)}</p>` : ''}</div>`, 3100);
  sfx.play(saved ? 'safe' : 'splash');
  if (saved && !kept) setTimeout(() => sfx.call('escape', by), 1200); // พร้อมตอนคำว่าหนีทันขึ้นจอ
  if (by === S.you) navigator.vibrate?.(saved ? [80, 60, 80] : [300]);
}

// ---------- ปุ่ม ----------

// ชี้เป้าไม่ได้เอาการ์ด จึงเลือกคนที่หมดมือแล้วได้ด้วย ส่วนไดร์เป่าขนใช้กับคนที่เปียกแล้วและยังเปิดหน้าจออยู่
const canTarget = (p, { card: c, n }) => (n === 1 && c === 'dryer' ? !p.alive && S.members.some((m) => m.id === p.id && m.online)
  : p.alive && p.id !== S.you && (p.count > 0 || (n === 1 && c === 'point')));

function startAim(aim) {
  if (!S.game.players.some((p) => canTarget(p, aim))) {
    return toast(aim.n === 1 && aim.card === 'dryer' ? 'ยังไม่มีเพื่อนที่เปียกให้เป่า' : 'เพื่อนไม่มีการ์ดเหลือให้เอาแล้ว');
  }
  ui.aim = aim;
  render();
}

const DO = {
  sel(t) {
    ui.aim = null;
    ui.sel = ui.sel === t ? null : t;
    render();
  },
  cancel() {
    ui.sel = ui.aim = null;
    render();
  },
  draw() {
    ui.sel = null;
    act({ a: 'draw' });
  },
  nope: () => act({ a: 'nope' }),
  give() {
    act({ a: 'give', card: ui.sel });
    ui.sel = null;
  },
  play(n) {
    const move = { card: ui.sel, n: Number(n) };
    if (move.n === 3) {
      ui.aim = move;
      openSheet(wantHtml(), { phase: 'play' });
    } else if (move.n === 2 || CARDS[move.card].aim) startAim(move);
    else {
      act({ a: 'play', ...move });
      ui.sel = null;
    }
  },
  want(t) {
    closeSheet();
    startAim({ card: ui.sel, n: 3, want: t });
  },
  shake: () => act({ a: 'prank' }),
  soak: () => startAim({ prank: true }),
  aim(id) {
    if (ui.aim.prank) act({ a: 'prank', target: id });
    else act({ a: 'play', ...ui.aim, target: id });
    ui.sel = ui.aim = null;
  },
  five() {
    const kinds = playable(S.game.hand);
    ui.five = { set: kinds.length === 5 ? kinds : [], ok: false };
    openSheet(fiveHtml(), { phase: 'play' });
  },
  fivepick(t) {
    const { set } = ui.five;
    if (set.includes(t)) ui.five.set = set.filter((x) => x !== t);
    else if (set.length < 5) set.push(t);
    openSheet(fiveHtml(), { phase: 'play' });
  },
  fiveok() {
    ui.five.ok = true;
    openSheet(fiveHtml(), { phase: 'play' });
  },
  fivewant(t) {
    act({ a: 'play', set: ui.five.set, want: t });
    closeSheet();
  },
  hidepos(p) {
    ui.hidePos = Number(p);
    ui.hideSet = true;
    $('#hidepos').value = p;
    $('#hidelabel').textContent = hideLabel();
  },
  hide: () => act({ a: 'hide', pos: ui.hidePos }),
  task: () => openTask(),
  rob(i) {
    act({ a: 'rob', i: Number(i) });
    closeSheet();
  },
  swap(i) {
    const at = Number(i);
    [ui.order[at - 1], ui.order[at]] = [ui.order[at], ui.order[at - 1]];
    patch($('#order'), orderHtml());
  },
  arrange() {
    act({ a: 'arrange', order: ui.order });
    closeSheet();
  },
};

// ---------- ต่อกับ app.js ----------

let spyAt = 0; // เคยเปิดหน้าส่องการ์ดครั้งไหนให้ดูไปแล้ว
let arranging;
const sighted = ({ spy }) => spy && !spy.gone && !spy.why; // สิ่งที่ส่องไว้ยังตรงกับกองอยู่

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
  cover: () => cardArt('bath'),
  poster: (solo) => `<h1>แมวไม่<br>อาบน้ำ</h1>
      <p><span>เกมการ์ดลุ้นจั่ว</span> <span>ใครเจอขันโดนจับอาบน้ำ</span>${solo ? '' : ' <span>เล่นออนไลน์พร้อมกันได้ 15 คน</span>'}</p>
      ${hero()}`,
  waiting: waitingFor,
  called: (g) => (g.phase === 'favor' ? 'มีคนอ้อนขอการ์ดคุณ' : 'ถึงตาคุณแล้ว'),
  busy: () => Boolean(ui.aim),
  untimed: ['show', 'splash'],
  away: (g) => ['zoom', 'parcel'].includes(g.show?.kind), // เว้นกลางโต๊ะให้ภาพ จะได้ไม่ทับกัน
  /** ระดับน้ำ g = null คืออยู่ห้องรอ */
  level: (g) => (!g ? 0.16 : g.phase === 'over' ? 0.12 : 0.1 + 0.72 * (g.baths / Math.max(1, g.deck))),
  champ: 'ตัวแห้งคนสุดท้าย!',
  result(g) {
    const mePlace = g.out.indexOf(S.you);
    return g.winner === S.you ? 'แมวตัวอื่นเปียกหมดแล้ว' : mePlace >= 0 ? `คุณได้ที่ ${g.players.length - mePlace} จาก ${g.players.length}` : '';
  },
  // คนที่เพิ่งโดนเป่าขนเล่นแทนตาเพื่อน คนต่อไปไม่ใช่คนข้างๆ ลูกศรจะชี้ผิด
  arrow: (g) => !g.sub,
  /** หน้าตาของที่นั่ง 1 ที่ aim = แตะเลือกคนนี้ได้ */
  seat(p, { turn, size }) {
    const g = S.game;
    const aim = ui.aim && canTarget(p, ui.aim);
    return {
      aim,
      wet: !p.alive,
      cls: [!p.alive && 'out', ui.aim && !aim && 'dim', aim && 'aim', g.pending?.target === p.id && 'hit', (g.favor ?? g.sneak)?.target === p.id && 'hit'],
      // ของเราไม่ต้องขึ้นตอนโต๊ะแน่น แผงข้างล่างบอกแล้ว
      badge: turn && g.turnsLeft > 1 && (p.id !== S.you || size > 44) ? `<span class="x" aria-label="เหลือ ${g.turnsLeft} เทิร์น">×${g.turnsLeft}</span>` : '',
    };
  },

  /** เกมใหม่เริ่ม หรือกลับห้องรอ: ของที่เลือกค้างไว้ทิ้งให้หมด */
  reset() {
    ui.sel = ui.aim = null;
    clearTimeout(arranging);
  },
  refused() {
    ui.aim = null;
  },

  /** สถานะใหม่มาแล้ว ก่อนวาดจอ was = เกมก่อนหน้านี้ */
  update(was, g) {
    if (g && was?.stamp !== g.stamp) {
      if (!ui.aim?.prank && (g.phase !== 'play' || g.turn !== S.you)) ui.aim = null;
      if (ui.sel && !g.hand.includes(ui.sel)) ui.sel = null;
      if (g.phase === 'hide' && was?.phase !== 'hide') {
        ui.hidePos = Math.floor(g.deck / 2);
        ui.hideSet = false;
      }
      if (sheet?.phase && (g.phase !== sheet.phase || g.turn !== S.you)) closeSheet();
      if (g.top) ui.order = g.top.map((_, i) => i);
      clearTimeout(arranging);
      // ใกล้หมดเวลาแล้วยังไม่กดวาง: ส่งลำดับที่เห็นบนจอไปให้ ไม่ใช่ลำดับเดิม
      if (g.top) arranging = setTimeout(() => DO.arrange(), Math.max(0, S.left - 1200));
      else if (g.phase === 'hide' && hiderOf(g) === S.you) arranging = setTimeout(() => ui.hideSet && DO.hide(), Math.max(0, S.left - 1200));
    }
    if (ui.aim?.prank && g?.prank !== 'ready') ui.aim = null;
    if (sheet?.spy && !(g && sighted(g))) closeSheet(); // กองเปลี่ยนแล้ว อย่าค้างของเก่าไว้ให้เข้าใจผิด
  },

  /** หลังวาดจอและเล่าเหตุการณ์แล้ว */
  after(was, g) {
    if (g && was?.stamp !== g.stamp) openTask();
    // เปิดจากสถานะ ไม่ใช่จากเหตุการณ์ เน็ตหลุดหรือข้อความหายก็ยังได้ดู
    if (!g?.spy) spyAt = 0;
    else if (sighted(g) && g.spy.at && g.spy.at !== spyAt && g.turn === S.you) {
      spyAt = g.spy.at;
      openSheet(peekHtml(g.spy.cards), { spy: true });
    }
  },

  input(el) {
    if (el.id !== 'hidepos') return;
    ui.hidePos = Number(el.value);
    ui.hideSet = true;
    $('#hidelabel').textContent = hideLabel();
  },
};
