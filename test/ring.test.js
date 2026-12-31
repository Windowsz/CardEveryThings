import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seatRing } from '../public/js/ring.js';

test('ที่นั่ง 2-15 คนเป็นวง ไม่ล้นจอ ไม่ทับกัน ไม่บังกองการ์ด และไม่บังปุ่มแซวมุมขวาล่าง', () => {
  for (const [width, height] of [[352, 344], [382, 470], [402, 560], [1120, 430], [700, 700]]) {
    for (let n = 2; n <= 15; n++) {
      const { spots, w, h, size, center } = seatRing(n, width, height);
      const where = `${n} คน ${width}x${height} size ${size}`;
      assert.equal(spots.length, n);
      assert.ok(size >= 36, where);
      assert.ok(Math.abs(spots[0].x) < 2 && spots[0].y > 0, `${where} คนแรกอยู่ล่างสุด`);
      if (n > 2) assert.ok(spots[1].x < 0, `${where} วนตามเข็มนาฬิกา`);
      spots.forEach((a, i) => {
        assert.ok(Math.abs(a.x) + w / 2 <= width / 2 + 1 && Math.abs(a.y) + h / 2 <= height / 2 + 1, `${where} ล้นจอ`);
        assert.ok(2 * Math.abs(a.x) - w >= center.w - 2 || 2 * Math.abs(a.y) - h >= center.h - 2, `${where} บังกลางโต๊ะ`);
        assert.ok(a.x + w / 2 <= width / 2 - 49 || a.y + h / 2 <= height / 2 - 31, `${where} บังปุ่มแซว`);
        assert.ok(a.badge === 1 || a.badge === -1);
        // หน้าแมววงกลมต้องไม่เกยกัน
        for (const b of spots.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > size + 6, `${where} ทับกัน`);
      });
    }
  }
});
