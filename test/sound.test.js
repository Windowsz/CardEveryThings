import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EFFECTS, FILES, WORDS } from '../public/js/sound.js';
import { EMOTES } from '../public/shared/common.js';
import { GAMES } from '../public/shared/games.js';

test('มีไฟล์เสียงครบทุกอันที่เกมเรียก และไม่มีไฟล์เกิน', () => {
  assert.equal(WORDS.length, EMOTES.length);
  const files = readdirSync(new URL('../public/sounds', import.meta.url)).map((f) => f.replace('.mp3', ''));
  assert.deepEqual(files.sort(), [...FILES].sort());
  const code = ['js/app.js', ...Object.keys(GAMES).map((id) => `games/${id}/table.js`)]
    .map((f) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8')).join('\n');
  const used = [...code.matchAll(/sfx\.play\((.*?)\);/g)].flatMap((m) => [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1]));
  assert.deepEqual([...new Set(used)].sort(), Object.keys(EFFECTS).sort());
});
