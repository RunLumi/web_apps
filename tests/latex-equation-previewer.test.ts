import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  BG_PRESETS,
  BOUNDS,
  buildStyledSvgCard,
  buildTexDocument,
  computeCardLayout,
  countLatexStats,
  DEFAULT_PRESET_ID,
  DEFAULT_STYLE,
  escapeXml,
  getPresetById,
  insertAtCursor,
  isValidHexColor,
  LATEX_PRESETS,
  latexToReadableUnicode,
  lintLatex,
  normalizeHexColor,
  PRESET_CATEGORY_ORDER,
  sanitizeFilename,
  SYMBOL_GROUPS,
  validateOptions,
  wrapMarkdown,
} from '../src/apps/latex-equation-previewer/latexPresets.ts';

const APP_DIR = path.resolve('src/apps/latex-equation-previewer');

test('curated library has 24 unique valid equations across 6 categories', () => {
  assert.equal(LATEX_PRESETS.length, 24);
  const ids = new Set(LATEX_PRESETS.map((p) => p.id));
  assert.equal(ids.size, 24);

  for (const cat of PRESET_CATEGORY_ORDER) {
    const members = LATEX_PRESETS.filter((p) => p.category === cat);
    assert.equal(members.length, 4, `Category ${cat} should have 4 presets`);
  }

  for (const preset of LATEX_PRESETS) {
    const errors = validateOptions(preset.latex, DEFAULT_STYLE);
    assert.deepEqual(errors, [], `Preset ${preset.id} failed validateOptions`);
    const lint = lintLatex(preset.latex);
    assert.deepEqual(lint, [], `Preset ${preset.id} had lint issues: ${JSON.stringify(lint)}`);
  }
});

test('worked example: Euler identity stats, Markdown, and card dimensions', () => {
  const euler = getPresetById(DEFAULT_PRESET_ID);
  assert.equal(euler.id, 'euler-identity');
  assert.equal(euler.latex, 'e^{i\\pi} + 1 = 0');

  const stats = countLatexStats(euler.latex);
  assert.deepEqual(stats, { chars: 16, lines: 1, commands: 1, braces: 2 });
  assert.deepEqual(lintLatex(euler.latex), []);

  assert.equal(wrapMarkdown(euler.latex, true), '$$\ne^{i\\pi} + 1 = 0\n$$');
  assert.equal(wrapMarkdown(euler.latex, false), '$e^{i\\pi} + 1 = 0$');

  const layout = computeCardLayout({
    latex: euler.latex,
    displayMode: true,
    scale: DEFAULT_STYLE.scale,
    padding: DEFAULT_STYLE.padding,
    textColor: BG_PRESETS.paper.textColor,
    bgColor: BG_PRESETS.paper.bgColor,
    transparent: false,
    showCaption: true,
    ariaLabel: 'Euler identity',
  });
  assert.equal(layout.width, 324);
  assert.equal(layout.height, 149);
  assert.deepEqual(layout.mathLines, ['e^{iπ} + 1 = 0']);
  assert.equal(layout.captionText, 'e^{i\\pi} + 1 = 0');
});

test('symbol palette has 6 groups and cursor-aware insertion works accurately', () => {
  assert.equal(SYMBOL_GROUPS.length, 6);
  const res1 = insertAtCursor('a + b', 2, 2, '\\frac{}{}', 6);
  assert.equal(res1.text, 'a \\frac{}{}+ b');
  assert.equal(res1.caret, 8);

  // Replace selected text
  const res2 = insertAtCursor('hello world', 6, 11, '\\pi');
  assert.equal(res2.text, 'hello \\pi');
  assert.equal(res2.caret, 9);

  // Clamp out-of-range offsets
  const res3 = insertAtCursor('x', -5, 99, ' + 1', 99);
  assert.equal(res3.text, ' + 1');
  assert.equal(res3.caret, 4);
});

test('lintLatex detects structural issues while ignoring escapes and comments', () => {
  // Valid with escaped braces, dollars, percents, and comments
  assert.deepEqual(lintLatex('\\{ a + b \\} \\$ 50\\% % comment { unclosed $ \\left'), []);

  const unclosedBrace = lintLatex('\\frac{1}{2');
  assert.equal(unclosedBrace.length, 1);
  assert.equal(unclosedBrace[0].code, 'unclosed-brace');

  const extraBrace = lintLatex('x + y}');
  assert.equal(extraBrace.length, 1);
  assert.equal(extraBrace[0].code, 'extra-brace');

  const unmatchedLeft = lintLatex('\\left( x + 1 )');
  assert.equal(unmatchedLeft.length, 1);
  assert.equal(unmatchedLeft[0].code, 'unmatched-left');

  const unmatchedRight = lintLatex('( x + 1 \\right)');
  assert.equal(unmatchedRight.length, 1);
  assert.equal(unmatchedRight[0].code, 'unmatched-right');

  const mismatchedEnv = lintLatex('\\begin{pmatrix} a \\end{bmatrix}');
  assert.equal(mismatchedEnv.length, 1);
  assert.equal(mismatchedEnv[0].code, 'mismatched-env');

  const unclosedEnv = lintLatex('\\begin{cases} x');
  assert.equal(unclosedEnv.length, 1);
  assert.equal(unclosedEnv[0].code, 'unclosed-env');

  const extraEnd = lintLatex('x \\end{pmatrix}');
  assert.equal(extraEnd.length, 1);
  assert.equal(extraEnd[0].code, 'extra-end');

  const oddDollar = lintLatex('$x + 1');
  assert.equal(oddDollar.length, 1);
  assert.equal(oddDollar[0].code, 'odd-dollar');
});

test('validateOptions enforces all input bounds and hex color rules', () => {
  assert.deepEqual(validateOptions('x = 1', DEFAULT_STYLE), []);
  assert.deepEqual(validateOptions('   ', DEFAULT_STYLE), ['errEmptyLatex']);
  assert.deepEqual(validateOptions('x'.repeat(BOUNDS.maxLatexLength + 1), DEFAULT_STYLE), [
    'errTooLong',
  ]);
  assert.deepEqual(validateOptions('x', { ...DEFAULT_STYLE, scale: 0.5 }), ['errScaleRange']);
  assert.deepEqual(validateOptions('x', { ...DEFAULT_STYLE, scale: 4 }), ['errScaleRange']);
  assert.deepEqual(validateOptions('x', { ...DEFAULT_STYLE, padding: 4 }), ['errPaddingRange']);
  assert.deepEqual(validateOptions('x', { ...DEFAULT_STYLE, padding: 80 }), ['errPaddingRange']);
  assert.deepEqual(validateOptions('x', { ...DEFAULT_STYLE, textColor: '#123' }), ['errTextColor']);
  assert.deepEqual(validateOptions('x', { ...DEFAULT_STYLE, bgColor: 'white' }), ['errBgColor']);
  // Transparent preset skips bgColor validation
  assert.deepEqual(
    validateOptions('x', { ...DEFAULT_STYLE, bgPreset: 'transparent', bgColor: 'invalid' }),
    [],
  );

  assert.equal(isValidHexColor('#0f172a'), true);
  assert.equal(isValidHexColor('#FFF'), false);
  assert.equal(normalizeHexColor('#ABCDEF', '#000000'), '#abcdef');
  assert.equal(normalizeHexColor('bad', '#000000'), '#000000');
});

test('wrapMarkdown and buildTexDocument format cleanly', () => {
  assert.equal(wrapMarkdown('', true), '');
  assert.equal(wrapMarkdown('a\n+\nb', false), '$a + b$');
  assert.equal(wrapMarkdown('  a = b  ', true), '$$\na = b\n$$');

  assert.equal(buildTexDocument('   ', true), '');
  const texDisplay = buildTexDocument('E = mc^2', true, 'Einstein % 100\nline2');
  assert.ok(texDisplay.startsWith('% Einstein   100 line2\n\\documentclass[12pt]{article}'));
  assert.ok(texDisplay.includes('\\[\nE = mc^2\n\\]'));

  const texInline = buildTexDocument('a\n+ b', false);
  assert.ok(texInline.includes('$a + b$'));
});

test('latexToReadableUnicode handles commands safely without prefix corruption', () => {
  const out = latexToReadableUnicode('\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}');
  assert.ok(out.includes('∫'));
  assert.ok(out.includes('∞'));
  assert.ok(out.includes('√'));
  assert.ok(out.includes('π'));
  assert.ok(!out.includes('∈fty'), 'Should not corrupt \\infty via \\in replacement');

  const nested = latexToReadableUnicode('\\frac{1}{1 + \\frac{1}{x}}');
  assert.equal(nested, '1/(1 + 1/x)');
});

test('buildStyledSvgCard produces XML-safe SVG without <title> or <foreignObject>', () => {
  const svg = buildStyledSvgCard({
    latex: 'a < b & c > "d" \'e\'',
    displayMode: true,
    scale: 1.5,
    padding: 24,
    textColor: '#0f172a',
    bgColor: '#ffffff',
    transparent: false,
    showCaption: true,
    ariaLabel: 'Inequality <test> & "quoted"',
  });
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" role="img"'));
  assert.ok(svg.includes('aria-label="Inequality &lt;test&gt; &amp; &quot;quoted&quot;"'));
  assert.ok(svg.includes('a &lt; b &amp; c &gt; &quot;d&quot; &apos;e&apos;'));
  assert.ok(svg.includes('<rect '));
  assert.ok(!svg.includes('<title'));
  assert.ok(!svg.includes('<foreignObject'));

  const transparentSvg = buildStyledSvgCard({
    latex: 'x^2',
    displayMode: false,
    scale: 1,
    padding: 16,
    textColor: '#111111',
    bgColor: '#ffffff',
    transparent: true,
    showCaption: false,
  });
  assert.ok(!transparentSvg.includes('<rect '));
  assert.equal(escapeXml('<&"\'>'), '&lt;&amp;&quot;&apos;&gt;');
});

test('sanitizeFilename handles edge cases safely', () => {
  assert.equal(sanitizeFilename('Euler Identity!!'), 'euler-identity');
  assert.equal(sanitizeFilename('   ///   '), 'equation');
  assert.equal(sanitizeFilename('a'.repeat(100)).length, BOUNDS.maxFilenameLength);
});

test('en.json and vi.json have exact 1:1 ui key parity and clean content', () => {
  const en = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'locales/en.json'), 'utf8'));
  const vi = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'locales/vi.json'), 'utf8'));

  const enKeys = Object.keys(en.ui).sort();
  const viKeys = Object.keys(vi.ui).sort();
  assert.deepEqual(enKeys, viKeys);

  for (const [label, pack] of [
    ['en', en],
    ['vi', vi],
  ] as const) {
    assert.ok(pack.title.length > 0);
    assert.ok(pack.description.length > 0);
    assert.equal(pack.steps.length, 3);
    assert.ok(pack.example.length > 0);
    assert.ok(pack.faqs.length >= 2 && pack.faqs.length <= 3);

    const serialized = JSON.stringify(pack);
    assert.ok(!serialized.includes('TODO'), `${label} contains TODO`);
    assert.ok(!serialized.includes('noindex'), `${label} contains noindex`);
    assert.ok(!serialized.includes('example.com'), `${label} contains example.com`);

    for (const [k, v] of Object.entries(pack.ui)) {
      assert.equal(typeof v, 'string');
      assert.ok((v as string).trim().length > 0, `${label}.ui.${k} must not be empty`);
    }
  }

  // Every preset & category & symbol group labelKey exists in ui
  for (const preset of LATEX_PRESETS) {
    assert.ok(en.ui[preset.labelKey], `Missing en.ui.${preset.labelKey}`);
    assert.ok(vi.ui[preset.labelKey], `Missing vi.ui.${preset.labelKey}`);
  }
  for (const group of SYMBOL_GROUPS) {
    assert.ok(en.ui[group.labelKey], `Missing en.ui.${group.labelKey}`);
    assert.ok(vi.ui[group.labelKey], `Missing vi.ui.${group.labelKey}`);
  }
});
