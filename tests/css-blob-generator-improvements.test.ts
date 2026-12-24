import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

describe('css-blob-generator non-ASCII selector names', () => {
  it('accepts class and id names written in non-Latin or accented letters', () => {
    for (const good of ['.ブロブ', '#형태', '.圆角', '.forme-étoile', '.blok .vořm', '.e\u0301toile']) {
      assert.equal(validateSelector(good).ok, true, `${good} should be accepted`);
      const snippet = formatBlobSnippet({ ...createDefaultConfig(), selector: good });
      assert.ok(snippet.startsWith(`${good} {\n`), `${good} should reach the snippet`);
    }
  });

  it('still rejects non-ASCII punctuation and leading digits', () => {
    for (const bad of ['.a，.b', '.a｛', '.a；', '.1é', '.-1é']) {
      assert.equal(validateSelector(bad).ok, false, `${bad} should be rejected`);
    }
  });
});

describe('css-blob-generator selector error', () => {
  it('ties the error message to the selector input', () => {
    const app = readFileSync(new URL('../src/apps/css-blob-generator/App.tsx', import.meta.url), 'utf8');
    assert.match(app, /aria-describedby=\{hasSelectorError \? errorId : undefined\}/);
    assert.match(app, /<p id=\{errorId\} role="alert">/);
  });
});
