import { CARDS, EMOTES, EXTRAS, LENGTHS, MAX_PLAYERS, MIN_PLAYERS, TURN_SECS, typesWith } from '../shared/cards.js';
import { cleanLook, parseLook, PART_KEYS, PARTS, randomLook } from '../shared/looks.js';
import { REST_MS } from '../shared/room.js';
import { CARD_COLOR, cardArt, catFace, goofyFace, hero, LOOK_ART, sprite } from './art.js';
import { LocalNet, OnlineNet } from './net.js';
import { NEWS, unseen } from './news.js';
import { seatRing } from './ring.js';
import * as sfx from './sound.js';
import { isStale, watchUpdates } from './updates.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// หน้าสาธิตที่ไม่มีเซิร์ฟเวอร์ เล่นได้เฉพาะกับบอท
const SOLO = document.documentElement.hasAttribute('data-solo');

// ---------- จำค่าไว้ในเครื่อง ----------

function read(store, key) {
  try {
    return JSON.parse(globalThis[store].getItem(`maew:${key}`));
  } catch {
    return null;
  }
}
function write(store, key, value) {
  try {
    if (value === null) globalThis[store].removeItem(`maew:${key}`);
    else globalThis[store].setItem(`maew:${key}`, JSON.stringify(value));
  } catch {}
}

const profile = { name: '', ...read('localStorage', 'me') };
profile.avatar = cleanLook(profile.avatar); // เครื่องที่เคยเล่นไว้ก่อนเก็บเป็นเลขลำดับ แปลงให้เป็นแบบใหม่
const linkCode = /^\d{5}$/.exec(new URLSearchParams(location.search).get('r') ?? '')?.[0] ?? null;

function setUrl(url) {
  try {
    history.replaceState(null, '', url);
  } catch {} // บางเบราว์เซอร์ในแอปแชตไม่ยอมให้เปลี่ยน ไม่กระทบการเล่น
}

// ---------- สถานะของหน้าจอ ----------

let net = null;
let S = null; // สถานะล่าสุดจากเซิร์ฟเวอร์
let screen = null;
let busy = false;
let feed = [];
let deadline = 0;
let sheet = null; // { phase } = ปิดเองเมื่อพ้นช่วงนั้นของเทิร์นเรา, { screen } = ปิดเองเมื่อเปลี่ยนหน้า, { onClose }
let talk = []; // แชททั้งหมดที่เครื่องนี้เห็น
let unread = 0;
let draft = '';
let said = 0;
const ui = { sel: null, aim: null, hidePos: 0, hideSet: false, five: null, order: [], part: 'fur', shout: false, asked: [] };

const me = () => S.game?.players.find((p) => p.id === S.you);
const who = (id) => S.roster[id] ?? S.members.find((m) => m.id === id) ?? { name: 'แมวลึกลับ', avatar: 0 };
const nameOf = (id) => (id === S.you ? 'คุณ' : who(id).name);
// ใช้เป็นประธานของประโยค: "คุณจั่ว" เขียนติดกัน แต่ "มิ้น จั่ว" ต้องเว้นวรรค
const subject = (id) => (id === S.you ? 'คุณ' : `${nameOf(id)} `);
const cardName = (t) => CARDS[t].name;
/** ตอนนี้เกมรอใครกดอยู่ */
const hiderOf = (g) => g.hider ?? g.turn; // คนที่กำลังซ่อนขัน ปกติคือเจ้าของเทิร์น แต่อาจเป็นคนที่โดนเลเซอร์หรือได้ขันจากเพื่อน
const waitingFor = (g) => (g?.phase === 'favor' ? g.favor.target : g?.phase === 'hide' ? hiderOf(g) : g?.phase === 'over' ? null : g?.turn);
const isHost = () => S.host === S.you;
const isLocal = () => net instanceof LocalNet;
const countOf = (t) => S.game.hand.filter((c) => c === t).length;

/** วาดใหม่เฉพาะส่วนที่เปลี่ยนจริง และคืนโฟกัสคีย์บอร์ดให้ปุ่มเดิม */
const drawn = new WeakMap();
function patch(el, html) {
  if (!el || drawn.get(el) === html) return;
  const key = el.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  el.innerHTML = html;
  drawn.set(el, html);
  if (key) el.querySelector(`[data-k="${key}"]`)?.focus({ preventScroll: true });
}

const btn = (action, label, { arg = '', cls = '', off = false } = {}) =>
  `<button type="button" class="btn ${cls}" data-do="${action}" data-arg="${esc(arg)}" data-k="${action}${esc(arg)}" ${off ? 'disabled' : ''}>${label}</button>`;

function card(type, { count = 1, tag = 'div', attrs = '', cls = '', note = '' } = {}) {
  return `<${tag} class="card ${type} ${cls}" style="--c:${CARD_COLOR[type]}" ${attrs}>${cardArt(type)}
    <span class="card-name">${cardName(type)}</span>${count > 1 ? `<span class="count">${count}</span>` : ''}${
    note ? `<span class="note">${note}</span>` : ''}</${tag}>`;
}

let toastTimer;
function toast(text) {
  $('#toast').textContent = text;
  $('#toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 3200);
}

// ---------- มีอะไรใหม่ ----------

let newsCount = unseen(read('localStorage', 'newsread'));

function newsHtml(fresh) {
  const n = Math.max(1, fresh);
  const old = NEWS.slice(n);
  return `<h2>มีอะไรใหม่</h2>${NEWS.slice(0, n).map((x) => `<h3>${x.title}</h3><p>${x.text}</p>${x.cards ? glossary(x.cards) : ''}`).join('')}
    ${old.length ? `<h3>ก่อนหน้านี้</h3><ul>${old.map((x) => `<li><b>${x.title}</b> ${x.text}</li>`).join('')}</ul>` : ''}
    ${btn('close', 'เข้าใจแล้ว', { cls: 'main' })}`;
}

function openNews() {
  const at = screen;
  openSheet(newsHtml(newsCount), {
    screen: true,
    news: true,
    onClose() {
      if (screen !== at || playing()) return; // เกมเริ่มเลยปิดให้เอง ยังไม่ได้อ่าน ไว้เด้งใหม่รอบหน้า
      newsCount = 0;
      write('localStorage', 'newsread', NEWS[0].id);
      $('#newsdot')?.remove();
      if (S) render();
    },
  });
}

const playing = () => screen === 'game' && S.game.phase !== 'over' && Boolean(me());

/** เด้งให้เองตอนเข้าเกม จนกว่าจะกดปิดเอง 1 ครั้ง แต่ไม่กวนคนที่กำลังเล่นหรือเพิ่งจบเกม */
function announce() {
  if (newsCount && !sheet && !busy && !(screen === 'game' && me())) openNews();
}

// ---------- หน้าแรก ----------

function homeHtml() {
  const online = linkCode
    ? `${btn('join', `เข้าห้อง ${linkCode}`, { cls: 'main', arg: linkCode })}
       <p class="or"><a href="./">ไปหน้าแรกเพื่อสร้างห้องเอง</a></p>`
    : `${btn('create', 'สร้างห้อง', { cls: 'main' })}
       <form class="join" data-form="join">
         <label for="code">มีเลขห้องแล้ว</label>
         <input id="code" inputmode="numeric" autocomplete="off" maxlength="5" pattern="[0-9]{5}" placeholder="เลข 5 หลัก">
         <button class="btn" data-k="joinform">เข้าห้อง</button>
       </form>`;
  return `<div class="home">
    <div class="poster">
      <h1>แมวไม่<br>อาบน้ำ</h1>
      <p>เกมการ์ดลุ้นจั่ว ใครเจอขันโดนจับอาบน้ำ${SOLO ? '' : ' เล่นออนไลน์พร้อมกันได้ 15 คน'}</p>
      ${hero()}
    </div>
    <div class="entry">
      <div class="who">
        <button type="button" class="pick" data-do="dress" data-k="dress"><span id="myface">${catFace(profile.avatar)}</span><span>แต่งแมว</span></button>
        <div class="field"><label for="name">ชื่อของคุณ</label>
        <input id="name" maxlength="14" autocomplete="nickname" enterkeyhint="done" value="${esc(profile.name)}" placeholder="เช่น มิ้น"></div>
      </div>
      ${SOLO ? btn('solo', 'เล่นกับบอท', { cls: 'main' }) : online}
      <div class="row">${SOLO ? '' : btn('solo', 'ฝึกเล่นกับบอท', { cls: 'plain' })}${btn('help', 'วิธีเล่น', { cls: 'plain' })}${
        btn('news', `มีอะไรใหม่${newsCount ? '<i class="dot" id="newsdot">!</i>' : ''}`, { cls: 'plain' })}</div>
    </div></div>`;
}

function takeProfile() {
  const name = $('#name').value.trim();
  if (!name) {
    toast('ใส่ชื่อก่อนนะ เพื่อนจะได้รู้ว่าใคร');
    $('#name').focus();
    return false;
  }
  profile.name = name;
  write('localStorage', 'me', profile);
  return true;
}

function connect(Kind, hello) {
  if (busy) return;
  busy = true;
  $('#app').classList.add('busy');
  net?.close();
  feed = [];
  talk = [];
  unread = 0;
  net = new Kind({ onMessage: receive, onStatus: setStatus, onFail: goHome });
  net.open(hello);
}

function joinRoom(code) {
  const seat = read('localStorage', 'seat');
  connect(OnlineNet, { type: 'join', code, ...profile, token: seat?.code === code ? seat.token : undefined });
}

function goHome(message) {
  const back = net; // มาจากห้อง ไม่ใช่เพิ่งเปิดเว็บ
  net?.close();
  clearTimeout(arranging);
  net = S = null;
  busy = false;
  write('sessionStorage', 'seat', null);
  $('#app').classList.remove('busy');
  document.body.classList.remove('offline');
  document.title = 'แมวไม่อาบน้ำ';
  setWater(0.24);
  show('home');
  closeSheet(true);
  if (message) toast(message);
  if (back) announce(); // เปิดแท็บเก่าที่ห้องปิดไปแล้วก็มาทางนี้
}

function setStatus(status) {
  document.body.classList.toggle('offline', status === 'retrying');
}

function setWater(level) {
  $('#water').style.setProperty('--level', level.toFixed(3));
}

function show(name) {
  if (screen === name) return;
  screen = name;
  document.body.dataset.screen = name;
  $('#fx').textContent = '';
  if (sheet?.screen) closeSheet();
  $('#app').innerHTML = { home: homeHtml, lobby: () => '<div class="lobby" id="lobby"></div>', game: gameHtml }[name]();
  scrollTo(0, 0);
  resized.disconnect();
  if (name === 'game') resized.observe($('#table'));
}
const resized = new ResizeObserver(() => render());

// ---------- ข้อความจากเซิร์ฟเวอร์ ----------

function receive(msg) {
  try {
    handle(msg);
  } catch (err) {
    console.error(err);
    rescue();
  }
}

function handle(msg) {
  switch (msg.type) {
    case 'joined':
      busy = false;
      $('#app').classList.remove('busy');
      if (!isLocal()) {
        write('sessionStorage', 'seat', msg);
        write('localStorage', 'seat', msg);
        setUrl(`?r=${msg.code}`);
      }
      return;
    case 'state':
      rested = false;
      return update(msg);
    case 'rest':
      rested = true;
      return openSheet(restHtml(), { rest: true, onClose: () => net?.back?.() });
    case 'error':
      if (busy || msg.code === 'no-room' || msg.code === 'setup') {
        if (msg.code === 'no-room') setUrl(location.pathname);
        goHome(msg.code === 'setup' ? '' : rested ? 'ห้องพักนานเกินไปเลยปิดแล้ว สร้างห้องใหม่ได้เลย' : msg.msg);
        rested = false;
        if (msg.code === 'setup') openSheet(setupHtml());
        return;
      }
      ui.aim = null;
      toast(msg.msg);
      if (S) render();
      return;
    case 'bye':
      write('localStorage', 'seat', null);
      return goHome('หัวห้องเชิญคุณออกจากห้อง');
    case 'replaced':
      return goHome('คุณเปิดห้องนี้ในอีกแท็บแล้ว');
  }
}

// ---------- ห้องพักเอง ----------

let rested = false; // ห้องเพิ่งพักไป ยังไม่ได้กลับเข้าห้อง
const restHtml = () => `<h2>ห้องพักอยู่</h2><p>ไม่มีใครทำอะไรมา ${REST_MS / 60_000} นาทีแล้ว แตะกลับเข้าห้องเดิมได้เลย ถ้าเกิน 3 ชั่วโมงห้องจะปิด</p>
  ${btn('close', 'กลับเข้าห้อง', { cls: 'main' })}`;
// สลับกลับมาดูหน้านี้ = กลับมาแล้ว ไม่ต้องให้กดอีก
document.addEventListener('visibilitychange', () => {
  if (sheet?.rest && document.visibilityState === 'visible') closeSheet();
});

let spyAt = 0; // เคยเปิดหน้าส่องการ์ดครั้งไหนให้ดูไปแล้ว
let arranging;
let lobbyAt = -Infinity; // กลับมาห้องรอจากเกมเมื่อไหร่
function update(next) {
  const prev = S;
  S = next;
  const g = S.game;
  deadline = performance.now() + S.left;
  if (S.events.some((ev) => ev.t === 'start') || (prev?.game && !g)) {
    // เกมเก่าจบไปแล้ว หรือหัวห้องรีกลางเกม ของที่เลือกค้างไว้ทิ้งให้หมด
    ui.sel = ui.aim = null;
    ui.asked = [];
    clearTimeout(arranging);
    if (sheet?.phase || sheet?.reset) closeSheet();
    $('#fx').textContent = '';
  }
  if (g && (!prev?.game || prev.game.stamp !== g.stamp)) {
    if (!ui.aim?.prank && (g.phase !== 'play' || g.turn !== S.you)) ui.aim = null;
    if (ui.sel && !g.hand.includes(ui.sel)) ui.sel = null;
    if (g.phase === 'hide' && prev?.game?.phase !== 'hide') {
      ui.hidePos = Math.floor(g.deck / 2);
      ui.hideSet = false;
    }
    if (sheet?.phase && (g.phase !== sheet.phase || g.turn !== S.you)) closeSheet(true);
    if (g.top) ui.order = g.top.map((_, i) => i);
    clearTimeout(arranging);
    // ใกล้หมดเวลาแล้วยังไม่กดวาง: ส่งลำดับที่เห็นบนจอไปให้ ไม่ใช่ลำดับเดิม
    if (g.top) arranging = setTimeout(() => DO.arrange(), Math.max(0, S.left - 1200));
    else if (g.phase === 'hide' && hiderOf(g) === S.you) arranging = setTimeout(() => ui.hideSet && DO.hide(), Math.max(0, S.left - 1200));
  }
  if (ui.aim?.prank && g?.prank !== 'ready') ui.aim = null;
  const spy = g?.spy;
  const valid = spy && !spy.gone && !spy.why;
  if (sheet?.spy && !valid) closeSheet(); // กองเปลี่ยนแล้ว อย่าค้างของเก่าไว้ให้เข้าใจผิด
  if (prev?.game && !g) lobbyAt = performance.now();
  show(g ? 'game' : 'lobby');
  if (g) setWater(g.phase === 'over' ? 0.12 : 0.1 + 0.72 * (g.baths / Math.max(1, g.deck)));
  else setWater(0.16);
  hear(S.chat ?? [], !prev);
  render();
  for (const ev of S.events) react(ev);
  if (g && prev?.game?.stamp !== g.stamp) openTask();
  // เปิดจากสถานะ ไม่ใช่จากเหตุการณ์ เน็ตหลุดหรือข้อความหายก็ยังได้ดู
  if (!spy) spyAt = 0;
  else if (valid && spy.at && spy.at !== spyAt && g.turn === S.you) {
    spyAt = spy.at;
    openSheet(peekHtml(spy.cards), { spy: true });
  }

  // ต้องเตือนเฉพาะตอนที่เกมเพิ่งหันมารอเรา
  const mine = g && waitingFor(g) === S.you;
  const was = waitingFor(prev?.game) === S.you;
  document.title = mine ? 'ตาคุณแล้ว! | แมวไม่อาบน้ำ' : 'แมวไม่อาบน้ำ';
  if (mine && !was) nudge();
  freshen();
  announce();
}

/** ถึงตาเรา: เสียง สั่น และเขย่าจอ (iPhone ไม่ยอมให้เว็บสั่งสั่น จึงต้องมีเขย่าจอด้วย) */
function nudge() {
  sfx.play('turn');
  navigator.vibrate?.([220, 90, 220]);
  if (sheet && !sheet.phase) toast(S.game.phase === 'favor' ? 'มีคนอ้อนขอการ์ดคุณ' : 'ถึงตาคุณแล้ว');
  const el = $('.game');
  el.classList.remove('buzz');
  void el.offsetWidth; // เริ่มแอนิเมชันใหม่แม้เพิ่งเขย่าไป
  el.classList.add('buzz');
}

// ---------- อัปเดตหน้าเกมเอง ----------

/** มีเวอร์ชันใหม่แล้ว: รอจังหวะที่ไม่กวนใคร แล้วโหลดใหม่ (กลับเข้าที่นั่งเดิมให้เอง) */
function freshen() {
  if (!isStale() || busy || sheet) return;
  if (screen === 'home' ? document.activeElement?.tagName === 'INPUT' : isLocal() || ui.aim || (S.game && waitingFor(S.game) === S.you)) return;
  reload();
}

function reload() {
  if (screen === 'home') profile.name = $('#name').value.trim();
  write('localStorage', 'me', profile);
  write('sessionStorage', 'updated', true);
  location.reload();
}

/** หน้าจอเจอสิ่งที่ไม่รู้จัก มักแปลว่าหน้านี้เก่ากว่าเซิร์ฟเวอร์ โหลดใหม่ 1 ครั้ง แต่ไม่วนซ้ำ */
function rescue() {
  if (isLocal() || Date.now() - (read('sessionStorage', 'rescued') ?? 0) < 60_000) return;
  write('sessionStorage', 'rescued', Date.now());
  reload();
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
  if (kind === 'dryer') return `เป่าขน${sp(to)}ให้กลับมาเล่น`;
  return `เล่น${cardName(kind)}`;
}
// เว้นวรรคให้ชื่อคน แต่คำว่า "คุณ" เขียนติดกันได้
const sp = (id) => (id === S.you ? 'คุณ' : ` ${nameOf(id)} `);

function react(ev) {
  const by = ev.by && subject(ev.by);
  const mine = ev.by === S.you;
  const say = (text) => {
    feed = [...feed.slice(-59), text.replace(/\s+/g, ' ').trim()];
  };
  switch (ev.t) {
    case 'emote':
      // ฟองคำพูดอยู่จนพูดจบ คำที่ลากเสียงยาวจะได้ไม่หายไปก่อน
      return bubble(ev.by, EMOTES[ev.e], '', Math.max(2400, sfx.say(ev.e, ev.by) * 1000 + 300));
    case 'waiting':
      return toast(`${ev.name} เข้ามารอเล่นรอบหน้า`);
    case 'ask':
      if (mine) return toast(`บอก ${nameOf(S.host)} ให้แล้ว`);
      if (isHost()) {
        ui.asked = [...new Set([...ui.asked, nameOf(ev.by)])];
        render();
      }
      return toast(`${nameOf(ev.by)} อยากรีเกม เริ่มใหม่พร้อมกัน`);
    case 'reset':
      return mine || toast(`${by}รีเกม กลับมาห้องรอก่อน`);
    case 'start':
      feed = [];
      say(`เริ่มเกม ${by}เล่นก่อน`);
      break;
    case 'timeup':
      if (mine) toast('หมดเวลา เกมจั่วให้แล้ว');
      break;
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
      break;
    case 'nope':
      say(`${by}เมินใส่${sp(ev.to)}`);
      bubble(ev.by, 'เมิน!');
      sfx.play('nope');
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
  patch($('#feed'), feedHtml());
}

// ---------- แชท ----------

/** รับข้อความใหม่ first = เพิ่งเข้าห้อง ของเก่าไม่ต้องเด้งเตือน */
function hear(list, first) {
  const last = talk.at(-1)?.n ?? 0;
  const news = list.filter((c) => c.n > last);
  if (!news.length) return;
  talk = [...talk, ...news].slice(-60);
  patch($('#talk'), talkHtml());
  $('#talk')?.lastElementChild?.scrollIntoView({ block: 'nearest' });
  if (first) return;
  const reading = sheet?.chat;
  const others = news.filter((c) => c.by !== S.you);
  if (others.length) sfx.play('chat');
  if (reading) return;
  unread += others.length;
  // รอให้โต๊ะวาดเสร็จก่อน จะได้รู้ว่าแมวตัวนั้นอยู่ตรงไหน
  queueMicrotask(() => news.forEach((c) => bubble(c.by, c.text, 'said')));
}

const talkHtml = () => talk.length
  ? talk.map((c) => `<li class="${c.by === S?.you ? 'mine' : ''}"><b>${esc(c.name)}</b><span>${esc(c.text)}</span></li>`).join('')
  : '<li class="none">ยังไม่มีใครพิมพ์อะไร ทักก่อนเลย</li>';

const words = () => EMOTES.map((e, i) => btn('emote', e, { arg: i })).join('');
/** ปุ่มแซวบนโต๊ะ อยู่ที่เดิมเสมอและห่างจากปุ่มจั่ว จะได้ไม่กดพลาดตอนเกมเปลี่ยนตาพอดี */
const shoutHtml = () => `${ui.shout ? `<div class="words" id="words">${words()}</div>` : ''}<button type="button" class="tease" data-do="shout" data-k="shout" aria-expanded="${ui.shout}" aria-label="แซวเพื่อน มีเสียงพูด">แซว</button>`;
const chatHtml = () => `<h2>แชท</h2><ol class="talk" id="talk"></ol>
  <div class="quick" aria-label="ข้อความด่วน มีเสียงพูด">${words()}</div>
  <form class="say" data-form="chat"><input id="chatbox" maxlength="100" autocomplete="off" enterkeyhint="send" aria-label="ข้อความ" placeholder="พิมพ์คุยกับเพื่อน" value="${esc(draft)}"><button class="btn main">ส่ง</button></form>`;

const chatTool = () => `<button type="button" class="tool" data-do="chat" data-k="chat">แชท${unread ? `<i class="dot">${Math.min(unread, 99)}</i>` : ''}</button>`;

// ---------- แต่งแมว ----------

let lookTimer;
/** เปลี่ยนหน้าตาแมว 1 อย่าง เพื่อนในห้องเห็นตามเกือบทันที */
function setLook(look) {
  profile.avatar = look;
  drawDress();
  clearTimeout(lookTimer);
  lookTimer = setTimeout(saveLook, 500);
}
const wearing = (look, at, i) => look.map((v, k) => (k === at ? i : v)).join('-');

const COLORS = { fur: (c) => c, mark: (c) => c, eye: ([a, b = a]) => `linear-gradient(90deg, ${a} 50%, ${b} 50%)` };

const dressHtml = () => `<h2>แต่งแมวของคุณ</h2><div class="mirror" id="mirror"></div><div class="parts" id="parts" role="tablist"></div><div class="picks" id="picks"></div>
  <div class="row">${btn('lucky', 'สุ่มให้หน่อย')}${btn('close', 'เสร็จแล้ว', { cls: 'main' })}</div>`;

function drawDress() {
  const look = parseLook(profile.avatar);
  // แมวสีเดียวไม่มีลายให้เลือกสี
  const keys = PART_KEYS.filter((k) => k !== 'mark' || look[1] > 0);
  if (!keys.includes(ui.part)) ui.part = 'pat';
  const at = PART_KEYS.indexOf(ui.part);
  patch($('#mirror'), catFace(profile.avatar));
  patch($('#parts'), keys.map((k) => `<button type="button" role="tab" class="part" data-do="part" data-arg="${k}" data-k="part${k}" aria-selected="${k === ui.part}">${PARTS[k].name}</button>`).join(''));
  patch($('#picks'), PARTS[ui.part].options.map((name, i) => {
    const paint = COLORS[ui.part]?.(LOOK_ART[ui.part][i]);
    const inner = paint ? `<i style="background:${paint}"></i>` : catFace(wearing(look, at, i));
    return `<button type="button" class="opt ${paint ? 'paint' : ''}" data-do="wear" data-arg="${i}" data-k="wear${i}" aria-pressed="${look[at] === i}">${inner}<span>${name}</span></button>`;
  }).join(''));
  if ($('#myface')) $('#myface').innerHTML = catFace(profile.avatar);
}

/** จำไว้ในเครื่อง และให้เพื่อนในห้องเห็นด้วย */
function saveLook() {
  clearTimeout(lookTimer);
  write('localStorage', 'me', profile);
  if (S && S.members.find((m) => m.id === S.you)?.avatar !== profile.avatar) net.send({ type: 'look', avatar: profile.avatar });
}

// ---------- ห้องรอ ----------

const EXTRA_HINT = {
  stash: 'เจอขันแล้วแอบเก็บไว้ในมือ ใครมาหยิบไปโดนแทน',
  dryer: 'เป่าเพื่อนที่เปียกให้กลับมาเล่น แต่ขันเพิ่ม 1 ใบ',
  orange: 'สุ่มว่าจะช่วยหรือจะป่วน เอาแน่เอานอนไม่ได้',
  laser: 'จุดแดงหยุดที่ใคร คนนั้นต้องจั่วแทน',
  zoom: 'ทุกคนส่งการ์ดทั้งมือให้คนถัดไป',
  parcel: 'สุ่มการ์ดทุกคนใส่กล่อง เขย่าแล้วแจกคืน',
};

function lobbyHtml() {
  const host = isHost();
  const { settings, members } = S;
  const seg = (key, value, label) =>
    `<button type="button" class="seg" data-do="set" data-arg="${key}:${value}" data-k="${key}${value}" aria-pressed="${(settings[key] ?? false) === value}" ${host ? '' : 'disabled'}>${label}</button>`;
  const online = members.filter((m) => m.online).length;
  return `<header class="bar"><span class="code">${isLocal() ? 'ห้องฝึก' : `ห้อง ${S.code}`}</span><span class="tools">${chatTool()}${tool('help', 'วิธีเล่น')}${tool('leave', 'ออก')}</span></header>
    ${isLocal() ? '' : `<section class="invite"><p>บอกเลขนี้ให้เพื่อน หรือส่งลิงก์ไปเลย</p><strong>${S.code}</strong>
      <div class="row">${btn('copy', 'คัดลอกลิงก์')}${navigator.share ? btn('share', 'ส่งให้เพื่อน') : ''}</div></section>`}
    <section class="seats"><h2>${members.length} จาก ${MAX_PLAYERS} คน</h2>
      <ul>${members.map((m) => `<li data-id="${m.id}" class="${m.online ? '' : 'away'}">${m.id === S.you
        ? `<button type="button" class="self" data-do="dress" data-k="dress">${catFace(m.avatar)}<span>แต่งแมว</span></button>` : catFace(m.avatar)}
        <b>${esc(m.name)}</b><small>${[m.id === S.you && 'คุณ', m.id === S.host && 'หัวห้อง', m.bot && 'บอท', !m.online && 'หลุดอยู่', m.wins && `ชนะ ${m.wins}`].filter(Boolean).join(', ')}</small>
        ${host && m.id !== S.you ? `<button type="button" class="kick" data-do="kick" data-arg="${m.id}" data-k="kick${m.id}" aria-label="เอา ${esc(m.name)} ออก">×</button>` : ''}</li>`).join('')}
        ${host && members.length < MAX_PLAYERS ? `<li class="add"><button type="button" data-do="bot" data-k="bot"><i>+</i>เพิ่มบอท</button></li>` : ''}</ul></section>
    <section class="settings"><div><h3>ความยาวเกม</h3><div class="segs">${Object.entries(LENGTHS).map(([k, v]) => seg('length', k, v)).join('')}</div></div>
      <div><h3>เวลาต่อเทิร์น</h3><div class="segs">${TURN_SECS.map((s) => seg('turnSecs', s, `${s} วิ`)).join('')}</div></div>
      <div class="extras"><h3>การ์ดเสริม</h3>${EXTRAS.map((t) => `<div class="extra"><i style="--c:${CARD_COLOR[t]}">${cardArt(t)}</i><p><b>${cardName(t)}</b>${EXTRA_HINT[t]}</p>
        <div class="segs" role="group" aria-label="${cardName(t)}">${seg(t, false, 'ปิด')}${seg(t, true, 'เปิด')}</div></div>`).join('')}</div></section>
    <footer>${host
      ? btn('start', 'เริ่มเกม', { cls: 'main', off: online < MIN_PLAYERS }) + (online < MIN_PLAYERS ? '<p>ต้องมีอย่างน้อย 2 คน ชวนเพื่อนหรือเพิ่มบอท</p>' : '')
      : `<p class="wait">รอ ${esc(who(S.host).name)} กดเริ่มเกม</p>`}</footer>`;
}

const closeX = (action) => `<button type="button" class="closex" data-do="${action}" data-k="x" aria-label="ปิด">×</button>`;
const tool = (action, label) => `<button type="button" class="tool" data-do="${action}" data-k="${action}">${label}</button>`;

// ---------- โต๊ะเกม ----------

const gameHtml = () => `<div class="game">
  <header class="bar"><div class="spot"><span class="code" id="where"></span><span class="under" id="queue"></span></div><span class="tools"><span id="chat"></span><span id="mute"></span>${tool('help', 'วิธีเล่น')}${tool('leave', 'ออก')}</span></header>
  <section class="table" id="table"><div class="cats" id="cats"></div>
    <div class="center"><div class="piles" id="piles"></div><button type="button" class="feed" id="feed" data-do="log" aria-label="เปิดประวัติการเล่น"></button></div>
    <div class="shout" id="shout"></div></section>
  <section class="panel"><div id="timer"></div><div id="panel" aria-live="polite"></div></section>
  <section class="hand" id="hand" aria-label="การ์ดของคุณ"></section></div>`;

// คนที่เข้าห้องมาหลังเกมเริ่ม ยังไม่มีที่นั่งบนโต๊ะ
const waiters = () => S.members.filter((m) => m.online && !S.roster[m.id]);
function queueHtml() {
  const n = waiters().length;
  const link = (action, label, cls = '') => `<button type="button" class="link ${cls}" data-do="${action}" data-k="${action}" aria-haspopup="dialog">${label}</button>`;
  return `${S.game.phase === 'over' ? '' : link('reset', 'รีเกม', ui.asked.length ? 'asked' : '')}${n ? link('queue', `รออยู่ ${n} คน`) : ''}`;
}
function resetHtml() {
  if (!isHost()) {
    const host = esc(nameOf(S.host));
    return `<h2>อยากรีเกมไหม</h2><p>คนที่กดรีได้คือหัวห้อง ตอนนี้คือ ${host}</p>${btn('ask', `ขอให้ ${host} รีเกม`, { cls: 'main' })}`;
  }
  return `<h2>รีเกมไหม</h2>${ui.asked.length ? `<p><b>${esc(ui.asked.join(', '))}</b> ขอให้รี</p>` : ''}<p>เกมนี้จะจบทันทีและไม่นับผล ทุกคนกลับไปห้องรอ ครบแล้วค่อยกดเริ่มเกม</p>
    <div class="row">${btn('restart', 'กลับห้องรอ', { cls: 'main' })}${btn('close', 'เล่นต่อ')}</div>`;
}
const waitersHtml = () => waiters().map((m) => `<li>${catFace(m.avatar)}<b>${esc(m.name)}</b><small>${
  [m.id === S.you && 'คุณ', m.id === S.host && 'หัวห้อง'].filter(Boolean).join(', ')}</small></li>`).join('');

function render() {
  if (!S) return;
  if (sheet?.reset && S.game?.phase === 'over') closeSheet(); // จบเองแล้ว มีปุ่มเล่นอีกรอบบนแผง
  if (sheet?.news && playing()) closeSheet();
  if (sheet?.queue && (screen !== 'game' || !waiters().length)) closeSheet(); // เกมใหม่เริ่มแล้ว ไม่มีใครรอ
  if (screen === 'lobby') return patch($('#lobby'), lobbyHtml());
  if (screen !== 'game') return;
  patch($('#where'), isLocal() ? 'ห้องฝึก' : `ห้อง ${S.code}`);
  patch($('#queue'), queueHtml());
  if (sheet?.queue) patch($('#waiters'), waitersHtml());
  patch($('#chat'), chatTool());
  patch($('#mute'), tool('mute', sfx.isMuted() ? 'เปิดเสียง' : 'ปิดเสียง'));
  patch($('#cats'), catsHtml());
  patch($('#piles'), pilesHtml());
  patch($('#feed'), feedHtml());
  $('.center').classList.toggle('away', ['zoom', 'parcel'].includes(S.game.show?.kind)); // เว้นกลางโต๊ะให้ภาพ จะได้ไม่ทับกัน
  patch($('#shout'), shoutHtml());
  patch($('#panel'), panelHtml());
  patch($('#hand'), handHtml());
  renderTimer();
}

let timerKey = '';
function renderTimer() {
  const { game: g, total } = S;
  const ticking = !['over', 'show', 'splash'].includes(g.phase);
  const left = Math.max(0, deadline - performance.now());
  // เริ่มแถบเวลาใหม่เฉพาะตอนที่กำหนดเวลาเปลี่ยนจริง ไม่ใช่ทุกครั้งที่มีข้อความเข้า
  const key = ticking ? `${g.stamp}:${Math.round(deadline / 1500)}` : 'none';
  if (key === timerKey && $('#timer').firstChild) return;
  timerKey = key;
  $('#timer').innerHTML = ticking ? fuse(left, total) : '';
}
const fuse = (left, total) => `<i style="--from:${left / total};animation-duration:${Math.round(left)}ms"></i>`;

/** ผู้เล่นนั่งเป็นวงรอบโต๊ะ คุณอยู่ล่างสุดเสมอ คนถัดไปอยู่ทางซ้ายมือวนตามเข็มนาฬิกา */
function catsHtml() {
  const g = S.game;
  const table = $('#table');
  const ring = seatRing(g.players.length, table.clientWidth, table.clientHeight);
  const { size, w, h, line, spots, center } = ring;
  for (const [k, v] of Object.entries({ size, w, h, cw: center.w, ch: center.h })) table.style.setProperty(`--${k}`, `${v}px`);
  const start = Math.max(0, g.players.findIndex((p) => p.id === S.you));
  const round = [...g.players.slice(start), ...g.players.slice(0, start)];
  // คนที่เพิ่งโดนเป่าขนเล่นแทนตาเพื่อน คนต่อไปไม่ใช่คนข้างๆ ลูกศรจะชี้ผิด
  const now = g.phase === 'over' || g.sub ? null : spots[round.findIndex((p) => p.id === g.turn)];
  const at = (x, y) => `left:calc(50% + ${x.toFixed(1)}px);top:calc(50% + ${y.toFixed(1)}px)`;
  let arrow = '';
  if (now) {
    // ลูกศรอยู่ติดคนที่กำลังเล่น ชี้ไปทางคนต่อไป ถ้าตรงนั้นมีแมว ป้ายชื่อ หรือกองการ์ดบังก็ย้ายไปที่ถัดไป
    const toward = now.turn + (g.dir < 0 ? 180 : 0);
    const inward = 1 - (size / 2 + 17) / Math.max(1, Math.hypot(now.x, now.y));
    const side = Math.sign(Math.cos((toward * Math.PI) / 180)) * (size / 2 + 14);
    const beside = [now.x + side, now.y - 4];
    const places = [[now.x * inward, now.y * inward - 8], [now.x * inward, now.y * inward + 11]];
    places.splice(Math.abs(Math.cos((toward * Math.PI) / 180)) > 0.8 ? 0 : 2, 0, beside); // แถวบนกับแถวล่างของโต๊ะ วางข้างตัวไว้ก่อน จะได้ไม่ชนหมวก
    places.push([now.x, now.y + Math.sign(Math.sin((toward * Math.PI) / 180)) * (h / 2 + 14)]); // แถวข้าง: เหนือหัวหรือใต้ชื่อ
    const onScreen = ([x]) => Math.abs(x) <= table.clientWidth / 2 - 12;
    const clear = ([x, y]) => onScreen([x]) && (Math.abs(x) >= center.w / 2 + 8 || Math.abs(y) >= center.h / 2 + 8)
      && spots.every((s) => (Math.abs(x - s.x) >= w / 2 + 6 || Math.abs(y - s.y - h / 2 + 8) >= 18) && Math.hypot(x - s.x, y - s.y + 12) >= size / 2 + 12);
    const [x, y] = places.find(clear) ?? [beside, ...places].find(onScreen);
    arrow = `<i class="way" style="${at(x, y)};rotate:${toward.toFixed(0)}deg"></i>`;
  }
  return `<svg class="rug" aria-hidden="true"><path d="M${line.filter((_, k) => k % 6 === 0).map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('L')}Z"/></svg>${arrow}<ul aria-label="ผู้เล่น">${round.map((p, i) => {
    const { name, avatar } = who(p.id);
    const seat = S.members.find((m) => m.id === p.id);
    const turn = g.phase !== 'over' && g.turn === p.id;
    const more = turn && g.turnsLeft > 1 && (p.id !== S.you || size > 44); // ของเราไม่ต้องขึ้นตอนโต๊ะแน่น แผงข้างล่างบอกแล้ว
    const canAim = ui.aim && canTarget(p, ui.aim);
    const cls = ['cat', turn && 'turn', !p.alive && 'out', p.id === S.you && 'me', ui.aim && !canAim && 'dim', canAim && 'aim',
      g.pending?.target === p.id && 'hit', (g.favor ?? g.sneak)?.target === p.id && 'hit', p.alive && !seat?.online && 'away'].filter(Boolean).join(' ');
    const inner = `<span class="ring">${catFace(avatar, !p.alive)}</span><b>${esc(name)}</b>${
      p.alive ? `<span class="n" aria-label="${p.count} ใบ">${p.count}</span>` : ''}${more ? `<span class="x" aria-label="เหลือ ${g.turnsLeft} เทิร์น">×${g.turnsLeft}</span>` : ''}`;
    return `<li data-id="${p.id}" class="${spots[i].badge < 0 ? 'west' : ''}" style="${at(spots[i].x, spots[i].y)}">${canAim
      ? `<button type="button" class="${cls}" data-do="aim" data-arg="${p.id}" data-k="aim${p.id}">${inner}</button>`
      : `<div class="${cls}">${inner}</div>`}</li>`;
  }).join('')}</ul>`;
}

function pilesHtml() {
  const g = S.game;
  if (g.phase === 'over') {
    const { name, avatar } = who(g.winner);
    return `<div class="champ">${catFace(avatar)}<h2>${g.winner === S.you ? 'คุณตัวแห้งคนสุดท้าย!' : `${esc(name)} <span>ตัวแห้งคนสุดท้าย!</span>`}</h2></div>`;
  }
  const top = g.discard.at(-1);
  const risk = Math.round((g.baths / Math.max(1, g.deck)) * 100);
  const myDraw = g.phase === 'play' && g.turn === S.you;
  return `<div class="pile"><button type="button" class="deck" data-do="draw" data-k="deck" ${myDraw ? '' : 'disabled'} aria-label="กองจั่ว ${g.deck} ใบ"><svg aria-hidden="true"><use href="#dipper"/></svg></button></div>
    <div class="risk" aria-label="โอกาสเจอขัน ${risk}%"><strong>${risk}%</strong><span>เจอขัน</span></div>
    <div class="pile" aria-label="กองทิ้ง">${top ? card(top, { cls: 'top' }) : '<div class="card empty"></div>'}</div>
    <p class="left"><b>${g.deck} ใบ</b> มีขัน ${g.baths}</p>`;
}

const feedHtml = () => feed.slice(-2).map((t) => `<span>${esc(t)}</span>`).join('');

function panelHtml() {
  const g = S.game;
  const mine = g.turn === S.you;
  const box = (title, text = '', buttons = '') => `<h2>${title}</h2>${text ? `<p>${text}</p>` : ''}${buttons ? `<div class="row">${buttons}</div>` : ''}`;
  const name = (id) => esc(nameOf(id));
  const sub = (id) => esc(subject(id));

  if (g.phase === 'over') {
    const mePlace = g.out.indexOf(S.you);
    const text = g.winner === S.you ? 'แมวตัวอื่นเปียกหมดแล้ว' : mePlace >= 0 ? `คุณได้ที่ ${g.players.length - mePlace} จาก ${g.players.length}` : '';
    // เล่นติดกันหลายรอบจะไม่ผ่านห้องรอเลย บอกตรงนี้แทน
    const news = newsCount ? btn('news', 'มีอะไรใหม่') : '';
    return isHost()
      ? box('จบเกม', text, btn('start', 'เล่นอีกรอบ', { cls: 'main' }) + btn('lobby', 'กลับห้องรอ') + news)
      : box('จบเกม', `${text} รอ ${esc(who(S.host).name)} เริ่มรอบใหม่`, news);
  }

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
    return `${closeX('cancel')}${box(c.name, c.desc, acts.join(''))}`;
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

let lastFocus = null;
function openSheet(html, opts = {}) {
  if (!sheet) lastFocus = document.activeElement?.dataset?.k;
  sheet = opts;
  $('#sheet').innerHTML = `<div class="backdrop" data-do="close"></div><div class="sheet ${opts.chat ? 'chat' : ''}" role="dialog" aria-modal="true" tabindex="-1">${closeX('close')}${html}</div>`;
  $('#fx .flash')?.remove();
  $('#sheet .sheet').focus();
}
function closeSheet() {
  if (!sheet) return;
  const { onClose } = sheet;
  sheet = null;
  $('#sheet').textContent = '';
  onClose?.();
  if (lastFocus) document.querySelector(`[data-k="${lastFocus}"]`)?.focus({ preventScroll: true });
}

const peekHtml = (cards) => `<h2>ตาแมวเห็นว่า</h2><p>เรียงจากใบบนสุดของกอง มีแค่คุณที่เห็น</p>
  <div class="spread">${cards.map((c, i) => card(c, { note: i ? `ใบที่ ${i + 1}` : 'บนสุด' })).join('')}</div>${btn('close', 'จำได้แล้ว', { cls: 'main' })}`;

/** ช่วงที่ต้องเลือกในหน้าต่าง: เปิดให้เอง ถ้าเผลอปิดกดเปิดใหม่จากแผงได้ */
function openTask() {
  const g = S.game;
  if (g.turn !== S.you || !(g.phase === 'sneak' || g.phase === 'arrange')) return;
  openSheet(g.phase === 'sneak' ? sneakHtml() : arrangeHtml(), { phase: g.phase });
}
const taskClock = () => `<div class="fuse">${fuse(Math.max(0, deadline - performance.now()), S.total)}</div>`;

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

const setupHtml = () => `<h2>เว็บนี้ยังไม่ได้ต่อ Redis</h2><p>ห้องออนไลน์ต้องมีที่เก็บสถานะเกมก่อน ถ้าคุณเป็นเจ้าของเว็บ ทำครั้งเดียวจบ</p>
  <ol><li>เปิดโปรเจกต์นี้ใน Vercel แล้วไปที่แท็บ Storage</li><li>เลือก Upstash แล้วสร้าง Redis แบบฟรี เชื่อมกับโปรเจกต์นี้</li><li>ไปที่แท็บ Deployments แล้วกด Redeploy</li></ol>
  <p>ระหว่างนี้ฝึกเล่นกับบอทได้ตามปกติ</p>${btn('close', 'ปิด', { cls: 'main' })}`;

// ---------- เอฟเฟกต์ ----------

function fx(html, ms) {
  const el = document.createElement('div');
  el.innerHTML = html;
  const node = el.firstElementChild;
  $('#fx').append(node);
  setTimeout(() => node.remove(), ms);
  return node;
}

function flash(type, caption, ms = 1500) {
  $('#fx .flash')?.remove();
  fx(`<div class="flash"><p>${esc(caption)}</p>${card(type)}</div>`, ms);
}

function prankFx({ by, to, card: lost }) {
  const { avatar } = who(by);
  const text = to ? `${subject(by)}ทำ${cardName(lost)}ของ${sp(to)}หล่น` : `${subject(by)}สะบัดน้ำใส่กองจั่ว`;
  // ให้คนที่เพิ่งได้การ์ดเห็นการ์ดตัวเองก่อน และไม่ทับตอนเพื่อนเพิ่งกลับมา
  setTimeout(() => {
    if (screen !== 'game') return;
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

// ---------- การ์ดที่ต้องลุ้นพร้อมกันทั้งวง (เวลารวมอยู่ใน SHOW_MS ของ room.js) ----------

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const middle = (el) => {
  const r = el?.getBoundingClientRect();
  return r && [r.left + r.width / 2, r.top + r.height / 2];
};
const seatAt = (id) => middle($(`#cats [data-id="${id}"] .ring`));
/** ฉากเต็มจอพร้อมข้อความ */
const skit = (art, title, ms, cls = '') => fx(`<div class="skit ${cls}" style="animation-duration:${ms}ms">${art}<h2>${esc(title)}</h2></div>`, ms);
/** ภาพกลางโต๊ะ ขนาดพอดีที่ว่างในวง ไม่ล้นไปทับแมว */
function prop(id, ms) {
  const { left, top, width, height } = $('.center').getBoundingClientRect();
  const size = Math.min(150, width * 0.9, height);
  fx(`<svg class="prop ${id}" aria-hidden="true" style="left:${left + width / 2 - size / 2}px;top:${top + height / 2 - size / 2}px;width:${size}px;height:${size}px"><use href="#${id}"/></svg>`, ms);
}

/** การ์ดใบเล็กบินจากจุดหนึ่งไปอีกจุด */
function fly(from, to, delay, ms = 620) {
  if (!from || !to || still()) return;
  const at = ([x, y], size) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${size})`;
  fx('<i class="mini"></i>', delay + ms).animate([
    { transform: at(from, 0.4), opacity: 0 }, { transform: at(from, 1), opacity: 1, offset: 0.15 },
    { transform: at(to, 1), opacity: 1, offset: 0.85 }, { transform: at(to, 0.4), opacity: 0 },
  ], { duration: ms, delay, easing: 'ease-in-out', fill: 'both' });
}

function showFx(ev) {
  const { players, dir } = S.game;
  const i = players.findIndex((p) => p.id === ev.by);
  const ring = players.map((_, k) => players[(i + k * dir + players.length) % players.length]).filter((p) => p.alive);
  ({ orange: orangeFx, laser: laserFx, zoom: zoomFx, parcel: parcelFx })[ev.kind](ev, ring);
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

function bubble(id, text, cls = '', ms = cls ? 4200 : 2400) {
  const spot = document.querySelector(`[data-id="${id}"]`)?.getBoundingClientRect();
  if (!spot) return;
  const node = fx(`<div class="bubble ${cls}" style="--ms:${ms}ms">${esc(text)}</div>`, ms);
  const x = Math.min(innerWidth - node.offsetWidth - 8, Math.max(8, spot.left + spot.width / 2 - node.offsetWidth / 2));
  node.style.left = `${x}px`;
  // ข้อความยาวของแมวแถวล่างให้ลอยขึ้น ไม่ให้ล้นจอ
  node.style.top = `${Math.min(spot.top + spot.height * 0.42, innerHeight - node.offsetHeight - 12)}px`;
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
  if (by === S.you) navigator.vibrate?.(saved ? [80, 60, 80] : [300]);
}

// ---------- ปุ่มทั้งหมด ----------

const act = (msg) => net.send({ type: 'act', stamp: S.game.stamp, ...msg });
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
  create: () => takeProfile() && connect(OnlineNet, { type: 'create', ...profile }),
  join: (code) => takeProfile() && joinRoom(code),
  solo: () => takeProfile() && connect(LocalNet, { ...profile, bots: 3 }),
  dress() {
    openSheet(dressHtml(), { screen: true, onClose: saveLook });
    drawDress();
  },
  part(k) {
    ui.part = k;
    drawDress();
    $('#picks').scrollTop = 0;
  },
  wear(i) {
    setLook(wearing(parseLook(profile.avatar), PART_KEYS.indexOf(ui.part), Number(i)));
  },
  lucky: () => setLook(randomLook()),
  help: () => openSheet(helpHtml()),
  news: openNews,
  close: () => closeSheet(),
  leave: () => openSheet(`<h2>ออกจากห้องนี้ไหม</h2><p>${S.game && S.game.phase !== 'over' && me()?.alive ? 'ถ้าออกตอนนี้ คุณจะตกรอบทันที' : 'กลับเข้ามาใหม่ได้ด้วยเลขห้องเดิม'}</p>
    <div class="row">${btn('quit', 'ออกจากห้อง', { cls: 'main' })}${btn('close', 'อยู่ต่อ')}</div>`),
  quit() {
    net.send({ type: 'leave' });
    write('localStorage', 'seat', null);
    setUrl(location.pathname);
    goHome();
  },
  async copy() {
    const url = `${location.origin}/?r=${S.code}`;
    try {
      await navigator.clipboard.writeText(url);
      toast('คัดลอกลิงก์แล้ว ส่งให้เพื่อนได้เลย');
    } catch {
      openSheet(`<h2>ลิงก์ห้อง</h2><p>กดค้างที่ลิงก์เพื่อคัดลอก</p><p class="url">${esc(url)}</p>${btn('close', 'ปิด')}`);
    }
  },
  share: () => navigator.share({ title: 'แมวไม่อาบน้ำ', text: `มาเล่นแมวไม่อาบน้ำกัน ห้อง ${S.code}`, url: `${location.origin}/?r=${S.code}` }).catch(() => {}),
  bot: () => net.send({ type: 'bot' }),
  kick: (id) => net.send({ type: 'kick', id }),
  set(arg) {
    const [key, value] = arg.split(':');
    net.send({ type: 'settings', [key]: key === 'turnSecs' ? Number(value) : EXTRAS.includes(key) ? value === 'true' : value });
  },
  start() {
    // ปุ่มเริ่มเกมอยู่ตรงที่เดียวกับปุ่มกลับห้องรอ เผลอแตะเบิ้ลต้องไม่เริ่มเกมเลย
    if (performance.now() - lobbyAt > 800) net.send({ type: 'start' });
  },
  lobby: () => net.send({ type: 'lobby' }),
  reset: () => openSheet(resetHtml(), { reset: true }),
  ask() {
    net.send({ type: 'ask' });
    closeSheet();
  },
  restart() {
    net.send({ type: 'lobby', force: true });
    closeSheet();
  },

  mute() {
    sfx.toggleMute();
    render();
  },
  chat() {
    unread = 0;
    document.querySelectorAll('.said').forEach((el) => el.remove());
    openSheet(chatHtml(), { chat: true, onClose: () => render() });
    patch($('#talk'), talkHtml());
    $('#talk').lastElementChild.scrollIntoView({ block: 'nearest' });
    // บนมือถือไม่เปิดคีย์บอร์ดเอง จะได้เห็นปุ่มข้อความด่วนก่อน
    if (matchMedia('(pointer: fine)').matches) $('#chatbox').focus();
    render();
  },
  emote(i) {
    net.send({ type: 'emote', e: Number(i) });
    ui.shout = false;
    closeSheet();
    render();
  },
  shout() {
    ui.shout = !ui.shout;
    render();
  },
  queue: () => openSheet(`<h2>รอเล่นรอบหน้า</h2><ul class="waiters" id="waiters">${waitersHtml()}</ul>${btn('close', 'ปิด')}`, { queue: true }),
  log: () => openSheet(`<h2>เกิดอะไรขึ้นบ้าง</h2><ol class="log">${feed.map((t) => `<li>${esc(t)}</li>`).reverse().join('')}</ol>${btn('close', 'ปิด')}`),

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

document.addEventListener('click', (e) => {
  sfx.unlock();
  const el = e.target.closest('[data-do]');
  if (ui.shout && !e.target.closest('#shout')) {
    ui.shout = false;
    render();
  }
  if (el && !el.disabled) DO[el.dataset.do](el.dataset.arg);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'hidepos') {
    ui.hidePos = Number(e.target.value);
    ui.hideSet = true;
    $('#hidelabel').textContent = hideLabel();
  }
  if (e.target.id === 'chatbox') draft = e.target.value;
  if (e.target.id === 'code') e.target.value = e.target.value.replace(/\D/g, '');
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.dataset.form === 'chat') {
    const text = draft.trim();
    if (!text) return;
    if (Date.now() - said < 800) return toast('พิมพ์เร็วไปนิด รอแป๊บนึง');
    said = Date.now();
    net.send({ type: 'chat', text });
    draft = $('#chatbox').value = '';
    return;
  }
  const code = $('#code').value;
  if (!/^\d{5}$/.test(code)) return toast('เลขห้องมี 5 หลัก');
  if (takeProfile()) joinRoom(code);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (sheet) {
      ui.aim = null;
      closeSheet();
    } else if (screen === 'game') {
      ui.shout = false;
      DO.cancel();
    }
  }
  if (e.key === 'Tab' && sheet) {
    const stops = [...document.querySelectorAll('#sheet :is(button, input):not(:disabled)')];
    const edge = e.shiftKey ? stops[0] : stops.at(-1);
    if (document.activeElement === edge || !$('#sheet').contains(document.activeElement)) {
      e.preventDefault();
      (e.shiftKey ? stops.at(-1) : stops[0])?.focus();
    }
  }
});

// คีย์บอร์ดมือถือเด้งขึ้นมา: ยกหน้าต่างซ้อนขึ้นให้พ้น ช่องพิมพ์จะได้ไม่โดนบัง
const view = globalThis.visualViewport;
const lift = () => {
  const zoomed = view.scale > 1.05; // ซูมจออยู่ไม่นับ
  const hidden = zoomed ? 0 : Math.max(0, Math.round(innerHeight - view.height)); // แป้นพิมพ์บังไปเท่าไหร่
  const root = document.documentElement.style;
  // เบราว์เซอร์อาจเลื่อนจอตามช่องพิมพ์ด้วย ส่วนที่เลื่อนไปแล้วไม่ต้องยกซ้ำ
  root.setProperty('--kb', `${Math.max(0, hidden - Math.round(view.offsetTop))}px`);
  if (hidden) root.setProperty('--seen', `${Math.round(view.height)}px`);
  else root.removeProperty('--seen');
  // บางเครื่องหดทั้งหน้าแทนที่จะบัง เลยดูว่าแตะช่องพิมพ์อยู่แล้วจอเตี้ยลงหรือเปล่าด้วย
  const squeezed = document.activeElement?.id === 'chatbox' && matchMedia('(pointer: coarse)').matches && innerHeight < 480;
  const typing = hidden > 120 || squeezed; // กำลังพิมพ์: ซ่อนข้อความด่วน เหลือที่ให้อ่านแชท
  if (document.body.classList.toggle('typing', typing) && $('#talk')) $('#talk').scrollTop = $('#talk').scrollHeight;
};
view?.addEventListener('resize', lift);
view?.addEventListener('scroll', lift);
if (view) {
  document.addEventListener('focusin', (e) => e.target.id === 'chatbox' && lift());
  // รอให้นิ้วที่แตะปุ่มอยู่กดติดก่อน ถ้าขยับหน้าต่างทันที ปุ่มจะหนีนิ้ว
  document.addEventListener('focusout', () => setTimeout(lift, 300));
}

// ---------- เริ่ม ----------

const seat = SOLO ? null : read('sessionStorage', 'seat');
$('#sprite').innerHTML = sprite();
goHome();
// รีเฟรชหน้าในแท็บเดิม: กลับเข้าที่นั่งเดิมให้เลย
if (seat && (!linkCode || linkCode === seat.code)) {
  connect(OnlineNet, { type: 'join', ...profile, code: seat.code, token: seat.token, resume: true });
}
// มาจากลิงก์ห้อง: ให้เข้าห้องก่อน แล้วค่อยบอกในห้องรอ
else if (!linkCode) announce();
if (!SOLO) watchUpdates(freshen);
if (read('sessionStorage', 'updated')) {
  write('sessionStorage', 'updated', null);
  toast(seat ? 'อัปเดตเกมแล้ว แตะจอ 1 ครั้งเพื่อเปิดเสียง' : 'อัปเดตเกมเป็นเวอร์ชันใหม่แล้ว');
}
