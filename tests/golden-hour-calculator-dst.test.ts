import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CITY_PRESETS,
  calculateSunDay,
  presetUtcOffset,
} from '../src/apps/golden-hour-calculator/sun.ts';

function offsets(date: string) {
  return Object.fromEntries(CITY_PRESETS.map((p) => [p.id, presetUtcOffset(p, date)]));
}

test('city presets use the UTC offset in force on the selected date', () => {
  assert.deepEqual(offsets('2026-06-21'), {
    'new-york': -4,
    london: 1,
    tokyo: 9,
    'ho-chi-minh-city': 7,
    sydney: 10,
    paris: 2,
    'san-francisco': -7,
  });
  assert.deepEqual(offsets('2026-12-21'), {
    'new-york': -5,
    london: 0,
    tokyo: 9,
    'ho-chi-minh-city': 7,
    sydney: 11,
    paris: 1,
    'san-francisco': -8,
  });
  // US clocks move forward on 2026-03-08
  assert.equal(presetUtcOffset(CITY_PRESETS[0], '2026-03-07'), -5);
  assert.equal(presetUtcOffset(CITY_PRESETS[0], '2026-03-08'), -4);
});

test('city presets fall back to the standard offset when the date is not usable', () => {
  for (const date of ['', '2026-02-30', '1850-06-21']) {
    for (const preset of CITY_PRESETS) assert.equal(presetUtcOffset(preset, date), preset.utcOffset);
  }
});

test('old dates give an offset the calculator accepts', () => {
  for (const preset of CITY_PRESETS) {
    const res = calculateSunDay({
      date: '1900-01-01',
      latitude: preset.latitude,
      longitude: preset.longitude,
      utcOffsetHours: presetUtcOffset(preset, '1900-01-01'),
    });
    assert.equal(res.ok, true);
  }
});

test('a day with only one sunrise or sunset is not reported as polar day or night', () => {
  let oneSided = 0;
  for (const latitude of [66, 70, -70]) {
    for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 86_400_000) {
      const date = new Date(t).toISOString().slice(0, 10);
      const res = calculateSunDay({ date, latitude, longitude: 18.9553, utcOffsetHours: 1 });
      assert.ok(res.ok);
      const { status, sunrise, sunset, solarNoon, dayLengthMinutes } = res.value;
      if (status !== 'normal') assert.deepEqual([sunrise, sunset], [null, null], `${latitude} ${date}`);
      if (status === 'normal' && !sunrise !== !sunset) {
        oneSided += 1;
        // The missing side is a full half day of light or of darkness.
        const known = sunset ? sunset.minutes - solarNoon.minutes : solarNoon.minutes - sunrise!.minutes;
        const rest = dayLengthMinutes - known;
        assert.ok(Math.abs(rest) <= 1 || Math.abs(rest - 720) <= 1, `${latitude} ${date} ${rest}`);
      }
    }
  }
  assert.ok(oneSided > 0);
});
