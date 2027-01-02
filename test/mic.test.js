import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clean, Ear, find, sentences } from '../public/mic/listen.js';

const r = (transcript, isFinal = true, confidence = 0.9) => Object.assign([{ transcript, confidence }], { isFinal });

test('จับคำได้แม้มีช่องว่างหรือเครื่องหมายคั่น และบอกตำแหน่งในข้อความเดิมถูก', () => {
  const cut = (text, word) => find(text, word).map(([a, b]) => clean(text).slice(a, b));
  assert.deepEqual(cut('เมื่อเช้ากินกาแฟไปสองแก้ว', 'กาแฟ'), ['กาแฟ']);
  assert.deepEqual(cut('กา แฟ กับ กา-แฟ', 'กาแฟ'), ['กา แฟ', 'กา-แฟ']);
  assert.deepEqual(cut('ไป 7-ELEVEN กัน', 'eleven'), ['ELEVEN']);
  assert.deepEqual(cut('น้\u0e4dาแข็งไหม', 'น้ำแข็ง'), ['น้ำแข็ง'], 'สระอำสองแบบ');
  assert.deepEqual(cut('กินชา', 'กาแฟ'), []);
  assert.deepEqual(find('อะไรก็ได้', ' - '), [], 'คำว่างไม่จับอะไรเลย');
});

test('แอนดรอยด์ส่งประโยคเดิมที่ยาวขึ้นมาซ้ำ นับครั้งเดียว', () => {
  const list = [r('กิน', true, 0), r('กินกาแฟ', true, 0), r('กินกาแฟไหม', true, 0.9), r('กินกาแฟไหม', true, 0.8)];
  assert.deepEqual(sentences(list).map((l) => l.text), ['กินกาแฟไหม', 'กินกาแฟไหม'], 'พูดซ้ำจริงสองรอบยังนับสอง');
});

test('คำที่ยังเดาไม่จบมาเป็นท่อน ต่อกันเป็นประโยคเดียว', () => {
  assert.deepEqual(sentences([r('สวัสดี'), r('กินกา', false, 0), r('แฟไหม', false, 0)]), [
    { text: 'สวัสดี', final: true },
    { text: 'กินกาแฟไหม', final: false },
  ]);
});

/** ตัวแปลงเสียงปลอม สั่งให้เกิดอะไรก็ได้ พร้อมนาฬิกาที่เดินเอง */
function rig(word = 'กาแฟ') {
  const s = { recs: [], t: 0, jobs: [], flashes: 0 };
  class Recognizer {
    constructor() { s.recs.push(this); }
    start() { this.begun = true; }
    abort() { this.aborted = true; }
  }
  s.ear = new Ear({
    Recognizer, word, now: () => s.t, onChange: (hit) => hit && s.flashes++,
    later: (fn, ms) => s.jobs.push({ fn, at: s.t + ms }), drop: () => (s.jobs = []),
  });
  s.rec = () => s.recs.at(-1);
  s.run = (ms) => {
    s.t += ms;
    const due = s.jobs.filter((j) => j.at <= s.t);
    s.jobs = s.jobs.filter((j) => j.at > s.t);
    for (const j of due) j.fn();
  };
  s.hear = (...results) => s.rec().onresult({ results });
  return s;
}

test('ฟังต่อเองเมื่อหลุด นับเวลาที่ฟังกับเวลาที่หลุดแยกกัน และไม่ลืมของเดิม', () => {
  const s = rig();
  s.ear.start();
  s.rec().onstart();
  s.t = 5000;
  s.hear(r('กินกาแฟ'));
  s.rec().onend();
  s.run(100);
  s.t += 400;
  s.rec().onstart();
  s.t += 2000;
  s.hear(r('กาแฟอีกแล้ว'));
  assert.equal(s.recs.length, 2);
  assert.equal(s.ear.hits, 2);
  assert.equal(s.ear.time, 7000);
  assert.deepEqual([s.ear.restarts, s.ear.deaf], [1, { total: 500, longest: 500 }]);
  s.recs[0].onresult({ results: [r('กาแฟ กาแฟ')] });
  assert.equal(s.ear.hits, 2, 'ผลที่เพิ่งมาถึงจากช่วงเก่า ไม่นับ');
});

test('โดนครั้งเดียวต่อการพูดหนึ่งครั้ง และรู้ว่าเครื่องเปลี่ยนใจ', () => {
  const s = rig();
  s.ear.start();
  s.rec().onstart();
  s.hear(r('กินกาแฟ', false, 0));
  s.hear(r('กินกาแฟไหม', false, 0));
  s.hear(r('กินกาแฟไหม'));
  assert.deepEqual([s.ear.hits, s.flashes, s.ear.lost], [1, 1, 0]);
  s.hear(r('กินกาแฟไหม'), r('กาแฟ', false, 0));
  s.hear(r('กินกาแฟไหม'), r('การแพทย์'));
  assert.deepEqual([s.ear.hits, s.flashes, s.ear.lost], [1, 2, 1]);
});

test('กดหยุดแล้วไม่ฟังต่อ แม้ตัวแปลงเสียงเพิ่งเริ่มหรือเพิ่งจบ', () => {
  const s = rig();
  s.ear.start();
  s.ear.stop();
  s.rec().onstart();
  s.rec().onend();
  s.run(9000);
  assert.equal(s.recs.length, 1);
  assert.ok(s.rec().aborted);
  assert.equal(s.ear.hearing, false);
});

test('ไม่อนุญาตไมค์ หรือหลุดทันทีทุกครั้ง หยุดแล้วบอกเหตุผล ไม่วนไม่จบ', () => {
  const no = rig();
  no.ear.start();
  no.rec().onerror({ error: 'not-allowed' });
  no.rec().onend();
  assert.equal(no.ear.on, false);
  assert.match(no.ear.problem, /อนุญาต/);

  const s = rig();
  s.ear.start();
  for (let i = 0; i < 20 && s.ear.on; i++) {
    s.rec().onend();
    s.run(5000);
  }
  assert.equal(s.ear.on, false);
  assert.match(s.ear.problem, /หลุดทันที/);
  assert.equal(s.recs.length, 6);
});

test('เงียบหรือเน็ตสะดุดกลางทางไม่ใช่เหตุให้หยุด', () => {
  const s = rig();
  s.ear.start();
  s.rec().onstart();
  s.t = 8000;
  for (const error of ['no-speech', 'network']) s.rec().onerror({ error });
  s.rec().onend();
  s.run(100);
  assert.equal(s.ear.on, true);
  assert.equal(s.recs.length, 2);
  assert.deepEqual(s.ear.errors, { network: 1 });
});

test('พับจอไว้ไม่นับว่าหลุด เปิดกลับมาแล้วฟังต่อ', () => {
  const s = rig();
  s.ear.start();
  s.rec().onstart();
  s.t = 3000;
  s.ear.hide(true);
  s.rec().onend();
  s.run(60000);
  assert.equal(s.recs.length, 1);
  s.ear.hide(false);
  s.rec().onstart();
  assert.deepEqual([s.recs.length, s.ear.restarts, s.ear.time], [2, 0, 3000]);
});
