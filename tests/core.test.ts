import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convert } from '../src/apps/json-to-csv/convert.ts';
import { css, initial, parseHash, serialize } from '../src/apps/css-box-shadow/shadow.ts';
import { shift } from '../src/apps/subtitle-shifter/shift.ts';
import { recipe } from '../src/apps/pour-over-coffee/recipe.ts';
import { pace, mile } from '../src/apps/running-pace/pace.ts';
import { teams } from '../src/apps/team-generator/teams.ts';
import { directories, groupKeys, searchCards, pageSize, url } from '../src/lib/model.ts';
import { time } from '../src/lib/time.ts';

test('directory pagination covers every tool once per index and once per category', () => {
  const apps = Array.from({ length: 1000 }, (_, i) => ({ slug: 'app-' + i, group: groupKeys[i % 4] }));
  const sections = directories(apps);
  const all = sections.filter((s) => !s.group);
  assert.equal(all.length, 42);
  assert.equal(all[0].path, '');
  assert.deepEqual(
    all.flatMap((s) => s.items),
    apps,
  );
  assert.equal(new Set(sections.map((s) => s.path)).size, sections.length);
  assert(sections.every((s) => s.items.length && s.items.length <= pageSize));
  for (const group of groupKeys) {
    assert.deepEqual(
      sections.filter((s) => s.group === group).flatMap((s) => s.items),
      apps.filter((t) => t.group === group),
    );
  }
  assert.equal(url('vi', all[1].path), '/webapps/vi/page/2');
  assert.equal(url('en'), '/webapps');
});
test('Vietnamese search folds marks, đ and slug separators', () => {
  const card = {
    slug: 'subtitle-shifter',
    group: 'files',
    name: 'Chỉnh giờ phụ đề',
    icon: 'subtitles',
    summary: '',
    keywords: 'srt',
  } as const;
  const timer = { ...card, slug: 'focus-timer', name: 'Hẹn giờ tập trung', keywords: 'phút đếm ngược' };
  assert.deepEqual(searchCards([timer, card], 'phu de', 'vi'), [card]);
  assert.deepEqual(searchCards([timer, card], 'PHU de srt', 'vi'), [card]);
  assert.deepEqual(searchCards([card], 'subtitle shifter', 'vi'), [card]);
  assert.deepEqual(searchCards([card], 'phu de MP3', 'vi'), []);
});
test('search puts names before keyword hits and keeps prefix matching', () => {
  const focus = {
    name: 'Focus timer',
    summary: '',
    group: 'work',
    icon: 'clock',
    slug: 'focus-timer',
    keywords: '',
  } as const;
  const coffee = {
    ...focus,
    name: 'Pour-over coffee',
    slug: 'pour-over-coffee',
    keywords: 'timer brew',
  };
  assert.deepEqual(searchCards([coffee, focus], 'tim', 'en'), [focus, coffee]);
  assert.deepEqual(searchCards([coffee, focus], 'brew tim', 'en'), [coffee]);
});
test('CSV preserves nested fields, dotted keys, embedded quotes, arrays, rows and Unicode', () => {
  const data = [{ 'a.b': 'A, "B"', a: { b: 2 }, n: null, arr: [1, 2] }, { more: 'Huế\nĐà Nẵng' }];
  const result = convert(JSON.stringify(data));
  assert.equal(result.columns, 5);
  assert.equal(
    result.csv,
    '"a\\.b","a.b","n","arr","more"\r\n"A, ""B""","2","","[1,2]",""\r\n"","","","","Huế\nĐà Nẵng"',
  );
});
test('CSV guards formula-like headers and text without changing negative numbers', () => {
  assert.equal(convert('{"=a":" @b","n":-3}', ';').csv, '"\'=a";"n"\r\n"\' @b";"-3"');
  assert.equal(convert('{"__proto__":"=1"}', ',', false).csv, '"__proto__"\r\n"=1"');
  assert.throws(() => convert('[1,2]'), /shape/);
  assert.throws(() => convert('{"n":1e309}'), /shape/);
  assert.throws(() => convert('[]'), /shape/);
  assert.throws(() => convert(' '.repeat(2000001)), /limit/);
  assert.throws(
    () => convert(JSON.stringify(Object.fromEntries(Array.from({ length: 201 }, (_, i) => [i, i])))),
    /limit/,
  );
});
test('subtitle shifts cross hour boundaries and preserve multibyte cues', () => {
  const s = '\ufeff1\r\n00:59:59,900 --> 01:00:01,000\r\nChào\r\nbạn';
  assert.equal(shift(s, 101).text, '1\r\n01:00:00,001 --> 01:00:01,101\r\nChào\r\nbạn\r\n');
});
test('subtitles before zero drop and those crossing zero clip and renumber', () => {
  const s = '1\n00:00:00,100 --> 00:00:00,500\nOne\n\n2\n00:00:00,700 --> 00:00:01,500\nTwo';
  const r = shift(s, -750);
  assert.equal(r.removed, 1);
  assert.equal(r.text, '1\r\n00:00:00,000 --> 00:00:00,750\r\nTwo\r\n');
  assert.equal(shift(s, -2000).text, '');
  assert.throws(() => shift(s, 0.1), /offset/);
  assert.throws(() => shift('1\n00:61:01,000 --> 00:00:03,000\nBad', 0), /format/);
  assert.throws(() => shift('1\n00:00:02,000 --> 00:00:01,000\nBad', 0), /format/);
});
test('only bounded settings round trip to CSS', () => {
  const s = { ...initial, x: -60, y: 60, alpha: 18, blur: 0, inset: true };
  assert.deepEqual(parseHash(serialize(s)), s);
  assert.equal(css(s), 'inset -60px 60px 0px -6px rgb(16 42 67 / 18%)');
  for (const bad of [
    '',
    '0,0,2,0,101,ffffff,0',
    '0,0,-1,0,50,ffffff,1',
    '0,0,2,0,30,red,1',
    '0,0,0,0,0,aaaaaa,3',
  ])
    assert.equal(parseHash(bad), null);
});
test('coffee recipe uses cumulative scale readings', () => {
  assert.deepEqual(recipe(20, 16), [60, 160, 240, 320]);
  assert.deepEqual(recipe(15.5, 15.5), [47, 120, 180, 240]);
  assert.equal(recipe(0, 15), null);
  assert.equal(recipe(20, 30), null);
});
test('splits honor the exact finish time over fractional distances and units', () => {
  assert.equal(pace(10, '00:50:00', false)?.per, '05:00');
  assert.deepEqual(pace(10, '0:50:00', false)?.splits[6], ['7', '05:00', '35:00']);
  assert.equal(pace(42.195, '04:00:00', true)?.splits.at(-1)?.[2], '4:00:00');
  assert.equal(pace(mile, '00:07:00', true)?.splits.length, 1);
  assert.equal(pace(0, '00:07:00', true), null);
  assert.equal(pace(1, '00:65:00', false), null);
  assert.equal(time(3599.6), '1:00:00');
});
test('shuffling preserves all roster entries and balances sizes', () => {
  const people = ['An', 'An', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
  const out = teams(people, 3, () => 0.2);
  assert.deepEqual(
    out.map((g) => g.length),
    [4, 4, 3],
  );
  assert.deepEqual(out.flat().sort(), [...people].sort());
  assert.deepEqual(people.slice(0, 2), ['An', 'An']);
  assert.throws(() => teams(people, 12), /count/);
});
