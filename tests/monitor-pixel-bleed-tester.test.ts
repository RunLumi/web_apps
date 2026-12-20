import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildJsonReport,
  buildMarkdownReport,
  buildZoneMap,
  byteToHex,
  CMY_BARS,
  CONTRAST_RAMP_BLACK_STEPS,
  CONTRAST_RAMP_FULL_STEPS,
  CONTRAST_RAMP_WHITE_STEPS,
  countDefectsByType,
  createDefectEntry,
  escapeMarkdownCell,
  evaluateQa,
  formatAspectRatio,
  getPatternById,
  getPatternIndex,
  GRAY_UNIFORMITY_STEPS,
  MAX_DEFECTS,
  MAX_NOTE_LENGTH,
  PANEL_ZONES,
  PATTERN_COUNT,
  sanitizeText,
  stepPattern,
  stepPatternIndex,
  TEST_PATTERNS,
  WHITE_BALANCE_STOPS,
  type DefectEntry,
  type PatternId,
  type QaReportLabels,
  type QaReportMeta,
} from '../src/apps/monitor-pixel-bleed-tester/patterns.ts';

function makeSampleLabels(): QaReportLabels {
  const patternLabels = {} as Record<PatternId, string>;
  for (const pat of TEST_PATTERNS) {
    patternLabels[pat.id] = pat.id;
  }
  return {
    title: 'Monitor QA Report',
    date: 'Date',
    model: 'Model',
    resolution: 'Resolution',
    refreshNote: 'Refresh',
    patternsTested: 'Patterns tested',
    grade: 'QA Grade',
    gradeLabels: {
      pass: 'PASS',
      review: 'REVIEW',
      fail: 'FAIL',
    },
    summaryHeading: 'Summary',
    totalDefects: 'Total defects',
    deadPixels: 'Dead pixels',
    stuckPixels: 'Stuck pixels',
    bleedLabel: 'Backlight bleed',
    tintLabel: 'Tint',
    zoneMapHeading: '3×3 Zone Map',
    defectTableHeading: 'Logged Defects',
    colIndex: '#',
    colType: 'Type',
    colZone: 'Zone',
    colSeverity: 'Severity',
    colPattern: 'Pattern',
    colNote: 'Note',
    noDefectsLine: 'No defects logged.',
    unspecified: 'Unspecified',
    typeLabels: {
      dead: 'Dead pixel',
      'stuck-red': 'Stuck red',
      'stuck-green': 'Stuck green',
      'stuck-blue': 'Stuck blue',
      bleed: 'Bleed',
      tint: 'Tint',
    },
    zoneLabels: {
      TL: 'Top Left',
      TC: 'Top Center',
      TR: 'Top Right',
      ML: 'Middle Left',
      C: 'Center',
      MR: 'Middle Right',
      BL: 'Bottom Left',
      BC: 'Bottom Center',
      BR: 'Bottom Right',
    },
    severityLabels: {
      minor: 'Minor',
      moderate: 'Moderate',
      severe: 'Severe',
    },
    patternLabels,
    footerNote: 'Local QA report.',
  };
}

function makeDefect(overrides: Partial<DefectEntry> = {}): DefectEntry {
  return {
    id: overrides.id ?? 'd-1',
    type: overrides.type ?? 'dead',
    zone: overrides.zone ?? 'TL',
    severity: overrides.severity ?? 'minor',
    note: overrides.note ?? '',
    patternId: overrides.patternId ?? 'black',
    timestampIso: overrides.timestampIso ?? '2026-12-20T12:00:00.000Z',
  };
}

test('test pattern suite contains 12 unique ordered patterns with complete specs', () => {
  assert.equal(PATTERN_COUNT, 12);
  assert.equal(TEST_PATTERNS.length, 12);

  const ids = new Set(TEST_PATTERNS.map((p) => p.id));
  assert.equal(ids.size, 12);

  TEST_PATTERNS.forEach((pattern, i) => {
    assert.equal(pattern.index, i + 1);
    assert.ok(pattern.checklistKeys.length >= 2);
    assert.ok(pattern.previewSwatches.length >= 1);
  });

  assert.equal(getPatternById('black').hex, '#000000');
  assert.equal(getPatternById('white').hex, '#FFFFFF');
  assert.equal(getPatternById('red').hex, '#FF0000');
  assert.equal(getPatternById('green').hex, '#00FF00');
  assert.equal(getPatternById('blue').hex, '#0000FF');

  assert.deepEqual(
    GRAY_UNIFORMITY_STEPS.map((s) => s.percent),
    [5, 15, 25, 50],
  );
  assert.equal(CONTRAST_RAMP_BLACK_STEPS[0], 0);
  assert.equal(CONTRAST_RAMP_FULL_STEPS.length, 16);
  assert.equal(CONTRAST_RAMP_WHITE_STEPS[CONTRAST_RAMP_WHITE_STEPS.length - 1], 255);
  assert.deepEqual(
    WHITE_BALANCE_STOPS.map((s) => s.kelvin),
    [5000, 6500, 9300],
  );
  assert.deepEqual(
    CMY_BARS.map((b) => b.hex),
    ['#00FFFF', '#FF00FF', '#FFFF00'],
  );
});

test('stepPatternIndex and stepPattern wrap around cleanly forward and backward', () => {
  assert.equal(stepPatternIndex(0, -1, 12), 11);
  assert.equal(stepPatternIndex(11, 1, 12), 0);
  assert.equal(stepPatternIndex(5, 12, 12), 5);
  assert.equal(stepPatternIndex(2, -14, 12), 0);
  assert.equal(stepPatternIndex(3, 1, 0), 0);

  assert.equal(stepPattern('black', -1).id, 'chroma-sharpness');
  assert.equal(stepPattern('chroma-sharpness', 1).id, 'black');
  assert.equal(stepPattern('red', 2).id, 'blue');
  assert.equal(getPatternIndex('blue'), 4);
});

test('createDefectEntry validates fields, limit, and sanitizes notes', () => {
  const valid = createDefectEntry({
    id: 'test-1',
    type: 'stuck-green',
    zone: 'TR',
    severity: 'minor',
    note: '  Bright dot\n\tnear bezel  ',
    patternId: 'black',
    existingCount: 0,
    timestampIso: '2026-12-20T10:00:00.000Z',
  });
  if (!valid.ok) assert.fail(`expected valid defect entry, got error: ${valid.error}`);
  assert.equal(valid.entry.type, 'stuck-green');
  assert.equal(valid.entry.zone, 'TR');
  assert.equal(valid.entry.note, 'Bright dot near bezel');

  const overlong = createDefectEntry({
    id: 'test-2',
    type: 'bleed',
    zone: 'BL',
    severity: 'moderate',
    note: 'x'.repeat(MAX_NOTE_LENGTH + 40),
    patternId: 'black',
    existingCount: 1,
  });
  if (!overlong.ok) assert.fail(`expected truncated note entry, got error: ${overlong.error}`);
  assert.equal(overlong.entry.note.length, MAX_NOTE_LENGTH);

  const atLimit = createDefectEntry({
    id: 'limit',
    type: 'dead',
    zone: 'C',
    severity: 'minor',
    note: '',
    patternId: 'white',
    existingCount: MAX_DEFECTS,
  });
  assert.deepEqual(atLimit, { ok: false, error: 'limit' });

  const badType = createDefectEntry({
    id: 'bad-type',
    type: 'burn-in',
    zone: 'C',
    severity: 'minor',
    note: '',
    patternId: 'white',
    existingCount: 0,
  });
  assert.deepEqual(badType, { ok: false, error: 'type' });

  const badZone = createDefectEntry({
    id: 'bad-zone',
    type: 'dead',
    zone: 'CENTER',
    severity: 'minor',
    note: '',
    patternId: 'white',
    existingCount: 0,
  });
  assert.deepEqual(badZone, { ok: false, error: 'zone' });

  const badSev = createDefectEntry({
    id: 'bad-sev',
    type: 'dead',
    zone: 'C',
    severity: 'critical',
    note: '',
    patternId: 'white',
    existingCount: 0,
  });
  assert.deepEqual(badSev, { ok: false, error: 'severity' });

  const badPattern = createDefectEntry({
    id: 'bad-pat',
    type: 'dead',
    zone: 'C',
    severity: 'minor',
    note: '',
    patternId: 'unknown',
    existingCount: 0,
  });
  assert.deepEqual(badPattern, { ok: false, error: 'pattern' });
});

test('countDefectsByType and buildZoneMap aggregate 3×3 zones and max severity', () => {
  const defects: DefectEntry[] = [
    makeDefect({ id: '1', type: 'stuck-green', zone: 'TR', severity: 'minor' }),
    makeDefect({ id: '2', type: 'bleed', zone: 'BL', severity: 'moderate' }),
    makeDefect({ id: '3', type: 'stuck-red', zone: 'BL', severity: 'severe' }),
    makeDefect({ id: '4', type: 'tint', zone: 'C', severity: 'minor' }),
  ];

  const counts = countDefectsByType(defects);
  assert.equal(counts.total, 4);
  assert.equal(counts.dead, 0);
  assert.equal(counts.stuck, 2);
  assert.equal(counts.stuckRed, 1);
  assert.equal(counts.stuckGreen, 1);
  assert.equal(counts.stuckBlue, 0);
  assert.equal(counts.bleed, 1);
  assert.equal(counts.tint, 1);
  assert.equal(counts.minor, 2);
  assert.equal(counts.moderate, 1);
  assert.equal(counts.severe, 1);
  assert.equal(counts.centerDefects, 1);

  const zones = buildZoneMap(defects);
  assert.equal(zones.length, 9);
  assert.deepEqual(
    zones.map((z) => z.zone),
    [...PANEL_ZONES],
  );

  const bl = zones.find((z) => z.zone === 'BL');
  assert.ok(bl);
  assert.equal(bl.count, 2);
  assert.equal(bl.maxSeverity, 'severe');
  assert.equal(bl.bleedCount, 1);
  assert.equal(bl.stuckCount, 1);

  const tl = zones.find((z) => z.zone === 'TL');
  assert.ok(tl);
  assert.equal(tl.count, 0);
  assert.equal(tl.maxSeverity, null);
});

test('evaluateQa matches worked example and all grade thresholds', () => {
  // Pass when empty
  const passEval = evaluateQa([]);
  assert.equal(passEval.grade, 'pass');
  assert.deepEqual(passEval.reasons, ['no-defects']);

  // Worked example step 1: 1 minor stuck-green (TR) + 1 moderate bleed (BL) => REVIEW
  const step1 = [
    makeDefect({ id: 'e1', type: 'stuck-green', zone: 'TR', severity: 'minor', patternId: 'black' }),
    makeDefect({ id: 'e2', type: 'bleed', zone: 'BL', severity: 'moderate', patternId: 'black' }),
  ];
  const eval1 = evaluateQa(step1);
  assert.equal(eval1.grade, 'review');
  assert.equal(eval1.counts.total, 2);
  assert.equal(eval1.counts.dead, 0);
  assert.equal(eval1.counts.stuck, 1);
  assert.equal(eval1.counts.bleed, 1);
  assert.deepEqual(eval1.reasons, ['bleed-or-tint-moderate']);

  // Worked example step 2: adding 1 minor dead pixel in Center (C) => FAIL
  const step2 = [
    ...step1,
    makeDefect({ id: 'e3', type: 'dead', zone: 'C', severity: 'minor', patternId: 'white' }),
  ];
  const eval2 = evaluateQa(step2);
  assert.equal(eval2.grade, 'fail');
  assert.equal(eval2.counts.total, 3);
  assert.equal(eval2.counts.dead, 1);
  assert.equal(eval2.counts.centerDefects, 1);
  assert.deepEqual(eval2.reasons, ['dead-pixel-center']);

  // Single off-center dead pixel => REVIEW
  const offCenter = evaluateQa([makeDefect({ type: 'dead', zone: 'BR', severity: 'minor' })]);
  assert.equal(offCenter.grade, 'review');
  assert.deepEqual(offCenter.reasons, ['dead-pixel-offcenter']);

  // 2 off-center dead pixels => FAIL
  const twoDead = evaluateQa([
    makeDefect({ id: 'a', type: 'dead', zone: 'TL', severity: 'minor' }),
    makeDefect({ id: 'b', type: 'dead', zone: 'BR', severity: 'minor' }),
  ]);
  assert.equal(twoDead.grade, 'fail');
  assert.deepEqual(twoDead.reasons, ['dead-pixel-limit']);

  // 4 stuck sub-pixels => FAIL
  const fourStuck = evaluateQa([
    makeDefect({ id: 's1', type: 'stuck-red', zone: 'TL', severity: 'minor' }),
    makeDefect({ id: 's2', type: 'stuck-green', zone: 'TR', severity: 'minor' }),
    makeDefect({ id: 's3', type: 'stuck-blue', zone: 'BL', severity: 'minor' }),
    makeDefect({ id: 's4', type: 'stuck-red', zone: 'BR', severity: 'minor' }),
  ]);
  assert.equal(fourStuck.grade, 'fail');
  assert.deepEqual(fourStuck.reasons, ['stuck-pixel-limit']);

  // Any severe defect => FAIL
  const severeEval = evaluateQa([makeDefect({ type: 'bleed', zone: 'BL', severity: 'severe' })]);
  assert.equal(severeEval.grade, 'fail');
  assert.deepEqual(severeEval.reasons, ['severe-defect']);

  // Single minor stuck pixel => REVIEW
  const minorStuck = evaluateQa([makeDefect({ type: 'stuck-blue', zone: 'ML', severity: 'minor' })]);
  assert.equal(minorStuck.grade, 'review');
  assert.deepEqual(minorStuck.reasons, ['minor-stuck-or-bleed']);
});

test('utility helpers handle formatting, clamping, and markdown escaping', () => {
  assert.equal(byteToHex(0), '#000000');
  assert.equal(byteToHex(128), '#808080');
  assert.equal(byteToHex(255), '#FFFFFF');
  assert.equal(byteToHex(-10), '#000000');
  assert.equal(byteToHex(999), '#FFFFFF');

  assert.equal(formatAspectRatio(1920, 1080), '16:9');
  assert.equal(formatAspectRatio(2560, 1600), '16:10');
  assert.equal(formatAspectRatio(3440, 1440), '21:9');
  assert.equal(formatAspectRatio(1366, 768), '16:9');
  assert.equal(formatAspectRatio(5120, 1440), '32:9');
  assert.equal(formatAspectRatio(1024, 768), '4:3');
  assert.equal(formatAspectRatio(0, 1080), '—');

  assert.equal(escapeMarkdownCell('A|B\nC\\D'), 'A\\|B C\\\\D');
  assert.equal(sanitizeText('a\u0000b   c', 10), 'a b c');
});

test('buildMarkdownReport and buildJsonReport generate valid structured reports', () => {
  const labels = makeSampleLabels();
  const meta: QaReportMeta = {
    monitorModel: 'Dell U2723QE',
    resolution: '3840 × 2160',
    refreshNote: '60 Hz · IPS Black',
    testedPatternsCount: 15, // should clamp to 12
    inspectedDateIso: '2026-12-20',
  };

  // Empty pass case
  const emptyEval = evaluateQa([]);
  const emptyMd = buildMarkdownReport(meta, [], emptyEval, labels);
  assert.match(emptyMd, /# Monitor QA Report/);
  assert.match(emptyMd, /PASS/);
  assert.match(emptyMd, /12\/12/);
  assert.match(emptyMd, /No defects logged\./);

  // Non-empty case with pipe characters in note
  const defects: DefectEntry[] = [
    makeDefect({
      id: 'd1',
      type: 'stuck-green',
      zone: 'TR',
      severity: 'minor',
      note: 'Left|right angle',
      patternId: 'black',
    }),
    makeDefect({
      id: 'd2',
      type: 'bleed',
      zone: 'BL',
      severity: 'moderate',
      note: 'Corner glow',
      patternId: 'gray-uniformity',
    }),
  ];
  const evaluation = evaluateQa(defects);
  const md = buildMarkdownReport(meta, defects, evaluation, labels);
  assert.match(md, /REVIEW/);
  assert.match(md, /\| TR: 1 \|/);
  assert.match(md, /\| BL: 1 \|/);
  assert.match(md, /Left\\\|right angle/);
  assert.match(md, /Dell U2723QE/);

  const jsonStr = buildJsonReport(meta, defects, evaluation);
  const parsed = JSON.parse(jsonStr) as {
    schemaVersion: number;
    tool: string;
    coverage: { patternsInspected: number; patternsTotal: number };
    evaluation: { grade: string; counts: { total: number; stuck: number; bleed: number } };
    zoneMap: { zone: string; count: number }[];
    defects: { id: string; note: string }[];
  };
  assert.equal(parsed.schemaVersion, 1);
  assert.equal(parsed.tool, 'monitor-pixel-bleed-tester');
  assert.equal(parsed.coverage.patternsInspected, 12);
  assert.equal(parsed.coverage.patternsTotal, 12);
  assert.equal(parsed.evaluation.grade, 'review');
  assert.equal(parsed.evaluation.counts.total, 2);
  assert.equal(parsed.evaluation.counts.stuck, 1);
  assert.equal(parsed.evaluation.counts.bleed, 1);
  assert.equal(parsed.zoneMap.length, 9);
  assert.equal(parsed.defects.length, 2);
  assert.equal(parsed.defects[0].note, 'Left|right angle');
});
