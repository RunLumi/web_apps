import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SAMPLE,
  SERP_BUDGETS,
  TRUNCATION_SUFFIX,
  analyzeSerpSnippet,
  buildMetaTagsHtml,
  escapeHtml,
  formatBreadcrumb,
  getCharWidthPx,
  measureTextPx,
  parseUrlBreadcrumb,
  tokenizeKeywordMatches,
  truncateAtPixelWidth,
} from '../src/apps/serp-snippet-preview/serp.ts';

test('character width metrics distinguish narrow, wide, and CJK fullwidth glyphs', () => {
  const narrowI = measureTextPx('iiiiiiiiii', 'title');
  const narrowL = measureTextPx('llllllllll', 'title');
  const wideW = measureTextPx('WWWWWWWWWW', 'title');
  const wideM = measureTextPx('MMMMMMMMMM', 'title');
  const wideAt = measureTextPx('@@@@@@@@@@', 'title');
  const cjk = measureTextPx('日本語テスト漢字仮名', 'title');

  assert.equal(narrowI, 44);
  assert.equal(narrowL, 44);
  assert.equal(wideW, 189);
  assert.equal(wideM, 167);
  assert.equal(wideAt, 203);
  assert.equal(cjk, 200);

  assert.ok(narrowI < wideM);
  assert.ok(wideM < wideW);
  assert.ok(wideW < cjk);

  assert.ok(getCharWidthPx('i', 'snippet') < getCharWidthPx('W', 'snippet'));
  assert.equal(getCharWidthPx('漢', 'snippet'), 14);
  assert.equal(getCharWidthPx('\u0301', 'title'), 0);
  assert.equal(measureTextPx('e\u0301', 'title'), measureTextPx('e', 'title'));
});

test('truncateAtPixelWidth enforces 580 px title and 920 px / 680 px description budgets at word boundaries', () => {
  const longTitle =
    'Complete Beginner Guide to Search Engine Optimization Title Tag Width Measurements and Best Practices for Web Apps';
  const titleTrunc = truncateAtPixelWidth(longTitle, SERP_BUDGETS.desktop.titleMaxPx, 'title');

  assert.equal(titleTrunc.truncated, true);
  assert.ok(titleTrunc.text.endsWith(TRUNCATION_SUFFIX));
  assert.ok(titleTrunc.widthPx <= SERP_BUDGETS.desktop.titleMaxPx);
  assert.ok(!titleTrunc.text.includes('  '));

  const longDesc =
    'Learn how proportional Arial font metrics determine whether your search engine snippet displays in full on desktop and mobile devices without losing key calls to action near the end of your meta description.';
  const desktopDescTrunc = truncateAtPixelWidth(
    longDesc,
    SERP_BUDGETS.desktop.descriptionMaxPx,
    'snippet',
  );
  const mobileDescTrunc = truncateAtPixelWidth(
    longDesc,
    SERP_BUDGETS.mobile.descriptionMaxPx,
    'snippet',
  );

  assert.equal(desktopDescTrunc.truncated, true);
  assert.ok(desktopDescTrunc.text.endsWith(TRUNCATION_SUFFIX));
  assert.ok(desktopDescTrunc.widthPx <= SERP_BUDGETS.desktop.descriptionMaxPx);

  assert.equal(mobileDescTrunc.truncated, true);
  assert.ok(mobileDescTrunc.text.endsWith(TRUNCATION_SUFFIX));
  assert.ok(mobileDescTrunc.widthPx <= SERP_BUDGETS.mobile.descriptionMaxPx);
  assert.ok(mobileDescTrunc.text.length < desktopDescTrunc.text.length);

  // Short text must not be truncated
  const short = truncateAtPixelWidth('Short title', 580, 'title');
  assert.equal(short.truncated, false);
  assert.equal(short.text, 'Short title');

  // Single unbroken token exceeding budget falls back cleanly to character truncation
  const singleWord = 'supercalifragilisticexpialidocious'.repeat(3);
  const singleTrunc = truncateAtPixelWidth(singleWord, 200, 'title');
  assert.equal(singleTrunc.truncated, true);
  assert.ok(singleTrunc.text.endsWith(TRUNCATION_SUFFIX));
  assert.ok(singleTrunc.widthPx <= 200);
});

test('worked example matches exact DEFAULT_SAMPLE metrics in desktop and mobile views', () => {
  const desktop = analyzeSerpSnippet({ ...DEFAULT_SAMPLE, device: 'desktop' });
  const mobile = analyzeSerpSnippet({ ...DEFAULT_SAMPLE, device: 'mobile' });

  assert.equal(desktop.titleChars, 54);
  assert.equal(desktop.titlePx, 540);
  assert.equal(desktop.titlePercent, 93);
  assert.equal(desktop.titleStatus, 'good');
  assert.equal(desktop.titlePreview.truncated, false);

  assert.equal(desktop.descriptionChars, 132);
  assert.equal(desktop.descriptionPx, 847);
  assert.equal(desktop.descriptionPercent, 92);
  assert.equal(desktop.descriptionStatus, 'good');
  assert.equal(desktop.descriptionPreview.truncated, false);

  assert.equal(mobile.descriptionPx, 847);
  assert.equal(mobile.descriptionStatus, 'over');
  assert.equal(mobile.descriptionPreview.truncated, true);
  assert.equal(mobile.descriptionPreview.widthPx, 652);
  assert.ok(mobile.descriptionPreview.text.endsWith('compare …'));
});

test('formatBreadcrumb and parseUrlBreadcrumb normalize valid URLs and reject unsafe schemes', () => {
  assert.equal(
    formatBreadcrumb('https://runlumi.app/webapps/image-compressor'),
    'runlumi.app › webapps › image-compressor',
  );
  assert.equal(
    formatBreadcrumb('https://www.Example.COM/blog/hello%20world/'),
    'example.com › blog › hello world',
  );
  assert.equal(
    formatBreadcrumb('runlumi.app/webapps/serp-snippet-preview'),
    'runlumi.app › webapps › serp-snippet-preview',
  );
  assert.equal(formatBreadcrumb(''), '');

  const jsScheme = parseUrlBreadcrumb('javascript:alert(1)');
  assert.equal(jsScheme.valid, false);
  assert.equal(jsScheme.display, '');

  const malformed = parseUrlBreadcrumb('not a url');
  assert.equal(malformed.valid, false);
  assert.equal(malformed.display, '');
});

test('tokenizeKeywordMatches highlights case-insensitively and safely escapes regex metacharacters', () => {
  const segments = tokenizeKeywordMatches(
    'Learn C++ (free) tips and $10 tools for C++.',
    'c++ (free) $10',
  );
  const highlighted = segments.filter((s) => s.highlight).map((s) => s.text);
  assert.deepEqual(highlighted, ['C++', '(free)', '$10', 'C++']);
  assert.equal(segments.map((s) => s.text).join(''), 'Learn C++ (free) tips and $10 tools for C++.');

  // Empty query leaves text unhighlighted
  assert.deepEqual(tokenizeKeywordMatches('Plain text', ''), [
    { text: 'Plain text', highlight: false },
  ]);
  assert.deepEqual(tokenizeKeywordMatches('', 'seo'), []);

  // Regex special chars must not match unrelated characters
  const dotTest = tokenizeKeywordMatches('aXb and a.b', 'a.b');
  assert.deepEqual(
    dotTest.filter((s) => s.highlight).map((s) => s.text),
    ['a.b'],
  );
});

test('escapeHtml and buildMetaTagsHtml escape HTML entities cleanly', () => {
  assert.equal(escapeHtml(`<script>"a" & 'b'</script>`), '&lt;script&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/script&gt;');

  const html = buildMetaTagsHtml(
    'Best <SEO> Tools & "Tips" — 2026',
    `Compare 'free' tools <here> & save time.`,
    'https://runlumi.app/webapps/serp-snippet-preview?a=1&b=2',
  );

  assert.equal(
    html,
    [
      '<title>Best &lt;SEO&gt; Tools &amp; &quot;Tips&quot; — 2026</title>',
      '<meta name="description" content="Compare &#39;free&#39; tools &lt;here&gt; &amp; save time.">',
      '<link rel="canonical" href="https://runlumi.app/webapps/serp-snippet-preview?a=1&amp;b=2">',
    ].join('\n'),
  );

  // Invalid canonical URL is omitted rather than rendered
  const noCanonical = buildMetaTagsHtml('Title', 'Desc', 'javascript:alert(1)');
  assert.ok(!noCanonical.includes('canonical'));
});

test('date prefix consumes description pixel budget and empty inputs stay safe', () => {
  const withoutDate = analyzeSerpSnippet({
    title: 'Sample',
    url: 'https://example.com',
    description: 'Simple concise meta description text.',
    date: '',
    keyword: '',
    device: 'desktop',
  });
  const withDate = analyzeSerpSnippet({
    title: 'Sample',
    url: 'https://example.com',
    description: 'Simple concise meta description text.',
    date: 'Apr 19, 2026',
    keyword: '',
    device: 'desktop',
  });

  assert.equal(withoutDate.datePrefixPx, 0);
  assert.ok(withDate.datePrefixPx > 0);
  assert.ok(withDate.descriptionPx > withoutDate.descriptionPx);
  assert.equal(withDate.descriptionPx, withDate.datePrefixPx + withDate.descriptionRawPx);

  const empty = analyzeSerpSnippet({
    title: '',
    url: '',
    description: '',
    date: '',
    keyword: '',
    device: 'desktop',
  });
  assert.equal(empty.titlePx, 0);
  assert.equal(empty.titleChars, 0);
  assert.equal(empty.titleStatus, 'empty');
  assert.equal(empty.descriptionPx, 0);
  assert.equal(empty.descriptionStatus, 'empty');
  assert.equal(empty.breadcrumb.valid, true);
  assert.equal(empty.breadcrumb.display, '');
});

test('a date without a description stays empty, while a short description does not', () => {
  const base = { title: '', url: '', keyword: '', device: 'desktop' as const };
  const dateOnly = analyzeSerpSnippet({ ...base, description: '  ', date: 'Apr 19, 2026' });
  assert.equal(dateOnly.descriptionStatus, 'empty');
  assert.ok(dateOnly.datePrefixPx > 0);
  assert.equal(dateOnly.descriptionPreview.truncated, false);

  const oneChar = analyzeSerpSnippet({ ...base, description: 'a', date: 'Apr 19, 2026' });
  assert.equal(oneChar.descriptionStatus, 'short');

  const long = analyzeSerpSnippet({ ...base, description: 'word '.repeat(120), date: '' });
  assert.equal(long.descriptionStatus, 'over');
});

test('with a date, the description status and truncation agree at the pixel limit', () => {
  const base = { title: '', url: '', keyword: '', device: 'desktop' as const };
  const words = (count: number) => 'word '.repeat(40).slice(0, count);
  // Rounded as one string this was 920 px against a 920 px limit: cut, yet reading "good".
  const over = analyzeSerpSnippet({
    ...base,
    date: 'May 1, 2026',
    description: `${words(102)}WWWWWWWWW`,
  });
  // This one used to read "over" while the preview was not cut.
  const fits = analyzeSerpSnippet({
    ...base,
    date: 'Sep 9, 2024',
    description: `${words(101)}mmmmmmmmmmm`,
  });
  assert.equal(over.descriptionStatus, 'over');
  assert.equal(over.descriptionPreview.truncated, true);
  assert.equal(fits.descriptionStatus, 'good');
  assert.equal(fits.descriptionPreview.truncated, false);
  for (const result of [over, fits]) {
    assert.equal(result.descriptionStatus === 'over', result.descriptionPreview.truncated);
    assert.equal(result.descriptionPx, result.datePrefixPx + result.descriptionRawPx);
  }
});
