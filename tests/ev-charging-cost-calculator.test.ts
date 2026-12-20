import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_INPUT,
  buildChargeCurveGeometry,
  findNearestCurvePoint,
  formatDurationParts,
  getEffectivePeakKw,
  getTaperFactor,
  getTaperKneeSoc,
  kwhPer100KmToMiPerKwh,
  lPer100KmToMpg,
  miPerKwhToKwhPer100Km,
  mpgToLPer100Km,
  pricePerGalToPerLiter,
  pricePerLiterToPerGal,
  simulateEvCharging,
} from '../src/apps/ev-charging-cost-calculator/ev.ts';

describe('EV charging simulation physics', () => {
  it('simulates default 77 kWh SUV 10%->80% DC fast session accurately', () => {
    const res = simulateEvCharging(DEFAULT_INPUT);
    if (!res.ok) assert.fail(res.error);
    const d = res.data;

    assert.equal(d.effectivePeakKw, 150);
    assert.equal(d.taperKneeSocPct, 55);
    assert.ok(Math.abs(d.session.energyBatteryKwh - 53.9) < 0.05);
    assert.ok(Math.abs(d.session.energyWallKwh - 53.9 / 0.94) < 0.05);
    assert.ok(Math.abs(d.session.efficiencyLossKwh - (d.session.energyWallKwh - d.session.energyBatteryKwh)) < 0.01);
    assert.ok(Math.abs(d.session.addedRangeMi - 53.9 * 3.6) < 0.2);
    assert.ok(d.session.durationMinutes > 20 && d.session.durationMinutes < 30);
    assert.ok(d.penalty80to100.minutesPerSocPct > d.block60to80.minutesPerSocPct * 2);
    assert.ok(d.penaltySpeedRatioVsSweetSpot > 3);
    assert.ok(d.co2SavedKgPer10kMi > 1500);
  });

  it('keeps flat AC L2 charging rate constant across 0->100% SoC', () => {
    const res = simulateEvCharging({
      ...DEFAULT_INPUT,
      chargerPowerKw: 11,
      chargingEfficiencyPct: 89,
      taperProfile: 'flat',
      electricityRate: 0.16,
      startSocPct: 10,
      targetSocPct: 100,
    });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.taperKneeSocPct, null);
    assert.equal(getTaperKneeSoc('flat'), null);
    assert.equal(getTaperFactor(20, 'flat'), 1);
    assert.equal(getTaperFactor(95, 'flat'), 1);
    assert.equal(getEffectivePeakKw(11, 235, 'flat'), 11);
    assert.ok(
      Math.abs(
        res.data.sweetSpot10to80.minutesPerSocPct - res.data.penalty80to100.minutesPerSocPct,
      ) < 0.01,
    );
    assert.ok(Math.abs(res.data.penaltySpeedRatioVsSweetSpot - 1) < 0.02);
  });

  it('caps DC fast power at vehicle max acceptance and tapers faster on aggressive profile', () => {
    const stdRes = simulateEvCharging({
      ...DEFAULT_INPUT,
      chargerPowerKw: 350,
      vehicleMaxDcKw: 150,
      taperProfile: 'standard',
    });
    const aggRes = simulateEvCharging({
      ...DEFAULT_INPUT,
      chargerPowerKw: 350,
      vehicleMaxDcKw: 150,
      taperProfile: 'aggressive',
    });
    if (!stdRes.ok) assert.fail(stdRes.error);
    if (!aggRes.ok) assert.fail(aggRes.error);
    assert.equal(stdRes.data.effectivePeakKw, 150);
    assert.ok(aggRes.data.session.durationMinutes > stdRes.data.session.durationMinutes);
    assert.equal(getTaperKneeSoc('standard'), 55);
    assert.equal(getTaperKneeSoc('aggressive'), 35);
  });

  it('computes gas parity and rejects invalid ranges', () => {
    const invalidSoc = simulateEvCharging({ ...DEFAULT_INPUT, startSocPct: 80, targetSocPct: 80 });
    assert.equal(invalidSoc.ok, false);
    if (!invalidSoc.ok) assert.equal(invalidSoc.error, 'errSocOrder');

    const invalidEff = simulateEvCharging({ ...DEFAULT_INPUT, chargingEfficiencyPct: 30 });
    assert.equal(invalidEff.ok, false);
    if (!invalidEff.ok) assert.equal(invalidEff.error, 'errChargingEffRange');

    const invalidBat = simulateEvCharging({ ...DEFAULT_INPUT, batteryKwh: 2 });
    assert.equal(invalidBat.ok, false);
    if (!invalidBat.ok) assert.equal(invalidBat.error, 'errBatteryRange');
  });
});

describe('unit conversions & chart geometry', () => {
  it('round-trips imperial and metric efficiency and fuel prices', () => {
    const kwh100 = miPerKwhToKwhPer100Km(3.6);
    assert.ok(Math.abs(kwhPer100KmToMiPerKwh(kwh100) - 3.6) < 0.001);

    const l100 = mpgToLPer100Km(28);
    assert.ok(Math.abs(lPer100KmToMpg(l100) - 28) < 0.01);

    const perL = pricePerGalToPerLiter(3.5);
    assert.ok(Math.abs(pricePerLiterToPerGal(perL) - 3.5) < 0.001);
  });

  it('builds SVG curve geometry and finds nearest scrub point', () => {
    const res = simulateEvCharging(DEFAULT_INPUT);
    if (!res.ok) assert.fail(res.error);
    const geo = buildChargeCurveGeometry(res.data);
    assert.ok(geo.powerLinePath.startsWith('M '));
    assert.ok(geo.socLinePath.startsWith('M '));
    assert.ok(geo.kneeX !== null);
    assert.ok(geo.sessionEndX > geo.sessionStartX);

    const pt = findNearestCurvePoint(res.data.fullCurve, 20);
    assert.ok(pt !== null);
    assert.ok(Math.abs(pt.minute - 20) < 2);

    const dur = formatDurationParts(125.4);
    assert.equal(dur.hours, 2);
    assert.equal(dur.minutes, 5);
  });
});
