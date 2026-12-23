import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_MD_LENGTH,
  escapeHtml,
  parseMarkdown,
  renderHtml,
  sanitizeUrl,
  slugifyHeading,
  toHtml,
} from '../src/apps/markdown-to-html/markdown.ts';

test('heading slugs keep letters from every script and drop only punctuation', () => {
  assert.equal(slugifyHeading('Release Notes'), 'release-notes');
  assert.equal(slugifyHeading('Café déjà vu!'), 'cafe-deja-vu');
  assert.equal(slugifyHeading('Straße & Größe'), 'straße-große');
  assert.equal(slugifyHeading('Привет, мир!'), 'привет-мир');
  assert.equal(slugifyHeading('はじめに'), 'はじめに');
  assert.equal(slugifyHeading('ばんごう 42'), 'ばんごう-42');
  assert.equal(slugifyHeading('快速入门'), '快速入门');
  assert.equal(slugifyHeading('시작하기'), '시작하기');
  assert.equal(slugifyHeading('---'), 'section');
  assert.equal(slugifyHeading('🚀 !!'), 'section');
});

test('duplicate non-Latin headings still get unique ids', () => {
  const res = toHtml('# 시작\n\n## 시작', { headingIds: true });
  assert.ok(res.html.includes('<h1 id="시작">'), res.html);
  assert.ok(res.html.includes('<h2 id="시작-1">'), res.html);
});

test('link and image titles stay out of the URL and become title attributes', () => {
  const link = toHtml('[docs](https://runlumi.app "Lumi home")');
  assert.ok(
    link.html.includes(
      '<a href="https://runlumi.app" title="Lumi home" rel="noopener noreferrer">docs</a>',
    ),
    link.html,
  );
  const single = toHtml("[docs](/docs/start 'Start here')");
  assert.ok(single.html.includes('<a href="/docs/start" title="Start here">docs</a>'), single.html);
  const angled = toHtml('[docs](<mailto:a@b.co> (Mail))');
  assert.ok(angled.html.includes('<a href="mailto:a@b.co" title="Mail">docs</a>'), angled.html);
  const image = toHtml('![Logo](https://runlumi.app/logo.png "Lumi logo")');
  assert.ok(
    image.html.includes('<img src="https://runlumi.app/logo.png" alt="Logo" title="Lumi logo">'),
    image.html,
  );
});

test('a link title cannot carry an unsafe URL or turn plain text into a broken link', () => {
  const unsafe = toHtml('[click](javascript:alert(1) "x")');
  assert.ok(!unsafe.html.includes('<a '), unsafe.html);
  assert.ok(unsafe.html.includes('click'), unsafe.html);
  const notATitle = toHtml('[docs](https://runlumi.app see here)');
  assert.ok(!notATitle.html.includes('<a '), notATitle.html);
  assert.ok(notATitle.html.includes('docs'), notATitle.html);
});

test('heading ids stay unique when a suffixed id matches a later heading', () => {
  const res = toHtml('# Intro\n\n## Intro 1\n\n## Intro', { headingIds: true });
  assert.ok(res.html.includes('<h1 id="intro">Intro</h1>'), res.html);
  assert.ok(res.html.includes('<h2 id="intro-1">Intro 1</h2>'), res.html);
  assert.ok(res.html.includes('<h2 id="intro-2">Intro</h2>'), res.html);
});

test('relative links cannot point at another host', () => {
  assert.equal(sanitizeUrl('/docs/start'), '/docs/start');
  assert.equal(sanitizeUrl('//evil.example/path'), null);
  assert.equal(sanitizeUrl('/\\evil.example'), null);
  assert.equal(sanitizeUrl('/\\\\evil.example'), null);
  const res = toHtml('[docs](/\\evil.example) and [start](/docs/start)');
  assert.ok(!res.html.includes('evil.example'), res.html);
  assert.ok(res.html.includes('href="/docs/start"'), res.html);
});

test('worked example matches exact output and stats', () => {
  const md = '# Release Notes\n\nShip **safe** [docs](https://runlumi.app).';
  const res = toHtml(md, { headingIds: true });
  assert.equal(
    res.html,
    '<h1 id="release-notes">Release Notes</h1>\n<p>Ship <strong>safe</strong> <a href="https://runlumi.app" rel="noopener noreferrer">docs</a>.</p>',
  );
  assert.equal(res.headings, 1);
  assert.equal(res.words, 5);
});

test('headings h1-h6, optional slug IDs, duplicate deduplication, and Vietnamese slugs', () => {
  const md = [
    '# Heading 1',
    '## Heading 2',
    '### Heading 3',
    '#### Heading 4',
    '##### Heading 5',
    '###### Heading 6',
    '## Intro',
    '## Intro',
    '## Tiêu đề mẫu',
  ].join('\n');

  const withoutIds = toHtml(md, { headingIds: false });
  assert.ok(withoutIds.html.includes('<h1>Heading 1</h1>'));
  assert.ok(withoutIds.html.includes('<h6>Heading 6</h6>'));
  assert.ok(!withoutIds.html.includes(' id="'));
  assert.equal(withoutIds.headings, 9);

  const withIds = toHtml(md, { headingIds: true });
  assert.ok(withIds.html.includes('<h1 id="heading-1">Heading 1</h1>'));
  assert.ok(withIds.html.includes('<h6 id="heading-6">Heading 6</h6>'));
  assert.ok(withIds.html.includes('<h2 id="intro">Intro</h2>'));
  assert.ok(withIds.html.includes('<h2 id="intro-1">Intro</h2>'));
  assert.ok(withIds.html.includes('<h2 id="tieu-de-mau">Tiêu đề mẫu</h2>'));
});

test('inline bold, italic, strikethrough, inline code, and snake_case preservation', () => {
  const md =
    'Use **bold**, __strong__, *italic*, _em_, ~~old~~, `code`, ``a `b` c``, and keep my_var_name literal.';
  const { html } = toHtml(md);
  assert.equal(
    html,
    '<p>Use <strong>bold</strong>, <strong>strong</strong>, <em>italic</em>, <em>em</em>, <del>old</del>, <code>code</code>, <code>a `b` c</code>, and keep my_var_name literal.</p>',
  );
});

test('nested bold and italic inline formatting', () => {
  assert.equal(
    toHtml('**bold and *italic***').html,
    '<p><strong>bold and <em>italic</em></strong></p>',
  );
  assert.equal(
    toHtml('*italic and **bold***').html,
    '<p><em>italic and <strong>bold</strong></em></p>',
  );
  assert.equal(
    toHtml('***bold italic***').html,
    '<p><strong><em>bold italic</em></strong></p>',
  );
});

test('unordered lists, ordered lists, nested lists, and GFM task lists', () => {
  const md = [
    '- [x] Completed task',
    '- [ ] Open task',
    '  - Nested bullet',
    '',
    '3. Third item',
    '4. Fourth item',
  ].join('\n');

  const { html } = toHtml(md);
  assert.ok(html.includes('<ul>'));
  assert.ok(html.includes('<li class="task-list-item"><input type="checkbox" disabled checked> Completed task</li>'));
  assert.ok(
    html.includes(
      '<li class="task-list-item"><input type="checkbox" disabled> Open task\n<ul>\n  <li>Nested bullet</li>\n</ul>\n</li>',
    ),
  );
  assert.ok(html.includes('<ol start="3">'));
  assert.ok(html.includes('  <li>Third item</li>'));
  assert.ok(html.includes('  <li>Fourth item</li>'));
});

test('fenced code blocks escape raw HTML and sanitize language class', () => {
  const md = [
    '```ts',
    'const x = "<script>alert(1)</script>";',
    '```',
    '',
    '```" onclick="alert(1)',
    'plain',
    '```',
  ].join('\n');

  const { html } = toHtml(md);
  assert.ok(
    html.includes('<pre><code class="language-ts">const x = &quot;&lt;script&gt;alert(1)&lt;/script&gt;&quot;;</code></pre>'),
  );
  assert.ok(!html.includes('onclick='));
  assert.ok(!html.includes('<script>'));
});

test('blockquotes and horizontal rules', () => {
  const md = '> Quoted **line**\n> \n> Second line\n\n---\n\n***';
  const { html } = toHtml(md);
  assert.ok(html.includes('<blockquote>\n<p>Quoted <strong>line</strong></p>\n<p>Second line</p>\n</blockquote>'));
  assert.equal(html.match(/<hr>/g)?.length, 2);
});

test('GFM pipe tables with alignments and escaped pipes', () => {
  const md = [
    '| Name | Score | Notes |',
    '| :--- | :---: | ---: |',
    '| Alice | 100 | a \\| b |',
    '| Bob | 95 | ok |',
  ].join('\n');

  const { html } = toHtml(md);
  assert.ok(html.includes('<th style="text-align: left">Name</th>'));
  assert.ok(html.includes('<th style="text-align: center">Score</th>'));
  assert.ok(html.includes('<th style="text-align: right">Notes</th>'));
  assert.ok(html.includes('<td style="text-align: right">a | b</td>'));
  assert.ok(html.includes('<td style="text-align: center">95</td>'));
});

test('XSS payloads and unsafe URL schemes are escaped or stripped', () => {
  const payloads = [
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<iframe src="https://evil.example"></iframe>',
    '[x](javascript:alert(1))',
    '[x](  JaVaScRiPt:alert(1) )',
    '[x](data:text/html,<script>alert(1)</script>)',
    '[x](vbscript:msgbox(1))',
    '[x](//evil.example/phish)',
    '![alt](javascript:alert(1))',
    '![alt](data:image/svg+xml,<svg onload=alert(1)>)',
  ].join('\n\n');

  const { html } = toHtml(payloads);
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<iframe'));
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('<a '));
  assert.ok(!/javascript:/i.test(html));
  assert.ok(!/vbscript:/i.test(html));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('<p>x</p>'));
  assert.ok(html.includes('<p>alt</p>'));
});

test('safe URL allowlist permits https, http, mailto, #fragment, and relative /', () => {
  assert.equal(sanitizeUrl('https://runlumi.app/docs'), 'https://runlumi.app/docs');
  assert.equal(sanitizeUrl('http://example.com'), 'http://example.com');
  assert.equal(sanitizeUrl('mailto:hi@example.com'), 'mailto:hi@example.com');
  assert.equal(sanitizeUrl('#section-1'), '#section-1');
  assert.equal(sanitizeUrl('/guides/start'), '/guides/start');

  assert.equal(sanitizeUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeUrl('java\tscript:alert(1)'), null);
  assert.equal(sanitizeUrl('data:text/html,hi'), null);
  assert.equal(sanitizeUrl('vbscript:1'), null);
  assert.equal(sanitizeUrl('//evil.com'), null);

  const md = '[Anchor](#top) · [Local](/about) · [Mail](mailto:a@b.co) · ![Pic](https://runlumi.app/logo.png)';
  const { html } = toHtml(md);
  assert.ok(html.includes('<a href="#top">Anchor</a>'));
  assert.ok(html.includes('<a href="/about">Local</a>'));
  assert.ok(html.includes('<a href="mailto:a@b.co">Mail</a>'));
  assert.ok(html.includes('<img src="https://runlumi.app/logo.png" alt="Pic">'));
});

test('fullDocument wraps in HTML5 boilerplate with escaped title', () => {
  const blocks = parseMarkdown('# Hello');
  const html = renderHtml(blocks, {
    fullDocument: true,
    headingIds: true,
    title: 'My <Doc> & "Notes"',
  });
  assert.ok(html.startsWith('<!doctype html>\n<html>\n<head>'));
  assert.ok(html.includes('<title>My &lt;Doc&gt; &amp; &quot;Notes&quot;</title>'));
  assert.ok(html.includes('<body>\n<h1 id="hello">Hello</h1>\n</body>\n</html>'));
  assert.equal(escapeHtml(`a&b<c>d"e'f`), 'a&amp;b&lt;c&gt;d&quot;e&#39;f');
});

test('MAX_MD_LENGTH enforces 500,000-character limit', () => {
  const atLimit = 'a'.repeat(MAX_MD_LENGTH);
  const parsed = parseMarkdown(atLimit);
  assert.equal(parsed.length, 1);

  const overLimit = 'a'.repeat(MAX_MD_LENGTH + 1);
  assert.throws(() => parseMarkdown(overLimit), { message: 'limit' });
  assert.throws(() => toHtml(overLimit), { message: 'limit' });
});
