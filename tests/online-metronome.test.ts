import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_BPM,
  MAX_CUSTOM_BEATS,
  MAX_SWING_PCT,
  MIN_BPM,
  MIN_CUSTOM_BEATS,
  MIN_SWING_PCT,
  SUBDIVISION_IDS,
  TIMBRE_IDS,
  TIME_SIGNATURE_IDS,
  advanceBeatPosition,
  buildBarSchedule,
  buildSubdivisionBreakdown,
  clampBpm,
  clampCustomBeats,
  clampSwingPct,
  clampVolumePct,
  computeBarTrainerState,
  computeClickParams,
  computeGapCycleSlots,
  computeTapTempo,
  cycleAccent,
  formatMetronomeRecipe,
  getAccentGain,
  getBarDurationSec,
  getBeatDurationSec,
  getDefaultAccents,
  getSubdivisionDurationsSec,
  getSubdivisionEvents,
  getTempoMarking,
  getTimeSignatureSpec,
  resizeAccents,
  validateGapSettings,
  validateRampSettings,
} from '../src/apps/online-metronome/metronome.ts';

const EPS = 1e-9;

describe('online-metronome timing & clamping', () => {
  it('computes exact beat and bar durations for worked example (120 BPM in 4/4)', () => {
    const beatSec = getBeatDurationSec(120);
    const barSec = getBarDurationSec(120, 4);
    assert.ok(Math.abs(beatSec - 0.5) < EPS);
    assert.ok(Math.abs(barSec - 2.0) < EPS);
  });

  it('clamps BPM, custom beats, swing %, and volume % safely', () => {
    assert.equal(clampBpm(5), MIN_BPM);
    assert.equal(clampBpm(999), MAX_BPM);
    assert.equal(clampBpm(Number.NaN), MIN_BPM);
    assert.equal(clampBpm(123.6), 124);

    assert.equal(clampCustomBeats(0), MIN_CUSTOM_BEATS);
    assert.equal(clampCustomBeats(99), MAX_CUSTOM_BEATS);

    assert.equal(clampSwingPct(10), MIN_SWING_PCT);
    assert.equal(clampSwingPct(95), MAX_SWING_PCT);
    assert.equal(clampSwingPct(66), 66);

    assert.equal(clampVolumePct(-20), 0);
    assert.equal(clampVolumePct(150), 100);
  });

  it('provides valid specs and default accents for all time signatures', () => {
    for (const id of TIME_SIGNATURE_IDS) {
      const spec = getTimeSignatureSpec(id, 11);
      assert.ok(spec.beatsPerBar >= 1 && spec.beatsPerBar <= 16);
      assert.equal(spec.defaultAccents.length, spec.beatsPerBar);
      assert.equal(spec.defaultAccents[0], 'accent');
    }
    assert.equal(getTimeSignatureSpec('7/8').beatsPerBar, 7);
    assert.equal(getTimeSignatureSpec('12/8').beatsPerBar, 12);
    assert.equal(getTimeSignatureSpec('custom', 11).beatsPerBar, 11);
    assert.equal(getTimeSignatureSpec('custom', 11).label, '11/4');
  });
});

describe('online-metronome subdivisions & swing', () => {
  it('sums subdivision durations cleanly to one beat across all subdivisions', () => {
    const bpm = 120;
    const expectedBeat = getBeatDurationSec(bpm);
    for (const sub of SUBDIVISION_IDS) {
      const durs = getSubdivisionDurationsSec(bpm, sub, 66);
      const total = durs.reduce((a, b) => a + b, 0);
      assert.ok(Math.abs(total - expectedBeat) < EPS, `sub=${sub} total=${total}`);
    }
  });

  it('applies exact 66% swing offset ratio for eighth notes (330 ms / 170 ms at 120 BPM)', () => {
    const events = getSubdivisionEvents('eighth', 66);
    assert.equal(events.length, 2);
    assert.equal(events[0].offsetRatio, 0);
    assert.ok(Math.abs(events[1].offsetRatio - 0.66) < EPS);

    const rows = buildSubdivisionBreakdown(120, 'eighth', 66);
    assert.equal(rows.length, 2);
    assert.ok(Math.abs(rows[0].offsetMs - 0) < EPS);
    assert.ok(Math.abs(rows[0].durationMs - 330) < EPS);
    assert.ok(Math.abs(rows[1].offsetMs - 330) < EPS);
    assert.ok(Math.abs(rows[1].durationMs - 170) < EPS);
  });

  it('clamps swing at 50% straight and 75% hard dotted feel', () => {
    const straight = getSubdivisionEvents('eighth', 30);
    assert.ok(Math.abs(straight[1].offsetRatio - 0.5) < EPS);

    const hard = getSubdivisionEvents('eighth', 90);
    assert.ok(Math.abs(hard[1].offsetRatio - 0.75) < EPS);
  });

  it('produces exact offsets for triplet, sixteenth, and dotted-eighth', () => {
    const triplet = getSubdivisionEvents('triplet');
    assert.equal(triplet.length, 3);
    assert.ok(Math.abs(triplet[1].offsetRatio - 1 / 3) < EPS);
    assert.ok(Math.abs(triplet[2].offsetRatio - 2 / 3) < EPS);

    const sixteenth = getSubdivisionEvents('sixteenth');
    assert.deepEqual(
      sixteenth.map((e) => e.offsetRatio),
      [0, 0.25, 0.5, 0.75],
    );

    const dotted = getSubdivisionEvents('dotted-eighth');
    assert.deepEqual(
      dotted.map((e) => e.offsetRatio),
      [0, 0.75],
    );
  });
});

describe('online-metronome accent matrix', () => {
  it('cycles Accent -> Normal -> Soft -> Mute -> Accent', () => {
    assert.equal(cycleAccent('accent'), 'normal');
    assert.equal(cycleAccent('normal'), 'soft');
    assert.equal(cycleAccent('soft'), 'mute');
    assert.equal(cycleAccent('mute'), 'accent');
  });

  it('maps accents to monotonically decreasing gains with mute = 0', () => {
    assert.ok(getAccentGain('accent') > getAccentGain('normal'));
    assert.ok(getAccentGain('normal') > getAccentGain('soft'));
    assert.ok(getAccentGain('soft') > getAccentGain('mute'));
    assert.equal(getAccentGain('mute'), 0);
  });

  it('resizes existing accent arrays cleanly when changing custom beat count', () => {
    const base = getDefaultAccents('4/4');
    const grown = resizeAccents(base, 6);
    assert.equal(grown.length, 6);
    assert.deepEqual(grown.slice(0, 4), base);
    assert.deepEqual(grown.slice(4), ['normal', 'normal']);

    const shrunk = resizeAccents(grown, 3);
    assert.deepEqual(shrunk, base.slice(0, 3));
  });
});

describe('online-metronome tempo markings', () => {
  it('classifies all 7 Italian tempo marking boundaries accurately', () => {
    assert.equal(getTempoMarking(20), 'largo');
    assert.equal(getTempoMarking(60), 'largo');
    assert.equal(getTempoMarking(61), 'adagio');
    assert.equal(getTempoMarking(76), 'adagio');
    assert.equal(getTempoMarking(77), 'andante');
    assert.equal(getTempoMarking(108), 'andante');
    assert.equal(getTempoMarking(109), 'moderato');
    assert.equal(getTempoMarking(120), 'moderato');
    assert.equal(getTempoMarking(121), 'allegro');
    assert.equal(getTempoMarking(156), 'allegro');
    assert.equal(getTempoMarking(157), 'presto');
    assert.equal(getTempoMarking(199), 'presto');
    assert.equal(getTempoMarking(200), 'prestissimo');
    assert.equal(getTempoMarking(300), 'prestissimo');
  });
});

describe('online-metronome tap tempo', () => {
  it('returns null BPM for empty or single tap', () => {
    assert.equal(computeTapTempo([]).bpm, null);
    assert.equal(computeTapTempo([1000]).bpm, null);
  });

  it('computes exact BPM for steady taps (500 ms = 120 BPM)', () => {
    const res = computeTapTempo([0, 500, 1000, 1500]);
    assert.equal(res.bpm, 120);
    assert.equal(res.tapCount, 4);
    assert.equal(res.validIntervals, 3);
    assert.equal(res.usedIntervals, 1); // trimmed min & max -> median
  });

  it('trims outlier intervals cleanly when 3+ intervals are present', () => {
    // Intervals: 500, 500, 950 (outlier), 500 -> sorted [500, 500, 500, 950] -> trimmed [500, 500]
    const res = computeTapTempo([0, 500, 1000, 1950, 2450]);
    assert.equal(res.bpm, 120);
    assert.equal(res.usedIntervals, 2);

    // 3 intervals: [400, 500, 1100] -> sorted -> trimmed leaves exact median 500 ms = 120 BPM
    const medRes = computeTapTempo([0, 400, 900, 2000]);
    assert.equal(medRes.bpm, 120);
    assert.equal(medRes.usedIntervals, 1);
  });

  it('resets burst after a gap longer than resetGapMs (2500 ms)', () => {
    // First burst at 60 BPM, long pause, then 150 BPM (400 ms intervals)
    const res = computeTapTempo([0, 1000, 2000, 8000, 8400, 8800]);
    assert.equal(res.bpm, 150);
    assert.equal(res.tapCount, 3);
  });

  it('ignores out-of-range intervals below MIN_BPM or above MAX_BPM', () => {
    const tooFast = computeTapTempo([0, 50, 100]); // 50 ms < 200 ms (300 BPM max)
    assert.equal(tooFast.bpm, null);
    assert.equal(tooFast.validIntervals, 0);
  });
});

describe('online-metronome practice trainer (ramp & gap)', () => {
  it('verifies exact worked example for tempo ramp (+5 BPM every 4 bars up to 140 BPM)', () => {
    const ramp = { enabled: true, stepBpm: 5, everyBars: 4, targetBpm: 140 };
    const gap = { enabled: false, playBars: 3, muteBars: 1 };

    assert.equal(computeBarTrainerState(0, 120, ramp, gap).effectiveBpm, 120); // Bar 1
    assert.equal(computeBarTrainerState(3, 120, ramp, gap).effectiveBpm, 120); // Bar 4
    assert.equal(computeBarTrainerState(4, 120, ramp, gap).effectiveBpm, 125); // Bar 5
    assert.equal(computeBarTrainerState(8, 120, ramp, gap).effectiveBpm, 130); // Bar 9
    assert.equal(computeBarTrainerState(12, 120, ramp, gap).effectiveBpm, 135); // Bar 13
    const bar17 = computeBarTrainerState(16, 120, ramp, gap); // Bar 17
    assert.equal(bar17.effectiveBpm, 140);
    assert.equal(bar17.isRampCapped, true);

    const bar40 = computeBarTrainerState(39, 120, ramp, gap);
    assert.equal(bar40.effectiveBpm, 140);
    assert.equal(bar40.isRampCapped, true);
  });

  it('supports ramping down and capping at lower target BPM', () => {
    const ramp = { enabled: true, stepBpm: 10, everyBars: 2, targetBpm: 80 };
    const gap = { enabled: false, playBars: 3, muteBars: 1 };

    assert.equal(computeBarTrainerState(0, 100, ramp, gap).effectiveBpm, 100);
    assert.equal(computeBarTrainerState(2, 100, ramp, gap).effectiveBpm, 90);
    const bar5 = computeBarTrainerState(4, 100, ramp, gap);
    assert.equal(bar5.effectiveBpm, 80);
    assert.equal(bar5.isRampCapped, true);
    assert.equal(computeBarTrainerState(10, 100, ramp, gap).effectiveBpm, 80);
  });

  it('mutes exact gap trainer bars (3 play / 1 mute silences bars 4, 8, 12)', () => {
    const ramp = { enabled: false, stepBpm: 5, everyBars: 4, targetBpm: 140 };
    const gap = { enabled: true, playBars: 3, muteBars: 1 };

    assert.equal(computeBarTrainerState(0, 120, ramp, gap).isGapMuted, false); // Bar 1
    assert.equal(computeBarTrainerState(1, 120, ramp, gap).isGapMuted, false); // Bar 2
    assert.equal(computeBarTrainerState(2, 120, ramp, gap).isGapMuted, false); // Bar 3
    assert.equal(computeBarTrainerState(3, 120, ramp, gap).isGapMuted, true); // Bar 4
    assert.equal(computeBarTrainerState(4, 120, ramp, gap).isGapMuted, false); // Bar 5
    assert.equal(computeBarTrainerState(7, 120, ramp, gap).isGapMuted, true); // Bar 8
    assert.equal(computeBarTrainerState(11, 120, ramp, gap).isGapMuted, true); // Bar 12

    assert.deepEqual(computeGapCycleSlots(gap), [true, true, true, false]);
  });

  it('validates invalid trainer settings with explicit error keys', () => {
    assert.equal(
      validateRampSettings({ enabled: true, stepBpm: 0, everyBars: 4, targetBpm: 140 }).ok,
      false,
    );
    assert.equal(
      validateRampSettings({ enabled: true, stepBpm: 50, everyBars: 4, targetBpm: 140 }).ok,
      false,
    );
    assert.equal(
      validateRampSettings({ enabled: true, stepBpm: 5, everyBars: 0, targetBpm: 140 }).ok,
      false,
    );
    assert.equal(
      validateRampSettings({ enabled: true, stepBpm: 5, everyBars: 4, targetBpm: 500 }).ok,
      false,
    );
    assert.equal(
      validateGapSettings({ enabled: true, playBars: 0, muteBars: 1 }).ok,
      false,
    );
    assert.equal(
      validateGapSettings({ enabled: true, playBars: 3, muteBars: 20 }).ok,
      false,
    );
    assert.equal(
      validateGapSettings({ enabled: true, playBars: 3, muteBars: 1 }).ok,
      true,
    );
  });
});

describe('online-metronome bar schedule & click params', () => {
  it('builds exact bar step timestamps and mutes gain during gap bars', () => {
    const baseParams = {
      bpm: 120,
      timeSig: '4/4' as const,
      customBeats: 4,
      accents: getDefaultAccents('4/4'),
      subdivision: 'eighth' as const,
      swingPct: 66,
      volumePct: 80,
      ramp: { enabled: false, stepBpm: 5, everyBars: 4, targetBpm: 140 },
      gap: { enabled: true, playBars: 3, muteBars: 1 },
    };

    const bar1 = buildBarSchedule(0, 10, baseParams);
    assert.equal(bar1.steps.length, 8);
    assert.ok(Math.abs(bar1.steps[0].timeSec - 10.0) < EPS);
    assert.ok(Math.abs(bar1.steps[1].timeSec - 10.33) < EPS);
    assert.ok(Math.abs(bar1.nextBarStartSec - 12.0) < EPS);
    assert.ok(bar1.steps[0].gain > 0);

    const bar4 = buildBarSchedule(3, 16, baseParams);
    assert.equal(bar4.state.isGapMuted, true);
    assert.ok(bar4.steps.every((s) => s.gain === 0));
  });

  it('generates valid click parameters for all four timbres', () => {
    for (const timbre of TIMBRE_IDS) {
      const accentClick = computeClickParams(timbre, 'accent', true, 75, 1);
      const normalClick = computeClickParams(timbre, 'normal', true, 75, 1);
      const muteClick = computeClickParams(timbre, 'mute', true, 75, 1);
      assert.ok(accentClick.freqHz > normalClick.freqHz);
      assert.ok(accentClick.gain > normalClick.gain);
      assert.equal(muteClick.gain, 0);
      assert.ok(accentClick.durationSec > 0);
    }
  });

  it('formats technical recipe string and advances beat positions accurately', () => {
    const recipe = formatMetronomeRecipe({
      bpm: 120,
      timeSigLabel: '4/4',
      subdivision: 'eighth',
      swingPct: 66,
      timbre: 'woodblock',
      accents: ['accent', 'normal', 'soft', 'normal'],
      ramp: { enabled: true, stepBpm: 5, everyBars: 4, targetBpm: 140 },
      gap: { enabled: true, playBars: 3, muteBars: 1 },
    });
    assert.ok(recipe.includes('120 BPM'));
    assert.ok(recipe.includes('4/4'));
    assert.ok(recipe.includes('66% swing'));
    assert.ok(recipe.includes('[A-N-S-N]'));
    assert.ok(recipe.includes('ramp +5/4b -> 140'));
    assert.ok(recipe.includes('gap 3/1b'));

    assert.deepEqual(advanceBeatPosition(0, 2, 4), { barIndex: 0, beatIndex: 3 });
    assert.deepEqual(advanceBeatPosition(0, 3, 4), { barIndex: 1, beatIndex: 0 });
  });
});
