import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  css,
  cssLayers,
  initial,
  layersFromHash,
  MAX_LAYERS,
  moveLayer,
  parseHash,
  parseLayersHash,
  serialize,
  serializeLayers,
  stateFromHash,
} from '../src/apps/css-box-shadow/shadow.ts';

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

test('multi-layer links round-trip, preserve single-layer compatibility, and reject invalid/oversized lists', () => {
  const second = { ...initial, y: 4, blur: 8, alpha: 18, inset: true };
  assert.equal(serializeLayers([initial]), serialize(initial));
  const encoded = serializeLayers([initial, second]);
  assert.deepEqual(parseLayersHash(encoded), [initial, second]);
  assert.equal(
    cssLayers([initial, second]),
    '0px 12px 28px -6px rgb(16 42 67 / 24%), inset 0px 4px 8px -6px rgb(16 42 67 / 18%)',
  );
  assert.deepEqual(layersFromHash(''), { layers: [initial], invalid: false });
  assert.deepEqual(layersFromHash(serialize(initial)), { layers: [initial], invalid: false });
  assert.deepEqual(layersFromHash(encoded), { layers: [initial, second], invalid: false });

  const tooMany = Array(MAX_LAYERS + 1)
    .fill(serialize(initial))
    .join(';');
  assert.equal(parseLayersHash(tooMany), null);
  assert.equal(parseLayersHash(`${serialize(initial)};bad`), null);
  assert.equal(parseLayersHash(`${serialize(initial)};`), null);
  assert.equal(parseLayersHash('x'.repeat(241)), null);
  assert.deepEqual(layersFromHash(tooMany), { layers: [initial], invalid: true });
});

test('moveLayer reorders immutably and ignores out-of-range indices', () => {
  const a = { ...initial, y: 1 };
  const b = { ...initial, y: 2 };
  const c = { ...initial, y: 3 };
  const original = [a, b, c];
  assert.deepEqual(moveLayer(original, 2, 0), [c, a, b]);
  assert.deepEqual(moveLayer(original, 0, 2), [b, c, a]);
  assert.deepEqual(moveLayer(original, -1, 1), original);
  assert.deepEqual(moveLayer(original, 0, 3), original);
  assert.deepEqual(moveLayer(original, 1, 1), original);
  assert.deepEqual(original, [a, b, c]);
});

test('all 15 css-box-shadow locales provide translated layer UI labels', () => {
  const dir = new URL('../src/apps/css-box-shadow/locales/', import.meta.url);
  const en = JSON.parse(readFileSync(new URL('en.json', dir), 'utf8'));
  const keys = ['layers', 'addLayer', 'moveUp', 'moveDown', 'removeLayer', 'layerLabel'];
  const ids = [
    'de',
    'el',
    'en',
    'es-419',
    'es-es',
    'fr',
    'it',
    'ja',
    'ko',
    'nl',
    'pt-br',
    'pt-pt',
    'vi',
    'zh-hans',
    'zh-hant',
  ];
  for (const id of ids) {
    const loc = JSON.parse(readFileSync(new URL(`${id}.json`, dir), 'utf8'));
    for (const key of keys) {
      assert.ok(typeof loc.ui[key] === 'string' && loc.ui[key].trim().length > 0, `${id}.${key}`);
      if (id !== 'en') assert.notEqual(loc.ui[key], en.ui[key], `${id}.${key}`);
    }
  }
});
