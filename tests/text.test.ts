import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clipText } from '../src/lib/text.ts';

test('clipText returns short text unchanged and cuts long text at the limit', () => {
  assert.equal(clipText('abc', 3), 'abc');
  assert.equal(clipText('abcdef', 3), 'abc');
  assert.equal(clipText('', 0), '');
});

test('clipText never leaves half of a surrogate pair at the end', () => {
  const emoji = '😀'; // two UTF-16 code units
  assert.equal(clipText('a' + emoji, 2), 'a');
  assert.equal(clipText('a' + emoji, 3), 'a' + emoji);
  assert.equal(clipText(emoji + emoji, 3), emoji);
  assert.equal(clipText(emoji + 'b', 2), emoji);
});
