import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { isSessionMinutes, presetLabel } from '../src/apps/focus-timer/session.ts';

const LOCALE_DIR = new URL('../src/apps/focus-timer/locales/', import.meta.url);
const load = (id: string) => JSON.parse(readFileSync(new URL(`${id}.json`, LOCALE_DIR), 'utf8'));
const en = load('en');
const EN_WORDS = { focus: 'Focus', break: 'Break', min: 'min' };

test('preset label starts with the visible "25 / 5" and says what each number measures', () => {
  const label = presetLabel(25, 5, EN_WORDS);
  assert.equal(label, '25 / 5, Focus 25 min, Break 5 min');
  assert.ok(label.startsWith('25 / 5'));
});

test('preset label holds at the 1 and 180 minute limits the timer accepts', () => {
  assert.equal(presetLabel(1, 1, EN_WORDS), '1 / 1, Focus 1 min, Break 1 min');
  assert.equal(presetLabel(180, 180, EN_WORDS), '180 / 180, Focus 180 min, Break 180 min');
});

test('a session field is valid only as plain digits for whole minutes from 1 to 180', () => {
  for (const value of ['1', '25', '90', '180', '025']) {
    assert.equal(isSessionMinutes(value), true, value);
  }
  for (const value of ['', ' ', '0', '181', '1.5', '-5', '1e2', '0x10', 'Infinity', 'abc', '25 ']) {
    assert.equal(isSessionMinutes(value), false, JSON.stringify(value));
  }
});

test('preset label uses the translated words from the locale and keeps the numbers', () => {
  const fr = load('fr').ui;
  const label = presetLabel(50, 10, fr);
  assert.ok(label.startsWith('50 / 10, ' + fr.focus + ' 50 ' + fr.min + ', ' + fr.break + ' 10 '));
  assert.ok(!label.includes('Focus'));
});

for (const id of ['es-es', 'de', 'ja', 'fr', 'ko', 'zh-hans', 'zh-hant', 'bg', 'hr', 'lv', 'et']) {
  test(`${id} locale has the same keys, step count and FAQ shape as en.json`, () => {
    const loc = load(id);
    assert.deepEqual(Object.keys(loc).sort(), Object.keys(en).sort());
    assert.deepEqual(Object.keys(loc.ui).sort(), Object.keys(en.ui).sort());
    assert.equal(loc.steps.length, en.steps.length);
    assert.equal(loc.faqs.length, en.faqs.length);
    for (const faq of loc.faqs) {
      assert.deepEqual(Object.keys(faq).sort(), ['a', 'q']);
      assert.ok(faq.q && faq.a);
    }
  });

  test(`${id} title and description fit the snippet limits and are translated`, () => {
    const loc = load(id);
    assert.ok(loc.title.length <= 60, `title is ${loc.title.length} characters`);
    assert.ok(loc.description.length <= 155, `description is ${loc.description.length} characters`);
    for (const key of ['title', 'summary', 'description']) {
      assert.notEqual(loc[key], en[key]);
    }
  });
}

test('fr puts a non-breaking space before ; : ? and !', () => {
  const text = JSON.stringify(load('fr'));
  assert.equal(text.match(/[^\u00a0\\"][;:?!]/g), null);
});

test('all 24 focus-timer locales provide fullscreen toggle labels', () => {
  const ids = [
    'bg',
    'de',
    'el',
    'en',
    'es-419',
    'es-es',
    'et',
    'fil',
    'fr',
    'hi',
    'hr',
    'it',
    'ja',
    'ko',
    'lv',
    'ms',
    'nl',
    'pt-br',
    'pt-pt',
    'ro',
    'uk',
    'vi',
    'zh-hans',
    'zh-hant',
  ];
  for (const id of ids) {
    const loc = load(id);
    assert.ok(typeof loc.ui.fullscreen === 'string' && loc.ui.fullscreen.trim().length > 0, id);
    assert.ok(typeof loc.ui.exitFullscreen === 'string' && loc.ui.exitFullscreen.trim().length > 0, id);
    assert.notEqual(loc.ui.fullscreen, loc.ui.exitFullscreen, id);
    if (id !== 'en') {
      assert.notEqual(loc.ui.fullscreen, en.ui.fullscreen, id);
      assert.notEqual(loc.ui.exitFullscreen, en.ui.exitFullscreen, id);
    }
  }
});
