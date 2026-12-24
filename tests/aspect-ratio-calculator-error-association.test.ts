import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const source = readFileSync(
  new URL('../src/apps/aspect-ratio-calculator/App.tsx', import.meta.url),
  'utf8',
);

const inputs = [...source.matchAll(/<input\b[\s\S]*?\/>/g)]
  .map((match) => match[0])
  .filter((tag) => /inputMode="decimal"/.test(tag));

const fields = [
  ['widthInput', 'width', 'baseErrorId'],
  ['heightInput', 'height', 'baseErrorId'],
  ['targetWidthInput', 'targetWidth', 'resizeErrorId'],
  ['targetHeightInput', 'targetHeight', 'resizeErrorId'],
] as const;

describe('aspect-ratio-calculator validation errors', () => {
  for (const [state, field, errorId] of fields) {
    it(`marks the ${field} input invalid and points it at its error`, () => {
      const tag = inputs.find((input) => new RegExp(`value=\\{${state}\\}`).test(input));
      assert.ok(tag, `no input bound to ${state}`);
      assert.match(tag, new RegExp(`aria-invalid=\\{\\s*invalidField\\s*===\\s*'${field}'`));
      assert.match(
        tag,
        new RegExp(
          `aria-describedby=\\{\\s*invalidField\\s*===\\s*'${field}'\\s*\\?\\s*${errorId}\\s*:\\s*undefined`,
        ),
      );
    });
  }

  it('gives each error message the id the inputs refer to', () => {
    assert.match(source, /<p\s+id=\{\s*baseErrorId\s*\}\s+role="alert"/);
    assert.match(source, /<p\s+id=\{\s*resizeErrorId\s*\}\s+role="alert"/);
  });
});
