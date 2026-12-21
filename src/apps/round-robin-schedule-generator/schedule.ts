export const MIN_TEAMS = 2;
export const MAX_TEAMS = 32;
export const MIN_COURTS = 1;
export const MAX_COURTS = 16;
export const MIN_MATCH_MINUTES = 5;
export const MAX_MATCH_MINUTES = 300;
export const MIN_BREAK_MINUTES = 0;
export const MAX_BREAK_MINUTES = 120;
export const MIN_DAYS_BETWEEN_ROUNDS = 0;
export const MAX_DAYS_BETWEEN_ROUNDS = 365;
export const MAX_SCORE = 9999;
export const MIN_POINTS = -10;
export const MAX_POINTS = 100;
export const MAX_TEAM_NAME_LENGTH = 60;
export const MAX_TITLE_LENGTH = 80;
export const MAX_COURT_NAME_LENGTH = 40;

export const BYE_ID = '__BYE__';

export type FormatMode = 'single' | 'double';
export type ScoringPresetId = 'soccer' | 'chess' | 'basketball' | 'custom';
export type TournamentPresetId = 'indoor-soccer' | 'chess-club' | 'pickleball' | 'esports';

export const TOURNAMENT_PRESET_IDS: readonly TournamentPresetId[] = [
  'indoor-soccer',
  'chess-club',
  'pickleball',
  'esports',
];

export const SCORING_PRESET_IDS: readonly ScoringPresetId[] = [
  'soccer',
  'chess',
  'basketball',
  'custom',
];

export type Team = {
  id: string;
  name: string;
};

export type PointsConfig = {
  win: number;
  draw: number;
  loss: number;
};

export type SchedulingOptions = {
  enabled: boolean;
  startDate: string; // YYYY-MM-DD
  daysBetweenRounds: number;
  startTime: string; // HH:MM (24h)
  matchMinutes: number;
  breakMinutes: number;
  courts: number;
  courtPrefix: string;
};

export type MatchScore = {
  home: number | null;
  away: number | null;
};

export type ScoreMap = Record<string, MatchScore>;

export type ScheduledMatch = {
  id: string;
  leg: 1 | 2;
  round: number;
  legRound: number;
  matchIndex: number;
  homeId: string;
  awayId: string;
  date: string | null;
  startTime: string | null;
  endTime: string | null;
  court: number | null;
  slot: number | null;
};

export type RoundBye = {
  round: number;
  leg: 1 | 2;
  teamId: string;
};

export type RoundSchedule = {
  round: number;
  leg: 1 | 2;
  legRound: number;
  date: string | null;
  byeTeamId: string | null;
  matches: ScheduledMatch[];
};

export type BalanceSummary = {
  teamId: string;
  homeCount: number;
  awayCount: number;
  byeCount: number;
  diff: number;
};

export type GeneratedSchedule = {
  teams: Team[];
  rounds: RoundSchedule[];
  matches: ScheduledMatch[];
  byes: RoundBye[];
  totalRounds: number;
  roundsPerLeg: number;
  matchesPerRound: number;
  totalMatches: number;
  hasBye: boolean;
  balance: BalanceSummary[];
  maxHomeAwayImbalance: number;
};

export type StandingRow = {
  rank: number;
  tied: boolean;
  teamId: string;
  teamName: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  byeCount: number;
  h2hWon: boolean;
  form: Array<'W' | 'D' | 'L'>;
};

export type MatrixCell =
  | { kind: 'self' }
  | { kind: 'empty' }
  | {
      kind: 'match';
      role: 'home' | 'away';
      round: number;
      leg: 1 | 2;
      matchId: string;
      homeScore: number | null;
      awayScore: number | null;
      completed: boolean;
      label: string;
    };

export type ValidationErrorCode =
  | 'tooFewTeams'
  | 'tooManyTeams'
  | 'invalidCourts'
  | 'invalidDuration'
  | 'invalidBreak'
  | 'invalidDaysBetween'
  | 'invalidStartDate'
  | 'invalidStartTime'
  | 'invalidPoints';

export type ValidationResult = {
  ok: boolean;
  errors: ValidationErrorCode[];
  duplicateNames: string[];
};

export type TournamentPreset = {
  id: TournamentPresetId;
  format: FormatMode;
  scoringPreset: ScoringPresetId;
  points: PointsConfig;
  teams: string[];
  scheduling: Omit<SchedulingOptions, 'courtPrefix'>;
  sampleScores: Array<{ round: number; matchIndex: number; home: number; away: number }>;
};

export type ExportLabels = {
  leg: string;
  round: string;
  date: string;
  start: string;
  end: string;
  venue: string;
  home: string;
  homeScore: string;
  awayScore: string;
  away: string;
  status: string;
  statusScheduled: string;
  statusCompleted: string;
  statusBye: string;
  byeLabel: string;
  vsLabel: string;
  standingsHeading: string;
  colRank: string;
  colTeam: string;
  colPlayed: string;
  colWon: string;
  colDrawn: string;
  colLost: string;
  colGf: string;
  colGa: string;
  colGd: string;
  colPts: string;
};

export const SCORING_PRESETS: Readonly<Record<Exclude<ScoringPresetId, 'custom'>, PointsConfig>> = {
  soccer: { win: 3, draw: 1, loss: 0 },
  chess: { win: 1, draw: 0.5, loss: 0 },
  basketball: { win: 2, draw: 0, loss: 1 },
};

export const TOURNAMENT_PRESETS: Readonly<Record<TournamentPresetId, TournamentPreset>> = {
  'indoor-soccer': {
    id: 'indoor-soccer',
    format: 'single',
    scoringPreset: 'soccer',
    points: { win: 3, draw: 1, loss: 0 },
    teams: [
      'Metro FC',
      'Harbor United',
      'Pine Ridge',
      'Riverside Athletic',
      'Northgate Stars',
      'Westside Rovers',
    ],
    scheduling: {
      enabled: true,
      startDate: '2026-03-07',
      daysBetweenRounds: 7,
      startTime: '18:00',
      matchMinutes: 45,
      breakMinutes: 10,
      courts: 2,
    },
    sampleScores: [
      { round: 1, matchIndex: 0, home: 3, away: 1 },
      { round: 1, matchIndex: 1, home: 2, away: 2 },
      { round: 1, matchIndex: 2, home: 0, away: 1 },
      { round: 2, matchIndex: 0, home: 2, away: 1 },
      { round: 2, matchIndex: 1, home: 1, away: 0 },
      { round: 2, matchIndex: 2, home: 3, away: 2 },
    ],
  },
  'chess-club': {
    id: 'chess-club',
    format: 'single',
    scoringPreset: 'chess',
    points: { win: 1, draw: 0.5, loss: 0 },
    teams: [
      'Alice Tan',
      'Ben Morales',
      'Clara Novak',
      'David Okafor',
      'Elena Sato',
      'Farid Haddad',
      'Grace Kim',
    ],
    scheduling: {
      enabled: true,
      startDate: '2026-03-10',
      daysBetweenRounds: 7,
      startTime: '19:00',
      matchMinutes: 60,
      breakMinutes: 10,
      courts: 3,
    },
    sampleScores: [
      { round: 1, matchIndex: 0, home: 1, away: 0 },
      { round: 1, matchIndex: 1, home: 0.5, away: 0.5 },
      { round: 1, matchIndex: 2, home: 0, away: 1 },
    ],
  },
  pickleball: {
    id: 'pickleball',
    format: 'single',
    scoringPreset: 'basketball',
    points: { win: 2, draw: 0, loss: 1 },
    teams: [
      'Net Crushers',
      'Dink Dynasty',
      'Kitchen Kings',
      'Spin Doctors',
      'Paddle Force',
      'Baseline Crew',
      'Volley Raiders',
      'Drop Shot Club',
    ],
    scheduling: {
      enabled: true,
      startDate: '2026-03-14',
      daysBetweenRounds: 1,
      startTime: '09:00',
      matchMinutes: 30,
      breakMinutes: 5,
      courts: 2,
    },
    sampleScores: [],
  },
  esports: {
    id: 'esports',
    format: 'double',
    scoringPreset: 'soccer',
    points: { win: 3, draw: 1, loss: 0 },
    teams: ['Nova Five', 'Crimson Byte', 'Iron Pulse', 'Solaris GG'],
    scheduling: {
      enabled: true,
      startDate: '2026-03-21',
      daysBetweenRounds: 1,
      startTime: '14:00',
      matchMinutes: 50,
      breakMinutes: 15,
      courts: 2,
    },
    sampleScores: [
      { round: 1, matchIndex: 0, home: 2, away: 0 },
      { round: 1, matchIndex: 1, home: 1, away: 1 },
    ],
  },
};

export function sanitizeTeamsText(text: string): Team[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim().slice(0, MAX_TEAM_NAME_LENGTH))
    .filter((line) => line.length > 0);
  return lines.map((name, idx) => ({ id: `t${idx + 1}`, name }));
}

export function findDuplicateTeamNames(teams: readonly Team[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const team of teams) {
    const key = team.name.trim().toLowerCase();
    if (!key) continue;
    if (seen.has(key)) {
      duplicates.add(team.name.trim());
    } else {
      seen.add(key);
    }
  }
  return [...duplicates];
}

export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day
  );
}

export function isValidTime24(value: string): boolean {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59;
}

export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = String(dt.getUTCFullYear()).padStart(4, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatTimeFromMinutes(totalMinutes: number): { time: string; dayOffset: number } {
  const dayOffset = Math.floor(totalMinutes / 1440);
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return { time: `${hh}:${mm}`, dayOffset };
}

function parseTimeMinutes(time24: string): number {
  const [hh, mm] = time24.split(':').map(Number);
  return hh * 60 + mm;
}

export function validateScheduleInput(
  teams: readonly Team[],
  points: PointsConfig,
  scheduling: SchedulingOptions,
): ValidationResult {
  const errors: ValidationErrorCode[] = [];
  if (teams.length < MIN_TEAMS) errors.push('tooFewTeams');
  if (teams.length > MAX_TEAMS) errors.push('tooManyTeams');

  if (
    !Number.isFinite(points.win) ||
    !Number.isFinite(points.draw) ||
    !Number.isFinite(points.loss) ||
    points.win < MIN_POINTS ||
    points.win > MAX_POINTS ||
    points.draw < MIN_POINTS ||
    points.draw > MAX_POINTS ||
    points.loss < MIN_POINTS ||
    points.loss > MAX_POINTS
  ) {
    errors.push('invalidPoints');
  }

  if (scheduling.enabled) {
    if (
      !Number.isInteger(scheduling.courts) ||
      scheduling.courts < MIN_COURTS ||
      scheduling.courts > MAX_COURTS
    ) {
      errors.push('invalidCourts');
    }
    if (
      !Number.isInteger(scheduling.matchMinutes) ||
      scheduling.matchMinutes < MIN_MATCH_MINUTES ||
      scheduling.matchMinutes > MAX_MATCH_MINUTES
    ) {
      errors.push('invalidDuration');
    }
    if (
      !Number.isInteger(scheduling.breakMinutes) ||
      scheduling.breakMinutes < MIN_BREAK_MINUTES ||
      scheduling.breakMinutes > MAX_BREAK_MINUTES
    ) {
      errors.push('invalidBreak');
    }
    if (
      !Number.isInteger(scheduling.daysBetweenRounds) ||
      scheduling.daysBetweenRounds < MIN_DAYS_BETWEEN_ROUNDS ||
      scheduling.daysBetweenRounds > MAX_DAYS_BETWEEN_ROUNDS
    ) {
      errors.push('invalidDaysBetween');
    }
    if (!isValidIsoDate(scheduling.startDate)) {
      errors.push('invalidStartDate');
    }
    if (!isValidTime24(scheduling.startTime)) {
      errors.push('invalidStartTime');
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    duplicateNames: findDuplicateTeamNames(teams),
  };
}

export function shuffleTeams(teams: readonly Team[], seed?: number): Team[] {
  const copy = teams.map((t) => ({ ...t }));
  let state = seed === undefined ? null : (Math.abs(Math.floor(seed)) % 2147483647) || 1;
  const rand = (): number => {
    if (state === null) return Math.random();
    state = (state * 48271) % 2147483647;
    return (state - 1) / 2147483646;
  };
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

type RawPairing = {
  homeId: string;
  awayId: string;
};

type RawRound = {
  pairings: RawPairing[];
  byeTeamId: string | null;
};

function buildSingleLegCircleMethod(teams: readonly Team[]): RawRound[] {
  const hasBye = teams.length % 2 === 1;
  const pool: string[] = teams.map((t) => t.id);
  if (hasBye) pool.push(BYE_ID);

  const m = pool.length;
  const totalRounds = m - 1;
  const half = m / 2;
  const rotating = pool.slice();
  const rounds: RawRound[] = [];

  for (let r = 0; r < totalRounds; r++) {
    const pairings: RawPairing[] = [];
    let byeTeamId: string | null = null;

    for (let i = 0; i < half; i++) {
      const a = rotating[i];
      const b = rotating[m - 1 - i];

      if (a === BYE_ID) {
        byeTeamId = b;
        continue;
      }
      if (b === BYE_ID) {
        byeTeamId = a;
        continue;
      }

      // Berger-style home/away alternation:
      // Anchor pairing (i === 0) alternates every round; inner pairings alternate by index.
      const flip = i === 0 ? r % 2 === 1 : i % 2 === 1;
      pairings.push(flip ? { homeId: b, awayId: a } : { homeId: a, awayId: b });
    }

    rounds.push({ pairings, byeTeamId });

    // Circle rotation: keep index 0 fixed, rotate last element to index 1.
    const last = rotating.pop()!;
    rotating.splice(1, 0, last);
  }

  // Deterministic home/away balancing pass so single-leg imbalance never exceeds 1.
  const homeCount = new Map<string, number>();
  const awayCount = new Map<string, number>();
  for (const t of teams) {
    homeCount.set(t.id, 0);
    awayCount.set(t.id, 0);
  }
  for (const round of rounds) {
    for (const p of round.pairings) {
      homeCount.set(p.homeId, (homeCount.get(p.homeId) ?? 0) + 1);
      awayCount.set(p.awayId, (awayCount.get(p.awayId) ?? 0) + 1);
    }
  }

  const maxIterations = teams.length * teams.length;
  for (let iter = 0; iter < maxIterations; iter++) {
    let improved = false;
    for (const round of rounds) {
      for (const p of round.pairings) {
        const diffH = (homeCount.get(p.homeId) ?? 0) - (awayCount.get(p.homeId) ?? 0);
        const diffA = (homeCount.get(p.awayId) ?? 0) - (awayCount.get(p.awayId) ?? 0);
        if (diffH - diffA >= 3 || (diffH >= 2 && diffA <= 0) || (diffH >= 0 && diffA <= -2)) {
          homeCount.set(p.homeId, (homeCount.get(p.homeId) ?? 0) - 1);
          awayCount.set(p.homeId, (awayCount.get(p.homeId) ?? 0) + 1);
          homeCount.set(p.awayId, (homeCount.get(p.awayId) ?? 0) + 1);
          awayCount.set(p.awayId, (awayCount.get(p.awayId) ?? 0) - 1);
          const tmp = p.homeId;
          p.homeId = p.awayId;
          p.awayId = tmp;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }

  return rounds;
}

export function generateRoundRobinSchedule(
  teams: readonly Team[],
  format: FormatMode,
  scheduling: SchedulingOptions,
): GeneratedSchedule {
  if (teams.length < MIN_TEAMS || teams.length > MAX_TEAMS) {
    throw new RangeError(`Team count must be between ${MIN_TEAMS} and ${MAX_TEAMS}.`);
  }

  const leg1Rounds = buildSingleLegCircleMethod(teams);
  const roundsPerLeg = leg1Rounds.length;
  const hasBye = teams.length % 2 === 1;
  const matchesPerRound = Math.floor(teams.length / 2);

  const canAssignTimes =
    scheduling.enabled &&
    isValidIsoDate(scheduling.startDate) &&
    isValidTime24(scheduling.startTime) &&
    scheduling.courts >= MIN_COURTS &&
    scheduling.matchMinutes >= MIN_MATCH_MINUTES;

  const baseStartMins = canAssignTimes ? parseTimeMinutes(scheduling.startTime) : 0;
  const stepMins = scheduling.matchMinutes + scheduling.breakMinutes;

  const rounds: RoundSchedule[] = [];
  const allMatches: ScheduledMatch[] = [];
  const byes: RoundBye[] = [];

  const homeCounts = new Map<string, number>();
  const awayCounts = new Map<string, number>();
  const byeCounts = new Map<string, number>();
  for (const t of teams) {
    homeCounts.set(t.id, 0);
    awayCounts.set(t.id, 0);
    byeCounts.set(t.id, 0);
  }

  const legs: Array<1 | 2> = format === 'double' ? [1, 2] : [1];

  for (const leg of legs) {
    for (let rIdx = 0; rIdx < roundsPerLeg; rIdx++) {
      const legRound = rIdx + 1;
      const globalRound = (leg - 1) * roundsPerLeg + legRound;
      const source = leg1Rounds[rIdx];
      const roundDate = canAssignTimes
        ? addDaysIso(scheduling.startDate, (globalRound - 1) * scheduling.daysBetweenRounds)
        : null;

      if (source.byeTeamId) {
        byes.push({ round: globalRound, leg, teamId: source.byeTeamId });
        byeCounts.set(source.byeTeamId, (byeCounts.get(source.byeTeamId) ?? 0) + 1);
      }

      const matches: ScheduledMatch[] = source.pairings.map((pair, matchIndex) => {
        const homeId = leg === 1 ? pair.homeId : pair.awayId;
        const awayId = leg === 1 ? pair.awayId : pair.homeId;

        homeCounts.set(homeId, (homeCounts.get(homeId) ?? 0) + 1);
        awayCounts.set(awayId, (awayCounts.get(awayId) ?? 0) + 1);

        let date: string | null = roundDate;
        let startTime: string | null = null;
        let endTime: string | null = null;
        let court: number | null = null;
        let slot: number | null = null;

        if (canAssignTimes && roundDate) {
          slot = Math.floor(matchIndex / scheduling.courts);
          court = (matchIndex % scheduling.courts) + 1;
          const startAbs = baseStartMins + slot * stepMins;
          const endAbs = startAbs + scheduling.matchMinutes;
          const st = formatTimeFromMinutes(startAbs);
          const et = formatTimeFromMinutes(endAbs);
          date = st.dayOffset > 0 ? addDaysIso(roundDate, st.dayOffset) : roundDate;
          startTime = st.time;
          endTime = et.time;
        }

        const match: ScheduledMatch = {
          id: `L${leg}-R${legRound}-M${matchIndex + 1}`,
          leg,
          round: globalRound,
          legRound,
          matchIndex,
          homeId,
          awayId,
          date,
          startTime,
          endTime,
          court,
          slot,
        };
        allMatches.push(match);
        return match;
      });

      rounds.push({
        round: globalRound,
        leg,
        legRound,
        date: roundDate,
        byeTeamId: source.byeTeamId,
        matches,
      });
    }
  }

  let maxHomeAwayImbalance = 0;
  const balance: BalanceSummary[] = teams.map((t) => {
    const homeCount = homeCounts.get(t.id) ?? 0;
    const awayCount = awayCounts.get(t.id) ?? 0;
    const diff = homeCount - awayCount;
    if (Math.abs(diff) > maxHomeAwayImbalance) maxHomeAwayImbalance = Math.abs(diff);
    return {
      teamId: t.id,
      homeCount,
      awayCount,
      byeCount: byeCounts.get(t.id) ?? 0,
      diff,
    };
  });

  return {
    teams: teams.map((t) => ({ ...t })),
    rounds,
    matches: allMatches,
    byes,
    totalRounds: rounds.length,
    roundsPerLeg,
    matchesPerRound,
    totalMatches: allMatches.length,
    hasBye,
    balance,
    maxHomeAwayImbalance,
  };
}

export function buildPresetScores(
  preset: TournamentPreset,
  schedule: GeneratedSchedule,
): ScoreMap {
  const map: ScoreMap = {};
  for (const s of preset.sampleScores) {
    const match = schedule.matches.find(
      (m) => m.round === s.round && m.matchIndex === s.matchIndex,
    );
    if (match) {
      map[match.id] = { home: s.home, away: s.away };
    }
  }
  return map;
}

export function isScoreComplete(score: MatchScore | undefined): score is { home: number; away: number } {
  return (
    score !== undefined &&
    score.home !== null &&
    score.away !== null &&
    Number.isFinite(score.home) &&
    Number.isFinite(score.away) &&
    score.home >= 0 &&
    score.away >= 0 &&
    score.home <= MAX_SCORE &&
    score.away <= MAX_SCORE
  );
}

export function computeStandings(
  schedule: GeneratedSchedule,
  scores: ScoreMap,
  points: PointsConfig,
): StandingRow[] {
  type Accum = {
    teamId: string;
    teamName: string;
    played: number;
    won: number;
    drawn: number;
    lost: number;
    gf: number;
    ga: number;
    points: number;
    byeCount: number;
    form: Array<'W' | 'D' | 'L'>;
  };

  const map = new Map<string, Accum>();
  const byeMap = new Map<string, number>();
  for (const b of schedule.byes) {
    byeMap.set(b.teamId, (byeMap.get(b.teamId) ?? 0) + 1);
  }

  for (const team of schedule.teams) {
    map.set(team.id, {
      teamId: team.id,
      teamName: team.name,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      points: 0,
      byeCount: byeMap.get(team.id) ?? 0,
      form: [],
    });
  }

  const completed: Array<{ match: ScheduledMatch; home: number; away: number }> = [];
  const orderedMatches = [...schedule.matches].sort(
    (a, b) => a.round - b.round || a.matchIndex - b.matchIndex,
  );

  for (const match of orderedMatches) {
    const score = scores[match.id];
    if (!isScoreComplete(score)) continue;
    completed.push({ match, home: score.home, away: score.away });

    const home = map.get(match.homeId);
    const away = map.get(match.awayId);
    if (!home || !away) continue;

    home.played += 1;
    away.played += 1;
    home.gf += score.home;
    home.ga += score.away;
    away.gf += score.away;
    away.ga += score.home;

    if (score.home > score.away) {
      home.won += 1;
      home.points += points.win;
      home.form.push('W');
      away.lost += 1;
      away.points += points.loss;
      away.form.push('L');
    } else if (score.home < score.away) {
      away.won += 1;
      away.points += points.win;
      away.form.push('W');
      home.lost += 1;
      home.points += points.loss;
      home.form.push('L');
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += points.draw;
      away.points += points.draw;
      home.form.push('D');
      away.form.push('D');
    }
  }

  // Group by points to apply head-to-head tiebreaker only among tied teams.
  const rows: Accum[] = [...map.values()].map((r) => ({
    ...r,
    points: Math.round(r.points * 1000) / 1000,
    gf: Math.round(r.gf * 1000) / 1000,
    ga: Math.round(r.ga * 1000) / 1000,
    form: r.form.slice(-5),
  }));

  const pointGroups = new Map<number, Accum[]>();
  for (const row of rows) {
    const list = pointGroups.get(row.points) ?? [];
    list.push(row);
    pointGroups.set(row.points, list);
  }

  const h2hStats = new Map<string, { pts: number; gd: number; gf: number; played: number }>();
  const h2hWonSet = new Set<string>();

  for (const group of pointGroups.values()) {
    if (group.length < 2) continue;
    const ids = new Set(group.map((g) => g.teamId));
    const mini = new Map<string, { pts: number; gd: number; gf: number; played: number }>();
    for (const id of ids) {
      mini.set(id, { pts: 0, gd: 0, gf: 0, played: 0 });
    }
    let anyH2h = false;
    for (const c of completed) {
      if (!ids.has(c.match.homeId) || !ids.has(c.match.awayId)) continue;
      anyH2h = true;
      const mh = mini.get(c.match.homeId)!;
      const ma = mini.get(c.match.awayId)!;
      mh.played += 1;
      ma.played += 1;
      mh.gf += c.home;
      mh.gd += c.home - c.away;
      ma.gf += c.away;
      ma.gd += c.away - c.home;
      if (c.home > c.away) {
        mh.pts += points.win;
        ma.pts += points.loss;
      } else if (c.home < c.away) {
        ma.pts += points.win;
        mh.pts += points.loss;
      } else {
        mh.pts += points.draw;
        ma.pts += points.draw;
      }
    }
    if (!anyH2h) continue;
    for (const [id, st] of mini.entries()) {
      h2hStats.set(id, st);
    }
    const maxPts = Math.max(...[...mini.values()].map((s) => s.pts));
    const minPts = Math.min(...[...mini.values()].map((s) => s.pts));
    if (maxPts > minPts) {
      for (const [id, st] of mini.entries()) {
        if (st.pts === maxPts) h2hWonSet.add(id);
      }
    }
  }

  const compare = (a: Accum, b: Accum): number => {
    if (b.points !== a.points) return b.points - a.points;

    const ha = h2hStats.get(a.teamId);
    const hb = h2hStats.get(b.teamId);
    if (ha && hb) {
      if (hb.pts !== ha.pts) return hb.pts - ha.pts;
      if (hb.gd !== ha.gd) return hb.gd - ha.gd;
      if (hb.gf !== ha.gf) return hb.gf - ha.gf;
    }

    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    if (b.won !== a.won) return b.won - a.won;
    return a.teamName.localeCompare(b.teamName);
  };

  rows.sort(compare);

  const isSameRankKey = (a: Accum, b: Accum): boolean => {
    if (a.points !== b.points) return false;
    const ha = h2hStats.get(a.teamId);
    const hb = h2hStats.get(b.teamId);
    if (ha && hb && (ha.pts !== hb.pts || ha.gd !== hb.gd || ha.gf !== hb.gf)) return false;
    if (a.gf - a.ga !== b.gf - b.ga) return false;
    if (a.gf !== b.gf) return false;
    if (a.won !== b.won) return false;
    return true;
  };

  const standings: StandingRow[] = rows.map((row, idx) => {
    const prev = idx > 0 ? rows[idx - 1] : null;
    const next = idx < rows.length - 1 ? rows[idx + 1] : null;
    const tiedPrev = prev !== null && isSameRankKey(prev, row);
    const tiedNext = next !== null && isSameRankKey(row, next);
    return {
      rank: 0, // filled below
      tied: tiedPrev || tiedNext,
      teamId: row.teamId,
      teamName: row.teamName,
      played: row.played,
      won: row.won,
      drawn: row.drawn,
      lost: row.lost,
      gf: row.gf,
      ga: row.ga,
      gd: Math.round((row.gf - row.ga) * 1000) / 1000,
      points: row.points,
      byeCount: row.byeCount,
      h2hWon: h2hWonSet.has(row.teamId),
      form: row.form,
    };
  });

  for (let i = 0; i < standings.length; i++) {
    if (i > 0 && isSameRankKey(rows[i - 1], rows[i])) {
      standings[i].rank = standings[i - 1].rank;
    } else {
      standings[i].rank = i + 1;
    }
  }

  return standings;
}

export function buildFixtureMatrix(
  schedule: GeneratedSchedule,
  scores: ScoreMap,
): MatrixCell[][] {
  const n = schedule.teams.length;
  const idxMap = new Map<string, number>();
  schedule.teams.forEach((t, i) => idxMap.set(t.id, i));

  const grid: MatrixCell[][] = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c): MatrixCell =>
      r === c ? { kind: 'self' } : { kind: 'empty' },
    ),
  );

  for (const m of schedule.matches) {
    const hi = idxMap.get(m.homeId);
    const ai = idxMap.get(m.awayId);
    if (hi === undefined || ai === undefined) continue;
    const sc = scores[m.id];
    const done = isScoreComplete(sc);

    grid[hi][ai] = {
      kind: 'match',
      role: 'home',
      round: m.round,
      leg: m.leg,
      matchId: m.id,
      homeScore: done ? sc.home : null,
      awayScore: done ? sc.away : null,
      completed: done,
      label: done ? `${sc.home}–${sc.away}` : `R${m.round}`,
    };

    // In single round-robin, mirror into the opposite cell as an away indicator so the whole grid is informative.
    if (grid[ai][hi].kind === 'empty') {
      grid[ai][hi] = {
        kind: 'match',
        role: 'away',
        round: m.round,
        leg: m.leg,
        matchId: m.id,
        homeScore: done ? sc.away : null,
        awayScore: done ? sc.home : null,
        completed: done,
        label: done ? `${sc.away}–${sc.home}` : `@R${m.round}`,
      };
    }
  }

  return grid;
}

export function formatScoreNumber(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return String(Math.round(value * 100) / 100);
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportScheduleCsv(
  schedule: GeneratedSchedule,
  scores: ScoreMap,
  options: SchedulingOptions,
  labels: ExportLabels,
): string {
  const teamNames = new Map(schedule.teams.map((t) => [t.id, t.name]));
  const header = [
    labels.leg,
    labels.round,
    labels.date,
    labels.start,
    labels.end,
    labels.venue,
    labels.home,
    labels.homeScore,
    labels.awayScore,
    labels.away,
    labels.status,
  ];
  const rows: string[] = [header.map(escapeCsvCell).join(',')];

  for (const round of schedule.rounds) {
    for (const m of round.matches) {
      const sc = scores[m.id];
      const done = isScoreComplete(sc);
      const venue = m.court !== null ? `${options.courtPrefix} ${m.court}` : '';
      const values = [
        String(m.leg),
        String(m.round),
        m.date ?? '',
        m.startTime ?? '',
        m.endTime ?? '',
        venue,
        teamNames.get(m.homeId) ?? m.homeId,
        done ? formatScoreNumber(sc.home) : '',
        done ? formatScoreNumber(sc.away) : '',
        teamNames.get(m.awayId) ?? m.awayId,
        done ? labels.statusCompleted : labels.statusScheduled,
      ];
      rows.push(values.map(escapeCsvCell).join(','));
    }
    if (round.byeTeamId) {
      const values = [
        String(round.leg),
        String(round.round),
        round.date ?? '',
        '',
        '',
        '',
        teamNames.get(round.byeTeamId) ?? round.byeTeamId,
        '',
        '',
        labels.byeLabel,
        labels.statusBye,
      ];
      rows.push(values.map(escapeCsvCell).join(','));
    }
  }

  return rows.join('\r\n');
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function toIcsDateTime(isoDate: string, time24: string): string {
  const [y, m, d] = isoDate.split('-');
  const [hh, mm] = time24.split(':');
  return `${y}${m}${d}T${hh}${mm}00`;
}

function foldIcsLine(line: string): string {
  if (line.length <= 75) return line;
  const parts: string[] = [];
  let cursor = 0;
  let first = true;
  while (cursor < line.length) {
    const size = first ? 75 : 74;
    parts.push((first ? '' : ' ') + line.slice(cursor, cursor + size));
    cursor += size;
    first = false;
  }
  return parts.join('\r\n');
}

export function exportScheduleIcs(
  schedule: GeneratedSchedule,
  scores: ScoreMap,
  title: string,
  options: SchedulingOptions,
  labels: ExportLabels,
): string {
  const teamNames = new Map(schedule.teams.map((t) => [t.id, t.name]));
  const dtStamp = '20260101T000000Z';
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RunLumi//Round Robin Schedule Generator//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(title || 'Round-Robin Schedule')}`,
  ];

  for (const m of schedule.matches) {
    if (!m.date || !m.startTime || !m.endTime) continue;
    const homeName = teamNames.get(m.homeId) ?? m.homeId;
    const awayName = teamNames.get(m.awayId) ?? m.awayId;
    const sc = scores[m.id];
    const done = isScoreComplete(sc);

    const startAbs = parseTimeMinutes(m.startTime);
    const endDate =
      startAbs + options.matchMinutes >= 1440 ? addDaysIso(m.date, 1) : m.date;

    const summary = done
      ? `${homeName} ${formatScoreNumber(sc.home)}–${formatScoreNumber(sc.away)} ${awayName}`
      : `${homeName} ${labels.vsLabel} ${awayName}`;

    const descParts = [
      title || 'Round-Robin Schedule',
      `${labels.leg} ${m.leg}, ${labels.round} ${m.round}`,
      done ? labels.statusCompleted : labels.statusScheduled,
    ];

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${m.id}@round-robin.runlumi.app`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART:${toIcsDateTime(m.date, m.startTime)}`);
    lines.push(`DTEND:${toIcsDateTime(endDate, m.endTime)}`);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    if (m.court !== null) {
      lines.push(`LOCATION:${escapeIcsText(`${options.courtPrefix} ${m.court}`)}`);
    }
    lines.push(`DESCRIPTION:${escapeIcsText(descParts.join(' · '))}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.map(foldIcsLine).join('\r\n');
}

export function exportScheduleText(
  schedule: GeneratedSchedule,
  scores: ScoreMap,
  standings: readonly StandingRow[],
  title: string,
  options: SchedulingOptions,
  labels: ExportLabels,
): string {
  const teamNames = new Map(schedule.teams.map((t) => [t.id, t.name]));
  const lines: string[] = [];
  if (title.trim()) {
    lines.push(title.trim());
    lines.push('='.repeat(Math.min(title.trim().length, 60)));
    lines.push('');
  }

  for (const round of schedule.rounds) {
    const headerParts = [`${labels.round} ${round.round}`];
    if (schedule.totalRounds > schedule.roundsPerLeg) {
      headerParts.push(`(${labels.leg} ${round.leg})`);
    }
    if (round.date) headerParts.push(`— ${round.date}`);
    lines.push(headerParts.join(' '));

    for (const m of round.matches) {
      const home = teamNames.get(m.homeId) ?? m.homeId;
      const away = teamNames.get(m.awayId) ?? m.awayId;
      const sc = scores[m.id];
      const done = isScoreComplete(sc);
      const mid = done
        ? `${formatScoreNumber(sc.home)}–${formatScoreNumber(sc.away)}`
        : labels.vsLabel;
      const meta: string[] = [];
      if (m.startTime) meta.push(m.startTime);
      if (m.court !== null) meta.push(`${options.courtPrefix} ${m.court}`);
      const suffix = meta.length > 0 ? `  [${meta.join(' · ')}]` : '';
      lines.push(`  • ${home} ${mid} ${away}${suffix}`);
    }

    if (round.byeTeamId) {
      lines.push(`  • ${labels.byeLabel}: ${teamNames.get(round.byeTeamId) ?? round.byeTeamId}`);
    }
    lines.push('');
  }

  const hasAnyScore = standings.some((r) => r.played > 0);
  if (hasAnyScore) {
    lines.push(labels.standingsHeading);
    lines.push(
      `${labels.colRank}  ${labels.colTeam} | ${labels.colPlayed} ${labels.colWon} ${labels.colDrawn} ${labels.colLost} | ${labels.colGf}:${labels.colGa} (${labels.colGd}) | ${labels.colPts}`,
    );
    for (const row of standings) {
      const gdStr = row.gd > 0 ? `+${formatScoreNumber(row.gd)}` : formatScoreNumber(row.gd);
      lines.push(
        `#${row.rank}  ${row.teamName} | ${row.played} ${row.won} ${row.drawn} ${row.lost} | ${formatScoreNumber(row.gf)}:${formatScoreNumber(row.ga)} (${gdStr}) | ${formatScoreNumber(row.points)}`,
      );
    }
  }

  return lines.join('\n');
}
