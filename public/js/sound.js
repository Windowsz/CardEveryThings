// เสียงทั้งหมดเป็นไฟล์ใน public/sounds เล่นผ่าน Web Audio จะได้ไม่หน่วง
let ctx;
let muted = false;
try {
  muted = localStorage.getItem('maew:mute') === '1';
} catch {}

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  try {
    localStorage.setItem('maew:mute', muted ? '1' : '0');
  } catch {}
  return muted;
}

/** เบราว์เซอร์ยอมให้มีเสียงหลังผู้ใช้แตะจอครั้งแรกเท่านั้น */
export function unlock() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== 'running') ctx.resume(); // iPhone พักเสียงเองตอนสลับแอปหรือมีสายเข้า
    load();
  } catch {}
}

// เอฟเฟกต์: ตัวเลขคือมีกี่แบบ สุ่มเล่นสลับกันจะได้ไม่ซ้ำเดิมทุกครั้ง
// splash กับ safe เป็นเสียงยาวชิ้นเดียว ผสมมาให้ตรงจังหวะภาพใน style.css (น้ำสาดตอน 1.2 วิ)
export const EFFECTS = { turn: 1, chat: 1, card: 3, draw: 3, nope: 1, shake: 1, splash: 1, safe: 1, win: 1, woof: 1 };

// เสียงพูดของข้อความด่วน เรียงตาม EMOTES ใน shared/common.js มี 2 เสียง: แมวเด็กเสียงใส กับแมวหนุ่มเสียงทุ้ม
export const WORDS = ['meow', 'haha', 'later', 'safe', 'hurry', 'sorry', 'noob', 'bye', 'can', 'come', 'chill', 'doom', 'aww'];
export const VOICES = ['kitten', 'tomcat'];
const SHOUTS = ['bark']; // คำที่เกมสั่งให้พูดเอง ไม่อยู่ในปุ่มแซว

const takes = (name) => (EFFECTS[name] > 1 ? Array.from({ length: EFFECTS[name] }, (_, k) => `${name}-${k + 1}`) : [name]);
export const FILES = [...Object.keys(EFFECTS).flatMap(takes), ...VOICES.flatMap((v) => [...WORDS, ...SHOUTS].map((w) => `${v}-${w}`))];

const clips = {};
let loading = false;
function load() {
  if (loading) return;
  loading = true;
  for (const file of FILES) {
    fetch(`/sounds/${file}.mp3`)
      .then((res) => res.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((clip) => { clips[file] = clip; })
      .catch(() => {}); // โหลดไม่ได้ก็แค่เงียบ เกมเล่นต่อได้
  }
}

function start(file, rate = 1) {
  if (muted || !clips[file] || ctx.state !== 'running') return;
  const src = ctx.createBufferSource();
  src.buffer = clips[file];
  src.playbackRate.value = rate;
  src.connect(ctx.destination);
  src.start();
}

export function play(name) {
  const all = takes(name);
  start(all[Math.floor(Math.random() * all.length)]);
}

/** พูดข้อความด่วน (i = ลำดับใน EMOTES หรือชื่อคำ) แมวแต่ละตัวได้เสียงเดิมของตัวเองเสมอ คืนค่าว่าพูดนานกี่วินาที */
export function say(i, who) {
  const n = [...who].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  // ขยับสูงต่ำแค่นิดเดียว เร่งมากกว่านี้จะฟังไม่รู้เรื่อง
  const file = `${VOICES[n % VOICES.length]}-${WORDS[i] ?? i}`;
  const rate = 0.94 + (Math.floor(n / VOICES.length) % 4) * 0.04;
  start(file, rate);
  return clips[file] ? clips[file].duration / rate : 0;
}
