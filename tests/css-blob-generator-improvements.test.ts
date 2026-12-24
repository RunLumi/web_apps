import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultConfig,
  formatBlobSnippet,
  validateSelector,
} from '../src/apps/css-blob-generator/blob.ts';

describe('css-blob-generator selector input', () => {
  it('accepts compound, descendant, list and common pseudo selectors', () => {
    for (const good of [
      'div.blob',
      '.hero .blob',
      '.card > .blob',
      '#a.b + .c ~ div',
      '.blob, .shape',
      '.blob:hover',
      '.hero::before',
      'a.blob:focus-visible::after',
    ]) {
      assert.equal(validateSelector(good).ok, true, `${good} should be accepted`);
      const snippet = formatBlobSnippet({ ...createDefaultConfig(), selector: good });
      assert.ok(snippet.startsWith(`${good} {\n`), `${good} should reach the snippet`);
    }
  });

  it('still rejects input that would break the rule', () => {
    for (const bad of [
      '.a {',
      '.a}',
      '.a;b',
      '.a,',
      ',.a',
      '.a >',
      '> .a',
      '.a..b',
      '.a .-1',
      'div.1a',
      ':hover',
      '.a:hovr',
      '.a::before.b',
      '.a/*',
    ]) {
      assert.equal(validateSelector(bad).ok, false, `${bad} should be rejected`);
    }
  });

  it('treats only CSS whitespace as a separator', () => {
    for (const bad of ['.a\u00a0.b', '.a\u000b.b', '.a\ufeff.b', '.a,\u3000.b']) {
      assert.equal(validateSelector(bad).ok, false, `${JSON.stringify(bad)} should be rejected`);
    }
    for (const good of ['.a\t.b', '.a\n.b', '.a ,\r\n.b']) {
      assert.equal(validateSelector(good).ok, true, `${JSON.stringify(good)} should be accepted`);
    }
  });
});
