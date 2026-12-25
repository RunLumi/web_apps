import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import {
  BPM_PRESETS,
  DEFAULT_BPM,
  DEFAULT_RESET_GAP_MS,
  DEFAULT_WINDOW_SIZE,
  MAX_BPM,
  MIN_BPM,
  SPACE_KEEPS_NATIVE_SELECTOR,
  computeBpmFromTaps,
  computeNoteDurations,
  formatDelayTableText,
  getTempoMarking,
  isHeldEnterRepeat,
  isSpaceTapKey,
  nextBeatAtMs,
  parseBpmInput,
  scaleBpm,
  validateBpm,
} from '../src/apps/tap-tempo-bpm/bpm.ts';
import { formatNumber } from '../src/lib/i18n/format.ts';

test('default 120 BPM computes exact straight, dotted, and triplet durations and Hz', () => {
  const res = computeNoteDurations(DEFAULT_BPM);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.bpm, 120);
  assert.equal(res.quarterMs, 500);
  assert.equal(res.tempoMarking.label, 'Allegro');
  assert.equal(res.rows.length, 7);

  const byId = new Map(res.rows.map((r) => [r.id, r]));

  const expected = [
    { id: '1/1', straightMs: 2000, straightHz: 0.5, dottedMs: 3000, dottedHz: 1 / 3, tripletMs: 4000 / 3, tripletHz: 0.75 },
    { id: '1/2', straightMs: 1000, straightHz: 1, dottedMs: 1500, dottedHz: 2 / 3, tripletMs: 2000 / 3, tripletHz: 1.5 },
    { id: '1/4', straightMs: 500, straightHz: 2, dottedMs: 750, dottedHz: 4 / 3, tripletMs: 1000 / 3, tripletHz: 3 },
    { id: '1/8', straightMs: 250, straightHz: 4, dottedMs: 375, dottedHz: 8 / 3, tripletMs: 500 / 3, tripletHz: 6 },
    { id: '1/16', straightMs: 125, straightHz: 8, dottedMs: 187.5, dottedHz: 16 / 3, tripletMs: 250 / 3, tripletHz: 12 },
    { id: '1/32', straightMs: 62.5, straightHz: 16, dottedMs: 93.75, dottedHz: 32 / 3, tripletMs: 125 / 3, tripletHz: 24 },
    { id: '1/64', straightMs: 31.25, straightHz: 32, dottedMs: 46.875, dottedHz: 64 / 3, tripletMs: 62.5 / 3, tripletHz: 48 },
  ] as const;

  for (const exp of expected) {
    const row = byId.get(exp.id);
    assert.ok(row, `missing row ${exp.id}`);
    assert.ok(Math.abs(row.straight.ms - exp.straightMs) < 1e-9);
    assert.ok(Math.abs(row.straight.hz - exp.straightHz) < 1e-9);
    assert.ok(Math.abs(row.dotted.ms - exp.dottedMs) < 1e-9);
    assert.ok(Math.abs(row.dotted.hz - exp.dottedHz) < 1e-9);
    assert.ok(Math.abs(row.triplet.ms - exp.tripletMs) < 1e-9);
    assert.ok(Math.abs(row.triplet.hz - exp.tripletHz) < 1e-9);
  }

  // Exact worked example figures
  assert.equal(byId.get('1/4')?.straight.ms, 500);
  assert.equal(byId.get('1/4')?.straight.hz, 2);
  assert.equal(byId.get('1/8')?.straight.ms, 250);
  assert.equal(byId.get('1/8')?.dotted.ms, 375);
  assert.equal((byId.get('1/4')?.triplet.ms ?? 0).toFixed(1), '333.3');

  // Reverb helpers at 120 BPM
  assert.equal(res.reverb.preDelayTightMs, 31.25);
  assert.equal(res.reverb.preDelayShortMs, 62.5);
  assert.equal(res.reverb.preDelayMediumMs, 125);
  assert.equal(res.reverb.decayHalfBarMs, 1000);
  assert.equal(res.reverb.decayOneBarMs, 2000);
  assert.equal(res.reverb.decayTwoBarsMs, 4000);
});

test('computeBpmFromTaps handles 0 and 1 tap cleanly', () => {
  const empty = computeBpmFromTaps([]);
  assert.equal(empty.tapCount, 0);
  assert.equal(empty.bpmExact, null);
  assert.equal(empty.bpmRounded, null);
  assert.equal(empty.avgIntervalMs, null);
  assert.equal(empty.stabilityPct, null);
  assert.equal(empty.wasReset, false);

  const single = computeBpmFromTaps([1000]);
  assert.equal(single.tapCount, 1);
  assert.equal(single.windowTapCount, 1);
  assert.equal(single.bpmExact, null);
  assert.equal(single.intervalsMs.length, 0);
});

test('computeBpmFromTaps averages steady and jittered intervals accurately', () => {
  const steady = computeBpmFromTaps([0, 500, 1000, 1500, 2000]);
  assert.equal(steady.tapCount, 5);
  assert.equal(steady.intervalsMs.length, 4);
  assert.equal(steady.avgIntervalMs, 500);
  assert.equal(steady.minIntervalMs, 500);
  assert.equal(steady.maxIntervalMs, 500);
  assert.equal(steady.bpmExact, 120);
  assert.equal(steady.bpmRounded, 120);
  assert.equal(steady.stabilityPct, 100);
  assert.equal(steady.tempoMarking?.label, 'Allegro');
  assert.equal(steady.wasReset, false);

  // Intervals: 450, 550, 450, 550 => avg 500, stdDev 50 => stability 90.0%
  const jittered = computeBpmFromTaps([0, 450, 1000, 1450, 2000]);
  assert.equal(jittered.minIntervalMs, 450);
  assert.equal(jittered.maxIntervalMs, 550);
  assert.equal(jittered.avgIntervalMs, 500);
  assert.equal(jittered.bpmRounded, 120);
  assert.equal(jittered.stabilityPct, 90);
});

test('computeBpmFromTaps auto-resets when gap exceeds resetGapMs', () => {
  // A gap of exactly DEFAULT_RESET_GAP_MS does not reset. 2500 ms is 24 BPM.
  assert.equal(computeBpmFromTaps([0, DEFAULT_RESET_GAP_MS]).wasReset, false);
  const exactBoundary = computeBpmFromTaps([0, 2500]);
  assert.equal(exactBoundary.wasReset, false);
  assert.equal(exactBoundary.tapCount, 2);
  assert.equal(exactBoundary.bpmExact, 24);

  // A gap just over DEFAULT_RESET_GAP_MS must reset.
  const afterGap = computeBpmFromTaps([0, 500, 1000, 1000 + DEFAULT_RESET_GAP_MS + 1, 1000 + DEFAULT_RESET_GAP_MS + 501]);
  assert.equal(afterGap.wasReset, true);
  assert.equal(afterGap.tapCount, 2);
  assert.equal(afterGap.intervalsMs.length, 1);
  assert.equal(afterGap.avgIntervalMs, 500);
  assert.equal(afterGap.bpmRounded, 120);
});

test('computeBpmFromTaps applies rolling window cap (default 8 taps)', () => {
  // First 4 taps at 1000 ms (60 BPM), then 8 taps at 500 ms (120 BPM)
  const taps = [0, 1000, 2000, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500];
  const res = computeBpmFromTaps(taps);
  assert.equal(DEFAULT_WINDOW_SIZE, 8);
  assert.equal(res.tapCount, taps.length);
  assert.equal(res.windowTapCount, 8);
  assert.equal(res.intervalsMs.length, 7);
  assert.equal(res.bpmRounded, 120);

  // Custom window size of 4 taps (3 intervals)
  const shortWin = computeBpmFromTaps([0, 1000, 2000, 2500, 3000, 3500], { windowSize: 4 });
  assert.equal(shortWin.windowTapCount, 4);
  assert.equal(shortWin.intervalsMs.length, 3);
  assert.equal(shortWin.bpmRounded, 120);
});

test('computeBpmFromTaps clamps extremely fast or slow taps to BPM bounds', () => {
  const tooFast = computeBpmFromTaps([0, 100, 200]); // raw 600 BPM
  assert.equal(tooFast.clamped, true);
  assert.equal(tooFast.bpmExact, MAX_BPM);
  assert.equal(tooFast.bpmRounded, MAX_BPM);

  const tooSlow = computeBpmFromTaps([0, 2500]); // 24 BPM, inside bounds
  assert.equal(tooSlow.clamped, false);
  assert.equal(tooSlow.bpmExact, 24);
});

test('getTempoMarking covers standard musical markings', () => {
  assert.equal(getTempoMarking(50).label, 'Largo');
  assert.equal(getTempoMarking(68).label, 'Adagio');
  assert.equal(getTempoMarking(90).label, 'Andante');
  assert.equal(getTempoMarking(112).label, 'Moderato');
  assert.equal(getTempoMarking(120).label, 'Allegro');
  assert.equal(getTempoMarking(140).label, 'Allegro');
  assert.equal(getTempoMarking(174).label, 'Vivace');
  assert.equal(getTempoMarking(188).label, 'Presto');
  assert.equal(getTempoMarking(220).label, 'Prestissimo');
});

test('scaleBpm handles halve and double with strict bounds', () => {
  const halved = scaleBpm(120, 0.5);
  assert.equal(halved.ok, true);
  if (halved.ok) assert.equal(halved.bpm, 60);

  const doubled = scaleBpm(120, 2);
  assert.equal(doubled.ok, true);
  if (doubled.ok) assert.equal(doubled.bpm, 240);

  const fractionalHalf = scaleBpm(125, 0.5);
  assert.equal(fractionalHalf.ok, true);
  if (fractionalHalf.ok) assert.equal(fractionalHalf.bpm, 62.5);

  const tooHigh = scaleBpm(174, 2);
  assert.equal(tooHigh.ok, false);
  if (!tooHigh.ok) assert.equal(tooHigh.error, 'out_of_range');

  const tooLow = scaleBpm(30, 0.5);
  assert.equal(tooLow.ok, false);
  if (!tooLow.ok) assert.equal(tooLow.error, 'out_of_range');
});

test('validateBpm and parseBpmInput enforce strict bounds and reject invalid inputs', () => {
  assert.equal(validateBpm(MIN_BPM).ok, true);
  assert.equal(validateBpm(MAX_BPM).ok, true);

  for (const bad of [19.99, 0, -120, 300.01, 500]) {
    const res = validateBpm(bad);
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.error, 'out_of_range');
  }

  for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    const res = validateBpm(bad);
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.error, 'not_a_number');
  }

  const empty = parseBpmInput('   ');
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error, 'empty');

  const alpha = parseBpmInput('120abc');
  assert.equal(alpha.ok, false);
  if (!alpha.ok) assert.equal(alpha.error, 'not_a_number');

  const commaDec = parseBpmInput('120,5');
  assert.equal(commaDec.ok, true);
  if (commaDec.ok) assert.equal(commaDec.bpm, 120.5);

  const computeBad = computeNoteDurations(10);
  assert.equal(computeBad.ok, false);
  if (!computeBad.ok) assert.equal(computeBad.error, 'out_of_range');
});

test('all presets are valid and formatDelayTableText produces expected lines', () => {
  assert.equal(BPM_PRESETS.length, 5);
  for (const preset of BPM_PRESETS) {
    assert.equal(validateBpm(preset.bpm).ok, true);
  }

  const res = computeNoteDurations(120);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const text = formatDelayTableText(res, {
    header: 'Delay chart',
    noteCol: 'Note',
    straightCol: 'Straight',
    dottedCol: 'Dotted',
    tripletCol: 'Triplet',
    reverbHeader: 'Reverb',
    noteNames: {
      '1/1': '1/1',
      '1/2': '1/2',
      '1/4': '1/4',
      '1/8': '1/8',
      '1/16': '1/16',
      '1/32': '1/32',
      '1/64': '1/64',
    },
    reverbItems: {
      tight: 'Tight',
      short: 'Short',
      medium: 'Medium',
      halfBar: 'Half bar',
      oneBar: 'One bar',
      twoBars: 'Two bars',
    },
  });

  assert.ok(text.includes('120 BPM (Allegro)'));
  assert.ok(text.includes('500.0 ms (2.00 Hz)'));
  assert.ok(text.includes('375.0 ms (2.67 Hz)'));
  assert.ok(text.includes('333.3 ms (3.00 Hz)'));
  assert.ok(text.includes('One bar: 2000.0 ms'));
});

test('20 BPM taps 3 s apart are not reset by the default gap', () => {
  // 3000 ms between taps is 20 BPM, the slowest tempo the app measures by tapping.
  const res = computeBpmFromTaps([0, 3000, 6000]);
  assert.equal(res.wasReset, false);
  assert.equal(res.bpmRounded, 20);
});

test('every locale pack keeps title at 60 and description at 155 characters or fewer', () => {
  const dir = new URL('../src/apps/tap-tempo-bpm/locales/', import.meta.url);
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    const pack = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(pack.title.length <= 60, `${file} title is ${pack.title.length} characters`);
    assert.ok(
      pack.description.length <= 155,
      `${file} description is ${pack.description.length} characters`,
    );
  }
});

const appSource = readFileSync(new URL('../src/apps/tap-tempo-bpm/App.tsx', import.meta.url), 'utf8');

test('Space taps once per press and leaves shortcuts and focused controls alone', () => {
  assert.equal(isSpaceTapKey({ key: ' ', code: 'Space' }), true);
  assert.equal(isSpaceTapKey({ key: ' ', code: 'Space', repeat: true }), false);
  for (const modifier of ['ctrlKey', 'metaKey', 'altKey']) {
    assert.equal(isSpaceTapKey({ key: ' ', [modifier]: true }), false);
  }
  assert.equal(isSpaceTapKey({ key: 'Enter', code: 'Enter' }), false);

  const selectors = SPACE_KEEPS_NATIVE_SELECTOR.split(', ');
  for (const selector of ['button', 'summary', '[role="button"]']) {
    assert.ok(selectors.includes(selector), selector);
  }
  assert.ok(appSource.includes('target.closest(SPACE_KEEPS_NATIVE_SELECTOR)'));
});

test('holding Enter on the Tap button does not add taps at the key repeat rate', () => {
  assert.equal(isHeldEnterRepeat({ key: 'Enter', repeat: true }), true);
  assert.equal(isHeldEnterRepeat({ key: 'Enter', repeat: false }), false);
  assert.equal(isHeldEnterRepeat({ key: 'a', repeat: true }), false);
  assert.ok(appSource.includes('if (isHeldEnterRepeat(e)) e.preventDefault();'));
});

test('the BPM value is a live status and the per-tap statistics are not announced', () => {
  assert.ok(appSource.includes('<div className="stat" dir="ltr" role="status">'));
  assert.ok(appSource.includes('<div className="pair" aria-live="off">'));
  // The reset and clamp notices stay inside the polite region.
  assert.ok(appSource.includes('<div className="panel stack" aria-live="polite">'));
});

const plainLabels = {
  header: 'h',
  noteCol: 'n',
  straightCol: 's',
  dottedCol: 'd',
  tripletCol: 't',
  reverbHeader: 'r',
  noteNames: { '1/1': 'a', '1/2': 'b', '1/4': 'c', '1/8': 'd', '1/16': 'e', '1/32': 'f', '1/64': 'g' },
  reverbItems: { tight: 'tight', short: 'short', medium: 'medium', halfBar: 'half', oneBar: 'one', twoBars: 'two' },
};

test('the copied chart keeps the second decimal of reverb times shown on screen', () => {
  const res = computeNoteDurations(120);
  assert.ok(res.ok);
  const lines = formatDelayTableText(res, plainLabels).split('\n');
  assert.ok(lines.includes('tight: 31.25 ms'));
  assert.ok(lines.includes('short: 62.5 ms'));
  assert.ok(lines.includes('one: 2000.0 ms'));
});

test('the copied chart uses the formatters it is given, and the app passes the on-screen ones', () => {
  const res = computeNoteDurations(62.5);
  assert.ok(res.ok);
  const de = (digits: number, max = digits) => (n: number) =>
    new Intl.NumberFormat('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: max }).format(n);
  const text = formatDelayTableText(res, plainLabels, { bpm: de(0, 2), ms: de(1), reverbMs: de(1, 2), hz: de(2) });
  assert.ok(text.startsWith('h: 62,5 BPM'));
  assert.ok(text.includes('960,0 ms (1,04 Hz)'));
  assert.ok(text.includes('one: 3.840,0 ms'));
  assert.ok(appSource.includes('{ bpm: fmtBpm, ms: fmtMs, reverbMs: fmtReverbMs, hz: fmtHz },'));
});

test('metronome beats stay on the beat grid when every timer fires late', () => {
  const interval = 60000 / 174;
  let now = 0;
  let beatAt = 0;
  for (let i = 0; i < 100; i += 1) {
    beatAt = nextBeatAtMs(beatAt, now, interval);
    now = beatAt + 10; // the timer fires 10 ms late
  }
  assert.ok(Math.abs(beatAt - 100 * interval) < 1e-6);
});

test('metronome resumes from now after a stall instead of bursting missed beats', () => {
  assert.equal(nextBeatAtMs(0, 499, 500), 500);
  assert.equal(nextBeatAtMs(0, 500, 500), 1000);
  assert.equal(nextBeatAtMs(0, 5000, 500), 5500);
  assert.ok(appSource.includes('beatAt = nextBeatAtMs(beatAt, now, intervalMs);'));
});

test('the copied chart groups thousands the way the app formats them on screen', () => {
  const res = computeNoteDurations(120);
  assert.ok(res.ok);
  // Same options as fmtBpm, fmtMs, fmtReverbMs and fmtHz in App.tsx.
  const appFormats = (lang: 'en' | 'de') => {
    const fmt = (min: number, max: number) => (n: number) =>
      formatNumber(lang, n, { minimumFractionDigits: min, maximumFractionDigits: max });
    return { bpm: fmt(0, 2), ms: fmt(1, 1), reverbMs: fmt(1, 2), hz: fmt(2, 2) };
  };

  const en = formatDelayTableText(res, plainLabels, appFormats('en'));
  assert.ok(en.split('\n').includes('one: 2,000.0 ms'));
  assert.ok(en.includes('1,000.0 ms (1.00 Hz)'));

  const de = formatDelayTableText(res, plainLabels, appFormats('de'));
  assert.ok(de.split('\n').includes('one: 2.000,0 ms'));
  assert.ok(de.includes('1.000,0 ms (1,00 Hz)'));
});
