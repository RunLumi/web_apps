import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildJsonReport,
  buildMarkdownReport,
  CHATTER_THRESHOLD_MS,
  clampChatterThreshold,
  classifyRollover,
  computeCoverage,
  createInitialSession,
  evaluateChords,
  formatChordCombo,
  GAMING_CHORDS,
  getKeyVisualState,
  isLayoutId,
  KEYBOARD_LAYOUTS,
  MAX_EVENT_LOG,
  processKeyEvent,
  releaseAllHeldKeys,
  type ReportLabels,
} from '../src/apps/keyboard-rollover-tester/keyboard.ts';

function sampleLabels(layoutName: string, rolloverClassText: string): ReportLabels {
  return {
    title: 'Keyboard Rollover & Ghosting QA Report',
    dateLabel: 'Inspection date',
    layoutLabel: 'Layout',
    layoutName,
    modelLabel: 'Keyboard model',
    switchLabel: 'Switch type',
    noteLabel: 'Note',
    unspecified: 'Not specified',
    preventDefaultLabel: 'Prevent default',
    enabled: 'Enabled',
    disabled: 'Disabled',
    thresholdLabel: 'Chatter threshold',
    summaryHeading: 'Summary',
    peakRolloverLabel: 'Peak simultaneous keys',
    peakNonModLabel: 'Peak non-modifier keys',
    rolloverClassLabel: 'Rollover class',
    rolloverClassText,
    coverageLabel: 'Key coverage',
    totalPressesLabel: 'Total non-repeat presses',
    chatterCountLabel: 'Total chatter events',
    chatterHeading: 'Switch Chatter Alerts',
    noChatterLine: 'No switch chatter alerts were recorded.',
    chatterColCode: 'Code',
    chatterColKey: 'Key',
    chatterColMinGap: 'Min gap',
    chatterColHits: 'Chatter hits',
    chordsHeading: 'Gaming Chord Results',
    chordColName: 'Chord',
    chordColCombo: 'Keys',
    chordColPeak: 'Best matched',
    chordColStatus: 'Status',
    chordPass: 'PASS',
    chordIncomplete: 'Incomplete',
    chordNames: {
      'wasd-fps': 'WASD FPS Movement',
      'moba-cast': 'MOBA Ability Cluster',
      'alpha-top': 'Top Alpha Sweep',
      'alpha-home': 'Home Row Sweep',
      'dual-shift': 'Dual-Shift Ghost Test',
    },
    untestedHeading: 'Untested Keys',
    allTestedLine: 'All keys in this layout were tested.',
    footerNote: 'Local report footer',
  };
}

test('layout definitions have exact ANSI 104, TKL 87, and 60% 61 unique keys within bounds', () => {
  const expectedCounts = [
    ['ansi-104', 104],
    ['tkl-87', 87],
    ['compact-61', 61],
  ] as const;

  for (const [id, count] of expectedCounts) {
    assert.equal(isLayoutId(id), true);
    const layout = KEYBOARD_LAYOUTS[id];
    assert.equal(layout.keyCount, count);
    assert.equal(layout.keys.length, count);

    const seen = new Set<string>();
    for (const key of layout.keys) {
      assert.equal(seen.has(key.code), false, `Duplicate code ${key.code} in ${id}`);
      seen.add(key.code);
      assert.ok(key.x >= 0, `${id} ${key.code} x < 0`);
      assert.ok(key.y >= 0, `${id} ${key.code} y < 0`);
      assert.ok(key.w > 0 && key.h > 0, `${id} ${key.code} non-positive size`);
      assert.ok(
        key.x + key.w <= layout.totalWidth + 0.001,
        `${id} ${key.code} overflows width`,
      );
      assert.ok(
        key.y + key.h <= layout.totalHeight + 0.001,
        `${id} ${key.code} overflows height`,
      );
    }
  }
  assert.equal(isLayoutId('iso-105'), false);
});

test('all gaming chord presets use only valid keys present in every layout', () => {
  for (const layout of Object.values(KEYBOARD_LAYOUTS)) {
    const codeSet = new Set(layout.keys.map((k) => k.code));
    for (const chord of GAMING_CHORDS) {
      for (const code of chord.codes) {
        assert.equal(codeSet.has(code), true, `Missing ${code} in ${layout.id} for ${chord.id}`);
      }
    }
  }
  assert.equal(formatChordCombo(['KeyW', 'KeyA', 'Space']), 'W+A+Space');
});

test('classifyRollover maps peak simultaneous key counts accurately', () => {
  assert.equal(classifyRollover(-1), 'none');
  assert.equal(classifyRollover(Number.NaN), 'none');
  assert.equal(classifyRollover(0), 'none');
  assert.equal(classifyRollover(1), '2kro');
  assert.equal(classifyRollover(2), '2kro');
  assert.equal(classifyRollover(3), '6kro');
  assert.equal(classifyRollover(6), '6kro');
  assert.equal(classifyRollover(7), 'nkro');
  assert.equal(classifyRollover(12), 'nkro');
});

test('worked example: 7-key WASD FPS chord on 60% Compact + 18.4 ms chatter on KeyA', () => {
  let state = createInitialSession();
  const chord = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ControlLeft'];

  chord.forEach((code, index) => {
    state = processKeyEvent(
      state,
      { type: 'down', code, key: code, timestampMs: 100 + index * 5 },
      CHATTER_THRESHOLD_MS,
    );
  });

  assert.equal(state.heldCodes.length, 7);
  assert.equal(state.peakRollover, 7);
  assert.equal(state.peakNonModifierRollover, 5);
  assert.equal(classifyRollover(state.peakRollover), 'nkro');

  const coverage60 = computeCoverage(KEYBOARD_LAYOUTS['compact-61'], state.testedCodes);
  assert.equal(coverage60.tested, 7);
  assert.equal(coverage60.total, 61);
  assert.equal(coverage60.percent, 11.5);

  const chordStatuses = evaluateChords(state);
  const wasdStatus = chordStatuses.find((c) => c.id === 'wasd-fps');
  assert.ok(wasdStatus);
  assert.equal(wasdStatus.activeNow, true);
  assert.equal(wasdStatus.passed, true);
  assert.equal(wasdStatus.peakMatched, 7);

  // Release KeyA then double-fire KeyA 18.4 ms after its previous keydown (at t = 105)
  state = processKeyEvent(state, { type: 'up', code: 'KeyA', key: 'a', timestampMs: 112 });
  assert.equal(state.metricsByCode.KeyA.lastHoldMs, 7);
  state = processKeyEvent(state, { type: 'down', code: 'KeyA', key: 'a', timestampMs: 123.4 });

  assert.equal(state.totalChatterEvents, 1);
  assert.deepEqual(state.chatterCodes, ['KeyA']);
  assert.equal(state.metricsByCode.KeyA.minGapMs, 18.4);
  assert.equal(state.metricsByCode.KeyA.chatterCount, 1);
});

test('chatter threshold boundary (< 30 ms vs === 30 ms) and repeat filtering', () => {
  let state = createInitialSession();
  state = processKeyEvent(state, { type: 'down', code: 'KeyJ', key: 'j', timestampMs: 1000 });
  // OS auto-repeat should not trigger chatter or increment pressCount
  state = processKeyEvent(state, {
    type: 'down',
    code: 'KeyJ',
    key: 'j',
    timestampMs: 1010,
    repeat: true,
  });
  assert.equal(state.totalChatterEvents, 0);
  assert.equal(state.totalPresses, 1);
  assert.equal(state.metricsByCode.KeyJ.repeatCount, 1);

  state = processKeyEvent(state, { type: 'up', code: 'KeyJ', key: 'j', timestampMs: 1020 });
  // Exactly 30 ms gap -> NOT chatter
  state = processKeyEvent(state, { type: 'down', code: 'KeyJ', key: 'j', timestampMs: 1030 });
  assert.equal(state.totalChatterEvents, 0);
  assert.equal(state.metricsByCode.KeyJ.minGapMs, 30);

  // 29.9 ms gap -> IS chatter
  state = processKeyEvent(state, { type: 'up', code: 'KeyJ', key: 'j', timestampMs: 1040 });
  state = processKeyEvent(state, { type: 'down', code: 'KeyJ', key: 'j', timestampMs: 1059.9 });
  assert.equal(state.totalChatterEvents, 1);
  assert.equal(state.metricsByCode.KeyJ.minGapMs, 29.9);
  assert.equal(state.lastEvent?.chatterFlag, true);
});

test('visual key state priority, coverage per layout, and blur release', () => {
  let state = createInitialSession();
  state = processKeyEvent(state, { type: 'down', code: 'Numpad5', key: '5', timestampMs: 10 });
  state = processKeyEvent(state, { type: 'down', code: 'KeyK', key: 'k', timestampMs: 20 });
  state = processKeyEvent(state, { type: 'up', code: 'KeyK', key: 'k', timestampMs: 25 });
  state = processKeyEvent(state, { type: 'down', code: 'KeyK', key: 'k', timestampMs: 35 });

  // Numpad5 only counts toward ANSI 104, not TKL 87 or Compact 61
  assert.equal(computeCoverage(KEYBOARD_LAYOUTS['ansi-104'], state.testedCodes).tested, 2);
  assert.equal(computeCoverage(KEYBOARD_LAYOUTS['tkl-87'], state.testedCodes).tested, 1);
  assert.equal(computeCoverage(KEYBOARD_LAYOUTS['compact-61'], state.testedCodes).tested, 1);

  const held = new Set(state.heldCodes);
  const tested = new Set(state.testedCodes);
  const chatter = new Set(state.chatterCodes);

  assert.equal(getKeyVisualState('KeyK', held, tested, chatter), 'held');
  assert.equal(getKeyVisualState('KeyZ', held, tested, chatter), 'untested');

  state = releaseAllHeldKeys(state);
  assert.equal(state.heldCodes.length, 0);
  const afterBlurHeld = new Set(state.heldCodes);
  assert.equal(getKeyVisualState('KeyK', afterBlurHeld, tested, chatter), 'chatter');
  assert.equal(getKeyVisualState('Numpad5', afterBlurHeld, tested, chatter), 'tested');
  assert.equal(state.peakRollover, 2);
});

test('bounds: invalid empty codes ignored, threshold clamped, event log capped at 100', () => {
  assert.equal(clampChatterThreshold(1), 5);
  assert.equal(clampChatterThreshold(500), 100);
  assert.equal(clampChatterThreshold(Number.NaN), 30);

  let state = createInitialSession();
  const unchanged = processKeyEvent(state, { type: 'down', code: '   ', key: ' ', timestampMs: 10 });
  assert.equal(unchanged, state);

  for (let i = 0; i < MAX_EVENT_LOG + 25; i += 1) {
    state = processKeyEvent(state, {
      type: 'down',
      code: 'KeyQ',
      key: 'q',
      timestampMs: 1000 + i * 50,
    });
  }
  assert.equal(state.eventLog.length, MAX_EVENT_LOG);
  assert.equal(state.totalPresses, MAX_EVENT_LOG + 25);
});

test('markdown and json QA reports escape safely and include exact telemetry', () => {
  let state = createInitialSession();
  state = processKeyEvent(state, { type: 'down', code: 'KeyW', key: 'w', timestampMs: 100 });
  state = processKeyEvent(state, { type: 'up', code: 'KeyW', key: 'w', timestampMs: 105 });
  state = processKeyEvent(state, { type: 'down', code: 'KeyW', key: 'w', timestampMs: 118 });

  const meta = {
    model: 'Keychron | Q1\nPro',
    switchType: 'Gateron Red',
    note: 'Wired USB test',
    isoDate: '2026-12-20',
    preventDefaultEnabled: true,
    chatterThresholdMs: 30,
  };
  const labels = sampleLabels('60% Compact (61)', '2KRO');

  const md = buildMarkdownReport(state, KEYBOARD_LAYOUTS['compact-61'], meta, labels);
  assert.ok(md.includes('Keychron \\| Q1 Pro'));
  assert.ok(md.includes('`KeyW` | W | 18 ms | 1'));
  assert.ok(md.includes('1 / 61 (1.6%)'));
  assert.ok(md.includes('## Untested Keys (60)'));

  const jsonStr = buildJsonReport(state, KEYBOARD_LAYOUTS['compact-61'], meta, labels);
  const parsed = JSON.parse(jsonStr) as {
    schema: string;
    summary: { peakRollover: number; coveragePercent: number; totalChatterEvents: number };
    chatterAlerts: Array<{ code: string; minGapMs: number }>;
    untestedCodes: string[];
  };
  assert.equal(parsed.schema, 'lumi-keyboard-rollover-qa/v1');
  assert.equal(parsed.summary.peakRollover, 1);
  assert.equal(parsed.summary.coveragePercent, 1.6);
  assert.equal(parsed.summary.totalChatterEvents, 1);
  assert.equal(parsed.chatterAlerts[0].code, 'KeyW');
  assert.equal(parsed.chatterAlerts[0].minGapMs, 18);
  assert.equal(parsed.untestedCodes.length, 60);
});
