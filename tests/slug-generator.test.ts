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
    assert.equal(slugifyLine('Đà Nẵng Tips & Tricks', { lowercase: false }), 'Da-Nang-Tips-and-Tricks');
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
    assert.equal(slugifyLine('Top 10 Tips for 2026', { stripNumbers: true }), 'top-tips-for');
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
    assert.equal(truncateSlug('tips-and-tricks-for-fast-web-apps', 18, '-', true), 'tips-and-tricks');
    assert.equal(
      truncateSlug('tips-and-tricks-for-fast-web-apps', 18, '-', false),
      'tips-and-tricks-fo',
    );
    assert.equal(truncateSlug('supercalifragilistic', 10, '-', true), 'supercalif');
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

  it('limits the slug only; a path prefix and suffix are added outside maxLength', () => {
    const res = generateSlugs('Long Article Title', {
      maxLength: 14,
      smartTrim: true,
      prefix: '/blog/',
      suffix: '.html',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.entries[0].slug, 'long-article');
    assert.ok(res.entries[0].slug.length <= 14);
    assert.equal(res.outputs.plain, '/blog/long-article.html');
    assert.equal(res.entries[0].length, '/blog/long-article.html'.length);
    assert.ok(res.entries[0].length > 14);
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

  it('escapes Markdown label characters and percent-encodes unsafe link destinations', () => {
    const res = generateSlugs('Save *now* & <later> [draft] snake_case', { prefix: '/my blog (2026)/' });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(
      res.outputs.markdown,
      '- [Save \\*now\\* \\& \\<later\\> \\[draft\\] snake\\_case](/my%20blog%20%282026%29/save-now-and-later-draft-snake-case)',
    );
    assert.equal(res.outputs.plain, '/my blog (2026)/save-now-and-later-draft-snake-case');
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

describe('astral characters (two UTF-16 units each)', () => {
  // U+20000 and U+20001 are CJK extension B ideographs: each is one character but two units.
  it('truncates on whole characters and never leaves a lone surrogate', () => {
    const out = truncateSlug('\u{20000}\u{20001}\u{20002}', 2, '-', false);
    assert.equal(out, '\u{20000}\u{20001}');
    assert.equal(Array.from(out).join(''), out);
  });

  it('smart trim cuts at the separator after an astral character', () => {
    assert.equal(
      slugifyLine('\u{20000}\u{20001} \u{20002}\u{20003}', { maxLength: 4 }),
      '\u{20000}\u{20001}',
    );
  });

  it('counts each astral character once in length and in duplicate suffixes', () => {
    const res = generateSlugs('\u{20000}\u{20001}\u{20002}\n\u{20000}\u{20001}\u{20002}', {
      maxLength: 4,
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.entries[0].slug, '\u{20000}\u{20001}\u{20002}');
      assert.equal(res.entries[1].slug, '\u{20000}\u{20001}-2');
      assert.equal(res.entries[1].length, 4);
      assert.equal(res.entries[1].isDuplicate, true);
    }
  });
});

describe('kana and Hangul keep their letters', () => {
  it('keeps Japanese voiced and semi-voiced kana whole', () => {
    // NFD would split が into か plus a combining voiced mark; the mark must stay.
    assert.equal(transliterateText('がっこう ぱん'), 'がっこう ぱん');
    assert.equal(transliterateText('ゔ'), 'ゔ');
  });

  it('recomposes Hangul syllables and still strips Latin accents', () => {
    assert.equal(transliterateText('한국어'), '한국어');
    assert.equal(transliterateText('café'), 'cafe');
  });
});

describe('marks on Indic, Thai and other non-Latin letters stay with their letters', () => {
  it('keeps Devanagari vowel signs and virama through transliteration and in slugs', () => {
    assert.equal(transliterateText('हिन्दी'), 'हिन्दी');
    assert.equal(slugifyLine('हिन्दी वेब'), 'हिन्दी-वेब');
  });

  it('keeps Thai vowel and tone marks in words', () => {
    assert.equal(transliterateText('กิน น้ำ'), 'กิน น้ำ');
    assert.equal(slugifyLine('กิน น้ำ'), 'กิน-น้ำ');
  });

  it('keeps Arabic harakat on their letters', () => {
    assert.equal(transliterateText('\u0628\u064E\u062A\u064E'), '\u0628\u064E\u062A\u064E');
  });

  it('keeps a Thai vowel sign and drops an accent stacked on the same letter', () => {
    assert.equal(transliterateText('กิ\u0301'), 'กิ');
  });

  it('keeps Indic words whole through the full pipeline, including duplicate suffixes', () => {
    const res = generateSlugs('हिन्दी\nहिन्दी');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.deepEqual(
      res.entries.map((e) => e.slug),
      ['हिन्दी', 'हिन्दी-2'],
    );
  });
});

describe('Latin accents and the explicit letter map are unchanged', () => {
  it('strips Vietnamese tone and vowel marks', () => {
    assert.equal(transliterateText('Tiếng Việt'), 'Tieng Viet');
    assert.equal(slugifyLine('Tiếng Việt'), 'tieng-viet');
  });

  it('keeps the rest of the explicit letter map', () => {
    assert.equal(transliterateText('ðþ ıħŧ ŋĸ ĳﬁ'), 'dth iht nk ijfi');
  });

  it('strips Greek tonos', () => {
    assert.equal(transliterateText('Ελλάδα'), 'Ελλαδα');
  });

  it('drops a combining mark that has no letter before it', () => {
    assert.equal(slugifyLine('2\u0301026 tips'), '2026-tips');
    assert.equal(slugifyLine('tips \u0301 tricks'), 'tips-tricks');
    assert.equal(slugifyLine('tips \u3099 tricks'), 'tips-tricks');
  });
});
