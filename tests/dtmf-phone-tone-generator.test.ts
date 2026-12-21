import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CALL_PROGRESS_TONES,
  DEFAULT_SAMPLE_RATE,
  DEFAULT_SEQUENCE,
  DTMF_KEYS,
  HIGH_FREQS,
  LOW_FREQS,
  MAX_ACTIVE_KEYS,
  MAX_SEQUENCE_CHARS,
  SAMPLE_RATES,
  decodeDtmfSamples,
  decodeDtmfWav,
  decodeWavPcm,
  encodeWavPcm16,
  estimateWavBytes,
  getCallProgressDurationMs,
  getCallProgressTone,
  getDtmfSpec,
  goertzelPower,
  isDtmfKey,
  parseDialSequence,
  sampleDualSineWave,
  synthesizeCallProgressSamples,
  synthesizeKeySamples,
  synthesizeSequenceSamples,
} from '../src/apps/dtmf-phone-tone-generator/dtmf.ts';

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.slice(offset, offset + length));
}

test('ITU-T Q.23 frequency matrix defines all 16 exact key pairs', () => {
  assert.deepEqual([...LOW_FREQS], [697, 770, 852, 941]);
  assert.deepEqual([...HIGH_FREQS], [1209, 1336, 1477, 1633]);
  assert.equal(DTMF_KEYS.length, 16);

  const expected: Record<string, [number, number]> = {
    '1': [697, 1209],
    '2': [697, 1336],
    '3': [697, 1477],
    A: [697, 1633],
    '4': [770, 1209],
    '5': [770, 1336],
    '6': [770, 1477],
    B: [770, 1633],
    '7': [852, 1209],
    '8': [852, 1336],
    '9': [852, 1477],
    C: [852, 1633],
    '*': [941, 1209],
    '0': [941, 1336],
    '#': [941, 1477],
    D: [941, 1633],
  };

  for (const [k, [low, high]] of Object.entries(expected)) {
    assert.equal(isDtmfKey(k), true);
    const spec = getDtmfSpec(k as keyof typeof expected & Parameters<typeof getDtmfSpec>[0]);
    assert.equal(spec.lowHz, low);
    assert.equal(spec.highHz, high);
  }
  assert.equal(isDtmfKey('E'), false);
  assert.equal(isDtmfKey('x'), false);
});

test('worked example matches exact duration, samples, WAV bytes, and round-trip decode', () => {
  const parsed = parseDialSequence(DEFAULT_SEQUENCE, 120, 80);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  assert.equal(parsed.normalized, '5550199,,1234#');
  assert.equal(parsed.digitsOnly, '55501991234#');
  assert.equal(parsed.keyCount, 12);
  assert.equal(parsed.pauseCount, 2);
  // 12 * 120 = 1440 ms tone, 10 * 80 = 800 ms gaps, 2 * 500 = 1000 ms pauses => 3240 ms
  assert.equal(parsed.totalDurationMs, 3240);

  const samples = synthesizeSequenceSamples(parsed, DEFAULT_SAMPLE_RATE, 0.7);
  assert.equal(samples.length, 25920);

  const wavBytes = encodeWavPcm16(samples, DEFAULT_SAMPLE_RATE);
  assert.equal(wavBytes.byteLength, 51884);
  assert.equal(estimateWavBytes(parsed.totalDurationMs, DEFAULT_SAMPLE_RATE), 51884);

  // Verify canonical RIFF/WAVE header fields
  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
  assert.equal(readAscii(wavBytes, 0, 4), 'RIFF');
  assert.equal(view.getUint32(4, true), 51884 - 8);
  assert.equal(readAscii(wavBytes, 8, 4), 'WAVE');
  assert.equal(readAscii(wavBytes, 12, 4), 'fmt ');
  assert.equal(view.getUint32(16, true), 16);
  assert.equal(view.getUint16(20, true), 1); // PCM
  assert.equal(view.getUint16(22, true), 1); // mono
  assert.equal(view.getUint32(24, true), 8000);
  assert.equal(view.getUint32(28, true), 16000); // 8000 * 1 * 2
  assert.equal(view.getUint16(32, true), 2);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(readAscii(wavBytes, 36, 4), 'data');
  assert.equal(view.getUint32(40, true), 25920 * 2);

  // Round-trip Goertzel decode
  const decoded = decodeDtmfWav(wavBytes);
  assert.equal(decoded.ok, true);
  if (!decoded.ok) return;
  assert.equal(decoded.digits, '55501991234#');
  assert.equal(decoded.sequenceWithPauses, '5550199,,1234#');
  assert.equal(decoded.segments.length, 12);
  assert.equal(decoded.segments[0].key, '5');
  assert.equal(decoded.segments[0].lowHz, 770);
  assert.equal(decoded.segments[0].highHz, 1336);
  assert.equal(decoded.segments[11].key, '#');
  assert.equal(decoded.segments[11].lowHz, 941);
  assert.equal(decoded.segments[11].highHz, 1477);
  for (const seg of decoded.segments) {
    assert.ok(seg.confidence > 0.85, `Expected high confidence for ${seg.key}, got ${seg.confidence}`);
  }
});

test('dial sequence parser supports separators, lowercase a-d, and wait W tokens', () => {
  const parsed = parseDialSequence(' (a1) - b2 / c3.d4 w *0# ', 100, 60);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.normalized, 'A1B2C3D4W*0#');
  assert.equal(parsed.digitsOnly, 'A1B2C3D4*0#');
  assert.equal(parsed.keyCount, 11);
  assert.equal(parsed.pauseCount, 1);
  // 11 * 100 = 1100; gaps: 7 + 2 = 9 * 60 = 540; wait pause = 1000 => 2640 ms
  assert.equal(parsed.totalDurationMs, 2640);
});

test('dial sequence parser rejects empty, invalid chars, overlength, too many keys, and bad durations', () => {
  const empty = parseDialSequence('  ---  ');
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.code, 'empty');

  const badChars = parseDialSequence('555-CALL!');
  assert.equal(badChars.ok, false);
  if (!badChars.ok) {
    assert.equal(badChars.code, 'invalid_chars');
    assert.deepEqual(badChars.invalidChars, ['L', '!']);
  }

  const tooLong = parseDialSequence('1'.repeat(MAX_SEQUENCE_CHARS + 1));
  assert.equal(tooLong.ok, false);
  if (!tooLong.ok) assert.equal(tooLong.code, 'too_long');

  const tooMany = parseDialSequence('1'.repeat(MAX_ACTIVE_KEYS + 1));
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) assert.equal(tooMany.code, 'too_many_keys');

  const badDur = parseDialSequence('123', 15, 80);
  assert.equal(badDur.ok, false);
  if (!badDur.ok) assert.equal(badDur.code, 'invalid_duration');

  const badGap = parseDialSequence('123', 120, 600);
  assert.equal(badGap.ok, false);
  if (!badGap.ok) assert.equal(badGap.code, 'invalid_duration');
});

test('all 16 DTMF keys decode accurately at 8 kHz, 16 kHz, and 44.1 kHz', () => {
  for (const rate of SAMPLE_RATES) {
    const seq = '123A456B789C*0#D';
    const parsed = parseDialSequence(seq, 100, 60);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) continue;

    const samples = synthesizeSequenceSamples(parsed, rate, 0.75);
    const wav = encodeWavPcm16(samples, rate);
    const decoded = decodeDtmfWav(wav);
    assert.equal(decoded.ok, true);
    if (!decoded.ok) continue;

    assert.equal(decoded.digits, seq, `Mismatch at sample rate ${rate}`);
    assert.equal(decoded.sampleRate, rate);
  }
});

test('minimum 40 ms tone duration round-trips cleanly', () => {
  const parsed = parseDialSequence('*67 555-0142#', 40, 40);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const wav = encodeWavPcm16(synthesizeSequenceSamples(parsed, 8000, 0.7), 8000);
  const decoded = decodeDtmfWav(wav);
  assert.equal(decoded.ok, true);
  if (!decoded.ok) return;
  assert.equal(decoded.digits, '*675550142#');
});

test('call-progress tones synthesize valid non-silent WAVs with exact durations', () => {
  assert.equal(CALL_PROGRESS_TONES.length, 7);

  const usDial = getCallProgressTone('us-dial');
  assert.deepEqual([...usDial.freqs], [350, 440]);
  assert.equal(getCallProgressDurationMs(usDial), 2000);

  const euBusy = getCallProgressTone('eu-busy');
  assert.deepEqual([...euBusy.freqs], [425]);
  assert.equal(getCallProgressDurationMs(euBusy), 2500);

  const usReorder = getCallProgressTone('us-reorder');
  assert.deepEqual([...usReorder.freqs], [480, 620]);
  assert.equal(getCallProgressDurationMs(usReorder), 1750);

  for (const tone of CALL_PROGRESS_TONES) {
    const samples = synthesizeCallProgressSamples(tone, 8000, 0.7);
    const expectedLen = Math.round((getCallProgressDurationMs(tone) / 1000) * 8000);
    assert.equal(samples.length, expectedLen);
    const wav = encodeWavPcm16(samples, 8000);
    const parsedWav = decodeWavPcm(wav);
    assert.equal(parsedWav.ok, true);

    // None of the call-progress tones should falsely decode as DTMF digits
    const dtmf = decodeDtmfSamples(samples, 8000);
    assert.equal(dtmf.digits, '', `Call-progress tone ${tone.id} should not trigger DTMF digits`);
  }
});

test('goertzel rejects silence, single sine waves, and pseudo-random noise', () => {
  const rate = 8000;
  // Silence
  const silence = new Float32Array(8000);
  assert.equal(decodeDtmfSamples(silence, rate).digits, '');

  // Pure single tone at 770 Hz (missing high component)
  const single = new Float32Array(4000);
  for (let i = 0; i < single.length; i++) {
    single[i] = 0.6 * Math.sin((2 * Math.PI * 770 * i) / rate);
  }
  assert.equal(decodeDtmfSamples(single, rate).digits, '');

  // Deterministic pseudo-random noise (LCG)
  const noise = new Float32Array(8000);
  let seed = 1234567;
  for (let i = 0; i < noise.length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    noise[i] = ((seed / 0xffffffff) * 2 - 1) * 0.5;
  }
  assert.equal(decodeDtmfSamples(noise, rate).digits, '');

  // Direct Goertzel power peaks cleanly on true key tones
  const key5 = synthesizeKeySamples('5', 80, rate, 0.8);
  const p770 = goertzelPower(key5, 0, key5.length, 770, rate);
  const p1336 = goertzelPower(key5, 0, key5.length, 1336, rate);
  const p697 = goertzelPower(key5, 0, key5.length, 697, rate);
  const p1477 = goertzelPower(key5, 0, key5.length, 1477, rate);
  assert.ok(p770 > p697 * 50);
  assert.ok(p1336 > p1477 * 50);
});

test('WAV decoder handles extra JUNK chunk and stereo 32-bit float PCM', () => {
  const rate = 8000;
  const parsed = parseDialSequence('911', 100, 60);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const mono = synthesizeSequenceSamples(parsed, rate, 0.7);

  // Build stereo IEEE float 32-bit WAV with a JUNK chunk before data
  const junkSize = 6;
  const dataSize = mono.length * 2 * 4;
  const totalSize = 12 + (8 + 16) + (8 + junkSize) + (8 + dataSize);
  const buf = new ArrayBuffer(totalSize);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);
  const put = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  let off = 0;
  put(off, 'RIFF');
  view.setUint32(off + 4, totalSize - 8, true);
  put(off + 8, 'WAVE');
  off += 12;

  put(off, 'fmt ');
  view.setUint32(off + 4, 16, true);
  view.setUint16(off + 8, 3, true); // IEEE float
  view.setUint16(off + 10, 2, true); // stereo
  view.setUint32(off + 12, rate, true);
  view.setUint32(off + 16, rate * 8, true);
  view.setUint16(off + 20, 8, true);
  view.setUint16(off + 22, 32, true);
  off += 24;

  put(off, 'JUNK');
  view.setUint32(off + 4, junkSize, true);
  off += 8 + junkSize;

  put(off, 'data');
  view.setUint32(off + 4, dataSize, true);
  off += 8;
  for (let i = 0; i < mono.length; i++) {
    view.setFloat32(off, mono[i], true);
    view.setFloat32(off + 4, mono[i], true);
    off += 8;
  }

  const decoded = decodeDtmfWav(bytes);
  assert.equal(decoded.ok, true);
  if (!decoded.ok) return;
  assert.equal(decoded.channels, 2);
  assert.equal(decoded.bitsPerSample, 32);
  assert.equal(decoded.digits, '911');
});

test('WAV decoder rejects malformed, unsupported, and empty inputs cleanly', () => {
  const tooShort = decodeWavPcm(new Uint8Array(10));
  assert.equal(tooShort.ok, false);
  if (!tooShort.ok) assert.equal(tooShort.code, 'invalid_header');

  const notRiff = new Uint8Array(64);
  notRiff.fill(65);
  const badMagic = decodeWavPcm(notRiff);
  assert.equal(badMagic.ok, false);
  if (!badMagic.ok) assert.equal(badMagic.code, 'invalid_header');

  // Valid RIFF/WAVE header but empty data chunk
  const emptyWav = encodeWavPcm16(new Float32Array(0), 8000);
  const emptyRes = decodeWavPcm(emptyWav);
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) assert.equal(emptyRes.code, 'empty_audio');

  // Unsupported format code (e.g. 6 = A-law)
  const alawWav = encodeWavPcm16(new Float32Array(200), 8000);
  const alawView = new DataView(alawWav.buffer, alawWav.byteOffset, alawWav.byteLength);
  alawView.setUint16(20, 6, true);
  const alawRes = decodeWavPcm(alawWav);
  assert.equal(alawRes.ok, false);
  if (!alawRes.ok) assert.equal(alawRes.code, 'unsupported_format');

  // Missing data chunk (valid 44-byte header with fmt + JUNK, no data)
  const missingData = new Uint8Array(44);
  const mdView = new DataView(missingData.buffer);
  const put = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) mdView.setUint8(off + i, s.charCodeAt(i));
  };
  put(0, 'RIFF');
  mdView.setUint32(4, 36, true);
  put(8, 'WAVE');
  put(12, 'fmt ');
  mdView.setUint32(16, 16, true);
  mdView.setUint16(20, 1, true);
  mdView.setUint16(22, 1, true);
  mdView.setUint32(24, 8000, true);
  mdView.setUint16(34, 16, true);
  put(36, 'JUNK');
  mdView.setUint32(40, 0, true);
  const mdRes = decodeWavPcm(missingData);
  assert.equal(mdRes.ok, false);
  if (!mdRes.ok) assert.equal(mdRes.code, 'missing_data');
});

test('sampleDualSineWave produces bounded normalized points for dual and single tones', () => {
  const dual = sampleDualSineWave([770, 1336], 12, 120);
  assert.equal(dual.length, 120);
  assert.equal(dual[0].tMs, 0);
  assert.equal(dual[0].combined, 0);
  assert.equal(dual[119].tMs, 12);
  for (const pt of dual) {
    assert.ok(pt.combined >= -1.001 && pt.combined <= 1.001);
  }

  const single = sampleDualSineWave([425], 12, 60);
  assert.equal(single.length, 60);
  for (const pt of single) {
    assert.equal(pt.high, 0);
    assert.equal(pt.combined, pt.low);
  }
});
