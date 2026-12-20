import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CRON_MACROS,
  DEFAULT_EXPRESSION,
  MAX_EXPRESSION_LENGTH,
  PRESETS,
  buildRunsCsv,
  computeCronSchedule,
  countRunsIn7Days,
  decomposeDuration,
  extractFieldTokens,
  formatDateTimeInputValue,
  formatWallDateTime,
  parseCronExpression,
  resolveSafeTimeZone,
  updateFieldToken,
} from '../src/apps/cron-expression-explainer/cron.ts';

describe('cron-expression-explainer: parsing', () => {
  it('parses the default weekday 09:00 expression', () => {
    const res = parseCronExpression(DEFAULT_EXPRESSION);
    if (!res.ok) assert.fail(`Expected valid parse, got ${JSON.stringify(res.error)}`);
    assert.equal(res.cron.normalized, '0 9 * * 1-5');
    assert.equal(res.cron.macro, null);
    assert.equal(res.cron.domDowOrSemantics, false);
    assert.deepEqual(res.cron.fields.minute.values, [0]);
    assert.deepEqual(res.cron.fields.hour.values, [9]);
    assert.deepEqual(res.cron.fields.dow.values, [1, 2, 3, 4, 5]);
  });

  it('supports lists, ranges, steps, and start/step syntax', () => {
    const res = parseCronExpression('5/15 8-18/2 1,15,20-22 */3 1-5');
    if (!res.ok) assert.fail(`Expected valid parse, got ${JSON.stringify(res.error)}`);
    assert.deepEqual(res.cron.fields.minute.values, [5, 20, 35, 50]);
    assert.deepEqual(res.cron.fields.hour.values, [8, 10, 12, 14, 16, 18]);
    assert.deepEqual(res.cron.fields.dom.values, [1, 15, 20, 21, 22]);
    assert.deepEqual(res.cron.fields.month.values, [1, 4, 7, 10]);
    assert.deepEqual(res.cron.fields.dow.values, [1, 2, 3, 4, 5]);
  });

  it('rejects reversed weekday name ranges like FRI-sun', () => {
    const res = parseCronExpression('30 14 * jan,Mar-Apr,dec mon,FRI-sun');
    assert.equal(res.ok, false);
    if (!res.ok && res.error.code === 'invalid-field') {
      assert.equal(res.error.field, 'dow');
      assert.equal(res.error.reason, 'reversed-range');
    }
  });

  it('parses case-insensitive names and normalizes 7 and 5-7 range to Sunday (0)', () => {
    const namedRes = parseCronExpression('30 14 * jan,Mar-Apr,dec sun,mon,fri,sat');
    if (!namedRes.ok) assert.fail(`Expected valid parse, got ${JSON.stringify(namedRes.error)}`);
    assert.deepEqual(namedRes.cron.fields.month.values, [1, 3, 4, 12]);
    assert.deepEqual(namedRes.cron.fields.dow.values, [0, 1, 5, 6]);

    const sevenRes = parseCronExpression('0 8 * * 7');
    if (!sevenRes.ok) assert.fail(`Expected valid parse, got ${JSON.stringify(sevenRes.error)}`);
    assert.deepEqual(sevenRes.cron.fields.dow.values, [0]);

    const rangeSevenRes = parseCronExpression('0 8 * * 5-7');
    if (!rangeSevenRes.ok) assert.fail(`Expected valid parse, got ${JSON.stringify(rangeSevenRes.error)}`);
    assert.deepEqual(rangeSevenRes.cron.fields.dow.values, [0, 5, 6]);
  });

  it('expands all standard @macros', () => {
    for (const [macro, expected] of Object.entries(CRON_MACROS)) {
      const res = parseCronExpression(macro);
      if (!res.ok) assert.fail(`Expected ${macro} to parse, got ${JSON.stringify(res.error)}`);
      assert.equal(res.cron.macro, macro);
      assert.equal(res.cron.normalized, expected);
    }
    const upperRes = parseCronExpression('@DAILY');
    if (!upperRes.ok) assert.fail('Expected uppercase @DAILY to parse');
    assert.equal(upperRes.cron.macro, '@daily');
    assert.equal(upperRes.cron.normalized, '0 0 * * *');
  });

  it('flags classic DOM + DOW OR-semantics quirk only when both are restricted', () => {
    const bothRes = parseCronExpression('0 9 15 * 1');
    if (!bothRes.ok) assert.fail('Expected valid parse');
    assert.equal(bothRes.cron.domDowOrSemantics, true);

    const domOnly = parseCronExpression('0 9 15 * *');
    if (!domOnly.ok) assert.fail('Expected valid parse');
    assert.equal(domOnly.cron.domDowOrSemantics, false);

    const dowOnly = parseCronExpression('0 9 * * 1');
    if (!dowOnly.ok) assert.fail('Expected valid parse');
    assert.equal(dowOnly.cron.domDowOrSemantics, false);
  });

  it('validates all built-in presets', () => {
    assert.equal(PRESETS.length, 9);
    for (const preset of PRESETS) {
      const res = parseCronExpression(preset.expression);
      if (!res.ok) assert.fail(`Preset ${preset.id} failed: ${JSON.stringify(res.error)}`);
    }
  });
});

describe('cron-expression-explainer: schedule calculation & worked example', () => {
  it('matches the documented worked example exactly', () => {
    const res = computeCronSchedule('0 9 * * 1-5', {
      referenceDate: '2026-01-02T08:00:00Z',
      timeZone: 'UTC',
      count: 5,
    });
    if (!res.ok) assert.fail(`Expected schedule, got ${JSON.stringify(res.error)}`);
    assert.equal(res.unreachable, false);
    assert.equal(res.runsIn7Days, 5);
    assert.equal(res.runs.length, 5);

    const expected: Array<{ wall: string; weekday: number; delta: { days: number; hours: number; minutes: number } }> = [
      { wall: '2026-01-02 09:00', weekday: 5, delta: { days: 0, hours: 1, minutes: 0 } },
      { wall: '2026-01-05 09:00', weekday: 1, delta: { days: 3, hours: 0, minutes: 0 } },
      { wall: '2026-01-06 09:00', weekday: 2, delta: { days: 1, hours: 0, minutes: 0 } },
      { wall: '2026-01-07 09:00', weekday: 3, delta: { days: 1, hours: 0, minutes: 0 } },
      { wall: '2026-01-08 09:00', weekday: 4, delta: { days: 1, hours: 0, minutes: 0 } },
    ];

    for (let i = 0; i < expected.length; i++) {
      assert.equal(res.runs[i].index, i + 1);
      assert.equal(formatWallDateTime(res.runs[i].wall), expected[i].wall);
      assert.equal(res.runs[i].wall.weekday, expected[i].weekday);
      assert.deepEqual(decomposeDuration(res.runs[i].deltaMs), expected[i].delta);
    }
  });

  it('applies OR-semantics when both DOM and DOW are restricted (Friday the 13th quirk)', () => {
    const res = computeCronSchedule('0 0 13 * 5', {
      referenceDate: '2026-02-01T00:00:00Z',
      timeZone: 'UTC',
      count: 4,
    });
    if (!res.ok) assert.fail('Expected schedule');
    // Feb 2026 Fridays: Feb 6, Feb 13 (also 13th), Feb 20, Feb 27; March 13 is also Fri.
    assert.deepEqual(
      res.runs.map((r) => formatWallDateTime(r.wall)),
      ['2026-02-06 00:00', '2026-02-13 00:00', '2026-02-20 00:00', '2026-02-27 00:00'],
    );
  });

  it('handles leap day Feb 29 and terminates on impossible Feb 31', () => {
    const leapRes = computeCronSchedule('0 0 29 2 *', {
      referenceDate: '2025-01-01T00:00:00Z',
      timeZone: 'UTC',
      count: 2,
    });
    if (!leapRes.ok) assert.fail('Expected leap schedule');
    assert.deepEqual(
      leapRes.runs.map((r) => formatWallDateTime(r.wall)),
      ['2028-02-29 00:00', '2032-02-29 00:00'],
    );

    const feb31 = computeCronSchedule('0 0 31 2 *', {
      referenceDate: '2026-01-01T00:00:00Z',
      timeZone: 'UTC',
      count: 5,
    });
    if (!feb31.ok) assert.fail('Expected valid parse with unreachable flag');
    assert.equal(feb31.unreachable, true);
    assert.equal(feb31.runs.length, 0);
    assert.equal(feb31.runsIn7Days, 0);
  });

  it('computes runs accurately across timezones including DST spring-forward', () => {
    const vnRes = computeCronSchedule('0 9 * * *', {
      referenceDate: '2026-01-02T01:00:00Z', // 08:00 ICT (UTC+7)
      timeZone: 'Asia/Ho_Chi_Minh',
      count: 2,
    });
    if (!vnRes.ok) assert.fail('Expected ICT schedule');
    assert.equal(formatWallDateTime(vnRes.runs[0].wall), '2026-01-02 09:00');
    assert.equal(vnRes.runs[0].iso, '2026-01-02T02:00:00.000Z');

    // In America/New_York, 2026-03-08 02:30 does not exist (clocks jump 02:00 -> 03:00).
    const dstRes = computeCronSchedule('30 2 * * *', {
      referenceDate: '2026-03-07T12:00:00Z',
      timeZone: 'America/New_York',
      count: 2,
    });
    if (!dstRes.ok) assert.fail('Expected NY DST schedule');
    assert.equal(formatWallDateTime(dstRes.runs[0].wall), '2026-03-09 02:30');
    assert.equal(formatWallDateTime(dstRes.runs[1].wall), '2026-03-10 02:30');

    assert.equal(resolveSafeTimeZone('Not/A_Real_Zone'), 'UTC');
  });

  it('counts exact runs in 7 days for high-frequency schedules', () => {
    const startMs = Date.parse('2026-01-01T00:00:00Z');
    const everyMin = parseCronExpression('* * * * *');
    if (!everyMin.ok) assert.fail('Expected parse');
    assert.equal(countRunsIn7Days(everyMin.cron, startMs, 'UTC'), 10_080);

    const every5 = parseCronExpression('*/5 * * * *');
    if (!every5.ok) assert.fail('Expected parse');
    assert.equal(countRunsIn7Days(every5.cron, startMs, 'UTC'), 2_016);

    const daily = parseCronExpression('0 0 * * *');
    if (!daily.ok) assert.fail('Expected parse');
    assert.equal(countRunsIn7Days(daily.cron, startMs, 'UTC'), 7);
  });

  it('supports run counts up to 50 and quarterly preset', () => {
    const res = computeCronSchedule('0 0 1 */3 *', {
      referenceDate: '2026-01-01T00:00:00Z',
      timeZone: 'UTC',
      count: 50,
    });
    if (!res.ok) assert.fail('Expected schedule');
    assert.equal(res.runs.length, 50);
    assert.equal(formatWallDateTime(res.runs[0].wall), '2026-04-01 00:00');
    assert.equal(formatWallDateTime(res.runs[1].wall), '2026-07-01 00:00');
    assert.equal(formatWallDateTime(res.runs[2].wall), '2026-10-01 00:00');
    assert.equal(formatWallDateTime(res.runs[3].wall), '2027-01-01 00:00');
  });
});

describe('cron-expression-explainer: helpers & error handling', () => {
  it('syncs visual field builder tokens and expands macros on edit', () => {
    assert.deepEqual(extractFieldTokens('@weekly'), ['0', '0', '*', '*', '0']);
    assert.equal(updateFieldToken('@weekly', 'hour', '6'), '0 6 * * 0');
    assert.equal(updateFieldToken('0 9 * * 1-5', 'minute', '30'), '30 9 * * 1-5');
    assert.equal(updateFieldToken('0 9 * * 1-5', 'dow', ''), '0 9 * * *');
    assert.equal(
      formatDateTimeInputValue(Date.parse('2026-01-02T08:05:00Z'), 'Asia/Ho_Chi_Minh'),
      '2026-01-02T15:05',
    );
  });

  it('escapes CSV output cleanly', () => {
    const res = computeCronSchedule('0 9 * * 1-5', {
      referenceDate: '2026-01-02T08:00:00Z',
      timeZone: 'UTC',
      count: 2,
    });
    if (!res.ok) assert.fail('Expected schedule');
    const csv = buildRunsCsv(
      res.runs,
      'UTC',
      ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      ['index', 'iso', 'local', 'weekday', 'delta_s', 'delta'],
      (d) => `${d.days}d ${d.hours}h ${d.minutes}m`,
    );
    const lines = csv.split('\n');
    assert.equal(lines.length, 3);
    assert.equal(lines[0], 'index,iso,local,weekday,delta_s,delta');
    assert.ok(lines[1].includes('2026-01-02T09:00:00.000Z'));
    assert.ok(lines[2].includes('Mon'));
  });

  it('rejects malformed expressions and invalid reference dates', () => {
    const empty = parseCronExpression('   ');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error.code, 'empty-expression');

    const tooLong = parseCronExpression('0 '.repeat(MAX_EXPRESSION_LENGTH));
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) assert.equal(tooLong.error.code, 'expression-too-long');

    const badMacro = parseCronExpression('@hourly extra');
    assert.equal(badMacro.ok, false);
    if (!badMacro.ok) assert.equal(badMacro.error.code, 'unknown-macro');

    const unknownMacro = parseCronExpression('@reboot');
    assert.equal(unknownMacro.ok, false);
    if (!unknownMacro.ok) assert.equal(unknownMacro.error.code, 'unknown-macro');

    const wrongCount = parseCronExpression('0 9 * *');
    assert.equal(wrongCount.ok, false);
    if (!wrongCount.ok) {
      assert.equal(wrongCount.error.code, 'wrong-field-count');
      if (wrongCount.error.code === 'wrong-field-count') assert.equal(wrongCount.error.count, 4);
    }

    const outOfRange = parseCronExpression('60 9 * * *');
    assert.equal(outOfRange.ok, false);
    if (!outOfRange.ok) {
      assert.equal(outOfRange.error.code, 'invalid-field');
      if (outOfRange.error.code === 'invalid-field') {
        assert.equal(outOfRange.error.field, 'minute');
        assert.equal(outOfRange.error.reason, 'out-of-range');
      }
    }

    const reversedRange = parseCronExpression('0 18-9 * * *');
    assert.equal(reversedRange.ok, false);
    if (!reversedRange.ok && reversedRange.error.code === 'invalid-field') {
      assert.equal(reversedRange.error.reason, 'reversed-range');
    }

    const badStep = parseCronExpression('*/0 * * * *');
    assert.equal(badStep.ok, false);
    if (!badStep.ok && badStep.error.code === 'invalid-field') {
      assert.equal(badStep.error.reason, 'invalid-step');
    }

    const emptySeg = parseCronExpression('1,,2 * * * *');
    assert.equal(emptySeg.ok, false);
    if (!emptySeg.ok && emptySeg.error.code === 'invalid-field') {
      assert.equal(emptySeg.error.reason, 'empty-segment');
    }

    const badDate = computeCronSchedule('0 9 * * *', { referenceDate: '2026-02-30T09:00' });
    assert.equal(badDate.ok, false);
    if (!badDate.ok) assert.equal(badDate.error.code, 'invalid-reference-date');
  });
});
