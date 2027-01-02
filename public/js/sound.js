// เสียงทั้งหมดเป็นไฟล์ใน public/sounds เล่นผ่าน Web Audio จะได้ไม่หน่วง
let ctx;
let muted = false;
let naming = false; // พูดชื่อการ์ดตอนมีคนใช้ไหม ปิดไว้ก่อน ใครอยากฟังค่อยเปิดในเครื่องตัวเอง
try {
  muted = localStorage.getItem('maew:mute') === '1';
  naming = localStorage.getItem('maew:names') === '1';
} catch {}

function keep(key, on) {
  try {
    localStorage.setItem(`maew:${key}`, on ? '1' : '0');
  } catch {}
}

export const isMuted = () => muted;
export function setMuted(on) {
  muted = on;
  keep('mute', on);
}
export const isNaming = () => naming;
export function setNaming(on) {
  naming = on;
  keep('names', on);
  if (on) load(NAMES);
}

/** เบราว์เซอร์ยอมให้มีเสียงหลังผู้ใช้แตะจอครั้งแรกเท่านั้น */
export function unlock() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== 'running') ctx.resume(); // iPhone พักเสียงเองตอนสลับแอปหรือมีสายเข้า
    load(FILES);
    if (naming) load(NAMES);
  } catch {}
}

// เอฟเฟกต์: ตัวเลขคือมีกี่แบบ สุ่มเล่นสลับกันจะได้ไม่ซ้ำเดิมทุกครั้ง
// splash กับ safe เป็นเสียงยาวชิ้นเดียว ผสมมาให้ตรงจังหวะภาพใน style.css (น้ำสาดตอน 1.2 วิ)
export const EFFECTS = { turn: 1, chat: 1, card: 3, draw: 3, nope: 1, shake: 1, splash: 1, safe: 1, win: 1, woof: 1 };

// เสียงพูดของข้อความด่วน เรียงตาม EMOTES ใน shared/common.js มี 2 เสียง: แมวเด็กเสียงใส กับแมวหนุ่มเสียงทุ้ม
export const WORDS = ['meow', 'haha', 'later', 'safe', 'hurry', 'sorry', 'noob', 'bye', 'can', 'come', 'chill', 'doom', 'aww', 'legit', 'dare', 'thanks'];
export const VOICES = ['kitten', 'tomcat'];
const SHOUTS = ['bark']; // คำที่เกมสั่งให้พูดเอง ไม่อยู่ในปุ่มแซว

const takes = (name) => (EFFECTS[name] > 1 ? Array.from({ length: EFFECTS[name] }, (_, k) => `${name}-${k + 1}`) : [name]);
export const FILES = [...Object.keys(EFFECTS).flatMap(takes), ...VOICES.flatMap((v) => [...WORDS, ...SHOUTS].map((w) => `${v}-${w}`))];

// ชื่อการ์ดที่แมวพูดตอนใช้ แยกไว้ต่างหาก เครื่องที่ไม่ได้เปิดจะได้ไม่ต้องโหลด
// ห้ามใส่ซุกขัน (stash): ใบนี้ต้องเงียบสนิท เพื่อนที่นั่งข้างๆ จะได้ไม่รู้ว่าใครซุก
export const CALLS = [
  'escape', 'ignore', 'pass', 'point', 'sleep', 'reverse', 'dryer', 'orange', 'laser', 'bullseye', 'zoom', 'parcel', 'peek', 'arrange',
  'bottom', 'scratch', 'beg', 'sneak', 'trade', 'pair', 'triple', 'five', // แมวไม่อาบน้ำ
  'skip', 'turn', 'two', 'sniff', 'pack', // ระวังหมาดุ
];
export const NAMES = VOICES.flatMap((v) => CALLS.map((c) => `${v}-${c}`));

const clips = {};
const asked = {};
function load(files) {
  for (const file of files) {
    asked[file] ??= fetch(`/sounds/${file}.mp3`)
      .then((res) => res.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((clip) => { clips[file] = clip; })
      .catch(() => {}); // โหลดไม่ได้ก็แค่เงียบ เกมเล่นต่อได้
  }
}

function start(file, rate = 1, wait = 0) {
  if (muted || !clips[file] || ctx.state !== 'running') return null;
  const src = ctx.createBufferSource();
  const level = ctx.createGain();
  src.buffer = clips[file];
  src.playbackRate.value = rate;
  src.connect(level).connect(ctx.destination);
  src.start(ctx.currentTime + wait);
  return { src, level: level.gain };
}

// ตอนแมวพูดชื่อการ์ด เอฟเฟกต์ที่ดังพร้อมกันเบาลง ไม่งั้นกลบเสียงพูด
const SOFT = 0.25;
const ringing = new Set();
let talking = 0; // แมวพูดชื่อการ์ดถึงเวลาไหน (นาฬิกาของ ctx)
const soften = (level) => level.setTargetAtTime(SOFT, ctx.currentTime, 0.03);

export function play(name) {
  const all = takes(name);
  const on = start(all[Math.floor(Math.random() * all.length)]);
  if (!on) return;
  if (ctx.currentTime < talking) soften(on.level);
  ringing.add(on.level);
  on.src.onended = () => ringing.delete(on.level);
}

/** แมวแต่ละตัวได้เสียงเดิมของตัวเองเสมอ ขยับสูงต่ำแค่นิดเดียว เร่งมากกว่านี้จะฟังไม่รู้เรื่อง */
function voice(who) {
  const n = [...who].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  return { cat: VOICES[n % VOICES.length], rate: 0.94 + (Math.floor(n / VOICES.length) % 4) * 0.04 };
}

/** พูดข้อความด่วน (i = ลำดับใน EMOTES หรือชื่อคำ) คืนค่าว่าพูดนานกี่วินาที */
export function say(i, who) {
  const { cat, rate } = voice(who);
  const file = `${cat}-${WORDS[i] ?? i}`;
  start(file, rate);
  return clips[file] ? clips[file].duration / rate : 0;
}

/** พูดชื่อการ์ดที่เพิ่งใช้ เฉพาะเครื่องที่เปิดไว้ การ์ดที่ไม่มีใน CALLS จะเงียบ เน็ตช้าโหลดไม่ทันก็ข้ามไปเลย ไม่พูดไล่หลัง */
export function call(card, who) {
  const { cat, rate } = voice(who);
  const file = `${cat}-${card}`;
  const t = performance.now();
  if (!naming || !CALLS.includes(card)) return;
  asked[file]?.then(() => {
    if (performance.now() - t > 1500 || !start(file, rate, 0.12)) return;
    talking = ctx.currentTime + 0.12 + clips[file].duration / rate;
    ringing.forEach(soften);
  });
}
