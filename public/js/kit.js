// ของกลางฝั่งหน้าจอที่ทุกเกมหยิบไปใช้: สถานะล่าสุด ปุ่ม หน้าต่างซ้อน เอฟเฟกต์
// S, net, sheet, deadline อ่านได้จากทุกไฟล์ แต่เปลี่ยนค่าได้เฉพาะในไฟล์นี้
import { LocalNet } from './net.js';

export const $ = (s) => document.querySelector(s);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- จำค่าไว้ในเครื่อง ----------

export function read(store, key) {
  try {
    return JSON.parse(globalThis[store].getItem(`maew:${key}`));
  } catch {
    return null;
  }
}
export function write(store, key, value) {
  try {
    if (value === null) globalThis[store].removeItem(`maew:${key}`);
    else globalThis[store].setItem(`maew:${key}`, JSON.stringify(value));
  } catch {}
}

// ---------- สถานะ ----------

export let S = null; // สถานะล่าสุดจากเซิร์ฟเวอร์
export let net = null;
export let deadline = 0;
/** app.js ใส่ให้ตอนเริ่ม: วาดหน้าจอปัจจุบันใหม่ */
export const core = { render() {} };

export function setState(next) {
  S = next;
  if (S) deadline = performance.now() + S.left;
}
export const setNet = (next) => {
  net = next;
};

export const me = () => S.game?.players.find((p) => p.id === S.you);
export const who = (id) => S.roster[id] ?? S.members.find((m) => m.id === id) ?? { name: 'แมวลึกลับ', avatar: 0 };
export const nameOf = (id) => (id === S.you ? 'คุณ' : who(id).name);
// ใช้เป็นประธานของประโยค: "คุณจั่ว" เขียนติดกัน แต่ "มิ้น จั่ว" ต้องเว้นวรรค
export const subject = (id) => (id === S.you ? 'คุณ' : `${nameOf(id)} `);
// เว้นวรรคให้ชื่อคน แต่คำว่า "คุณ" เขียนติดกันได้
export const sp = (id) => (id === S.you ? 'คุณ' : ` ${nameOf(id)} `);
export const isHost = () => S.host === S.you;
export const isLocal = () => net instanceof LocalNet;
/** สั่งเกม stamp บอกว่าตอนกดเห็นเกมอยู่ถึงไหน เซิร์ฟเวอร์จะได้ไม่เอาการกดที่ช้าไปแล้ว */
export const act = (msg) => net.send({ type: 'act', stamp: S.game.stamp, ...msg });

// ---------- วาดหน้าจอ ----------

/** วาดใหม่เฉพาะส่วนที่เปลี่ยนจริง และคืนโฟกัสคีย์บอร์ดให้ปุ่มเดิม */
const drawn = new WeakMap();
export function patch(el, html) {
  if (!el || drawn.get(el) === html) return;
  const key = el.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  el.innerHTML = html;
  drawn.set(el, html);
  if (key) el.querySelector(`[data-k="${key}"]`)?.focus({ preventScroll: true });
}

export const btn = (action, label, { arg = '', cls = '', off = false } = {}) =>
  `<button type="button" class="btn ${cls}" data-do="${action}" data-arg="${esc(arg)}" data-k="${action}${esc(arg)}" ${off ? 'disabled' : ''}>${label}</button>`;

export const closeX = (action) => `<button type="button" class="closex" data-do="${action}" data-k="x" aria-label="ปิด">×</button>`;
export const tool = (action, label) => `<button type="button" class="tool" data-do="${action}" data-k="${action}">${label}</button>`;

export const fuse = (left, total) => `<i style="--from:${left / total};animation-duration:${Math.round(left)}ms"></i>`;
/** แถบเวลาในหน้าต่างซ้อน */
export const taskClock = () => `<div class="fuse">${fuse(Math.max(0, deadline - performance.now()), S.total)}</div>`;

let toastTimer;
export function toast(text) {
  $('#toast').textContent = text;
  $('#toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 3200);
}

// ---------- หน้าต่างซ้อน ----------

export let sheet = null; // { phase } = ปิดเองเมื่อพ้นช่วงนั้นของเทิร์นเรา, { screen } = ปิดเองเมื่อเปลี่ยนหน้า, { onClose }
let lastFocus = null;
export function openSheet(html, opts = {}) {
  if (!sheet) lastFocus = document.activeElement?.dataset?.k;
  sheet = opts;
  $('#sheet').innerHTML = `<div class="backdrop" data-do="close"></div><div class="sheet ${opts.chat ? 'chat' : ''}" role="dialog" aria-modal="true" tabindex="-1">${closeX('close')}${html}</div>`;
  $('#fx .flash')?.remove();
  $('#sheet .sheet').focus();
}
export function closeSheet() {
  if (!sheet) return;
  const { onClose } = sheet;
  sheet = null;
  $('#sheet').textContent = '';
  onClose?.();
  if (lastFocus) document.querySelector(`[data-k="${lastFocus}"]`)?.focus({ preventScroll: true });
}

// ---------- เอฟเฟกต์ ----------

export function fx(html, ms) {
  const el = document.createElement('div');
  el.innerHTML = html;
  const node = el.firstElementChild;
  $('#fx').append(node);
  setTimeout(() => node.remove(), ms);
  return node;
}

/** โชว์การ์ดที่เพิ่งได้กลางจอ */
export function flashCard(html, caption, ms = 1500) {
  $('#fx .flash')?.remove();
  fx(`<div class="flash"><p>${esc(caption)}</p>${html}</div>`, ms);
}

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const middle = (el) => {
  const r = el?.getBoundingClientRect();
  return r && [r.left + r.width / 2, r.top + r.height / 2];
};
export const seatAt = (id) => middle($(`#cats [data-id="${id}"] .ring`));
/** ฉากเต็มจอพร้อมข้อความ */
export const skit = (art, title, ms, cls = '') => fx(`<div class="skit ${cls}" style="animation-duration:${ms}ms">${art}<h2>${esc(title)}</h2></div>`, ms);
/** ภาพกลางโต๊ะ ขนาดพอดีที่ว่างในวง ไม่ล้นไปทับแมว */
export function prop(id, ms) {
  const { left, top, width, height } = $('.center').getBoundingClientRect();
  const size = Math.min(150, width * 0.9, height);
  fx(`<svg class="prop ${id}" aria-hidden="true" style="left:${left + width / 2 - size / 2}px;top:${top + height / 2 - size / 2}px;width:${size}px;height:${size}px"><use href="#${id}"/></svg>`, ms);
}

/** การ์ดใบเล็กบินจากจุดหนึ่งไปอีกจุด */
export function fly(from, to, delay, ms = 620) {
  if (!from || !to || still()) return;
  const at = ([x, y], size) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${size})`;
  fx('<i class="mini"></i>', delay + ms).animate([
    { transform: at(from, 0.4), opacity: 0 }, { transform: at(from, 1), opacity: 1, offset: 0.15 },
    { transform: at(to, 1), opacity: 1, offset: 0.85 }, { transform: at(to, 0.4), opacity: 0 },
  ], { duration: ms, delay, easing: 'ease-in-out', fill: 'both' });
}

/** at = วางต่ำลงมาแค่ไหนของที่นั่ง 0 คือหัวแมว 1 คือใต้ชื่อ */
export function bubble(id, text, cls = '', ms = cls ? 4200 : 2400, at = 0.42) {
  const spot = document.querySelector(`[data-id="${id}"]`)?.getBoundingClientRect();
  if (!spot) return;
  const node = fx(`<div class="bubble ${cls}" style="--ms:${ms}ms">${esc(text)}</div>`, ms);
  const x = Math.min(innerWidth - node.offsetWidth - 8, Math.max(8, spot.left + spot.width / 2 - node.offsetWidth / 2));
  node.style.left = `${x}px`;
  // แมวแถวล่างสุดไม่มีที่ข้างใต้: ฟองที่ตั้งใจหลบหน้าให้ไปอยู่เหนือหัวแทน นอกนั้นลอยขึ้นแค่พอไม่ล้นจอ
  const top = spot.top + spot.height * at;
  const low = innerHeight - node.offsetHeight - 12;
  node.style.top = `${top <= low ? top : at > 0.5 ? spot.top - node.offsetHeight : low}px`;
}
