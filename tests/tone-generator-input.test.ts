import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { parseFrequencyInput } from '../src/apps/tone-generator/tone.ts';

// Japanese, Chinese and Korean input methods can type digits in full-width form.
test('reads full-width digits and separators', () => {
  assert.deepEqual(parseFrequencyInput('４４０'), { ok: true, hz: 440 });
  assert.deepEqual(parseFrequencyInput('２６１．６３'), { ok: true, hz: 261.63 });
  assert.deepEqual(parseFrequencyInput('４４０。５'), { ok: true, hz: 440.5 });
  assert.deepEqual(parseFrequencyInput('１，０００'), { ok: true, hz: 1000 });
  assert.deepEqual(parseFrequencyInput('２６１，６３', ','), { ok: true, hz: 261.63 });
  assert.deepEqual(parseFrequencyInput('440²'), { ok: false, error: 'not_a_number' });
});

// A button whose label swaps between Play and Stop must not also report a pressed state.
test('the play button changes its label without a pressed state', () => {
  const app = fs.readFileSync(new URL('../src/apps/tone-generator/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /isPlaying \? ui\.stopButton : ui\.playButton/);
  assert.doesNotMatch(app, /aria-pressed=\{isPlaying\}/);
});
