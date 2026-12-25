import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MAX_URL_LENGTH, buildUtmUrl } from '../src/apps/utm-link-builder/utm.ts';

// The copied link is the output, so the limit must hold for the tagged URL, not only the base URL.
const base = 'https://example.com/';
const query = '?utm_source=newsletter&utm_medium=email&utm_campaign=spring_launch';
const input = { source: 'newsletter', medium: 'email', campaign: 'spring_launch' };

describe('utm-link-builder tagged URL length', () => {
  it('accepts a tagged link of exactly the limit', () => {
    const path = 'a'.repeat(MAX_URL_LENGTH - base.length - query.length);
    const result = buildUtmUrl({ baseUrl: base + path, ...input });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.url.length, MAX_URL_LENGTH);
  });

  it('rejects a tagged link one character over the limit while the base URL still fits', () => {
    const path = 'a'.repeat(MAX_URL_LENGTH - base.length - query.length + 1);
    const baseUrl = base + path;
    assert.ok(baseUrl.length <= MAX_URL_LENGTH, 'the base URL alone is within the limit');
    assert.deepEqual(buildUtmUrl({ baseUrl, ...input }), { ok: false, error: 'URL_TOO_LONG' });
  });

  it('counts the parameters that the app adds to the base URL', () => {
    const result = buildUtmUrl({
      baseUrl: base + 'b'.repeat(1900),
      source: 'x'.repeat(200),
      medium: 'y'.repeat(200),
      campaign: 'z'.repeat(200),
      term: 'w'.repeat(200),
    });
    assert.deepEqual(result, { ok: false, error: 'URL_TOO_LONG' });
  });
});
