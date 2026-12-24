import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  INITIAL_CONFIG,
  PRESETS,
  computeArcSizePercent,
  computeButtonHeight,
  contrastRatio,
  errorDescribes,
  escapeHtml,
  estimateVmlWidth,
  estimateLabelLines,
  evaluateContrast,
  generateEmailButton,
  invalidFields,
  normalizeHexColor,
  validateUrl,
} from '../src/apps/email-button-generator/button.ts';

describe('email-button-generator pure logic', () => {
  it('computes accurate WCAG contrast ratios and grades', () => {
    const bw = contrastRatio('#000000', '#ffffff');
    assert.equal(Math.round(bw * 100) / 100, 21);
    const bwEval = evaluateContrast('#000000', '#ffffff');
    assert.equal(bwEval.level, 'aaa');
    assert.equal(bwEval.passesAAA, true);
    assert.equal(bwEval.passesAA, true);

    const primary = evaluateContrast('#ffffff', '#2563eb');
    assert.ok(Math.abs(primary.ratio - 5.17) < 0.02, `expected ~5.17, got ${primary.ratio}`);
    assert.equal(primary.level, 'aa');
    assert.equal(primary.passesAA, true);
    assert.equal(primary.passesAAA, false);
    assert.equal(primary.formatted, '5.17:1');

    const fail = evaluateContrast('#9ca3af', '#ffffff');
    assert.equal(fail.passesAA, false);
    assert.equal(fail.passesAALarge, false);
    assert.equal(fail.level, 'fail');

    const largeOnly = evaluateContrast('#767676', '#ffffff');
    assert.ok(largeOnly.ratio >= 4.5);

    const aaLarge = evaluateContrast('#888888', '#ffffff');
    assert.equal(aaLarge.level, 'aaLarge');
    assert.equal(aaLarge.passesAA, false);
    assert.equal(aaLarge.passesAALarge, true);
  });

  it('validates allowed URL protocols and rejects dangerous schemes', () => {
    assert.equal(validateUrl('https://example.com/start?a=1&b=2'), 'https://example.com/start?a=1&b=2');
    assert.equal(validateUrl('http://example.org'), 'http://example.org');
    assert.equal(validateUrl('mailto:hello@example.com'), 'mailto:hello@example.com');
    assert.equal(validateUrl('tel:+1-555-0100'), 'tel:+1-555-0100');
    assert.equal(validateUrl('#pricing'), '#pricing');
    assert.equal(validateUrl('#'), '#');

    assert.equal(validateUrl('javascript:alert(1)'), null);
    assert.equal(validateUrl('JAVASCRIPT:void(0)'), null);
    assert.equal(validateUrl('data:text/html,<script>alert(1)</script>'), null);
    assert.equal(validateUrl('vbscript:msgbox(1)'), null);
    assert.equal(validateUrl('file:///etc/passwd'), null);
    assert.equal(validateUrl('/relative/path'), null);
    assert.equal(validateUrl(''), null);
    assert.equal(validateUrl('https://'), null);
  });

  it('requires an address on both sides of @ in mailto links', () => {
    for (const url of [
      'mailto:a@b',
      'mailto:hello@example.com?subject=Hi',
      'mailto:a@x.com,b@y.com',
      'mailto:?to=hello@example.com',
    ]) {
      assert.equal(validateUrl(url), url);
    }
    for (const url of ['mailto:@', 'mailto:a@', 'mailto:@example.com', 'mailto:a@?subject=Hi']) {
      assert.equal(validateUrl(url), null, url);
    }
    assert.deepEqual(generateEmailButton({ ...INITIAL_CONFIG, url: 'mailto:@' }), {
      ok: false,
      error: 'invalidUrl',
    });
    const quoted = generateEmailButton({
      ...INITIAL_CONFIG,
      url: 'mailto:a@example.com?subject="<x>"',
    });
    assert.ok(quoted.ok);
    assert.ok(quoted.html.includes('href="mailto:a@example.com?subject=&quot;&lt;x&gt;&quot;"'));
  });

  it('escapes HTML entities in labels and URLs', () => {
    assert.equal(
      escapeHtml(`Tom & Jerry <"hi"> 'now'`),
      'Tom &amp; Jerry &lt;&quot;hi&quot;&gt; &#39;now&#39;',
    );

    const result = generateEmailButton({
      ...INITIAL_CONFIG,
      label: `Save & Continue <100%> "now" 'today'`,
      url: 'https://example.com/cta?a=1&b=2',
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.ok(result.html.includes('Save &amp; Continue &lt;100%&gt; &quot;now&quot; &#39;today&#39;'));
    assert.ok(result.html.includes('href="https://example.com/cta?a=1&amp;b=2"'));
    assert.ok(!result.html.includes('<100%>'));
  });

  it('normalizes 3-digit and 6-digit hex colors', () => {
    assert.equal(normalizeHexColor('#FFF'), '#ffffff');
    assert.equal(normalizeHexColor('#09f'), '#0099ff');
    assert.equal(normalizeHexColor('#2563EB'), '#2563eb');
    assert.equal(normalizeHexColor('red'), null);
    assert.equal(normalizeHexColor('#12345'), null);
  });

  it('computes button height and VML arcsize percent accurately', () => {
    const height = computeButtonHeight({ fontSize: 16, paddingY: 14, borderWidth: 0 });
    assert.equal(height, 47);
    assert.equal(computeArcSizePercent(8, height), 17);
    assert.equal(computeArcSizePercent(0, height), 0);
    assert.equal(computeArcSizePercent(40, height), 50);
  });

  it('generates bulletproof table + VML output with v:roundrect for rounded corners', () => {
    const result = generateEmailButton(PRESETS.primary);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.ok(result.html.includes('<!--[if mso]>'));
    assert.ok(result.html.includes('<v:roundrect'));
    assert.ok(result.html.includes('arcsize="17%"'));
    assert.ok(result.html.includes('<w:anchorlock/>'));
    assert.ok(result.html.includes('fillcolor="#2563eb"'));
    assert.ok(result.html.includes('stroke="f"'));
    assert.ok(result.html.includes('<!--[if !mso]><!-->'));
    assert.ok(result.html.includes('<!--<![endif]-->'));
    assert.ok(result.html.includes('role="presentation"'));
    assert.ok(result.html.includes('Get started'));
    assert.equal(result.metrics.contrast.formatted, '5.17:1');
  });

  it('switches to v:rect when border radius is 0 and emits stroke attributes when bordered', () => {
    const result = generateEmailButton({
      ...PRESETS.outline,
      borderRadius: 0,
      borderWidth: 2,
      borderColor: '#1d4ed8',
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.ok(result.html.includes('<v:rect'));
    assert.ok(!result.html.includes('<v:roundrect'));
    assert.ok(!result.html.includes('arcsize='));
    assert.ok(result.html.includes('strokecolor="#1d4ed8" strokeweight="2px"'));
    assert.ok(result.html.includes('border:2px solid #1d4ed8;'));
  });

  it('omits VML completely in table-only mode or when includeVml is false', () => {
    const tableOnly = generateEmailButton({ ...INITIAL_CONFIG, exportMode: 'table' });
    assert.equal(tableOnly.ok, true);
    if (tableOnly.ok) {
      assert.ok(!tableOnly.html.includes('<!--[if mso]>'));
      assert.ok(!tableOnly.html.includes('v:roundrect'));
      assert.ok(tableOnly.html.includes('role="presentation"'));
      assert.ok(tableOnly.html.includes('bgcolor="#2563eb"'));
    }

    const noVml = generateEmailButton({
      ...INITIAL_CONFIG,
      exportMode: 'bulletproof',
      includeVml: false,
    });
    assert.equal(noVml.ok, true);
    if (noVml.ok) {
      assert.ok(!noVml.html.includes('<!--[if mso]>'));
      assert.ok(noVml.html.includes('bgcolor="#2563eb"'));
    }
  });

  it('generates border/padding link mode and supports full/fixed widths', () => {
    const borderMode = generateEmailButton({
      ...INITIAL_CONFIG,
      exportMode: 'border',
      widthMode: 'full',
      align: 'center',
    });
    assert.equal(borderMode.ok, true);
    if (!borderMode.ok) return;
    assert.ok(!borderMode.html.includes('<!--[if mso]>'));
    assert.ok(borderMode.html.includes('border-top:14px solid #2563eb;'));
    assert.ok(borderMode.html.includes('display:block;width:100%;'));
    assert.ok(borderMode.html.includes('align="center"'));

    const fixedMode = generateEmailButton({
      ...INITIAL_CONFIG,
      widthMode: 'fixed',
      fixedWidth: 260,
    });
    assert.equal(fixedMode.ok, true);
    if (!fixedMode.ok) return;
    assert.ok(fixedMode.html.includes('width="260"'));
    assert.ok(fixedMode.html.includes('width:260px;'));
    assert.equal(fixedMode.metrics.vmlWidth, 260);
  });

  it('clamps pill preset VML arcsize at 50%', () => {
    const result = generateEmailButton(PRESETS.pill);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.metrics.arcSizePercent, 50);
    assert.ok(result.html.includes('arcsize="50%"'));
  });

  it('returns typed errors for invalid inputs', () => {
    const emptyLabel = generateEmailButton({ ...INITIAL_CONFIG, label: '   ' });
    assert.deepEqual(emptyLabel, { ok: false, error: 'emptyLabel' });

    const badUrl = generateEmailButton({ ...INITIAL_CONFIG, url: 'javascript:alert(1)' });
    assert.deepEqual(badUrl, { ok: false, error: 'invalidUrl' });

    const dataUrl = generateEmailButton({ ...INITIAL_CONFIG, url: 'data:text/html,hi' });
    assert.deepEqual(dataUrl, { ok: false, error: 'invalidUrl' });

    const badColor = generateEmailButton({ ...INITIAL_CONFIG, bgColor: 'blue' });
    assert.deepEqual(badColor, { ok: false, error: 'invalidColor' });

    const badWidth = generateEmailButton({ ...INITIAL_CONFIG, widthMode: 'fixed', fixedWidth: 20 });
    assert.deepEqual(badWidth, { ok: false, error: 'invalidWidth' });

    const badRadius = generateEmailButton({ ...INITIAL_CONFIG, borderRadius: 120 });
    assert.deepEqual(badRadius, { ok: false, error: 'invalidRadius' });
  });

  it('widens the Outlook VML shape for full-width and emoji labels', () => {
    const width = (label: string) => estimateVmlWidth({ ...INITIAL_CONFIG, label });
    // 12 full-width characters at 16 px plus 28 px padding on each side.
    assert.equal(width('無料トライアルを開始する'), 248);
    assert.equal(width('🎉🎉🎉🎉🎉'), 136);
    assert.equal(width('Get started'), 165);
    assert.equal(width('始'), 120);
    assert.equal(width('始'.repeat(120)), 600);
    const result = generateEmailButton({ ...INITIAL_CONFIG, label: '無料トライアルを開始する' });
    assert.ok(result.ok && result.html.includes('width:248px;'));
  });

  it('makes the Outlook shape taller when the label wraps', () => {
    const narrow = { ...INITIAL_CONFIG, widthMode: 'fixed' as const, fixedWidth: 120 };
    // 120 px minus 28 px padding on each side leaves 64 px: "Get" and "started" split.
    assert.equal(estimateLabelLines(narrow, 120), 2);
    const wrapped = generateEmailButton(narrow);
    assert.ok(wrapped.ok && wrapped.html.includes('height:66px;'));
    // One line at automatic width, also for full-width text and at the 600 px limit.
    for (const label of ['Get started', '無料トライアルを開始する', 'a'.repeat(57)]) {
      const config = { ...INITIAL_CONFIG, label };
      assert.equal(estimateLabelLines(config, estimateVmlWidth(config)), 1, label);
    }
    // Longer than 600 px: full-width text and a word with no spaces both wrap.
    for (const label of ['始'.repeat(120), 'a'.repeat(120)]) {
      const result = generateEmailButton({ ...INITIAL_CONFIG, label });
      assert.ok(result.ok && result.metrics.buttonHeight > 47, label);
    }
    // An invalid label still returns the error instead of a shape.
    assert.deepEqual(generateEmailButton({ ...narrow, label: ' ' }), {
      ok: false,
      error: 'emptyLabel',
    });
  });

  it('bases VML arcsize on the shorter side of the button', () => {
    const tall = {
      ...INITIAL_CONFIG,
      label: 'OK',
      widthMode: 'fixed' as const,
      fixedWidth: 80,
      paddingX: 8,
      paddingY: 40,
      borderRadius: 20,
    };
    const result = generateEmailButton(tall);
    // 99 px tall and 80 px wide: a 20 px radius is 25% of the width.
    assert.ok(result.ok && result.metrics.buttonHeight === 99);
    assert.ok(result.ok && result.html.includes('arcsize="25%"'));
    const round = generateEmailButton({ ...tall, borderRadius: 60 });
    assert.ok(round.ok && round.metrics.arcSizePercent === 50);
    assert.deepEqual(generateEmailButton({ ...tall, borderRadius: 61 }), {
      ok: false,
      error: 'invalidRadius',
    });
  });

  it('accepts apostrophes in links and escapes them, but not quotes or brackets', () => {
    for (const url of ["https://example.com/o'brien?a=1&b=2", "#what's-new"]) {
      assert.equal(validateUrl(url), url);
    }
    const result = generateEmailButton({ ...INITIAL_CONFIG, url: "https://example.com/o'brien" });
    assert.ok(result.ok && result.html.includes('href="https://example.com/o&#39;brien"'));
    for (const url of ['https://example.com/"x', 'https://example.com/<x>', '#"x', "javascript:'x'"]) {
      assert.equal(validateUrl(url), null, url);
    }
  });

  it('does not round a contrast ratio up onto a threshold it misses', () => {
    const near = evaluateContrast('#0051c7', '#ffffff');
    assert.equal(near.level, 'aa');
    assert.equal(near.formatted, '6.99:1');
    assert.equal(near.ratio, 6.99);
    assert.equal(evaluateContrast('#000000', '#ffffff').formatted, '21.00:1');
    assert.equal(evaluateContrast('#ffffff', '#2563eb').formatted, '5.17:1');
  });

  it('ties the shown error message only to the fields it is about', () => {
    assert.ok(errorDescribes('emptyLabel', 'label'));
    assert.ok(errorDescribes('invalidUrl', 'url'));
    assert.ok(errorDescribes('invalidColor', 'borderColor'));
    assert.ok(!errorDescribes('emptyLabel', 'textColor'));
    assert.ok(!errorDescribes('invalidUrl', 'bgColor'));
    assert.ok(!errorDescribes('invalidColor', 'url'));
  });

  it('names each typed field that fails validation', () => {
    assert.deepEqual(invalidFields(INITIAL_CONFIG), []);
    assert.deepEqual(invalidFields({ ...INITIAL_CONFIG, label: 'a'.repeat(120) }), []);
    assert.deepEqual(invalidFields({ ...INITIAL_CONFIG, label: 'a'.repeat(121) }), ['label']);
    assert.deepEqual(
      invalidFields({ ...INITIAL_CONFIG, url: 'javascript:alert(1)', textColor: '#12' }),
      ['url', 'textColor'],
    );
    assert.deepEqual(invalidFields({ ...INITIAL_CONFIG, bgColor: '"><x', borderColor: '' }), [
      'bgColor',
      'borderColor',
    ]);
  });
});

it('every locale keeps titles within 60 and descriptions within 155 characters', () => {
  const dir = new URL('../src/apps/email-button-generator/locales/', import.meta.url);
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const { title, description } = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(
      title.length > 0 && title.length <= 60,
      file + ' title has ' + title.length + ' characters',
    );
    assert.ok(
      description.length > 0 && description.length <= 155,
      file + ' description has ' + description.length + ' characters',
    );
  }
});
