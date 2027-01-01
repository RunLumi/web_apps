import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bandSummary, csvRows, pace } from '../src/apps/running-pace/pace.ts';
import { readFileSync } from 'node:fs';
import { formatNumber } from '../src/lib/i18n/format.ts';
import { time } from '../src/lib/time.ts';

test('CSV rows quote cells that contain the delimiter, a quote or a line break', () => {
  assert.equal(
    csvRows(
      [
        ['km', 'Passaggio'],
        ['1', '05:00'],
      ],
      ';',
    ),
    'km;Passaggio\r\n1;05:00',
  );
  assert.equal(
    csvRows(
      [
        ['a;b', 'say "hi"'],
        ['x\ny', ''],
      ],
      ';',
    ),
    '"a;b";"say ""hi"""\r\n"x\ny";',
  );
  assert.equal(csvRows([['a,b']]), '"a,b"');
});

test('split distances use the decimal separator of the locale', () => {
  const options = { maximumFractionDigits: 6, useGrouping: false } as const;
  assert.equal(formatNumber('it', 21.0975, options), '21,0975');
  assert.equal(formatNumber('de', 21.0975, options), '21,0975');
  assert.equal(formatNumber('en', 21.0975, options), '21.0975');
});

test('a 5 km race at 25 minutes ends on the exact goal with five-minute kilometers', () => {
  const plan = pace(5, '00:25:00', false);
  assert.ok(plan);
  assert.equal(plan.per, '05:00');
  assert.deepEqual(plan.splits.at(-1), ['5', '05:00', '25:00']);
  assert.equal(pace(5, '00:25:00', false)?.splits.length, 5);
});

test('pace accepts the distance and goal limits and rejects values just outside them', () => {
  // 0.1 km in one second is exactly one second per kilometre, the slowest goal the rule allows.
  assert.notEqual(pace(0.1, '00:00:01', false), null);
  assert.equal(pace(0.09, '00:00:01', false), null);
  assert.notEqual(pace(500, '99:59:59', false), null);
  assert.equal(pace(500.01, '99:59:59', false), null);
  // Exactly one second per kilometre is allowed; nine seconds for 10 km is too fast to split.
  assert.notEqual(pace(10, '00:00:10', false), null);
  assert.equal(pace(10, '00:00:09', false), null);
  assert.equal(pace(10, '00:00:00', false), null);
});

test('pace rejects malformed goal times', () => {
  assert.equal(pace(10, '50:00', false), null);
  assert.equal(pace(10, '00:60:00', false), null);
  assert.equal(pace(10, '100:00:00', false), null);
  assert.equal(pace(10, '00:50:0', false), null);
});

test('a miles plan ends its partial final split exactly on the goal', () => {
  // 10 km is 6.213712 miles: six full miles and a partial seventh.
  const plan = pace(10, '00:50:00', true);
  assert.ok(plan);
  assert.equal(plan.splits.length, 7);
  assert.equal(plan.splits[0][0], '1');
  assert.equal(plan.splits[6][0], '6.213712');
  assert.equal(plan.splits[6][2], time(3000));
});

test('wrist band summary formats distance, goal, pace and unit consistently', () => {
  assert.equal(bandSummary('10', '00:50:00', '05:00', 'km'), '10 km · 00:50:00 · 05:00 / km');
  assert.equal(bandSummary('21,0975', '01:45:00', '08:00', 'mi'), '21,0975 km · 01:45:00 · 08:00 / mi');
});

test('all 15 running-pace locales provide printBand labels', () => {
  const dir = new URL('../src/apps/running-pace/locales/', import.meta.url);
  const en = JSON.parse(readFileSync(new URL('en.json', dir), 'utf8'));
  const ids = [
    'de', 'el', 'en', 'es-419', 'es-es', 'fr', 'it', 'ja', 'ko', 'nl', 'pt-br', 'pt-pt', 'vi', 'zh-hans', 'zh-hant',
  ];
  for (const id of ids) {
    const loc = JSON.parse(readFileSync(new URL(`${id}.json`, dir), 'utf8'));
    assert.ok(typeof loc.ui.printBand === 'string' && loc.ui.printBand.trim().length > 0, id);
    if (id !== 'en') assert.notEqual(loc.ui.printBand, en.ui.printBand, id);
  }
});
