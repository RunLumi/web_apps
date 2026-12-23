import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  drift,
  formatSpeedFactor,
  malformedStamps,
  resolveDrift,
  shift,
} from '../src/apps/subtitle-shifter/shift.ts';

const cue = '1\n00:00:01,000 --> 00:00:02,000\nHi';

test('drift form flags only the timestamps that fail to parse', () => {
  // Valid cases: a comma, a dot and surrounding spaces all parse.
  assert.deepEqual(malformedStamps(['00:00:03,250', '00:00:02.500 ', ' 00:00:06,000', '00:00:05,500']), [
    false,
    false,
    false,
    false,
  ]);
  // Failure paths: seconds of 61, text, and a missing millisecond field each fail on their own.
  assert.deepEqual(malformedStamps(['00:00:03,250', '00:00:61,000', 'soon', '00:00:05']), [
    false,
    true,
    true,
    true,
  ]);
});

test('the drift speed factor keeps four decimals with the locale decimal separator', () => {
  assert.equal(formatSpeedFactor('en', 1.04), '1.0400×');
  assert.equal(formatSpeedFactor('de', 1.04), '1,0400×');
  assert.equal(formatSpeedFactor('ro', 0.5), '0,5000×');
  assert.equal(formatSpeedFactor('ja', 2), '2.0000×');
});

test('offsets accept exactly 24 hours in either direction and reject one millisecond more', () => {
  assert.equal(shift(cue, 86_400_000).text, '1\r\n24:00:01,000 --> 24:00:02,000\r\nHi\r\n');
  const dropped = shift(cue, -86_400_000);
  assert.equal(dropped.removed, 1);
  assert.equal(dropped.text, '');
  assert.throws(() => shift(cue, 86_400_001), /offset/);
  assert.throws(() => shift(cue, -86_400_001), /offset/);
  assert.throws(() => shift(cue, Number.NaN), /offset/);
});

test('the 1 MB limit counts UTF-8 bytes, so 500,001 two-byte characters are rejected', () => {
  assert.throws(() => shift('é'.repeat(500_001), 0), /size/);
  assert.throws(() => shift('1\n00:00:01,000 --> 00:00:02,000\n' + 'a'.repeat(1_000_000), 0), /size/);
});

test('a cue that ends exactly at zero is removed, while one ending 1 ms later is clipped', () => {
  const exact = shift(cue, -2000);
  assert.equal(exact.removed, 1);
  assert.equal(exact.clipped, 0);
  const oneMoreMillisecond = shift(cue, -1999);
  assert.equal(oneMoreMillisecond.removed, 0);
  assert.equal(oneMoreMillisecond.clipped, 1);
  assert.equal(oneMoreMillisecond.text, '1\r\n00:00:00,000 --> 00:00:00,001\r\nHi\r\n');
});

test('a zero-length cue is kept and shifted, while a reversed cue is still rejected', () => {
  assert.equal(
    shift('1\n00:00:05,000 --> 00:00:05,000\nHi', 1000).text,
    '1\r\n00:00:06,000 --> 00:00:06,000\r\nHi\r\n',
  );
  assert.equal(shift('1\n00:00:00,500 --> 00:00:00,500\nHi', -500).removed, 1);
  assert.throws(() => shift('1\n00:00:05,000 --> 00:00:04,000\nHi', 0), /format/);
});

test('the preview never ends with half of a surrogate pair', () => {
  // The 1,200-unit preview cut falls between the two halves of an emoji in the cue text.
  const long = '1\n00:00:01,000 --> 00:00:02,000\n' + 'a'.repeat(1165) + '😀' + 'b'.repeat(50);
  const { preview } = shift(long, 0);
  assert.equal(preview.length, 1199);
  assert.doesNotMatch(preview, /[\uD800-\uDBFF]$/);
});

test('a zero-length cue that lands exactly on zero is removed and listed for review', () => {
  const landsOnZero = shift('1\n00:00:02,000 --> 00:00:02,000\nHi', -2000);
  assert.equal(landsOnZero.removed, 1);
  assert.equal(landsOnZero.clipped, 0);
  assert.equal(landsOnZero.count, 0);
  assert.deepEqual(landsOnZero.changes, [
    { id: '1', before: '00:00:02,000 – 00:00:02,000', after: null },
  ]);
  assert.equal(landsOnZero.text, '');

  const withSurvivor = shift(
    '1\n00:00:02,000 --> 00:00:02,000\nHi\n\n2\n00:00:03,000 --> 00:00:04,000\nYo',
    -2000,
  );
  assert.equal(withSurvivor.removed, 1);
  assert.equal(withSurvivor.clipped, 0);
  assert.equal(withSurvivor.changes.length, 1);
  assert.equal(withSurvivor.text, '1\r\n00:00:01,000 --> 00:00:02,000\r\nYo\r\n');
});

test('whitespace-only lines next to blank lines still separate cues, and a malformed cue after them is rejected', () => {
  const first = '1\n00:00:01,000 --> 00:00:02,000\nHi';
  const second = '2\n00:00:03,000 --> 00:00:04,000\nYo';
  assert.equal(
    shift(first + '\n\n \n' + second, 0).text,
    '1\r\n00:00:01,000 --> 00:00:02,000\r\nHi\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\nYo\r\n',
  );
  assert.equal(shift(first + '\n \n\t\n' + second, 0).count, 2);
  assert.throws(() => shift(first + '\n\n \n2\nnot a time\nYo', 0), /format/);
});

test('two-point drift maps anchor timestamps exactly and interpolates linearly', () => {
  const srt = [
    '1\n00:00:02,000 --> 00:00:04,000\nStart',
    '2\n00:00:06,000 --> 00:00:08,000\nMid',
    '3\n00:00:10,000 --> 00:00:12,000\nEnd',
  ].join('\n\n');
  const res = drift(
    srt,
    { source: '00:00:02,000', target: '00:00:01,000' },
    { source: '00:00:10,000', target: '00:00:13,000' },
  );
  assert.equal(res.scale, 1.5);
  assert.equal(res.startOffsetMs, -1000);
  assert.equal(res.endOffsetMs, 3000);
  assert.equal(
    res.text,
    [
      '1\r\n00:00:01,000 --> 00:00:04,000\r\nStart',
      '2\r\n00:00:07,000 --> 00:00:10,000\r\nMid',
      '3\r\n00:00:13,000 --> 00:00:16,000\r\nEnd',
    ].join('\r\n\r\n') + '\r\n',
  );
});

test('two-point drift matches real 24 to 25 fps speedup over an hour', () => {
  const srt = '1\n01:00:00,000 --> 01:00:02,000\nHour mark';
  const res = drift(
    srt,
    { source: '00:00:00,000', target: '00:00:00,000' },
    { source: '01:00:00,000', target: '00:57:36,000' },
  );
  assert.equal(res.scale, 0.96);
  assert.equal(res.text, '1\r\n00:57:36,000 --> 00:57:37,920\r\nHour mark\r\n');
});

test('two-point drift with equal offsets matches constant shift byte-for-byte', () => {
  const srt =
    '1\n00:00:03,250 --> 00:00:05,000\nOne\n\n2\n00:00:06,000 --> 00:00:08,500\nTwo';
  const byShift = shift(srt, -750);
  const byDrift = drift(
    srt,
    { source: '00:00:03,250', target: '00:00:02,500' },
    { source: '00:00:06,000', target: '00:00:05,250' },
  );
  assert.equal(byDrift.text, byShift.text);
  assert.equal(byDrift.scale, 1);
  assert.equal(byDrift.startOffsetMs, -750);
  assert.equal(byDrift.endOffsetMs, -750);
});

test('two-point drift clips and removes cues shifted before zero for review', () => {
  const srt =
    '1\n00:00:00,500 --> 00:00:01,500\nEarly\n\n2\n00:00:02,000 --> 00:00:04,000\nCross\n\n3\n00:00:10,000 --> 00:00:12,000\nLater';
  const res = drift(
    srt,
    { source: '00:00:02,000', target: '00:00:00,000' },
    { source: '00:00:10,000', target: '00:00:08,000' },
  );
  // Cue 1 shifts to [-1500, -500] (removed); cue 2 shifts to [0, 2000] (kept, not clipped).
  assert.equal(res.removed, 1);
  assert.equal(res.clipped, 0);
  assert.equal(res.count, 2);
  assert.equal(res.changes[0].after, null);

  const clippedRes = drift(
    srt,
    { source: '00:00:02,500', target: '00:00:00,000' },
    { source: '00:00:10,500', target: '00:00:08,000' },
  );
  assert.equal(clippedRes.removed, 1);
  assert.equal(clippedRes.clipped, 1);
  assert.equal(clippedRes.changes[1].after, '00:00:00,000 – 00:00:01,500');
});

test('two-point drift accepts dot decimal separators and enforces speed bounds', () => {
  const okMin = resolveDrift(
    { source: '00:00:00.000', target: '00:00:00.000' },
    { source: '00:00:10.000', target: '00:00:05.000' },
  );
  assert.equal(okMin.scale, 0.5);

  const okMax = resolveDrift(
    { source: '00:00:00,000', target: '00:00:00,000' },
    { source: '00:00:10,000', target: '00:00:20,000' },
  );
  assert.equal(okMax.scale, 2.0);

  assert.throws(
    () =>
      resolveDrift(
        { source: '00:00:00,000', target: '00:00:00,000' },
        { source: '00:00:10,000', target: '00:00:04,999' },
      ),
    /syncRange/,
  );
  assert.throws(
    () =>
      resolveDrift(
        { source: '00:00:00,000', target: '00:00:00,000' },
        { source: '00:00:10,000', target: '00:00:20,001' },
      ),
    /syncRange/,
  );
});

test('two-point drift rejects malformed, equal, or reversed anchor timestamps', () => {
  assert.throws(
    () =>
      resolveDrift(
        { source: '00:60:00,000', target: '00:00:00,000' },
        { source: '00:00:10,000', target: '00:00:10,000' },
      ),
    /timestamp/,
  );
  assert.throws(
    () =>
      resolveDrift(
        { source: '00:00:10,000', target: '00:00:00,000' },
        { source: '00:00:10,000', target: '00:00:10,000' },
      ),
    /syncOrder/,
  );
  assert.throws(
    () =>
      resolveDrift(
        { source: '00:00:20,000', target: '00:00:00,000' },
        { source: '00:00:10,000', target: '00:00:10,000' },
      ),
    /syncOrder/,
  );
  assert.throws(
    () =>
      resolveDrift(
        { source: '00:00:00,000', target: '00:00:10,000' },
        { source: '00:00:10,000', target: '00:00:05,000' },
      ),
    /syncOrder/,
  );
});

const LOCALE_DIR = new URL('../src/apps/subtitle-shifter/locales/', import.meta.url);
const loadPack = (file: string) => JSON.parse(readFileSync(new URL(file, LOCALE_DIR), 'utf8'));
const packFiles = () => readdirSync(LOCALE_DIR).filter((file) => file.endsWith('.json'));

test('the English worked example: -750 ms moves a cue from 00:00:03,250 to 00:00:02,500', () => {
  // The offset field starts at -750, the same number the example tells people to enter.
  assert.equal(
    shift('1\n00:00:03,250 --> 00:00:04,000\nSpeech', -750).text,
    '1\r\n00:00:02,500 --> 00:00:03,250\r\nSpeech\r\n',
  );
});

test('two-point drift keeps nothing when every cue lands before zero', () => {
  // Failure path behind the "No subtitles remain" message: the cue is removed and listed.
  const res = drift(
    '1\n00:00:00,500 --> 00:00:01,500\nEarly',
    { source: '00:00:02,000', target: '00:00:00,000' },
    { source: '00:00:10,000', target: '00:00:08,000' },
  );
  assert.equal(res.count, 0);
  assert.equal(res.removed, 1);
  assert.equal(res.text, '');
});

test('every locale pack has a drift-specific empty line that differs from the offset line', () => {
  for (const file of packFiles()) {
    const { ui } = loadPack(file);
    assert.equal(typeof ui.emptyDrift, 'string', file + ' has no emptyDrift');
    assert.ok(ui.emptyDrift.trim().length > 0, file + ' emptyDrift is blank');
    assert.notEqual(ui.emptyDrift, ui.empty, file + ' repeats the offset message');
  }
});

test('every locale keeps subtitle-shifter titles within 60 and descriptions within 155 characters', () => {
  for (const file of packFiles()) {
    const { title, description } = loadPack(file);
    assert.ok(
      title.length > 0 && title.length <= 60,
      file + ' title has ' + title.length + ' characters',
    );
    assert.ok(
      description.length > 0 && description.length <= 155,
      file + ' description has ' + description.length + ' characters',
    );
  }
});

test('the app shows the drift message only in two-point mode', () => {
  const app = readFileSync(new URL('../src/apps/subtitle-shifter/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /mode === 'drift' \? ui\.emptyDrift : ui\.empty/);
});
