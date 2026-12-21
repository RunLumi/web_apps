import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  analyzeOutline,
  decodeHtmlEntities,
  generateJsonOutline,
  generateMarkdownToc,
  MAX_HEADINGS,
  MAX_INPUT_LENGTH,
  SAMPLE_PRESETS,
  slugifyHeading,
} from '../src/apps/html-heading-outline-extractor/outline.ts';

describe('decodeHtmlEntities', () => {
  it('decodes named, decimal, and hexadecimal entities', () => {
    assert.equal(
      decodeHtmlEntities('A &amp; B &lt;tag&gt; &quot;hi&quot; &#39;ok&#39; &#x2014; &#160;end'),
      'A & B <tag> "hi" \'ok\' \u2014  end',
    );
  });

  it('preserves unknown named entities and out-of-range numeric entities', () => {
    assert.equal(decodeHtmlEntities('&notarealentity; &#x9999999;'), '&notarealentity; &#x9999999;');
  });
});

describe('HTML heading extraction', () => {
  it('handles nested inline tags, entities, br spacing, and ignores non-content blocks', () => {
    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title><h1>Should Ignore</h1></title>
          <style>/* <h2>CSS Fake</h2> */</style>
        </head>
        <body>
          <!-- <h1>Comment Fake</h1> -->
          <script>const x = "<h3>JS Fake</h3>";</script>
          <textarea><h4>Textarea Fake</h4></textarea>
          <template><h5>Template Fake</h5></template>
          <svg><text><h6>SVG Fake</h6></text><svg><title>Nested</title></svg></svg>
          <h1 data-label="a > b" id="main-title">Hello <strong>World</strong> &amp; <code>&lt;API&gt;</code></h1>
          <h2 id="two">Line One<br>Line Two</h2>
        </body>
      </html>
    `;
    const res = analyzeOutline(html, { format: 'html' });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.data.headings.length, 2);
    assert.equal(res.data.headings[0].level, 1);
    assert.equal(res.data.headings[0].id, 'main-title');
    assert.equal(res.data.headings[0].text, 'Hello World & <API>');
    assert.equal(res.data.headings[1].level, 2);
    assert.equal(res.data.headings[1].text, 'Line One Line Two');
    assert.equal(res.data.score, 100);
  });

  it('detects ARIA role="heading" with aria-level and defaults missing level to 2', () => {
    const html = `
      <div role="heading" aria-level="1" id="top">Top Title</div>
      <div role="heading" id="default-h2"><span aria-hidden="true"><span>§</span></span> Default Two</div>
      <div role="heading" aria-level="9" id="clamped">Clamped Six</div>
    `;
    const res = analyzeOutline(html, { format: 'html' });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.data.stats.ariaHeadings, 3);
    assert.equal(res.data.headings[0].level, 1);
    assert.equal(res.data.headings[0].source, 'aria');
    assert.equal(res.data.headings[1].level, 2);
    assert.equal(res.data.headings[1].text, 'Default Two');
    assert.equal(res.data.headings[2].level, 6);
    assert.equal(res.data.headings[2].rawAriaLevel, 9);
  });

  it('detects hidden attribute, aria-hidden="true", inline display:none, and ancestor hidden', () => {
    const html = `
      <h1>Visible H1</h1>
      <h2 hidden id="h-attr">Hidden Attr</h2>
      <h2 aria-hidden="true" id="h-aria">Aria Hidden</h2>
      <h2 style="color: red; display: none;" id="h-css">Style Hidden</h2>
      <section hidden>
        <h3 id="h-anc">Ancestor Hidden</h3>
      </section>
    `;
    const res = analyzeOutline(html, { format: 'html', includeHiddenInAudit: true });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.data.stats.visibleHeadings, 1);
    assert.equal(res.data.stats.hiddenHeadings, 4);
    assert.equal(res.data.headings[1].hiddenReason, 'hidden-attr');
    assert.equal(res.data.headings[2].hiddenReason, 'aria-hidden');
    assert.equal(res.data.headings[3].hiddenReason, 'inline-style');
    assert.equal(res.data.headings[4].hiddenAttr, true);

    const hiddenIssues = res.data.issues.filter((i) => i.rule === 'hidden-heading');
    assert.equal(hiddenIssues.length, 4);

    // Excluding hidden headings from structural audit
    const withoutHidden = analyzeOutline(html, { format: 'html', includeHiddenInAudit: false });
    assert.equal(withoutHidden.ok, true);
    if (!withoutHidden.ok) return;
    assert.equal(withoutHidden.data.issues.filter((i) => i.rule === 'missing-id').length, 0);
  });
});

describe('Markdown heading extraction', () => {
  it('parses ATX, closing hashes, custom IDs, Setext headings, and skips fenced code blocks', () => {
    const md = [
      '# Main **Title**',
      '',
      '```bash',
      '# Not a heading',
      '~~~',
      '## Still inside backtick fence',
      '```',
      '',
      '~~~md',
      '### Inside tilde fence',
      '~~~',
      '',
      '## Section One ## {#sec-one}',
      '',
      '### [Linked](https://example.com) `code` ###',
      '',
      'Legacy Heading',
      '---',
    ].join('\n');

    const res = analyzeOutline(md, { format: 'markdown' });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.data.headings.length, 4);
    assert.deepEqual(
      res.data.headings.map((h) => [h.level, h.text, h.id, h.line]),
      [
        [1, 'Main Title', '', 1],
        [2, 'Section One', 'sec-one', 13],
        [3, 'Linked code', '', 15],
        [2, 'Legacy Heading', '', 17],
      ],
    );
  });
});

describe('SEO & WCAG audit rules and presets', () => {
  it('gives 100/100 score on the clean-blog preset', () => {
    const preset = SAMPLE_PRESETS.find((p) => p.id === 'clean-blog')!;
    const res = analyzeOutline(preset.content, { format: preset.format });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.data.score, 100);
    assert.equal(res.data.stats.totalHeadings, 7);
    assert.equal(res.data.stats.h1Count, 1);
    assert.equal(res.data.severityCounts.error, 0);
    assert.equal(res.data.severityCounts.warning, 0);
    assert.equal(res.data.severityCounts.info, 0);
    assert.equal(res.data.headings[4].text, 'Practical Rules for <h1>\u2013<h6>');
  });

  it('catches all accessibility and SEO defects in broken-a11y preset', () => {
    const preset = SAMPLE_PRESETS.find((p) => p.id === 'broken-a11y')!;
    const res = analyzeOutline(preset.content, { format: preset.format });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const rules = new Set(res.data.issues.map((i) => i.rule));
    assert.equal(rules.has('first-not-h1'), true);
    assert.equal(rules.has('multiple-h1'), true);
    assert.equal(rules.has('skipped-level'), true);
    assert.equal(rules.has('empty-heading'), true);
    assert.equal(rules.has('duplicate-heading'), true);
    assert.equal(rules.has('hidden-heading'), true);
    assert.equal(rules.has('long-heading'), true);
    assert.equal(rules.has('missing-id'), true);
    assert.equal(res.data.stats.totalHeadings, 9);
    assert.equal(res.data.score, 50);
    const totalPenalty = res.data.issues.reduce((acc, iss) => acc + iss.penalty, 0);
    assert.equal(totalPenalty, 50);
    const skip = res.data.issues.find((i) => i.rule === 'skipped-level');
    assert.deepEqual(skip?.missingLevels, [3]);
  });

  it('verifies saas-docs and markdown-draft presets cleanly', () => {
    const saas = SAMPLE_PRESETS.find((p) => p.id === 'saas-docs')!;
    const saasRes = analyzeOutline(saas.content, { format: saas.format });
    assert.equal(saasRes.ok, true);
    if (!saasRes.ok) return;
    assert.equal(saasRes.data.stats.ariaHeadings, 2);
    assert.equal(saasRes.data.stats.totalHeadings, 6);
    assert.equal(saasRes.data.headings[1].text, 'Authentication');
    assert.equal(saasRes.data.headings[4].text, 'Webhooks & Retry Policy');
    assert.equal(saasRes.data.headings[5].text, "Rate Limits '2026'");
    assert.equal(saasRes.data.score, 100);

    const md = SAMPLE_PRESETS.find((p) => p.id === 'markdown-draft')!;
    const mdRes = analyzeOutline(md.content, { format: md.format });
    assert.equal(mdRes.ok, true);
    if (!mdRes.ok) return;
    assert.equal(mdRes.data.stats.totalHeadings, 7);
    assert.equal(mdRes.data.headings[2].id, 'pure-ts');
    assert.equal(mdRes.data.headings[6].text, 'Release Notes');
    const skip = mdRes.data.issues.find((i) => i.rule === 'skipped-level');
    assert.deepEqual(skip?.missingLevels, [3]);
  });

  it('flags missing-h1 with score 0 when document has no headings', () => {
    const res = analyzeOutline('<p>Just a paragraph with no headings.</p>', { format: 'html' });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.data.score, 0);
    assert.equal(res.data.issues.length, 1);
    assert.equal(res.data.issues[0].rule, 'missing-h1');
  });

  it('flags duplicate headings across different levels', () => {
    const html = '<h1 id="a">Overview</h1><h2 id="b">Overview</h2>';
    const res = analyzeOutline(html, { format: 'html' });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const dup = res.data.issues.find((i) => i.rule === 'duplicate-heading');
    assert.equal(dup?.duplicateScope, 'cross-level');
  });
});

describe('Slugifier, TOC, JSON export, and bounds', () => {
  it('slugifies Unicode and Vietnamese headings properly', () => {
    assert.equal(slugifyHeading('Hướng dẫn SEO & HTML!', 'github'), 'hướng-dẫn-seo-html');
    assert.equal(slugifyHeading('Hướng dẫn SEO & HTML!', 'ascii'), 'huong-dan-seo-html');
  });

  it('generates nested Markdown TOC with collision deduplication and existing IDs', () => {
    const html = '<h1 id="intro">Guide</h1><h2 id="custom">Setup</h2><h2>FAQ</h2><h2>FAQ</h2>';
    const res = analyzeOutline(html, { format: 'html' });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const toc = generateMarkdownToc(res.data.headings, {
      slugStyle: 'github',
      useExistingIds: true,
      includeHidden: true,
      untitledLabel: '(empty)',
    });
    assert.equal(
      toc,
      [
        '- [Guide](#intro)',
        '  - [Setup](#custom)',
        '  - [FAQ](#faq)',
        '  - [FAQ](#faq-1)',
      ].join('\n'),
    );

    const json = JSON.parse(generateJsonOutline(res.data)) as {
      score: number;
      tree: Array<{ text: string; children?: unknown[] }>;
    };
    assert.equal(json.score, res.data.score);
    assert.equal(json.tree[0].text, 'Guide');
    assert.equal(json.tree[0].children?.length, 3);
  });

  it('handles empty input and enforces input length and heading count bounds', () => {
    const empty = analyzeOutline('   ', { format: 'html' });
    assert.equal(empty.ok, true);
    if (empty.ok) {
      assert.equal(empty.data.isEmpty, true);
      assert.equal(empty.data.score, null);
    }

    const tooLong = analyzeOutline('a'.repeat(MAX_INPUT_LENGTH + 1), { format: 'html' });
    assert.deepEqual(tooLong, { ok: false, error: 'INPUT_TOO_LONG' });

    const tooMany = analyzeOutline('<h2>x</h2>'.repeat(MAX_HEADINGS + 1), { format: 'html' });
    assert.deepEqual(tooMany, { ok: false, error: 'TOO_MANY_HEADINGS' });
  });
});
