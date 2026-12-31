// จัดที่นั่งเป็นวงรอบโต๊ะ ให้แมวตัวใหญ่ที่สุดเท่าที่ไม่ทับกันและไม่บังกองการ์ดกลางโต๊ะ
const CENTER = { w: 178, h: 138 }; // ขนาดเล็กสุดของกลางโต๊ะที่ยังอ่านออก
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

function fit(n, width, height, shape, biggest) {
  for (let size = biggest; ; size -= 2) {
    const w = Math.max(60, size + 18);
    const h = size + 24;
    const line = outline(shape, Math.max(0, (width - w) / 2), Math.max(0, (height - h) / 2));
    const spots = around(n, line);
    const apart = spots.every((a, i) => spots.every((b, j) => i >= j || ((a.x - b.x) / w) ** 2 + ((a.y - b.y) / h) ** 2 >= 0.92));
    // ขยายกลางโต๊ะเท่าที่ไม่ชนที่นั่งไหนเลย
    const room = Math.min(...spots.map((s) => Math.max((2 * Math.abs(s.x) - w) / CENTER.w, (2 * Math.abs(s.y) - h) / CENTER.h)));
    if ((apart && room >= 1) || size <= SMALLEST) {
      const scale = Math.max(0.8, Math.min(room, 2.1));
      return { size, w, h, line, spots, center: { w: Math.floor(CENTER.w * scale), h: Math.floor(CENTER.h * scale) } };
    }
  }
}

/** พิกัดวัดจากกลางโต๊ะ: size = ขนาดหน้าแมว, w/h = ขนาดที่นั่งรวมชื่อ, center = ที่ว่างกลางโต๊ะ, line = ขอบโต๊ะ */
export function seatRing(n, width, height) {
  const biggest = Math.max(SMALLEST, Math.min(92, Math.floor(Math.min(width, height) * 0.2)));
  let best = null;
  for (const shape of SHAPES) {
    const ring = fit(n, width, height, shape, biggest);
    // เลือกโต๊ะกลมไว้ก่อน เว้นแต่โต๊ะเหลี่ยมมนทำให้แมวใหญ่ขึ้นชัดเจน
    if (!best || ring.size > best.size + 5) best = ring;
  }
  return best;
}
