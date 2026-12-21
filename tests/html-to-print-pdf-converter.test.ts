import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  buildPlainTextSummary,
  computeDocumentStats,
  computePageDimensionsPt,
  darkenRgb,
  decodeHtmlEntities,
  DEFAULT_EXPORT_OPTIONS,
  flattenInlineToText,
  getSampleDocument,
  hasNonWinAnsi,
  hexToRgbTuple,
  MAX_FONT_SCALE,
  MAX_HTML_CHARS,
  MAX_MARGIN_MM,
  MIN_FONT_SCALE,
  MIN_MARGIN_MM,
  mmToPt,
  parseHtmlDocument,
  resolveMarginMm,
  SAMPLE_IDS,
  sanitizePdfFilename,
  sanitizeWinAnsi,
  validateExportOptions,
} from '../src/apps/html-to-print-pdf-converter/htmlDoc.ts';

describe('htmlDoc parser & AST blocks', () => {
  it('parses headings h1-h6, paragraphs, hr, lists, blockquotes, code, and tables', () => {
    const html = `
      <!doctype html>
      <html>
        <head><title>Spec Sheet</title></head>
        <body>
          <h1>Main Title</h1>
          <h2>Section A</h2>
          <h6>Footnote Heading</h6>
          <p>Hello <strong>bold</strong>, <em>italic</em>, <code>inline()</code>, and <a href="https://runlumi.app/docs">docs</a>.</p>
          <hr />
          <ul><li><p>First bullet</p></li><li>Second bullet</li></ul>
          <ol><li>Step one</li><li>Step two</li></ol>
          <blockquote><p>Quoted insight</p></blockquote>
          <pre><code class="language-ts">const x = 1 &lt; 2;</code></pre>
          <table>
            <thead><tr><th>Key</th><th>Value</th></tr></thead>
            <tbody>
              <tr><td><p>Mode</p></td><td>Print</td></tr>
              <tr><td>Size</td><td>A4</td></tr>
            </tbody>
          </table>
        </body>
      </html>
    `;
    const doc = parseHtmlDocument(html);
    assert.equal(doc.title, 'Spec Sheet');
    assert.equal(doc.sanitize.totalUnsafeTagsStripped, 0);
    assert.equal(doc.sanitize.strippedEventHandlerCount, 0);

    const h1 = doc.blocks[0];
    assert.equal(h1.type, 'heading');
    if (h1.type === 'heading') {
      assert.equal(h1.level, 1);
      assert.equal(flattenInlineToText(h1.children), 'Main Title');
    }

    const h6 = doc.blocks[2];
    assert.equal(h6.type, 'heading');
    if (h6.type === 'heading') {
      assert.equal(h6.level, 6);
    }

    const p = doc.blocks[3];
    assert.equal(p.type, 'paragraph');
    if (p.type === 'paragraph') {
      const types = p.children.map((r) => r.type);
      assert.ok(types.includes('bold'));
      assert.ok(types.includes('italic'));
      assert.ok(types.includes('code'));
      assert.ok(types.includes('link'));
    }

    assert.equal(doc.blocks[4].type, 'hr');

    const ul = doc.blocks[5];
    assert.equal(ul.type, 'list');
    if (ul.type === 'list') {
      assert.equal(ul.ordered, false);
      assert.equal(ul.items.length, 2);
      assert.equal(flattenInlineToText(ul.items[0]), 'First bullet');
    }

    const ol = doc.blocks[6];
    assert.equal(ol.type, 'list');
    if (ol.type === 'list') {
      assert.equal(ol.ordered, true);
      assert.equal(ol.items.length, 2);
    }

    const quote = doc.blocks[7];
    assert.equal(quote.type, 'blockquote');

    const code = doc.blocks[8];
    assert.equal(code.type, 'code');
    if (code.type === 'code') {
      assert.equal(code.language, 'ts');
      assert.equal(code.value, 'const x = 1 < 2;');
    }

    const table = doc.blocks[9];
    assert.equal(table.type, 'table');
    if (table.type === 'table') {
      assert.equal(table.hasHeader, true);
      assert.equal(table.headers.length, 2);
      assert.equal(table.rows.length, 2);
      assert.equal(flattenInlineToText(table.rows[0][0]), 'Mode');
    }
  });

  it('decodes named, decimal, and hex HTML entities safely', () => {
    assert.equal(decodeHtmlEntities('A &amp; B &mdash; &copy; 2026'), 'A & B — © 2026');
    assert.equal(decodeHtmlEntities('&#65; &#x42;'), 'A B');
    assert.equal(decodeHtmlEntities('&#99999999;'), '&#99999999;');
    assert.equal(decodeHtmlEntities('&lt;tag&gt;'), '<tag>');
  });
});

describe('HTML sanitizer security guarantees', () => {
  it('strips script, style, iframe, svg, object, embed, event handlers, and unsafe URLs with exact counts', () => {
    const dirty = `
      <head>
        <title>Untrusted Export</title>
        <style>body { display: none; }</style>
        <script>alert('head')</script>
      </head>
      <body onload="evil()" onclick='bad()' onmouseover=worse()>
        <h1>Clean Report</h1>
        <script>window.pwned = true;</script>
        <style>.x { color: red; }</style>
        <iframe src="https://evil.invalid"></iframe>
        <svg><circle cx="10" cy="10" r="5" /></svg>
        <object data="x.swf"></object>
        <embed src="y.swf" />
        <p onpointerdown="x()">Safe text <a href="javascript:alert(1)">bad link</a> and <a href="data:text/html,hi">data link</a> and <a href="https://runlumi.app">good link</a>.</p>
      </body>
    `;
    const doc = parseHtmlDocument(dirty);
    assert.equal(doc.title, 'Untrusted Export');
    assert.equal(doc.sanitize.strippedScriptCount, 2);
    assert.equal(doc.sanitize.strippedStyleCount, 2);
    assert.equal(doc.sanitize.strippedIframeCount, 1);
    assert.equal(doc.sanitize.strippedSvgCount, 1);
    assert.equal(doc.sanitize.strippedOtherCount, 2);
    assert.equal(doc.sanitize.totalUnsafeTagsStripped, 8);
    assert.equal(doc.sanitize.strippedEventHandlerCount, 4);
    assert.equal(doc.sanitize.strippedUnsafeUrlCount, 2);

    const plain = buildPlainTextSummary(doc.blocks);
    assert.ok(!plain.includes('alert('));
    assert.ok(!plain.includes('display: none'));
    assert.ok(!plain.includes('evil.invalid'));
    assert.ok(plain.includes('Safe text bad link and data link and good link.'));
  });
});

describe('sample documents & worked example verification', () => {
  it('parses all 3 curated sample documents cleanly with zero unsafe tags', () => {
    for (const id of SAMPLE_IDS) {
      const html = getSampleDocument(id);
      const doc = parseHtmlDocument(html);
      assert.ok(doc.blocks.length > 0, `${id} should have blocks`);
      assert.equal(doc.sanitize.totalUnsafeTagsStripped, 0, `${id} should have 0 unsafe tags`);
      assert.equal(doc.sanitize.strippedEventHandlerCount, 0, `${id} should have 0 event handlers`);
    }
  });

  it('matches exact worked example statistics for Product Release Memo', () => {
    const html = getSampleDocument('release_memo');
    const doc = parseHtmlDocument(html);
    const stats = computeDocumentStats(doc, DEFAULT_EXPORT_OPTIONS);
    assert.equal(doc.title, 'Product Release Memo: Print Studio v2.4');
    assert.equal(stats.words, 186);
    assert.equal(stats.chars, 1284);
    assert.equal(stats.headings, 3);
    assert.equal(stats.paragraphs, 3);
    assert.equal(stats.listItems, 7);
    assert.equal(stats.links, 1);
    assert.equal(stats.tables, 0);
    assert.equal(stats.codeBlocks, 0);
    assert.equal(stats.estimatedPages, 1);
    assert.equal(stats.unsafeTagsStripped, 0);
    assert.equal(stats.eventHandlersStripped, 0);
  });
});

describe('layout helpers, bounds validation & WinAnsi safety', () => {
  it('computes accurate A4 and US Letter dimensions in portrait and landscape', () => {
    const a4p = computePageDimensionsPt('a4', 'portrait');
    const a4l = computePageDimensionsPt('a4', 'landscape');
    assert.ok(Math.abs(a4p.widthPt - mmToPt(210)) < 0.01);
    assert.ok(Math.abs(a4p.heightPt - mmToPt(297)) < 0.01);
    assert.equal(a4l.widthMm, 297);
    assert.equal(a4l.heightMm, 210);

    const ltr = computePageDimensionsPt('letter', 'portrait');
    assert.ok(Math.abs(ltr.widthPt - 612) < 0.1);
    assert.ok(Math.abs(ltr.heightPt - 792) < 0.1);
  });

  it('resolves margin presets and clamps custom margins', () => {
    assert.equal(resolveMarginMm({ marginPreset: 'narrow', customMarginMm: 20 }), 12);
    assert.equal(resolveMarginMm({ marginPreset: 'normal', customMarginMm: 20 }), 20);
    assert.equal(resolveMarginMm({ marginPreset: 'wide', customMarginMm: 20 }), 28);
    assert.equal(resolveMarginMm({ marginPreset: 'custom', customMarginMm: 1 }), MIN_MARGIN_MM);
    assert.equal(resolveMarginMm({ marginPreset: 'custom', customMarginMm: 99 }), MAX_MARGIN_MM);
  });

  it('validates empty HTML, oversized HTML, margin range, font scale, and accent hex', () => {
    assert.deepEqual(validateExportOptions('   ', DEFAULT_EXPORT_OPTIONS), ['empty_html']);
    assert.deepEqual(
      validateExportOptions('a'.repeat(MAX_HTML_CHARS + 1), DEFAULT_EXPORT_OPTIONS),
      ['too_long'],
    );
    assert.ok(
      validateExportOptions('<p>Hi</p>', {
        ...DEFAULT_EXPORT_OPTIONS,
        marginPreset: 'custom',
        customMarginMm: 2,
        fontScalePercent: MIN_FONT_SCALE - 5,
        accentHex: 'not-a-hex',
      }).length === 3,
    );
    assert.deepEqual(
      validateExportOptions('<p>Hi</p>', {
        ...DEFAULT_EXPORT_OPTIONS,
        fontScalePercent: MAX_FONT_SCALE + 1,
      }),
      ['font_scale_range'],
    );
  });

  it('sanitizes filenames and parses hex colors', () => {
    assert.equal(sanitizePdfFilename('Q1 Report: Final/2026'), 'Q1-Report-Final-2026.pdf');
    assert.equal(sanitizePdfFilename('already.pdf'), 'already.pdf');
    assert.equal(sanitizePdfFilename('   ', 'fallback.pdf'), 'fallback.pdf');

    const rgb = hexToRgbTuple('#1e40af');
    const dark = darkenRgb(rgb, 0.5);
    assert.ok(dark.b < rgb.b);
  });

  it('detects and safely transliterates Vietnamese and extended Unicode for WinAnsi', () => {
    const vn = 'Báo cáo quý 1 — Đã kiểm duyệt ✓';
    assert.equal(hasNonWinAnsi(vn), true);
    const safe = sanitizeWinAnsi(vn);
    assert.equal(safe, 'Báo cáo quý 1 -- Dã kiem duyet [x]');
    assert.equal(hasNonWinAnsi(safe), false);
    assert.equal(hasNonWinAnsi('Plain ASCII report 2026.'), false);
  });
});

describe('locale parity EN / VI', () => {
  it('maintains identical ui key sets with zero empty or TODO strings', () => {
    const enPath = resolve('src/apps/html-to-print-pdf-converter/locales/en.json');
    const viPath = resolve('src/apps/html-to-print-pdf-converter/locales/vi.json');
    const en = JSON.parse(readFileSync(enPath, 'utf8')) as {
      title: string;
      description: string;
      ui: Record<string, string>;
    };
    const vi = JSON.parse(readFileSync(viPath, 'utf8')) as {
      title: string;
      description: string;
      ui: Record<string, string>;
    };

    const enKeys = Object.keys(en.ui).sort();
    const viKeys = Object.keys(vi.ui).sort();
    assert.deepEqual(enKeys, viKeys);
    assert.notEqual(en.title, vi.title);

    for (const k of enKeys) {
      assert.ok(en.ui[k].trim().length > 0, `en.ui.${k} must not be empty`);
      assert.ok(vi.ui[k].trim().length > 0, `vi.ui.${k} must not be empty`);
      assert.ok(!/TODO/i.test(en.ui[k]), `en.ui.${k} must not contain TODO`);
      assert.ok(!/TODO/i.test(vi.ui[k]), `vi.ui.${k} must not contain TODO`);
    }
  });
});
