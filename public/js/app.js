// แกนของเว็บ: หน้าแรก ห้องรอ แชท แต่งตัว ที่นั่งรอบโต๊ะ ส่วนหน้าโต๊ะของแต่ละเกมอยู่ใน games/<ชื่อเกม>/table.js
import dog from '../games/dog/table.js';
import maew from '../games/maew/table.js';
import { EMOTES, MAX_PLAYERS, TURN_SECS } from '../shared/common.js';
import { cleanLook, parseLook, PART_KEYS, PARTS, randomLook } from '../shared/looks.js';
import { REST_MS } from '../shared/room.js';
import { catFace, LOOK_ART, sheetOf } from './art.js';
import {
  $, btn, bubble, closeSheet, core, deadline, esc, fuse, isHost, isLocal, me, nameOf, net, openSheet, patch, read, S, setNet, setState, sheet, subject, toast, tool, who, write,
} from './kit.js';
import { LocalNet, OnlineNet } from './net.js';
import { NEWS, unseen } from './news.js';
import { seatRing } from './ring.js';
import * as sfx from './sound.js';
import { isStale, watchUpdates } from './updates.js';

const TABLES = { maew, dog };
const SITE = 'CardEveryThings';
const PLACES = Object.keys(TABLES); // ทางลัด /<ชื่อเกม> เปิดหน้าแรกของเกมนั้น สร้างห้องแล้วเลือกเกมไว้ให้เลย
/** หน้าแรกของเกมไหน null = หน้ารวมทุกเกม */
const placeOf = () => PLACES.find((k) => location.pathname === `/${k}`) ?? null;

// หน้าสาธิตที่ไม่มีเซิร์ฟเวอร์ เล่นได้เฉพาะกับบอท
const SOLO = document.documentElement.hasAttribute('data-solo');

const profile = { name: '', ...read('localStorage', 'me') };
profile.avatar = cleanLook(profile.avatar); // เครื่องที่เคยเล่นไว้ก่อนเก็บเป็นเลขลำดับ แปลงให้เป็นแบบใหม่
const linkCode = /^\d{5}$/.exec(new URLSearchParams(location.search).get('r') ?? '')?.[0] ?? null;

function setUrl(url) {
  try {
    history.replaceState(null, '', url);
  } catch {} // บางเบราว์เซอร์ในแอปแชตไม่ยอมให้เปลี่ยน ไม่กระทบการเล่น
}

// ---------- สถานะของหน้าจอ ----------

let screen = null;
let busy = false;
let feed = [];
let talk = []; // แชททั้งหมดที่เครื่องนี้เห็น
let unread = 0;
let draft = '';
let said = 0;
const ui = { part: 'fur', shout: false, asked: [] };

/** เกมที่ห้องนี้เลือกอยู่ */
const table = () => TABLES[S.kind];

// ---------- มีอะไรใหม่ ----------

let newsCount = unseen(read('localStorage', 'newsread'));

function newsHtml(fresh) {
  const n = Math.max(1, fresh);
  const old = NEWS.slice(n);
  return `<h2>มีอะไรใหม่</h2>${NEWS.slice(0, n).map((x) => `<h3>${x.title}</h3><p>${x.text}</p>${x.cards ? TABLES[x.game ?? 'maew'].glossary(x.cards) : ''}`).join('')}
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
       <p class="or"><a href="/">ไปหน้าแรกเพื่อสร้างห้องเอง</a></p>`
    : `${btn('create', 'สร้างห้อง', { cls: 'main' })}
       <form class="join" data-form="join">
         <label for="code">มีเลขห้องแล้ว</label>
         <input id="code" inputmode="numeric" autocomplete="off" maxlength="5" pattern="[0-9]{5}" placeholder="เลข 5 หลัก">
         <button class="btn" data-k="joinform">เข้าห้อง</button>
       </form>`;
  const place = placeOf();
  return `<div class="home">
    <div class="poster ${place ? '' : 'hub'}">${place ? TABLES[place].poster(SOLO) : `<h1>Card<br>Every<br>Things</h1>
      <p><span>รวมเกมการ์ดไว้เล่นกับเพื่อน</span> <span>เข้าห้องเดียวกันแล้วค่อยเลือกเกม</span></p>
      <ul class="covers">${PLACES.map((k) => `<li><a class="cover ${k}" href="/${k}">${TABLES[k].cover()}<b>${TABLES[k].name}</b></a></li>`).join('')}</ul>`}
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
  setNet(new Kind({ onMessage: receive, onStatus: setStatus, onFail: goHome }));
  net.open(hello);
}

function joinRoom(code) {
  const seat = read('localStorage', 'seat');
  connect(OnlineNet, { type: 'join', code, ...profile, token: seat?.code === code ? seat.token : undefined });
}

function goHome(message) {
  const back = net; // มาจากห้อง ไม่ใช่เพิ่งเปิดเว็บ
  net?.close();
  for (const t of Object.values(TABLES)) t.reset();
  setNet(null);
  setState(null);
  busy = false;
  write('sessionStorage', 'seat', null);
  $('#app').classList.remove('busy');
  document.body.classList.remove('offline');
  const place = placeOf();
  document.title = place ? TABLES[place].name : SITE;
  document.body.dataset.game = place ?? '';
  setWater(0.24);
  show('home');
  closeSheet();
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
        setUrl(`/?r=${msg.code}`);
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
      if (S) table().refused();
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

let lobbyAt = -Infinity; // กลับมาห้องรอจากเกมเมื่อไหร่
function update(next) {
  const prev = S;
  setState(next);
  const g = S.game;
  const was = prev?.game ?? null;
  const game = table();
  if (S.events.some((ev) => ev.t === 'start') || (was && !g)) {
    // เกมเก่าจบไปแล้ว หรือหัวห้องรีกลางเกม ของที่เลือกค้างไว้ทิ้งให้หมด
    for (const t of Object.values(TABLES)) t.reset();
    ui.asked = [];
    if (sheet?.phase || sheet?.reset) closeSheet();
    $('#fx').textContent = '';
  }
  game.update(was, g);
  if (was && !g) lobbyAt = performance.now();
  document.body.dataset.game = S.kind;
  show(g ? 'game' : 'lobby');
  setWater(game.level(g));
  hear(S.chat ?? [], !prev);
  render();
  for (const ev of S.events) react(ev);
  game.after(was, g);

  // ต้องเตือนเฉพาะตอนที่เกมเพิ่งหันมารอเรา
  const mine = g && game.waiting(g) === S.you;
  const before = was && game.waiting(was) === S.you;
  document.title = mine ? `ตาคุณแล้ว! | ${game.name}` : game.name;
  if (mine && !before) nudge();
  freshen();
  announce();
}

/** ถึงตาเรา: เสียง สั่น และเขย่าจอ (iPhone ไม่ยอมให้เว็บสั่งสั่น จึงต้องมีเขย่าจอด้วย) */
function nudge() {
  sfx.play('turn');
  navigator.vibrate?.([220, 90, 220]);
  if (sheet && !sheet.phase) toast(table().called(S.game));
  const el = $('.game');
  el.classList.remove('buzz');
  void el.offsetWidth; // เริ่มแอนิเมชันใหม่แม้เพิ่งเขย่าไป
  el.classList.add('buzz');
}

// ---------- อัปเดตหน้าเกมเอง ----------

/** มีเวอร์ชันใหม่แล้ว: รอจังหวะที่ไม่กวนใคร แล้วโหลดใหม่ (กลับเข้าที่นั่งเดิมให้เอง) */
function freshen() {
  if (!isStale() || busy || sheet) return;
  if (screen === 'home' ? document.activeElement?.tagName === 'INPUT' : isLocal() || table().busy() || (S.game && table().waiting(S.game) === S.you)) return;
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
    case 'left':
      say(`${by}ออกจากเกม`);
      break;
    case 'win':
      say(`${by}ชนะ!`);
      sfx.play('win');
      break;
    default:
      table().react(ev, { by, mine, say });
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

/** ทำไมเกมนี้ยังเล่นไม่ได้ด้วยคนเท่านี้ */
const misfit = ({ min, max }, n) => (n < min ? `ต้องมี ${min} คนขึ้นไป` : n > max ? `เล่นได้ไม่เกิน ${max} คน` : '');

/** แถวหน้าปกเกม หัวห้องกดเลือก คนอื่นกดบอกว่าอยากเล่นเกมไหน */
function shelfHtml() {
  const host = isHost();
  const here = S.members.filter((m) => m.online).length;
  const mine = S.members.find((m) => m.id === S.you)?.want;
  return `<section class="shelf"><h2>${host ? 'เลือกเกม' : 'อยากเล่นเกมไหน'}</h2><ul class="covers">${PLACES.map((k) => {
    const game = TABLES[k];
    const fans = S.members.filter((m) => m.want === k);
    const why = misfit(game, here);
    const on = S.kind === k;
    const label = `${game.name} ${game.tagline}${fans.length ? ` ${fans.map((m) => m.name).join(', ')} อยากเล่น` : ''}`;
    return `<li class="${on ? 'on' : ''}"><button type="button" class="cover ${k} ${why && !on ? 'dull' : ''}" data-do="pick" data-arg="${k}" data-k="pick${k}" aria-pressed="${host ? on : mine === k}" aria-label="${esc(label)}">
      ${on ? '<span class="chosen">เล่นเกมนี้</span>' : ''}${game.cover()}<b>${game.name}</b></button>
      <p>${game.tagline}</p><small>${why && !on ? why : `${game.min}-${game.max} คน`}</small>
      ${fans.length ? `<div class="fans"><span>อยากเล่น</span>${fans.slice(0, 5).map((m) => catFace(m.avatar)).join('')}${fans.length > 5 ? `<span>+${fans.length - 5}</span>` : ''}</div>` : ''}</li>`;
  }).join('')}</ul></section>`;
}

function lobbyHtml() {
  const host = isHost();
  const { settings, members } = S;
  const seg = (key, value, label) =>
    `<button type="button" class="seg" data-do="set" data-arg="${key}:${value}" data-k="${key}${value}" aria-pressed="${(settings[key] ?? false) === value}" ${host ? '' : 'disabled'}>${label}</button>`;
  const turns = `<div><h3>เวลาต่อเทิร์น</h3><div class="segs">${TURN_SECS.map((s) => seg('turnSecs', s, `${s} วิ`)).join('')}</div></div>`;
  const game = table();
  const online = members.filter((m) => m.online).length;
  return `<header class="bar"><span class="code">${isLocal() ? 'ห้องฝึก' : `ห้อง ${S.code}`}</span><span class="tools">${chatTool()}${tool('help', 'วิธีเล่น')}${tool('leave', 'ออก')}</span></header>
    ${isLocal() ? '' : `<section class="invite"><p>บอกเลขนี้ให้เพื่อน หรือส่งลิงก์ไปเลย</p><strong>${S.code}</strong>
      <div class="row">${btn('copy', 'คัดลอกลิงก์')}${navigator.share ? btn('share', 'ส่งให้เพื่อน') : ''}</div></section>`}
    ${PLACES.length > 1 ? shelfHtml() : ''}
    <section class="seats"><h2>${members.length} จาก ${MAX_PLAYERS} คน</h2>
      <ul>${members.map((m) => `<li data-id="${m.id}" class="${m.online ? '' : 'away'}">${m.id === S.you
        ? `<button type="button" class="self" data-do="dress" data-k="dress">${catFace(m.avatar)}<span>แต่งแมว</span></button>` : catFace(m.avatar)}
        <b>${esc(m.name)}</b><small>${[m.id === S.you && 'คุณ', m.id === S.host && 'หัวห้อง', m.bot && 'บอท', !m.online && 'หลุดอยู่', m.wins && `ชนะ ${m.wins}`].filter(Boolean).join(', ')}</small>
        ${host && m.id !== S.you ? `<button type="button" class="kick" data-do="kick" data-arg="${m.id}" data-k="kick${m.id}" aria-label="เอา ${esc(m.name)} ออก">×</button>` : ''}</li>`).join('')}
        ${host && members.length < MAX_PLAYERS ? `<li class="add"><button type="button" data-do="bot" data-k="bot"><i>+</i>เพิ่มบอท</button></li>` : ''}</ul></section>
    <section class="settings">${game.settings({ seg, turns })}</section>
    <footer>${host
      ? btn('start', 'เริ่มเกม', { cls: 'main', off: online < game.min || online > game.max }) + (online < game.min ? `<p>ต้องมีอย่างน้อย ${game.min} คน ชวนเพื่อนหรือเพิ่มบอท</p>` : online > game.max ? `<p>${game.name}เล่นได้ไม่เกิน ${game.max} คน</p>` : '')
      : `<p class="wait">รอ ${esc(who(S.host).name)} กดเริ่มเกม</p>`}</footer>`;
}

// ---------- โต๊ะเกม ----------

const gameHtml = () => `<div class="game">
  <header class="bar"><div class="spot"><span class="code" id="where"></span><span class="under" id="queue"></span></div><span class="tools"><span id="chat"></span><span id="sound"></span>${tool('help', 'วิธีเล่น')}${tool('leave', 'ออก')}</span></header>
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
/** ตั้งค่าเสียงของเครื่องนี้ */
function soundHtml() {
  const row = (title, hint, action, picks, now, off = false) => `<div class="option"><p><b>${title}</b>${hint}</p>
    <div class="segs" role="group" aria-label="${title}">${picks.map(([arg, label]) =>
      `<button type="button" class="seg" data-do="${action}" data-arg="${arg}" data-k="${action}${arg}" aria-pressed="${now === (arg === 'on')}" ${off ? 'disabled' : ''}>${label}</button>`).join('')}</div></div>`;
  return row('เสียงทั้งหมด', 'เสียงการ์ด เสียงแซว และเสียงเตือนถึงตา', 'muted', [['on', 'ปิด'], ['off', 'เปิด']], sfx.isMuted())
    + row('แมวพูดชื่อการ์ด', 'ใครใช้ใบไหน แมวพูดชื่อใบนั้น เช่น “ตา\u2060ทิพย์!” ยกเว้นซุก\u2060ขัน', 'naming', [['off', 'ปิด'], ['on', 'เปิด']], sfx.isNaming(), sfx.isMuted());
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
  patch($('#sound'), tool('sound', sfx.isMuted() ? 'เสียงปิด' : 'เสียง'));
  patch($('#cats'), catsHtml());
  patch($('#piles'), S.game.phase === 'over' ? champHtml() : table().piles());
  patch($('#feed'), feedHtml());
  $('.center').classList.toggle('away', table().away(S.game));
  patch($('#shout'), shoutHtml());
  patch($('#panel'), S.game.phase === 'over' ? overHtml() : table().panel());
  // วาดไพ่ในมือใหม่แล้วแถวต้องอยู่ตรงที่ปัดไว้ ไม่เด้งกลับไปใบแรก
  const at = $('#hand .cards')?.scrollLeft;
  patch($('#hand'), table().hand());
  if (at) $('#hand .cards')?.scrollTo({ left: at, behavior: 'instant' });
  renderTimer();
}

let timerKey = '';
function renderTimer() {
  const { game: g, total } = S;
  const ticking = g.phase !== 'over' && !table().untimed.includes(g.phase);
  const left = Math.max(0, deadline - performance.now());
  // เริ่มแถบเวลาใหม่เฉพาะตอนที่กำหนดเวลาเปลี่ยนจริง ไม่ใช่ทุกครั้งที่มีข้อความเข้า
  const key = ticking ? `${g.stamp}:${Math.round(deadline / 1500)}` : 'none';
  if (key === timerKey && $('#timer').firstChild) return;
  timerKey = key;
  $('#timer').innerHTML = ticking ? fuse(left, total) : '';
}
/** ผู้เล่นนั่งเป็นวงรอบโต๊ะ คุณอยู่ล่างสุดเสมอ คนถัดไปอยู่ทางซ้ายมือวนตามเข็มนาฬิกา */
function catsHtml() {
  const g = S.game;
  const game = table();
  const area = $('#table');
  const ring = seatRing(g.players.length, area.clientWidth, area.clientHeight);
  const { size, w, h, line, spots, center } = ring;
  for (const [k, v] of Object.entries({ size, w, h, cw: center.w, ch: center.h })) area.style.setProperty(`--${k}`, `${v}px`);
  const start = Math.max(0, g.players.findIndex((p) => p.id === S.you));
  const round = [...g.players.slice(start), ...g.players.slice(0, start)];
  const now = g.phase === 'over' || !game.arrow(g) ? null : spots[round.findIndex((p) => p.id === g.turn)];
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
    const onScreen = ([x]) => Math.abs(x) <= area.clientWidth / 2 - 12;
    const clear = ([x, y]) => onScreen([x]) && (Math.abs(x) >= center.w / 2 + 8 || Math.abs(y) >= center.h / 2 + 8)
      && spots.every((s) => (Math.abs(x - s.x) >= w / 2 + 6 || Math.abs(y - s.y - h / 2 + 8) >= 18) && Math.hypot(x - s.x, y - s.y + 12) >= size / 2 + 12);
    const [x, y] = places.find(clear) ?? [beside, ...places].find(onScreen);
    arrow = `<i class="way" style="${at(x, y)};rotate:${toward.toFixed(0)}deg"></i>`;
  }
  return `<svg class="rug" aria-hidden="true"><path d="M${line.filter((_, k) => k % 6 === 0).map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('L')}Z"/></svg>${arrow}<ul aria-label="ผู้เล่น">${round.map((p, i) => {
    const { name, avatar } = who(p.id);
    const seat = S.members.find((m) => m.id === p.id);
    const turn = g.phase !== 'over' && g.turn === p.id;
    const { aim, tap = 'aim', wet, cls: own = [], badge = '' } = game.seat(p, { turn, size });
    const cls = ['cat', turn && 'turn', p.id === S.you && 'me', ...own, p.alive && !seat?.online && 'away'].filter(Boolean).join(' ');
    const inner = `<span class="ring">${catFace(avatar, wet)}</span><b>${esc(name)}</b>${
      p.alive ? `<span class="n ${p.count > 9 ? 'ten' : ''}" aria-label="${p.count} ใบ">${p.count}</span>` : ''}${badge}`;
    return `<li data-id="${p.id}" class="${spots[i].badge < 0 ? 'west' : ''}" style="${at(spots[i].x, spots[i].y)}">${aim
      ? `<button type="button" class="${cls}" data-do="${tap}" data-arg="${p.id}" data-k="aim${p.id}">${inner}</button>`
      : `<div class="${cls}">${inner}</div>`}</li>`;
  }).join('')}</ul>`;
}

/** จบเกม: คนชนะอยู่กลางโต๊ะ */
function champHtml() {
  const { name, avatar } = who(S.game.winner);
  const { champ } = table();
  return `<div class="champ">${catFace(avatar)}<h2>${S.game.winner === S.you ? `คุณ${champ}` : `${esc(name)} <span>${champ}</span>`}</h2></div>`;
}

function overHtml() {
  const text = table().result(S.game);
  // เล่นติดกันหลายรอบจะไม่ผ่านห้องรอเลย บอกตรงนี้แทน
  const news = newsCount ? btn('news', 'มีอะไรใหม่') : '';
  const row = isHost() ? btn('start', 'เล่นอีกรอบ', { cls: 'main' }) + btn('lobby', 'เปลี่ยนเกม') + news : news;
  const line = isHost() ? text : `${text} รอ ${esc(who(S.host).name)} เริ่มรอบใหม่`;
  return `<h2>จบเกม</h2>${line ? `<p>${line}</p>` : ''}${row ? `<div class="row">${row}</div>` : ''}`;
}

const feedHtml = () => feed.slice(-2).map((t) => `<span>${esc(t)}</span>`).join('');

// ---------- หน้าต่างซ้อน ----------

/** วิธีเล่นของเกมที่เปิดอยู่ ถ้าอยู่หน้ารวม ให้เลือกก่อนว่าเกมไหน */
function helpHtml() {
  const kind = S?.kind ?? placeOf();
  return kind ? TABLES[kind].help() : `<h2>วิธีเล่น</h2><p>อยากอ่านของเกมไหน</p>${PLACES.map((k) => btn('how', TABLES[k].name, { arg: k })).join('')}`;
}

const setupHtml = () => `<h2>เว็บนี้ยังไม่ได้ต่อ Redis</h2><p>ห้องออนไลน์ต้องมีที่เก็บสถานะเกมก่อน ถ้าคุณเป็นเจ้าของเว็บ ทำครั้งเดียวจบ</p>
  <ol><li>เปิดโปรเจกต์นี้ใน Vercel แล้วไปที่แท็บ Storage</li><li>เลือก Upstash แล้วสร้าง Redis แบบฟรี เชื่อมกับโปรเจกต์นี้</li><li>ไปที่แท็บ Deployments แล้วกด Redeploy</li></ol>
  <p>ระหว่างนี้ฝึกเล่นกับบอทได้ตามปกติ</p>${btn('close', 'ปิด', { cls: 'main' })}`;

// ---------- ปุ่มทั้งหมด (ปุ่มของแต่ละเกมอยู่ใน DO ของ table.js) ----------

const DO = {
  create: () => takeProfile() && connect(OnlineNet, { type: 'create', game: placeOf(), ...profile }),
  join: (code) => takeProfile() && joinRoom(code),
  solo: () => takeProfile() && connect(LocalNet, { game: placeOf(), ...profile, bots: 3 }),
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
  how: (k) => openSheet(TABLES[k].help()),
  pick: (game) => net.send({ type: isHost() ? 'pick' : 'want', game }),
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
  share: () => navigator.share({ title: table().name, text: `มาเล่น${table().name}กัน ห้อง ${S.code}`, url: `${location.origin}/?r=${S.code}` }).catch(() => {}),
  bot: () => net.send({ type: 'bot' }),
  kick: (id) => net.send({ type: 'kick', id }),
  set(arg) {
    const [key, value] = arg.split(':');
    net.send({ type: 'settings', [key]: key === 'turnSecs' ? Number(value) : ['true', 'false'].includes(value) ? value === 'true' : value });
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

  sound: () => openSheet(`<h2>เสียง</h2><div class="options" id="options">${soundHtml()}</div><p>ตั้งเฉพาะเครื่องนี้ เครื่องเพื่อนไม่เปลี่ยน</p>${btn('close', 'เสร็จแล้ว', { cls: 'main' })}`),
  muted(arg) {
    sfx.setMuted(arg === 'on');
    patch($('#options'), soundHtml());
    render();
  },
  naming(arg) {
    sfx.setNaming(arg === 'on');
    patch($('#options'), soundHtml());
    sfx.call('arrange', S.you); // ให้ฟังเลยว่าเป็นแบบไหน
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
    // คำเยอะกว่าที่ว่าง: เลื่อนดูในกรอบ ไม่ล้นขึ้นไปนอกจอ
    if (ui.shout) $('#words').style.maxHeight = `${$('.tease').getBoundingClientRect().top - 14}px`;
  },
  queue: () => openSheet(`<h2>รอเล่นรอบหน้า</h2><ul class="waiters" id="waiters">${waitersHtml()}</ul>${btn('close', 'ปิด')}`, { queue: true }),
  log: () => openSheet(`<h2>เกิดอะไรขึ้นบ้าง</h2><ol class="log">${feed.map((t) => `<li>${esc(t)}</li>`).reverse().join('')}</ol>${btn('close', 'ปิด')}`),
};
core.render = render;

document.addEventListener('click', (e) => {
  sfx.unlock();
  const el = e.target.closest('[data-do]');
  if (ui.shout && !e.target.closest('#shout')) {
    ui.shout = false;
    render();
  }
  if (!el || el.disabled) return;
  const run = DO[el.dataset.do] ?? table().DO[el.dataset.do];
  run(el.dataset.arg);
});
document.addEventListener('input', (e) => {
  if (S?.game) table().input(e.target);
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
      if (S) table().refused();
      closeSheet();
    } else if (screen === 'game') {
      ui.shout = false;
      table().DO.cancel();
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
$('#sprite').innerHTML = sheetOf(Object.values(TABLES).map((t) => t.sprite()));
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
