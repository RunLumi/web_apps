import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const app = readFileSync(
  new URL('../src/apps/reading-time-calculator/App.tsx', import.meta.url),
  'utf8',
);

describe('reading-time-calculator target error accessibility', () => {
  it('describes the target input with the error only while the error is shown', () => {
    assert.match(app, /aria-describedby=\{\s*target\.invalid\s*\?\s*targetErrorId\s*:\s*undefined\s*\}/);
  });

  it('gives the visible error that id under the same condition', () => {
    assert.match(app, /const\s+targetErrorId\s*=\s*useId\(\)/);
    assert.match(
      app,
      /\{\s*target\.invalid\s*&&\s*\(?\s*<p\s+id=\{\s*targetErrorId\s*\}\s+role="alert"\s*>\s*\{\s*ui\.errorInvalidTarget\s*\}/,
    );
  });
});
