import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convert } from '../src/apps/json-to-csv/convert.ts';
import { css, initial, parseHash, serialize } from '../src/apps/css-box-shadow/shadow.ts';
import { shift } from '../src/apps/subtitle-shifter/shift.ts';
import { recipe } from '../src/apps/pour-over-coffee/recipe.ts';
import { pace, mile } from '../src/apps/running-pace/pace.ts';
import { teams } from '../src/apps/team-generator/teams.ts';
import { adsenseLocaleIds, locales, rtlLocaleIds, tier4LocaleIds } from '../src/lib/i18n/locales.ts';
import {
  categoryIds,
  directories,
  ogImagePath,
  pageSize,
  relatedTools,
  reservedSlugs,
  searchCards,
  url,
} from '../src/lib/model.ts';
import { buildCanonicalSeo } from '../src/lib/seo.ts';
import { time } from '../src/lib/time.ts';

test('86-locale registry matches SEO strategy tiers, RTL scripts and AdSense policy gate', () => {
  assert.equal(locales.length, 86);
  assert.equal(locales.filter((l) => l.tier === 1).length, 13);
  assert.equal(locales.filter((l) => l.tier === 2).length, 12);
  assert.equal(locales.filter((l) => l.tier === 3).length, 26);
  assert.equal(locales.filter((l) => l.tier === 4).length, 35);
  assert.equal(adsenseLocaleIds.length, 51);
  assert.equal(tier4LocaleIds.length, 35);
  assert.deepEqual([...rtlLocaleIds].sort(), ['ar', 'fa', 'he', 'ps', 'ur']);
  assert.equal(new Set(locales.map((l) => l.id)).size, 86);
  assert.equal(new Set(locales.map((l) => l.code)).size, 86);
  assert(locales.every((l) => reservedSlugs.has(l.id)));

  // Tier 1-3 AdSense eligible; Tier 4 hard-excluded
  const jaSeo = buildCanonicalSeo('ja', 'json-to-csv', ['en', 'ja', 'is']);
  assert.equal(jaSeo.adsenseEligible, true);
  assert.equal(jaSeo.locale.dir, 'ltr');
  assert.equal(jaSeo.canonical, 'https://runlumi.app/webapps/ja/json-to-csv');
  assert.equal(jaSeo.xDefault, 'https://runlumi.app/webapps/json-to-csv');

  const isSeo = buildCanonicalSeo('is', 'json-to-csv', ['en', 'ja', 'is']);
  assert.equal(isSeo.adsenseEligible, false);

  const arSeo = buildCanonicalSeo('ar', 'json-to-csv', ['en', 'ar']);
  assert.equal(arSeo.locale.dir, 'rtl');
  assert.equal(arSeo.adsenseEligible, true);
});

test('directory pagination covers 500+ tools once per index and once per category across 12 categories', () => {
  assert.equal(categoryIds.length, 12);
  const apps = Array.from({ length: 500 }, (_, i) => ({
    slug: 'app-' + i,
    category: categoryIds[i % categoryIds.length],
  }));
  const sections = directories(apps);
  const all = sections.filter((s) => !s.category);
  assert.equal(all.length, Math.ceil(500 / pageSize));
  assert.equal(all[0].path, '');
  assert.deepEqual(
    all.flatMap((s) => s.items),
    apps,
  );
  assert.equal(new Set(sections.map((s) => s.path)).size, sections.length);
  assert(sections.every((s) => s.items.length && s.items.length <= pageSize));
  for (const category of categoryIds) {
    assert.deepEqual(
      sections.filter((s) => s.category === category).flatMap((s) => s.items),
      apps.filter((t) => t.category === category),
    );
  }
  assert.equal(url('vi', all[1].path), '/webapps/vi/page/2');
  assert.equal(url('pt-br', 'json-to-csv'), '/webapps/pt-br/json-to-csv');
  assert.equal(url('en'), '/webapps');
  assert.equal(ogImagePath(''), '/webapps/og/index.png');
  assert.equal(ogImagePath('page/2'), '/webapps/og/index.png');
  assert.equal(ogImagePath('category/images/page/2'), '/webapps/og/category-images.png');
  assert.equal(ogImagePath('json-to-csv'), '/webapps/og/json-to-csv.png');
});

test('relatedTools prioritizes same category and shared tags', () => {
  const pool = [
    { slug: 'a', category: 'developer' as const, tags: ['json', 'csv'], order: 1 },
    { slug: 'b', category: 'developer' as const, tags: ['xml'], order: 2 },
    { slug: 'c', category: 'calculators' as const, tags: ['csv', 'splits'], order: 3 },
    { slug: 'd', category: 'developer' as const, tags: ['json', 'csv'], order: 4 },
  ];
  const rel = relatedTools(pool[0], pool, 3).map((t) => t.slug);
  assert.deepEqual(rel, ['d', 'b', 'c']);
});

test('multilingual search handles Vietnamese diacritics, CJK, and Arabic normalization', () => {
  const subtitle = {
    slug: 'subtitle-shifter',
    category: 'audio-video' as const,
    name: 'Chỉnh giờ phụ đề',
    icon: 'subtitles',
    summary: '',
    keywords: 'srt',
    tags: ['srt'],
  };
  const timer = {
    ...subtitle,
    slug: 'focus-timer',
    category: 'productivity' as const,
    name: 'Hẹn giờ tập trung',
    keywords: 'phút đếm ngược',
    tags: ['timer'],
  };
  assert.deepEqual(searchCards([timer, subtitle], 'phu de', 'vi'), [subtitle]);
  assert.deepEqual(searchCards([timer, subtitle], 'PHU de srt', 'vi'), [subtitle]);
  assert.deepEqual(searchCards([subtitle], 'subtitle shifter', 'vi'), [subtitle]);
  assert.deepEqual(searchCards([subtitle], 'phu de MP3', 'vi'), []);

  // CJK substring search without word spaces
  const jaPdf = {
    slug: 'pdf-compress',
    category: 'pdf' as const,
    name: 'PDF圧縮',
    icon: 'file-type-pdf',
    summary: 'ブラウザでPDFファイルを小さくする',
    keywords: 'PDF 圧縮 軽量化',
    tags: ['pdf'],
  };
  assert.deepEqual(searchCards([jaPdf], '圧縮', 'ja'), [jaPdf]);
  assert.deepEqual(searchCards([jaPdf], '軽量', 'ja'), [jaPdf]);

  // Arabic Alef normalization (أ/إ/آ -> ا)
  const arImg = {
    slug: 'image-compressor',
    category: 'images' as const,
    name: 'ضغط الصور',
    icon: 'photo-down',
    summary: 'تقليل حجم الصور أونلاين',
    keywords: 'ضغط صور',
    tags: ['image'],
  };
  assert.deepEqual(searchCards([arImg], 'اونلاين', 'ar'), [arImg]);
});

test('search puts names before keyword hits and keeps prefix matching', () => {
  const focus = {
    name: 'Focus timer',
    summary: '',
    category: 'productivity' as const,
    icon: 'clock',
    slug: 'focus-timer',
    keywords: '',
    tags: ['timer'],
  };
  const coffee = {
    ...focus,
    name: 'Pour-over coffee',
    slug: 'pour-over-coffee',
    keywords: 'timer brew',
    tags: ['coffee', 'timer'],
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
  assert.equal(r.clipped, 1);
  assert.deepEqual(
    r.changes.map((c) => [c.id, c.after]),
    [
      ['1', null],
      ['2', '00:00:00,000 – 00:00:00,750'],
    ],
  );
  assert.deepEqual(shift(s, -100).changes, []);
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
