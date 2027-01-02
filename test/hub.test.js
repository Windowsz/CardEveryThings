import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { EXTRAS } from '../public/games/maew/cards.js';
import { GAMES } from '../public/shared/games.js';
import { Hub, MemoryStore } from '../public/shared/hub.js';
import { command, createRoom, disconnect, hydrate, join, REST_MS } from '../public/shared/room.js';

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_000_000 }));
afterEach(() => mock.timers.reset());

const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r));
};
async function pass(ms, stepMs = 250) {
  for (let t = 0; t < ms; t += stepMs) {
    mock.timers.tick(stepMs);
    await flush();
  }
}

function fail(err) {
  throw err;
}

/** ผู้เล่นจำลอง เก็บทุกข้อความที่ได้รับ */
class Client {
  constructor(hub) {
    this.hub = hub;
    this.inbox = [];
    this.conn = { send: (m) => this.receive(JSON.parse(JSON.stringify(m))), close: () => (this.closed = true) };
  }
  receive(m) {
    this.inbox.push(m);
    if (m.type === 'state') this.state = m;
    if (m.type === 'joined') this.me = m;
    if (m.type === 'error') this.error = m;
  }
  send(m) {
    return this.hub.handle(this.conn, m);
  }
  act(m) {
    return this.send({ type: 'act', stamp: this.state.game.stamp, ...m });
  }
  drop() {
    return this.hub.leave(this.conn);
  }
}

async function room(n, { hubs = 1, restMs } = {}) {
  const store = new MemoryStore();
  const list = Array.from({ length: hubs }, () => new Hub(store, { onError: fail, restMs }));
  const clients = [];
  for (let i = 0; i < n; i++) {
    const c = new Client(list[i % hubs]);
    const hello = i ? { type: 'join', code: clients[0].me.code } : { type: 'create' };
    await c.send({ ...hello, name: `คน${i}`, avatar: 0 });
    clients.push(c);
  }
  await flush();
  return { store, hubs: list, clients };
}

test('15 คนบน 3 เครื่อง เล่นจนจบเกม ทุกคนเห็นตรงกัน', async () => {
  const { clients } = await room(15, { hubs: 3 });
  assert.equal(clients[0].state.members.length, 15);

  const extra = new Client(clients[1].hub);
  await extra.send({ type: 'join', code: clients[0].me.code, name: 'คนที่ 16' });
  assert.match(extra.error.msg, /เต็ม/);

  await clients[0].send({ type: 'start' });
  for (let i = 0; i < 3000 && clients[0].state.game.phase !== 'over'; i++) {
    // ทุกคนกดจั่วทันทีที่ถึงตา บางทีกดรัวสองครั้ง
    await Promise.all(
      clients.map(async (c) => {
        const { game, you } = c.state;
        if (game.phase === 'play' && game.turn === you) await Promise.all([c.act({ a: 'draw' }), c.act({ a: 'draw' })]);
      }),
    );
    await pass(1000);
  }
  const strip = ({ game }) => ({ ...game, hand: null });
  for (const c of clients) assert.deepEqual(strip(c.state), strip(clients[0].state));
  assert.equal(clients[0].state.game.phase, 'over');
  assert.equal(clients[0].state.game.out.length, 14);
  // ทุกเครื่องปลุกเกมพร้อมกัน แต่ละเหตุการณ์ต้องเกิดครั้งเดียว
  const outs = clients[2].inbox.flatMap((m) => m.events ?? []).filter((e) => e.t === 'out');
  assert.equal(outs.length, 14);
  assert.equal(new Set(outs.map((e) => e.by)).size, 14);
});

test('ไพ่และ token ของคนอื่นไม่ถูกส่งออกไป', async () => {
  const { clients } = await room(3);
  await clients[0].send({ type: 'start' });
  const text = JSON.stringify(clients[1].inbox.filter((m) => m.type === 'state'));
  assert.ok(!text.includes(clients[0].me.token));
  assert.ok(!text.includes('"hands"'));
  assert.ok(!text.includes('"only"'));
});

test('เน็ตหลุดแล้วกลับเข้าที่เดิมได้ แม้ไปอยู่คนละเครื่อง', async () => {
  const { clients, hubs } = await room(3, { hubs: 2 });
  await clients[0].send({ type: 'start' });
  await flush();
  const { hand } = clients[1].state.game;
  await clients[1].drop();
  await flush();
  assert.equal(clients[0].state.members[1].online, false);

  const back = new Client(hubs[0]);
  await back.send({ type: 'join', code: clients[0].me.code, token: clients[1].me.token, resume: true });
  assert.equal(back.me.id, clients[1].me.id);
  assert.deepEqual(back.state.game.hand, hand);
  assert.equal(clients[0].state.members.length, 3);
});

test('สลับสายก่อนโดน Vercel ตัด: สายใหม่เข้าแทนโดยไม่มีจังหวะหลุด', async () => {
  const { clients, hubs } = await room(2, { hubs: 2 });
  await clients[0].send({ type: 'start' });
  clients[0].inbox.length = 0;
  const next = new Client(hubs[0]);
  await next.send({ type: 'join', code: clients[0].me.code, token: clients[1].me.token, resume: true });
  await flush();
  assert.equal(clients[1].inbox.at(-1).type, 'replaced');
  await clients[1].drop();
  await flush();
  const seen = clients[0].inbox.filter((m) => m.type === 'state').map((m) => m.members[1].online);
  assert.ok(seen.every(Boolean));
});

test('แท็บใหม่ในเครื่องเดิมได้เป็นผู้เล่นคนใหม่ ไม่เตะแท็บเก่า', async () => {
  const { clients, hubs } = await room(2);
  const tab = new Client(hubs[0]);
  await tab.send({ type: 'join', code: clients[0].me.code, token: clients[1].me.token, name: 'คน1' });
  assert.notEqual(tab.me.id, clients[1].me.id);
  assert.equal(tab.state.members[2].name, 'คน1 2');
});

test('ทุกคนหลุด = เกมหยุดรอ กลับมาแล้วเล่นต่อได้', async () => {
  const { clients, hubs, store } = await room(2);
  await clients[0].send({ type: 'start' });
  await pass(5000);
  for (const c of clients) await c.drop();
  const before = JSON.parse(await store.load(clients[0].me.code)).game;
  await pass(600_000, 5000);
  assert.deepEqual(JSON.parse(await store.load(clients[0].me.code)).game, before);

  const back = new Client(hubs[0]);
  await back.send({ type: 'join', code: clients[0].me.code, token: clients[0].me.token });
  assert.equal(back.me.id, clients[0].me.id);
  assert.equal(back.state.left, back.state.total);
  await pass(60_000);
  assert.notDeepEqual(back.state.game.stamp, before.stamp);
});

test('เครื่องดับกะทันหัน คนที่หายไปจะขึ้นว่าหลุดเอง และหัวห้องย้ายให้', async () => {
  const { clients, hubs } = await room(3, { hubs: 2 });
  for (const live of hubs[0].live.values()) hubs[0].close(live); // เครื่องแรกตายโดยไม่ได้ลา
  await pass(240_000, 5000);
  const { state } = clients[1];
  assert.equal(state.host, clients[1].me.id);
  assert.deepEqual(state.members.map((m) => m.online), [false, true, false]);
});

test('เฉพาะหัวห้องเริ่มเกม เตะ และเพิ่มบอทได้', async () => {
  const { clients } = await room(2);
  for (const type of ['start', 'bot', 'kick', 'settings']) {
    clients[1].error = null;
    await clients[1].send({ type, id: clients[0].me.id });
    assert.match(clients[1].error.msg, /หัวห้อง/);
  }
  await clients[0].send({ type: 'kick', id: clients[1].me.id });
  assert.equal(clients[1].inbox.at(-1).type, 'bye');
  assert.equal(clients[0].state.members.length, 1);
  await clients[0].send({ type: 'leave' });
  assert.equal(clients[0].hub.live.size, 0);
});

test('บอท 14 ตัวเล่นเองจนจบ และคนที่ไม่กดอะไรเลยก็ไม่ทำให้เกมค้าง', async () => {
  const { clients } = await room(1);
  const [me] = clients;
  for (let i = 0; i < 14; i++) await me.send({ type: 'bot' });
  await me.send({ type: 'settings', length: 'quick', turnSecs: 15 });
  await me.send({ type: 'start' });
  assert.equal(me.state.game.players.length, 15);
  for (let i = 0; i < 2000 && me.state.game.phase !== 'over'; i++) await pass(1000);
  assert.equal(me.state.game.phase, 'over');
  const kinds = new Set(me.inbox.flatMap((m) => m.events ?? []).map((e) => e.t));
  for (const t of ['play', 'nope', 'bath', 'draw', 'prank']) assert.ok(kinds.has(t), t);
  assert.equal(me.state.members.reduce((n, m) => n + m.wins, 0), 1);
  await me.send({ type: 'start' });
  assert.equal(me.state.game.phase, 'play');
});

test('ข้อความเพี้ยนไม่ทำให้ระบบล้ม', async () => {
  const { clients } = await room(2);
  await clients[0].send({ type: 'start' });
  const turn = clients.find((c) => c.state.game.turn === c.me.id);
  const junk = [
    { type: 'act' }, { type: 'act', a: 'play', card: '__proto__' }, { a: 'x' },
    { type: 'act', a: 'play', card: 'beg', target: 'constructor' }, { type: 'emote', e: 99 },
    { type: 'act', a: 'hide', pos: -1 }, { type: 'act', a: 'play', set: 'abcde', want: 1 },
    { type: 'act', a: 'play', card: 'siam', n: 99 }, { type: 'act', a: 'give', card: null },
  ];
  for (const m of junk) await turn.send({ stamp: turn.state.game.stamp, ...m });
  assert.equal(turn.state.game.phase, 'play');
  const lost = new Client(turn.hub);
  await lost.send({ type: 'join', code: '../../x', name: 'a' });
  assert.equal(lost.error.code, 'no-room');
  await lost.send({ type: 'join', code: '00000', name: 'a' });
  assert.equal(lost.error.code, 'no-room');
});

test('แชท: ทุกเครื่องได้ครบ ไม่ส่งซ้ำ และคนเข้าใหม่เห็นย้อนหลัง', async () => {
  const { clients } = await room(3, { hubs: 3 });
  const [a, b, c] = clients;
  const heard = (x) => x.inbox.flatMap((m) => m.chat ?? []).map((m) => m.text);
  await a.send({ type: 'chat', text: '  หวัดดี\u202e <b>ทุกคน</b>  👨‍👩‍👧 ' });
  await flush();
  await a.send({ type: 'chat', text: 'รัวๆ' });
  assert.match(a.error.msg, /เร็วไป/);
  for (const text of ['', '   ', '\u200d\u200d', null]) await b.send({ type: 'chat', text });
  await b.send({ type: 'chat', text: 'ก'.repeat(500) });
  await b.send({ type: 'start' }); // มีสถานะใหม่ตามมาอีก แชทเก่าต้องไม่มาซ้ำ
  await a.send({ type: 'start' });
  await flush();
  for (const x of clients) assert.deepEqual(heard(x), ['หวัดดี <b>ทุกคน</b> 👨‍👩‍👧', 'ก'.repeat(100)]);
  for (let i = 0; i < 30; i++) {
    await pass(1000);
    await c.send({ type: 'chat', text: `ข้อความ ${i}` });
  }
  const late = new Client(a.hub);
  await late.send({ type: 'join', code: a.me.code, name: 'มาช้า' });
  assert.equal(heard(late).length, 20);
  assert.equal(heard(late).at(-1), 'ข้อความ 29');
  assert.equal(late.state.chat.at(-1).name, 'คน2');
});

test('แต่งแมว: เห็นทันทีในห้องรอ ค่าเพี้ยนได้แมวสุ่ม และเกมที่เล่นอยู่ใช้หน้าเดิม', async () => {
  const { clients } = await room(2);
  const [a, b] = clients;
  const seen = () => b.state.members.find((m) => m.id === a.me.id).avatar;
  await a.send({ type: 'look', avatar: '11-10-8-7-3-7-3-6' });
  await flush();
  assert.equal(seen(), '11-10-8-7-3-7-3-6');
  await a.send({ type: 'start' });
  await a.send({ type: 'look', avatar: '1-0-0-0-0-0-0-0' });
  await flush();
  assert.equal(b.state.roster[a.me.id].avatar, '11-10-8-7-3-7-3-6');
  assert.equal(seen(), '1-0-0-0-0-0-0-0');
  for (const avatar of ['99-0-0-0-0-0-0-0', '1-2-3', '"><script>', {}, null, -1, 1.5]) {
    await a.send({ type: 'look', avatar });
    await flush();
    assert.match(seen(), /^\d+(-\d+){7}$/);
  }
});

test('รีเกม: หัวห้องพาทุกคนกลับห้องรอกลางเกมได้ คนที่หลุดกลับมาทันได้เล่นด้วย คนอื่นได้แค่ขอ', async () => {
  const { clients } = await room(3);
  const [host, friend, dropped] = clients;
  await host.send({ type: 'start' });
  const late = new Client(host.hub);
  await late.send({ type: 'join', code: host.me.code, name: 'มาทีหลัง' });
  await flush();
  assert.equal(host.state.game.players.length, 3);

  await late.send({ type: 'lobby', force: true });
  assert.match(late.error.msg, /หัวห้อง/);
  for (const msg of [{ type: 'lobby' }, { type: 'start' }, { type: 'start', force: true }]) {
    host.error = null;
    await host.send(msg);
    assert.match(host.error.msg, /รอเกมนี้จบก่อน/); // ไม่ได้ตั้งใจรี เกมต้องไม่หาย
  }

  await late.send({ type: 'ask' });
  await flush();
  const got = (c, t) => c.inbox.flatMap((m) => m.events ?? []).filter((ev) => ev.t === t);
  assert.deepEqual(got(host, 'ask'), [{ t: 'ask', by: late.me.id }]);
  await late.send({ type: 'ask' });
  assert.match(late.error.msg, /ขอไปแล้ว/);
  assert.equal(got(friend, 'ask').length, 1);

  await dropped.drop(); // หลุดไปนานจนเกือบโดนเอาออก แล้วหัวห้องรี
  await pass(4 * 60_000, 5000);
  if (host.state.game.phase === 'over') await host.send({ type: 'start' });
  const old = host.state.game.stamp;
  await host.send({ type: 'lobby', force: true });
  await flush();
  for (const c of [host, friend, late]) {
    assert.equal(c.state.game, null);
    assert.deepEqual(got(c, 'reset'), [{ t: 'reset', by: host.me.id }]);
  }
  await pass(3 * 60_000, 5000); // ไม่มีอะไรเดินต่อเองในห้องรอ และที่นั่งคนหลุดยังอยู่
  assert.equal(host.state.game, null);
  assert.equal(host.state.members.find((m) => m.id === dropped.me.id).online, false);
  const back = new Client(host.hub);
  await back.send({ type: 'join', code: host.me.code, token: dropped.me.token, resume: true, name: 'คน2' });
  assert.equal(back.me.id, dropped.me.id);

  await host.send({ type: 'start' });
  await flush();
  for (const c of [host, friend, late, back]) {
    assert.equal(c.state.game.players.length, 4);
    assert.equal(c.state.game.phase, 'play');
    assert.equal(c.state.game.hand.length, 8);
  }
  // กดจั่วค้างมาจากเกมเก่า ต้องไม่มีผลกับเกมใหม่
  const turn = [host, friend, late, back].find((c) => c.state.you === c.state.game.turn);
  const { deck } = host.state.game;
  await turn.send({ type: 'act', stamp: old, a: 'draw' });
  await flush();
  assert.equal(host.state.game.deck, deck);
});

test('การ์ดเสริม: ปิดไว้ก่อน หัวห้องเปิดทีละใบได้ ห้องเก่าที่ไม่มีค่านี้ถือว่าปิด', async () => {
  const { store, clients } = await room(2);
  const [host, friend] = clients;
  assert.deepEqual([host.state.settings.stash, host.state.settings.dryer], [false, false]);
  await friend.send({ type: 'settings', stash: true });
  assert.match(friend.error.msg, /หัวห้อง/);
  for (const bad of ['true', 1, null, {}]) await host.send({ type: 'settings', stash: bad });
  assert.equal(host.state.settings.stash, false);
  await host.send({ type: 'settings', stash: true });
  await flush();
  assert.deepEqual([friend.state.settings.stash, friend.state.settings.dryer], [true, false]);
  await host.send({ type: 'start' });
  await flush();
  assert.deepEqual(friend.state.game.extras, ['stash']);
  await host.send({ type: 'settings', stash: false });
  assert.match(host.error.msg, /รอเกมนี้จบก่อน/);

  const old = createRoom('12345');
  delete old.settings.stash;
  delete old.settings.dryer;
  for (const name of ['ก', 'ข']) join(old, { name, avatar: 0 }, 1);
  command(old, old.hostId, { type: 'start' }, 2);
  assert.deepEqual(old.game.extras, []);
});

test('การ์ดเสริมที่ต้องลุ้น: เปิดทุกใบแล้วบอทเล่นจนจบเกม เกมเดินต่อเองทุกครั้ง และไม่หลุดการ์ดของคนอื่น', async () => {
  const { clients } = await room(1);
  const [me] = clients;
  for (let i = 0; i < 9; i++) await me.send({ type: 'bot' });
  await me.send({ type: 'settings', length: 'quick', turnSecs: 15, ...Object.fromEntries(EXTRAS.map((t) => [t, true])) });
  const kinds = new Set();
  const want = ['orange', 'laser', 'bullseye', 'zoom', 'parcel'];
  for (let round = 0; round < 12 && !want.every((t) => kinds.has(t)); round++) {
    await me.send({ type: 'start' });
    for (let i = 0; i < 2500 && me.state.game.phase !== 'over'; i++) await pass(1000);
    assert.equal(me.state.game.phase, 'over');
    for (const e of me.inbox.flatMap((m) => m.events ?? [])) {
      if (e.t === 'show') kinds.add(e.kind);
      assert.ok(!('only' in e) || e.only === null || e.only === undefined, e.t);
    }
    me.inbox = [];
  }
  assert.deepEqual(want.filter((t) => !kinds.has(t)), []);
});

test('ไดร์เป่าขนใช้กับเพื่อนที่หลุดอยู่ไม่ได้ และบอทเล่นการ์ดเสริมจนจบเกม', async () => {
  const { clients } = await room(1);
  const [me] = clients;
  for (let i = 0; i < 9; i++) await me.send({ type: 'bot' });
  await me.send({ type: 'settings', length: 'quick', turnSecs: 15, stash: true, dryer: true });
  const kinds = new Set();
  for (let round = 0; round < 6 && !(kinds.has('revive') && kinds.has('trap')); round++) {
    await me.send({ type: 'start' });
    for (let i = 0; i < 2500 && me.state.game.phase !== 'over'; i++) await pass(1000);
    assert.equal(me.state.game.phase, 'over');
    for (const e of me.inbox.flatMap((m) => m.events ?? [])) kinds.add(e.t === 'bath' && e.from ? 'trap' : e.t);
    me.inbox = [];
  }
  assert.ok(kinds.has('revive') && kinds.has('trap')); // บอทไม่รู้ว่าใครซุก เลยโดนกับดักได้

  const r = createRoom('12345');
  const [a, b, c] = ['ก', 'ข', 'ค'].map((name) => join(r, { name, avatar: 0, sid: name }, 1));
  command(r, a.id, { type: 'settings', dryer: true }, 1);
  command(r, a.id, { type: 'start' }, 1);
  Object.assign(r.game, { turn: a.id, alive: [a.id, c.id], out: [b.id] });
  r.game.hands[a.id] = ['dryer'];
  const move = { type: 'act', a: 'play', card: 'dryer', target: b.id, stamp: r.game.stamp };
  disconnect(r, b.id, 'ข', 2);
  assert.throws(() => command(r, a.id, move, 3), /ไม่ได้อยู่หน้าจอ/);
  join(r, { token: b.token, sid: 'ข', resume: true }, 4);
  command(r, a.id, { ...move, stamp: r.game.stamp }, 5);
  assert.equal(r.game.phase, 'pending');
});

test('ห้องพักเองเมื่อไม่มีใครทำอะไร ทุกเครื่องวางสายพร้อมกัน กลับมาแล้วนั่งที่เดิม', async () => {
  const { store, hubs, clients } = await room(3, { hubs: 2, restMs: REST_MS });
  const resting = (c) => c.inbox.some((m) => m.type === 'rest') && c.closed;
  await pass(REST_MS - 60_000, 5000);
  await clients[1].send({ type: 'chat', text: 'ยังอยู่นะ' }); // มีคนพิมพ์ นับเวลาใหม่ทั้งห้อง
  assert.equal(clients[1].error, undefined);
  await pass(REST_MS - 60_000, 5000);
  assert.ok(!clients.some(resting));
  await pass(120_000, 5000);
  assert.ok(clients.every(resting));
  for (const c of clients) await c.drop();
  await flush();
  assert.ok(hubs.every((h) => h.live.size === 0)); // ไม่เหลืออะไรทำงานค้างบนเซิร์ฟเวอร์

  await pass(60 * 60_000, 30_000); // พักไปชั่วโมงหนึ่ง
  const back = async (i) => {
    const c = new Client(hubs[i % 2]);
    await c.send({ type: 'join', code: clients[0].me.code, token: clients[i].me.token, resume: true, name: `คน${i}` });
    assert.equal(c.me?.id, clients[i].me.id);
    return c;
  };
  const first = await back(1);
  await pass(4 * 60_000, 5000); // เพื่อนตามมาทีหลัง ที่นั่งยังอยู่ และห้องไม่พักซ้ำทันที
  const second = await back(0);
  await flush();
  assert.ok(!resting(first) && !resting(second));
  assert.equal(JSON.parse(await store.load(clients[0].me.code)).members.length, 3);
});

test('ห้องพักเอง: ต่อสายใหม่เองไม่นับว่ามีคนเล่น ระหว่างเกมไม่พัก และห้องฝึกไม่พักเลย', async () => {
  const resting = (c) => c.inbox.some((m) => m.type === 'rest');
  const { hubs, clients } = await room(1, { restMs: REST_MS });
  await pass(REST_MS / 2, 5000);
  const again = new Client(hubs[0]); // เปลี่ยนสายก่อน Vercel ตัด ทั้งที่ยังออนไลน์อยู่
  await again.send({ type: 'join', code: clients[0].me.code, token: clients[0].me.token, resume: true });
  await pass(REST_MS / 2 + 60_000, 5000);
  assert.ok(resting(again));

  const play = await room(2, { restMs: 20_000 });
  await play.clients[0].send({ type: 'start' });
  const phase = () => play.clients[0].state.game.phase;
  for (let i = 0; i < 4000 && phase() !== 'over'; i++) {
    await pass(1000, 1000);
    if (phase() !== 'over') assert.ok(!play.clients.some(resting));
  }
  assert.equal(phase(), 'over');
  assert.ok(!play.clients.some(resting)); // เพิ่งจบ ยังได้ดูผล
  await pass(90_000, 5000);
  assert.ok(play.clients.every(resting));

  const practice = await room(1);
  await pass(REST_MS * 3, 5000);
  assert.ok(!practice.clients.some(resting));
});

test('กดชนกันคนละเครื่องตอนข่าวมาช้า ทุกคนยังเห็นทุกเหตุการณ์ครบ ครั้งเดียว และเรียงถูก', async () => {
  const store = new MemoryStore();
  const late = {
    load: (c) => store.load(c),
    save: (...a) => store.save(...a),
    watch: (c, fn) => store.watch(c, (json) => setTimeout(() => fn(json), 30)), // คำตอบตอนบันทึกมาถึงก่อนข่าวเสมอ
  };
  const list = Array.from({ length: 3 }, () => new Client(new Hub(late, { onError: fail })));
  await list[0].send({ type: 'create', name: 'ก' });
  const { code } = list[0].me;
  for (const c of list.slice(1)) await c.send({ type: 'join', code, name: 'ข' });
  await pass(100, 10);
  await Promise.all(Array.from({ length: 12 }, (_, i) => list[i % 3].send({ type: 'emote', e: i % 5 })));
  await pass(200, 10);
  const seen = (c) => c.inbox.flatMap((m) => m.events ?? []).filter((e) => e.t === 'emote').map((e) => `${e.by}:${e.e}`);
  assert.equal(seen(list[0]).length, 12);
  assert.deepEqual(seen(list[1]), seen(list[0]));
  assert.deepEqual(seen(list[2]), seen(list[0]));
  assert.ok(JSON.parse(await store.load(code)).past.length <= 16);
});

// ---------- หลายเกมในห้องเดียว ----------

test('หัวห้องเลือกเกม คนอื่นบอกว่าอยากเล่นเกมไหน เริ่มแล้วโหวตถูกล้าง', async () => {
  const { clients: [host, friend] } = await room(2);
  assert.equal(host.state.kind, 'maew');
  await friend.send({ type: 'want', game: 'dog' });
  assert.equal(host.state.members[1].want, 'dog');
  await friend.send({ type: 'pick', game: 'dog' });
  assert.match(friend.error.msg, /หัวห้อง/);
  for (const game of ['constructor', '__proto__', 'nope', 5, null]) await host.send({ type: 'pick', game });
  assert.equal(host.state.kind, 'maew');
  await host.send({ type: 'pick', game: 'dog' });
  assert.equal(friend.state.kind, 'dog');
  await host.send({ type: 'start' });
  assert.equal(host.state.members[1].want, undefined);
  assert.ok(host.state.game.top);
  host.error = null;
  await host.send({ type: 'pick', game: 'maew' });
  assert.match(host.error.msg, /เกมนี้จบก่อน/, 'เปลี่ยนเกมกลางคันไม่ได้');
  assert.equal(friend.state.kind, 'dog');
});

test('กดอยากเล่นซ้ำ = ยกเลิก เปลี่ยนใจไปเกมอื่นได้', async () => {
  const { clients: [host, friend] } = await room(2);
  await friend.send({ type: 'want', game: 'dog' });
  await friend.send({ type: 'want', game: 'maew' });
  assert.equal(host.state.members[1].want, 'maew');
  await friend.send({ type: 'want', game: 'maew' });
  assert.equal(host.state.members[1].want, undefined);
});

test('ทางลัดของเกม: สร้างห้องมาแล้วเลือกเกมไว้ให้', async () => {
  const hub = new Hub(new MemoryStore(), { onError: fail });
  for (const [game, kind] of [['dog', 'dog'], [null, 'maew'], ['toString', 'maew']]) {
    const c = new Client(hub);
    await c.send({ type: 'create', game, name: 'มิ้น', avatar: 0 });
    assert.equal(c.state.kind, kind);
  }
});

for (const kind of Object.keys(GAMES)) {
  test(`${GAMES[kind].name}: คนกับบอท 5 ตัวเล่นจนจบเอง แล้วเปลี่ยนเกมต่อในห้องเดิม`, async () => {
    const { clients: [host, friend] } = await room(2, { hubs: 2 });
    await host.send({ type: 'pick', game: kind });
    await host.send({ type: 'settings', length: 'quick', turnSecs: 15 });
    for (let i = 0; i < 5; i++) await host.send({ type: 'bot' });
    await host.send({ type: 'start' });
    for (let i = 0; i < 4000 && host.state.game.phase !== 'over'; i++) await pass(1000, 1000);
    assert.equal(host.state.game.phase, 'over');
    assert.equal(friend.state.game.winner, host.state.game.winner);
    assert.equal(host.state.members.reduce((n, m) => n + m.wins, 0), 1);
    const next = kind === 'maew' ? 'dog' : 'maew';
    await host.send({ type: 'pick', game: next });
    assert.equal(friend.state.game, null);
    assert.equal(friend.state.kind, next);
    await host.send({ type: 'start' });
    assert.ok(friend.state.game);
    assert.equal(friend.state.members.length, 7);
  });
}

test('ระวังหมาดุ: เห่ากับจับไม่กวนเวลาของคนที่กำลังเล่น และคนอื่นไม่เห็นการ์ดที่จั่ว', async () => {
  const { clients } = await room(3);
  await clients[0].send({ type: 'pick', game: 'dog' });
  await clients[0].send({ type: 'start' });
  for (let i = 0; i < 400 && !clients[0].state.game.quiet.length; i++) {
    const now = clients.find((c) => c.state.you === c.state.game.turn);
    const { hand, drew, suit, top, owed } = now.state.game;
    const card = (drew ? [drew] : hand).find((c) => GAMES.dog.canPlay(c, { top, suit, owed }));
    await now.act(card ? { a: 'play', card, suit: 'r' } : { a: drew ? 'keep' : 'draw' });
    if (now.state.game.phase === 'over') await clients[0].send({ type: 'start' });
  }
  const [{ id }] = clients[0].state.game.quiet;
  const quiet = clients.find((c) => c.state.you === id);
  const other = clients.find((c) => c !== quiet);
  const before = { ...other.state };
  await other.act({ a: 'catch', target: id });
  assert.match(other.error.msg, /ช้าไปนิด/, 'เพิ่งเหลือใบเดียว ยังจับไม่ได้');
  await pass(2000);
  const { left } = other.state;
  await other.act({ a: 'catch', target: id });
  assert.equal(quiet.state.game.hand.length, 3);
  assert.equal(other.state.game.stamp, before.game.stamp);
  assert.ok(other.state.left <= left);
  const seen = JSON.stringify(other.inbox.filter((m) => m.type === 'state').flatMap((m) => m.events).filter((e) => e.t === 'caught'));
  assert.ok(!seen.includes('cards'));
  assert.ok(JSON.stringify(quiet.inbox.at(-1).events).includes('cards'));
});

test('ห้องที่สร้างไว้ก่อนเว็บมีหลายเกม เล่นต่อได้หลังอัปเดต', () => {
  const now = 1000;
  const fresh = createRoom('12345');
  join(fresh, { name: 'มิ้น', sid: 's1' }, now);
  join(fresh, { name: 'ฟ้า', sid: 's2' }, now);
  command(fresh, fresh.hostId, { type: 'start' }, now);
  const old = JSON.parse(JSON.stringify(fresh));
  delete old.kind;
  delete old.settings.stack;
  const back = hydrate(old);
  assert.equal(back.kind, 'maew');
  assert.equal(back.settings.stack, false);
  command(back, back.game.turn, { type: 'act', a: 'draw', stamp: back.game.stamp }, now);
});
