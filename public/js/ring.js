// จัดที่นั่งเป็นวงรอบโต๊ะ ให้แมวตัวใหญ่ที่สุดเท่าที่ไม่ทับกันและไม่บังกองการ์ดกลางโต๊ะ
const CENTER = { w: 178, h: 138 }; // ขนาดเล็กสุดของกลางโต๊ะที่ยังอ่านออก
const CORNER = { w: 52, h: 38 }; // ที่ของปุ่มแซวมุมขวาล่าง (.shout ใน style.css)
const TIGHT = { w: 50, h: 32 }; // คนแน่นโต๊ะจนแมวจะเล็กกว่า READABLE ยอมให้ชิดปุ่มอีกนิด
const READABLE = 36;
const SMALLEST = 34;
const SHAPES = [2, 2.5, 3.2, 4.5]; // 2 = วงรีกลมๆ ยิ่งมากยิ่งเข้ามุมจอ ใช้ตอนคนเยอะบนจอเล็ก
const STEPS = 480;

/** เส้นขอบโต๊ะ เริ่มจากล่างสุดวนตามเข็มนาฬิกา */
function outline(shape, rx, ry) {
  const bend = (v) => Math.sign(v) * Math.abs(v) ** (2 / shape);
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = Math.PI / 2 + (i / STEPS) * 2 * Math.PI;
    return { x: rx * bend(Math.cos(t)), y: ry * bend(Math.sin(t)) };
  });
}

/** n จุดบนเส้นขอบ ห่างเท่ากันตามความยาวเส้น */
function around(n, line) {
  const walked = [0];
  for (let i = 1; i <= STEPS; i++) walked.push(walked[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y));
  const spots = [];
  for (let k = 0, i = 0; k < n; k++) {
    while (walked[i] < (walked[STEPS] * k) / n) i++;
    const a = line[(i + STEPS - 4) % STEPS];
    const b = line[(i + 4) % STEPS];
    spots.push({ ...line[i], turn: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI });
  }
  return spots;
}

function fit(n, width, height, shape, biggest, corner) {
  for (let size = biggest; ; size -= 2) {
    const w = Math.max(60, size + 18);
    const h = size + 24;
    const line = outline(shape, Math.max(0, (width - w) / 2), Math.max(0, (height - h) / 2));
    const spots = around(n, line);
    // ที่นั่งที่ล้ำมุมล่างให้ขยับหลบ ทำทั้งสองข้างโต๊ะจะได้ไม่เบี้ยว
    for (const s of spots) {
      const dx = Math.abs(s.x) + w / 2 - (width / 2 - corner.w);
      const dy = s.y + h / 2 - (height / 2 - corner.h);
      if (dx <= 0 || dy <= 0) continue;
      if (dx < dy) s.x -= Math.sign(s.x) * dx;
      else s.y -= dy;
    }
    const apart = spots.every((a, i) => spots.every((b, j) => i >= j || ((a.x - b.x) / w) ** 2 + ((a.y - b.y) / h) ** 2 >= 0.92));
    // ขยายกลางโต๊ะเท่าที่ไม่ชนที่นั่งไหนเลย
    const room = Math.min(...spots.map((s) => Math.max((2 * Math.abs(s.x) - w) / CENTER.w, (2 * Math.abs(s.y) - h) / CENTER.h)));
    if ((apart && room >= 1) || size <= SMALLEST) {
      // กองการ์ดอยู่ในเส้นขอบโต๊ะ เส้นจะได้ไม่ลากผ่านการ์ด (โต๊ะแน่นจริงๆ ยอมให้เลยได้ ดีกว่าเล็กจนอ่านไม่ออก)
      const inside = Math.min(...line.map((q) => Math.max((2 * Math.abs(q.x)) / CENTER.w, (2 * Math.abs(q.y)) / CENTER.h)));
      const scale = Math.max(0.8, Math.min(room, 2.1, Math.max(1, inside)));
      return { size, w, h, line, spots, center: { w: Math.floor(CENTER.w * scale), h: Math.floor(CENTER.h * scale) } };
    }
  }
}

/** ป้ายจำนวนการ์ดติดหูแมวข้างไหน: ด้านนอกโต๊ะไว้ก่อน ถ้าไปทับชื่อของแมวข้างๆ ก็ย้ายมาด้านใน */
function badgeSides({ spots, size, w, h }) {
  const covered = (s, dir) => spots.reduce((sum, o) => {
    if (o === s) return sum;
    const near = s.x + dir * size * 0.24;
    const [l, r] = dir < 0 ? [near - 27, near] : [near, near + 27];
    const x = Math.min(r, o.x + w / 2) - Math.max(l, o.x - w / 2);
    const y = Math.min(s.y - h / 2 + 20, o.y + h / 2) - Math.max(s.y - h / 2 - 3, o.y + h / 2 - 20);
    return sum + Math.max(0, x) * Math.max(0, y);
  }, 0);
  for (const s of spots) {
    const out = s.x < -5 ? -1 : 1;
    s.badge = covered(s, -out) < covered(s, out) ? -out : out;
  }
}

/** พิกัดวัดจากกลางโต๊ะ: size = ขนาดหน้าแมว, w/h = ขนาดที่นั่งรวมชื่อ, center = ที่ว่างกลางโต๊ะ, line = ขอบโต๊ะ, badge = ป้ายอยู่ซ้าย (-1) หรือขวา (1) */
export function seatRing(n, width, height, corner = CORNER) {
  const biggest = Math.max(SMALLEST, Math.min(92, Math.floor(Math.min(width, height) * 0.2)));
  let best = null;
  for (const shape of SHAPES) {
    const ring = fit(n, width, height, shape, biggest, corner);
    // เลือกโต๊ะกลมไว้ก่อน เว้นแต่โต๊ะเหลี่ยมมนทำให้แมวใหญ่ขึ้นชัดเจน
    if (!best || ring.size > best.size + 5) best = ring;
  }
  if (best.size < READABLE && corner === CORNER) return seatRing(n, width, height, TIGHT);
  badgeSides(best);
  return best;
}
