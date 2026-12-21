import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOUNDS,
  TABLE_PRESETS,
  buildResponsiveCss,
  convertTableToCards,
  createDefaultConfig,
  decodeHtmlEntities,
  escapeAttr,
  escapeHtml,
  getPresetById,
  isValidHexColor,
  isValidPrefix,
  normalizeHex6,
  parseHtmlTable,
} from '../src/apps/html-table-to-css-cards/tableCards.ts';

test('entity decoding and XSS escaping helpers', () => {
  assert.equal(decodeHtmlEntities('Harbor &amp; Co. &mdash; &#39;Pro&#39; &#x20AC;99'), "Harbor & Co. — 'Pro' €99");
  assert.equal(decodeHtmlEntities('A &lt; B &gt; C &nbsp; D'), 'A < B > C   D');
  assert.equal(decodeHtmlEntities('invalid &#0; and &#x999999;'), 'invalid &#0; and &#x999999;');

  assert.equal(escapeHtml('<script>"x"&\'y\'</script>'), '&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;');
  assert.equal(escapeAttr('  Line 1\n  "Quoted" & more  '), 'Line 1 &quot;Quoted&quot; &amp; more');
});

test('validation helpers enforce bounds cleanly', () => {
  assert.equal(isValidPrefix('rc'), true);
  assert.equal(isValidPrefix('data_table-2'), true);
  assert.equal(isValidPrefix('1abc'), false);
  assert.equal(isValidPrefix('Upper'), false);
  assert.equal(isValidPrefix('a'.repeat(25)), false);

  assert.equal(isValidHexColor('#fff'), true);
  assert.equal(isValidHexColor('#1d4ed8'), true);
  assert.equal(isValidHexColor('1d4ed8'), false);
  assert.equal(isValidHexColor('#12345'), false);

  assert.equal(normalizeHex6('#0f8'), '#00ff88');
  assert.equal(normalizeHex6('bad', '#1d4ed8'), '#1d4ed8');
});

test('default saas-orders preset converts cleanly with exact metrics', () => {
  const config = createDefaultConfig();
  const preset = getPresetById('saas-orders');
  const result = convertTableToCards(preset.html, config);

  assert.equal(result.ok, true);
  assert.equal(result.errors.length, 0);
  assert.equal(result.metrics.rowCount, 4);
  assert.equal(result.metrics.columnCount, 5);
  assert.equal(result.metrics.injectedLabels, 20);
  assert.equal(result.metrics.strippedTagCount, 0);

  // Verify exact HTML transformation and entity preservation
  assert.match(result.html, /<caption>Recent SaaS Subscriptions<\/caption>/);
  assert.match(result.html, /<table class="rc-table" role="table">/);
  assert.match(result.html, /<td role="cell" data-label="Customer">Harbor &amp; Co\.<\/td>/);
  assert.match(result.html, /<td role="cell" data-label="Amount">\$1,440\.00<\/td>/);

  // Verify modern @container query and logical properties
  assert.match(result.css, /container-type:\s*inline-size;/);
  assert.match(result.css, /@container rc-table \(max-width: 640px\)/);
  assert.match(result.css, /inline-size:\s*100%;/);
  assert.match(result.css, /padding-block:/);
  assert.match(result.css, /padding-inline:/);
  assert.match(result.css, /border-inline-start:/);

  // Verify combined standalone HTML wraps both CSS and transformed table
  assert.match(result.combined, /^<!DOCTYPE html>/);
  assert.match(result.combined, /<title>Recent SaaS Subscriptions<\/title>/);
  assert.match(result.combined, /@container rc-table \(max-width: 640px\)/);
});

test('all 4 presets parse and convert with zero errors', () => {
  const config = createDefaultConfig();
  assert.equal(TABLE_PRESETS.length, 4);

  for (const preset of TABLE_PRESETS) {
    const res = convertTableToCards(preset.html, config);
    assert.equal(res.ok, true, `Preset ${preset.id} should succeed`);
    assert.ok(res.metrics.rowCount >= 4, `Preset ${preset.id} should have >=4 rows`);
    assert.ok(res.metrics.columnCount >= 4, `Preset ${preset.id} should have >=4 columns`);
    assert.ok(res.metrics.injectedLabels === res.metrics.rowCount * res.metrics.columnCount);
    assert.ok(res.parsed?.caption.length, `Preset ${preset.id} should include caption`);
  }
});

test('strips dangerous tags, script contents, and inline event handlers', () => {
  const dirty = `
    <table onclick="alert(1)">
      <script>window.evil = "<td data-label='x'>boom</td>";</script>
      <style>body { display: none; }</style>
      <thead><tr><th>Name</th><th>Action</th></tr></thead>
      <tbody>
        <tr>
          <td><img src="x" onerror="steal()">Alice &amp; Bob</td>
          <td><a href="javascript:alert(2)">Open</a><iframe src="https://evil.test">secret</iframe></td>
        </tr>
      </tbody>
    </table>
  `;

  const result = convertTableToCards(dirty, createDefaultConfig());
  assert.equal(result.ok, true);
  assert.ok(result.metrics.strippedTagCount >= 4);
  assert.ok(result.parsed?.advisories.some((a) => a.code === 'stripped-dangerous'));
  assert.doesNotMatch(result.html, /<script/i);
  assert.doesNotMatch(result.html, /window\.evil/i);
  assert.doesNotMatch(result.html, /onclick/i);
  assert.doesNotMatch(result.html, /onerror/i);
  assert.doesNotMatch(result.html, /javascript:/i);
  assert.doesNotMatch(result.html, /<iframe/i);
  assert.doesNotMatch(result.html, /secret/i);
  assert.match(result.html, /Alice &amp; Bob/);
});

test('handles tables without thead, without caption, and with colspan/rowspan advisories', () => {
  const html = `
    <table>
      <tr><th>Plan</th><th>Q1</th><th>Q2</th></tr>
      <tr><td colspan="2">Combined Promo</td><td>$99</td></tr>
      <tr><td rowspan="2">Core</td><td>$10</td><td>$12</td></tr>
      <tr><td>$20</td><td>$24</td></tr>
    </table>
  `;

  const parsed = parseHtmlTable(html);
  assert.equal(parsed.tableFound, true);
  assert.equal(parsed.hasExplicitThead, false);
  assert.equal(parsed.hasColspan, true);
  assert.equal(parsed.hasRowspan, true);
  assert.deepEqual(parsed.headers, ['Plan', 'Q1', 'Q2']);
  assert.equal(parsed.bodyRows.length, 3);

  const codes = new Set(parsed.advisories.map((a) => a.code));
  assert.ok(codes.has('no-thead'));
  assert.ok(codes.has('no-caption'));
  assert.ok(codes.has('colspan-detected'));
  assert.ok(codes.has('rowspan-detected'));

  const res = convertTableToCards(html, { ...createDefaultConfig(), preserveAriaRoles: false });
  assert.equal(res.ok, true);
  assert.doesNotMatch(res.html, /role="table"/);
  assert.match(res.html, /colspan="2"/);
  assert.match(res.html, /rowspan="2"/);
});

test('switches cleanly between @media vs @container, logical vs physical CSS, and 3 strategies', () => {
  const base = createDefaultConfig();

  const mediaCss = buildResponsiveCss({
    ...base,
    triggerMode: 'media',
    logicalProperties: false,
    breakpoint: 720,
    strategy: 'grid-kv',
    classPrefix: 'acme',
  });
  assert.match(mediaCss, /@media \(max-width: 720px\)/);
  assert.doesNotMatch(mediaCss, /container-type:/);
  assert.match(mediaCss, /grid-template-columns:/);
  assert.match(mediaCss, /border-left: 4px solid/);
  assert.doesNotMatch(mediaCss, /padding-inline:/);

  const bannerCss = buildResponsiveCss({
    ...base,
    triggerMode: 'container',
    logicalProperties: true,
    breakpoint: 560,
    strategy: 'header-banner',
    preserveAriaRoles: true,
  });
  assert.match(bannerCss, /@container rc-table \(max-width: 560px\)/);
  assert.match(bannerCss, /> :first-child/);
  assert.match(bannerCss, /ARIA role=/);
  assert.match(bannerCss, /border-block-end:/);
});

test('returns structured validation errors for empty, non-table, rowless, and invalid options', () => {
  const config = createDefaultConfig();

  const empty = convertTableToCards('   ', config);
  assert.equal(empty.ok, false);
  assert.deepEqual(empty.errors, ['empty-input']);

  const noTable = convertTableToCards('<div><p>Not a table</p></div>', config);
  assert.equal(noTable.ok, false);
  assert.deepEqual(noTable.errors, ['no-table-found']);

  const headerOnly = convertTableToCards('<table><thead><tr><th>Only</th></tr></thead></table>', config);
  assert.equal(headerOnly.ok, false);
  assert.deepEqual(headerOnly.errors, ['no-rows-found']);

  const tooLarge = convertTableToCards('a'.repeat(BOUNDS.maxInputLength + 1), config);
  assert.equal(tooLarge.ok, false);
  assert.deepEqual(tooLarge.errors, ['input-too-large']);

  const badOptions = convertTableToCards(getPresetById('saas-orders').html, {
    ...config,
    classPrefix: '99-bad',
    accentColor: 'blue',
  });
  assert.equal(badOptions.ok, false);
  assert.ok(badOptions.errors.includes('invalid-prefix'));
  assert.ok(badOptions.errors.includes('invalid-accent'));
});

test('handles unclosed tags and nested tables safely without crashing', () => {
  const tricky = `
    <table>
      <thead><tr><th>Item</th><th>Notes</th></tr></thead>
      <tbody>
        <tr>
          <td>Parent &quot;A&quot;</td>
          <td>Before <table><tr><td>Nested</td></tr></table> After</td>
        </tr>
      </tbody>
  `;
  const res = convertTableToCards(tricky, createDefaultConfig());
  assert.equal(res.ok, true);
  assert.equal(res.metrics.rowCount, 1);
  assert.match(res.html, /Parent &quot;A&quot;/);
  assert.match(res.html, /Before Nested After/);
});

test('verifies exact worked example metrics matching locale documentation', () => {
  const res = convertTableToCards(getPresetById('saas-orders').html, createDefaultConfig());
  assert.ok(res.ok);
  assert.equal(res.metrics.rowCount, 4);
  assert.equal(res.metrics.columnCount, 5);
  assert.equal(res.metrics.injectedLabels, 20);
  assert.equal(res.metrics.htmlBytes, 1857);
  assert.equal(res.metrics.cssBytes, 2881);
  assert.equal(res.metrics.combinedBytes, 5742);
  assert.equal(res.metrics.strippedTagCount, 0);
});
