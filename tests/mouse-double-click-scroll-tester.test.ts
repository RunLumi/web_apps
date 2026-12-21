import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  DEFAULT_THRESHOLD_MS,
  MAX_THRESHOLD_MS,
  MIN_THRESHOLD_MS,
  buildDemoTrace,
  clampThresholdMs,
  classifyClicks,
  classifyScrollEvents,
  combineVerdicts,
  computeClickSummary,
  computeScrollSummary,
  exportEventsToCsv,
  formatRmaReport,
  normalizeButton,
  recordMouseDown,
  recordMouseUp,
  recordScrollEvent,
  scrollDeltaToPixels,
  type ClickEvent,
  type ScrollEvent,
} from '../src/apps/mouse-double-click-scroll-tester/mouseTest.ts';

test('worked example: 6 left clicks and 10 scroll notches match documented outputs exactly', () => {
  // Holds: [80, 82, 18, 76, 84, 79] ms
  // Release-to-press gaps: [180, 38, 19, 210, 145] ms
  const spec: readonly [number, number][] = [
    [0, 80],
    [180, 82],
    [38, 18],
    [19, 76],
    [210, 84],
    [145, 79],
  ];

  let events: ClickEvent[] = [];
  let t = 1000;
  for (const [gap, hold] of spec) {
    t += gap;
    events = recordMouseDown(events, 0, t);
    t += hold;
    events = recordMouseUp(events, 0, t);
  }

  const classified = classifyClicks(events, 80);
  const summary = computeClickSummary(classified);

  assert.equal(summary.totalClicks, 6);
  assert.equal(summary.measuredGaps, 5);
  assert.equal(summary.faultCount, 2);
  assert.equal(summary.releaseBounceCount, 1);
  assert.equal(summary.pressBounceCount, 1);
  assert.equal(summary.avgGapMs, 118.4);
  assert.equal(summary.minGapMs, 19);
  assert.equal(summary.avgHoldMs, 69.8);
  assert.equal(Math.round(summary.faultRate * 1000) / 10, 33.3);
  assert.equal(summary.verdict, 'failing');

  // Verify exact classification on click #3 (index 3) and click #4 (index 4)
  assert.equal(classified[2].isFault, true);
  assert.equal(classified[2].bounceKind, 'release-bounce');
  assert.equal(classified[3].isFault, true);
  assert.equal(classified[3].bounceKind, 'press-bounce');

  // Scroll worked example: 5 Down + 1 rapid Up glitch (48 ms) + 4 Down = 10 notches, 1,000 px
  const scrollSteps: readonly [number, number][] = [
    [100, 60],
    [100, 60],
    [100, 60],
    [100, 60],
    [100, 60],
    [-100, 48],
    [100, 55],
    [100, 60],
    [100, 60],
    [100, 60],
  ];

  let scrolls: ScrollEvent[] = [];
  let st = 2000;
  for (const [dy, dt] of scrollSteps) {
    st += dt;
    scrolls = recordScrollEvent(scrolls, dy, 0, 0, st);
  }

  const classifiedScrolls = classifyScrollEvents(scrolls);
  const scrollSummary = computeScrollSummary(classifiedScrolls);

  assert.equal(scrollSummary.totalNotches, 10);
  assert.equal(scrollSummary.totalAbsPixels, 1000);
  assert.equal(scrollSummary.glitchCount, 1);
  assert.equal(scrollSummary.upCount, 1);
  assert.equal(scrollSummary.downCount, 9);
  assert.equal(Math.round(scrollSummary.glitchRate * 1000) / 10, 10.0);
  assert.equal(scrollSummary.verdict, 'failing');
  assert.equal(classifiedScrolls[5].isGlitch, true);
  assert.equal(classifiedScrolls[5].expectedDirection, 'down');
});

test('clampThresholdMs enforces 40–120 ms bounds and handles invalid values', () => {
  assert.equal(clampThresholdMs(40), MIN_THRESHOLD_MS);
  assert.equal(clampThresholdMs(120), MAX_THRESHOLD_MS);
  assert.equal(clampThresholdMs(10), 40);
  assert.equal(clampThresholdMs(500), 120);
  assert.equal(clampThresholdMs(79.6), 80);
  assert.equal(clampThresholdMs(Number.NaN), DEFAULT_THRESHOLD_MS);
  assert.equal(clampThresholdMs(Number.POSITIVE_INFINITY), DEFAULT_THRESHOLD_MS);
});

test('tracks all 5 mouse buttons independently without cross-button false faults', () => {
  let events: ClickEvent[] = [];
  // Rapid alternating clicks across Left(0), Right(2), Middle(1), Back(3), Forward(4)
  const sequence: readonly [0 | 1 | 2 | 3 | 4, number][] = [
    [0, 100],
    [2, 115],
    [1, 130],
    [3, 145],
    [4, 160],
  ];
  for (const [btn, start] of sequence) {
    events = recordMouseDown(events, btn, start);
    events = recordMouseUp(events, btn, start + 50);
  }

  const classified = classifyClicks(events, 120);
  const summary = computeClickSummary(classified);

  assert.equal(summary.totalClicks, 5);
  assert.equal(summary.measuredGaps, 0);
  assert.equal(summary.faultCount, 0);
  assert.equal(summary.verdict, 'pass');
  for (const btnStats of summary.byButton) {
    assert.equal(btnStats.totalClicks, 1);
    assert.equal(btnStats.faultCount, 0);
  }
  assert.equal(normalizeButton(5), null);
  assert.equal(normalizeButton(-1), null);
  assert.equal(normalizeButton(4), 4);
});

test('press-bounce vs release-bounce boundary at 30 ms prior hold and live threshold tuning', () => {
  let events: ClickEvent[] = [];
  // Click 1: hold exactly 30 ms -> Click 2 after 50 ms gap => press-bounce
  events = recordMouseDown(events, 0, 100);
  events = recordMouseUp(events, 0, 130);
  events = recordMouseDown(events, 0, 180);
  events = recordMouseUp(events, 0, 211); // hold 31 ms
  // Click 3 after 50 ms gap => release-bounce (prev hold 31 > 30)
  events = recordMouseDown(events, 0, 261);
  events = recordMouseUp(events, 0, 340);

  const at80 = classifyClicks(events, 80);
  assert.equal(at80[1].isFault, true);
  assert.equal(at80[1].bounceKind, 'press-bounce');
  assert.equal(at80[2].isFault, true);
  assert.equal(at80[2].bounceKind, 'release-bounce');

  // Lowering threshold to 45 ms clears both 50 ms gaps
  const at45 = classifyClicks(events, 45);
  assert.equal(at45[1].isFault, false);
  assert.equal(at45[2].isFault, false);
  assert.equal(computeClickSummary(at45).verdict, 'pass');
});

test('scroll wheel distinguishes intentional direction changes from rapid reverse glitches', () => {
  let scrolls: ScrollEvent[] = [];
  // Smooth down, pause 350 ms, intentional smooth up
  scrolls = recordScrollEvent(scrolls, 100, 0, 0, 100);
  scrolls = recordScrollEvent(scrolls, 100, 0, 0, 160);
  scrolls = recordScrollEvent(scrolls, 100, 0, 0, 220);
  scrolls = recordScrollEvent(scrolls, -100, 0, 0, 570);
  scrolls = recordScrollEvent(scrolls, -100, 0, 0, 630);
  scrolls = recordScrollEvent(scrolls, -100, 0, 0, 690);

  const clean = classifyScrollEvents(scrolls);
  const cleanSummary = computeScrollSummary(clean);
  assert.equal(cleanSummary.glitchCount, 0);
  assert.equal(cleanSummary.verticalReversals, 1);
  assert.equal(cleanSummary.verdict, 'pass');

  // Rapid glitch interrupting a streak on the trailing tick (D, D, U within 60 ms)
  let trailing: ScrollEvent[] = [];
  trailing = recordScrollEvent(trailing, 100, 0, 0, 100);
  trailing = recordScrollEvent(trailing, 100, 0, 0, 160);
  trailing = recordScrollEvent(trailing, -100, 0, 0, 210);
  assert.equal(classifyScrollEvents(trailing)[2].isGlitch, true);

  // Zero-delta wheel event ignored
  assert.equal(recordScrollEvent(trailing, 0, 0, 0, 260).length, 3);

  // Horizontal glitch detection
  let horiz: ScrollEvent[] = [];
  horiz = recordScrollEvent(horiz, 0, 100, 0, 100);
  horiz = recordScrollEvent(horiz, 0, 100, 0, 150);
  horiz = recordScrollEvent(horiz, 0, -100, 0, 190);
  horiz = recordScrollEvent(horiz, 0, 100, 0, 240);
  assert.equal(classifyScrollEvents(horiz)[2].isGlitch, true);

  // deltaMode conversions
  assert.equal(scrollDeltaToPixels(3, 1), 96);
  assert.equal(scrollDeltaToPixels(1, 2), 800);
  assert.equal(scrollDeltaToPixels(120, 0), 120);
});

test('demo profiles produce deterministic expected RMA verdicts', () => {
  const healthy = buildDemoTrace('healthy-switch');
  assert.equal(computeClickSummary(classifyClicks(healthy.clicks, 80)).verdict, 'pass');
  assert.equal(computeScrollSummary(classifyScrollEvents(healthy.scrolls)).verdict, 'pass');

  const failing = buildDemoTrace('failing-omron');
  const failingClickStats = computeClickSummary(classifyClicks(failing.clicks, 80));
  assert.equal(failingClickStats.verdict, 'failing');
  assert.ok(failingClickStats.pressBounceCount >= 1);
  assert.ok(failingClickStats.releaseBounceCount >= 1);
  assert.equal(computeScrollSummary(classifyScrollEvents(failing.scrolls)).verdict, 'pass');

  const glitchy = buildDemoTrace('glitchy-encoder');
  assert.equal(computeClickSummary(classifyClicks(glitchy.clicks, 80)).verdict, 'pass');
  const glitchyScrollStats = computeScrollSummary(classifyScrollEvents(glitchy.scrolls));
  assert.equal(glitchyScrollStats.verdict, 'failing');
  assert.equal(glitchyScrollStats.glitchCount, 4);
});

test('verdict combination, max buffer trimming, CSV export, and report formatting', () => {
  assert.equal(combineVerdicts('idle', 'pass'), 'pass');
  assert.equal(combineVerdicts('pass', 'watch'), 'watch');
  assert.equal(combineVerdicts('watch', 'failing'), 'failing');

  let events: ClickEvent[] = [];
  for (let i = 0; i < 12; i += 1) {
    events = recordMouseDown(events, 0, i * 200, 5);
    events = recordMouseUp(events, 0, i * 200 + 80);
  }
  assert.equal(events.length, 5);
  assert.equal(events[0].index, 8);

  const demo = buildDemoTrace('failing-omron');
  const classifiedClicks = classifyClicks(demo.clicks, 80);
  const classifiedScrolls = classifyScrollEvents(demo.scrolls);
  const csv = exportEventsToCsv(classifiedClicks, classifiedScrolls);
  const lines = csv.split('\n');
  assert.equal(lines[0], 'type,index,timestamp_ms,button_or_dir,hold_or_delta_px,gap_or_interval_ms,fault_or_glitch,detail');
  assert.equal(lines.length, 1 + classifiedClicks.length + classifiedScrolls.length);

  const report = formatRmaReport(
    computeClickSummary(classifiedClicks),
    computeScrollSummary(classifiedScrolls),
    80,
    {
      title: 'Mouse RMA Diagnostic Report',
      sourceLabel: 'Source',
      sourceValue: 'Demo: Failing Switch',
      thresholdLabel: 'Bounce threshold',
      overallVerdictLabel: 'Overall Verdict',
      overallVerdictValue: 'Failing',
      clickSectionTitle: 'Clicks',
      totalClicksLabel: 'Total Clicks',
      faultClicksLabel: 'Faults',
      pressBounceLabel: 'Press-bounce',
      releaseBounceLabel: 'Release-bounce',
      faultRateLabel: 'Fault Rate',
      minGapLabel: 'Min Gap',
      avgGapLabel: 'Avg Gap',
      avgHoldLabel: 'Avg Hold',
      clickVerdictLabel: 'Switch Verdict',
      clickVerdictValue: 'Failing',
      buttonNames: { 0: 'Left', 1: 'Middle', 2: 'Right', 3: 'Back', 4: 'Forward' },
      scrollSectionTitle: 'Scroll',
      totalNotchesLabel: 'Notches',
      upDownLabel: 'Up / Down',
      totalPixelsLabel: 'Pixels',
      glitchesLabel: 'Glitches',
      glitchRateLabel: 'Glitch Rate',
      scrollVerdictLabel: 'Encoder Verdict',
      scrollVerdictValue: 'Pass',
      msUnit: 'ms',
      pxUnit: 'px',
      reportClicksUnit: 'clicks',
      reportFaultsUnit: 'faults',
      reportMinShort: 'min',
    },
  );
  assert.match(report, /Mouse RMA Diagnostic Report/);
  assert.match(report, /80 ms/);
  assert.match(report, /Press-bounce/);
  assert.match(report, /Release-bounce/);
});

test('EN and VI locales have exact 1:1 ui key parity and zero empty values', () => {
  const base = resolve('src/apps/mouse-double-click-scroll-tester/locales');
  const en = JSON.parse(readFileSync(resolve(base, 'en.json'), 'utf8')) as {
    ui: Record<string, string>;
    title: string;
    description: string;
    steps: string[];
    example: string;
    faqs: { q: string; a: string }[];
  };
  const vi = JSON.parse(readFileSync(resolve(base, 'vi.json'), 'utf8')) as {
    ui: Record<string, string>;
    title: string;
    description: string;
    steps: string[];
    example: string;
    faqs: { q: string; a: string }[];
  };

  const enKeys = Object.keys(en.ui).sort();
  const viKeys = Object.keys(vi.ui).sort();
  assert.deepEqual(viKeys, enKeys);

  for (const key of enKeys) {
    assert.ok(en.ui[key].trim().length > 0, `Empty EN ui.${key}`);
    assert.ok(vi.ui[key].trim().length > 0, `Empty VI ui.${key}`);
    assert.ok(!/TODO/i.test(en.ui[key]), `TODO in EN ui.${key}`);
    assert.ok(!/TODO/i.test(vi.ui[key]), `TODO in VI ui.${key}`);
  }
  assert.equal(en.steps.length, 3);
  assert.equal(vi.steps.length, 3);
  assert.ok(en.faqs.length >= 2 && vi.faqs.length >= 2);
});
