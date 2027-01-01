import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EFFECTS, FILES, WORDS } from '../public/js/sound.js';
import { EMOTES } from '../public/shared/common.js';

test('มีไฟล์เสียงครบทุกอันที่เกมเรียก และไม่มีไฟล์เกิน', () => {
  assert.equal(WORDS.length, EMOTES.length);
  const files = readdirSync(new URL('../public/sounds', import.meta.url)).map((f) => f.replace('.mp3', ''));
  assert.deepEqual(files.sort(), [...FILES].sort());
  const app = readFileSync(new URL('../public/js/app.js', import.meta.url), 'utf8');
  const used = [...app.matchAll(/sfx\.play\((.*?)\);/g)].flatMap((m) => [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1]));
  assert.deepEqual([...new Set(used)].sort(), Object.keys(EFFECTS).sort());
});
