import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_BATCH_SAMPLE,
  DEFAULT_EPOCH,
  INT32_MAX,
  INT32_MIN,
  MAX_BATCH_LINES,
  UINT32_MAX,
  buildBatchCsv,
  buildBatchJson,
  buildCodeSnippets,
  buildFromWallParts,
  civilToDays,
  computeRelativeDelta,
  convertBatch,
  convertEpochInput,
  csvEscape,
  daysToCivil,
  detectEpochUnit,
  formatInTimeZone,
  getTimeZoneOffsetMinutes,
  getY2k38Status,
  groupBigInt,
  isLeapYearBigInt,
  parseDateInput,
  resolveSafeTimeZone,
  wallPartsToEpochNs,
} from '../src/apps/unix-timestamp-converter/epoch.ts';

describe('unix-timestamp-converter epoch logic', () => {
  it('verifies worked example 1700000000 completely', () => {
    const res = convertEpochInput(DEFAULT_EPOCH, 'auto');
    if (!res.ok) assert.fail(res.error.code);
    const v = res.value;
    assert.equal(v.detectedUnit, 's');
    assert.equal(v.effectiveUnit, 's');
    assert.equal(v.seconds, 1700000000n);
    assert.equal(v.milliseconds, 1700000000000n);
    assert.equal(v.microseconds, 1700000000000000n);
    assert.equal(v.nanoseconds, 1700000000000000000n);
    assert.equal(v.isoUtc, '2023-11-14T22:13:20.000Z');
    assert.equal(v.isoUtcDate, '2023-11-14');
    assert.equal(v.rfc2822Utc, 'Tue, 14 Nov 2023 22:13:20 +0000');
    assert.equal(v.sqlUtc, '2023-11-14 22:13:20');
    assert.equal(v.dayOfYear, 318);
    assert.equal(v.isoWeek.weekYear, 2023n);
    assert.equal(v.isoWeek.week, 46);
    assert.equal(v.isoWeek.weekday, 2);
    assert.equal(v.isLeapYear, false);
    assert.equal(v.y2k38Status, 'safe');
    assert.equal(v.fitsInt32, true);
    assert.equal(v.fitsUint32, true);
    assert.equal(v.inJsDateRange, true);
    assert.equal(v.inSafeIntegerMs, true);

    const ny = formatInTimeZone(v.milliseconds, 'America/New_York');
    assert.equal(ny.valid, true);
    assert.equal(ny.formatted, '2023-11-14 17:13:20');
    assert.equal(ny.offset, '-05:00');

    const lon = formatInTimeZone(v.milliseconds, 'Europe/London');
    assert.equal(lon.formatted, '2023-11-14 22:13:20');
    assert.equal(lon.offset, '+00:00');

    const hcm = formatInTimeZone(v.milliseconds, 'Asia/Ho_Chi_Minh');
    assert.equal(hcm.formatted, '2023-11-15 05:13:20');
    assert.equal(hcm.offset, '+07:00');

    const tyo = formatInTimeZone(v.milliseconds, 'Asia/Tokyo');
    assert.equal(tyo.formatted, '2023-11-15 07:13:20');
    assert.equal(tyo.offset, '+09:00');
  });

  it('auto-detects seconds, milliseconds, microseconds, and nanoseconds by digit count', () => {
    assert.equal(detectEpochUnit('0'), 's');
    assert.equal(detectEpochUnit('1700000000'), 's');
    assert.equal(detectEpochUnit('1700000000000'), 'ms');
    assert.equal(detectEpochUnit('1700000000000000'), 'us');
    assert.equal(detectEpochUnit('1700000000000000000'), 'ns');
    assert.equal(detectEpochUnit('00000000001700000000'), 's');

    const nsRes = convertEpochInput('1700000000123456789', 'auto');
    if (!nsRes.ok) assert.fail(nsRes.error.code);
    assert.equal(nsRes.value.detectedUnit, 'ns');
    assert.equal(nsRes.value.seconds, 1700000000n);
    assert.equal(nsRes.value.subSecondMs, 123);
    assert.equal(nsRes.value.subSecondNs, 123456789);
    assert.equal(nsRes.value.isoUtcFullNs, '2023-11-14T22:13:20.123456789Z');
    assert.equal(nsRes.value.nanoseconds.toString(), '1700000000123456789');

    // Manual override
    const msOverride = convertEpochInput('1700000000', 'ms');
    if (!msOverride.ok) assert.fail(msOverride.error.code);
    assert.equal(msOverride.value.detectedUnit, 's');
    assert.equal(msOverride.value.effectiveUnit, 'ms');
    assert.equal(msOverride.value.seconds, 1700000n);
  });

  it('reads a fraction as part of the value, so 13 integer digits with a fraction are milliseconds', () => {
    const fractionalMs = convertEpochInput('1700000000123.456', 'auto');
    if (!fractionalMs.ok) assert.fail(fractionalMs.error.code);
    assert.equal(fractionalMs.value.detectedUnit, 'ms');
    assert.equal(fractionalMs.value.nanoseconds, 1700000000123456000n);
    assert.equal(fractionalMs.value.calendar.year, 2023n);

    const fractionalUs = convertEpochInput('1700000000123456.5', 'auto');
    if (!fractionalUs.ok) assert.fail(fractionalUs.error.code);
    assert.equal(fractionalUs.value.detectedUnit, 'us');
    assert.equal(fractionalUs.value.nanoseconds, 1700000000123456500n);

    // Nanoseconds cannot carry a fraction, so the detected unit makes this an error.
    const fractionalNs = convertEpochInput('1700000000000000000.5', 'auto');
    assert.equal(fractionalNs.ok, false);
    if (!fractionalNs.ok) assert.equal(fractionalNs.error.code, 'fraction-not-allowed');
  });

  it('supports commas, underscores, and decimal fractional seconds', () => {
    const grouped = convertEpochInput('1,700,000,000', 'auto');
    if (!grouped.ok) assert.fail(grouped.error.code);
    assert.equal(grouped.value.seconds, 1700000000n);

    const under = convertEpochInput('1_700_000_000_000', 'auto');
    if (!under.ok) assert.fail(under.error.code);
    assert.equal(under.value.detectedUnit, 'ms');
    assert.equal(under.value.seconds, 1700000000n);

    const dec = convertEpochInput('1700000000.25', 'auto');
    if (!dec.ok) assert.fail(dec.error.code);
    assert.equal(dec.value.detectedUnit, 's');
    assert.equal(dec.value.subSecondMs, 250);
    assert.equal(dec.value.isoUtc, '2023-11-14T22:13:20.250Z');
  });

  it('handles negative pre-1970 timestamps and floor division correctly', () => {
    const zero = convertEpochInput('0', 's');
    if (!zero.ok) assert.fail(zero.error.code);
    assert.equal(zero.value.isoUtc, '1970-01-01T00:00:00.000Z');
    assert.equal(zero.value.calendar.weekday, 4); // Thursday

    const moon = convertEpochInput('-14159020', 'auto');
    if (!moon.ok) assert.fail(moon.error.code);
    assert.equal(moon.value.detectedUnit, 's');
    assert.equal(moon.value.isoUtc, '1969-07-21T02:56:20.000Z');

    const negMs = convertEpochInput('-1', 'ms');
    if (!negMs.ok) assert.fail(negMs.error.code);
    assert.equal(negMs.value.seconds, -1n);
    assert.equal(negMs.value.subSecondMs, 999);
    assert.equal(negMs.value.isoUtc, '1969-12-31T23:59:59.999Z');

    const negNs = convertEpochInput('-1', 'ns');
    if (!negNs.ok) assert.fail(negNs.error.code);
    assert.equal(negNs.value.seconds, -1n);
    assert.equal(negNs.value.subSecondNs, 999999999);
    assert.equal(negNs.value.isoUtcFullNs, '1969-12-31T23:59:59.999999999Z');
  });

  it('handles BigInt values beyond JS Date range and safe integers', () => {
    // Year +300000 (beyond JS Date +-275,760 years)
    const farSeconds = civilToDays(300000n, 1, 1) * 86400n;
    const farRes = convertEpochInput(farSeconds.toString(), 's');
    if (!farRes.ok) assert.fail(farRes.error.code);
    assert.equal(farRes.value.inJsDateRange, false);
    assert.equal(farRes.value.inSafeIntegerMs, false);
    assert.equal(farRes.value.isoUtc, '+300000-01-01T00:00:00.000Z');
    assert.equal(farRes.value.y2k38Status, 'overflow');

    const tzFar = formatInTimeZone(farRes.value.milliseconds, 'UTC');
    assert.equal(tzFar.valid, false);

    // Roundtrip daysToCivil/civilToDays for negative year
    const negDays = civilToDays(-500n, 3, 15);
    const civil = daysToCivil(negDays);
    assert.equal(civil.year, -500n);
    assert.equal(civil.month, 3);
    assert.equal(civil.day, 15);
  });

  it('checks Y2K38 signed 32-bit and unsigned 32-bit boundaries accurately', () => {
    assert.equal(getY2k38Status(INT32_MIN - 1n), 'underflow');
    assert.equal(getY2k38Status(INT32_MIN), 'safe');
    assert.equal(getY2k38Status(0n), 'safe');
    assert.equal(getY2k38Status(INT32_MAX), 'at-limit');
    assert.equal(getY2k38Status(INT32_MAX + 1n), 'overflow');

    const limitRes = convertEpochInput('2147483647', 's');
    if (!limitRes.ok) assert.fail(limitRes.error.code);
    assert.equal(limitRes.value.isoUtc, '2038-01-19T03:14:07.000Z');
    assert.equal(limitRes.value.y2k38Status, 'at-limit');
    assert.equal(limitRes.value.fitsInt32, true);
    assert.equal(limitRes.value.fitsUint32, true);

    const uintRes = convertEpochInput((UINT32_MAX + 1n).toString(), 's');
    if (!uintRes.ok) assert.fail(uintRes.error.code);
    assert.equal(uintRes.value.fitsInt32, false);
    assert.equal(uintRes.value.fitsUint32, false);
  });

  it('computes leap years and ISO week edge cases', () => {
    assert.equal(isLeapYearBigInt(2000n), true);
    assert.equal(isLeapYearBigInt(1900n), false);
    assert.equal(isLeapYearBigInt(2024n), true);
    assert.equal(isLeapYearBigInt(2023n), false);

    const jan1_2023 = parseDateInput('2023-01-01T00:00:00Z');
    if (!jan1_2023.ok) assert.fail(jan1_2023.error.code);
    assert.equal(jan1_2023.value.isoWeek.weekYear, 2022n);
    assert.equal(jan1_2023.value.isoWeek.week, 52);

    const dec31_2020 = parseDateInput('2020-12-31T12:00:00Z');
    if (!dec31_2020.ok) assert.fail(dec31_2020.error.code);
    assert.equal(dec31_2020.value.isoWeek.weekYear, 2020n);
    assert.equal(dec31_2020.value.isoWeek.week, 53);
    assert.equal(dec31_2020.value.dayOfYear, 366);
  });

  it('parses ISO-8601, offsets, SQL, RFC 2822, and rejects invalid calendar dates', () => {
    const iso = parseDateInput('2023-11-14T22:13:20.123456789Z');
    if (!iso.ok) assert.fail(iso.error.code);
    assert.equal(iso.value.nanoseconds, 1700000000123456789n);

    const offset = parseDateInput('2023-11-15T05:13:20+07:00');
    if (!offset.ok) assert.fail(offset.error.code);
    assert.equal(offset.value.seconds, 1700000000n);

    const sql = parseDateInput('2023-11-14 22:13:20', 'UTC');
    if (!sql.ok) assert.fail(sql.error.code);
    assert.equal(sql.value.seconds, 1700000000n);

    const rfc = parseDateInput('Tue, 14 Nov 2023 22:13:20 GMT');
    if (!rfc.ok) assert.fail(rfc.error.code);
    assert.equal(rfc.value.seconds, 1700000000n);

    const badLeap = parseDateInput('2023-02-29T00:00:00Z');
    assert.equal(badLeap.ok, false);
    if (!badLeap.ok) assert.equal(badLeap.error.code, 'invalid-calendar-date');

    const goodLeap = parseDateInput('2024-02-29T00:00:00Z');
    assert.equal(goodLeap.ok, true);

    const badOffset = parseDateInput('2023-11-14T22:13:20+25:00');
    assert.equal(badOffset.ok, false);
    if (!badOffset.ok) assert.equal(badOffset.error.code, 'invalid-timezone-offset');

    const badFmt = parseDateInput('not a date');
    assert.equal(badFmt.ok, false);
    if (!badFmt.ok) assert.equal(badFmt.error.code, 'invalid-date-format');
  });

  it('converts structured wall date/time with IANA timezone including DST', () => {
    // Winter EST (-05:00)
    const winter = buildFromWallParts('2023-11-14', '17:13:20', 'America/New_York');
    if (!winter.ok) assert.fail(winter.error.code);
    assert.equal(winter.value.seconds, 1700000000n);

    // Summer EDT (-04:00)
    const summer = buildFromWallParts('2023-07-01', '12:00:00', 'America/New_York');
    if (!summer.ok) assert.fail(summer.error.code);
    assert.equal(summer.value.isoUtc, '2023-07-01T16:00:00.000Z');

    assert.equal(resolveSafeTimeZone('Invalid/Zone'), 'UTC');
  });

  it('uses exact historical offsets with seconds for pre-1900 wall times', () => {
    // New York local mean time was -04:56:02 before 1883, so 12:00 local is 16:56:02 UTC.
    const lmt = wallPartsToEpochNs(
      { year: 1800, month: 1, day: 1, hour: 12, minute: 0, second: 0, ms: 0 },
      'America/New_York',
    );
    assert.equal(lmt, BigInt(Date.UTC(1800, 0, 1, 16, 56, 2)) * 1000000n);
    assert.equal(getTimeZoneOffsetMinutes(Date.UTC(1800, 0, 1), 'America/New_York'), -296);

    // Whole-minute zones keep their exact results: 22:13:20 in Tokyo is 13:13:20 UTC.
    const tokyo = wallPartsToEpochNs(
      { year: 2023, month: 11, day: 14, hour: 22, minute: 13, second: 20, ms: 0 },
      'Asia/Tokyo',
    );
    assert.equal(tokyo, 1699967600n * 1000000000n);
  });

  it('generates code snippets and relative deltas', () => {
    const snippets = buildCodeSnippets(1700000000n, 1700000000000n, '2023-11-14T22:13:20.000Z');
    assert.match(snippets.js, /1700000000000/);
    assert.match(snippets.python, /fromtimestamp\(1700000000/);
    assert.match(snippets.go, /time\.Unix\(1700000000, 0\)/);
    assert.match(snippets.sql, /to_timestamp\(1700000000\)/);
    assert.match(snippets.shell, /@1700000000/);

    assert.deepEqual(computeRelativeDelta(100n, 100n), {
      direction: 'now',
      value: 0n,
      unit: 'second',
    });
    assert.deepEqual(computeRelativeDelta(100n, 145n), {
      direction: 'past',
      value: 45n,
      unit: 'second',
    });
    assert.deepEqual(computeRelativeDelta(100n + 7200n, 100n), {
      direction: 'future',
      value: 2n,
      unit: 'hour',
    });
    assert.equal(groupBigInt(-1700000000n), '-1,700,000,000');
  });

  it('converts mixed batch entries, exports CSV/JSON, and truncates over 200 lines', () => {
    const batch = convertBatch(DEFAULT_BATCH_SAMPLE, 'auto', 'Asia/Ho_Chi_Minh');
    if (!batch.ok) assert.fail(batch.error.code);
    assert.equal(batch.validCount, 10);
    assert.equal(batch.errorCount, 0);
    assert.equal(batch.truncated, false);
    assert.equal(batch.rows[2].isoUtc, '2023-11-14T22:13:20.000Z');
    assert.equal(batch.rows[2].localFormatted, '2023-11-15 05:13:20 (+07:00)');
    assert.equal(batch.rows[8].y2k38Status, 'overflow');
    assert.equal(batch.rows[9].kind, 'date');
    assert.equal(batch.rows[9].seconds, '1767225600');

    const csv = buildBatchCsv(batch.rows, [
      'index',
      'input',
      'type',
      'status',
      'unit',
      'seconds',
      'milliseconds',
      'iso_utc',
      'timezone_value',
      'y2k38_status',
    ]);
    assert.ok(csv.includes('2023-11-14T22:13:20.000Z'));
    assert.equal(csvEscape('a, "b"\nc'), '"a, ""b""\nc"');

    const json = buildBatchJson(batch.rows);
    const parsed = JSON.parse(json) as Array<{ seconds: string | null }>;
    assert.equal(parsed.length, 10);
    assert.equal(parsed[2].seconds, '1700000000');

    // Truncation at MAX_BATCH_LINES
    const bigLines: string[] = [];
    for (let i = 0; i < MAX_BATCH_LINES + 15; i += 1) {
      bigLines.push(String(1700000000 + i));
    }
    const bigBatch = convertBatch(bigLines.join('\n'), 's', 'UTC');
    if (!bigBatch.ok) assert.fail(bigBatch.error.code);
    assert.equal(bigBatch.truncated, true);
    assert.equal(bigBatch.totalLines, MAX_BATCH_LINES + 15);
    assert.equal(bigBatch.rows.length, MAX_BATCH_LINES);
  });

  it('returns explicit error codes on invalid inputs', () => {
    const empty = convertEpochInput('   ');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error.code, 'empty-input');

    const tooLong = convertEpochInput('1'.repeat(100));
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) assert.equal(tooLong.error.code, 'input-too-long');

    const invalid = convertEpochInput('12abc');
    assert.equal(invalid.ok, false);
    if (!invalid.ok) assert.equal(invalid.error.code, 'invalid-number');

    const nsFrac = convertEpochInput('1700000000.5', 'ns');
    assert.equal(nsFrac.ok, false);
    if (!nsFrac.ok) assert.equal(nsFrac.error.code, 'fraction-not-allowed');

    const huge = convertEpochInput('9'.repeat(25), 's');
    assert.equal(huge.ok, false);
    if (!huge.ok) assert.equal(huge.error.code, 'out-of-range');

    const emptyBatch = convertBatch('   \n\n  ');
    assert.equal(emptyBatch.ok, false);
    if (!emptyBatch.ok) assert.equal(emptyBatch.error.code, 'empty-batch');

    const longBatch = convertBatch('1'.repeat(100001));
    assert.equal(longBatch.ok, false);
    if (!longBatch.ok) assert.equal(longBatch.error.code, 'batch-too-long');
  });
});
