import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_TEAMS,
  TOURNAMENT_PRESETS,
  addDaysIso,
  buildFixtureMatrix,
  buildPresetScores,
  computeStandings,
  exportScheduleCsv,
  exportScheduleIcs,
  exportScheduleText,
  generateRoundRobinSchedule,
  isValidIsoDate,
  isValidTime24,
  sanitizeTeamsText,
  shuffleTeams,
  validateScheduleInput,
  type ExportLabels,
  type SchedulingOptions,
  type Team,
} from '../src/apps/round-robin-schedule-generator/schedule.ts';

const baseScheduling: SchedulingOptions = {
  enabled: true,
  startDate: '2026-03-07',
  daysBetweenRounds: 7,
  startTime: '18:00',
  matchMinutes: 45,
  breakMinutes: 10,
  courts: 2,
  courtPrefix: 'Court',
};

const labels: ExportLabels = {
  leg: 'Leg',
  round: 'Round',
  date: 'Date',
  start: 'Start',
  end: 'End',
  venue: 'Venue',
  home: 'Home',
  homeScore: 'HomeScore',
  awayScore: 'AwayScore',
  away: 'Away',
  status: 'Status',
  statusScheduled: 'Scheduled',
  statusCompleted: 'Completed',
  statusBye: 'BYE',
  byeLabel: 'BYE',
  vsLabel: 'vs',
  standingsHeading: 'Live league standings',
  colRank: '#',
  colTeam: 'Team',
  colPlayed: 'P',
  colWon: 'W',
  colDrawn: 'D',
  colLost: 'L',
  colGf: 'GF',
  colGa: 'GA',
  colGd: 'GD',
  colPts: 'Pts',
};

function makeTeams(n: number): Team[] {
  return Array.from({ length: n }, (_, i) => ({ id: `t${i + 1}`, name: `Team ${i + 1}` }));
}

describe('Circle-method round-robin scheduler', () => {
  it('generates exact N*(N-1)/2 unique pairings with no round conflicts for N = 2..20 and N = 32', () => {
    const counts = [...Array.from({ length: 19 }, (_, i) => i + 2), MAX_TEAMS];
    for (const n of counts) {
      const teams = makeTeams(n);
      const sch = generateRoundRobinSchedule(teams, 'single', baseScheduling);

      const expectedMatches = (n * (n - 1)) / 2;
      const expectedRounds = n % 2 === 0 ? n - 1 : n;
      assert.equal(sch.totalMatches, expectedMatches, `N=${n} match count`);
      assert.equal(sch.totalRounds, expectedRounds, `N=${n} round count`);

      // Zero duplicate unordered pairings
      const pairSet = new Set<string>();
      for (const m of sch.matches) {
        assert.notEqual(m.homeId, m.awayId, `N=${n} self-play`);
        const key = [m.homeId, m.awayId].sort().join('|');
        assert.ok(!pairSet.has(key), `N=${n} duplicate pairing ${key}`);
        pairSet.add(key);
      }
      assert.equal(pairSet.size, expectedMatches);

      // Every team appears at most once per round (either playing or on bye)
      for (const r of sch.rounds) {
        const seen = new Set<string>();
        for (const m of r.matches) {
          assert.ok(!seen.has(m.homeId), `N=${n} R${r.round} duplicate team ${m.homeId}`);
          assert.ok(!seen.has(m.awayId), `N=${n} R${r.round} duplicate team ${m.awayId}`);
          seen.add(m.homeId);
          seen.add(m.awayId);
        }
        if (r.byeTeamId) {
          assert.ok(!seen.has(r.byeTeamId), `N=${n} R${r.round} bye conflict`);
          seen.add(r.byeTeamId);
        }
        assert.equal(seen.size, n, `N=${n} R${r.round} missing team`);
      }

      // Single round-robin home/away imbalance never exceeds 1
      assert.ok(
        sch.maxHomeAwayImbalance <= 1,
        `N=${n} single RR imbalance was ${sch.maxHomeAwayImbalance}`,
      );
    }
  });

  it('gives every team exact 1 BYE per cycle for odd team counts', () => {
    for (const n of [3, 5, 7, 9, 11, 13, 15, 17, 19]) {
      const sch = generateRoundRobinSchedule(makeTeams(n), 'single', baseScheduling);
      assert.equal(sch.hasBye, true);
      assert.equal(sch.byes.length, n);
      for (const b of sch.balance) {
        assert.equal(b.byeCount, 1, `N=${n} team ${b.teamId} expected 1 bye`);
      }
    }
  });

  it('produces exact N*(N-1) ordered pairs and 0 home/away imbalance in double round-robin', () => {
    for (let n = 2; n <= 20; n++) {
      const sch = generateRoundRobinSchedule(makeTeams(n), 'double', baseScheduling);
      assert.equal(sch.totalMatches, n * (n - 1), `N=${n} double match count`);
      assert.equal(sch.maxHomeAwayImbalance, 0, `N=${n} double imbalance must be 0`);

      const ordered = new Set<string>();
      for (const m of sch.matches) {
        const key = `${m.homeId}->${m.awayId}`;
        assert.ok(!ordered.has(key), `N=${n} duplicate ordered pair ${key}`);
        ordered.add(key);
      }
      assert.equal(ordered.size, n * (n - 1));

      if (n % 2 === 1) {
        for (const b of sch.balance) {
          assert.equal(b.byeCount, 2, `N=${n} double odd bye count`);
        }
      }
    }
  });

  it('throws RangeError for team counts outside 2..32', () => {
    assert.throws(() => generateRoundRobinSchedule(makeTeams(1), 'single', baseScheduling), RangeError);
    assert.throws(() => generateRoundRobinSchedule(makeTeams(33), 'single', baseScheduling), RangeError);
  });
});

describe('Court & time-slot scheduling', () => {
  it('assigns conflict-free venue slots across multiple waves', () => {
    const sch = generateRoundRobinSchedule(makeTeams(8), 'single', {
      ...baseScheduling,
      courts: 2,
      matchMinutes: 30,
      breakMinutes: 5,
      startTime: '09:00',
    });

    const occupied = new Set<string>();
    for (const m of sch.matches) {
      const key = `${m.date}|${m.startTime}|C${m.court}`;
      assert.ok(!occupied.has(key), `Venue conflict on ${key}`);
      occupied.add(key);
    }

    // Round 1 has 4 matches on 2 courts => 2 waves: 09:00-09:30 and 09:35-10:05
    const r1 = sch.rounds[0].matches;
    assert.equal(r1[0].startTime, '09:00');
    assert.equal(r1[0].endTime, '09:30');
    assert.equal(r1[0].court, 1);
    assert.equal(r1[1].startTime, '09:00');
    assert.equal(r1[1].court, 2);
    assert.equal(r1[2].startTime, '09:35');
    assert.equal(r1[2].endTime, '10:05');
    assert.equal(r1[2].court, 1);
  });

  it('rolls date past midnight cleanly for late slots', () => {
    const sch = generateRoundRobinSchedule(makeTeams(6), 'single', {
      ...baseScheduling,
      startDate: '2026-03-31',
      startTime: '23:15',
      matchMinutes: 45,
      breakMinutes: 15,
      courts: 1,
    });
    const r1 = sch.rounds[0].matches;
    assert.equal(r1[0].date, '2026-03-31');
    assert.equal(r1[0].startTime, '23:15');
    assert.equal(r1[0].endTime, '00:00');
    assert.equal(r1[1].date, '2026-04-01');
    assert.equal(r1[1].startTime, '00:15');
  });

  it('advances calendar dates accurately with addDaysIso', () => {
    assert.equal(addDaysIso('2026-02-28', 1), '2026-03-01');
    assert.equal(addDaysIso('2024-02-28', 1), '2024-02-29'); // leap year
  });
});

describe('Worked preset & live standings', () => {
  it('matches the documented 6-Team Indoor Soccer worked example exactly', () => {
    const preset = TOURNAMENT_PRESETS['indoor-soccer'];
    const teams = sanitizeTeamsText(preset.teams.join('\n'));
    const sch = generateRoundRobinSchedule(teams, preset.format, {
      ...preset.scheduling,
      courtPrefix: 'Court',
    });
    const scores = buildPresetScores(preset, sch);
    const standings = computeStandings(sch, scores, preset.points);

    assert.equal(sch.totalRounds, 5);
    assert.equal(sch.totalMatches, 15);
    assert.equal(sch.maxHomeAwayImbalance, 1);

    assert.equal(standings[0].teamName, 'Riverside Athletic');
    assert.equal(standings[0].points, 6);
    assert.equal(standings[0].gd, 2);

    assert.equal(standings[1].teamName, 'Harbor United');
    assert.equal(standings[1].points, 4);
    assert.equal(standings[1].gf, 5);

    assert.equal(standings[2].teamName, 'Northgate Stars');
    assert.equal(standings[2].points, 4);
    assert.equal(standings[2].gf, 4);

    assert.equal(standings[3].teamName, 'Metro FC');
    assert.equal(standings[3].points, 3);

    assert.equal(standings[4].teamName, 'Pine Ridge');
    assert.equal(standings[4].points, 0);
    assert.equal(standings[4].gd, -2);

    assert.equal(standings[5].teamName, 'Westside Rovers');
    assert.equal(standings[5].points, 0);
    assert.equal(standings[5].gd, -3);
  });

  it('breaks 2-team points ties using head-to-head before goal difference', () => {
    const teams = makeTeams(3);
    const sch = generateRoundRobinSchedule(teams, 'single', { ...baseScheduling, enabled: false });
    // Force a 2-team tie between t1 and t2 where t1 beat t2 head-to-head, even though t2 has superior GD!
    const scores: Record<string, { home: number; away: number }> = {};
    for (const m of sch.matches) {
      const pair = [m.homeId, m.awayId].sort().join('-');
      if (pair === 't1-t2') {
        scores[m.id] = m.homeId === 't1' ? { home: 1, away: 0 } : { home: 0, away: 1 };
      } else if (pair === 't1-t3') {
        scores[m.id] = m.homeId === 't1' ? { home: 0, away: 1 } : { home: 1, away: 0 };
      } else if (pair === 't2-t3') {
        scores[m.id] = m.homeId === 't2' ? { home: 5, away: 0 } : { home: 0, away: 5 };
      }
    }
    const standings = computeStandings(sch, scores, { win: 3, draw: 1, loss: 0 });
    // t1, t2, t3 all have 3 pts? Wait: t1 beat t2, t3 beat t1, t2 beat t3 => 3-way tie!
    // Change t1 vs t3 so t1 beats t3 and t2 beats t3 => no, t1=6. Make t3 draw no one:
    // Use 4 teams for a clean 2-team tie at 6 pts!
    const teams4 = makeTeams(4);
    const sch4 = generateRoundRobinSchedule(teams4, 'single', { ...baseScheduling, enabled: false });
    const sc4: Record<string, { home: number; away: number }> = {};
    for (const m of sch4.matches) {
      const pair = [m.homeId, m.awayId].sort().join('-');
      if (pair === 't1-t2') {
        sc4[m.id] = m.homeId === 't1' ? { home: 1, away: 0 } : { home: 0, away: 1 }; // t1 beats t2
      } else if (pair === 't1-t3') {
        sc4[m.id] = m.homeId === 't1' ? { home: 2, away: 1 } : { home: 1, away: 2 }; // t1 beats t3
      } else if (pair === 't1-t4') {
        sc4[m.id] = m.homeId === 't1' ? { home: 0, away: 2 } : { home: 2, away: 0 }; // t1 loses to t4 (t1: 6pts, GD 0)
      } else if (pair === 't2-t3') {
        sc4[m.id] = m.homeId === 't2' ? { home: 6, away: 0 } : { home: 0, away: 6 }; // t2 crushes t3
      } else if (pair === 't2-t4') {
        sc4[m.id] = m.homeId === 't2' ? { home: 3, away: 0 } : { home: 0, away: 3 }; // t2 beats t4 (t2: 6pts, GD +8!)
      } else {
        sc4[m.id] = { home: 0, away: 0 }; // t3 vs t4 draw
      }
    }
    const st4 = computeStandings(sch4, sc4, { win: 3, draw: 1, loss: 0 });
    assert.equal(st4[0].teamId, 't1', 't1 should rank above t2 via H2H win despite worse GD');
    assert.equal(st4[0].points, 6);
    assert.equal(st4[0].gd, 0);
    assert.equal(st4[0].h2hWon, true);
    assert.equal(st4[1].teamId, 't2');
    assert.equal(st4[1].gd, 8);
    assert.ok(standings.length === 3);
  });

  it('supports Chess decimal scoring (1 / 0.5 / 0)', () => {
    const preset = TOURNAMENT_PRESETS['chess-club'];
    const teams = sanitizeTeamsText(preset.teams.join('\n'));
    const sch = generateRoundRobinSchedule(teams, preset.format, {
      ...preset.scheduling,
      courtPrefix: 'Board',
    });
    const scores = buildPresetScores(preset, sch);
    const st = computeStandings(sch, scores, preset.points);
    const drawRows = st.filter((r) => r.drawn === 1);
    assert.equal(drawRows.length, 2);
    assert.equal(drawRows[0].points, 0.5);
  });
});

describe('Matrix, shuffle, validation & exports', () => {
  it('builds an N×N fixture matrix with self diagonals and mirrored away cells', () => {
    const teams = makeTeams(4);
    const sch = generateRoundRobinSchedule(teams, 'single', baseScheduling);
    const first = sch.matches[0];
    const grid = buildFixtureMatrix(sch, { [first.id]: { home: 3, away: 1 } });
    assert.equal(grid.length, 4);
    for (let i = 0; i < 4; i++) {
      assert.equal(grid[i][i].kind, 'self');
    }
    const hi = teams.findIndex((t) => t.id === first.homeId);
    const ai = teams.findIndex((t) => t.id === first.awayId);
    assert.equal(grid[hi][ai].kind, 'match');
    if (grid[hi][ai].kind === 'match') {
      assert.equal(grid[hi][ai].label, '3–1');
      assert.equal(grid[hi][ai].completed, true);
    }
    assert.equal(grid[ai][hi].kind, 'match');
    if (grid[ai][hi].kind === 'match') {
      assert.equal(grid[ai][hi].label, '1–3');
      assert.equal(grid[ai][hi].role, 'away');
    }
  });

  it('shuffles deterministically with a seed while keeping all teams', () => {
    const teams = makeTeams(8);
    const a = shuffleTeams(teams, 42);
    const b = shuffleTeams(teams, 42);
    assert.deepEqual(a, b);
    assert.deepEqual(
      a.map((t) => t.id).sort(),
      teams.map((t) => t.id).sort(),
    );
  });

  it('validates dates, times, bounds, and duplicate names', () => {
    assert.equal(isValidIsoDate('2026-02-28'), true);
    assert.equal(isValidIsoDate('2026-02-30'), false);
    assert.equal(isValidIsoDate('2024-02-29'), true);
    assert.equal(isValidTime24('00:00'), true);
    assert.equal(isValidTime24('23:59'), true);
    assert.equal(isValidTime24('24:00'), false);

    const invalid = validateScheduleInput(
      [{ id: 't1', name: 'Only One' }],
      { win: 3, draw: 1, loss: 0 },
      { ...baseScheduling, courts: 0, startDate: '2026-02-30', startTime: '99:00' },
    );
    assert.equal(invalid.ok, false);
    assert.ok(invalid.errors.includes('tooFewTeams'));
    assert.ok(invalid.errors.includes('invalidCourts'));
    assert.ok(invalid.errors.includes('invalidStartDate'));
    assert.ok(invalid.errors.includes('invalidStartTime'));

    const dup = validateScheduleInput(
      [
        { id: 't1', name: 'Wolves' },
        { id: 't2', name: 'wolves' },
      ],
      { win: 3, draw: 1, loss: 0 },
      baseScheduling,
    );
    assert.equal(dup.ok, true);
    assert.equal(dup.duplicateNames.length, 1);
  });

  it('exports valid RFC 4180 CSV with BYE rows and formula-injection protection', () => {
    const teams: Team[] = [
      { id: 't1', name: '=cmd|calc' },
      { id: 't2', name: 'Alpha, "United"' },
      { id: 't3', name: 'Bravo FC' },
    ];
    const sch = generateRoundRobinSchedule(teams, 'single', baseScheduling);
    const csv = exportScheduleCsv(sch, {}, baseScheduling, labels);
    assert.ok(csv.includes("'=cmd|calc"));
    assert.ok(csv.includes('"Alpha, ""United"""'));
    assert.ok(csv.includes('BYE'));
  });

  it('exports valid RFC 5545 .ics calendar and readable plain-text schedule', () => {
    const preset = TOURNAMENT_PRESETS['esports'];
    const teams = sanitizeTeamsText(preset.teams.join('\n'));
    const sch = generateRoundRobinSchedule(teams, preset.format, {
      ...preset.scheduling,
      courtPrefix: 'Arena',
    });
    const scores = buildPresetScores(preset, sch);
    const st = computeStandings(sch, scores, preset.points);

    const ics = exportScheduleIcs(sch, scores, 'Esports Cup, 2026', {
      ...preset.scheduling,
      courtPrefix: 'Arena',
    }, labels);
    assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
    assert.ok(ics.endsWith('\r\nEND:VCALENDAR'));
    assert.ok(ics.includes('X-WR-CALNAME:Esports Cup\\, 2026'));
    const eventCount = (ics.match(/BEGIN:VEVENT/g) ?? []).length;
    assert.equal(eventCount, sch.totalMatches);
    assert.ok(ics.includes('LOCATION:Arena 1'));
    assert.ok(ics.includes('DTSTART:20260321T140000'));

    const text = exportScheduleText(sch, scores, st, 'Esports Cup', {
      ...preset.scheduling,
      courtPrefix: 'Arena',
    }, labels);
    assert.ok(text.includes('Esports Cup'));
    assert.ok(text.includes('Round 1 (Leg 1)'));
    assert.ok(text.includes('Live league standings'));
  });
});
