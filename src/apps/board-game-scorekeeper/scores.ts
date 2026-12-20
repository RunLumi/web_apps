export type WinMode = 'highest' | 'lowest';

export type PresetId = 'classic' | 'hearts' | 'yahtzee' | 'wingspan' | 'rummy' | 'custom';

export type ExportFormat = 'markdown' | 'csv' | 'json';

export type Player = {
  id: string;
  name: string;
  color: string;
};

export type RoundEntry = {
  id: string;
  label: string;
  scores: Record<string, number>;
};

export type GameConfig = {
  title: string;
  presetId: PresetId;
  winMode: WinMode;
  targetEnabled: boolean;
  targetScore: number;
  players: Player[];
  rounds: RoundEntry[];
};

export type UndoState = {
  past: GameConfig[];
  present: GameConfig;
};

export type PlayerStanding = {
  playerId: string;
  name: string;
  color: string;
  total: number;
  rank: number;
  gapToLeader: number;
  isLeader: boolean;
  isTied: boolean;
  hitTarget: boolean;
  roundAverage: number;
  bestRound: number;
  worstRound: number;
  volatility: number;
};

export type CumulativePoint = {
  roundIndex: number;
  roundId: string;
  label: string;
  values: Record<string, number>;
};

export type BiggestRoundStat = {
  playerId: string;
  playerName: string;
  roundId: string;
  roundLabel: string;
  score: number;
};

export type MostVolatileStat = {
  playerId: string;
  playerName: string;
  stdDev: number;
};

export type GameStats = {
  totalRounds: number;
  leaderIds: string[];
  targetHitIds: string[];
  leadChanges: number;
  biggestRound: BiggestRoundStat | null;
  mostVolatile: MostVolatileStat | null;
  spread: number;
  combinedTotal: number;
};

export type PresetLabels = {
  title: string;
  playerNames: string[];
  roundPrefix: string;
  yahtzeeLabels: string[];
  wingspanLabels: string[];
};

export type ExportLabels = {
  roundColumn: string;
  totalColumn: string;
  rankColumn: string;
  playerColumn: string;
  gapColumn: string;
  averageColumn: string;
  winModeLabel: string;
  winModeHighest: string;
  winModeLowest: string;
  targetLabel: string;
  leadChangesLabel: string;
  biggestRoundLabel: string;
  mostVolatileLabel: string;
  spreadLabel: string;
  tieSuffix: string;
  hitTargetMark: string;
};

export type ImportError =
  | 'empty'
  | 'too-large'
  | 'invalid-json'
  | 'invalid-schema'
  | 'invalid-players'
  | 'invalid-rounds'
  | 'invalid-score';

export type ImportResult =
  | { ok: true; game: GameConfig }
  | { ok: false; error: ImportError };

export type ChartPoint = {
  x: number;
  y: number;
  value: number;
  label: string;
  roundId: string;
};

export type ChartSeries = {
  playerId: string;
  name: string;
  color: string;
  points: ChartPoint[];
  polyline: string;
};

export type ChartTick = {
  value: number;
  y: number;
};

export type ChartXLabel = {
  x: number;
  label: string;
  roundIndex: number;
};

export type ChartLayout = {
  width: number;
  height: number;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
  minY: number;
  maxY: number;
  zeroY: number | null;
  ticks: ChartTick[];
  xLabels: ChartXLabel[];
  series: ChartSeries[];
};

export const SCHEMA_FORMAT = 'lumi-board-game-scorekeeper';
export const SCHEMA_VERSION = 1;

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
export const MIN_ROUNDS = 1;
export const MAX_ROUNDS = 50;
export const MAX_NAME_LENGTH = 32;
export const MAX_ROUND_LABEL_LENGTH = 32;
export const MAX_TITLE_LENGTH = 60;
export const MIN_CELL_SCORE = -9999;
export const MAX_CELL_SCORE = 9999;
export const MIN_TARGET_SCORE = -99999;
export const MAX_TARGET_SCORE = 99999;
export const MAX_UNDO_STACK = 40;
export const MAX_IMPORT_BYTES = 200_000;

export const PRESET_IDS: readonly PresetId[] = [
  'classic',
  'hearts',
  'yahtzee',
  'wingspan',
  'rummy',
  'custom',
];

export const PLAYER_COLORS: readonly string[] = [
  '#2563eb',
  '#dc2626',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#4d7c0f',
  '#ea580c',
  '#475569',
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(MIN_CELL_SCORE, Math.min(MAX_CELL_SCORE, Math.trunc(value)));
}

export function clampTarget(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(MIN_TARGET_SCORE, Math.min(MAX_TARGET_SCORE, Math.trunc(value)));
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function cloneGame(game: GameConfig): GameConfig {
  return {
    title: game.title,
    presetId: game.presetId,
    winMode: game.winMode,
    targetEnabled: game.targetEnabled,
    targetScore: game.targetScore,
    players: game.players.map((p) => ({ id: p.id, name: p.name, color: p.color })),
    rounds: game.rounds.map((r) => ({
      id: r.id,
      label: r.label,
      scores: { ...r.scores },
    })),
  };
}

function makePlayers(names: string[], count: number): Player[] {
  const result: Player[] = [];
  for (let i = 0; i < count; i += 1) {
    const raw = names[i] ?? `P${i + 1}`;
    result.push({
      id: `p${i + 1}`,
      name: sanitizeText(raw, MAX_NAME_LENGTH) || `P${i + 1}`,
      color: PLAYER_COLORS[i % PLAYER_COLORS.length],
    });
  }
  return result;
}

function makeRound(id: string, label: string, players: Player[], values?: number[]): RoundEntry {
  const scores: Record<string, number> = {};
  for (let i = 0; i < players.length; i += 1) {
    scores[players[i].id] = clampScore(values ? (values[i] ?? 0) : 0);
  }
  return { id, label: sanitizeText(label, MAX_ROUND_LABEL_LENGTH) || id, scores };
}

export function createPresetGame(presetId: PresetId, labels: PresetLabels): GameConfig {
  const players = makePlayers(labels.playerNames, 4);
  const title = sanitizeText(labels.title, MAX_TITLE_LENGTH);
  const rLabel = (n: number): string => `${labels.roundPrefix} ${n}`;

  if (presetId === 'classic') {
    return {
      title,
      presetId: 'classic',
      winMode: 'highest',
      targetEnabled: false,
      targetScore: 50,
      players,
      rounds: [
        makeRound('r1', rLabel(1), players, [12, 8, 15, 10]),
        makeRound('r2', rLabel(2), players, [18, 14, 6, 11]),
        makeRound('r3', rLabel(3), players, [5, 22, 14, 9]),
        makeRound('r4', rLabel(4), players, [19, 7, 13, 18]),
      ],
    };
  }

  if (presetId === 'hearts') {
    return {
      title,
      presetId: 'hearts',
      winMode: 'lowest',
      targetEnabled: true,
      targetScore: 100,
      players,
      rounds: [
        makeRound('r1', rLabel(1), players, [13, 4, 9, 0]),
        makeRound('r2', rLabel(2), players, [2, 18, 6, 0]),
        makeRound('r3', rLabel(3), players, [0, 14, 12, 0]),
        makeRound('r4', rLabel(4), players, [15, 5, 3, 3]),
      ],
    };
  }

  if (presetId === 'yahtzee') {
    const names = labels.yahtzeeLabels;
    const defaults: number[][] = [
      [68, 54, 72, 60],
      [35, 0, 35, 0],
      [42, 38, 29, 44],
      [25, 25, 0, 25],
      [70, 30, 40, 70],
      [0, 50, 0, 0],
      [23, 19, 26, 21],
    ];
    return {
      title,
      presetId: 'yahtzee',
      winMode: 'highest',
      targetEnabled: false,
      targetScore: 300,
      players,
      rounds: names.map((name, idx) =>
        makeRound(`r${idx + 1}`, name, players, defaults[idx]),
      ),
    };
  }

  if (presetId === 'wingspan') {
    const names = labels.wingspanLabels;
    const defaults: number[][] = [
      [32, 28, 36, 24],
      [9, 12, 6, 10],
      [14, 11, 16, 8],
      [12, 15, 9, 14],
      [5, 4, 7, 3],
      [8, 14, 6, 11],
      [4, 3, 5, 6],
    ];
    return {
      title,
      presetId: 'wingspan',
      winMode: 'highest',
      targetEnabled: false,
      targetScore: 100,
      players,
      rounds: names.map((name, idx) =>
        makeRound(`r${idx + 1}`, name, players, defaults[idx]),
      ),
    };
  }

  if (presetId === 'rummy') {
    return {
      title,
      presetId: 'rummy',
      winMode: 'lowest',
      targetEnabled: true,
      targetScore: 150,
      players,
      rounds: [
        makeRound('r1', rLabel(1), players, [0, 24, 35, 18]),
        makeRound('r2', rLabel(2), players, [15, 0, 42, 27]),
        makeRound('r3', rLabel(3), players, [22, 19, 0, 31]),
        makeRound('r4', rLabel(4), players, [8, 33, 28, 0]),
      ],
    };
  }

  return {
    title,
    presetId: 'custom',
    winMode: 'highest',
    targetEnabled: false,
    targetScore: 50,
    players,
    rounds: [
      makeRound('r1', rLabel(1), players),
      makeRound('r2', rLabel(2), players),
      makeRound('r3', rLabel(3), players),
    ],
  };
}

export function createUndoState(initial: GameConfig): UndoState {
  return {
    past: [],
    present: cloneGame(initial),
  };
}

export function commitGameChange(state: UndoState, next: GameConfig): UndoState {
  const prevSerialized = JSON.stringify(state.present);
  const nextCloned = cloneGame(next);
  if (prevSerialized === JSON.stringify(nextCloned)) {
    return state;
  }
  const past = [...state.past, cloneGame(state.present)];
  if (past.length > MAX_UNDO_STACK) {
    past.shift();
  }
  return {
    past,
    present: nextCloned,
  };
}

export function undoGameChange(state: UndoState): UndoState {
  if (state.past.length === 0) return state;
  const past = state.past.slice(0, -1);
  const present = state.past[state.past.length - 1];
  return {
    past,
    present: cloneGame(present),
  };
}

export function canUndo(state: UndoState): boolean {
  return state.past.length > 0;
}

export function nextPlayerId(players: Player[]): string {
  let max = 0;
  for (const p of players) {
    const match = /^p(\d+)$/.exec(p.id);
    if (match) {
      const n = Number(match[1]);
      if (n > max) max = n;
    }
  }
  return `p${max + 1}`;
}

export function nextRoundId(rounds: RoundEntry[]): string {
  let max = 0;
  for (const r of rounds) {
    const match = /^r(\d+)$/.exec(r.id);
    if (match) {
      const n = Number(match[1]);
      if (n > max) max = n;
    }
  }
  return `r${max + 1}`;
}

export function addPlayer(game: GameConfig, defaultName: string): GameConfig {
  if (game.players.length >= MAX_PLAYERS) return game;
  const id = nextPlayerId(game.players);
  const usedColors = new Set(game.players.map((p) => p.color));
  const pickedColor =
    PLAYER_COLORS.find((c) => !usedColors.has(c)) ??
    PLAYER_COLORS[game.players.length % PLAYER_COLORS.length];
  const player: Player = {
    id,
    name: sanitizeText(defaultName, MAX_NAME_LENGTH) || id,
    color: pickedColor,
  };
  return {
    ...game,
    players: [...game.players, player],
    rounds: game.rounds.map((r) => ({
      ...r,
      scores: { ...r.scores, [id]: 0 },
    })),
  };
}

export function removePlayer(game: GameConfig, playerId: string): GameConfig {
  if (game.players.length <= MIN_PLAYERS) return game;
  if (!game.players.some((p) => p.id === playerId)) return game;
  return {
    ...game,
    players: game.players.filter((p) => p.id !== playerId),
    rounds: game.rounds.map((r) => {
      const scores: Record<string, number> = {};
      for (const [key, val] of Object.entries(r.scores)) {
        if (key !== playerId) scores[key] = val;
      }
      return { ...r, scores };
    }),
  };
}

export function updatePlayer(
  game: GameConfig,
  playerId: string,
  patch: Partial<Pick<Player, 'name' | 'color'>>,
): GameConfig {
  return {
    ...game,
    players: game.players.map((p) => {
      if (p.id !== playerId) return p;
      const name =
        patch.name !== undefined ? patch.name.slice(0, MAX_NAME_LENGTH) : p.name;
      const color =
        patch.color !== undefined && HEX_COLOR_RE.test(patch.color) ? patch.color : p.color;
      return { ...p, name, color };
    }),
  };
}

export function addRound(game: GameConfig, label: string): GameConfig {
  if (game.rounds.length >= MAX_ROUNDS) return game;
  const id = nextRoundId(game.rounds);
  return {
    ...game,
    rounds: [...game.rounds, makeRound(id, label, game.players)],
  };
}

export function removeRound(game: GameConfig, roundId: string): GameConfig {
  if (game.rounds.length <= MIN_ROUNDS) return game;
  if (!game.rounds.some((r) => r.id === roundId)) return game;
  return {
    ...game,
    rounds: game.rounds.filter((r) => r.id !== roundId),
  };
}

export function renameRound(game: GameConfig, roundId: string, label: string): GameConfig {
  return {
    ...game,
    rounds: game.rounds.map((r) =>
      r.id === roundId ? { ...r, label: label.slice(0, MAX_ROUND_LABEL_LENGTH) } : r,
    ),
  };
}

export function setCellScore(
  game: GameConfig,
  roundId: string,
  playerId: string,
  value: number,
): GameConfig {
  const safe = clampScore(value);
  return {
    ...game,
    rounds: game.rounds.map((r) =>
      r.id === roundId ? { ...r, scores: { ...r.scores, [playerId]: safe } } : r,
    ),
  };
}

export function adjustCellScore(
  game: GameConfig,
  roundId: string,
  playerId: string,
  delta: number,
): GameConfig {
  const round = game.rounds.find((r) => r.id === roundId);
  if (!round) return game;
  const current = round.scores[playerId] ?? 0;
  return setCellScore(game, roundId, playerId, current + delta);
}

export function clearAllScores(game: GameConfig): GameConfig {
  return {
    ...game,
    rounds: game.rounds.map((r) => {
      const scores: Record<string, number> = {};
      for (const p of game.players) {
        scores[p.id] = 0;
      }
      return { ...r, scores };
    }),
  };
}

export function computePopulationStdDev(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  const variance = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

export function computeStandings(game: GameConfig): PlayerStanding[] {
  const roundCount = game.rounds.length;
  const raw = game.players.map((p) => {
    const roundValues = game.rounds.map((r) => r.scores[p.id] ?? 0);
    const total = roundValues.reduce((acc, v) => acc + v, 0);
    const avg = roundCount > 0 ? total / roundCount : 0;
    const bestRound =
      roundValues.length > 0
        ? game.winMode === 'highest'
          ? Math.max(...roundValues)
          : Math.min(...roundValues)
        : 0;
    const worstRound =
      roundValues.length > 0
        ? game.winMode === 'highest'
          ? Math.min(...roundValues)
          : Math.max(...roundValues)
        : 0;
    const volatility = computePopulationStdDev(roundValues);
    const hitTarget = game.targetEnabled ? total >= game.targetScore : false;
    return {
      playerId: p.id,
      name: p.name || p.id,
      color: p.color,
      total,
      roundAverage: avg,
      bestRound,
      worstRound,
      volatility,
      hitTarget,
    };
  });

  raw.sort((a, b) => {
    const diff = game.winMode === 'highest' ? b.total - a.total : a.total - b.total;
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });

  const leaderTotal = raw.length > 0 ? raw[0].total : 0;
  const totalCounts = new Map<number, number>();
  for (const item of raw) {
    totalCounts.set(item.total, (totalCounts.get(item.total) ?? 0) + 1);
  }

  let currentRank = 0;
  let lastTotal: number | null = null;
  return raw.map((item, idx) => {
    if (lastTotal === null || item.total !== lastTotal) {
      currentRank = idx + 1;
      lastTotal = item.total;
    }
    const gapToLeader = item.total - leaderTotal;
    const isLeader = item.total === leaderTotal;
    const isTied = (totalCounts.get(item.total) ?? 0) > 1;
    return {
      ...item,
      rank: currentRank,
      gapToLeader,
      isLeader,
      isTied,
    };
  });
}

export function computeCumulativeSeries(game: GameConfig): CumulativePoint[] {
  const running: Record<string, number> = {};
  for (const p of game.players) {
    running[p.id] = 0;
  }
  const series: CumulativePoint[] = [];
  for (let i = 0; i < game.rounds.length; i += 1) {
    const round = game.rounds[i];
    const snapshot: Record<string, number> = {};
    for (const p of game.players) {
      running[p.id] = (running[p.id] ?? 0) + (round.scores[p.id] ?? 0);
      snapshot[p.id] = running[p.id];
    }
    series.push({
      roundIndex: i,
      roundId: round.id,
      label: round.label,
      values: snapshot,
    });
  }
  return series;
}

export function computeGameStats(
  game: GameConfig,
  standings: PlayerStanding[],
  series: CumulativePoint[],
): GameStats {
  const leaderIds = standings.filter((s) => s.isLeader).map((s) => s.playerId);
  const targetHitIds = standings.filter((s) => s.hitTarget).map((s) => s.playerId);

  let leadChanges = 0;
  let prevLeaderKey: string | null = null;
  for (const point of series) {
    const vals = game.players.map((p) => point.values[p.id] ?? 0);
    if (vals.length === 0) continue;
    const best = game.winMode === 'highest' ? Math.max(...vals) : Math.min(...vals);
    const currentLeaders = game.players
      .filter((p) => (point.values[p.id] ?? 0) === best)
      .map((p) => p.id)
      .sort();
    const key = currentLeaders.join(',');
    if (prevLeaderKey !== null && key !== prevLeaderKey) {
      leadChanges += 1;
    }
    prevLeaderKey = key;
  }

  let biggestRound: BiggestRoundStat | null = null;
  const playerMap = new Map<string, string>();
  for (const p of game.players) {
    playerMap.set(p.id, p.name || p.id);
  }
  for (const round of game.rounds) {
    for (const p of game.players) {
      const score = round.scores[p.id] ?? 0;
      if (
        biggestRound === null ||
        Math.abs(score) > Math.abs(biggestRound.score) ||
        (Math.abs(score) === Math.abs(biggestRound.score) && score > biggestRound.score)
      ) {
        biggestRound = {
          playerId: p.id,
          playerName: playerMap.get(p.id) ?? p.id,
          roundId: round.id,
          roundLabel: round.label,
          score,
        };
      }
    }
  }

  let mostVolatile: MostVolatileStat | null = null;
  for (const s of standings) {
    if (mostVolatile === null || s.volatility > mostVolatile.stdDev) {
      mostVolatile = {
        playerId: s.playerId,
        playerName: s.name,
        stdDev: s.volatility,
      };
    }
  }

  const totals = standings.map((s) => s.total);
  const spread = totals.length > 0 ? Math.max(...totals) - Math.min(...totals) : 0;
  const combinedTotal = totals.reduce((acc, v) => acc + v, 0);

  return {
    totalRounds: game.rounds.length,
    leaderIds,
    targetHitIds,
    leadChanges,
    biggestRound,
    mostVolatile,
    spread,
    combinedTotal,
  };
}

export function buildRaceChartLayout(
  series: CumulativePoint[],
  players: Player[],
  width = 560,
  height = 240,
): ChartLayout {
  const plotLeft = 46;
  const plotRight = width - 18;
  const plotTop = 18;
  const plotBottom = height - 34;
  const plotWidth = Math.max(1, plotRight - plotLeft);
  const plotHeight = Math.max(1, plotBottom - plotTop);

  let minVal = 0;
  let maxVal = 0;
  let hasData = false;
  for (const point of series) {
    for (const p of players) {
      const v = point.values[p.id] ?? 0;
      if (!hasData) {
        minVal = v;
        maxVal = v;
        hasData = true;
      } else {
        if (v < minVal) minVal = v;
        if (v > maxVal) maxVal = v;
      }
    }
  }

  if (minVal > 0) minVal = 0;
  if (maxVal < 0) maxVal = 0;
  if (minVal === maxVal) {
    maxVal = minVal + 10;
  }

  const rawRange = maxVal - minVal;
  const pad = Math.ceil(rawRange * 0.1);
  const minY = minVal < 0 ? minVal - pad : minVal;
  const maxY = maxVal + pad;
  const spanY = Math.max(1, maxY - minY);

  const mapY = (v: number): number => plotBottom - ((v - minY) / spanY) * plotHeight;
  const mapX = (idx: number): number =>
    series.length <= 1
      ? plotLeft + plotWidth / 2
      : plotLeft + (idx / (series.length - 1)) * plotWidth;

  const tickCount = 4;
  const ticks: ChartTick[] = [];
  for (let i = 0; i <= tickCount; i += 1) {
    const val = Math.round(minY + (spanY * i) / tickCount);
    ticks.push({ value: val, y: Math.round(mapY(val) * 10) / 10 });
  }

  const xLabels: ChartXLabel[] = [];
  const step = series.length > 8 ? Math.ceil(series.length / 6) : 1;
  for (let i = 0; i < series.length; i += 1) {
    if (i === 0 || i === series.length - 1 || i % step === 0) {
      const rawLabel = series[i].label;
      const compact = rawLabel.length > 10 ? `${rawLabel.slice(0, 9)}…` : rawLabel;
      xLabels.push({
        x: Math.round(mapX(i) * 10) / 10,
        label: compact,
        roundIndex: i,
      });
    }
  }

  const zeroY = minY < 0 && maxY > 0 ? Math.round(mapY(0) * 10) / 10 : null;

  const chartSeries: ChartSeries[] = players.map((p) => {
    const points: ChartPoint[] = series.map((pt, idx) => {
      const value = pt.values[p.id] ?? 0;
      return {
        x: Math.round(mapX(idx) * 10) / 10,
        y: Math.round(mapY(value) * 10) / 10,
        value,
        label: pt.label,
        roundId: pt.roundId,
      };
    });
    const polyline = points.map((pt) => `${pt.x},${pt.y}`).join(' ');
    return {
      playerId: p.id,
      name: p.name || p.id,
      color: p.color,
      points,
      polyline,
    };
  });

  return {
    width,
    height,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
    minY,
    maxY,
    zeroY,
    ticks,
    xLabels,
    series: chartSeries,
  };
}

export function escapeCsvTextCell(value: string): string {
  const trimmedStart = value.replace(/^ +/, '');
  const needsFormulaGuard =
    /^[=+\-@\t\r]/.test(value) || /^[=+\-@\t\r]/.test(trimmedStart);
  const safe = needsFormulaGuard ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function escapeMarkdownCell(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('|', '\\|').replaceAll('\n', ' ');
}

export function formatSigned(value: number): string {
  if (value > 0) return `+${value}`;
  return String(value);
}

export function exportGameJson(game: GameConfig): string {
  return JSON.stringify(
    {
      format: SCHEMA_FORMAT,
      version: SCHEMA_VERSION,
      game: cloneGame(game),
    },
    null,
    2,
  );
}

export function importGameJson(raw: string): ImportResult {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return { ok: false, error: 'empty' };
  }
  if (raw.length > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'too-large' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'invalid-json' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'invalid-schema' };
  }
  const envelope = parsed as Record<string, unknown>;
  if (envelope.format !== SCHEMA_FORMAT || envelope.version !== SCHEMA_VERSION) {
    return { ok: false, error: 'invalid-schema' };
  }
  const rawGame = envelope.game;
  if (!rawGame || typeof rawGame !== 'object' || Array.isArray(rawGame)) {
    return { ok: false, error: 'invalid-schema' };
  }
  const g = rawGame as Record<string, unknown>;

  if (typeof g.title !== 'string') return { ok: false, error: 'invalid-schema' };
  if (typeof g.presetId !== 'string' || !PRESET_IDS.includes(g.presetId as PresetId)) {
    return { ok: false, error: 'invalid-schema' };
  }
  if (g.winMode !== 'highest' && g.winMode !== 'lowest') {
    return { ok: false, error: 'invalid-schema' };
  }
  if (typeof g.targetEnabled !== 'boolean') {
    return { ok: false, error: 'invalid-schema' };
  }
  if (typeof g.targetScore !== 'number' || !Number.isFinite(g.targetScore)) {
    return { ok: false, error: 'invalid-schema' };
  }

  if (!Array.isArray(g.players) || g.players.length < MIN_PLAYERS || g.players.length > MAX_PLAYERS) {
    return { ok: false, error: 'invalid-players' };
  }

  const players: Player[] = [];
  const playerIds = new Set<string>();
  for (let i = 0; i < g.players.length; i += 1) {
    const item = g.players[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: 'invalid-players' };
    }
    const p = item as Record<string, unknown>;
    if (typeof p.id !== 'string' || p.id.trim().length === 0 || playerIds.has(p.id)) {
      return { ok: false, error: 'invalid-players' };
    }
    if (typeof p.name !== 'string') {
      return { ok: false, error: 'invalid-players' };
    }
    const color =
      typeof p.color === 'string' && HEX_COLOR_RE.test(p.color)
        ? p.color
        : PLAYER_COLORS[i % PLAYER_COLORS.length];
    playerIds.add(p.id);
    players.push({
      id: p.id.trim().slice(0, 24),
      name: sanitizeText(p.name, MAX_NAME_LENGTH) || `P${i + 1}`,
      color,
    });
  }

  if (!Array.isArray(g.rounds) || g.rounds.length < MIN_ROUNDS || g.rounds.length > MAX_ROUNDS) {
    return { ok: false, error: 'invalid-rounds' };
  }

  const rounds: RoundEntry[] = [];
  const roundIds = new Set<string>();
  for (let i = 0; i < g.rounds.length; i += 1) {
    const item = g.rounds[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: 'invalid-rounds' };
    }
    const r = item as Record<string, unknown>;
    if (typeof r.id !== 'string' || r.id.trim().length === 0 || roundIds.has(r.id)) {
      return { ok: false, error: 'invalid-rounds' };
    }
    if (typeof r.label !== 'string') {
      return { ok: false, error: 'invalid-rounds' };
    }
    if (!r.scores || typeof r.scores !== 'object' || Array.isArray(r.scores)) {
      return { ok: false, error: 'invalid-score' };
    }
    const rawScores = r.scores as Record<string, unknown>;
    const scores: Record<string, number> = {};
    for (const p of players) {
      const val = rawScores[p.id];
      if (val === undefined) {
        scores[p.id] = 0;
        continue;
      }
      if (
        typeof val !== 'number' ||
        !Number.isFinite(val) ||
        val < MIN_CELL_SCORE ||
        val > MAX_CELL_SCORE
      ) {
        return { ok: false, error: 'invalid-score' };
      }
      scores[p.id] = Math.trunc(val);
    }
    roundIds.add(r.id);
    rounds.push({
      id: r.id.trim().slice(0, 24),
      label: sanitizeText(r.label, MAX_ROUND_LABEL_LENGTH) || `R${i + 1}`,
      scores,
    });
  }

  return {
    ok: true,
    game: {
      title: sanitizeText(g.title, MAX_TITLE_LENGTH),
      presetId: g.presetId as PresetId,
      winMode: g.winMode,
      targetEnabled: g.targetEnabled,
      targetScore: clampTarget(g.targetScore),
      players,
      rounds,
    },
  };
}

export function exportGameCsv(game: GameConfig, labels: ExportLabels): string {
  const standings = computeStandings(game);
  const totalMap = new Map<string, number>();
  for (const s of standings) totalMap.set(s.playerId, s.total);

  const lines: string[] = [];
  const header = [
    escapeCsvTextCell(labels.roundColumn),
    ...game.players.map((p) => escapeCsvTextCell(p.name || p.id)),
  ];
  lines.push(header.join(','));

  for (const round of game.rounds) {
    const row = [
      escapeCsvTextCell(round.label),
      ...game.players.map((p) => String(round.scores[p.id] ?? 0)),
    ];
    lines.push(row.join(','));
  }

  const totalRow = [
    escapeCsvTextCell(labels.totalColumn),
    ...game.players.map((p) => String(totalMap.get(p.id) ?? 0)),
  ];
  lines.push(totalRow.join(','));

  return lines.join('\n');
}

export function exportGameMarkdown(game: GameConfig, labels: ExportLabels): string {
  const standings = computeStandings(game);
  const series = computeCumulativeSeries(game);
  const stats = computeGameStats(game, standings, series);
  const totalMap = new Map<string, number>();
  for (const s of standings) totalMap.set(s.playerId, s.total);

  const out: string[] = [];
  const heading = game.title ? `# ${escapeMarkdownCell(game.title)}` : '# Game';
  out.push(heading);
  out.push('');
  const modeText = game.winMode === 'highest' ? labels.winModeHighest : labels.winModeLowest;
  const metaParts = [`${labels.winModeLabel}: ${modeText}`];
  if (game.targetEnabled) {
    metaParts.push(`${labels.targetLabel}: ${game.targetScore}`);
  }
  out.push(metaParts.join(' | '));
  out.push('');

  out.push(
    `| ${escapeMarkdownCell(labels.rankColumn)} | ${escapeMarkdownCell(labels.playerColumn)} | ${escapeMarkdownCell(labels.totalColumn)} | ${escapeMarkdownCell(labels.gapColumn)} | ${escapeMarkdownCell(labels.averageColumn)} |`,
  );
  out.push('| --- | --- | --- | --- | --- |');
  for (const s of standings) {
    const rankStr = s.isTied ? `${s.rank}${labels.tieSuffix}` : String(s.rank);
    const nameStr = s.hitTarget
      ? `${escapeMarkdownCell(s.name)} ${labels.hitTargetMark}`
      : escapeMarkdownCell(s.name);
    out.push(
      `| ${rankStr} | ${nameStr} | ${s.total} | ${s.gapToLeader === 0 ? '—' : formatSigned(s.gapToLeader)} | ${s.roundAverage.toFixed(2)} |`,
    );
  }
  out.push('');

  out.push(
    `| ${escapeMarkdownCell(labels.roundColumn)} | ${game.players.map((p) => escapeMarkdownCell(p.name || p.id)).join(' | ')} |`,
  );
  out.push(`| --- | ${game.players.map(() => '---').join(' | ')} |`);
  for (const round of game.rounds) {
    out.push(
      `| ${escapeMarkdownCell(round.label)} | ${game.players.map((p) => String(round.scores[p.id] ?? 0)).join(' | ')} |`,
    );
  }
  out.push(
    `| **${escapeMarkdownCell(labels.totalColumn)}** | ${game.players.map((p) => `**${totalMap.get(p.id) ?? 0}**`).join(' | ')} |`,
  );
  out.push('');

  out.push(`- ${labels.leadChangesLabel}: ${stats.leadChanges}`);
  out.push(`- ${labels.spreadLabel}: ${stats.spread}`);
  if (stats.biggestRound) {
    out.push(
      `- ${labels.biggestRoundLabel}: ${escapeMarkdownCell(stats.biggestRound.playerName)} (${escapeMarkdownCell(stats.biggestRound.roundLabel)}: ${stats.biggestRound.score})`,
    );
  }
  if (stats.mostVolatile) {
    out.push(
      `- ${labels.mostVolatileLabel}: ${escapeMarkdownCell(stats.mostVolatile.playerName)} (${stats.mostVolatile.stdDev.toFixed(2)})`,
    );
  }

  return out.join('\n');
}
