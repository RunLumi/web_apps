import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BENCH_PRESETS,
  convertBandCount,
  decodeColorBands,
  decodeSmdCode,
  E12_VALUES,
  E24_VALUES,
  E96_VALUES,
  encodeResistance,
  findNearestESeries,
  formatEuroNotation,
  formatOhms,
  parseResistanceInput,
} from '../src/apps/resistor-color-code-decoder/resistor.ts';

describe('resistor formatting & notation', () => {
  it('formats IEC SI ohms cleanly without floating-point noise', () => {
    assert.equal(formatOhms(0), '0 Ω');
    assert.equal(formatOhms(0.22), '0.22 Ω');
    assert.equal(formatOhms(4.7), '4.7 Ω');
    assert.equal(formatOhms(220), '220 Ω');
    assert.equal(formatOhms(1000), '1 kΩ');
    assert.equal(formatOhms(4700), '4.7 kΩ');
    assert.equal(formatOhms(49900), '49.9 kΩ');
    assert.equal(formatOhms(1_000_000), '1 MΩ');
    assert.equal(formatOhms(2_200_000), '2.2 MΩ');
    assert.equal(formatOhms(1_000_000_000), '1 GΩ');
  });

  it('formats European RKM notation', () => {
    assert.equal(formatEuroNotation(0), '0R');
    assert.equal(formatEuroNotation(0.22), 'R22');
    assert.equal(formatEuroNotation(4.7), '4R7');
    assert.equal(formatEuroNotation(220), '220R');
    assert.equal(formatEuroNotation(1000), '1k');
    assert.equal(formatEuroNotation(4700), '4k7');
    assert.equal(formatEuroNotation(47000), '47k');
    assert.equal(formatEuroNotation(1_000_000), '1M');
    assert.equal(formatEuroNotation(2_200_000), '2M2');
    assert.equal(formatEuroNotation(1_500_000_000), '1G5');
  });
});

describe('decodeColorBands (4, 5, and 6-band)', () => {
  it('decodes worked 4-band example: Yellow-Violet-Red-Gold = 4.7 kΩ ±5%', () => {
    const res = decodeColorBands(4, ['yellow', 'violet', 'red', 'gold']);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.value.ohms, 4700);
    assert.equal(res.value.tolerancePct, 5);
    assert.equal(res.value.tcrPpm, null);
    assert.equal(res.value.bodyStyle, 'carbon');
    assert.equal(res.value.formatted, '4.7 kΩ');
    assert.equal(res.value.euroFormatted, '4k7');
    assert.equal(res.value.minOhms, 4465);
    assert.equal(res.value.maxOhms, 4935);
    assert.equal(res.value.minFormatted, '4.465 kΩ');
    assert.equal(res.value.maxFormatted, '4.935 kΩ');
  });

  it('decodes 4-band fractional multipliers (gold 0.1, silver 0.01)', () => {
    const rGold = decodeColorBands(4, ['yellow', 'violet', 'gold', 'silver']);
    assert.equal(rGold.ok, true);
    if (rGold.ok) {
      assert.equal(rGold.value.ohms, 4.7);
      assert.equal(rGold.value.tolerancePct, 10);
      assert.equal(rGold.value.euroFormatted, '4R7');
    }

    const rSilver = decodeColorBands(4, ['red', 'red', 'silver', 'gold']);
    assert.equal(rSilver.ok, true);
    if (rSilver.ok) {
      assert.equal(rSilver.value.ohms, 0.22);
      assert.equal(rSilver.value.euroFormatted, 'R22');
    }
  });

  it('decodes worked 5-band example: Brown-Black-Black-Red-Brown = 10 kΩ ±1%', () => {
    const res = decodeColorBands(5, ['brown', 'black', 'black', 'red', 'brown']);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.value.ohms, 10_000);
    assert.equal(res.value.tolerancePct, 1);
    assert.equal(res.value.bodyStyle, 'metal');
    assert.equal(res.value.formatted, '10 kΩ');
    assert.equal(res.value.minOhms, 9900);
    assert.equal(res.value.maxOhms, 10100);
  });

  it('decodes 6-band precision resistor with TCR ppm/°C', () => {
    // 49.9 kΩ ±0.05% 15 ppm/°C (yellow-white-white-red-grey-orange)
    const res = decodeColorBands(6, ['yellow', 'white', 'white', 'red', 'grey', 'orange']);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.value.ohms, 49_900);
    assert.equal(res.value.tolerancePct, 0.05);
    assert.equal(res.value.tcrPpm, 15);
    assert.equal(res.value.bodyStyle, 'metal');
    assert.equal(res.value.formatted, '49.9 kΩ');
  });

  it('validates invalid band configurations', () => {
    assert.deepEqual(decodeColorBands(4, ['black', 'red', 'brown', 'gold']), {
      ok: false,
      error: 'invalidFirstBand',
    });
    assert.deepEqual(decodeColorBands(4, ['brown', 'gold', 'red', 'gold']), {
      ok: false,
      error: 'invalidDigitBand',
    });
    assert.deepEqual(decodeColorBands(4, ['brown', 'black', 'red', 'orange']), {
      ok: false,
      error: 'invalidToleranceBand',
    });
    assert.deepEqual(decodeColorBands(6, ['brown', 'black', 'black', 'red', 'brown', 'white']), {
      ok: false,
      error: 'invalidTcrBand',
    });
    assert.deepEqual(decodeColorBands(4, ['brown', 'black', 'red']), {
      ok: false,
      error: 'invalidBandCount',
    });
  });

  it('verifies all bench presets decode to their labeled resistance', () => {
    for (const preset of BENCH_PRESETS) {
      const res = decodeColorBands(4, preset.bands4);
      assert.equal(res.ok, true);
      if (res.ok) {
        assert.equal(res.value.ohms, preset.ohms);
      }
    }
  });
});

describe('reverse encoder & E-series matching', () => {
  it('verifies standard E-series table lengths', () => {
    assert.equal(E12_VALUES.length, 12);
    assert.equal(E24_VALUES.length, 24);
    assert.equal(E96_VALUES.length, 96);
  });

  it('parses flexible resistance input strings', () => {
    assert.deepEqual(parseResistanceInput('4700'), { ok: true, value: 4700 });
    assert.deepEqual(parseResistanceInput('4,700 Ω'), { ok: true, value: 4700 });
    assert.deepEqual(parseResistanceInput('4.7k'), { ok: true, value: 4700 });
    assert.deepEqual(parseResistanceInput('4k7'), { ok: true, value: 4700 });
    assert.deepEqual(parseResistanceInput('0R22'), { ok: true, value: 0.22 });
    assert.deepEqual(parseResistanceInput('R47'), { ok: true, value: 0.47 });
    assert.deepEqual(parseResistanceInput('10M'), { ok: true, value: 10_000_000 });
    assert.deepEqual(parseResistanceInput('1.2G'), { ok: true, value: 1_200_000_000 });
    assert.deepEqual(parseResistanceInput('100m'), { ok: true, value: 0.1 });
    assert.deepEqual(parseResistanceInput('2M2'), { ok: true, value: 2_200_000 });
    assert.deepEqual(parseResistanceInput('1e3'), { ok: true, value: 1000 });
    assert.deepEqual(parseResistanceInput('   '), { ok: false, error: 'emptyValue' });
    assert.deepEqual(parseResistanceInput('abc'), { ok: false, error: 'invalidValue' });
  });

  it('encodes exact and rounded resistance values', () => {
    const exact4 = encodeResistance(4700, 4, 'gold');
    assert.equal(exact4.ok, true);
    if (exact4.ok) {
      assert.deepEqual(exact4.value.bands, ['yellow', 'violet', 'red', 'gold']);
      assert.equal(exact4.value.exactMatch, true);
    }

    const rounded4 = encodeResistance(4750, 4, 'gold');
    assert.equal(rounded4.ok, true);
    if (rounded4.ok) {
      assert.equal(rounded4.value.exactMatch, false);
      assert.equal(rounded4.value.ohms, 4800);
      assert.deepEqual(rounded4.value.bands, ['yellow', 'grey', 'red', 'gold']);
    }

    const exact5 = encodeResistance(49_900, 5, 'brown');
    assert.equal(exact5.ok, true);
    if (exact5.ok) {
      assert.deepEqual(exact5.value.bands, ['yellow', 'white', 'white', 'red', 'brown']);
      assert.equal(exact5.value.exactMatch, true);
    }

    const exact6 = encodeResistance(10_000, 6, 'brown', 'blue');
    assert.equal(exact6.ok, true);
    if (exact6.ok) {
      assert.deepEqual(exact6.value.bands, ['brown', 'black', 'black', 'red', 'brown', 'blue']);
      assert.equal(exact6.value.tcrPpm, 10);
    }
  });

  it('handles encoding bounds cleanly', () => {
    assert.deepEqual(encodeResistance(0, 4, 'gold'), { ok: false, error: 'outOfRange' });
    assert.deepEqual(encodeResistance(0.05, 4, 'gold'), { ok: false, error: 'outOfRange' });
    assert.deepEqual(encodeResistance(0.5, 5, 'brown'), { ok: false, error: 'outOfRange' });
    assert.deepEqual(encodeResistance(1e11, 4, 'gold'), { ok: false, error: 'outOfRange' });

    const min4 = encodeResistance(0.1, 4, 'silver');
    assert.equal(min4.ok, true);
    if (min4.ok) {
      assert.deepEqual(min4.value.bands, ['brown', 'black', 'silver', 'silver']);
    }

    const max5 = encodeResistance(999_000_000_000, 5, 'brown');
    assert.equal(max5.ok, true);
    if (max5.ok) {
      assert.deepEqual(max5.value.bands, ['white', 'white', 'white', 'white', 'brown']);
    }
  });

  it('finds nearest E12, E24, and E96 preferred values', () => {
    const e12 = findNearestESeries(5000, 'E12');
    assert.equal(e12.value, 4700);
    assert.equal(e12.isExact, false);

    const e24 = findNearestESeries(5100, 'E24');
    assert.equal(e24.value, 5100);
    assert.equal(e24.isExact, true);

    const e96 = findNearestESeries(49_900, 'E96');
    assert.equal(e96.value, 49_900);
    assert.equal(e96.isExact, true);

    const e96Near = findNearestESeries(5000, 'E96');
    assert.equal(e96Near.value, 4990);
    assert.ok(Math.abs(e96Near.errorPct - -0.2) < 0.01);
  });

  it('converts between 4, 5, and 6 bands preserving nominal ohms', () => {
    const r4 = decodeColorBands(4, ['yellow', 'violet', 'red', 'gold']);
    assert.equal(r4.ok, true);
    if (!r4.ok) return;
    const b5 = convertBandCount(r4.value, 5);
    assert.deepEqual(b5, ['yellow', 'violet', 'black', 'brown', 'gold']);
    const r5 = decodeColorBands(5, b5);
    assert.equal(r5.ok, true);
    if (r5.ok) assert.equal(r5.value.ohms, 4700);
  });
});

describe('decodeSmdCode (3-digit, 4-digit, R-notation, EIA-96)', () => {
  it('decodes 3-digit SMD markings', () => {
    const r = decodeSmdCode('472');
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.format, '3-digit');
    assert.equal(r.value.ohms, 4700);
    assert.equal(r.value.formatted, '4.7 kΩ');
    assert.equal(r.value.tolerancePct, 5);
    assert.equal(r.value.toleranceIsTypical, true);

    const r100 = decodeSmdCode('100');
    assert.equal(r100.ok, true);
    if (r100.ok) assert.equal(r100.value.ohms, 10);
  });

  it('decodes 4-digit precision SMD markings', () => {
    const r = decodeSmdCode('1002');
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.format, '4-digit');
    assert.equal(r.value.ohms, 10_000);
    assert.equal(r.value.formatted, '10 kΩ');
    assert.equal(r.value.tolerancePct, 1);

    const r4701 = decodeSmdCode('4701');
    assert.equal(r4701.ok, true);
    if (r4701.ok) assert.equal(r4701.value.ohms, 4700);
  });

  it('decodes R-notation markings', () => {
    const r1 = decodeSmdCode('4R7');
    assert.equal(r1.ok, true);
    if (r1.ok) {
      assert.equal(r1.value.format, 'r-notation');
      assert.equal(r1.value.ohms, 4.7);
      assert.equal(r1.value.tolerancePct, null);
    }

    const r2 = decodeSmdCode('0r22');
    assert.equal(r2.ok, true);
    if (r2.ok) {
      assert.equal(r2.value.code, '0R22');
      assert.equal(r2.value.ohms, 0.22);
    }

    const r3 = decodeSmdCode('R10');
    assert.equal(r3.ok, true);
    if (r3.ok) assert.equal(r3.value.ohms, 0.1);
  });

  it('decodes EIA-96 codes with full 96-entry lookup table', () => {
    const r01a = decodeSmdCode('01A');
    assert.equal(r01a.ok, true);
    if (r01a.ok) {
      assert.equal(r01a.value.format, 'eia-96');
      assert.equal(r01a.value.ohms, 100);
      assert.equal(r01a.value.eia96Index, 1);
      assert.equal(r01a.value.eia96Letter, 'A');
      assert.equal(r01a.value.tolerancePct, 1);
      assert.equal(r01a.value.toleranceIsTypical, false);
    }

    const r68c = decodeSmdCode('68c');
    assert.equal(r68c.ok, true);
    if (r68c.ok) {
      assert.equal(r68c.value.code, '68C');
      assert.equal(r68c.value.ohms, 49_900);
      assert.equal(r68c.value.formatted, '49.9 kΩ');
    }

    const r01z = decodeSmdCode('01Z');
    assert.equal(r01z.ok, true);
    if (r01z.ok) assert.equal(r01z.value.ohms, 0.1);

    const r96f = decodeSmdCode('96F');
    assert.equal(r96f.ok, true);
    if (r96f.ok) assert.equal(r96f.value.ohms, 97_600_000);
  });

  it('decodes zero-ohm jumpers and rejects invalid codes', () => {
    const r0 = decodeSmdCode('000');
    assert.equal(r0.ok, true);
    if (r0.ok) {
      assert.equal(r0.value.format, 'jumper');
      assert.equal(r0.value.ohms, 0);
    }

    assert.deepEqual(decodeSmdCode(''), { ok: false, error: 'emptySmd' });
    assert.deepEqual(decodeSmdCode('00A'), { ok: false, error: 'invalidEia96Index' });
    assert.deepEqual(decodeSmdCode('97A'), { ok: false, error: 'invalidEia96Index' });
    assert.deepEqual(decodeSmdCode('R'), { ok: false, error: 'invalidSmd' });
    assert.deepEqual(decodeSmdCode('12345'), { ok: false, error: 'invalidSmd' });
    assert.deepEqual(decodeSmdCode('XYZ'), { ok: false, error: 'invalidSmd' });
  });
});
