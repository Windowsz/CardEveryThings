// หน้าลองไมค์ของเกมคำห้ามพูด ทุกอย่างอยู่ในเครื่องนี้ ไม่ส่งอะไรเข้าเซิร์ฟเวอร์ของเรา
import { clean, Ear, find } from './listen.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const Recognizer = window.SpeechRecognition ?? window.webkitSpeechRecognition;
const sec = (ms) => (ms / 1000).toFixed(1);
const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

let ear = null;
let hitUntil = 0;
let lock = null;
let askedAt = -Infinity;

function device() {
  const ua = navigator.userAgent;
  const pick = (re) => ua.match(re)?.[1]?.replaceAll('_', '.');
  const os = /Android/.test(ua) ? `Android ${pick(/Android ([\d.]+)/) ?? ''}`
    : /iPhone|iPad/.test(ua) ? `iOS ${pick(/OS ([\d_]+)/) ?? ''}`
    : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? (navigator.maxTouchPoints > 1 ? 'iPad' : 'Mac') : 'อื่นๆ';
  const app = [['LINE', /Line\/([\d.]+)/], ['Facebook', /FBAV\/([\d.]+)/], ['Edge', /Edg\w*\/([\d]+)/], ['Samsung Internet', /SamsungBrowser\/([\d.]+)/],
    ['Opera', /OPR\/([\d]+)/], ['Firefox', /(?:Firefox|FxiOS)\/([\d]+)/], ['Chrome', /(?:Chrome|CriOS)\/([\d]+)/], ['Safari', /Version\/([\d.]+)/]].find(([, re]) => re.test(ua));
  return `${os.trim()}, ${app ? `${app[0]} ${pick(app[1])}` : 'เบราว์เซอร์อื่น'}`;
}

const marked = (raw) => {
  const text = clean(raw);
  let at = 0;
  let html = '';
  for (const [from, to] of find(text, ear.word)) {
    html += `${esc(text.slice(at, from))}<mark>${esc(text.slice(from, to))}</mark>`;
    at = to;
  }
  return html + esc(text.slice(at));
};

const facts = () => [
  ['เครื่อง', device()],
  ['คำ', ear.word],
  ['โดน', `${ear.hits} ครั้ง`],
  ...(ear.lost ? [['ได้ยินแวบเดียวแล้วเปลี่ยน', `${ear.lost} ครั้ง`]] : []),
  ['ฟังไปแล้ว', `${clock(ear.time)} นาที`],
  ['หลุดแล้วต่อใหม่', `${ear.restarts} ครั้ง`],
  ...(ear.restarts ? [['ช่วงที่ไม่ได้ฟัง', `รวม ${sec(ear.deaf.total)} วิ นานสุด ${sec(ear.deaf.longest)} วิ`]] : []),
  ...(ear.problem ? [['ติดปัญหา', ear.problem]] : []),
  ...(Object.keys(ear.errors).length ? [['รหัส', Object.entries(ear.errors).map(([k, n]) => `${k} ${n}`).join(', ')]] : []),
];

function state() {
  if (!Recognizer) return ['เบราว์เซอร์นี้ฟังเสียงไม่ได้', 'ลองคัดลอกลิงก์ไปเปิดใน Chrome หรือ Safari'];
  if (!ear) return ['ยังไม่ได้เริ่ม', 'กดเริ่มฟัง แล้วอนุญาตให้ใช้ไมค์'];
  const last = ear.all.at(-1);
  const text = last ? marked(last.text) : '';
  if (ear.problem) return ['หยุดแล้ว', esc(ear.problem)];
  if (!ear.on) return ['หยุดแล้ว', text];
  if (performance.now() < hitUntil) return ['โดน!', text];
  if (!ear.started) return ['รออนุญาตไมค์', 'ถ้าไม่มีอะไรเด้งขึ้นมา ดูว่าเบราว์เซอร์บล็อกไมค์ไว้ไหม'];
  if (!last && ear.time > 12000) return ['กำลังฟัง', 'ยังไม่ได้ยินอะไรเลย ลองพูดดังขึ้น หรือปิดแอปอื่นที่ใช้ไมค์'];
  return [ear.hearing ? 'กำลังฟัง' : 'หลุด กำลังต่อใหม่', text || 'พูดได้เลย'];
}

function draw() {
  const [title, text] = state();
  $('#state').textContent = title;
  $('#now').innerHTML = `<span>${text}</span>`;
  $('#live').classList.toggle('hit', title === 'โดน!');
  $('#go').textContent = ear?.on ? 'หยุด' : ear ? 'เริ่มใหม่' : 'เริ่มฟัง';
  $('#go').disabled = !Recognizer;
  $('#word').disabled = Boolean(ear?.on);
  for (const b of document.querySelectorAll('[data-word]')) b.textContent = clean($('#word').value).trim() || 'ที่ตั้งไว้';
  $('#result').hidden = !ear;
  if (!ear) return;
  $('#stats').innerHTML = facts().map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
  $('#lines').innerHTML = ear.all.slice(-40).reverse().map((l) => `<li>${marked(l.text)}</li>`).join('') || '<li>ยังไม่มี</li>';
}

async function awake(on) {
  try {
    if (on) lock = await navigator.wakeLock?.request('screen');
    else await lock?.release();
  } catch {
    // จออาจดับเองได้ ไม่เป็นไร
  }
}

$('#form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (performance.now() - askedAt < 400) return; // กดรัวสองที จะเริ่มแล้วหยุดทันที
  askedAt = performance.now();
  $('#copied').textContent = 'ผลมีข้อความที่เครื่องได้ยินติดไปด้วย';
  if (ear?.on) {
    ear.stop();
    awake(false);
    return;
  }
  const word = clean($('#word').value).trim();
  if (!find(word, word).length) return $('#word').focus();
  $('#word').blur();
  hitUntil = 0;
  ear = new Ear({
    Recognizer, word,
    onChange(hit) {
      if (hit) {
        hitUntil = performance.now() + 1800;
        setTimeout(draw, 1850);
      }
      draw();
    },
  });
  ear.start();
  awake(true);
  draw();
});

$('#word').addEventListener('input', draw);

$('#copy').addEventListener('click', async () => {
  const text = ['ลองไมค์ CardEveryThings', ...facts().map(([k, v]) => `${k}: ${v}`), 'ได้ยินว่า:', ...ear.all.slice(-40).map((l) => `- ${l.text}`)].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    $('#copied').textContent = 'คัดลอกแล้ว วางส่งในแชทได้เลย';
  } catch {
    $('#copied').textContent = 'คัดลอกไม่ได้ แคปหน้าจอส่งมาแทนได้เลย';
  }
});

document.addEventListener('visibilitychange', () => {
  const away = document.visibilityState === 'hidden';
  ear?.hide(away);
  if (!away && ear?.on) awake(true);
});
setInterval(() => ear?.on && draw(), 1000);
draw();
