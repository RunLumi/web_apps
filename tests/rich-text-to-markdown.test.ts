import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  MAX_INPUT_LENGTH,
  cleanPlainTextPaste,
  convertHtmlToMarkdown,
  decodeHtmlEntities,
  sanitizeUrl,
  unwrapGoogleRedirectUrl,
} from '../src/apps/rich-text-to-markdown/converter.ts';

test('worked example: Google Docs paste strips bloat and unwraps redirect', () => {
  const html =
    '<b id="docs-internal-guid-1" style="font-weight:normal;">' +
    '<h1 style="font-family:Arial;color:#111;margin:0;">Q4 Notes</h1>' +
    '<p style="margin:0;line-height:1.5;">' +
    '<span style="font-weight:700;">Ship</span> ' +
    '<a href="https://www.google.com/url?q=https%3A%2F%2Frunlumi.app%2Fdocs&sa=D">docs</a>.' +
    '</p></b>';

  const result = convertHtmlToMarkdown(html);
  assert.equal(result.markdown, '# Q4 Notes\n\n**Ship** [docs](https://runlumi.app/docs).');
  assert.equal(result.firstHeading, 'Q4 Notes');
  assert.equal(result.stats.inputBytes, 295);
  assert.equal(result.stats.outputBytes, 54);
  assert.equal(result.stats.savedBytes, 241);
  assert.equal(Math.round(result.stats.reductionRatio * 100), 82);
  assert.equal(result.stats.headings, 1);
  assert.equal(result.stats.links, 1);
  assert.equal(result.stats.redirectsUnwrapped, 1);
  assert.equal(result.stats.styleAttrsStripped, 4);
  assert.equal(
    result.stats.markupBytes +
      result.stats.styleBytes +
      result.stats.removedBlockBytes +
      result.stats.retainedContentBytes,
    result.stats.inputBytes,
  );
});

test('Google Docs root wrapper does not bold entire document while styled spans work', () => {
  const html =
    '<b id="docs-internal-guid-abc123" style="font-weight:normal;">' +
    '<p>Plain text with <span style="font-weight:700;font-style:italic">both</span> ' +
    'and <span style="text-decoration:line-through">old</span> ' +
    'and <span style="font-family:\'Courier New\',monospace">code()</span>.</p>' +
    '</b>';

  const result = convertHtmlToMarkdown(html);
  assert.equal(
    result.markdown,
    'Plain text with ***both*** and ~~old~~ and `code()`.',
  );
  assert.ok(result.stats.msoArtifactsStripped >= 1);
});

test('Microsoft Word cleanup converts MsoTitle, MsoHeading, MsoQuote, and fake lists', () => {
  const html = [
    '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Normal</w:View></w:WordDocument></xml><![endif]-->',
    '<p class="MsoTitle">Annual Report<o:p>&nbsp;</o:p></p>',
    '<p class="MsoHeading2" style="mso-margin-top-alt:auto;">Highlights</p>',
    '<p class="MsoQuote">Focus on speed.<o:p>&nbsp;</o:p></p>',
    '<p class="MsoListParagraphCxSpFirst" style="mso-list:l0 level1 lfo1;"><span>·&nbsp;</span>First item</p>',
    '<p class="MsoListParagraphCxSpMiddle" style="mso-list:l0 level2 lfo1;"><span>o&nbsp;</span>Sub item</p>',
    '<p class="MsoListParagraphCxSpLast" style="mso-list:l0 level1 lfo1;"><span>·&nbsp;</span>Second item</p>',
  ].join('\n');

  const result = convertHtmlToMarkdown(html);
  assert.equal(
    result.markdown,
    [
      '# Annual Report',
      '',
      '## Highlights',
      '',
      '> Focus on speed.',
      '',
      '- First item',
      '  - Sub item',
      '- Second item',
    ].join('\n'),
  );
  assert.equal(result.stats.commentsStripped, 1);
  assert.equal(result.stats.headings, 2);
  assert.equal(result.stats.blockquotes, 1);
  assert.equal(result.stats.lists, 1);
  assert.ok(result.stats.msoArtifactsStripped >= 5);
});

test('Word ordered fake list paragraphs preserve numbering', () => {
  const html = [
    '<p class="MsoListParagraphCxSpFirst" style="mso-list:l1 level1 lfo1;">1. Step one</p>',
    '<p class="MsoListParagraphCxSpLast" style="mso-list:l1 level1 lfo1;">2. Step two</p>',
  ].join('');
  const result = convertHtmlToMarkdown(html);
  assert.equal(result.markdown, '1. Step one\n2. Step two');
});

test('converts semantic headings, nested lists, task checkboxes, blockquotes, hr, and mark', () => {
  const html = [
    '<h2>Roadmap</h2>',
    '<p>Priority: <mark>high</mark> &mdash; ready&nbsp;now.</p>',
    '<ul>',
    '<li><input type="checkbox" checked> Ship parser</li>',
    '<li><input type="checkbox"> Add tests<ul><li>Edge cases</li></ul></li>',
    '</ul>',
    '<ol start="3"><li>Third</li><li>Fourth</li></ol>',
    '<blockquote><p>Outer</p><blockquote><p>Inner</p></blockquote></blockquote>',
    '<hr>',
  ].join('');

  const result = convertHtmlToMarkdown(html);
  assert.equal(
    result.markdown,
    [
      '## Roadmap',
      '',
      'Priority: ==high== — ready now.',
      '',
      '- [x] Ship parser',
      '- [ ] Add tests',
      '  - Edge cases',
      '',
      '3. Third',
      '4. Fourth',
      '',
      '> Outer',
      '>',
      '> > Inner',
      '',
      '---',
    ].join('\n'),
  );
  assert.equal(result.stats.blockquotes, 2);
  assert.equal(result.stats.lists, 2);
});

test('converts GFM tables with alignment, escaped pipes, and cell breaks', () => {
  const html =
    '<table><thead><tr>' +
    '<th style="text-align:left">Tool</th>' +
    '<th style="text-align:center">Format</th>' +
    '<th align="right">Saved</th>' +
    '</tr></thead><tbody><tr>' +
    '<td>A | B</td>' +
    '<td>GFM<br>v1</td>' +
    '<td>78%</td>' +
    '</tr></tbody></table>';

  const result = convertHtmlToMarkdown(html);
  assert.equal(
    result.markdown,
    [
      '| Tool | Format | Saved |',
      '| :--- | :---: | ---: |',
      '| A \\| B | GFM<br>v1 | 78% |',
    ].join('\n'),
  );
  assert.equal(result.stats.tables, 1);
});

test('code blocks detect language and widen fence when content has triple backticks', () => {
  const html =
    '<pre><code class="language-markdown">```js\nconst ok = true;\n```</code></pre>';
  const result = convertHtmlToMarkdown(html);
  assert.equal(
    result.markdown,
    '````markdown\n```js\nconst ok = true;\n```\n````',
  );
  assert.equal(result.stats.codeBlocks, 1);
});

test('strips dangerous blocks and sanitizes unsafe URLs', () => {
  const html =
    '<div>' +
    '<script>alert("xss")</script>' +
    '<style>body{color:red}</style>' +
    '<iframe src="https://runlumi.app/frame"></iframe>' +
    '<p>Safe <a href="javascript:alert(1)">bad</a> and ' +
    '<a href="https://www.google.com/url?q=javascript%3Aalert(1)">bad-redirect</a> ' +
    '<img src="data:text/html,<script>x</script>" alt="blocked">' +
    '<img src="https://runlumi.app/cover.png" alt="Cover" title="Hero"></p>' +
    '</div>';

  const result = convertHtmlToMarkdown(html);
  assert.equal(
    result.markdown,
    'Safe bad and bad-redirect blocked![Cover](https://runlumi.app/cover.png "Hero")',
  );
  assert.equal(result.stats.dangerousBlocksStripped, 3);
  assert.equal(result.stats.links, 0);
  assert.equal(result.stats.images, 1);
});

test('supports formatting options: setext, *, __, reference links, offset, wrap, stripImages, frontmatter', () => {
  const html =
    '<h1>Doc Title</h1>' +
    '<h2>Sub</h2>' +
    '<p><strong>Bold</strong> word one two three four five six seven eight nine ten eleven twelve thirteen fourteen.</p>' +
    '<ul><li>Item <a href="https://runlumi.app/a">A</a> and <a href="https://runlumi.app/b" title="B">B</a></li></ul>' +
    '<p><img src="https://runlumi.app/pic.png" alt="Pic"></p>';

  const result = convertHtmlToMarkdown(html, {
    headingStyle: 'setext',
    bulletMarker: '*',
    strongMarker: '__',
    linkStyle: 'reference',
    headingOffset: 1,
    wrapWidth: 80,
    stripImages: true,
    includeFrontmatter: true,
  });

  assert.ok(result.markdown.startsWith('---\ntitle: "Doc Title"\n'));
  assert.ok(result.markdown.includes('Doc Title\n---------'));
  assert.ok(result.markdown.includes('### Sub'));
  assert.ok(result.markdown.includes('__Bold__'));
  assert.ok(result.markdown.includes('* Item [A][1] and [B][2]'));
  assert.ok(!result.markdown.includes('![Pic]'));
  assert.ok(result.markdown.includes('[1]: https://runlumi.app/a'));
  assert.ok(result.markdown.includes('[2]: https://runlumi.app/b "B"'));

  const paragraphLine = result.markdown
    .split('\n')
    .find((line) => line.startsWith('__Bold__'));
  assert.ok(paragraphLine && paragraphLine.length <= 80);
});

test('heading offset clamps at H6 and typography normalization can be toggled', () => {
  const html = '<h5>Deep</h5><p>“Quoted” &amp; ‘single’</p>';
  const normalized = convertHtmlToMarkdown(html, {
    headingOffset: 2,
    normalizeTypography: true,
  });
  assert.equal(normalized.markdown, '###### Deep\n\n"Quoted" & \'single\'');

  const preserved = convertHtmlToMarkdown(html, {
    headingOffset: 0,
    normalizeTypography: false,
  });
  assert.equal(preserved.markdown, '##### Deep\n\n“Quoted” & ‘single’');
});

test('handles entities, invalid code points, empty input, and oversized input limit', () => {
  assert.equal(decodeHtmlEntities('A &amp; &#66; &#x43; &#xD800; &#9999999;'), 'A & B C  ');
  assert.equal(sanitizeUrl('javascript:void(0)'), '');
  assert.equal(sanitizeUrl('https://runlumi.app/x'), 'https://runlumi.app/x');
  assert.equal(sanitizeUrl('/docs/start'), '/docs/start');
  assert.deepEqual(
    unwrapGoogleRedirectUrl('https://www.google.com/url?q=https%3A%2F%2Frunlumi.app%2Fok&sa=D'),
    { url: 'https://runlumi.app/ok', unwrapped: true },
  );

  const empty = convertHtmlToMarkdown('   \n  ');
  assert.equal(empty.markdown, '');
  assert.equal(empty.stats.inputBytes, 0);
  assert.equal(empty.stats.reductionRatio, 0);

  assert.throws(
    () => convertHtmlToMarkdown('a'.repeat(MAX_INPUT_LENGTH + 1)),
    (err: unknown) => err instanceof Error && err.message === 'limit',
  );
});

test('cleanPlainTextPaste wraps paragraphs and escapes raw angle brackets', () => {
  const html = cleanPlainTextPaste('“Hello” <world>\nLine 2\n\nSecond paragraph');
  const result = convertHtmlToMarkdown(html);
  assert.equal(result.markdown, '"Hello" <world>  \nLine 2\n\nSecond paragraph');
});

test('byte breakdown sums exactly to inputBytes on complex hybrid document', () => {
  const html =
    '<!-- comment --><style>p{color:#000}</style>' +
    '<div style="color:#111;font-family:Inter"><p>Hello <b>world</b>!</p></div>';
  const result = convertHtmlToMarkdown(html);
  const { markupBytes, styleBytes, removedBlockBytes, retainedContentBytes, inputBytes } =
    result.stats;
  assert.equal(markupBytes + styleBytes + removedBlockBytes + retainedContentBytes, inputBytes);
});

test('all EN and VI starter samples convert cleanly with bloat stripped and zero XSS leakage', () => {
  for (const locale of ['en', 'vi'] as const) {
    const raw = readFileSync(
      new URL(`../src/apps/rich-text-to-markdown/locales/${locale}.json`, import.meta.url),
      'utf8',
    );
    const data = JSON.parse(raw) as { ui: Record<string, string> };
    for (const key of ['sampleDocs', 'sampleWord', 'sampleBlog'] as const) {
      const result = convertHtmlToMarkdown(data.ui[key]);
      assert.ok(result.markdown.length > 0, `${locale}.${key} should emit Markdown`);
      assert.ok(result.stats.reductionRatio > 0.3, `${locale}.${key} should strip >30% bloat`);
      assert.ok(!result.markdown.includes('<script'), `${locale}.${key} leaked script`);
      assert.ok(!result.markdown.includes('mso-'), `${locale}.${key} leaked mso-`);
      assert.ok(!result.markdown.includes('google.com/url'), `${locale}.${key} leaked redirect`);
      assert.equal(
        result.stats.markupBytes +
          result.stats.styleBytes +
          result.stats.removedBlockBytes +
          result.stats.retainedContentBytes,
        result.stats.inputBytes,
      );
    }
  }
});
