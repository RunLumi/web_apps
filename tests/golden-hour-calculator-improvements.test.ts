import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateSunDay,
  formatDecimal,
  type SunInput,
} from '../src/apps/golden-hour-calculator/sun.ts';

function day(input: SunInput) {
  const res = calculateSunDay(input);
  assert.ok(res.ok);
  return res.value;
}

test('events stay on the requested local date when the offset and longitude are a day apart', () => {
  for (const [latitude, longitude, utcOffsetHours] of [
    [1.87, -157.4, 14], // Kiritimati
    [-13.83, -171.77, 13], // Apia
    [52, 172, -12], // western Aleutians side of the date line
  ]) {
    const v = day({ date: '2026-06-21', latitude, longitude, utcOffsetHours });
    for (const event of [v.solarNoon, v.sunrise, v.sunset]) assert.equal(event?.dayShift, 0);
    assert.equal(v.longitude, longitude);
  }
  // Apia noon by hand: 720 + 4*171.77 + 13*60 - 1440 is about 747 min, less EoT -1.3 min
  const apia = day({ date: '2026-06-21', latitude: -13.83, longitude: -171.77, utcOffsetHours: 13 });
  assert.equal(apia.solarNoon.time, '12:29');
});

test('golden and blue hour meet at solar noon when the sun stays low', () => {
  const low = day({ date: '2026-12-21', latitude: 64, longitude: -21, utcOffsetHours: 0 });
  assert.ok(low.solarNoonAltitude > -4 && low.solarNoonAltitude < 6);
  assert.deepEqual(low.morningGoldenHour.end, low.solarNoon);
  assert.deepEqual(low.eveningGoldenHour.start, low.solarNoon);

  // Sun peaks between -6 and -4: only blue hour, running through noon
  const blue = day({ date: '2026-12-21', latitude: 71.5, longitude: 20, utcOffsetHours: 1 });
  assert.ok(blue.solarNoonAltitude > -6 && blue.solarNoonAltitude < -4);
  assert.deepEqual(blue.morningBlueHour.end, blue.solarNoon);
  assert.deepEqual(blue.eveningBlueHour.start, blue.solarNoon);
  assert.deepEqual(blue.morningGoldenHour, { start: null, end: null });

  // Sun never reaches -6: nothing is invented
  const dark = day({ date: '2026-12-21', latitude: 80, longitude: 0, utcOffsetHours: 0 });
  assert.deepEqual(dark.morningBlueHour, { start: null, end: null });
  assert.deepEqual(dark.eveningBlueHour, { start: null, end: null });
});

test('decimal numbers follow the page locale', () => {
  assert.equal(formatDecimal(72.72, 'en'), '72.72');
  assert.equal(formatDecimal(72.72, 'de'), '72,72');
  assert.equal(formatDecimal(-0.833, 'es-ES'), '-0,833');
  assert.equal(formatDecimal(72.72, 'ja'), '72.72');
  assert.equal(formatDecimal(180, 'de'), '180');
  assert.equal(formatDecimal(5, 'de', 2), '5,00');
});
