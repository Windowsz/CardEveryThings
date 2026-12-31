import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { VOICES, WORDS } from '../public/js/sound.js';
import { EMOTES } from '../public/shared/cards.js';

test('ข้อความด่วนทุกอันมีไฟล์เสียงพูดครบทุกเสียง', () => {
  assert.equal(WORDS.length, EMOTES.length);
  for (const v of VOICES) for (const w of WORDS) assert.ok(existsSync(new URL(`../public/sounds/${v}-${w}.mp3`, import.meta.url)), `${v}-${w}`);
});
