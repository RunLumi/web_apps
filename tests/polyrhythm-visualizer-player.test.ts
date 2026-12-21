import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PRESETS,
  analyzePolyrhythm,
  applySwingToPhase,
  buildGrooveSummaryText,
  buildPresetExportJson,
  circlePoint,
  clonePresetVoices,
  computeTapTempoBpm,
  createVoice,
  gcd,
  generateEuclideanPattern,
  getPatternHitIndices,
  lcm,
  lcmAll,
  midiToFreq,
  midiToNoteName,
  polygonVertices,
  resolveMnemonicKey,
  ringRadii,
  rotatePattern,
  validateConfig,
} from '../src/apps/polyrhythm-visualizer-player/rhythm.ts';

test('gcd, lcm, and lcmAll compute exact polyrhythm cycle lengths', () => {
  assert.equal(gcd(12, 8), 4);
  assert.equal(gcd(7, 4), 1);
  assert.equal(lcm(3, 2), 6);
  assert.equal(lcm(4, 3), 12);
  assert.equal(lcm(5, 4), 20);
  assert.equal(lcm(7, 4), 28);
  assert.equal(lcmAll([5, 3, 2]), 30);
  assert.equal(lcmAll([8, 8]), 8);
  assert.equal(lcmAll([11, 13]), 143);
});

test('Bjorklund Euclidean generator produces canonical Afro-Cuban timelines', () => {
  // Cuban Tresillo E(3, 8)
  const tresillo = generateEuclideanPattern(3, 8);
  assert.deepEqual(tresillo, [1, 0, 0, 1, 0, 0, 1, 0]);
  assert.deepEqual(getPatternHitIndices(tresillo), [0, 3, 6]);

  // Cinquillo E(5, 8)
  const cinquillo = generateEuclideanPattern(5, 8);
  assert.deepEqual(cinquillo, [1, 0, 1, 1, 0, 1, 1, 0]);
  assert.deepEqual(getPatternHitIndices(cinquillo), [0, 2, 3, 5, 6]);

  // Bossa Nova density E(5, 16) has exactly 5 hits across 16 steps
  const e516 = generateEuclideanPattern(5, 16);
  assert.equal(e516.length, 16);
  assert.equal(e516.filter((x) => x === 1).length, 5);

  // Rotation preserves hit count and shifts onsets cleanly
  const rot1 = rotatePattern(tresillo, 1);
  assert.deepEqual(rot1, [0, 1, 0, 0, 1, 0, 0, 1]);
  assert.deepEqual(generateEuclideanPattern(3, 8, 1), rot1);

  // Edge cases
  assert.deepEqual(generateEuclideanPattern(0, 8), [0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(generateEuclideanPattern(8, 8), [1, 1, 1, 1, 1, 1, 1, 1]);
});

test('analyzePolyrhythm verifies exact worked example for 4:3 at 120 BPM', () => {
  const preset43 = PRESETS.find((p) => p.id === '4-3');
  assert.ok(preset43);
  const voices = clonePresetVoices(preset43);
  const result = analyzePolyrhythm(voices, 120, 0);

  assert.equal(result.ratioLabel, '4:3');
  assert.equal(result.exactLcm, 12);
  assert.equal(result.gridTruncated, false);
  assert.equal(result.cycleDurationSec, 2.0);
  assert.equal(result.referenceBeats, 4);

  // Effective BPM & spacing
  assert.equal(result.voiceEffectiveBpm[voices[0].id], 120);
  assert.equal(result.voiceSpacingMs[voices[0].id], 500);
  assert.equal(result.voiceEffectiveBpm[voices[1].id], 90);
  assert.ok(Math.abs(result.voiceSpacingMs[voices[1].id] - 2000 / 3) < 0.001);

  // Coincident beat strictly on Beat 1 (step 0)
  assert.equal(result.coincidences.length, 1);
  assert.equal(result.coincidences[0].step, 0);
  assert.equal(result.coincidences[0].isDownbeat, true);
  assert.equal(result.mnemonicKey, 'mnemonic43');
});

test('all 6 iconic presets produce valid configurations and expected LCMs', () => {
  assert.equal(PRESETS.length, 6);
  const expectedLcms: Record<string, number> = {
    '3-2': 6,
    '4-3': 12,
    '5-4': 20,
    '7-4': 28,
    '5-3-2': 30,
    'tresillo-cinquillo': 8,
  };

  for (const preset of PRESETS) {
    const voices = clonePresetVoices(preset);
    const valid = validateConfig(voices, preset.bpm, preset.swingPct);
    assert.equal(valid.ok, true, `Preset ${preset.id} should be valid`);
    const info = analyzePolyrhythm(voices, preset.bpm, preset.swingPct);
    assert.equal(info.exactLcm, expectedLcms[preset.id], `Preset ${preset.id} LCM mismatch`);
    assert.ok(info.events.length >= 2);
  }

  // Tresillo × Cinquillo coincide at 0-indexed steps 0, 3, 6 (1-based: 1, 4, 7)
  const euc = PRESETS.find((p) => p.id === 'tresillo-cinquillo')!;
  const eucAnalysis = analyzePolyrhythm(clonePresetVoices(euc), euc.bpm, 0);
  assert.deepEqual(
    eucAnalysis.coincidences.map((c) => c.step),
    [0, 3, 6],
  );
  assert.equal(eucAnalysis.mnemonicKey, 'mnemonicTresilloCinquillo');
});

test('coincidence detector respects mute and solo switches', () => {
  const preset532 = PRESETS.find((p) => p.id === '5-3-2')!;
  const voices = clonePresetVoices(preset532);

  // Mute V2 (3) and V3 (2) -> only 1 audible voice, so zero unisons
  voices[1].muted = true;
  voices[2].muted = true;
  assert.equal(analyzePolyrhythm(voices, 100, 0).unisonCount, 0);

  // Solo V1 (5) overrides unmuted state -> still zero unisons
  voices[1].muted = false;
  voices[2].muted = false;
  voices[0].solo = true;
  assert.equal(analyzePolyrhythm(voices, 100, 0).unisonCount, 0);

  // Solo V1 and V3 -> coincide on downbeat step 0
  voices[2].solo = true;
  const info = analyzePolyrhythm(voices, 100, 0);
  assert.equal(info.unisonCount, 1);
  assert.equal(info.coincidences[0].step, 0);
});

test('large prime LCM truncates linear grid cleanly without breaking analysis', () => {
  const v1 = createVoice(0, { id: 'p1', beats: 11 });
  const v2 = createVoice(1, { id: 'p2', beats: 13 });
  const info = analyzePolyrhythm([v1, v2], 110, 0);

  assert.equal(info.exactLcm, 143);
  assert.equal(info.gridTruncated, true);
  assert.equal(info.displaySteps, 120);
  assert.equal(info.events.length, 24);
  assert.equal(info.coincidences[0].isDownbeat, true);
});

test('swing shifts odd even-subdivision phases monotonically and preserves straight timing', () => {
  // Straight (0%)
  assert.equal(applySwingToPhase(0, 8, 0), 0);
  assert.equal(applySwingToPhase(1, 8, 0), 1 / 8);

  // Triplet swing (50%) yields exact 2:1 ratio inside each pair
  const p0 = applySwingToPhase(0, 8, 50);
  const p1 = applySwingToPhase(1, 8, 50);
  const p2 = applySwingToPhase(2, 8, 50);
  assert.equal(p0, 0);
  assert.ok(Math.abs((p1 - p0) / (p2 - p1) - 2) < 1e-6);

  // Strictly monotonic even at max swing (66%)
  const phases = Array.from({ length: 8 }, (_, i) => applySwingToPhase(i, 8, 66));
  for (let i = 1; i < phases.length; i++) {
    assert.ok(phases[i] > phases[i - 1]);
  }

  // Odd subdivisions remain straight
  assert.equal(applySwingToPhase(1, 3, 50), 1 / 3);
});

test('validateConfig rejects out-of-bounds inputs', () => {
  const base = clonePresetVoices(PRESETS[0]);
  assert.deepEqual(validateConfig(base, 29, 0), { ok: false, code: 'invalid_bpm' });
  assert.deepEqual(validateConfig(base, 241, 0), { ok: false, code: 'invalid_bpm' });
  assert.deepEqual(validateConfig(base, 120, 70), { ok: false, code: 'invalid_swing' });
  assert.deepEqual(validateConfig([base[0]], 120, 0), { ok: false, code: 'invalid_voice_count' });

  const badBeats = [{ ...base[0], beats: 17 }, base[1]];
  assert.deepEqual(validateConfig(badBeats, 120, 0), { ok: false, code: 'invalid_beats' });

  const badEuc = [{ ...base[0], mode: 'euclidean' as const, euclideanSteps: 6, beats: 7 }, base[1]];
  assert.deepEqual(validateConfig(badEuc, 120, 0), { ok: false, code: 'invalid_beats' });

  const badMidi = [{ ...base[0], noteMidi: 12 }, base[1]];
  assert.deepEqual(validateConfig(badMidi, 120, 0), { ok: false, code: 'invalid_midi' });

  const badVol = [{ ...base[0], volume: 120 }, base[1]];
  assert.deepEqual(validateConfig(badVol, 120, 0), { ok: false, code: 'invalid_volume' });
});

test('helpers: MIDI pitch, Tap Tempo, SVG geometry, mnemonic lookup, and export JSON', () => {
  assert.ok(Math.abs(midiToFreq(69) - 440) < 1e-6);
  assert.equal(midiToNoteName(60), 'C4');
  assert.equal(midiToNoteName(69), 'A4');

  assert.equal(computeTapTempoBpm([1000]), null);
  assert.equal(computeTapTempoBpm([1000, 1500, 2000, 2500]), 120);
  assert.equal(computeTapTempoBpm([0, 10000]), null);

  // Beat 1 sits at 12 o'clock (cx, cy - r)
  const top = circlePoint(100, 100, 50, 0);
  assert.ok(Math.abs(top.x - 100) < 1e-6);
  assert.ok(Math.abs(top.y - 50) < 1e-6);

  const tri = polygonVertices(100, 100, 50, 3);
  assert.equal(tri.length, 3);
  assert.deepEqual(ringRadii(120, 40, 3), [120, 80, 40]);

  assert.equal(resolveMnemonicKey(clonePresetVoices(PRESETS[0])), 'mnemonic32');

  const voices = clonePresetVoices(PRESETS[1]);
  const info = analyzePolyrhythm(voices, 120, 0);
  const summary = buildGrooveSummaryText('Polyrhythm', voices, 120, 0, info);
  assert.match(summary, /4:3/);
  assert.match(summary, /120 BPM/);
  assert.match(summary, /LCM 12/);

  const parsed = JSON.parse(buildPresetExportJson(voices, 120, 0, true, info));
  assert.equal(parsed.format, 'runlumi-polyrhythm-v1');
  assert.equal(parsed.exactLcmSteps, 12);
  assert.equal(parsed.countIn, true);
  assert.deepEqual(parsed.coincidentSteps, [1]);
  assert.equal(parsed.voices.length, 2);
});
