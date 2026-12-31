// หน้าเว็บที่เปิดค้างไว้ รู้เองว่ามีเวอร์ชันใหม่ แล้วโหลดใหม่ตอนที่ไม่กวนการเล่น
const EVERY = 60_000;
let mine = null; // เวอร์ชันของหน้านี้
let stale = false;

async function latest() {
  try {
    const res = await fetch('/api/ws', { cache: 'no-store' });
    return (await res.json()).build ?? null;
  } catch {
    return null; // เน็ตสะดุด เดี๋ยวเช็กรอบหน้า
  }
}

async function check() {
  if (stale || document.visibilityState !== 'visible') return;
  const build = await latest();
  if (!build) return;
  mine ??= build;
  stale = build !== mine;
}

export const isStale = () => stale;

/** onStale ถูกเรียกเมื่อรู้ว่ามีของใหม่ และเรียกซ้ำเรื่อยๆ จนกว่าหน้าจะโหลดใหม่ */
export function watchUpdates(onStale) {
  const look = async () => {
    await check();
    if (stale) onStale();
  };
  look();
  setInterval(look, EVERY);
  document.addEventListener('visibilitychange', look);
}
