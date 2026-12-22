import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shift } from '../src/apps/subtitle-shifter/shift.ts';

const cue = '1\n00:00:01,000 --> 00:00:02,000\nHi';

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
