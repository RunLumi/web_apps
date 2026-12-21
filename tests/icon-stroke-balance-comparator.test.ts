import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_RAW_SVG_LENGTH,
  SCENARIO_IDS,
  analyzeIconSet,
  buildCssTokens,
  buildJsonReport,
  buildPresetPrimitives,
  calculateCorrectedStroke,
  calculateRenderedStrokePx,
  createScenario,
  getKeylineRects,
  parseSafeSvgPrimitives,
  validateComparatorInput,
  type IconSlot,
} from '../src/apps/icon-stroke-balance-comparator/balance.ts';

test('worked example: mixed-libraries renders 2.00, 1.80, 1.50 px at 24px and normalizes to 1.50 px', () => {
  const scenario = createScenario('mixed-libraries');
  assert.equal(scenario.displaySize, 24);
  assert.equal(scenario.targetWeightPx, 1.5);

  const result = analyzeIconSet(scenario.icons, scenario.displaySize, scenario.targetWeightPx);
  assert.equal(result.validationErrors.length, 0);
  assert.equal(result.icons.length, 3);

  const [home, bell, search] = result.icons;
  assert.equal(home.renderedStrokePx, 2);
  assert.equal(bell.renderedStrokePx, 1.8);
  assert.equal(search.renderedStrokePx, 1.5);
  assert.equal(result.strokeSpreadPx, 0.5);

  // Corrected strokes for target 1.50 px at 24px display
  assert.equal(home.correctedStroke, 1.5);
  assert.equal(bell.correctedStroke, 1.25);
  assert.equal(search.correctedStroke, 2);

  // Cross-check target 2.00 px at 24px display
  assert.equal(calculateCorrectedStroke(2, 24, 24), 2);
  assert.equal(calculateCorrectedStroke(2, 24, 20), 1.67);
  assert.equal(calculateCorrectedStroke(2, 24, 32), 2.67);

  // Warnings must flag mixed viewBox and stroke mismatch
  const codes = result.warnings.map((w) => w.code);
  assert.ok(codes.includes('mixed-viewbox'));
  assert.ok(codes.includes('stroke-mismatch'));
  assert.ok(codes.includes('target-tolerance'));
  assert.equal(result.status, 'needs-fix');
});

test('all 6 built-in scenarios analyze with zero validation errors', () => {
  for (const id of SCENARIO_IDS) {
    const scenario = createScenario(id);
    const result = analyzeIconSet(scenario.icons, scenario.displaySize, scenario.targetWeightPx);
    assert.equal(result.validationErrors.length, 0, `scenario ${id} should have no validation errors`);
    assert.ok(result.icons.length >= 2 && result.icons.length <= 6);
    assert.ok(result.balanceScore >= 0 && result.balanceScore <= 100);
    for (const icon of result.icons) {
      assert.ok(icon.primitives.length > 0, `scenario ${id} icon ${icon.label} should have primitives`);
      assert.ok(icon.renderedStrokePx > 0);
      assert.ok(icon.correctedStroke > 0);
    }
  }
});

test('scale factor is accounted for in rendered and corrected stroke calculations', () => {
  assert.equal(calculateRenderedStrokePx(2, 24, 24, 1.25), 2.5);
  assert.equal(calculateCorrectedStroke(2, 24, 24, 1.25), 1.6);
  assert.equal(calculateRenderedStrokePx(1.6, 24, 24, 1.25), 2);
});

test('applying corrected strokes eliminates stroke mismatch and raises balance score', () => {
  const scenario = createScenario('mixed-libraries');
  const before = analyzeIconSet(scenario.icons, scenario.displaySize, scenario.targetWeightPx);
  const fixedIcons: IconSlot[] = scenario.icons.map((icon, idx) => ({
    ...icon,
    declaredStroke: before.icons[idx].correctedStroke,
  }));
  const after = analyzeIconSet(fixedIcons, scenario.displaySize, scenario.targetWeightPx);

  assert.equal(after.strokeSpreadPx, 0);
  assert.ok(after.balanceScore > before.balanceScore);
  assert.ok(!after.warnings.some((w) => w.code === 'stroke-mismatch'));
  assert.ok(after.icons.every((i) => i.withinTolerance));
});

test('perfectly uniform icon set achieves balanced status with high score', () => {
  const uniform: IconSlot[] = [
    {
      id: 'u1',
      label: 'Circle',
      shape: 'circle',
      viewBoxWidth: 24,
      viewBoxHeight: 24,
      declaredStroke: 2,
      lineCap: 'round',
      lineJoin: 'round',
      scaleFactor: 1,
      cornerRadius: 2,
      rawSvg: '',
    },
    {
      id: 'u2',
      label: 'Square',
      shape: 'square',
      viewBoxWidth: 24,
      viewBoxHeight: 24,
      declaredStroke: 2,
      lineCap: 'round',
      lineJoin: 'round',
      scaleFactor: 1,
      cornerRadius: 2,
      rawSvg: '',
    },
  ];
  const result = analyzeIconSet(uniform, 24, 2);
  assert.equal(result.balanceScore, 100);
  assert.equal(result.status, 'balanced');
  assert.equal(result.warnings.length, 0);
});

test('over-bolded-corner scenario catches stroke mismatch, mixed cap, mixed join, and corner radius', () => {
  const scenario = createScenario('over-bolded-corner');
  const result = analyzeIconSet(scenario.icons, scenario.displaySize, scenario.targetWeightPx);
  const codes = result.warnings.map((w) => w.code);
  assert.ok(codes.includes('stroke-mismatch'));
  assert.ok(codes.includes('mixed-linecap'));
  assert.ok(codes.includes('mixed-linejoin'));
  assert.ok(codes.includes('corner-radius-mismatch'));
});

test('keyline guides and aspect ratio classification match icon geometry', () => {
  const keylines = getKeylineRects(24, 24);
  assert.equal(keylines.square.width, 18);
  assert.equal(keylines.square.height, 18);
  assert.equal(keylines.circle.r, 10);
  assert.equal(keylines['horizontal-rect'].width, 20);
  assert.equal(keylines['horizontal-rect'].height, 16);
  assert.equal(keylines['vertical-rect'].width, 16);
  assert.equal(keylines['vertical-rect'].height, 20);

  const scenario = createScenario('aspect-imbalance');
  const result = analyzeIconSet(scenario.icons, scenario.displaySize, scenario.targetWeightPx);
  const wide = result.icons.find((i) => i.shape === 'arrow-wide')!;
  const tall = result.icons.find((i) => i.shape === 'phone-tall')!;
  assert.ok(wide.aspectRatio > 1.2);
  assert.equal(wide.keylineKind, 'horizontal-rect');
  assert.ok(tall.aspectRatio < 0.83);
  assert.equal(tall.keylineKind, 'vertical-rect');
  assert.ok(result.warnings.some((w) => w.code === 'aspect-imbalance'));
});

test('safe SVG parser extracts valid primitives and strips unsafe markup', () => {
  const dirty = `<svg viewBox="0 0 20 20" stroke-width="1.5" stroke-linecap="butt" stroke-linejoin="bevel" onclick="alert(1)">
    <script>alert('xss')</script>
    <path d="M2 10h16" />
    <circle cx="10" cy="10" r="6" />
    <rect x="4" y="4" width="12" height="12" rx="2" />
    <line x1="2" y1="2" x2="18" y2="18" />
    <ellipse cx="10" cy="10" rx="5" ry="3" />
    <polyline points="2,15 10,5 18,15" />
    <polygon points="10,2 18,18 2,18" />
    <path d="M0 0;javascript:alert(1)" />
  </svg>`;

  const parsed = parseSafeSvgPrimitives(dirty);
  assert.equal(parsed.errorCode, undefined);
  assert.equal(parsed.primitives.length, 7);
  assert.deepEqual(parsed.detectedViewBox, { w: 20, h: 20 });
  assert.equal(parsed.detectedStroke, 1.5);
  assert.equal(parsed.detectedCap, 'butt');
  assert.equal(parsed.detectedJoin, 'bevel');
  assert.ok(parsed.strippedCount >= 3);
});

test('safe SVG parser rejects empty, oversized, unsafe-only, and primitive-less input', () => {
  assert.equal(parseSafeSvgPrimitives('   ').errorCode, 'empty');
  assert.equal(parseSafeSvgPrimitives('x'.repeat(MAX_RAW_SVG_LENGTH + 1)).errorCode, 'too-long');
  assert.equal(parseSafeSvgPrimitives('<svg><script>alert(1)</script></svg>').errorCode, 'unsafe-content');
  assert.equal(parseSafeSvgPrimitives('<svg><g></g></svg>').errorCode, 'no-primitives');
});

test('validation reports clear error codes for out-of-range inputs', () => {
  const one = createScenario('mixed-libraries').icons.slice(0, 1);
  assert.ok(validateComparatorInput(one, 24, 1.5).includes('icon-count'));

  const seven = Array.from({ length: 7 }, (_, i) => ({
    ...one[0],
    id: `i-${i}`,
  }));
  assert.ok(validateComparatorInput(seven, 24, 1.5).includes('icon-count'));

  const badIcons: IconSlot[] = [
    { ...one[0], viewBoxWidth: 4, declaredStroke: 12, scaleFactor: 3, cornerRadius: 20 },
    { ...one[0], id: 'ok' },
  ];
  const errs = validateComparatorInput(badIcons, 25 as 24, 9);
  assert.ok(errs.includes('invalid-display-size'));
  assert.ok(errs.includes('invalid-target-weight'));
  assert.ok(errs.includes('invalid-viewbox'));
  assert.ok(errs.includes('invalid-stroke'));
  assert.ok(errs.includes('invalid-scale'));
  assert.ok(errs.includes('invalid-corner-radius'));
});

test('buildPresetPrimitives generates shapes scaled to arbitrary viewBox sizes', () => {
  const p24 = buildPresetPrimitives('square', 24, 24, 2);
  const p32 = buildPresetPrimitives('square', 32, 32, 2);
  assert.equal(p24[0].tag, 'rect');
  assert.equal(p32[0].tag, 'rect');
  if (p24[0].tag === 'rect' && p32[0].tag === 'rect') {
    assert.equal(p24[0].width, 18);
    assert.equal(p32[0].width, 24);
  }
});

test('buildCssTokens and buildJsonReport output accurate deterministic specs', () => {
  const scenario = createScenario('mixed-libraries');
  const result = analyzeIconSet(scenario.icons, scenario.displaySize, scenario.targetWeightPx);

  const css = buildCssTokens(result);
  assert.ok(css.includes('--icon-display-size: 24px;'));
  assert.ok(css.includes('--icon-target-stroke-px: 1.5px;'));
  assert.ok(css.includes('--icon-home-24px-stroke-width: 1.5;'));
  assert.ok(css.includes('--icon-bell-20px-stroke-width: 1.25;'));
  assert.ok(css.includes('--icon-search-32px-stroke-width: 2;'));

  const json = buildJsonReport(result);
  const parsed = JSON.parse(json) as {
    displaySizePx: number;
    targetWeightPx: number;
    strokeSpreadPx: number;
    icons: { label: string; correctedStroke: number }[];
  };
  assert.equal(parsed.displaySizePx, 24);
  assert.equal(parsed.targetWeightPx, 1.5);
  assert.equal(parsed.strokeSpreadPx, 0.5);
  assert.equal(parsed.icons.length, 3);
  assert.equal(parsed.icons[0].correctedStroke, 1.5);
  assert.equal(parsed.icons[1].correctedStroke, 1.25);
  assert.equal(parsed.icons[2].correctedStroke, 2);
});
