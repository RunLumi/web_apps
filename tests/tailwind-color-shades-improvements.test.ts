import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateShadeScale, roundContrast } from '../src/apps/tailwind-color-shades/shades.ts';

test('a ratio just under a WCAG threshold is not rounded up into a pass', () => {
  // #0078d7 on white is 4.4989:1, which fails the 4.5:1 AA minimum.
  const base = generateShadeScale('#0078d7').find((s) => s.isBase)!;
  assert.equal(base.contrastWhite, 4.49);
  assert.equal(base.wcagWhite, 'large');
  assert.equal(roundContrast(2.9968), 2.99);
  assert.equal(roundContrast(6.9958), 6.99);
  // Ratios that do not cross a threshold still round to the nearest hundredth.
  assert.equal(roundContrast(6.287528), 6.29);
  assert.equal(roundContrast(4.5), 4.5);
});

test('export format choices are toggle buttons, not tabs without tab panels', () => {
  const app = readFileSync(
    new URL('../src/apps/tailwind-color-shades/App.tsx', import.meta.url),
    'utf8',
  );
  assert.doesNotMatch(app, /role="tab(list)?"|aria-selected/);
  assert.match(app, /role="group"\s+aria-label=\{ui\.exportHeading\}/);
  assert.equal((app.match(/aria-pressed=\{active\}/g) ?? []).length, 2);
});

const appSource = () =>
  readFileSync(new URL('../src/apps/tailwind-color-shades/App.tsx', import.meta.url), 'utf8');

test('a failed swatch copy clears the earlier "Copied" notice', () => {
  const handler = appSource().match(/const handleSwatchClick = [\s\S]*?\n {2}\};/)![0];
  const failurePath = handler.slice(handler.indexOf('catch'));
  assert.match(failurePath, /setCopiedHex\(null\)/);
  assert.match(failurePath, /setCopyFailed\(true\)/);
});

test('the invalid hex message is linked to the hex code field', () => {
  const app = appSource();
  assert.match(app, /aria-describedby=\{isInvalidHex \? hexErrorId : undefined\}/);
  assert.match(app, /<p id=\{hexErrorId\} role="alert"/);
});
