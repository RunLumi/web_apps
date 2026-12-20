export const MAX_LANES = 8;
export const MIN_LANES = 1;
export const MAX_LANE_NAME_LENGTH = 40;
export const MAX_LAPS_PER_LANE = 500;

export const LANE_COLORS = [
  'blue',
  'emerald',
  'amber',
  'rose',
  'violet',
  'cyan',
  'orange',
  'slate',
] as const;

export type LaneColor = (typeof LANE_COLORS)[number];

export type ExportSortMode = 'chronological' | 'by-lane';

export type ConsistencyRating = 'none' | 'single' | 'excellent' | 'steady' | 'variable';

export type StateErrorCode = 'max_lanes' | 'min_lanes' | 'empty_name' | 'max_laps' | 'not_found';

export type LapRecord = {
  lapNumber: number;
  splitMs: number;
  cumulativeMs: number;
  recordedAtOrder: number;
  wallDeltaMs: number;
};

export type StopwatchLane = {
  id: string;
  name: string;
  color: LaneColor;
  running: boolean;
  accumulatedMs: number;
  startedAtMs: number | null;
  laps: LapRecord[];
};

export type StopwatchState = {
  lanes: StopwatchLane[];
  activeLaneId: string;
  nextLaneSeq: number;
  nextOrder: number;
  sessionOriginMs: number | null;
};

export type LapDeltaRow = {
  lap: LapRecord;
  deltaVsAvgMs: number;
  isFastest: boolean;
  isSlowest: boolean;
  isOutlier: boolean;
};

export type LaneLapStats = {
  count: number;
  totalMs: number;
  averageMs: number | null;
  fastestLap: LapRecord | null;
  slowestLap: LapRecord | null;
  stdDevMs: number | null;
  coefficientOfVariation: number | null;
  consistencyRating: ConsistencyRating;
  deltas: LapDeltaRow[];
};

export type ExportLapRow = {
  order: number;
  laneId: string;
  laneName: string;
  color: LaneColor;
  lapNumber: number;
  splitMs: number;
  cumulativeMs: number;
  wallDeltaMs: number;
  deltaVsAvgMs: number;
};

export type ExportHeaders = {
  order: string;
  lane: string;
  color: string;
  lap: string;
  splitTime: string;
  splitMs: string;
  cumulativeTime: string;
  cumulativeMs: string;
  deltaVsAvg: string;
};

export const DEFAULT_EXPORT_HEADERS: ExportHeaders = {
  order: 'Order',
  lane: 'Lane',
  color: 'Color',
  lap: 'Lap',
  splitTime: 'Split Time',
  splitMs: 'Split (ms)',
  cumulativeTime: 'Cumulative Time',
  cumulativeMs: 'Cumulative (ms)',
  deltaVsAvg: 'Delta vs Avg (s)',
};

export type MutationResult = {
  state: StopwatchState;
  ok: boolean;
  error?: StateErrorCode;
  addedLaneId?: string;
};

export function sanitizeLaneName(rawName: string): string {
  return rawName
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_LANE_NAME_LENGTH);
}

export function createLane(
  id: string,
  name: string,
  color: LaneColor,
): StopwatchLane {
  return {
    id,
    name: sanitizeLaneName(name) || id,
    color,
    running: false,
    accumulatedMs: 0,
    startedAtMs: null,
    laps: [],
  };
}

export function createInitialState(defaultNames: readonly string[] = ['Lane 1', 'Lane 2']): StopwatchState {
  const safeNames = defaultNames.length > 0 ? defaultNames.slice(0, MAX_LANES) : ['Lane 1'];
  const lanes: StopwatchLane[] = safeNames.map((name, index) =>
    createLane(`lane-${index + 1}`, name, LANE_COLORS[index % LANE_COLORS.length]),
  );
  return {
    lanes,
    activeLaneId: lanes[0].id,
    nextLaneSeq: lanes.length + 1,
    nextOrder: 1,
    sessionOriginMs: null,
  };
}

export function getLaneElapsedMs(lane: StopwatchLane, nowMs: number): number {
  if (!lane.running || lane.startedAtMs === null) {
    return Math.max(0, lane.accumulatedMs);
  }
  const delta = Math.max(0, nowMs - lane.startedAtMs);
  return Math.max(0, lane.accumulatedMs + delta);
}

export function hasRunningLane(state: StopwatchState): boolean {
  return state.lanes.some((lane) => lane.running);
}

export function countRunningLanes(state: StopwatchState): number {
  let count = 0;
  for (const lane of state.lanes) {
    if (lane.running) count += 1;
  }
  return count;
}

export function countTotalLaps(state: StopwatchState): number {
  let count = 0;
  for (const lane of state.lanes) {
    count += lane.laps.length;
  }
  return count;
}

export function selectActiveLane(state: StopwatchState, laneId: string): StopwatchState {
  if (state.activeLaneId === laneId) return state;
  if (!state.lanes.some((lane) => lane.id === laneId)) return state;
  return {
    ...state,
    activeLaneId: laneId,
  };
}

export function addLane(
  state: StopwatchState,
  rawName: string,
  color?: LaneColor,
): MutationResult {
  if (state.lanes.length >= MAX_LANES) {
    return { state, ok: false, error: 'max_lanes' };
  }
  const sanitized = sanitizeLaneName(rawName);
  if (!sanitized) {
    return { state, ok: false, error: 'empty_name' };
  }
  const laneId = `lane-${state.nextLaneSeq}`;
  const chosenColor = color && LANE_COLORS.includes(color)
    ? color
    : pickNextAvailableColor(state.lanes);
  const newLane = createLane(laneId, sanitized, chosenColor);
  return {
    state: {
      ...state,
      lanes: [...state.lanes, newLane],
      activeLaneId: laneId,
      nextLaneSeq: state.nextLaneSeq + 1,
    },
    ok: true,
    addedLaneId: laneId,
  };
}

function pickNextAvailableColor(lanes: readonly StopwatchLane[]): LaneColor {
  const used = new Set<LaneColor>(lanes.map((lane) => lane.color));
  for (const candidate of LANE_COLORS) {
    if (!used.has(candidate)) return candidate;
  }
  return LANE_COLORS[lanes.length % LANE_COLORS.length];
}

export function deleteLane(state: StopwatchState, laneId: string): MutationResult {
  if (state.lanes.length <= MIN_LANES) {
    return { state, ok: false, error: 'min_lanes' };
  }
  const index = state.lanes.findIndex((lane) => lane.id === laneId);
  if (index === -1) {
    return { state, ok: false, error: 'not_found' };
  }
  const nextLanes = state.lanes.filter((lane) => lane.id !== laneId);
  let nextActiveId = state.activeLaneId;
  if (state.activeLaneId === laneId) {
    const fallbackIndex = Math.min(index, nextLanes.length - 1);
    nextActiveId = nextLanes[fallbackIndex].id;
  }
  return {
    state: {
      ...state,
      lanes: nextLanes,
      activeLaneId: nextActiveId,
    },
    ok: true,
  };
}

export function renameLane(state: StopwatchState, laneId: string, rawName: string): MutationResult {
  const index = state.lanes.findIndex((lane) => lane.id === laneId);
  if (index === -1) {
    return { state, ok: false, error: 'not_found' };
  }
  const sanitized = sanitizeLaneName(rawName);
  if (!sanitized) {
    return { state, ok: false, error: 'empty_name' };
  }
  const nextLanes = state.lanes.map((lane) =>
    lane.id === laneId ? { ...lane, name: sanitized } : lane,
  );
  return {
    state: { ...state, lanes: nextLanes },
    ok: true,
  };
}

export function setLaneColor(
  state: StopwatchState,
  laneId: string,
  color: LaneColor,
): StopwatchState {
  if (!LANE_COLORS.includes(color)) return state;
  let changed = false;
  const nextLanes = state.lanes.map((lane) => {
    if (lane.id !== laneId || lane.color === color) return lane;
    changed = true;
    return { ...lane, color };
  });
  return changed ? { ...state, lanes: nextLanes } : state;
}

export function startLane(state: StopwatchState, laneId: string, nowMs: number): StopwatchState {
  let changed = false;
  const nextLanes = state.lanes.map((lane) => {
    if (lane.id !== laneId || lane.running) return lane;
    changed = true;
    return {
      ...lane,
      running: true,
      startedAtMs: nowMs,
    };
  });
  if (!changed) return state;
  return {
    ...state,
    lanes: nextLanes,
    sessionOriginMs: state.sessionOriginMs === null ? nowMs : state.sessionOriginMs,
  };
}

export function pauseLane(state: StopwatchState, laneId: string, nowMs: number): StopwatchState {
  let changed = false;
  const nextLanes = state.lanes.map((lane) => {
    if (lane.id !== laneId || !lane.running) return lane;
    changed = true;
    return {
      ...lane,
      running: false,
      accumulatedMs: getLaneElapsedMs(lane, nowMs),
      startedAtMs: null,
    };
  });
  return changed ? { ...state, lanes: nextLanes } : state;
}

export function toggleLane(state: StopwatchState, laneId: string, nowMs: number): StopwatchState {
  const lane = state.lanes.find((item) => item.id === laneId);
  if (!lane) return state;
  return lane.running ? pauseLane(state, laneId, nowMs) : startLane(state, laneId, nowMs);
}

export function canRecordLap(lane: StopwatchLane, nowMs: number): boolean {
  if (lane.laps.length >= MAX_LAPS_PER_LANE) return false;
  const elapsed = getLaneElapsedMs(lane, nowMs);
  if (elapsed <= 0) return false;
  const prevCumulative = lane.laps.length > 0 ? lane.laps[lane.laps.length - 1].cumulativeMs : 0;
  return elapsed > prevCumulative;
}

export function recordLap(
  state: StopwatchState,
  laneId: string,
  nowMs: number,
): MutationResult {
  const lane = state.lanes.find((item) => item.id === laneId);
  if (!lane) {
    return { state, ok: false, error: 'not_found' };
  }
  if (lane.laps.length >= MAX_LAPS_PER_LANE) {
    return { state, ok: false, error: 'max_laps' };
  }
  const cumulativeMs = getLaneElapsedMs(lane, nowMs);
  const prevCumulativeMs = lane.laps.length > 0 ? lane.laps[lane.laps.length - 1].cumulativeMs : 0;
  const splitMs = Math.max(0, cumulativeMs - prevCumulativeMs);
  if (cumulativeMs <= 0 || splitMs <= 0) {
    return { state, ok: false };
  }
  const wallDeltaMs =
    state.sessionOriginMs === null ? cumulativeMs : Math.max(0, nowMs - state.sessionOriginMs);
  const newLap: LapRecord = {
    lapNumber: lane.laps.length + 1,
    splitMs,
    cumulativeMs,
    recordedAtOrder: state.nextOrder,
    wallDeltaMs,
  };
  const nextLanes = state.lanes.map((item) =>
    item.id === laneId ? { ...item, laps: [...item.laps, newLap] } : item,
  );
  return {
    state: {
      ...state,
      lanes: nextLanes,
      nextOrder: state.nextOrder + 1,
      sessionOriginMs: state.sessionOriginMs === null ? nowMs : state.sessionOriginMs,
    },
    ok: true,
  };
}

export function resetLane(state: StopwatchState, laneId: string): StopwatchState {
  let changed = false;
  const nextLanes = state.lanes.map((lane) => {
    if (lane.id !== laneId) return lane;
    if (!lane.running && lane.accumulatedMs === 0 && lane.startedAtMs === null && lane.laps.length === 0) {
      return lane;
    }
    changed = true;
    return {
      ...lane,
      running: false,
      accumulatedMs: 0,
      startedAtMs: null,
      laps: [],
    };
  });
  return changed ? { ...state, lanes: nextLanes } : state;
}

export function startAllLanes(state: StopwatchState, nowMs: number): StopwatchState {
  let changed = false;
  const nextLanes = state.lanes.map((lane) => {
    if (lane.running) return lane;
    changed = true;
    return {
      ...lane,
      running: true,
      startedAtMs: nowMs,
    };
  });
  if (!changed) return state;
  return {
    ...state,
    lanes: nextLanes,
    sessionOriginMs: state.sessionOriginMs === null ? nowMs : state.sessionOriginMs,
  };
}

export function pauseAllLanes(state: StopwatchState, nowMs: number): StopwatchState {
  let changed = false;
  const nextLanes = state.lanes.map((lane) => {
    if (!lane.running) return lane;
    changed = true;
    return {
      ...lane,
      running: false,
      accumulatedMs: getLaneElapsedMs(lane, nowMs),
      startedAtMs: null,
    };
  });
  return changed ? { ...state, lanes: nextLanes } : state;
}

export function lapAllRunningLanes(state: StopwatchState, nowMs: number): StopwatchState {
  let nextOrder = state.nextOrder;
  let changed = false;
  const wallDeltaMs =
    state.sessionOriginMs === null ? 0 : Math.max(0, nowMs - state.sessionOriginMs);
  const nextLanes = state.lanes.map((lane) => {
    if (!lane.running || lane.laps.length >= MAX_LAPS_PER_LANE) return lane;
    const cumulativeMs = getLaneElapsedMs(lane, nowMs);
    const prevCumulativeMs = lane.laps.length > 0 ? lane.laps[lane.laps.length - 1].cumulativeMs : 0;
    const splitMs = Math.max(0, cumulativeMs - prevCumulativeMs);
    if (cumulativeMs <= 0 || splitMs <= 0) return lane;
    changed = true;
    const newLap: LapRecord = {
      lapNumber: lane.laps.length + 1,
      splitMs,
      cumulativeMs,
      recordedAtOrder: nextOrder,
      wallDeltaMs,
    };
    nextOrder += 1;
    return {
      ...lane,
      laps: [...lane.laps, newLap],
    };
  });
  if (!changed) return state;
  return {
    ...state,
    lanes: nextLanes,
    nextOrder,
  };
}

export function resetAllLanes(state: StopwatchState): StopwatchState {
  const nextLanes = state.lanes.map((lane) => ({
    ...lane,
    running: false,
    accumulatedMs: 0,
    startedAtMs: null,
    laps: [],
  }));
  return {
    ...state,
    lanes: nextLanes,
    nextOrder: 1,
    sessionOriginMs: null,
  };
}

export function computeLaneStats(laps: readonly LapRecord[]): LaneLapStats {
  const count = laps.length;
  if (count === 0) {
    return {
      count: 0,
      totalMs: 0,
      averageMs: null,
      fastestLap: null,
      slowestLap: null,
      stdDevMs: null,
      coefficientOfVariation: null,
      consistencyRating: 'none',
      deltas: [],
    };
  }

  let totalMs = 0;
  let fastestLap = laps[0];
  let slowestLap = laps[0];

  for (const lap of laps) {
    totalMs += lap.splitMs;
    if (lap.splitMs < fastestLap.splitMs) fastestLap = lap;
    if (lap.splitMs > slowestLap.splitMs) slowestLap = lap;
  }

  const averageMs = totalMs / count;
  let squaredDiffSum = 0;
  for (const lap of laps) {
    const diff = lap.splitMs - averageMs;
    squaredDiffSum += diff * diff;
  }
  const stdDevMs = Math.sqrt(squaredDiffSum / count);
  const coefficientOfVariation = averageMs > 0 ? stdDevMs / averageMs : null;

  let consistencyRating: ConsistencyRating = 'none';
  if (count === 1) {
    consistencyRating = 'single';
  } else if (coefficientOfVariation !== null) {
    if (coefficientOfVariation < 0.03) {
      consistencyRating = 'excellent';
    } else if (coefficientOfVariation <= 0.1) {
      consistencyRating = 'steady';
    } else {
      consistencyRating = 'variable';
    }
  }

  const hasSpread = count >= 2 && fastestLap.splitMs !== slowestLap.splitMs;

  const deltas: LapDeltaRow[] = laps.map((lap) => {
    const deltaVsAvgMs = lap.splitMs - averageMs;
    const isOutlier = count >= 3 && stdDevMs > 0 && Math.abs(deltaVsAvgMs) >= 1.5 * stdDevMs;
    return {
      lap,
      deltaVsAvgMs,
      isFastest: hasSpread && lap.splitMs === fastestLap.splitMs,
      isSlowest: hasSpread && lap.splitMs === slowestLap.splitMs,
      isOutlier,
    };
  });

  return {
    count,
    totalMs,
    averageMs,
    fastestLap,
    slowestLap,
    stdDevMs,
    coefficientOfVariation,
    consistencyRating,
    deltas,
  };
}

export function formatElapsedMs(ms: number): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const totalCentiseconds = Math.floor(safeMs / 10);
  const centiseconds = totalCentiseconds % 100;
  const totalSeconds = Math.floor(totalCentiseconds / 100);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);

  const cc = String(centiseconds).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');

  if (hours > 0) {
    return `${hours}:${mm}:${ss}.${cc}`;
  }
  return `${mm}:${ss}.${cc}`;
}

export function formatSignedDeltaSeconds(deltaMs: number, unit = ''): string {
  if (!Number.isFinite(deltaMs)) return `0.00${unit}`;
  const roundedSeconds = Math.round(deltaMs / 10) / 100;
  if (Object.is(roundedSeconds, -0) || roundedSeconds === 0) {
    return `0.00${unit}`;
  }
  const sign = roundedSeconds > 0 ? '+' : '-';
  return `${sign}${Math.abs(roundedSeconds).toFixed(2)}${unit}`;
}

export function formatSeconds(ms: number, unit = 's'): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  return `${(safeMs / 1000).toFixed(2)}${unit}`;
}

export function formatPercent(ratio: number): string {
  if (!Number.isFinite(ratio) || ratio < 0) return '0.0%';
  return `${(ratio * 100).toFixed(1)}%`;
}

export function collectExportRows(
  state: StopwatchState,
  sortMode: ExportSortMode,
): ExportLapRow[] {
  const rows: ExportLapRow[] = [];
  for (const lane of state.lanes) {
    const stats = computeLaneStats(lane.laps);
    const avg = stats.averageMs ?? 0;
    for (const lap of lane.laps) {
      rows.push({
        order: lap.recordedAtOrder,
        laneId: lane.id,
        laneName: lane.name,
        color: lane.color,
        lapNumber: lap.lapNumber,
        splitMs: Math.round(lap.splitMs),
        cumulativeMs: Math.round(lap.cumulativeMs),
        wallDeltaMs: Math.round(lap.wallDeltaMs),
        deltaVsAvgMs: Math.round(lap.splitMs - avg),
      });
    }
  }
  if (sortMode === 'chronological') {
    rows.sort((a, b) => a.order - b.order || a.wallDeltaMs - b.wallDeltaMs || a.lapNumber - b.lapNumber);
  }
  return rows;
}

const FORMULA_INJECTION_PATTERN = /^[\t\r ]*[=+\-@\t\r]/;

export function escapeCsvCell(raw: string | number): string {
  const str = String(raw);
  const neutralized = FORMULA_INJECTION_PATTERN.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replaceAll('"', '""')}"`;
  }
  return neutralized;
}

export function exportLapsCsv(
  state: StopwatchState,
  options: {
    sortMode: ExportSortMode;
    headers?: ExportHeaders;
    colorLabels?: Partial<Record<LaneColor, string>>;
  },
): string {
  const rows = collectExportRows(state, options.sortMode);
  if (rows.length === 0) return '';
  const h = options.headers ?? DEFAULT_EXPORT_HEADERS;
  const headerLine = [
    h.order,
    h.lane,
    h.color,
    h.lap,
    h.splitTime,
    h.splitMs,
    h.cumulativeTime,
    h.cumulativeMs,
    h.deltaVsAvg,
  ]
    .map(escapeCsvCell)
    .join(',');

  const bodyLines = rows.map((row) =>
    [
      row.order,
      row.laneName,
      options.colorLabels?.[row.color] ?? row.color,
      row.lapNumber,
      formatElapsedMs(row.splitMs),
      row.splitMs,
      formatElapsedMs(row.cumulativeMs),
      row.cumulativeMs,
      formatSignedDeltaSeconds(row.deltaVsAvgMs),
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [headerLine, ...bodyLines].join('\n');
}

function escapeMarkdownCell(raw: string | number): string {
  return String(raw)
    .replaceAll('\r', ' ')
    .replaceAll('\n', ' ')
    .replaceAll('|', '\\|');
}

export function exportLapsMarkdown(
  state: StopwatchState,
  options: {
    sortMode: ExportSortMode;
    headers?: ExportHeaders;
    colorLabels?: Partial<Record<LaneColor, string>>;
  },
): string {
  const rows = collectExportRows(state, options.sortMode);
  if (rows.length === 0) return '';
  const h = options.headers ?? DEFAULT_EXPORT_HEADERS;
  const headerCells = [
    h.order,
    h.lane,
    h.color,
    h.lap,
    h.splitTime,
    h.cumulativeTime,
    h.deltaVsAvg,
  ].map(escapeMarkdownCell);
  const separatorCells = ['---:', '---', '---', '---:', '---:', '---:', '---:'];
  const headerLine = `| ${headerCells.join(' | ')} |`;
  const separatorLine = `| ${separatorCells.join(' | ')} |`;
  const bodyLines = rows.map((row) => {
    const cells = [
      row.order,
      row.laneName,
      options.colorLabels?.[row.color] ?? row.color,
      row.lapNumber,
      formatElapsedMs(row.splitMs),
      formatElapsedMs(row.cumulativeMs),
      formatSignedDeltaSeconds(row.deltaVsAvgMs),
    ].map(escapeMarkdownCell);
    return `| ${cells.join(' | ')} |`;
  });
  return [headerLine, separatorLine, ...bodyLines].join('\n');
}
