export type TournamentFormat = 'single' | 'double';

export type BestOfOption = 1 | 3 | 5 | 7;

export type BracketSection = 'winners' | 'losers' | 'grand-final';

export type MatchStatus = 'pending' | 'ready' | 'completed' | 'bye' | 'double-bye' | 'inactive';

export type SlotSource =
  | { type: 'seed'; seed: number }
  | { type: 'winner'; matchId: string }
  | { type: 'loser'; matchId: string };

export type Team = {
  id: string;
  name: string;
  seed: number;
};

export type MatchResultInput = {
  scoreA: number | null;
  scoreB: number | null;
  winnerSlot: 0 | 1 | null;
};

export type BracketMatchSpec = {
  id: string;
  section: BracketSection;
  round: number;
  roundIndex: number;
  shortLabel: string;
  slotSources: readonly [SlotSource, SlotSource];
  winnerTo: { matchId: string; slot: 0 | 1 } | null;
  loserTo: { matchId: string; slot: 0 | 1 } | null;
  isGrandFinalReset?: boolean;
};

export type ComputedSlot = {
  source: SlotSource;
  teamId: string | null;
  seed: number | null;
  name: string | null;
  isBye: boolean;
  score: number | null;
  isWinner: boolean;
  sourceLabel: string;
};

export type ComputedMatch = BracketMatchSpec & {
  status: MatchStatus;
  slots: readonly [ComputedSlot, ComputedSlot];
  winnerId: string | null;
  loserId: string | null;
};

export type TournamentState = {
  title: string;
  format: TournamentFormat;
  bestOf: BestOfOption;
  teams: Team[];
  results: Record<string, MatchResultInput>;
};

export type UndoHistory = {
  past: TournamentState[];
  present: TournamentState;
};

export type TournamentPresetId = 'esports-8' | 'pingpong-12' | 'streetball-6' | 'grandslam-16';

export type PresetLocalizedText = {
  title: string;
  teams: string[];
};

export type BracketStats = {
  teamCount: number;
  bracketSize: number;
  byeCount: number;
  winnersRounds: number;
  losersRounds: number;
  playableMatches: number;
  completedMatches: number;
  remainingMatches: number;
  progressFraction: number;
  resetTriggered: boolean;
  championId: string | null;
  championName: string | null;
  runnerUpId: string | null;
  runnerUpName: string | null;
  thirdPlaceId: string | null;
  thirdPlaceName: string | null;
};

export type ComputedTournament = {
  bracketSize: number;
  winnersRounds: number;
  losersRounds: number;
  specs: BracketMatchSpec[];
  matches: ComputedMatch[];
  matchMap: Record<string, ComputedMatch>;
  stats: BracketStats;
};

export type SvgMatchNode = {
  id: string;
  section: BracketSection;
  round: number;
  x: number;
  y: number;
  width: number;
  height: number;
  match: ComputedMatch;
};

export type SvgConnector = {
  id: string;
  fromMatchId: string;
  toMatchId: string;
  toSlot: 0 | 1;
  path: string;
  highlighted: boolean;
  dashed: boolean;
};

export type SvgRoundHeader = {
  key: string;
  section: BracketSection;
  round: number;
  x: number;
  y: number;
  width: number;
};

export type SvgSectionLabel = {
  section: BracketSection;
  x: number;
  y: number;
};

export type SvgBracketLayout = {
  width: number;
  height: number;
  nodes: SvgMatchNode[];
  connectors: SvgConnector[];
  roundHeaders: SvgRoundHeader[];
  sectionLabels: SvgSectionLabel[];
};

export type DecodeErrorCode =
  | 'empty'
  | 'too-large'
  | 'invalid-format'
  | 'invalid-json'
  | 'invalid-schema'
  | 'invalid-teams'
  | 'invalid-results';

export type DecodeResult =
  | { ok: true; state: TournamentState }
  | { ok: false; error: DecodeErrorCode };

export type ExportLabels = {
  formatSingle: string;
  formatDouble: string;
  winnersSection: string;
  losersSection: string;
  grandFinalLabel: string;
  grandFinalResetLabel: string;
  roundLabel: (section: BracketSection, round: number, totalWinnersRounds: number) => string;
  byeLabel: string;
  tbdLabel: string;
  championLabel: string;
  runnerUpLabel: string;
  thirdPlaceLabel: string;
  progressLabel: string;
  bestOfPrefix: string;
  resetNeededNote: string;
  noWinnerYet: string;
};

export const MIN_TEAMS = 3;
export const MAX_TEAMS = 32;
export const MAX_SCORE = 999;
export const MAX_TITLE_LENGTH = 80;
export const MAX_TEAM_NAME_LENGTH = 40;
export const MAX_HISTORY = 30;
export const MAX_HASH_LENGTH = 24000;
export const MAX_IMPORT_BYTES = 200000;
export const HASH_PREFIX = 'tb=1.';
export const PRESET_IDS: readonly TournamentPresetId[] = [
  'esports-8',
  'pingpong-12',
  'streetball-6',
  'grandslam-16',
];
export const BEST_OF_OPTIONS: readonly BestOfOption[] = [1, 3, 5, 7];

export const SVG_CARD_W = 198;
export const SVG_CARD_H = 56;
export const SVG_COL_GAP = 40;
export const SVG_ROW_GAP = 16;
export const SVG_PAD_X = 20;
export const SVG_PAD_Y = 20;
export const SVG_HEADER_H = 26;
export const SVG_SECTION_TITLE_H = 24;
export const SVG_SECTION_GAP = 42;

export function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

export function buildSeedOrder(bracketSize: number): number[] {
  let order: number[] = [1, 2];
  let size = 2;
  while (size < bracketSize) {
    size *= 2;
    const next: number[] = [];
    for (const seed of order) {
      next.push(seed, size + 1 - seed);
    }
    order = next;
  }
  return order;
}

function dropTargetIndex(index: number, count: number, dropStage: number): number {
  if (count <= 1) return 0;
  if (dropStage % 2 === 1) {
    return count - 1 - index;
  }
  return (index + Math.floor(count / 2)) % count;
}

export function clampScore(value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const rounded = Math.trunc(value);
  if (rounded < 0) return 0;
  if (rounded > MAX_SCORE) return MAX_SCORE;
  return rounded;
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function generateBracketSpecs(
  teamCount: number,
  format: TournamentFormat,
): { bracketSize: number; winnersRounds: number; losersRounds: number; specs: BracketMatchSpec[] } {
  const safeCount = Math.max(MIN_TEAMS, Math.min(MAX_TEAMS, Math.trunc(teamCount)));
  const bracketSize = nextPowerOfTwo(safeCount);
  const winnersRounds = Math.round(Math.log2(bracketSize));
  const seedOrder = buildSeedOrder(bracketSize);
  const specs: BracketMatchSpec[] = [];
  const specMap: Record<string, BracketMatchSpec> = {};

  const pushSpec = (spec: BracketMatchSpec) => {
    specs.push(spec);
    specMap[spec.id] = spec;
  };

  // Winners / Single elimination rounds
  for (let r = 1; r <= winnersRounds; r++) {
    const count = bracketSize / Math.pow(2, r);
    for (let i = 0; i < count; i++) {
      const id = `W${r}-M${i + 1}`;
      const shortLabel = format === 'single' ? `R${r}.${i + 1}` : `W${r}.${i + 1}`;
      const slotSources: [SlotSource, SlotSource] =
        r === 1
          ? [
              { type: 'seed', seed: seedOrder[i * 2] },
              { type: 'seed', seed: seedOrder[i * 2 + 1] },
            ]
          : [
              { type: 'winner', matchId: `W${r - 1}-M${i * 2 + 1}` },
              { type: 'winner', matchId: `W${r - 1}-M${i * 2 + 2}` },
            ];
      pushSpec({
        id,
        section: 'winners',
        round: r,
        roundIndex: i,
        shortLabel,
        slotSources,
        winnerTo:
          r < winnersRounds
            ? { matchId: `W${r + 1}-M${Math.floor(i / 2) + 1}`, slot: (i % 2) as 0 | 1 }
            : format === 'double'
              ? { matchId: 'GF-1', slot: 0 }
              : null,
        loserTo: null,
      });
    }
  }

  if (format === 'single') {
    return { bracketSize, winnersRounds, losersRounds: 0, specs };
  }

  // Double elimination Losers bracket: 2 * (winnersRounds - 1) rounds
  const losersRounds = 2 * (winnersRounds - 1);

  for (let k = 1; k <= winnersRounds - 1; k++) {
    const count = bracketSize / Math.pow(2, k + 1);

    // Odd losers round: consolidation (2k - 1)
    const oddRound = 2 * k - 1;
    for (let i = 0; i < count; i++) {
      const id = `L${oddRound}-M${i + 1}`;
      let slotSources: [SlotSource, SlotSource];
      if (k === 1) {
        const wA = `W1-M${i * 2 + 1}`;
        const wB = `W1-M${i * 2 + 2}`;
        slotSources = [
          { type: 'loser', matchId: wA },
          { type: 'loser', matchId: wB },
        ];
        specMap[wA].loserTo = { matchId: id, slot: 0 };
        specMap[wB].loserTo = { matchId: id, slot: 1 };
      } else {
        const prevEven = oddRound - 1;
        slotSources = [
          { type: 'winner', matchId: `L${prevEven}-M${i * 2 + 1}` },
          { type: 'winner', matchId: `L${prevEven}-M${i * 2 + 2}` },
        ];
      }
      pushSpec({
        id,
        section: 'losers',
        round: oddRound,
        roundIndex: i,
        shortLabel: `L${oddRound}.${i + 1}`,
        slotSources,
        winnerTo: { matchId: `L${oddRound + 1}-M${i + 1}`, slot: 0 },
        loserTo: null,
      });
    }

    // Even losers round: drop-down from Winners round (k + 1)
    const evenRound = 2 * k;
    const dropFromWinnersRound = k + 1;
    const loserFromWinners = new Map<number, string>();
    for (let wi = 0; wi < count; wi++) {
      const targetIdx = dropTargetIndex(wi, count, k);
      const wId = `W${dropFromWinnersRound}-M${wi + 1}`;
      loserFromWinners.set(targetIdx, wId);
    }

    for (let i = 0; i < count; i++) {
      const id = `L${evenRound}-M${i + 1}`;
      const wId = loserFromWinners.get(i)!;
      specMap[wId].loserTo = { matchId: id, slot: 1 };
      const isLastLosers = evenRound === losersRounds;
      pushSpec({
        id,
        section: 'losers',
        round: evenRound,
        roundIndex: i,
        shortLabel: `L${evenRound}.${i + 1}`,
        slotSources: [
          { type: 'winner', matchId: `L${oddRound}-M${i + 1}` },
          { type: 'loser', matchId: wId },
        ],
        winnerTo: isLastLosers
          ? { matchId: 'GF-1', slot: 1 }
          : { matchId: `L${evenRound + 1}-M${Math.floor(i / 2) + 1}`, slot: (i % 2) as 0 | 1 },
        loserTo: null,
      });
    }
  }

  const finalWinnersId = `W${winnersRounds}-M1`;
  const finalLosersId = `L${losersRounds}-M1`;

  pushSpec({
    id: 'GF-1',
    section: 'grand-final',
    round: 1,
    roundIndex: 0,
    shortLabel: 'GF1',
    slotSources: [
      { type: 'winner', matchId: finalWinnersId },
      { type: 'winner', matchId: finalLosersId },
    ],
    winnerTo: { matchId: 'GF-2', slot: 0 },
    loserTo: { matchId: 'GF-2', slot: 1 },
  });

  pushSpec({
    id: 'GF-2',
    section: 'grand-final',
    round: 2,
    roundIndex: 0,
    shortLabel: 'GF2',
    slotSources: [
      { type: 'winner', matchId: 'GF-1' },
      { type: 'loser', matchId: 'GF-1' },
    ],
    winnerTo: null,
    loserTo: null,
    isGrandFinalReset: true,
  });

  return { bracketSize, winnersRounds, losersRounds, specs };
}

function formatSourceTag(source: SlotSource, specMap: Record<string, BracketMatchSpec>): string {
  if (source.type === 'seed') return `#${source.seed}`;
  const ref = specMap[source.matchId];
  const label = ref ? ref.shortLabel : source.matchId;
  return source.type === 'winner' ? `W(${label})` : `L(${label})`;
}

export function computeTournament(state: TournamentState): ComputedTournament {
  const teamsBySeed = new Map<number, Team>();
  const teamsById = new Map<string, Team>();
  for (let i = 0; i < state.teams.length; i++) {
    const team = { ...state.teams[i], seed: i + 1 };
    teamsBySeed.set(team.seed, team);
    teamsById.set(team.id, team);
  }

  const { bracketSize, winnersRounds, losersRounds, specs } = generateBracketSpecs(
    state.teams.length,
    state.format,
  );
  const specMap: Record<string, BracketMatchSpec> = {};
  for (const s of specs) specMap[s.id] = s;

  const matchMap: Record<string, ComputedMatch> = {};
  const matches: ComputedMatch[] = [];

  const resolveSlotInput = (
    source: SlotSource,
  ): { teamId: string | null; isBye: boolean; seed: number | null; name: string | null } => {
    if (source.type === 'seed') {
      const team = teamsBySeed.get(source.seed);
      if (!team) return { teamId: null, isBye: true, seed: null, name: null };
      return { teamId: team.id, isBye: false, seed: team.seed, name: team.name };
    }
    const prev = matchMap[source.matchId];
    if (!prev) return { teamId: null, isBye: false, seed: null, name: null };
    if (source.type === 'winner') {
      if (prev.status === 'double-bye') return { teamId: null, isBye: true, seed: null, name: null };
      if (prev.winnerId) {
        const team = teamsById.get(prev.winnerId);
        return {
          teamId: prev.winnerId,
          isBye: false,
          seed: team ? team.seed : null,
          name: team ? team.name : null,
        };
      }
      return { teamId: null, isBye: false, seed: null, name: null };
    }
    // loser
    if (prev.status === 'double-bye' || prev.status === 'bye') {
      return { teamId: null, isBye: true, seed: null, name: null };
    }
    if (prev.loserId) {
      const team = teamsById.get(prev.loserId);
      return {
        teamId: prev.loserId,
        isBye: false,
        seed: team ? team.seed : null,
        name: team ? team.name : null,
      };
    }
    return { teamId: null, isBye: false, seed: null, name: null };
  };

  for (const spec of specs) {
    const rawA = resolveSlotInput(spec.slotSources[0]);
    const rawB = resolveSlotInput(spec.slotSources[1]);
    const saved = state.results[spec.id];

    let status: MatchStatus = 'pending';
    let winnerId: string | null = null;
    let loserId: string | null = null;
    let scoreA: number | null = null;
    let scoreB: number | null = null;
    let winnerSlot: 0 | 1 | null = null;

    if (spec.isGrandFinalReset) {
      const gf1 = matchMap['GF-1'];
      const losersChampWonGf1 =
        gf1 &&
        gf1.status === 'completed' &&
        gf1.slots[1].teamId !== null &&
        gf1.winnerId === gf1.slots[1].teamId;

      if (!losersChampWonGf1) {
        status = 'inactive';
      } else if (rawA.teamId && rawB.teamId) {
        if (saved) {
          scoreA = clampScore(saved.scoreA);
          scoreB = clampScore(saved.scoreB);
          if (saved.winnerSlot === 0 || saved.winnerSlot === 1) {
            winnerSlot = saved.winnerSlot;
          } else if (scoreA !== null && scoreB !== null && scoreA !== scoreB) {
            winnerSlot = scoreA > scoreB ? 0 : 1;
          }
        }
        if (winnerSlot === 0 || winnerSlot === 1) {
          status = 'completed';
          winnerId = winnerSlot === 0 ? rawA.teamId : rawB.teamId;
          loserId = winnerSlot === 0 ? rawB.teamId : rawA.teamId;
        } else {
          status = 'ready';
        }
      }
    } else if (rawA.isBye && rawB.isBye) {
      status = 'double-bye';
    } else if (rawA.isBye && rawB.teamId) {
      status = 'bye';
      winnerId = rawB.teamId;
      winnerSlot = 1;
    } else if (rawB.isBye && rawA.teamId) {
      status = 'bye';
      winnerId = rawA.teamId;
      winnerSlot = 0;
    } else if (rawA.teamId && rawB.teamId) {
      if (saved) {
        scoreA = clampScore(saved.scoreA);
        scoreB = clampScore(saved.scoreB);
        if (saved.winnerSlot === 0 || saved.winnerSlot === 1) {
          winnerSlot = saved.winnerSlot;
        } else if (scoreA !== null && scoreB !== null && scoreA !== scoreB) {
          winnerSlot = scoreA > scoreB ? 0 : 1;
        }
      }
      if (winnerSlot === 0 || winnerSlot === 1) {
        status = 'completed';
        winnerId = winnerSlot === 0 ? rawA.teamId : rawB.teamId;
        loserId = winnerSlot === 0 ? rawB.teamId : rawA.teamId;
      } else {
        status = 'ready';
      }
    } else {
      status = 'pending';
    }

    const computed: ComputedMatch = {
      ...spec,
      status,
      slots: [
        {
          source: spec.slotSources[0],
          teamId: rawA.teamId,
          seed: rawA.seed,
          name: rawA.name,
          isBye: rawA.isBye,
          score: status === 'ready' || status === 'completed' ? scoreA : null,
          isWinner: winnerId !== null && rawA.teamId === winnerId,
          sourceLabel: formatSourceTag(spec.slotSources[0], specMap),
        },
        {
          source: spec.slotSources[1],
          teamId: rawB.teamId,
          seed: rawB.seed,
          name: rawB.name,
          isBye: rawB.isBye,
          score: status === 'ready' || status === 'completed' ? scoreB : null,
          isWinner: winnerId !== null && rawB.teamId === winnerId,
          sourceLabel: formatSourceTag(spec.slotSources[1], specMap),
        },
      ],
      winnerId,
      loserId,
    };

    matchMap[spec.id] = computed;
    matches.push(computed);
  }

  let playableMatches = 0;
  let completedMatches = 0;
  let byeCount = 0;

  for (const m of matches) {
    if (m.section === 'winners' && m.round === 1 && m.status === 'bye') {
      byeCount += 1;
    }
    if (m.status === 'pending' || m.status === 'ready' || m.status === 'completed') {
      playableMatches += 1;
    }
    if (m.status === 'completed') {
      completedMatches += 1;
    }
  }

  // Determine podium
  let championId: string | null = null;
  let runnerUpId: string | null = null;
  let thirdPlaceId: string | null = null;
  let resetTriggered = false;

  if (state.format === 'single') {
    const finalMatch = matchMap[`W${winnersRounds}-M1`];
    if (finalMatch && finalMatch.status === 'completed') {
      championId = finalMatch.winnerId;
      runnerUpId = finalMatch.loserId;
    }
  } else {
    const gf1 = matchMap['GF-1'];
    const gf2 = matchMap['GF-2'];
    const finalLosers = matchMap[`L${losersRounds}-M1`];
    if (finalLosers && finalLosers.status === 'completed') {
      thirdPlaceId = finalLosers.loserId;
    }
    if (gf1 && gf1.status === 'completed') {
      if (gf2 && gf2.status !== 'inactive') {
        resetTriggered = true;
        if (gf2.status === 'completed') {
          championId = gf2.winnerId;
          runnerUpId = gf2.loserId;
        }
      } else {
        championId = gf1.winnerId;
        runnerUpId = gf1.loserId;
      }
    }
  }

  const getName = (id: string | null): string | null => {
    if (!id) return null;
    const t = teamsById.get(id);
    return t ? t.name : null;
  };

  const remainingMatches = Math.max(0, playableMatches - completedMatches);
  const progressFraction = playableMatches > 0 ? completedMatches / playableMatches : 0;

  return {
    bracketSize,
    winnersRounds,
    losersRounds,
    specs,
    matches,
    matchMap,
    stats: {
      teamCount: state.teams.length,
      bracketSize,
      byeCount,
      winnersRounds,
      losersRounds,
      playableMatches,
      completedMatches,
      remainingMatches,
      progressFraction,
      resetTriggered,
      championId,
      championName: getName(championId),
      runnerUpId,
      runnerUpName: getName(runnerUpId),
      thirdPlaceId,
      thirdPlaceName: getName(thirdPlaceId),
    },
  };
}

/**
 * Clears any downstream match results that are no longer valid after an earlier match edit.
 */
export function pruneInvalidResults(state: TournamentState): TournamentState {
  const computed = computeTournament(state);
  const nextResults: Record<string, MatchResultInput> = {};
  for (const [matchId, input] of Object.entries(state.results)) {
    const match = computed.matchMap[matchId];
    if (match && match.status === 'completed') {
      nextResults[matchId] = input;
    }
  }
  return { ...state, results: nextResults };
}

function collectDownstreamMatchIds(
  specs: BracketMatchSpec[],
  startMatchId: string,
): Set<string> {
  const specMap: Record<string, BracketMatchSpec> = {};
  for (const s of specs) specMap[s.id] = s;
  const visited = new Set<string>();
  const queue: string[] = [];
  const start = specMap[startMatchId];
  if (!start) return visited;
  if (start.winnerTo) queue.push(start.winnerTo.matchId);
  if (start.loserTo) queue.push(start.loserTo.matchId);

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const spec = specMap[id];
    if (!spec) continue;
    if (spec.winnerTo) queue.push(spec.winnerTo.matchId);
    if (spec.loserTo) queue.push(spec.loserTo.matchId);
  }
  return visited;
}

export function setMatchResult(
  state: TournamentState,
  matchId: string,
  scoreA: number | null,
  scoreB: number | null,
  explicitWinnerSlot: 0 | 1 | null,
): { ok: true; state: TournamentState } | { ok: false; error: 'tie' | 'not-ready' } {
  const computed = computeTournament(state);
  const match = computed.matchMap[matchId];
  if (!match || (match.status !== 'ready' && match.status !== 'completed')) {
    return { ok: false, error: 'not-ready' };
  }

  const sA = clampScore(scoreA);
  const sB = clampScore(scoreB);
  let winnerSlot: 0 | 1 | null = explicitWinnerSlot;

  if (winnerSlot === null) {
    if (sA !== null && sB !== null) {
      if (sA === sB) return { ok: false, error: 'tie' };
      winnerSlot = sA > sB ? 0 : 1;
    } else {
      return { ok: false, error: 'tie' };
    }
  }

  const prevWinnerId = match.winnerId;
  const newWinnerId = winnerSlot === 0 ? match.slots[0].teamId : match.slots[1].teamId;
  const outcomeChanged = prevWinnerId !== null && prevWinnerId !== newWinnerId;

  const nextResults: Record<string, MatchResultInput> = {
    ...state.results,
    [matchId]: { scoreA: sA, scoreB: sB, winnerSlot },
  };

  if (outcomeChanged) {
    const downstream = collectDownstreamMatchIds(computed.specs, matchId);
    for (const depId of downstream) {
      delete nextResults[depId];
    }
  }

  return { ok: true, state: pruneInvalidResults({ ...state, results: nextResults }) };
}

export function clearMatchResult(state: TournamentState, matchId: string): TournamentState {
  if (!(matchId in state.results)) return state;
  const computed = computeTournament(state);
  const nextResults = { ...state.results };
  delete nextResults[matchId];
  const downstream = collectDownstreamMatchIds(computed.specs, matchId);
  for (const depId of downstream) {
    delete nextResults[depId];
  }
  return pruneInvalidResults({ ...state, results: nextResults });
}

export function clearAllResults(state: TournamentState): TournamentState {
  return { ...state, results: {} };
}

export function reseedTeams(teams: Team[]): Team[] {
  return teams.map((team, idx) => ({
    ...team,
    seed: idx + 1,
  }));
}

export function moveTeam(state: TournamentState, index: number, delta: -1 | 1): TournamentState {
  const target = index + delta;
  if (index < 0 || index >= state.teams.length || target < 0 || target >= state.teams.length) {
    return state;
  }
  const next = state.teams.slice();
  const temp = next[index];
  next[index] = next[target];
  next[target] = temp;
  return { ...state, teams: reseedTeams(next), results: {} };
}

export function shuffleTeams(state: TournamentState, rng: () => number = Math.random): TournamentState {
  const next = state.teams.slice();
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const temp = next[i];
    next[i] = next[j];
    next[j] = temp;
  }
  return { ...state, teams: reseedTeams(next), results: {} };
}

export function addTeam(state: TournamentState, name: string): TournamentState {
  if (state.teams.length >= MAX_TEAMS) return state;
  const clean = sanitizeText(name, MAX_TEAM_NAME_LENGTH);
  const existingIds = new Set(state.teams.map((t) => t.id));
  let counter = state.teams.length + 1;
  while (existingIds.has(`t${counter}`)) counter += 1;
  const nextTeams = reseedTeams([
    ...state.teams,
    { id: `t${counter}`, name: clean || `Team ${counter}`, seed: state.teams.length + 1 },
  ]);
  return { ...state, teams: nextTeams, results: {} };
}

export function removeTeam(state: TournamentState, teamId: string): TournamentState {
  if (state.teams.length <= MIN_TEAMS) return state;
  const nextTeams = reseedTeams(state.teams.filter((t) => t.id !== teamId));
  return { ...state, teams: nextTeams, results: {} };
}

export function renameTeam(state: TournamentState, teamId: string, name: string): TournamentState {
  const nextTeams = state.teams.map((t) =>
    t.id === teamId ? { ...t, name: name.slice(0, MAX_TEAM_NAME_LENGTH) } : t,
  );
  return { ...state, teams: nextTeams };
}

export function setFormat(state: TournamentState, format: TournamentFormat): TournamentState {
  if (state.format === format) return state;
  return { ...state, format, results: {} };
}

export function setBestOf(state: TournamentState, bestOf: BestOfOption): TournamentState {
  return { ...state, bestOf };
}

export function setTitle(state: TournamentState, title: string): TournamentState {
  return { ...state, title: title.slice(0, MAX_TITLE_LENGTH) };
}

export function createHistory(initial: TournamentState): UndoHistory {
  return { past: [], present: initial };
}

export function commitHistory(history: UndoHistory, next: TournamentState): UndoHistory {
  const nextPast = [...history.past, history.present];
  if (nextPast.length > MAX_HISTORY) {
    nextPast.splice(0, nextPast.length - MAX_HISTORY);
  }
  return { past: nextPast, present: next };
}

export function undoHistory(history: UndoHistory): UndoHistory {
  if (history.past.length === 0) return history;
  const prev = history.past[history.past.length - 1];
  return { past: history.past.slice(0, -1), present: prev };
}

export function createPresetState(
  presetId: TournamentPresetId,
  localized: PresetLocalizedText,
): TournamentState {
  const makeTeams = (names: string[]): Team[] =>
    names.map((name, i) => ({
      id: `t${i + 1}`,
      name: sanitizeText(name, MAX_TEAM_NAME_LENGTH),
      seed: i + 1,
    }));

  if (presetId === 'esports-8') {
    const teams = makeTeams(localized.teams.slice(0, 8));
    return {
      title: sanitizeText(localized.title, MAX_TITLE_LENGTH),
      format: 'double',
      bestOf: 3,
      teams,
      results: {
        'W1-M1': { scoreA: 2, scoreB: 0, winnerSlot: 0 }, // #1 beats #8
        'W1-M2': { scoreA: 1, scoreB: 2, winnerSlot: 1 }, // #5 upsets #4
        'W1-M3': { scoreA: 2, scoreB: 1, winnerSlot: 0 }, // #2 beats #7
        'W1-M4': { scoreA: 2, scoreB: 0, winnerSlot: 0 }, // #3 beats #6
      },
    };
  }

  if (presetId === 'pingpong-12') {
    return {
      title: sanitizeText(localized.title, MAX_TITLE_LENGTH),
      format: 'single',
      bestOf: 5,
      teams: makeTeams(localized.teams.slice(0, 12)),
      results: {},
    };
  }

  if (presetId === 'streetball-6') {
    return {
      title: sanitizeText(localized.title, MAX_TITLE_LENGTH),
      format: 'double',
      bestOf: 1,
      teams: makeTeams(localized.teams.slice(0, 6)),
      results: {},
    };
  }

  return {
    title: sanitizeText(localized.title, MAX_TITLE_LENGTH),
    format: 'single',
    bestOf: 3,
    teams: makeTeams(localized.teams.slice(0, 16)),
    results: {},
  };
}

// --- Compact UTF-8-safe URL Hash Codec ---

type EncodedPayloadV1 = {
  v: 1;
  t: string;
  f: 's' | 'd';
  b: BestOfOption;
  p: string[];
  r: Record<string, [number | null, number | null, 0 | 1 | null]>;
};

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function encodeStateToHash(state: TournamentState): string {
  const compactResults: Record<string, [number | null, number | null, 0 | 1 | null]> = {};
  for (const [id, res] of Object.entries(state.results)) {
    compactResults[id] = [clampScore(res.scoreA), clampScore(res.scoreB), res.winnerSlot];
  }
  const payload: EncodedPayloadV1 = {
    v: 1,
    t: state.title.slice(0, MAX_TITLE_LENGTH),
    f: state.format === 'double' ? 'd' : 's',
    b: state.bestOf,
    p: state.teams.map((t) => t.name.slice(0, MAX_TEAM_NAME_LENGTH)),
    r: compactResults,
  };
  return HASH_PREFIX + toBase64Url(JSON.stringify(payload));
}

function isValidBestOf(val: unknown): val is BestOfOption {
  return val === 1 || val === 3 || val === 5 || val === 7;
}

export function decodeStateFromHash(rawHash: string): DecodeResult {
  const trimmed = rawHash.trim().replace(/^#/, '');
  if (!trimmed) return { ok: false, error: 'empty' };
  if (trimmed.length > MAX_HASH_LENGTH) return { ok: false, error: 'too-large' };
  if (!trimmed.startsWith(HASH_PREFIX)) return { ok: false, error: 'invalid-format' };

  let jsonText: string;
  try {
    jsonText = fromBase64Url(trimmed.slice(HASH_PREFIX.length));
  } catch {
    return { ok: false, error: 'invalid-format' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'invalid-json' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'invalid-schema' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.v !== 1 || typeof obj.t !== 'string' || (obj.f !== 's' && obj.f !== 'd')) {
    return { ok: false, error: 'invalid-schema' };
  }
  if (!isValidBestOf(obj.b)) {
    return { ok: false, error: 'invalid-schema' };
  }
  if (!Array.isArray(obj.p) || obj.p.length < MIN_TEAMS || obj.p.length > MAX_TEAMS) {
    return { ok: false, error: 'invalid-teams' };
  }

  const teams: Team[] = [];
  for (let i = 0; i < obj.p.length; i++) {
    const rawName = obj.p[i];
    if (typeof rawName !== 'string') return { ok: false, error: 'invalid-teams' };
    teams.push({
      id: `t${i + 1}`,
      name: sanitizeText(rawName, MAX_TEAM_NAME_LENGTH) || `Team ${i + 1}`,
      seed: i + 1,
    });
  }

  const format: TournamentFormat = obj.f === 'd' ? 'double' : 'single';
  const { specs } = generateBracketSpecs(teams.length, format);
  const validMatchIds = new Set(specs.map((s) => s.id));
  const results: Record<string, MatchResultInput> = {};

  if (obj.r !== undefined) {
    if (!obj.r || typeof obj.r !== 'object' || Array.isArray(obj.r)) {
      return { ok: false, error: 'invalid-results' };
    }
    for (const [matchId, val] of Object.entries(obj.r as Record<string, unknown>)) {
      if (!validMatchIds.has(matchId)) continue;
      if (!Array.isArray(val) || val.length !== 3) return { ok: false, error: 'invalid-results' };
      const [rawA, rawB, rawW] = val;
      if (rawA !== null && (typeof rawA !== 'number' || !Number.isFinite(rawA) || rawA < 0 || rawA > MAX_SCORE)) {
        return { ok: false, error: 'invalid-results' };
      }
      if (rawB !== null && (typeof rawB !== 'number' || !Number.isFinite(rawB) || rawB < 0 || rawB > MAX_SCORE)) {
        return { ok: false, error: 'invalid-results' };
      }
      if (rawW !== null && rawW !== 0 && rawW !== 1) {
        return { ok: false, error: 'invalid-results' };
      }
      results[matchId] = {
        scoreA: rawA === null ? null : Math.trunc(rawA),
        scoreB: rawB === null ? null : Math.trunc(rawB),
        winnerSlot: rawW,
      };
    }
  }

  const state = pruneInvalidResults({
    title: sanitizeText(obj.t, MAX_TITLE_LENGTH),
    format,
    bestOf: obj.b,
    teams,
    results,
  });

  return { ok: true, state };
}

// --- Portable JSON Import/Export ---

export function exportTournamentJson(state: TournamentState): string {
  const payload = {
    schema: 'runlumi-tournament-bracket-v1',
    title: state.title,
    format: state.format,
    bestOf: state.bestOf,
    teams: state.teams.map((t, i) => ({ seed: i + 1, name: t.name })),
    results: state.results,
  };
  return JSON.stringify(payload, null, 2);
}

export function importTournamentJson(raw: string): DecodeResult {
  if (!raw.trim()) return { ok: false, error: 'empty' };
  if (raw.length > MAX_IMPORT_BYTES) return { ok: false, error: 'too-large' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'invalid-json' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'invalid-schema' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.schema !== 'runlumi-tournament-bracket-v1') return { ok: false, error: 'invalid-schema' };
  if (typeof obj.title !== 'string') return { ok: false, error: 'invalid-schema' };
  if (obj.format !== 'single' && obj.format !== 'double') return { ok: false, error: 'invalid-schema' };
  if (!isValidBestOf(obj.bestOf)) return { ok: false, error: 'invalid-schema' };
  if (!Array.isArray(obj.teams) || obj.teams.length < MIN_TEAMS || obj.teams.length > MAX_TEAMS) {
    return { ok: false, error: 'invalid-teams' };
  }

  const teams: Team[] = [];
  for (let i = 0; i < obj.teams.length; i++) {
    const entry = obj.teams[i];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return { ok: false, error: 'invalid-teams' };
    }
    const name = (entry as Record<string, unknown>).name;
    if (typeof name !== 'string') return { ok: false, error: 'invalid-teams' };
    teams.push({
      id: `t${i + 1}`,
      name: sanitizeText(name, MAX_TEAM_NAME_LENGTH) || `Team ${i + 1}`,
      seed: i + 1,
    });
  }

  const { specs } = generateBracketSpecs(teams.length, obj.format);
  const validIds = new Set(specs.map((s) => s.id));
  const results: Record<string, MatchResultInput> = {};

  if (obj.results !== undefined) {
    if (!obj.results || typeof obj.results !== 'object' || Array.isArray(obj.results)) {
      return { ok: false, error: 'invalid-results' };
    }
    for (const [matchId, val] of Object.entries(obj.results as Record<string, unknown>)) {
      if (!validIds.has(matchId)) continue;
      if (!val || typeof val !== 'object' || Array.isArray(val)) {
        return { ok: false, error: 'invalid-results' };
      }
      const rObj = val as Record<string, unknown>;
      const sA = rObj.scoreA;
      const sB = rObj.scoreB;
      const wSlot = rObj.winnerSlot;
      if (sA !== null && (typeof sA !== 'number' || !Number.isFinite(sA) || sA < 0 || sA > MAX_SCORE)) {
        return { ok: false, error: 'invalid-results' };
      }
      if (sB !== null && (typeof sB !== 'number' || !Number.isFinite(sB) || sB < 0 || sB > MAX_SCORE)) {
        return { ok: false, error: 'invalid-results' };
      }
      if (wSlot !== null && wSlot !== 0 && wSlot !== 1) {
        return { ok: false, error: 'invalid-results' };
      }
      results[matchId] = {
        scoreA: sA === null ? null : Math.trunc(sA),
        scoreB: sB === null ? null : Math.trunc(sB),
        winnerSlot: wSlot,
      };
    }
  }

  return {
    ok: true,
    state: pruneInvalidResults({
      title: sanitizeText(obj.title, MAX_TITLE_LENGTH),
      format: obj.format,
      bestOf: obj.bestOf,
      teams,
      results,
    }),
  };
}

// --- Pure SVG Bracket Layout Calculator ---

function elbowPath(x1: number, y1: number, x2: number, y2: number): string {
  const midX = x1 + (x2 - x1) / 2;
  return `M ${x1} ${y1} H ${midX} V ${y2} H ${x2}`;
}

export function computeSvgLayout(
  computed: ComputedTournament,
  format: TournamentFormat,
): SvgBracketLayout {
  const nodeMap: Record<string, SvgMatchNode> = {};
  const nodes: SvgMatchNode[] = [];
  const roundHeaders: SvgRoundHeader[] = [];
  const sectionLabels: SvgSectionLabel[] = [];
  const connectors: SvgConnector[] = [];

  const stepX = SVG_CARD_W + SVG_COL_GAP;
  const pitchY = SVG_CARD_H + SVG_ROW_GAP;

  const winnersMatchesByRound = new Map<number, ComputedMatch[]>();
  const losersMatchesByRound = new Map<number, ComputedMatch[]>();
  let gf1: ComputedMatch | undefined;
  let gf2: ComputedMatch | undefined;

  for (const m of computed.matches) {
    if (m.section === 'winners') {
      const list = winnersMatchesByRound.get(m.round) ?? [];
      list.push(m);
      winnersMatchesByRound.set(m.round, list);
    } else if (m.section === 'losers') {
      const list = losersMatchesByRound.get(m.round) ?? [];
      list.push(m);
      losersMatchesByRound.set(m.round, list);
    } else if (m.id === 'GF-1') {
      gf1 = m;
    } else if (m.id === 'GF-2') {
      gf2 = m;
    }
  }

  // Winners section
  const winnersSectionTop = SVG_PAD_Y;
  const winnersHeaderY = winnersSectionTop + (format === 'double' ? SVG_SECTION_TITLE_H : 0);
  const winnersGridTop = winnersHeaderY + SVG_HEADER_H;

  if (format === 'double') {
    sectionLabels.push({
      section: 'winners',
      x: SVG_PAD_X,
      y: winnersSectionTop + 14,
    });
  }

  let winnersMaxBottom = winnersGridTop;
  for (let r = 1; r <= computed.winnersRounds; r++) {
    const colX = SVG_PAD_X + (r - 1) * stepX;
    roundHeaders.push({
      key: `W-${r}`,
      section: 'winners',
      round: r,
      x: colX,
      y: winnersHeaderY + 14,
      width: SVG_CARD_W,
    });

    const roundMatches = winnersMatchesByRound.get(r) ?? [];
    for (let i = 0; i < roundMatches.length; i++) {
      const m = roundMatches[i];
      let y: number;
      if (r === 1) {
        y = winnersGridTop + i * pitchY;
      } else {
        const f0 = nodeMap[`W${r - 1}-M${i * 2 + 1}`];
        const f1 = nodeMap[`W${r - 1}-M${i * 2 + 2}`];
        y = (f0.y + f1.y) / 2;
      }
      const node: SvgMatchNode = {
        id: m.id,
        section: 'winners',
        round: r,
        x: colX,
        y,
        width: SVG_CARD_W,
        height: SVG_CARD_H,
        match: m,
      };
      nodeMap[m.id] = node;
      nodes.push(node);
      if (y + SVG_CARD_H > winnersMaxBottom) {
        winnersMaxBottom = y + SVG_CARD_H;
      }
    }
  }

  let maxCols = computed.winnersRounds;
  let totalBottom = winnersMaxBottom;

  // Losers section (double elimination)
  if (format === 'double' && computed.losersRounds > 0) {
    const losersSectionTop = winnersMaxBottom + SVG_SECTION_GAP;
    const losersHeaderY = losersSectionTop + SVG_SECTION_TITLE_H;
    const losersGridTop = losersHeaderY + SVG_HEADER_H;

    sectionLabels.push({
      section: 'losers',
      x: SVG_PAD_X,
      y: losersSectionTop + 14,
    });

    let losersMaxBottom = losersGridTop;
    for (let r = 1; r <= computed.losersRounds; r++) {
      const colX = SVG_PAD_X + (r - 1) * stepX;
      roundHeaders.push({
        key: `L-${r}`,
        section: 'losers',
        round: r,
        x: colX,
        y: losersHeaderY + 14,
        width: SVG_CARD_W,
      });

      const roundMatches = losersMatchesByRound.get(r) ?? [];
      for (let i = 0; i < roundMatches.length; i++) {
        const m = roundMatches[i];
        let y: number;
        if (r === 1) {
          y = losersGridTop + i * pitchY;
        } else if (r % 2 === 0) {
          // Drop-down round aligns horizontally with preceding odd round
          const prevNode = nodeMap[`L${r - 1}-M${i + 1}`];
          y = prevNode.y;
        } else {
          // Consolidation round centers between two preceding even-round matches
          const f0 = nodeMap[`L${r - 1}-M${i * 2 + 1}`];
          const f1 = nodeMap[`L${r - 1}-M${i * 2 + 2}`];
          y = (f0.y + f1.y) / 2;
        }
        const node: SvgMatchNode = {
          id: m.id,
          section: 'losers',
          round: r,
          x: colX,
          y,
          width: SVG_CARD_W,
          height: SVG_CARD_H,
          match: m,
        };
        nodeMap[m.id] = node;
        nodes.push(node);
        if (y + SVG_CARD_H > losersMaxBottom) {
          losersMaxBottom = y + SVG_CARD_H;
        }
      }
    }

    if (computed.losersRounds > maxCols) maxCols = computed.losersRounds;
    totalBottom = losersMaxBottom;

    // Grand Final & optional Reset
    if (gf1) {
      const gfColX = SVG_PAD_X + maxCols * stepX;
      const wFinalNode = nodeMap[`W${computed.winnersRounds}-M1`];
      const lFinalNode = nodeMap[`L${computed.losersRounds}-M1`];
      const gfY = (wFinalNode.y + lFinalNode.y) / 2;

      roundHeaders.push({
        key: 'GF-1',
        section: 'grand-final',
        round: 1,
        x: gfColX,
        y: winnersHeaderY + 14,
        width: SVG_CARD_W,
      });

      const gf1Node: SvgMatchNode = {
        id: gf1.id,
        section: 'grand-final',
        round: 1,
        x: gfColX,
        y: gfY,
        width: SVG_CARD_W,
        height: SVG_CARD_H,
        match: gf1,
      };
      nodeMap[gf1.id] = gf1Node;
      nodes.push(gf1Node);
      maxCols += 1;

      if (gf2) {
        const gf2ColX = SVG_PAD_X + maxCols * stepX;
        roundHeaders.push({
          key: 'GF-2',
          section: 'grand-final',
          round: 2,
          x: gf2ColX,
          y: winnersHeaderY + 14,
          width: SVG_CARD_W,
        });
        const gf2Node: SvgMatchNode = {
          id: gf2.id,
          section: 'grand-final',
          round: 2,
          x: gf2ColX,
          y: gfY,
          width: SVG_CARD_W,
          height: SVG_CARD_H,
          match: gf2,
        };
        nodeMap[gf2.id] = gf2Node;
        nodes.push(gf2Node);
        maxCols += 1;
      }
    }
  }

  // Connectors (clean intra-section + finals)
  for (const node of nodes) {
    const m = node.match;
    if (!m.winnerTo) continue;
    const target = nodeMap[m.winnerTo.matchId];
    if (!target) continue;

    // For grand final reset, draw dashed connector if inactive
    const isResetEdge = Boolean(target.match.isGrandFinalReset);
    const x1 = node.x + node.width;
    const y1 = node.y + node.height / 2;
    const x2 = target.x;
    const slotCenterY = target.y + (m.winnerTo.slot === 0 ? 15 : 41);

    // Winners final to GF1 routes straight into top slot; losers final into bottom slot
    connectors.push({
      id: `${node.id}->${target.id}:${m.winnerTo.slot}`,
      fromMatchId: node.id,
      toMatchId: target.id,
      toSlot: m.winnerTo.slot,
      path: elbowPath(x1, y1, x2, isResetEdge ? target.y + target.height / 2 : slotCenterY),
      highlighted: m.winnerId !== null,
      dashed: isResetEdge && target.match.status === 'inactive',
    });
  }

  const width = SVG_PAD_X * 2 + maxCols * SVG_CARD_W + Math.max(0, maxCols - 1) * SVG_COL_GAP;
  const height = totalBottom + SVG_PAD_Y;

  return { width, height, nodes, connectors, roundHeaders, sectionLabels };
}

// --- Plain Text Summary & Standalone Printable SVG ---

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function formatSlotDisplay(
  slot: ComputedSlot,
  byeLabel: string,
  tbdLabel: string,
): string {
  if (slot.isBye) return byeLabel;
  if (slot.name) return slot.seed !== null ? `#${slot.seed} ${slot.name}` : slot.name;
  return slot.sourceLabel || tbdLabel;
}

export function formatBracketSummary(
  state: TournamentState,
  computed: ComputedTournament,
  labels: ExportLabels,
): string {
  const lines: string[] = [];
  const formatLabel = state.format === 'double' ? labels.formatDouble : labels.formatSingle;
  lines.push(`${state.title || formatLabel} (${formatLabel} · ${labels.bestOfPrefix}${state.bestOf})`);
  lines.push(
    `${labels.progressLabel}: ${computed.stats.completedMatches}/${computed.stats.playableMatches}`,
  );
  lines.push(
    `${labels.championLabel}: ${computed.stats.championName ?? labels.noWinnerYet}`,
  );
  if (computed.stats.runnerUpName) {
    lines.push(`${labels.runnerUpLabel}: ${computed.stats.runnerUpName}`);
  }
  if (computed.stats.thirdPlaceName) {
    lines.push(`${labels.thirdPlaceLabel}: ${computed.stats.thirdPlaceName}`);
  }
  lines.push('');

  const sections: BracketSection[] =
    state.format === 'double' ? ['winners', 'losers', 'grand-final'] : ['winners'];

  for (const section of sections) {
    const sectionMatches = computed.matches.filter(
      (m) => m.section === section && m.status !== 'double-bye' && m.status !== 'inactive',
    );
    if (sectionMatches.length === 0) continue;

    if (state.format === 'double') {
      const heading =
        section === 'winners'
          ? labels.winnersSection
          : section === 'losers'
            ? labels.losersSection
            : labels.grandFinalLabel;
      lines.push(`=== ${heading} ===`);
    }

    const rounds = Array.from(new Set(sectionMatches.map((m) => m.round))).sort((a, b) => a - b);
    for (const r of rounds) {
      lines.push(labels.roundLabel(section, r, computed.winnersRounds));
      const inRound = sectionMatches.filter((m) => m.round === r);
      for (const m of inRound) {
        const a = formatSlotDisplay(m.slots[0], labels.byeLabel, labels.tbdLabel);
        const b = formatSlotDisplay(m.slots[1], labels.byeLabel, labels.tbdLabel);
        const sA = m.slots[0].score !== null ? String(m.slots[0].score) : '-';
        const sB = m.slots[1].score !== null ? String(m.slots[1].score) : '-';
        const markerA = m.slots[0].isWinner ? '*' : '';
        const markerB = m.slots[1].isWinner ? '*' : '';
        if (m.status === 'bye') {
          lines.push(`  [${m.shortLabel}] ${a} vs ${b} (${labels.byeLabel})`);
        } else if (m.status === 'completed') {
          lines.push(`  [${m.shortLabel}] ${a}${markerA} ${sA} - ${sB} ${b}${markerB}`);
        } else {
          lines.push(`  [${m.shortLabel}] ${a} vs ${b}`);
        }
      }
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}

export function buildStandaloneSvg(
  state: TournamentState,
  computed: ComputedTournament,
  labels: ExportLabels,
): string {
  const layout = computeSvgLayout(computed, state.format);
  const titleText = escapeXml(state.title || labels.formatSingle);
  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.width} ${layout.height + 36}" width="${layout.width}" height="${layout.height + 36}" font-family="system-ui, -apple-system, sans-serif">`,
  );
  parts.push(`<title>${titleText}</title>`);
  parts.push(`<rect x="0" y="0" width="${layout.width}" height="${layout.height + 36}" fill="#ffffff" />`);
  parts.push(
    `<text x="${SVG_PAD_X}" y="26" font-size="16" font-weight="700" fill="#111827">${titleText} · ${escapeXml(state.format === 'double' ? labels.formatDouble : labels.formatSingle)} (${escapeXml(labels.bestOfPrefix)}${state.bestOf})</text>`,
  );
  parts.push(`<g transform="translate(0, 36)">`);

  for (const s of layout.sectionLabels) {
    const label = s.section === 'winners' ? labels.winnersSection : labels.losersSection;
    parts.push(
      `<text x="${s.x}" y="${s.y}" font-size="13" font-weight="700" fill="#1d4ed8">${escapeXml(label)}</text>`,
    );
  }

  for (const h of layout.roundHeaders) {
    const label = labels.roundLabel(h.section, h.round, computed.winnersRounds);
    parts.push(
      `<text x="${h.x + h.width / 2}" y="${h.y}" text-anchor="middle" font-size="11" font-weight="600" fill="#4b5563">${escapeXml(label)}</text>`,
    );
  }

  for (const c of layout.connectors) {
    const stroke = c.highlighted ? '#2563eb' : '#9ca3af';
    const dash = c.dashed ? ' stroke-dasharray="4 3"' : '';
    parts.push(
      `<path d="${c.path}" fill="none" stroke="${stroke}" stroke-width="${c.highlighted ? 2 : 1.25}"${dash} />`,
    );
  }

  for (const node of layout.nodes) {
    const m = node.match;
    const isMuted = m.status === 'bye' || m.status === 'double-bye' || m.status === 'inactive';
    const stroke = m.status === 'completed' ? '#2563eb' : '#cbd5e1';
    const fill = isMuted ? '#f8fafc' : '#ffffff';
    const dash = isMuted ? ' stroke-dasharray="4 3"' : '';

    parts.push(
      `<rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="1.25"${dash} />`,
    );
    parts.push(
      `<line x1="${node.x}" y1="${node.y + node.height / 2}" x2="${node.x + node.width}" y2="${node.y + node.height / 2}" stroke="#e2e8f0" stroke-width="1" />`,
    );

    const drawSlot = (slotIdx: 0 | 1) => {
      const slot = m.slots[slotIdx];
      const baseY = node.y + slotIdx * (node.height / 2);
      const labelRaw = m.status === 'inactive'
        ? slotIdx === 0
          ? labels.grandFinalResetLabel
          : labels.resetNeededNote
        : formatSlotDisplay(slot, labels.byeLabel, labels.tbdLabel);
      const label = labelRaw.length > 22 ? labelRaw.slice(0, 21) + '…' : labelRaw;
      if (slot.isWinner) {
        parts.push(
          `<rect x="${node.x + 1}" y="${baseY + 1}" width="${node.width - 2}" height="${node.height / 2 - 2}" rx="4" fill="#eff6ff" />`,
        );
      }
      parts.push(
        `<text x="${node.x + 8}" y="${baseY + 18}" font-size="11" font-weight="${slot.isWinner ? '700' : '500'}" fill="${slot.isBye ? '#94a3b8' : '#111827'}">${escapeXml(label)}</text>`,
      );
      if (slot.score !== null) {
        parts.push(
          `<text x="${node.x + node.width - 10}" y="${baseY + 18}" text-anchor="end" font-size="11" font-weight="${slot.isWinner ? '700' : '600'}" fill="${slot.isWinner ? '#1d4ed8' : '#334155'}">${slot.score}</text>`,
        );
      }
    };

    drawSlot(0);
    drawSlot(1);
  }

  parts.push('</g></svg>');
  return parts.join('');
}
