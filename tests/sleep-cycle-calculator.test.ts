import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addCalendarDays,
  buildCycleWave,
  buildWindDownSchedule,
  calculateCaffeineCutoff,
  calculateSleepOptions,
  classifySleepQuality,
  escapeIcsText,
  formatDuration,
  formatIcsDateTime,
  formatTime,
  generateBedtimeIcs,
  parseTimeInput,
  pickDefaultCycles,
  wrapMinutes,
} from '../src/apps/sleep-cycle-calculator/sleep.ts';

describe('sleep-cycle-calculator logic', () => {
  it('matches the worked example: 07:00 wake, 90m cycle, 15m onset', () => {
    const wake = parseTimeInput('07:00');
    assert.equal(wake, 420);

    const options = calculateSleepOptions({
      mode: 'wake-at',
      anchorMinutesOfDay: wake,
      cycleMinutes: 90,
      onsetMinutes: 15,
      ageGroup: 'adult',
    });

    assert.ok(options);
    assert.equal(options.length, 4);

    // 6 cycles: 9h sleep + 15m onset = 555m before 07:00 -> 21:45 previous day
    assert.equal(options[0].cycles, 6);
    assert.equal(options[0].sleepMinutes, 540);
    assert.equal(options[0].totalInBedMinutes, 555);
    assert.equal(formatTime(options[0].targetMinutesOfDay, '24h'), '21:45');
    assert.equal(options[0].dayOffset, -1);
    assert.equal(options[0].quality, 'optimal');
    assert.equal(options[0].recommended, true);

    // 5 cycles: 7h 30m sleep + 15m onset = 465m before 07:00 -> 23:15 previous day
    assert.equal(options[1].cycles, 5);
    assert.equal(options[1].sleepMinutes, 450);
    assert.equal(options[1].totalInBedMinutes, 465);
    assert.equal(formatTime(options[1].targetMinutesOfDay, '24h'), '23:15');
    assert.equal(formatTime(options[1].targetMinutesOfDay, '12h'), '11:15 PM');
    assert.equal(options[1].dayOffset, -1);
    assert.equal(options[1].quality, 'optimal');
    assert.equal(options[1].recommended, true);

    // 4 cycles: 00:45 same day (midnight rollover!)
    assert.equal(options[2].cycles, 4);
    assert.equal(formatTime(options[2].targetMinutesOfDay, '24h'), '00:45');
    assert.equal(options[2].dayOffset, 0);
    assert.equal(options[2].quality, 'adequate');
    assert.equal(options[2].recommended, false);

    // 3 cycles: 02:15 same day
    assert.equal(options[3].cycles, 3);
    assert.equal(formatTime(options[3].targetMinutesOfDay, '24h'), '02:15');
    assert.equal(options[3].dayOffset, 0);
    assert.equal(options[3].quality, 'short');
    assert.equal(options[3].recommended, false);

    assert.equal(pickDefaultCycles(options), 5);
  });

  it('calculates forward wake-up times with midnight rollover in bed-at and sleep-now modes', () => {
    const bed = parseTimeInput('23:00');
    assert.equal(bed, 1380);

    const bedOptions = calculateSleepOptions({
      mode: 'bed-at',
      anchorMinutesOfDay: bed,
      cycleMinutes: 90,
      onsetMinutes: 15,
      ageGroup: 'adult',
    });
    assert.ok(bedOptions);
    assert.deepEqual(
      bedOptions.map((opt) => ({
        cycles: opt.cycles,
        time: formatTime(opt.targetMinutesOfDay, '24h'),
        dayOffset: opt.dayOffset,
      })),
      [
        { cycles: 6, time: '08:15', dayOffset: 1 },
        { cycles: 5, time: '06:45', dayOffset: 1 },
        { cycles: 4, time: '05:15', dayOffset: 1 },
        { cycles: 3, time: '03:45', dayOffset: 1 },
      ],
    );

    const nowOptions = calculateSleepOptions({
      mode: 'sleep-now',
      anchorMinutesOfDay: bed,
      cycleMinutes: 90,
      onsetMinutes: 15,
      ageGroup: 'adult',
    });
    assert.deepEqual(nowOptions, bedOptions);
  });

  it('supports custom cycle length, onset latency, and age-group quality bands', () => {
    const options = calculateSleepOptions({
      mode: 'wake-at',
      anchorMinutesOfDay: 360, // 06:00
      cycleMinutes: 100,
      onsetMinutes: 20,
      ageGroup: 'child',
    });
    assert.ok(options);
    // 6 cycles * 100 + 20 = 620m before 06:00 -> 19:40 previous day
    assert.equal(formatTime(options[0].targetMinutesOfDay, '24h'), '19:40');
    assert.equal(options[0].sleepMinutes, 600);
    assert.equal(options[0].dayOffset, -1);
    assert.equal(options[0].quality, 'optimal');
    assert.equal(pickDefaultCycles(options), 6);

    assert.equal(classifySleepQuality(540, 'older-adult'), 'adequate'); // 9h vs 7-8h
    assert.equal(classifySleepQuality(450, 'older-adult'), 'optimal'); // 7.5h vs 7-8h
    assert.equal(classifySleepQuality(450, 'teen'), 'adequate'); // 7.5h vs 8-10h
    assert.equal(classifySleepQuality(540, 'teen'), 'optimal'); // 9h vs 8-10h
  });

  it('parses and formats times strictly across 12h/24h and midnight boundaries', () => {
    assert.equal(parseTimeInput('00:00'), 0);
    assert.equal(parseTimeInput(' 7:05 '), 425);
    assert.equal(parseTimeInput('23:59'), 1439);
    assert.equal(parseTimeInput('24:00'), null);
    assert.equal(parseTimeInput('12:60'), null);
    assert.equal(parseTimeInput('-01:00'), null);
    assert.equal(parseTimeInput(''), null);
    assert.equal(parseTimeInput('morning'), null);

    assert.equal(formatTime(0, '12h'), '12:00 AM');
    assert.equal(formatTime(12 * 60, '12h'), '12:00 PM');
    assert.equal(formatTime(13 * 60 + 15, '12h'), '1:15 PM');
    assert.equal(formatTime(-45, '24h'), '23:15');

    assert.deepEqual(wrapMinutes(-45), { minutesOfDay: 1395, dayOffset: -1 });
    assert.deepEqual(wrapMinutes(1440 + 45), { minutesOfDay: 45, dayOffset: 1 });
    assert.equal(formatDuration(450, 'h', 'm'), '7h 30m');
    assert.equal(formatDuration(540, 'h', 'm'), '9h');
    assert.equal(formatDuration(45, 'h', 'm'), '45m');
  });

  it('calculates caffeine cutoff accurately using exponential half-life decay', () => {
    // 23:15 bedtime, 5h half-life, 25% remaining = 10h before bed -> 13:15
    const standard = calculateCaffeineCutoff({
      bedtimeMinutesOfDay: 23 * 60 + 15,
      bedtimeDayOffset: -1,
      halfLifeHours: 5,
      targetRemainingFraction: 0.25,
    });
    assert.ok(standard);
    assert.equal(standard.hoursBeforeBed, 10);
    assert.equal(standard.minutesBeforeBed, 600);
    assert.equal(formatTime(standard.cutoffMinutesOfDay, '24h'), '13:15');
    assert.equal(standard.dayOffset, -1);

    // 12.5% remaining = 3 half-lives = 15h before 23:15 -> 08:15
    const sensitive = calculateCaffeineCutoff({
      bedtimeMinutesOfDay: 23 * 60 + 15,
      bedtimeDayOffset: 0,
      halfLifeHours: 5,
      targetRemainingFraction: 0.125,
    });
    assert.ok(sensitive);
    assert.equal(sensitive.hoursBeforeBed, 15);
    assert.equal(formatTime(sensitive.cutoffMinutesOfDay, '24h'), '08:15');
    assert.equal(sensitive.dayOffset, 0);

    // Bedtime after midnight wraps caffeine cutoff back to prior afternoon
    const lateBed = calculateCaffeineCutoff({
      bedtimeMinutesOfDay: 45, // 00:45
      bedtimeDayOffset: 0,
      halfLifeHours: 5,
      targetRemainingFraction: 0.25,
    });
    assert.ok(lateBed);
    assert.equal(formatTime(lateBed.cutoffMinutesOfDay, '24h'), '14:45');
    assert.equal(lateBed.dayOffset, -1);

    // 6h half-life, 25% target -> 12h before bed
    const sixHour = calculateCaffeineCutoff({
      bedtimeMinutesOfDay: 22 * 60,
      halfLifeHours: 6,
      targetRemainingFraction: 0.25,
    });
    assert.ok(sixHour);
    assert.equal(formatTime(sixHour.cutoffMinutesOfDay, '24h'), '10:00');
  });

  it('builds sorted wind-down timeline and valid cycle wave geometry', () => {
    const timeline = buildWindDownSchedule(23 * 60 + 15, -1, 600);
    assert.deepEqual(
      timeline.map((item) => item.id),
      ['caffeine', 'meal', 'brightLight', 'screens', 'coolRoom', 'lightsOut'],
    );
    assert.equal(formatTime(timeline[0].minutesOfDay, '24h'), '13:15');
    assert.equal(formatTime(timeline[1].minutesOfDay, '24h'), '20:15');
    assert.equal(formatTime(timeline[5].minutesOfDay, '24h'), '23:15');

    const wave = buildCycleWave(5, 90, 15);
    assert.equal(wave.cycleMarkers.length, 5);
    assert.ok(wave.pathD.startsWith('M '));
    assert.ok(wave.areaD.endsWith(' Z'));
    assert.ok(wave.deepZones.length >= 2);
    assert.equal(wave.remZones.length, 5);
    assert.ok(wave.cycleMarkers[4].x > wave.cycleMarkers[0].x);
  });

  it('generates valid RFC 5545 .ics bedtime reminders with CRLF and midnight rollover', () => {
    assert.deepEqual(addCalendarDays({ year: 2026, month: 1, day: 31 }, 1), {
      year: 2026,
      month: 2,
      day: 1,
    });
    assert.equal(
      formatIcsDateTime({ year: 2026, month: 1, day: 31 }, 23 * 60 + 15),
      '20260131T231500',
    );
    assert.equal(
      escapeIcsText('Bed, wake; test\\path\nLine 2'),
      'Bed\\, wake\\; test\\\\path\\nLine 2',
    );

    const ics = generateBedtimeIcs({
      title: 'Bedtime, wind-down (5 cycles)',
      description: 'Lights out at 23:15; wake at 07:00\nCaffeine cutoff: 13:15',
      bedtimeDate: { year: 2026, month: 1, day: 31 },
      bedtimeMinutesOfDay: 23 * 60 + 15,
      wakeMinutesOfDay: 7 * 60,
      reminderLeadMinutes: 30,
      repeatDaily: true,
      uid: 'sleep-test@runlumi.app',
      dtStampUtc: '20260131T120000Z',
    });

    assert.ok(ics.includes('\r\n'));
    assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
    assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
    assert.ok(ics.includes('DTSTART:20260131T231500\r\n'));
    assert.ok(ics.includes('DTEND:20260201T070000\r\n'));
    assert.ok(ics.includes('RRULE:FREQ=DAILY\r\n'));
    assert.ok(ics.includes('TRIGGER:-PT30M\r\n'));
    assert.ok(ics.includes('SUMMARY:Bedtime\\, wind-down (5 cycles)\r\n'));

    const oneShot = generateBedtimeIcs({
      title: 'One-off bedtime',
      description: 'No repeat',
      bedtimeDate: { year: 2026, month: 5, day: 10 },
      bedtimeMinutesOfDay: 22 * 60,
      wakeMinutesOfDay: 6 * 60,
      repeatDaily: false,
    });
    assert.ok(!oneShot.includes('RRULE:FREQ=DAILY'));
  });

  it('rejects out-of-bounds parameters safely', () => {
    assert.equal(
      calculateSleepOptions({
        mode: 'wake-at',
        anchorMinutesOfDay: 420,
        cycleMinutes: 79,
        onsetMinutes: 15,
        ageGroup: 'adult',
      }),
      null,
    );
    assert.equal(
      calculateSleepOptions({
        mode: 'wake-at',
        anchorMinutesOfDay: 420,
        cycleMinutes: 111,
        onsetMinutes: 15,
        ageGroup: 'adult',
      }),
      null,
    );
    assert.equal(
      calculateSleepOptions({
        mode: 'wake-at',
        anchorMinutesOfDay: 420,
        cycleMinutes: 90,
        onsetMinutes: 4,
        ageGroup: 'adult',
      }),
      null,
    );
    assert.equal(
      calculateSleepOptions({
        mode: 'wake-at',
        anchorMinutesOfDay: 1440,
        cycleMinutes: 90,
        onsetMinutes: 15,
        ageGroup: 'adult',
      }),
      null,
    );
    assert.equal(
      calculateCaffeineCutoff({
        bedtimeMinutesOfDay: 23 * 60,
        halfLifeHours: 3,
      }),
      null,
    );
    assert.equal(
      calculateCaffeineCutoff({
        bedtimeMinutesOfDay: 23 * 60,
        halfLifeHours: 9,
      }),
      null,
    );
    assert.equal(
      calculateCaffeineCutoff({
        bedtimeMinutesOfDay: 23 * 60,
        halfLifeHours: 5,
        targetRemainingFraction: 1 as 0.25,
      }),
      null,
    );
  });
});
