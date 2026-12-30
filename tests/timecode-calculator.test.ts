import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CLIP_LIST,
  FRAME_RATES,
  buildCrossFpsCsv,
  buildCrossFpsTable,
  calculateBinary,
  convertFromFrames,
  convertFromSeconds,
  convertFromTimecode,
  formatWallClock,
  framesToTimecode,
  getFrameRate,
  parseTimecode,
  sumClipList,
} from '../src/apps/timecode-calculator/timecode.ts';
import { readFileSync } from 'node:fs';
import { csvLayoutFor } from '../src/lib/i18n/format.ts';

function expectClose(actual: number, expected: number, tolerance = 1e-3): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

describe('SMPTE timecode parsing and benchmarks', () => {
  it('converts default 00:01:30:00 @ 24 fps to 2,160 frames and 90.000 s', () => {
    const res = parseTimecode('00:01:30:00', '24');
    if (!res.ok) assert.fail(res.error.code);
    assert.equal(res.value.totalFrames, 2160);
    assert.equal(res.value.canonical, '00:01:30:00');
    expectClose(res.value.realSeconds, 90, 1e-9);
    assert.equal(res.value.wallClock, '00:01:30.000');
    expectClose(res.value.driftSeconds, 0, 1e-9);
  });

  it('captures 23.976 fps real-time drift vs 24 fps', () => {
    const ninety = parseTimecode('00:01:30:00', '23.976');
    if (!ninety.ok) assert.fail(ninety.error.code);
    assert.equal(ninety.value.totalFrames, 2160);
    expectClose(ninety.value.realSeconds, 90.09, 1e-4);
    expectClose(ninety.value.driftSeconds, 0.09, 1e-4);

    const hour = parseTimecode('01:00:00:00', '23.976');
    if (!hour.ok) assert.fail(hour.error.code);
    assert.equal(hour.value.totalFrames, 86400);
    expectClose(hour.value.realSeconds, 3603.6, 1e-6);
    expectClose(hour.value.driftSeconds, 3.6, 1e-6);
  });

  it('matches exact 29.97 DF SMPTE benchmarks and continuity across minute boundaries', () => {
    const beforeDrop = parseTimecode('00:00:59;29', '29.97-df');
    if (!beforeDrop.ok) assert.fail(beforeDrop.error.code);
    assert.equal(beforeDrop.value.totalFrames, 1799);

    const afterDrop = parseTimecode('00:01:00;02', '29.97-df');
    if (!afterDrop.ok) assert.fail(afterDrop.error.code);
    assert.equal(afterDrop.value.totalFrames, 1800);

    const tenMin = parseTimecode('00:10:00;00', '29.97-df');
    if (!tenMin.ok) assert.fail(tenMin.error.code);
    assert.equal(tenMin.value.totalFrames, 17982);
    assert.equal(tenMin.value.canonical, '00:10:00;00');
    expectClose(tenMin.value.realSeconds, 599.9994, 1e-4);

    const oneHour = parseTimecode('01:00:00;00', '29.97-df');
    if (!oneHour.ok) assert.fail(oneHour.error.code);
    assert.equal(oneHour.value.totalFrames, 107892);
    expectClose(oneHour.value.realSeconds, 3599.9964, 1e-4);

    const oneDay = parseTimecode('24:00:00;00', '29.97-df');
    if (!oneDay.ok) assert.fail(oneDay.error.code);
    assert.equal(oneDay.value.totalFrames, 2589408);

    const rate = getFrameRate('29.97-df');
    assert.ok(rate);
    assert.equal(framesToTimecode(1799, rate), '00:00:59;29');
    assert.equal(framesToTimecode(1800, rate), '00:01:00;02');
    assert.equal(framesToTimecode(17981, rate), '00:09:59;29');
    assert.equal(framesToTimecode(17982, rate), '00:10:00;00');
    assert.equal(framesToTimecode(17983, rate), '00:10:00;01');
    assert.equal(framesToTimecode(17984, rate), '00:10:00;02');
    assert.equal(framesToTimecode(107892, rate), '01:00:00;00');
  });

  it('rejects skipped 29.97 DF frame labels at non-10th minutes', () => {
    for (const invalid of ['00:01:00;00', '00:01:00;01', '00:09:00;00', '01:11:00;01']) {
      const res = parseTimecode(invalid, '29.97-df');
      assert.equal(res.ok, false, `Expected ${invalid} to be rejected`);
      if (!res.ok) {
        assert.equal(res.error.code, 'invalidDropFrame');
      }
    }
  });

  it('matches exact 59.94 DF SMPTE benchmarks and rejects frames 00..03', () => {
    for (const invalid of ['00:01:00;00', '00:01:00;01', '00:01:00;02', '00:01:00;03']) {
      const res = parseTimecode(invalid, '59.94-df');
      assert.equal(res.ok, false, `Expected ${invalid} to be rejected`);
      if (!res.ok) {
        assert.equal(res.error.code, 'invalidDropFrame');
      }
    }

    const afterDrop = parseTimecode('00:01:00;04', '59.94-df');
    if (!afterDrop.ok) assert.fail(afterDrop.error.code);
    assert.equal(afterDrop.value.totalFrames, 3600);

    const tenMin = parseTimecode('00:10:00;00', '59.94-df');
    if (!tenMin.ok) assert.fail(tenMin.error.code);
    assert.equal(tenMin.value.totalFrames, 35964);

    const oneHour = parseTimecode('01:00:00;00', '59.94-df');
    if (!oneHour.ok) assert.fail(oneHour.error.code);
    assert.equal(oneHour.value.totalFrames, 215784);

    const rate = getFrameRate('59.94-df');
    assert.ok(rate);
    assert.equal(framesToTimecode(35964, rate), '00:10:00;00');
    assert.equal(framesToTimecode(215784, rate), '01:00:00;00');
  });

  it('handles 29.97 NDF and 120 fps 3-digit frame padding', () => {
    const ndf = parseTimecode('01:00:00:00', '29.97-ndf');
    if (!ndf.ok) assert.fail(ndf.error.code);
    assert.equal(ndf.value.totalFrames, 108000);
    expectClose(ndf.value.realSeconds, 3603.6, 1e-6);

    const hs = parseTimecode('00:00:01:119', '120');
    if (!hs.ok) assert.fail(hs.error.code);
    assert.equal(hs.value.totalFrames, 239);
    assert.equal(hs.value.canonical, '00:00:01:119');

    const hsInvalid = parseTimecode('00:00:01:120', '120');
    assert.equal(hsInvalid.ok, false);
    if (!hsInvalid.ok) {
      assert.equal(hsInvalid.error.code, 'invalidFrameNumber');
    }
  });

  it('supports MM:SS:FF shorthand', () => {
    const res = parseTimecode('01:30:00', '24');
    if (!res.ok) assert.fail(res.error.code);
    assert.equal(res.value.totalFrames, 2160);
    assert.equal(res.value.canonical, '00:01:30:00');
  });
});

describe('Add / Subtract operations', () => {
  it('adds two 24 fps timecodes with frame carry', () => {
    const res = calculateBinary('00:01:30:18', '00:00:15:12', 'add', '24');
    if (!res.ok) assert.fail(res.error.code);
    assert.equal(res.value.resultTimecode, '00:01:46:06');
    assert.equal(res.value.signedFrames, 2550);
    assert.equal(res.value.isNegative, false);
  });

  it('skips drop-frame labels cleanly when adding across a DF minute boundary', () => {
    const res = calculateBinary('00:00:59;29', '00:00:00;01', 'add', '29.97-df');
    if (!res.ok) assert.fail(res.error.code);
    assert.equal(res.value.resultTimecode, '00:01:00;02');
    assert.equal(res.value.signedFrames, 1800);
  });

  it('returns signed negative delta when subtracting a larger timecode', () => {
    const res = calculateBinary('00:01:00:00', '00:01:30:00', 'subtract', '24');
    if (!res.ok) assert.fail(res.error.code);
    assert.equal(res.value.isNegative, true);
    assert.equal(res.value.signedFrames, -720);
    assert.equal(res.value.resultTimecode, '-00:00:30:00');
    assert.equal(res.value.wallClock, '-00:00:30.000');
  });
});

describe('Add / Subtract error location', () => {
  it('leaves a valid pair without an error', () => {
    assert.equal(calculateBinary('00:00:01:00', '00:00:01:00', 'add', '24').ok, true);
  });

  it('names the failing field instead of a list line number', () => {
    const cases = [
      { a: '00:00:00:24', b: '00:00:01:00', field: 'a' },
      { a: '00:00:01:00', b: '', field: 'b' },
    ];
    for (const c of cases) {
      const res = calculateBinary(c.a, c.b, 'add', '24');
      if (res.ok) assert.fail('expected an error');
      assert.equal(res.error.field, c.field);
      assert.equal(res.error.line, undefined);
    }
  });

  it('reports field a first when both fields are wrong at a drop-frame boundary', () => {
    const res = calculateBinary('00:01:00;01', 'x', 'subtract', '29.97-df');
    if (res.ok) assert.fail('expected an error');
    assert.equal(res.error.code, 'invalidDropFrame');
    assert.equal(res.error.field, 'a');
  });
});

describe('Bidirectional conversions and cross-FPS table', () => {
  it('converts frames and seconds back and forth accurately', () => {
    const fromFrames = convertFromFrames(17982, '29.97-df');
    if (!fromFrames.ok) assert.fail(fromFrames.error.code);
    assert.equal(fromFrames.value.canonical, '00:10:00;00');

    const fromSeconds = convertFromSeconds(90, '24');
    if (!fromSeconds.ok) assert.fail(fromSeconds.error.code);
    assert.equal(fromSeconds.value.totalFrames, 2160);
    assert.equal(fromSeconds.value.canonical, '00:01:30:00');

    const fromTc = convertFromTimecode('00:02:00:00', '25');
    if (!fromTc.ok) assert.fail(fromTc.error.code);
    assert.equal(fromTc.value.totalFrames, 3000);
    expectClose(fromTc.value.realSeconds, 120, 1e-9);
  });

  it('builds a full cross-FPS comparison table for all 11 standard rates', () => {
    const rows = buildCrossFpsTable(2160, '24');
    assert.equal(rows.length, FRAME_RATES.length);
    assert.equal(rows.length, 11);

    const pal = rows.find((r) => r.rate.id === '25');
    assert.ok(pal);
    assert.equal(pal.sameDurationFrames, 2250);
    assert.equal(pal.sameDurationTimecode, '00:01:30:00');
    expectClose(pal.sameFramesRealSeconds, 86.4, 1e-6);

    const df = rows.find((r) => r.rate.id === '29.97-df');
    assert.ok(df);
    assert.equal(df.sameDurationFrames, 2697);
    assert.equal(df.sameDurationTimecode, '00:01:29;29');
  });

  it('rounds millisecond boundaries cleanly in formatWallClock', () => {
    assert.equal(formatWallClock(59.9999), '00:01:00.000');
    assert.equal(formatWallClock(90.09), '00:01:30.090');
    assert.equal(formatWallClock(-12.5), '-00:00:12.500');
  });
});

describe('Sum clip list', () => {
  it('sums the default clip list to 00:01:30:00 (2,160 frames @ 24 fps)', () => {
    const res = sumClipList(DEFAULT_CLIP_LIST, '24');
    if (!res.ok) assert.fail(res.error.code);
    assert.equal(res.value.clipCount, 3);
    assert.equal(res.value.totalFrames, 2160);
    assert.equal(res.value.totalTimecode, '00:01:30:00');
    assert.equal(res.value.averageFrames, 720);
    assert.equal(res.value.averageTimecode, '00:00:30:00');
  });

  it('ignores blank lines and reports exact line numbers for invalid entries', () => {
    const valid = sumClipList('\n00:00:10:00\n\n00:00:20:00\n', '30');
    if (!valid.ok) assert.fail(valid.error.code);
    assert.equal(valid.value.clipCount, 2);
    assert.equal(valid.value.totalFrames, 900);

    const bad = sumClipList('00:00:10:00\n\n00:00:10:24', '24');
    assert.equal(bad.ok, false);
    if (!bad.ok) {
      assert.equal(bad.error.code, 'invalidFrameNumber');
      assert.equal(bad.error.line, 3);
    }
  });

  it('rejects empty clip list and lists exceeding 500 clips', () => {
    const empty = sumClipList('   \n\n  ', '24');
    assert.equal(empty.ok, false);
    if (!empty.ok) {
      assert.equal(empty.error.code, 'emptyList');
    }

    const tooMany = Array.from({ length: 501 }, () => '00:00:01:00').join('\n');
    const overflowList = sumClipList(tooMany, '24');
    assert.equal(overflowList.ok, false);
    if (!overflowList.ok) {
      assert.equal(overflowList.error.code, 'tooManyClips');
    }
  });
});

describe('Strict validation and error paths', () => {
  it('rejects frame numbers >= nominal fps, bad minutes/seconds, negatives, and malformed text', () => {
    const cases: Array<{ input: string; rate: '24' | '30' | '25'; code: string }> = [
      { input: '', rate: '24', code: 'emptyInput' },
      { input: '00:00:00:24', rate: '24', code: 'invalidFrameNumber' },
      { input: '00:00:00:25', rate: '25', code: 'invalidFrameNumber' },
      { input: '00:00:00:30', rate: '30', code: 'invalidFrameNumber' },
      { input: '00:60:00:00', rate: '24', code: 'invalidMinutes' },
      { input: '00:00:60:00', rate: '24', code: 'invalidSeconds' },
      { input: '-00:01:00:00', rate: '24', code: 'negativeNotAllowed' },
      { input: 'abc:de:fg:hi', rate: '24', code: 'invalidFormat' },
    ];

    for (const c of cases) {
      const res = parseTimecode(c.input, c.rate);
      assert.equal(res.ok, false, `Expected ${c.input} @ ${c.rate} to fail`);
      if (!res.ok) {
        assert.equal(res.error.code, c.code);
      }
    }
  });

  it('rejects negative frames, fractional frames, and overflowing seconds', () => {
    const negFrames = convertFromFrames(-5, '24');
    assert.equal(negFrames.ok, false);
    if (!negFrames.ok) assert.equal(negFrames.error.code, 'negativeNotAllowed');

    const floatFrames = convertFromFrames(12.5, '24');
    assert.equal(floatFrames.ok, false);
    if (!floatFrames.ok) assert.equal(floatFrames.error.code, 'invalidNumber');

    const hugeSec = convertFromSeconds(9_999_999, '24');
    assert.equal(hugeSec.ok, false);
    if (!hugeSec.ok) assert.equal(hugeSec.error.code, 'overflow');
  });
});

describe('Seconds input at the top of the 999-hour range', () => {
  it('accepts the real seconds of the last frame at NTSC rates, past 3,600,000 s', () => {
    for (const rateId of ['23.976', '29.97-ndf', '59.94-ndf'] as const) {
      const rate = getFrameRate(rateId);
      assert.ok(rate);
      const last = convertFromFrames(1000 * 3600 * rate.nominalFps - 1, rateId);
      if (!last.ok) assert.fail(last.error.code);
      const seconds = Number(last.value.realSeconds.toFixed(3));
      assert.ok(seconds > 3_600_000);
      const back = convertFromSeconds(seconds, rateId);
      if (!back.ok) assert.fail(`${rateId} ${back.error.code}`);
      assert.equal(back.value.totalFrames, last.value.totalFrames);
    }
  });

  it('still rejects the first frame past the range and huge values', () => {
    for (const [seconds, rateId] of [
      [3_600_000, '24'],
      [3_603_600, '23.976'],
      [Number.MAX_VALUE, '120'],
    ] as const) {
      const res = convertFromSeconds(seconds, rateId);
      if (res.ok) assert.fail(`${seconds} @ ${rateId}`);
      assert.equal(res.error.code, 'overflow');
    }
  });
});

describe('Cross-FPS CSV download', () => {
  const csvLines = (lang: 'en' | 'de'): string[] => {
    const url = new URL(`../src/apps/timecode-calculator/locales/${lang}.json`, import.meta.url);
    const { ui } = JSON.parse(readFileSync(url, 'utf8')) as { ui: Record<string, string> };
    return buildCrossFpsCsv(
      buildCrossFpsTable(2160, '24'),
      [
        ui.csvHeaderRate,
        ui.csvHeaderSameDurTc,
        ui.csvHeaderSameDurFrames,
        ui.csvHeaderSameFramesTc,
        ui.csvHeaderSameFramesSec,
      ],
      (id) => (id === '29.97-df' ? ui.rateShort2997Df : id),
      csvLayoutFor(lang),
    ).split('\n');
  };

  it("keeps ',' and decimal points for en", () => {
    const lines = csvLines('en');
    assert.equal(
      lines[0],
      'Frame rate,Same duration timecode,Same duration frames,Same frame count timecode,Same frame count seconds',
    );
    assert.equal(lines[5], '29.97 DF,00:01:29;29,2697,00:01:12;02,72.072');
  });

  it("uses ';' and decimal commas for de, quoting drop-frame timecodes", () => {
    const lines = csvLines('de');
    assert.equal(
      lines[0],
      'Bildrate;Timecode bei gleicher Dauer;Frames bei gleicher Dauer;Timecode bei gleicher Framezahl;Sekunden bei gleicher Framezahl',
    );
    assert.equal(lines[5], '29.97 DF;"00:01:29;29";2697;"00:01:12;02";72,072');
  });
});
