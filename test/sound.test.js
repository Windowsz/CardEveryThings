import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SPECIALS } from '../public/games/dog/cards.js';
import { CARDS } from '../public/games/maew/cards.js';
import { CALLS, EFFECTS, FILES, NAMES, WORDS } from '../public/js/sound.js';
import { EMOTES } from '../public/shared/common.js';
import { GAMES } from '../public/shared/games.js';

test('มีไฟล์เสียงครบทุกอันที่เกมเรียก และไม่มีไฟล์เกิน', () => {
  assert.equal(WORDS.length, EMOTES.length);
  const files = readdirSync(new URL('../public/sounds', import.meta.url)).map((f) => f.replace('.mp3', ''));
  assert.deepEqual(files.sort(), [...FILES, ...NAMES].sort());
  const code = ['js/app.js', ...Object.keys(GAMES).map((id) => `games/${id}/table.js`)]
    .map((f) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8')).join('\n');
  const used = [...code.matchAll(/sfx\.play\((.*?)\);/g)].flatMap((m) => [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1]));
  assert.deepEqual([...new Set(used)].sort(), Object.keys(EFFECTS).sort());
});

test('แมวพูดชื่อการ์ดครบทุกใบที่ใช้ได้ ยกเว้นซุกขันที่ต้องเงียบ', () => {
  const silent = ['stash', 'bath'];
  const maew = Object.keys(CARDS).filter((t) => !CARDS[t].cat && !silent.includes(t));
  assert.deepEqual([...CALLS].sort(), [...maew, 'pair', 'triple', 'five', ...Object.keys(SPECIALS)].sort());
  for (const t of silent) assert.ok(!NAMES.some((f) => f.endsWith(`-${t}`)));
});
