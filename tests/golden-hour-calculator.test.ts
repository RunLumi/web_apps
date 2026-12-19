import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CITY_PRESETS,
  calculateSunDay,
  formatDuration,
  formatMinutesToClock,
  formatUtcOffset,
  parseIsoDate,
} from '../src/apps/golden-hour-calculator/sun.ts';

function clockToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

test('New York summer solstice (2026-06-21, UTC-4) matches worked example', () => {
  const res = calculateSunDay({
    date: '2026-06-21',
    latitude: 40.7128,
    longitude: -74.006,
    utcOffsetHours: -4,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const v = res.value;
  assert.equal(v.status, 'normal');
  assert.ok(v.sunrise !== null && v.sunset !== null);
  assert.ok(Math.abs(clockToMinutes(v.sunrise.time) - clockToMinutes('05:25')) <= 3);
  assert.ok(Math.abs(clockToMinutes(v.sunset.time) - clockToMinutes('20:31')) <= 3);
  assert.ok(Math.abs(clockToMinutes(v.solarNoon.time) - clockToMinutes('12:58')) <= 3);
  assert.equal(v.dayLengthFormatted, '15h 06m');
  assert.ok(v.solarNoonAltitude > 72 && v.solarNoonAltitude < 73.5);
  assert.equal(Math.round(v.solarNoonAzimuth), 180);

  // Morning and evening phase ordering
  assert.ok(v.astronomicalDawn && v.nauticalDawn && v.civilDawn);
  assert.ok(v.morningBlueHour.start && v.morningBlueHour.end);
  assert.ok(v.morningGoldenHour.start && v.morningGoldenHour.end);
  assert.ok(v.eveningGoldenHour.start && v.eveningGoldenHour.end);
  assert.ok(v.eveningBlueHour.start && v.eveningBlueHour.end);
  assert.ok(v.civilDusk && v.nauticalDusk && v.astronomicalDusk);

  assert.equal(v.morningBlueHour.start.time, '04:52');
  assert.equal(v.morningBlueHour.end.time, '05:05');
  assert.equal(v.morningGoldenHour.start.time, '05:05');
  assert.equal(v.morningGoldenHour.end.time, '06:06');
  assert.equal(v.eveningGoldenHour.start.time, '19:49');
  assert.equal(v.eveningGoldenHour.end.time, '20:51');
  assert.equal(v.eveningBlueHour.start.time, '20:51');
  assert.equal(v.eveningBlueHour.end.time, '21:04');

  assert.ok(v.astronomicalDawn.minutes < v.nauticalDawn.minutes);
  assert.ok(v.nauticalDawn.minutes < v.civilDawn.minutes);
  assert.ok(v.civilDawn.minutes < v.sunrise.minutes);
  assert.ok(v.sunrise.minutes < v.solarNoon.minutes);
  assert.ok(v.solarNoon.minutes < v.sunset.minutes);
  assert.ok(v.sunset.minutes < v.civilDusk.minutes);
  assert.ok(v.civilDusk.minutes < v.nauticalDusk.minutes);
  assert.ok(v.nauticalDusk.minutes < v.astronomicalDusk.minutes);
});

test('Equinox day length is close to 12h 08m–12h 09m', () => {
  const res = calculateSunDay({
    date: '2026-03-20',
    latitude: 40.7128,
    longitude: -74.006,
    utcOffsetHours: -4,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.value.status, 'normal');
  assert.ok(Math.abs(res.value.dayLengthMinutes - 728) <= 3);
});

test('Tokyo and Sydney show hemisphere symmetry across solstices', () => {
  const tokyoJun = calculateSunDay({
    date: '2026-06-21',
    latitude: 35.6762,
    longitude: 139.6503,
    utcOffsetHours: 9,
  });
  const sydneyJun = calculateSunDay({
    date: '2026-06-21',
    latitude: -33.8688,
    longitude: 151.2093,
    utcOffsetHours: 10,
  });
  const tokyoDec = calculateSunDay({
    date: '2026-12-21',
    latitude: 35.6762,
    longitude: 139.6503,
    utcOffsetHours: 9,
  });
  const sydneyDec = calculateSunDay({
    date: '2026-12-21',
    latitude: -33.8688,
    longitude: 151.2093,
    utcOffsetHours: 10,
  });

  assert.equal(tokyoJun.ok && sydneyJun.ok && tokyoDec.ok && sydneyDec.ok, true);
  if (!tokyoJun.ok || !sydneyJun.ok || !tokyoDec.ok || !sydneyDec.ok) return;

  // June: northern summer (longer day, noon South) vs southern winter (shorter day, noon North)
  assert.ok(tokyoJun.value.dayLengthMinutes > 14 * 60);
  assert.ok(sydneyJun.value.dayLengthMinutes < 10.5 * 60);
  assert.equal(Math.round(tokyoJun.value.solarNoonAzimuth), 180);
  assert.equal(Math.round(sydneyJun.value.solarNoonAzimuth), 0);

  // December: flipped seasons
  assert.ok(tokyoDec.value.dayLengthMinutes < 10.5 * 60);
  assert.ok(sydneyDec.value.dayLengthMinutes > 14 * 60);
  // Atmospheric refraction + solar disc radius (-0.833°) adds ~8–10 min to every day,
  // so summer + winter solstice day length sums to ~1455–1462 min (within ~25 min of 24h)
  const tokyoSum = tokyoJun.value.dayLengthMinutes + tokyoDec.value.dayLengthMinutes;
  const sydneySum = sydneyJun.value.dayLengthMinutes + sydneyDec.value.dayLengthMinutes;
  assert.ok(tokyoSum > 1440 && tokyoSum <= 1465);
  assert.ok(sydneySum > 1440 && sydneySum <= 1465);
  assert.ok(Math.abs(tokyoSum - sydneySum) <= 5);
});

test('Tromsø handles polar day and polar night without NaN', () => {
  const summer = calculateSunDay({
    date: '2026-06-21',
    latitude: 69.6492,
    longitude: 18.9553,
    utcOffsetHours: 2,
  });
  assert.equal(summer.ok, true);
  if (!summer.ok) return;

  assert.equal(summer.value.status, 'polar_day');
  assert.equal(summer.value.sunrise, null);
  assert.equal(summer.value.sunset, null);
  assert.equal(summer.value.dayLengthMinutes, 1440);
  assert.equal(summer.value.dayLengthFormatted, '24h 00m');
  assert.ok(summer.value.hourly.every((pt) => Number.isFinite(pt.altitude) && pt.altitude > 0));

  const winter = calculateSunDay({
    date: '2026-12-21',
    latitude: 69.6492,
    longitude: 18.9553,
    utcOffsetHours: 1,
  });
  assert.equal(winter.ok, true);
  if (!winter.ok) return;

  assert.equal(winter.value.status, 'polar_night');
  assert.equal(winter.value.sunrise, null);
  assert.equal(winter.value.sunset, null);
  assert.equal(winter.value.dayLengthMinutes, 0);
  assert.equal(winter.value.dayLengthFormatted, '00h 00m');
  assert.ok(winter.value.hourly.every((pt) => Number.isFinite(pt.altitude) && pt.altitude < 0));
});

test('Geographic poles stay finite and within bounds', () => {
  for (const lat of [90, -90]) {
    const res = calculateSunDay({
      date: '2026-06-21',
      latitude: lat,
      longitude: 0,
      utcOffsetHours: 0,
    });
    assert.equal(res.ok, true);
    if (!res.ok) continue;

    assert.equal(res.value.status, lat === 90 ? 'polar_day' : 'polar_night');
    assert.ok(Number.isFinite(res.value.solarNoonAltitude));
    assert.ok(Number.isFinite(res.value.solarNoonAzimuth));
    for (const pt of res.value.hourly) {
      assert.ok(Number.isFinite(pt.altitude) && pt.altitude >= -90 && pt.altitude <= 90);
      assert.ok(Number.isFinite(pt.azimuth) && pt.azimuth >= 0 && pt.azimuth < 360);
    }
  }
});

test('All 7 city presets compute valid hourly curves within bounds', () => {
  assert.equal(CITY_PRESETS.length, 7);
  for (const preset of CITY_PRESETS) {
    const res = calculateSunDay({
      date: '2026-06-21',
      latitude: preset.latitude,
      longitude: preset.longitude,
      utcOffsetHours: preset.utcOffset,
    });
    assert.equal(res.ok, true);
    if (!res.ok) continue;

    assert.equal(res.value.hourly.length, 24);
    for (const pt of res.value.hourly) {
      assert.ok(pt.altitude >= -90 && pt.altitude <= 90);
      assert.ok(pt.azimuth >= 0 && pt.azimuth < 360);
    }
  }
});

test('Validation rejects bad dates, coordinates, and UTC offsets', () => {
  assert.deepEqual(parseIsoDate('not-a-date'), { ok: false, error: 'invalid_date' });
  assert.deepEqual(parseIsoDate('2026-02-30'), { ok: false, error: 'invalid_date' });
  assert.deepEqual(parseIsoDate('1850-06-21'), { ok: false, error: 'date_out_of_range' });
  assert.deepEqual(parseIsoDate('2200-06-21'), { ok: false, error: 'date_out_of_range' });

  const badLat = calculateSunDay({
    date: '2026-06-21',
    latitude: 95,
    longitude: 0,
    utcOffsetHours: 0,
  });
  assert.deepEqual(badLat, { ok: false, error: 'invalid_latitude' });

  const nanLon = calculateSunDay({
    date: '2026-06-21',
    latitude: 10,
    longitude: Number.NaN,
    utcOffsetHours: 0,
  });
  assert.deepEqual(nanLon, { ok: false, error: 'invalid_longitude' });

  const badOffset = calculateSunDay({
    date: '2026-06-21',
    latitude: 10,
    longitude: 106,
    utcOffsetHours: 15,
  });
  assert.deepEqual(badOffset, { ok: false, error: 'invalid_utc_offset' });
});

test('Formatting helpers wrap adjacent days cleanly', () => {
  assert.deepEqual(formatMinutesToClock(-15), { minutes: -15, time: '23:45', dayShift: -1 });
  assert.deepEqual(formatMinutesToClock(720), { minutes: 720, time: '12:00', dayShift: 0 });
  assert.deepEqual(formatMinutesToClock(1465), { minutes: 1465, time: '00:25', dayShift: 1 });
  assert.equal(formatDuration(906), '15h 06m');
  assert.equal(formatDuration(-10), '00h 00m');
  assert.equal(formatUtcOffset(-4), 'UTC-4');
  assert.equal(formatUtcOffset(0), 'UTC+0');
  assert.equal(formatUtcOffset(5.5), 'UTC+5:30');
});
