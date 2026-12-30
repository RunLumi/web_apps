import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import * as tone from '../src/apps/tone-generator/tone.ts';

const app = fs.readFileSync(new URL('../src/apps/tone-generator/App.tsx', import.meta.url), 'utf8');
const words = { left: 'L', center: 'C', right: 'R' };

test('pan and volume percentages follow the locale', () => {
  assert.equal(tone.formatPanText('en', -0.45, words), 'L 45%');
  assert.equal(tone.formatPanText('de', 1, words), 'R 100\u00a0%');
  assert.equal(tone.formatPanText('fr', 0.05, words), 'R 5\u00a0%');
  assert.equal(tone.formatPanText('fr', 0, words), 'C');
  assert.match(app, /formatPercent\(lang, volumePct \/ 100\)/);
  assert.doesNotMatch(app, /\}%</);
});

test('the frequency field uses the decimal mark and reads it back', () => {
  for (const [lang, shown] of [
    ['en', '261.63'],
    ['de', '261,63'],
    ['pt-br', '261,63'],
  ] as const) {
    const mark = tone.decimalMarkFor(lang);
    assert.equal(tone.formatFrequencyInput(261.63, mark), shown);
    assert.deepEqual(tone.parseFrequencyInput(shown, mark), { ok: true, hz: 261.63 });
  }
  for (const hz of [20, 99.9, 20000]) {
    const text = tone.formatFrequencyInput(hz, ',');
    assert.deepEqual(tone.parseFrequencyInput(text, ','), { ok: true, hz });
  }
  assert.equal(tone.parseFrequencyInput(tone.formatFrequencyInput(19.9, ','), ',').ok, false);
  assert.match(app, /setFreqInput\(formatFrequencyInput\(clean, decimalMarkFor\(lang\)\)\)/);
});

test('every slider announces the value shown on screen', () => {
  const sliders = app.match(/type="range"[\s\S]*?\/>/g) ?? [];
  assert.equal(sliders.length, 4);
  // The duration slider's raw value is already the number of seconds.
  assert.equal(sliders.filter((slider) => slider.includes('aria-valuetext=')).length, 3);
});
