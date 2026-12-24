import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateFtpZones,
  classifyWattsPerKg,
  DEFAULT_FTP_INPUT,
  escapeCsvField,
  formatPctRange,
  KG_PER_LB,
  MAX_POWER_W,
  MAX_WEIGHT_KG,
  MIN_POWER_W,
  MIN_WEIGHT_KG,
  toKg,
  weightBounds,
  zonesToCsv,
  type CsvZoneLabels,
} from '../src/apps/cycling-ftp-zones/ftp.ts';

const SAMPLE_CSV_LABELS: CsvZoneLabels = {
  headerZone: 'Zone',
  headerName: 'Training focus',
  headerPctFtp: '% FTP',
  headerWatts: 'Power (W)',
  headerWkg: 'W/kg',
  headerLthr: '% LTHR (ref.)',
  zoneNames: {
    z1: 'Active Recovery',
    z2: 'Endurance',
    z3: 'Tempo',
    z4: 'Lactate Threshold',
    z5: 'VO2 Max',
    z6: 'Anaerobic Capacity',
    z7: 'Neuromuscular Power',
  },
  notApplicable: 'N/A',
  unitW: 'W',
  unitWkg: 'W/kg',
};

describe('calculateFtpZones', () => {
  it('matches the worked example (250 W, 75 kg direct FTP)', () => {
    const res = calculateFtpZones(DEFAULT_FTP_INPUT);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.ftpWatts, 250);
    assert.equal(res.value.exactFtpWatts, 250);
    assert.equal(res.value.weightKg, 75);
    assert.equal(res.value.wattsPerKg, 3.33);
    assert.equal(res.value.category, 'good');

    assert.equal(res.value.sweetSpot.minWatts, 220);
    assert.equal(res.value.sweetSpot.maxWatts, 235);
    assert.equal(res.value.sweetSpot.minWkg, 2.93);
    assert.equal(res.value.sweetSpot.maxWkg, 3.13);

    assert.equal(res.value.zones.length, 7);
    const byId = Object.fromEntries(res.value.zones.map((z) => [z.id, z]));

    assert.equal(byId.z1.minWatts, 0);
    assert.equal(byId.z1.maxWatts, 138);
    assert.equal(byId.z2.minWatts, 139);
    assert.equal(byId.z2.maxWatts, 188);
    assert.equal(byId.z2.minWkg, 1.85);
    assert.equal(byId.z2.maxWkg, 2.51);
    assert.equal(byId.z3.minWatts, 189);
    assert.equal(byId.z3.maxWatts, 225);
    assert.equal(byId.z4.minWatts, 226);
    assert.equal(byId.z4.maxWatts, 263);
    assert.equal(byId.z5.minWatts, 264);
    assert.equal(byId.z5.maxWatts, 300);
    assert.equal(byId.z6.minWatts, 301);
    assert.equal(byId.z6.maxWatts, 375);
    assert.equal(byId.z7.minWatts, 375);
    assert.equal(byId.z7.maxWatts, null);
    assert.equal(byId.z7.maxWkg, null);
  });

  it('estimates FTP from 20-minute test (×0.95)', () => {
    const res = calculateFtpZones({
      mode: 'test20',
      power: 300,
      weight: 75,
      weightUnit: 'kg',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.factor, 0.95);
    assert.equal(res.value.exactFtpWatts, 285);
    assert.equal(res.value.ftpWatts, 285);
    assert.equal(res.value.wattsPerKg, 3.8);
    assert.equal(res.value.category, 'good');
  });

  it('estimates FTP from ramp test (×0.75)', () => {
    const res = calculateFtpZones({
      mode: 'ramp',
      power: 400,
      weight: 70,
      weightUnit: 'kg',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.factor, 0.75);
    assert.equal(res.value.ftpWatts, 300);
    assert.equal(res.value.wattsPerKg, 4.29);
    assert.equal(res.value.category, 'veryGood');
  });

  it('estimates FTP from 8-minute test (×0.90)', () => {
    const res = calculateFtpZones({
      mode: 'test8',
      power: 280,
      weight: 80,
      weightUnit: 'kg',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.factor, 0.9);
    assert.equal(res.value.ftpWatts, 252);
    assert.equal(res.value.wattsPerKg, 3.15);
    assert.equal(res.value.category, 'moderate');
  });

  it('converts pounds (lb) accurately to kilograms (kg)', () => {
    const weightLb = 75 / KG_PER_LB;
    assert.ok(Math.abs(toKg(weightLb, 'lb') - 75) < 1e-9);

    const res = calculateFtpZones({
      mode: 'direct',
      power: 250,
      weight: weightLb,
      weightUnit: 'lb',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.ok(Math.abs(res.value.weightKg - 75) < 1e-9);
    assert.equal(res.value.wattsPerKg, 3.33);
    assert.equal(res.value.category, 'good');
  });

  it('classifies all 6 W/kg general reference bands', () => {
    assert.equal(classifyWattsPerKg(1.99), 'novice');
    assert.equal(classifyWattsPerKg(2.0), 'fair');
    assert.equal(classifyWattsPerKg(2.49), 'fair');
    assert.equal(classifyWattsPerKg(2.5), 'moderate');
    assert.equal(classifyWattsPerKg(3.19), 'moderate');
    assert.equal(classifyWattsPerKg(3.2), 'good');
    assert.equal(classifyWattsPerKg(3.89), 'good');
    assert.equal(classifyWattsPerKg(3.9), 'veryGood');
    assert.equal(classifyWattsPerKg(4.59), 'veryGood');
    assert.equal(classifyWattsPerKg(4.6), 'exceptional');
    assert.equal(classifyWattsPerKg(5.8), 'exceptional');
  });

  it('gives the band that matches the two-decimal W/kg on screen', () => {
    const at = (weight: number) => {
      const res = calculateFtpZones({ mode: 'direct', power: 240, weight, weightUnit: 'kg' });
      assert.ok(res.ok);
      return [res.value.wattsPerKg, res.value.category];
    };
    assert.deepEqual(at(75), [3.2, 'good']);
    assert.deepEqual(at(75.1), [3.2, 'good']); // 3.1957 before rounding
    assert.deepEqual(at(75.3), [3.19, 'moderate']);
  });

  it('accepts exact min and max valid bounds', () => {
    const minRes = calculateFtpZones({
      mode: 'direct',
      power: MIN_POWER_W,
      weight: MIN_WEIGHT_KG,
      weightUnit: 'kg',
    });
    assert.equal(minRes.ok, true);

    const maxRes = calculateFtpZones({
      mode: 'direct',
      power: MAX_POWER_W,
      weight: MAX_WEIGHT_KG,
      weightUnit: 'kg',
    });
    assert.equal(maxRes.ok, true);
  });

  it('rejects invalid power and weight values with discriminated error codes', () => {
    const pNaN = calculateFtpZones({ ...DEFAULT_FTP_INPUT, power: Number.NaN });
    assert.equal(pNaN.ok, false);
    if (!pNaN.ok) assert.equal(pNaN.error, 'power_required');

    const pLow = calculateFtpZones({ ...DEFAULT_FTP_INPUT, power: 49 });
    assert.equal(pLow.ok, false);
    if (!pLow.ok) assert.equal(pLow.error, 'power_range');

    const pHigh = calculateFtpZones({ ...DEFAULT_FTP_INPUT, power: 2001 });
    assert.equal(pHigh.ok, false);
    if (!pHigh.ok) assert.equal(pHigh.error, 'power_range');

    const wInf = calculateFtpZones({ ...DEFAULT_FTP_INPUT, weight: Number.POSITIVE_INFINITY });
    assert.equal(wInf.ok, false);
    if (!wInf.ok) assert.equal(wInf.error, 'weight_required');

    const wLowKg = calculateFtpZones({ ...DEFAULT_FTP_INPUT, weight: 24.9, weightUnit: 'kg' });
    assert.equal(wLowKg.ok, false);
    if (!wLowKg.ok) assert.equal(wLowKg.error, 'weight_range');

    const wLowLb = calculateFtpZones({ ...DEFAULT_FTP_INPUT, weight: 50, weightUnit: 'lb' });
    assert.equal(wLowLb.ok, false);
    if (!wLowLb.ok) assert.equal(wLowLb.error, 'weight_range');

    const wHighKg = calculateFtpZones({ ...DEFAULT_FTP_INPUT, weight: 251, weightUnit: 'kg' });
    assert.equal(wHighKg.ok, false);
    if (!wHighKg.ok) assert.equal(wHighKg.error, 'weight_range');
  });
});

describe('zone and input boundaries', () => {
  it('leaves no watt between two zones, from the smallest to the largest FTP', () => {
    for (const mode of ['direct', 'ramp'] as const) {
      for (let power = MIN_POWER_W; power <= MAX_POWER_W; power += 1) {
        const res = calculateFtpZones({ mode, power, weight: 75, weightUnit: 'kg' });
        assert.ok(res.ok);
        const { zones } = res.value;
        for (let i = 1; i < zones.length; i += 1) {
          const gap = zones[i].maxWatts === null ? 0 : 1;
          assert.equal(zones[i].minWatts, zones[i - 1].maxWatts! + gap, `${mode} ${power} Z${i + 1}`);
          if (zones[i].maxWatts !== null) assert.ok(zones[i].maxWatts! >= zones[i].minWatts);
        }
      }
    }
  });

  it('rejects zero, negative and very large power', () => {
    for (const power of [0, -250, 1e9]) {
      const res = calculateFtpZones({ ...DEFAULT_FTP_INPUT, power });
      assert.deepEqual(res, { ok: false, error: 'power_range' });
    }
  });

  it('accepts the pound limits the error message states and rejects just outside them', () => {
    assert.deepEqual(weightBounds('lb'), { min: 55.1, max: 551.2 });
    assert.deepEqual(weightBounds('kg'), { min: 25, max: 250 });
    const at = (weight: number) =>
      calculateFtpZones({ ...DEFAULT_FTP_INPUT, weight, weightUnit: 'lb' }).ok;
    assert.equal(at(55.1), true);
    assert.equal(at(551.2), true);
    assert.equal(at(55), false);
    assert.equal(at(551.3), false);
    assert.equal(at(0), false);
    assert.equal(at(-160), false);
  });
});

describe('formatPctRange and CSV export', () => {
  it('formats zone percentage labels cleanly', () => {
    assert.equal(formatPctRange({ minPct: 0, maxPct: 0.55 }), '< 55%');
    assert.equal(formatPctRange({ minPct: 0.56, maxPct: 0.75 }), '56%–75%');
    assert.equal(formatPctRange({ minPct: 1.5, maxPct: null }), '> 150%');
  });

  it('escapes RFC-4180 CSV fields properly', () => {
    assert.equal(escapeCsvField('Endurance'), 'Endurance');
    assert.equal(escapeCsvField('Power, avg'), '"Power, avg"');
    assert.equal(escapeCsvField('Say "fast"'), '"Say ""fast"""');
    assert.equal(escapeCsvField('line1\nline2'), '"line1\nline2"');
  });

  it('uses semicolons and decimal commas when the locale layout asks for them', () => {
    const res = calculateFtpZones(DEFAULT_FTP_INPUT);
    assert.ok(res.ok);
    const lines = zonesToCsv(
      res.value,
      { ...SAMPLE_CSV_LABELS, headerName: 'Focus; goal' },
      { delimiter: ';', decimal: ',' },
    ).split('\r\n');
    assert.equal(lines[0], 'Zone;"Focus; goal";% FTP;Power (W);W/kg;% LTHR (ref.)');
    assert.equal(lines[2], 'Z2;Endurance;56%–75%;139–188 W;1,85–2,51 W/kg;69–83%');
    assert.equal(lines[7], 'Z7;Neuromuscular Power;> 150%;> 375 W;> 5,00 W/kg;N/A');
  });

  it('exports all 7 Coggan zones in RFC-4180 CRLF CSV format', () => {
    const res = calculateFtpZones(DEFAULT_FTP_INPUT);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const csv = zonesToCsv(res.value, SAMPLE_CSV_LABELS);
    const lines = csv.split('\r\n');
    assert.equal(lines.length, 8);
    assert.equal(lines[0], 'Zone,Training focus,% FTP,Power (W),W/kg,% LTHR (ref.)');
    assert.equal(lines[1], 'Z1,Active Recovery,< 55%,≤ 138 W,≤ 1.84 W/kg,< 68%');
    assert.equal(lines[2], 'Z2,Endurance,56%–75%,139–188 W,1.85–2.51 W/kg,69–83%');
    assert.equal(lines[7], 'Z7,Neuromuscular Power,> 150%,> 375 W,> 5.00 W/kg,N/A');
  });
});
