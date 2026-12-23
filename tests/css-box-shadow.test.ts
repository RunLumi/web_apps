import { test } from 'node:test';
import assert from 'node:assert/strict';
import { css, initial, parseHash, serialize, stateFromHash } from '../src/apps/css-box-shadow/shadow.ts';

const link = (
  x: string,
  y: string,
  blur: string,
  spread: string,
  alpha: string,
  color = '102a43',
  inset = '0',
) => [x, y, blur, spread, alpha, color, inset].join(',');

test('every slider edge is accepted and one unit beyond is rejected', () => {
  const low = parseHash(link('-60', '-60', '0', '-40', '0'));
  assert.deepEqual([low?.x, low?.y, low?.blur, low?.spread, low?.alpha], [-60, -60, 0, -40, 0]);
  const high = parseHash(link('60', '60', '120', '40', '100'));
  assert.deepEqual([high?.x, high?.y, high?.blur, high?.spread, high?.alpha], [60, 60, 120, 40, 100]);
  assert.equal(parseHash(link('61', '0', '0', '0', '0')), null);
  assert.equal(parseHash(link('0', '-61', '0', '0', '0')), null);
  assert.equal(parseHash(link('0', '0', '121', '0', '0')), null);
  assert.equal(parseHash(link('0', '0', '0', '41', '0')), null);
  assert.equal(parseHash(link('0', '0', '0', '-41', '0')), null);
  assert.equal(parseHash(link('0', '0', '0', '0', '101')), null);
  assert.equal(parseHash(link('0', '0', '0', '0', '-1')), null);
});

test('malformed numbers, colors and field counts are rejected', () => {
  assert.equal(parseHash(link('+5', '0', '0', '0', '0')), null);
  assert.equal(parseHash(link('1000', '0', '0', '0', '0')), null);
  assert.equal(parseHash(link('1.5', '0', '0', '0', '0')), null);
  assert.equal(parseHash(link('', '0', '0', '0', '0')), null);
  assert.equal(parseHash(link('0', '0', '0', '0', '0', '#102a43')), null);
  assert.equal(parseHash(link('0', '0', '0', '0', '0', '102a4')), null);
  assert.equal(parseHash(link('0', '0', '0', '0', '0', '102a4g')), null);
  assert.equal(parseHash(link('0', '0', '0', '0', '0', '102a43', '2')), null);
  assert.equal(parseHash('0,12,28,-6,24,102a43'), null);
  assert.equal(parseHash(link('0', '12', '28', '-6', '24') + ',0'), null);
});

test('uppercase hex colors are accepted and the default settings round-trip', () => {
  assert.equal(parseHash(link('0', '0', '0', '0', '0', 'AABBCC'))?.color, '#AABBCC');
  assert.deepEqual(parseHash(serialize(initial)), initial);
  assert.equal(css(initial), '0px 12px 28px -6px rgb(16 42 67 / 24%)');
});

test('css() writes rgb channels, opacity and the inset keyword in the shorthand order', () => {
  assert.equal(css(initial), '0px 12px 28px -6px rgb(16 42 67 / 24%)');
  assert.equal(css({ ...initial, inset: true }), 'inset 0px 12px 28px -6px rgb(16 42 67 / 24%)');
  assert.equal(
    css({ ...initial, color: '#FFFFFF', alpha: 0 }),
    '0px 12px 28px -6px rgb(255 255 255 / 0%)',
  );
  assert.equal(
    css({ ...initial, x: -60, y: 60, blur: 120, spread: 40, alpha: 100 }),
    '-60px 60px 120px 40px rgb(16 42 67 / 100%)',
  );
});

test('an empty fragment restores the defaults and a malformed link is flagged', () => {
  assert.deepEqual(stateFromHash(''), { shadow: initial, invalid: false });
  assert.deepEqual(stateFromHash(link('5', '-6', '0', '0', '50', 'AABBCC', '1')), {
    shadow: { x: 5, y: -6, blur: 0, spread: 0, alpha: 50, color: '#AABBCC', inset: true },
    invalid: false,
  });
  assert.deepEqual(stateFromHash('0,12,28'), { shadow: initial, invalid: true });
});
