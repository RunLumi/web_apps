import { test } from 'node:test';
import assert from 'node:assert/strict';
import { csvRows, pace } from '../src/apps/running-pace/pace.ts';
import { formatNumber } from '../src/lib/i18n/format.ts';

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
