import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_SAMPLE,
  MAX_INPUT_BYTES,
  escapeCsvField,
  generateSlugs,
  slugifyLine,
  transliterateText,
  truncateSlug,
} from '../src/apps/slug-generator/slug.ts';

describe('slug-generator', () => {
  it('converts the worked example accurately', () => {
    const res = generateSlugs('Hướng dẫn tối ưu SEO 2026');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.entries[0].slug, 'huong-dan-toi-uu-seo-2026');
    assert.equal(res.entries[0].length, 25);
    assert.equal(res.outputs.plain, 'huong-dan-toi-uu-seo-2026');
  });

  it('transliterates Vietnamese đ/Đ, German ß, Polish ł, Nordic ø/æ/å, and French œ', () => {
    assert.equal(slugifyLine('Đà Nẵng & đường phố'), 'da-nang-and-duong-pho');
    assert.equal(slugifyLine('Größe & Qualität'), 'grosse-and-qualitat');
    assert.equal(slugifyLine('Łódź i Wrocław'), 'lodz-i-wroclaw');
    assert.equal(slugifyLine('Ærø & Ålesund'), 'aero-and-alesund');
    assert.equal(slugifyLine('Cœur de bœuf'), 'coeur-de-boeuf');
    assert.equal(transliterateText('Đường ß Łøæå Œ'), 'Duong ss Loaea OE');
  });

  it('respects lowercase=false while preserving transliterated case', () => {
    assert.equal(
      slugifyLine('Đà Nẵng Tips & Tricks', { lowercase: false }),
      'Da-Nang-Tips-and-Tricks',
    );
    assert.equal(slugifyLine('Łódź', { lowercase: false }), 'Lodz');
  });

  it('supports separator options (-, _, .)', () => {
    assert.equal(slugifyLine('Fast Web Apps', { separator: '-' }), 'fast-web-apps');
    assert.equal(slugifyLine('Fast Web Apps', { separator: '_' }), 'fast_web_apps');
    assert.equal(slugifyLine('Fast Web Apps', { separator: '.' }), 'fast.web.apps');
  });

  it('toggles & expansion and number stripping', () => {
    assert.equal(
      slugifyLine('Tips & Tricks for 2026', { expandAmpersand: true }),
      'tips-and-tricks-for-2026',
    );
    assert.equal(
      slugifyLine('Tips & Tricks for 2026', { expandAmpersand: false }),
      'tips-tricks-for-2026',
    );
    assert.equal(
      slugifyLine('Top 10 Tips for 2026', { stripNumbers: true }),
      'top-tips-for',
    );
  });

  it('removes English stop words when enabled', () => {
    assert.equal(
      slugifyLine('The Ultimate Guide to a Fast Web App', { removeStopWords: true }),
      'ultimate-guide-fast-web-app',
    );
    assert.equal(
      slugifyLine('Tips & Tricks for Fast Web Apps', {
        removeStopWords: true,
        expandAmpersand: true,
      }),
      'tips-tricks-fast-web-apps',
    );
  });

  it('truncates slugs with smart word-boundary trim and hard trim', () => {
    assert.equal(
      truncateSlug('tips-and-tricks-for-fast-web-apps', 20, '-', true),
      'tips-and-tricks-for',
    );
    assert.equal(
      truncateSlug('tips-and-tricks-for-fast-web-apps', 20, '-', false),
      'tips-and-tricks-for',
    );
    assert.equal(
      truncateSlug('tips-and-tricks-for-fast-web-apps', 18, '-', true),
      'tips-and-tricks',
    );
    assert.equal(
      truncateSlug('tips-and-tricks-for-fast-web-apps', 18, '-', false),
      'tips-and-tricks-fo',
    );
    assert.equal(
      truncateSlug('supercalifragilistic', 10, '-', true),
      'supercalif',
    );
  });

  it('deduplicates collisions (-2, -3) and avoids clashing with existing numbered slugs', () => {
    const res = generateSlugs('Post\nPost\nPost\nPost 2\nPost');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.deepEqual(
      res.entries.map((e) => e.slug),
      ['post', 'post-2', 'post-3', 'post-2-2', 'post-4'],
    );
    assert.equal(res.stats.total, 5);
    assert.equal(res.stats.duplicates, 4);

    const noDedupe = generateSlugs('Post\nPost\nPost', { deduplicate: false });
    assert.equal(noDedupe.ok, true);
    if (!noDedupe.ok) return;
    assert.deepEqual(
      noDedupe.entries.map((e) => e.slug),
      ['post', 'post', 'post'],
    );
    assert.equal(noDedupe.stats.duplicates, 2);
  });

  it('keeps deduplicated slugs within maxLength', () => {
    const res = generateSlugs('Long Article Title\nLong Article Title', {
      maxLength: 14,
      smartTrim: true,
      deduplicate: true,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.entries[0].slug, 'long-article');
    assert.equal(res.entries[1].slug, 'long-article-2');
    assert.ok(res.entries[1].slug.length <= 14);
  });

  it('applies prefix and suffix consistently across plain, markdown, and csv outputs', () => {
    const res = generateSlugs('Hello World\nHello World', {
      prefix: '/blog/',
      suffix: '.html',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.outputs.plain, '/blog/hello-world.html\n/blog/hello-world-2.html');
    assert.equal(
      res.outputs.markdown,
      '- [Hello World](/blog/hello-world.html)\n- [Hello World](/blog/hello-world-2.html)',
    );
    assert.equal(
      res.outputs.csv,
      'original,slug,length\nHello World,/blog/hello-world.html,22\nHello World,/blog/hello-world-2.html,24',
    );
  });

  it('escapes RFC-4180 CSV fields properly', () => {
    assert.equal(escapeCsvField('simple'), 'simple');
    assert.equal(escapeCsvField('a, b'), '"a, b"');
    assert.equal(escapeCsvField('He said "Hi"'), '"He said ""Hi"""');
    const res = generateSlugs('Coffee, Tea & "Snacks"');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(
      res.outputs.csv,
      'original,slug,length\n"Coffee, Tea & ""Snacks""",coffee-tea-and-snacks,21',
    );
  });

  it('handles default sample including Vietnamese, German, &, and duplicate collision', () => {
    const res = generateSlugs(DEFAULT_SAMPLE);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.deepEqual(
      res.entries.map((e) => e.slug),
      [
        'huong-dan-toi-uu-seo-2026',
        'grosse-and-qualitat',
        'tips-and-tricks-for-fast-web-apps',
        'tips-and-tricks-for-fast-web-apps-2',
      ],
    );
    assert.equal(res.stats.duplicates, 1);
  });

  it('handles empty or whitespace-only input cleanly', () => {
    const res = generateSlugs('   \n\n\t  ');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.entries.length, 0);
    assert.equal(res.outputs.plain, '');
    assert.equal(res.outputs.csv, '');
    assert.equal(res.outputs.markdown, '');
  });

  it('rejects inputs exceeding 500 KB UTF-8 limit', () => {
    const asciiTooBig = 'a'.repeat(MAX_INPUT_BYTES + 1);
    const resAscii = generateSlugs(asciiTooBig);
    assert.equal(resAscii.ok, false);
    if (!resAscii.ok) {
      assert.equal(resAscii.error, 'INPUT_TOO_LARGE');
    }

    // Multi-byte UTF-8 check (đ is 2 bytes in UTF-8)
    const utf8TooBig = 'đ'.repeat(MAX_INPUT_BYTES / 2 + 1);
    const resUtf8 = generateSlugs(utf8TooBig);
    assert.equal(resUtf8.ok, false);
    if (!resUtf8.ok) {
      assert.equal(resUtf8.error, 'INPUT_TOO_LARGE');
    }
  });
});
