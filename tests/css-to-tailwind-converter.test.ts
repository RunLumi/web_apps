import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_OPTIONS,
  MAX_DECLARATIONS,
  MAX_INPUT_LENGTH,
  PRESETS,
  SUPPORTED_PROPERTY_COUNT,
  convertCssToTailwind,
  deltaE76,
  formatReport,
  matchTailwindColor,
  parseCssColor,
  sanitizePrefix,
  stripCssComments,
} from '../src/apps/css-to-tailwind-converter/converter.ts';

test('supports 150+ CSS properties', () => {
  assert.ok(
    SUPPORTED_PROPERTY_COUNT >= 150,
    `Expected >= 150 supported properties, got ${SUPPORTED_PROPERTY_COUNT}`,
  );
});

test('matches worked example exactly', () => {
  const css = `
    padding: 16px 24px;
    background-color: #1d4ed8;
    color: #ffffff;
    border-radius: 8px;
  `;
  const res = convertCssToTailwind(css, DEFAULT_OPTIONS);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.rawOutput, 'py-4 px-6 text-white bg-blue-700 rounded-lg');
  assert.equal(res.stats.total, 4);
  assert.equal(res.stats.exact, 4);
  assert.equal(res.stats.unmapped, 0);
  assert.equal(res.stats.coverage, 1);
  assert.equal(res.jsxOutput, 'className="py-4 px-6 text-white bg-blue-700 rounded-lg"');
  assert.equal(res.htmlOutput, 'class="py-4 px-6 text-white bg-blue-700 rounded-lg"');
});

test('strips CSS comments without corrupting quoted strings', () => {
  const raw = '/* header */ .a { content: "/* keep */"; padding: 8px; /* inline */ }';
  const cleaned = stripCssComments(raw);
  assert.ok(cleaned.includes('"/* keep */"'));
  assert.ok(!cleaned.includes('header'));
  assert.ok(!cleaned.includes('inline'));
});

test('handles shorthand padding & margin expansion (1/2/3/4 values) and logical properties', () => {
  const css = `
    padding: 16px;
    margin: 8px 16px;
    padding: 4px 8px 12px;
    margin: 4px 8px 12px 16px;
  `;
  const physical = convertCssToTailwind(css, { sortClasses: false, logicalProperties: false });
  assert.equal(physical.ok, true);
  if (!physical.ok) return;
  assert.deepEqual(physical.audit[0].classes, ['p-4']);
  assert.deepEqual(physical.audit[1].classes, ['my-2', 'mx-4']);
  assert.deepEqual(physical.audit[2].classes, ['pt-1', 'px-2', 'pb-3']);
  assert.deepEqual(physical.audit[3].classes, ['mt-1', 'mr-2', 'mb-3', 'ml-4']);

  const logical = convertCssToTailwind(
    'margin: 4px 8px 12px 16px; padding-left: 12px; padding-right: 4px; left: 0; text-align: right;',
    { sortClasses: false, logicalProperties: true },
  );
  assert.equal(logical.ok, true);
  if (!logical.ok) return;
  assert.deepEqual(logical.audit[0].classes, ['mt-1', 'me-2', 'mb-3', 'ms-4']);
  assert.deepEqual(logical.audit[1].classes, ['ps-3']);
  assert.deepEqual(logical.audit[2].classes, ['pe-1']);
  assert.deepEqual(logical.audit[3].classes, ['start-0']);
  assert.deepEqual(logical.audit[4].classes, ['text-end']);
});

test('supports exact spacing scale, negative values, custom remBase, and arbitrary fallback', () => {
  const res = convertCssToTailwind(
    'margin-top: -16px; padding: 13px; width: 1.5rem;',
    { remBase: 16, sortClasses: false },
  );
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.deepEqual(res.audit[0].classes, ['-mt-4']);
  assert.equal(res.audit[0].status, 'exact');
  assert.deepEqual(res.audit[1].classes, ['p-[13px]']);
  assert.equal(res.audit[1].status, 'arbitrary');
  assert.deepEqual(res.audit[2].classes, ['w-6']);

  const customRem = convertCssToTailwind('padding: 10px;', { remBase: 10 });
  assert.equal(customRem.ok, true);
  if (!customRem.ok) return;
  assert.deepEqual(customRem.audit[0].classes, ['p-4']);
});

test('handles Tailwind v3 vs v4 differences for important, radius, shadow, and outline', () => {
  const css = `
    padding: 16px !important;
    border-radius: 2px;
    border-radius: 4px;
    box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
    outline: none;
  `;
  const v4 = convertCssToTailwind(css, { version: 'v4', sortClasses: false });
  const v3 = convertCssToTailwind(css, { version: 'v3', sortClasses: false });
  assert.equal(v4.ok && v3.ok, true);
  if (!v4.ok || !v3.ok) return;

  assert.deepEqual(v4.audit[0].classes, ['p-4!']);
  assert.deepEqual(v3.audit[0].classes, ['!p-4']);
  assert.deepEqual(v4.audit[1].classes, ['rounded-xs']);
  assert.deepEqual(v3.audit[1].classes, ['rounded-sm']);
  assert.deepEqual(v4.audit[2].classes, ['rounded-sm']);
  assert.deepEqual(v3.audit[2].classes, ['rounded']);
  assert.deepEqual(v4.audit[3].classes, ['shadow-xs']);
  assert.deepEqual(v3.audit[3].classes, ['shadow-sm']);
  assert.deepEqual(v4.audit[4].classes, ['outline-hidden']);
  assert.deepEqual(v3.audit[4].classes, ['outline-none']);
});

test('handles pseudo-states, pseudo-elements, and @media breakpoints/dark mode', () => {
  const css = `
    .btn { display: inline-flex; background-color: #1d4ed8; }
    .btn:hover { background-color: #1e40af; }
    .btn:focus-visible { outline: none; }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn::before { content: ""; }
    @media (min-width: 768px) {
      .btn { padding: 12px 24px; }
    }
    @media (min-width: 1024px) {
      .btn { gap: 16px; }
    }
    @media (prefers-color-scheme: dark) {
      .btn { background-color: #0f172a; }
    }
  `;
  const res = convertCssToTailwind(css, { version: 'v4' });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.ok(res.classes.includes('inline-flex'));
  assert.ok(res.classes.includes('hover:bg-blue-800'));
  assert.ok(res.classes.includes('focus-visible:outline-hidden'));
  assert.ok(res.classes.includes('disabled:opacity-50'));
  assert.ok(res.classes.includes('disabled:cursor-not-allowed'));
  assert.ok(res.classes.includes('before:content-[""]'));
  assert.ok(res.classes.includes('md:py-3'));
  assert.ok(res.classes.includes('md:px-6'));
  assert.ok(res.classes.includes('lg:gap-4'));
  assert.ok(res.classes.includes('dark:bg-slate-900'));
  assert.ok(res.rules.length >= 6);
});

test('matches exact colors, nearest palette with ΔE, arbitrary hex, and alpha modifiers', () => {
  assert.equal(deltaE76([50, 0, 0], [50, 0, 0]), 0);
  const exact = matchTailwindColor('#1d4ed8');
  assert.equal(exact.name, 'blue-700');
  assert.equal(exact.exact, true);
  assert.equal(exact.deltaE, 0);

  const close = matchTailwindColor('#1e50dc');
  assert.equal(close.name, 'blue-700');
  assert.equal(close.exact, false);
  assert.ok(close.deltaE > 0 && close.deltaE < 5);

  const nearestRes = convertCssToTailwind('background-color: #1e50dc;', { colorMode: 'nearest' });
  assert.equal(nearestRes.ok, true);
  if (!nearestRes.ok) return;
  assert.deepEqual(nearestRes.audit[0].classes, ['bg-blue-700']);
  assert.equal(nearestRes.audit[0].status, 'nearest');

  const arbRes = convertCssToTailwind('background-color: #1e50dc;', { colorMode: 'arbitrary' });
  assert.equal(arbRes.ok, true);
  if (!arbRes.ok) return;
  assert.deepEqual(arbRes.audit[0].classes, ['bg-[#1e50dc]']);
  assert.equal(arbRes.audit[0].status, 'arbitrary');

  const rgba = parseCssColor('rgba(29, 78, 216, 0.5)');
  assert.equal(rgba?.hex, '#1d4ed8');
  assert.equal(rgba?.alpha, 0.5);

  const alphaRes = convertCssToTailwind('color: rgba(29, 78, 216, 0.5);');
  assert.equal(alphaRes.ok, true);
  if (!alphaRes.ok) return;
  assert.deepEqual(alphaRes.audit[0].classes, ['text-blue-700/50']);

  const hsl = parseCssColor('hsl(0, 100%, 50%)');
  assert.equal(hsl?.hex, '#ff0000');

  const named = parseCssColor('rebeccapurple');
  assert.equal(named?.hex, '#663399');
});

test('supports prefix sanitization, v3 tw- prefix, and v4 tw: prefix', () => {
  assert.equal(sanitizePrefix(' tw-!@# '), 'tw-');
  const v3 = convertCssToTailwind('.card:hover { margin-top: -8px; display: flex; }', {
    version: 'v3',
    prefix: 'tw-',
    sortClasses: false,
  });
  assert.equal(v3.ok, true);
  if (!v3.ok) return;
  assert.ok(v3.classes.includes('hover:-tw-mt-2'));
  assert.ok(v3.classes.includes('hover:tw-flex'));

  const v4 = convertCssToTailwind('.card:hover { padding: 16px !important; }', {
    version: 'v4',
    prefix: 'tw:',
  });
  assert.equal(v4.ok, true);
  if (!v4.ok) return;
  assert.ok(v4.classes.includes('tw:hover:p-4!'));
});

test('converts complex flexbox, grid, typography, border, transform, and transition properties', () => {
  const css = `
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-column: span 2 / span 2;
    gap: 16px 24px;
    font-size: 24px;
    font-weight: 700;
    line-height: 1.25;
    border: 2px dashed #ef4444;
    transform: translateY(-4px) scale(1.05) rotate(45deg);
    transition: all 200ms ease-out;
  `;
  const res = convertCssToTailwind(css, { sortClasses: false });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.ok(res.classes.includes('grid'));
  assert.ok(res.classes.includes('grid-cols-3'));
  assert.ok(res.classes.includes('col-span-2'));
  assert.ok(res.classes.includes('gap-y-4'));
  assert.ok(res.classes.includes('gap-x-6'));
  assert.ok(res.classes.includes('text-2xl'));
  assert.ok(res.classes.includes('font-bold'));
  assert.ok(res.classes.includes('leading-tight'));
  assert.ok(res.classes.includes('border-2'));
  assert.ok(res.classes.includes('border-dashed'));
  assert.ok(res.classes.includes('border-red-500'));
  assert.ok(res.classes.includes('-translate-y-1'));
  assert.ok(res.classes.includes('scale-105'));
  assert.ok(res.classes.includes('rotate-45'));
  assert.ok(res.classes.includes('transition-all'));
  assert.ok(res.classes.includes('duration-200'));
  assert.ok(res.classes.includes('ease-out'));
});

test('deduplicates and canonically sorts output classes', () => {
  const res = convertCssToTailwind(
    'border-radius: 8px; display: flex; display: flex; color: #ffffff; padding: 16px;',
    { sortClasses: true },
  );
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.deepEqual(res.classes, ['flex', 'p-4', 'text-white', 'rounded-lg']);
});

test('handles all 4 presets cleanly with high coverage', () => {
  assert.equal(PRESETS.length, 4);
  for (const preset of PRESETS) {
    const res = convertCssToTailwind(preset.css);
    assert.equal(res.ok, true, `Preset ${preset.id} failed`);
    if (!res.ok) continue;
    assert.ok(res.stats.coverage >= 0.9, `Preset ${preset.id} coverage too low: ${res.stats.coverage}`);
    assert.ok(res.classes.length >= 8);
  }
});

test('flags unknown properties, CSS custom properties, and @keyframes as unmapped', () => {
  const css = `
    display: flex;
    --card-bg: #fff;
    unknown-vendor-prop: magic;
    @keyframes fade { from { opacity: 0; } to { opacity: 1; } }
  `;
  const res = convertCssToTailwind(css);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.stats.exact, 1);
  assert.equal(res.stats.unmapped, 3);
  assert.equal(res.audit[1].noteCode, 'custom_property');
  assert.equal(res.audit[2].noteCode, 'unknown_property');
  assert.equal(res.audit[3].noteCode, 'unsupported_rule');
});

test('formats downloadable markdown report', () => {
  const res = convertCssToTailwind('padding: 16px; background-color: #1e50dc;', {
    colorMode: 'nearest',
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  const report = formatReport(res, {
    title: 'Test Report',
    coverage: 'Coverage',
    classes: 'Classes',
    audit: 'Audit',
    status: 'Status',
    declaration: 'Declaration',
    output: 'Output',
    deltaE: 'ΔE',
  });
  assert.ok(report.includes('# Test Report'));
  assert.ok(report.includes('Coverage: 100% (2/2)'));
  assert.ok(report.includes('nearest (ΔE'));
  assert.ok(report.includes('bg-blue-700'));
});

test('enforces validation errors and bounds', () => {
  assert.deepEqual(convertCssToTailwind('   '), { ok: false, errorCode: 'empty' });
  assert.deepEqual(convertCssToTailwind('/* only comment */'), {
    ok: false,
    errorCode: 'no_declarations',
  });
  assert.deepEqual(convertCssToTailwind('a'.repeat(MAX_INPUT_LENGTH + 1)), {
    ok: false,
    errorCode: 'too_large',
  });
  assert.deepEqual(convertCssToTailwind('padding: 8px;', { remBase: 4 }), {
    ok: false,
    errorCode: 'invalid_rem_base',
  });
  assert.deepEqual(convertCssToTailwind('padding: 8px;', { remBase: 64 }), {
    ok: false,
    errorCode: 'invalid_rem_base',
  });
  const manyDecls = Array.from({ length: MAX_DECLARATIONS + 1 }, () => 'padding: 8px;').join('\n');
  assert.deepEqual(convertCssToTailwind(manyDecls), {
    ok: false,
    errorCode: 'too_many_declarations',
  });
});
