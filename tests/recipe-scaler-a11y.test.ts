import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const source = readFileSync(new URL('../src/apps/recipe-scaler/App.tsx', import.meta.url), 'utf8');

describe('recipe-scaler servings validation accessibility', () => {
  it('marks only the invalid servings input and links it to the error message', () => {
    for (const [value, valid] of [
      ['originalInput', 'validOriginal'],
      ['targetInput', 'validTarget'],
    ]) {
      const input = source.match(/<input\b[\s\S]*?\/>/g)?.find((tag) => tag.includes(`{${value}}`));
      assert.ok(input, `${value} input not found`);
      assert.match(input, new RegExp(`aria-invalid=\\{\\s*!${valid}\\s*\\}`));
      assert.match(
        input,
        new RegExp(`aria-describedby=\\{\\s*${valid}\\s*\\?\\s*undefined\\s*:\\s*errorId\\s*\\}`),
      );
    }
    assert.match(source, /<p\s+id=\{errorId\}\s+role="alert"\s*>\s*\{ui\.errorServings\}/);
  });
});
