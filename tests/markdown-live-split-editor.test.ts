import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyToolbarAction,
  computeStats,
  escapeHtml,
  exportStandaloneHtml,
  extractDocumentTitle,
  extractOutline,
  getLineCharOffset,
  getTemplateContent,
  isValidWordGoal,
  MAX_UPLOAD_BYTES,
  parseInline,
  parseMarkdown,
  renderBlocksToHtml,
  sanitizeFilename,
  sanitizeHref,
  slugifyHeading,
  toggleTaskCheckbox,
  validateUpload,
} from '../src/apps/markdown-live-split-editor/editor.ts';

test('parseMarkdown handles GFM headings, deduplicated slugs, and inline formatting', () => {
  const md = [
    '# Setup',
    '## Setup',
    '### Tiếng Việt có dấu',
    'Hello **bold**, *italic*, ~~gone~~, and `code`.',
  ].join('\n');

  const blocks = parseMarkdown(md);
  assert.equal(blocks.length, 4);

  const h1 = blocks[0];
  const h2 = blocks[1];
  const h3 = blocks[2];
  assert.equal(h1.type, 'heading');
  assert.equal(h2.type, 'heading');
  assert.equal(h3.type, 'heading');
  if (h1.type === 'heading' && h2.type === 'heading' && h3.type === 'heading') {
    assert.equal(h1.slug, 'setup');
    assert.equal(h2.slug, 'setup-2');
    assert.equal(h3.slug, 'tieng-viet-co-dau');
  }

  const para = blocks[3];
  assert.equal(para.type, 'paragraph');
  if (para.type === 'paragraph') {
    assert.ok(para.children.some((n) => n.type === 'strong'));
    assert.ok(para.children.some((n) => n.type === 'em'));
    assert.ok(para.children.some((n) => n.type === 'del'));
    assert.ok(para.children.some((n) => n.type === 'code' && n.value === 'code'));
  }
});

test('parseMarkdown handles GFM tables with alignments and escaped pipes', () => {
  const md = [
    '| Name | Align | Value |',
    '| :--- | :---: | ---: |',
    '| A \\| B | center | 42 |',
  ].join('\n');

  const blocks = parseMarkdown(md);
  assert.equal(blocks.length, 1);
  const table = blocks[0];
  assert.equal(table.type, 'table');
  if (table.type === 'table') {
    assert.deepEqual(table.alignments, ['left', 'center', 'right']);
    assert.equal(table.headers.length, 3);
    assert.equal(table.rows.length, 1);
    const firstCell = table.rows[0][0];
    assert.equal(firstCell[0].type, 'text');
    if (firstCell[0].type === 'text') {
      assert.equal(firstCell[0].value, 'A | B');
    }
  }
});

test('parseMarkdown handles nested lists, task lists, blockquotes, hr, and fenced code', () => {
  const md = [
    '> Quoted line',
    '>',
    '> - [x] Nested task',
    '',
    '- Parent',
    '  - Child',
    '    - Grandchild',
    '',
    '---',
    '',
    '```ts',
    '- [ ] Not a real task',
    '```',
  ].join('\n');

  const blocks = parseMarkdown(md);
  assert.equal(blocks[0].type, 'blockquote');
  assert.equal(blocks[1].type, 'list');
  if (blocks[1].type === 'list') {
    assert.equal(blocks[1].items[0].children.length, 1);
    assert.equal(blocks[1].items[0].children[0].items[0].children.length, 1);
  }
  assert.equal(blocks[2].type, 'hr');
  assert.equal(blocks[3].type, 'code');
  if (blocks[3].type === 'code') {
    assert.equal(blocks[3].lang, 'ts');
    assert.equal(blocks[3].value, '- [ ] Not a real task');
  }
});

test('sanitizeHref and inline parser block javascript:, data:, and obfuscated schemes', () => {
  assert.equal(sanitizeHref('https://runlumi.app').safe, true);
  assert.equal(sanitizeHref('mailto:hi@example.com').safe, true);
  assert.equal(sanitizeHref('#section-1').safe, true);
  assert.equal(sanitizeHref('/docs/intro').safe, true);

  assert.equal(sanitizeHref('javascript:alert(1)').safe, false);
  assert.equal(sanitizeHref('  JaVa\tScRiPt:alert(1)').safe, false);
  assert.equal(sanitizeHref('data:text/html,<script>alert(1)</script>').safe, false);
  assert.equal(sanitizeHref('vbscript:msgbox(1)').safe, false);

  const inline = parseInline('[click me](javascript:alert(1)) ![banner](https://evil.test/track.png)');
  assert.equal(inline[0].type, 'link');
  if (inline[0].type === 'link') {
    assert.equal(inline[0].safe, false);
    assert.equal(inline[0].href, '');
  }
  const img = inline.find((n) => n.type === 'image');
  assert.ok(img && img.type === 'image');
  assert.equal(img.alt, 'banner');
});

test('toggleTaskCheckbox updates exact source line, preserves CRLF, and skips code fences', () => {
  const md = [
    '- [ ] First task',
    '- [X] Second task',
    '```md',
    '- [ ] Inside code fence',
    '```',
    '- [ ] After fence',
  ].join('\r\n');

  const afterFirst = toggleTaskCheckbox(md, 0);
  assert.ok(afterFirst.includes('- [x] First task\r\n'));

  const afterSecond = toggleTaskCheckbox(afterFirst, 1);
  assert.ok(afterSecond.includes('- [ ] Second task\r\n'));

  // Line index 3 is inside fenced code block and must remain untouched.
  const fenceAttempt = toggleTaskCheckbox(md, 3);
  assert.equal(fenceAttempt, md);

  const afterFence = toggleTaskCheckbox(md, 5);
  assert.ok(afterFence.endsWith('- [x] After fence'));

  // Out-of-range line is a no-op.
  assert.equal(toggleTaskCheckbox(md, -1), md);
  assert.equal(toggleTaskCheckbox(md, 99), md);
});

test('applyToolbarAction wraps and unwraps inline formatting cleanly', () => {
  // Wrap selection
  const wrapped = applyToolbarAction('hello world', 6, 11, 'bold');
  assert.equal(wrapped.text, 'hello **world**');
  assert.equal(wrapped.selectionStart, 8);
  assert.equal(wrapped.selectionEnd, 13);

  // Unwrap when markers sit immediately outside selection
  const unwrappedOuter = applyToolbarAction(wrapped.text, wrapped.selectionStart, wrapped.selectionEnd, 'bold');
  assert.equal(unwrappedOuter.text, 'hello world');
  assert.equal(unwrappedOuter.selectionStart, 6);
  assert.equal(unwrappedOuter.selectionEnd, 11);

  // Unwrap when markers sit inside selection
  const unwrappedInner = applyToolbarAction('~~old~~', 0, 7, 'strike');
  assert.equal(unwrappedInner.text, 'old');
  assert.equal(unwrappedInner.selectionStart, 0);
  assert.equal(unwrappedInner.selectionEnd, 3);

  // Empty selection inserts placeholder selected for immediate typing
  const emptyItalic = applyToolbarAction('', 0, 0, 'italic');
  assert.equal(emptyItalic.text, '*italic text*');
  assert.equal(emptyItalic.selectionStart, 1);
  assert.equal(emptyItalic.selectionEnd, 12);
});

test('applyToolbarAction toggles prefixes, switches headings, and handles URL links', () => {
  // H2 -> H3 swap -> unwrap H3
  const h2 = applyToolbarAction('Title', 0, 5, 'h2');
  assert.equal(h2.text, '## Title');
  const h3 = applyToolbarAction(h2.text, 0, h2.text.length, 'h3');
  assert.equal(h3.text, '### Title');
  const plain = applyToolbarAction(h3.text, 0, h3.text.length, 'h3');
  assert.equal(plain.text, 'Title');

  // Task list multi-line toggle
  const tasks = applyToolbarAction('one\ntwo', 0, 7, 'task');
  assert.equal(tasks.text, '- [ ] one\n- [ ] two');
  const untasked = applyToolbarAction(tasks.text, 0, tasks.text.length, 'task');
  assert.equal(untasked.text, 'one\ntwo');

  // Link wraps raw URL as href
  const urlLink = applyToolbarAction('https://runlumi.app', 0, 19, 'link');
  assert.equal(urlLink.text, '[link text](https://runlumi.app)');
  assert.equal(urlLink.selectionStart, 1);
  assert.equal(urlLink.selectionEnd, 10);

  // Link wraps text with default URL selected
  const textLink = applyToolbarAction('RunLumi', 0, 7, 'link');
  assert.equal(textLink.text, '[RunLumi](https://example.com)');
  assert.equal(textLink.text.slice(textLink.selectionStart, textLink.selectionEnd), 'https://example.com');

  // Table and horizontal rule insertion
  const tbl = applyToolbarAction('Intro', 5, 5, 'table');
  assert.ok(tbl.text.includes('| Column 1 | Column 2 | Column 3 |'));
  assert.ok(tbl.text.includes('| --- | --- | --- |'));

  const hr = applyToolbarAction('Above', 5, 5, 'hr');
  assert.equal(hr.text, 'Above\n\n---');
});

test('extractOutline, extractDocumentTitle, and computeStats match exact Product Spec example', () => {
  const src = getTemplateContent('product_spec');
  const blocks = parseMarkdown(src);
  const outline = extractOutline(blocks);
  const title = extractDocumentTitle(blocks);
  const stats = computeStats(src, blocks, 500);

  assert.equal(title, 'RFC: Offline Draft Sync Engine');
  assert.equal(outline.length, 5);
  assert.equal(stats.words, 150);
  assert.equal(stats.chars, 1223);
  assert.equal(stats.charsNoSpaces, 1003);
  assert.equal(stats.sentences, 3);
  assert.equal(stats.paragraphs, 3);
  assert.equal(stats.headings, 5);
  assert.equal(stats.tasksTotal, 4);
  assert.equal(stats.tasksDone, 2);
  assert.equal(stats.readingMinutes, 1);
  assert.equal(stats.speakingMinutes, 1);
  assert.equal(stats.goalFraction, 0.3);
  assert.equal(stats.goalReached, false);

  assert.equal(sanitizeFilename(title, 'md'), 'rfc-offline-draft-sync-engine.md');
  assert.equal(sanitizeFilename(title, 'html'), 'rfc-offline-draft-sync-engine.html');
});

test('renderBlocksToHtml and exportStandaloneHtml escape raw HTML and unsafe URLs', () => {
  const malicious = [
    '# <script>alert(1)</script>',
    '',
    'Click [bad](javascript:alert(2)) and ![x" onerror="alert(3)](https://evil.test/a.png).',
    '',
    '```html',
    '<img src=x onerror=alert(4)>',
    '```',
  ].join('\n');

  const html = renderBlocksToHtml(parseMarkdown(malicious), 'Image');
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('href="javascript:'));
  assert.ok(!html.includes('<img '));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(4)&gt;'));
  assert.ok(html.includes('class="unsafe-link"'));

  const standalone = exportStandaloneHtml(malicious, {
    title: 'Safe <Doc> & "Test"',
    font: 'serif',
    width: 'narrow',
    accent: 'emerald',
    langCode: 'en',
  });
  assert.ok(standalone.startsWith('<!doctype html>'));
  assert.ok(standalone.includes('<title>Safe &lt;Doc&gt; &amp; &quot;Test&quot;</title>'));
  assert.ok(standalone.includes('--accent: #059669'));
  assert.ok(standalone.includes('max-width: 60ch'));
});

test('helpers handle Vietnamese filenames, upload bounds, word goals, and empty input', () => {
  assert.equal(sanitizeFilename('Ghi chú đồng bộ dữ liệu', 'md'), 'ghi-chu-dong-bo-du-lieu.md');
  assert.equal(sanitizeFilename(null, 'html', 'ban-nhap'), 'ban-nhap.html');
  assert.equal(slugifyHeading('Mục 1: Tổng quan & Đánh giá'), 'muc-1-tong-quan-danh-gia');
  assert.equal(escapeHtml(`a & b < c > "d" 'e'`), 'a &amp; b &lt; c &gt; &quot;d&quot; &#39;e&#39;');

  assert.equal(validateUpload('notes.md', 1024), null);
  assert.equal(validateUpload('readme.MARKDOWN', 2048), null);
  assert.equal(validateUpload('draft.txt', MAX_UPLOAD_BYTES), null);
  assert.equal(validateUpload('evil.html', 100), 'type');
  assert.equal(validateUpload('huge.md', MAX_UPLOAD_BYTES + 1), 'size');

  assert.equal(isValidWordGoal(500), true);
  assert.equal(isValidWordGoal(9), false);
  assert.equal(isValidWordGoal(100_001), false);
  assert.equal(isValidWordGoal(Number.NaN), false);

  const emptyStats = computeStats('', parseMarkdown(''), 500);
  assert.equal(emptyStats.words, 0);
  assert.equal(emptyStats.sentences, 0);
  assert.equal(emptyStats.readingMinutes, 0);
  assert.equal(emptyStats.speakingMinutes, 0);
  assert.equal(emptyStats.goalFraction, 0);

  const sample = 'line0\nline1\nline2';
  assert.equal(getLineCharOffset(sample, 0), 0);
  assert.equal(getLineCharOffset(sample, 1), 6);
  assert.equal(getLineCharOffset(sample, 2), 12);
});
