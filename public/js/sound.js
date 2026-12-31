// เสียงเอฟเฟกต์สังเคราะห์ด้วย Web Audio ส่วนเสียงพูดเป็นไฟล์ใน public/sounds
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
    if (ctx.state === 'suspended') ctx.resume();
    loadWords();
  } catch {}
}

// เสียงพูดของข้อความด่วน เรียงตาม EMOTES ใน cards.js มี 2 เสียง: แมวเด็กเสียงใส กับแมวหนุ่มเสียงทุ้ม
export const WORDS = ['meow', 'haha', 'later', 'safe', 'hurry', 'sorry'];
export const VOICES = ['kitten', 'tomcat'];
const clips = {};
let loading = false;
function loadWords() {
  if (loading) return;
  loading = true;
  for (const file of VOICES.flatMap((v) => WORDS.map((w) => `${v}-${w}`))) {
    fetch(`sounds/${file}.mp3`)
      .then((res) => res.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((clip) => { clips[file] = clip; })
      .catch(() => {}); // โหลดไม่ได้ก็ร้องเหมียวแทน
  }
}

/** พูดข้อความด่วน แมวแต่ละตัวได้เสียงเดิมของตัวเองเสมอ */
export function say(i, who) {
  if (muted || !ctx || ctx.state !== 'running') return;
  const n = [...who].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const clip = clips[`${VOICES[n % VOICES.length]}-${WORDS[i]}`];
  if (!clip) return play('meow');
  const src = ctx.createBufferSource();
  src.buffer = clip;
  // ขยับสูงต่ำแค่นิดเดียว เร่งมากกว่านี้จะฟังไม่รู้เรื่อง
  src.playbackRate.value = 0.94 + (Math.floor(n / VOICES.length) % 4) * 0.04;
  src.connect(ctx.destination);
  src.start();
}

function tone(freq, at, len, { type = 'triangle', gain = 0.14, to = freq } = {}) {
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + len);
  vol.gain.setValueAtTime(0.0001, t);
  vol.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  vol.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(vol).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + len + 0.02);
}

function noise(at, len, from, to) {
  const t = ctx.currentTime + at;
  const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const vol = ctx.createGain();
  src.buffer = buf;
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + len);
  vol.gain.value = 0.35;
  src.connect(filter).connect(vol).connect(ctx.destination);
  src.start(t);
}

const SOUNDS = {
  turn: () => [tone(660, 0, 0.14), tone(880, 0.13, 0.22), tone(1175, 0.3, 0.26)],
  chat: () => tone(980, 0, 0.09, { gain: 0.07, to: 1240 }),
  card: () => tone(420, 0, 0.09, { to: 620 }),
  draw: () => noise(0, 0.12, 1800, 900),
  nope: () => tone(320, 0, 0.28, { type: 'sawtooth', gain: 0.09, to: 120 }),
  alarm: () => [tone(520, 0, 0.16, { type: 'square', gain: 0.06 }), tone(520, 0.24, 0.16, { type: 'square', gain: 0.06 })],
  splash: () => [noise(1.2, 0.9, 2600, 300), tone(300, 1.25, 0.5, { to: 70, gain: 0.2 })],
  safe: () => [tone(520, 1.2, 0.1), tone(780, 1.3, 0.1), tone(1040, 1.4, 0.24)],
  shake: () => [0, 0.14, 0.28].map((at) => noise(at, 0.13, 2400, 700)),
  meow: () => [tone(620, 0, 0.12, { to: 940 }), tone(940, 0.12, 0.3, { to: 480 })],
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.3)),
};

export function play(name) {
  if (muted || !ctx || ctx.state !== 'running') return;
  SOUNDS[name]();
}
