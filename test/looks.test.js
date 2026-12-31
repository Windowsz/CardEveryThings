import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOOK_ART } from '../public/js/art.js';
import { cleanLook, parseLook, PART_KEYS, PARTS, PRESETS, randomLook } from '../public/shared/looks.js';
import { seeded } from './helpers/seeded.js';

test('ทุกตัวเลือกแต่งแมวมีภาพวาดครบ', () => {
  assert.deepEqual(Object.keys(LOOK_ART), PART_KEYS);
  for (const k of PART_KEYS) assert.equal(LOOK_ART[k].length, PARTS[k].options.length, k);
});

test('หน้าตาแมวชุดเดิม 15 ตัวยังใช้ได้ และแมวสุ่มถูกต้องเสมอ', () => {
  assert.equal(PRESETS.length, 15);
  PRESETS.forEach((p, i) => assert.equal(cleanLook(i), p));
  const rand = seeded(7);
  const seen = new Set();
  for (let i = 0; i < 300; i++) {
    const look = randomLook(rand);
    assert.ok(parseLook(look), look);
    seen.add(look);
  }
  assert.ok(seen.size > 200);
});
