export type MouseButtonId = 0 | 1 | 2 | 3 | 4;

export type BounceKind = 'none' | 'press-bounce' | 'release-bounce';

export type ScrollDirection = 'up' | 'down' | 'left' | 'right';

export type ScrollMode = 0 | 1 | 2;

export type VerdictTier = 'idle' | 'pass' | 'watch' | 'failing';

export type DemoProfileId = 'healthy-switch' | 'failing-omron' | 'glitchy-encoder';

export type DataSource = 'live' | DemoProfileId;

export type ClickEvent = {
  index: number;
  button: MouseButtonId;
  pressTimeMs: number;
  releaseTimeMs: number | null;
  holdMs: number | null;
  gapMs: number | null;
  pressIntervalMs: number | null;
};

export type ClassifiedClick = ClickEvent & {
  isFault: boolean;
  bounceKind: BounceKind;
};

export type ButtonStats = {
  button: MouseButtonId;
  totalClicks: number;
  measuredGaps: number;
  faultCount: number;
  pressBounceCount: number;
  releaseBounceCount: number;
  faultRate: number;
  minGapMs: number | null;
  avgGapMs: number | null;
  avgHoldMs: number | null;
  verdict: VerdictTier;
};

export type ClickSummary = {
  totalClicks: number;
  measuredGaps: number;
  faultCount: number;
  pressBounceCount: number;
  releaseBounceCount: number;
  faultRate: number;
  minGapMs: number | null;
  avgGapMs: number | null;
  avgHoldMs: number | null;
  maxGapMs: number | null;
  verdict: VerdictTier;
  byButton: ButtonStats[];
};

export type ScrollEvent = {
  index: number;
  timeMs: number;
  deltaY: number;
  deltaX: number;
  deltaMode: ScrollMode;
  direction: ScrollDirection;
  intervalMs: number | null;
};

export type ClassifiedScrollEvent = ScrollEvent & {
  isGlitch: boolean;
  expectedDirection: ScrollDirection | null;
};

export type ScrollSummary = {
  totalNotches: number;
  upCount: number;
  downCount: number;
  leftCount: number;
  rightCount: number;
  totalAbsPixels: number;
  glitchCount: number;
  glitchRate: number;
  verticalReversals: number;
  avgIntervalMs: number | null;
  verdict: VerdictTier;
};

export type ReportLabels = {
  title: string;
  sourceLabel: string;
  sourceValue: string;
  thresholdLabel: string;
  overallVerdictLabel: string;
  overallVerdictValue: string;
  clickSectionTitle: string;
  totalClicksLabel: string;
  faultClicksLabel: string;
  pressBounceLabel: string;
  releaseBounceLabel: string;
  faultRateLabel: string;
  minGapLabel: string;
  avgGapLabel: string;
  avgHoldLabel: string;
  clickVerdictLabel: string;
  clickVerdictValue: string;
  buttonNames: Record<MouseButtonId, string>;
  scrollSectionTitle: string;
  totalNotchesLabel: string;
  upDownLabel: string;
  totalPixelsLabel: string;
  glitchesLabel: string;
  glitchRateLabel: string;
  scrollVerdictLabel: string;
  scrollVerdictValue: string;
  msUnit: string;
  pxUnit: string;
  reportClicksUnit: string;
  reportFaultsUnit: string;
  reportMinShort: string;
};

export const MOUSE_BUTTON_IDS: readonly MouseButtonId[] = [0, 1, 2, 3, 4];

export const MIN_THRESHOLD_MS = 40;
export const MAX_THRESHOLD_MS = 120;
export const DEFAULT_THRESHOLD_MS = 80;
export const PRESS_BOUNCE_HOLD_MS = 30;
export const SCROLL_GLITCH_WINDOW_MS = 220;
export const SCROLL_RETURN_WINDOW_MS = 450;
export const MAX_CLICK_EVENTS = 500;
export const MAX_SCROLL_EVENTS = 500;

export function isMouseButtonId(value: number): value is MouseButtonId {
  return value === 0 || value === 1 || value === 2 || value === 3 || value === 4;
}

export function normalizeButton(value: number): MouseButtonId | null {
  return isMouseButtonId(value) ? value : null;
}

export function clampThresholdMs(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_THRESHOLD_MS;
  const rounded = Math.round(value);
  return Math.min(MAX_THRESHOLD_MS, Math.max(MIN_THRESHOLD_MS, rounded));
}

export function normalizeScrollMode(mode: number): ScrollMode {
  if (mode === 1 || mode === 2) return mode;
  return 0;
}

/**
 * Estimates vertical/horizontal scroll movement in pixels across deltaMode variants.
 */
export function scrollDeltaToPixels(delta: number, mode: ScrollMode): number {
  if (!Number.isFinite(delta)) return 0;
  if (mode === 1) return delta * 32;
  if (mode === 2) return delta * 800;
  return delta;
}

/**
 * Records a mouse button press event using monotonic millisecond timestamps.
 */
export function recordMouseDown(
  events: readonly ClickEvent[],
  button: MouseButtonId,
  timeMs: number,
  maxEvents: number = MAX_CLICK_EVENTS,
): ClickEvent[] {
  const safeTime = Number.isFinite(timeMs) && timeMs >= 0 ? timeMs : 0;

  let prevForButton: ClickEvent | null = null;
  for (let i = events.length - 1; i >= 0; i -= 1) {
    if (events[i].button === button) {
      prevForButton = events[i];
      break;
    }
  }

  let gapMs: number | null = null;
  let pressIntervalMs: number | null = null;

  if (prevForButton !== null) {
    const rawPressDiff = safeTime - prevForButton.pressTimeMs;
    if (rawPressDiff >= 0) {
      pressIntervalMs = roundTo(rawPressDiff, 1);
    }
    const releaseRef =
      prevForButton.releaseTimeMs !== null
        ? prevForButton.releaseTimeMs
        : prevForButton.pressTimeMs;
    const rawGap = safeTime - releaseRef;
    gapMs = rawGap >= 0 ? roundTo(rawGap, 1) : 0;
  }

  const nextIndex = events.length > 0 ? events[events.length - 1].index + 1 : 1;
  const entry: ClickEvent = {
    index: nextIndex,
    button,
    pressTimeMs: roundTo(safeTime, 1),
    releaseTimeMs: null,
    holdMs: null,
    gapMs,
    pressIntervalMs,
  };

  const combined = [...events, entry];
  return combined.length > maxEvents ? combined.slice(combined.length - maxEvents) : combined;
}

/**
 * Closes the most recent unreleased press event for the specified mouse button.
 */
export function recordMouseUp(
  events: readonly ClickEvent[],
  button: MouseButtonId,
  timeMs: number,
): ClickEvent[] {
  const safeTime = Number.isFinite(timeMs) && timeMs >= 0 ? timeMs : 0;
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const ev = events[i];
    if (ev.button === button && ev.releaseTimeMs === null) {
      const releaseTimeMs = Math.max(ev.pressTimeMs, roundTo(safeTime, 1));
      const holdMs = roundTo(releaseTimeMs - ev.pressTimeMs, 1);
      const copy = events.slice();
      copy[i] = { ...ev, releaseTimeMs, holdMs };
      return copy;
    }
  }
  return events.slice();
}

/**
 * Classifies each click against the active bounce fault threshold (40–120 ms).
 * Distinguishes press-bounce (short prior contact hold <= 30 ms) from release-bounce.
 */
export function classifyClicks(
  events: readonly ClickEvent[],
  thresholdMs: number = DEFAULT_THRESHOLD_MS,
): ClassifiedClick[] {
  const threshold = clampThresholdMs(thresholdMs);
  const lastHoldByButton = new Map<MouseButtonId, number | null>();

  return events.map((ev) => {
    const prevHold = lastHoldByButton.has(ev.button)
      ? (lastHoldByButton.get(ev.button) ?? null)
      : null;

    let isFault = false;
    let bounceKind: BounceKind = 'none';

    if (ev.gapMs !== null && Number.isFinite(ev.gapMs) && ev.gapMs >= 0 && ev.gapMs <= threshold) {
      isFault = true;
      bounceKind =
        prevHold !== null && prevHold <= PRESS_BOUNCE_HOLD_MS ? 'press-bounce' : 'release-bounce';
    }

    lastHoldByButton.set(ev.button, ev.holdMs);

    return {
      ...ev,
      isFault,
      bounceKind,
    };
  });
}

export function evaluateVerdict(totalCount: number, faultCount: number, failRate: number): VerdictTier {
  if (totalCount <= 0) return 'idle';
  if (faultCount <= 0) return 'pass';
  const rate = faultCount / totalCount;
  if (faultCount >= 2 || rate >= failRate) return 'failing';
  return 'watch';
}

export function combineVerdicts(a: VerdictTier, b: VerdictTier): VerdictTier {
  const rank: Record<VerdictTier, number> = {
    idle: 0,
    pass: 1,
    watch: 2,
    failing: 3,
  };
  return rank[a] >= rank[b] ? a : b;
}

export function computeClickSummary(
  classified: readonly ClassifiedClick[],
): ClickSummary {
  const byButton: ButtonStats[] = MOUSE_BUTTON_IDS.map((button) => {
    const items = classified.filter((c) => c.button === button);
    const totalClicks = items.length;
    const gaps: number[] = [];
    const holds: number[] = [];
    let faultCount = 0;
    let pressBounceCount = 0;
    let releaseBounceCount = 0;

    for (const item of items) {
      if (item.gapMs !== null && Number.isFinite(item.gapMs)) gaps.push(item.gapMs);
      if (item.holdMs !== null && Number.isFinite(item.holdMs)) holds.push(item.holdMs);
      if (item.isFault) {
        faultCount += 1;
        if (item.bounceKind === 'press-bounce') pressBounceCount += 1;
        else if (item.bounceKind === 'release-bounce') releaseBounceCount += 1;
      }
    }

    const minGapMs = gaps.length > 0 ? Math.min(...gaps) : null;
    const avgGapMs =
      gaps.length > 0 ? roundTo(gaps.reduce((acc, v) => acc + v, 0) / gaps.length, 1) : null;
    const avgHoldMs =
      holds.length > 0 ? roundTo(holds.reduce((acc, v) => acc + v, 0) / holds.length, 1) : null;
    const faultRate = totalClicks > 0 ? faultCount / totalClicks : 0;

    return {
      button,
      totalClicks,
      measuredGaps: gaps.length,
      faultCount,
      pressBounceCount,
      releaseBounceCount,
      faultRate,
      minGapMs,
      avgGapMs,
      avgHoldMs,
      verdict: evaluateVerdict(totalClicks, faultCount, 0.05),
    };
  });

  const allGaps: number[] = [];
  const allHolds: number[] = [];
  let faultCount = 0;
  let pressBounceCount = 0;
  let releaseBounceCount = 0;

  for (const item of classified) {
    if (item.gapMs !== null && Number.isFinite(item.gapMs)) allGaps.push(item.gapMs);
    if (item.holdMs !== null && Number.isFinite(item.holdMs)) allHolds.push(item.holdMs);
    if (item.isFault) {
      faultCount += 1;
      if (item.bounceKind === 'press-bounce') pressBounceCount += 1;
      else if (item.bounceKind === 'release-bounce') releaseBounceCount += 1;
    }
  }

  const totalClicks = classified.length;
  return {
    totalClicks,
    measuredGaps: allGaps.length,
    faultCount,
    pressBounceCount,
    releaseBounceCount,
    faultRate: totalClicks > 0 ? faultCount / totalClicks : 0,
    minGapMs: allGaps.length > 0 ? Math.min(...allGaps) : null,
    avgGapMs:
      allGaps.length > 0
        ? roundTo(allGaps.reduce((acc, v) => acc + v, 0) / allGaps.length, 1)
        : null,
    avgHoldMs:
      allHolds.length > 0
        ? roundTo(allHolds.reduce((acc, v) => acc + v, 0) / allHolds.length, 1)
        : null,
    maxGapMs: allGaps.length > 0 ? Math.max(...allGaps) : null,
    verdict: evaluateVerdict(totalClicks, faultCount, 0.05),
    byButton,
  };
}

/**
 * Records a wheel event and computes direction and inter-tick interval.
 * Returns null if both deltas are zero.
 */
export function recordScrollEvent(
  events: readonly ScrollEvent[],
  deltaY: number,
  deltaX: number,
  deltaMode: number,
  timeMs: number,
  maxEvents: number = MAX_SCROLL_EVENTS,
): ScrollEvent[] {
  const safeY = Number.isFinite(deltaY) ? deltaY : 0;
  const safeX = Number.isFinite(deltaX) ? deltaX : 0;
  if (safeY === 0 && safeX === 0) return events.slice();

  const safeTime = Number.isFinite(timeMs) && timeMs >= 0 ? timeMs : 0;
  const mode = normalizeScrollMode(deltaMode);

  let direction: ScrollDirection;
  if (Math.abs(safeY) >= Math.abs(safeX)) {
    direction = safeY < 0 ? 'up' : 'down';
  } else {
    direction = safeX < 0 ? 'left' : 'right';
  }

  const prev = events.length > 0 ? events[events.length - 1] : null;
  const intervalMs =
    prev !== null && safeTime >= prev.timeMs ? roundTo(safeTime - prev.timeMs, 1) : null;
  const nextIndex = prev !== null ? prev.index + 1 : 1;

  const entry: ScrollEvent = {
    index: nextIndex,
    timeMs: roundTo(safeTime, 1),
    deltaY: roundTo(safeY, 1),
    deltaX: roundTo(safeX, 1),
    deltaMode: mode,
    direction,
    intervalMs,
  };

  const combined = [...events, entry];
  return combined.length > maxEvents ? combined.slice(combined.length - maxEvents) : combined;
}

function areOpposite(a: ScrollDirection, b: ScrollDirection): boolean {
  return (
    (a === 'up' && b === 'down') ||
    (a === 'down' && b === 'up') ||
    (a === 'left' && b === 'right') ||
    (a === 'right' && b === 'left')
  );
}

function axisOf(dir: ScrollDirection): 'v' | 'h' {
  return dir === 'up' || dir === 'down' ? 'v' : 'h';
}

/**
 * Detects rotary encoder reverse-scroll glitches during continuous scrolling.
 * Flags rapid opposite-direction ticks that either snap right back (A -> B -> A)
 * or interrupt a steady streak of at least 2 same-direction ticks within glitchWindowMs.
 */
export function classifyScrollEvents(
  events: readonly ScrollEvent[],
  glitchWindowMs: number = SCROLL_GLITCH_WINDOW_MS,
): ClassifiedScrollEvent[] {
  const windowMs = Number.isFinite(glitchWindowMs) && glitchWindowMs > 0
    ? glitchWindowMs
    : SCROLL_GLITCH_WINDOW_MS;

  const result: ClassifiedScrollEvent[] = events.map((ev) => ({
    ...ev,
    isGlitch: false,
    expectedDirection: null,
  }));

  const vIndices: number[] = [];
  const hIndices: number[] = [];
  for (let i = 0; i < events.length; i += 1) {
    if (axisOf(events[i].direction) === 'v') vIndices.push(i);
    else hIndices.push(i);
  }

  for (const axisIndices of [vIndices, hIndices]) {
    let runDir: ScrollDirection | null = null;
    let runCount = 0;

    for (let pos = 0; pos < axisIndices.length; pos += 1) {
      const idx = axisIndices[pos];
      const curr = events[idx];
      const prevIdx = pos > 0 ? axisIndices[pos - 1] : -1;
      const nextIdx = pos + 1 < axisIndices.length ? axisIndices[pos + 1] : -1;
      const prev = prevIdx >= 0 ? events[prevIdx] : null;
      const next = nextIdx >= 0 ? events[nextIdx] : null;

      if (prev !== null && areOpposite(curr.direction, prev.direction)) {
        const dtPrev = curr.timeMs - prev.timeMs;
        const dtNext = next !== null ? next.timeMs - curr.timeMs : Infinity;
        const snapsBack =
          next !== null && next.direction === prev.direction && dtNext <= SCROLL_RETURN_WINDOW_MS;
        const interruptsStreak = runDir === prev.direction && runCount >= 2;

        if (dtPrev >= 0 && dtPrev <= windowMs && (snapsBack || interruptsStreak)) {
          result[idx] = {
            ...curr,
            isGlitch: true,
            expectedDirection: prev.direction,
          };
          // Keep streak intact across an isolated encoder bounce glitch
          continue;
        }
      }

      if (curr.direction === runDir) {
        runCount += 1;
      } else {
        runDir = curr.direction;
        runCount = 1;
      }
    }
  }

  return result;
}

export function computeScrollSummary(
  classified: readonly ClassifiedScrollEvent[],
): ScrollSummary {
  let upCount = 0;
  let downCount = 0;
  let leftCount = 0;
  let rightCount = 0;
  let totalAbsPixels = 0;
  let glitchCount = 0;
  let verticalReversals = 0;
  const intervals: number[] = [];

  let prevVertical: ScrollDirection | null = null;

  for (const ev of classified) {
    if (ev.direction === 'up') upCount += 1;
    else if (ev.direction === 'down') downCount += 1;
    else if (ev.direction === 'left') leftCount += 1;
    else rightCount += 1;

    const px =
      ev.direction === 'up' || ev.direction === 'down'
        ? scrollDeltaToPixels(ev.deltaY, ev.deltaMode)
        : scrollDeltaToPixels(ev.deltaX, ev.deltaMode);
    totalAbsPixels += Math.abs(px);

    if (ev.isGlitch) glitchCount += 1;
    if (ev.intervalMs !== null && Number.isFinite(ev.intervalMs)) {
      intervals.push(ev.intervalMs);
    }

    if (ev.direction === 'up' || ev.direction === 'down') {
      if (prevVertical !== null && prevVertical !== ev.direction) {
        verticalReversals += 1;
      }
      prevVertical = ev.direction;
    }
  }

  const totalNotches = classified.length;
  return {
    totalNotches,
    upCount,
    downCount,
    leftCount,
    rightCount,
    totalAbsPixels: Math.round(totalAbsPixels),
    glitchCount,
    glitchRate: totalNotches > 0 ? glitchCount / totalNotches : 0,
    verticalReversals,
    avgIntervalMs:
      intervals.length > 0
        ? roundTo(intervals.reduce((acc, v) => acc + v, 0) / intervals.length, 1)
        : null,
    verdict: evaluateVerdict(totalNotches, glitchCount, 0.04),
  };
}

/**
 * Deterministic demo trace builder for SSR preview and side-by-side comparison.
 */
export function buildDemoTrace(profile: DemoProfileId): {
  clicks: ClickEvent[];
  scrolls: ScrollEvent[];
} {
  if (profile === 'healthy-switch') {
    const clickSpecs: readonly [MouseButtonId, number, number][] = [
      // [button, gapBeforeMs (0 for first), holdMs]
      [0, 0, 78],
      [0, 185, 82],
      [0, 162, 74],
      [0, 210, 88],
      [0, 148, 79],
      [0, 175, 81],
      [2, 0, 90],
      [2, 195, 85],
      [2, 168, 77],
      [1, 0, 96],
      [1, 224, 92],
      [3, 0, 84],
      [3, 240, 86],
      [4, 0, 83],
      [4, 215, 80],
      [0, 156, 76],
      [0, 192, 84],
      [0, 164, 79],
    ];
    const scrollSpecs: readonly [number, number][] = [
      [100, 62],
      [100, 58],
      [100, 65],
      [100, 60],
      [100, 55],
      [100, 68],
      [100, 61],
      [100, 59],
      [100, 64],
      [-100, 320],
      [-100, 60],
      [-100, 57],
      [-100, 63],
      [-100, 61],
      [-100, 58],
      [-100, 66],
    ];
    return {
      clicks: synthesizeClicks(clickSpecs),
      scrolls: synthesizeScrolls(scrollSpecs),
    };
  }

  if (profile === 'failing-omron') {
    const clickSpecs: readonly [MouseButtonId, number, number][] = [
      [0, 0, 82],
      [0, 172, 85],
      // Release-bounce fault (prev hold 85 ms > 30 ms, gap 34 ms)
      [0, 34, 17],
      // Press-bounce fault immediately after brief contact (prev hold 17 ms <= 30 ms, gap 19 ms)
      [0, 19, 78],
      [0, 196, 80],
      [0, 154, 83],
      // Second release-bounce fault (prev hold 83 ms, gap 42 ms)
      [0, 42, 74],
      [0, 188, 79],
      [0, 166, 81],
      // Third press-bounce sequence (short hold 16 ms -> gap 24 ms)
      [0, 175, 16],
      [0, 24, 76],
      [0, 160, 84],
      // Other switches remain healthy for comparison
      [2, 0, 88],
      [2, 182, 81],
      [2, 165, 84],
      [1, 0, 94],
      [1, 218, 90],
      [3, 0, 82],
      [3, 206, 78],
      [4, 0, 85],
    ];
    const scrollSpecs: readonly [number, number][] = [
      [100, 64],
      [100, 60],
      [100, 58],
      [100, 62],
      [100, 65],
      [100, 59],
      [100, 61],
      [100, 57],
      [-100, 340],
      [-100, 63],
      [-100, 60],
      [-100, 58],
      [-100, 62],
      [-100, 64],
    ];
    return {
      clicks: synthesizeClicks(clickSpecs),
      scrolls: synthesizeScrolls(scrollSpecs),
    };
  }

  // glitchy-encoder
  const clickSpecs: readonly [MouseButtonId, number, number][] = [
    [0, 0, 80],
    [0, 178, 82],
    [0, 164, 76],
    [0, 192, 84],
    [0, 155, 79],
    [2, 0, 86],
    [2, 188, 83],
    [1, 0, 95],
    [1, 212, 91],
    [3, 0, 81],
    [4, 0, 84],
  ];
  const scrollSpecs: readonly [number, number][] = [
    [100, 62],
    [100, 58],
    [100, 60],
    // Glitch #1: sudden opposite Up tick inside Down burst
    [-100, 48],
    [100, 54],
    [100, 61],
    [100, 59],
    [100, 63],
    // Glitch #2: rapid opposite Up tick
    [-100, 44],
    [100, 56],
    [100, 60],
    [100, 58],
    // Glitch #3: rapid opposite Up tick
    [-100, 52],
    [100, 62],
    [100, 65],
    [-100, 360],
    [-100, 61],
    [-100, 57],
    [-100, 59],
    // Glitch #4: sudden opposite Down tick inside Up burst
    [100, 46],
    [-100, 55],
    [-100, 60],
    [-100, 62],
    [-100, 58],
  ];
  return {
    clicks: synthesizeClicks(clickSpecs),
    scrolls: synthesizeScrolls(scrollSpecs),
  };
}

function synthesizeClicks(specs: readonly [MouseButtonId, number, number][]): ClickEvent[] {
  let events: ClickEvent[] = [];
  const nextTimeByButton = new Map<MouseButtonId, number>();
  let globalClock = 1000;

  for (const [button, gapBeforeMs, holdMs] of specs) {
    const prevRelease = nextTimeByButton.get(button);
    let pressTime: number;
    if (prevRelease === undefined) {
      pressTime = globalClock;
      globalClock += holdMs + 140;
    } else {
      pressTime = prevRelease + gapBeforeMs;
      globalClock = Math.max(globalClock, pressTime + holdMs + 80);
    }
    const releaseTime = pressTime + holdMs;
    events = recordMouseDown(events, button, pressTime);
    events = recordMouseUp(events, button, releaseTime);
    nextTimeByButton.set(button, releaseTime);
  }
  return events;
}

function synthesizeScrolls(specs: readonly [number, number][]): ScrollEvent[] {
  let events: ScrollEvent[] = [];
  let clock = 1000;
  for (const [deltaY, dt] of specs) {
    clock += dt;
    events = recordScrollEvent(events, deltaY, 0, 0, clock);
  }
  return events;
}

export function exportEventsToCsv(
  clicks: readonly ClassifiedClick[],
  scrolls: readonly ClassifiedScrollEvent[],
): string {
  const lines: string[] = [
    'type,index,timestamp_ms,button_or_dir,hold_or_delta_px,gap_or_interval_ms,fault_or_glitch,detail',
  ];
  for (const c of clicks) {
    lines.push(
      [
        'click',
        c.index,
        c.pressTimeMs.toFixed(1),
        buttonCode(c.button),
        c.holdMs !== null ? c.holdMs.toFixed(1) : '',
        c.gapMs !== null ? c.gapMs.toFixed(1) : '',
        c.isFault ? 'true' : 'false',
        c.bounceKind,
      ].join(','),
    );
  }
  for (const s of scrolls) {
    const px =
      s.direction === 'up' || s.direction === 'down'
        ? scrollDeltaToPixels(s.deltaY, s.deltaMode)
        : scrollDeltaToPixels(s.deltaX, s.deltaMode);
    lines.push(
      [
        'scroll',
        s.index,
        s.timeMs.toFixed(1),
        s.direction,
        px.toFixed(1),
        s.intervalMs !== null ? s.intervalMs.toFixed(1) : '',
        s.isGlitch ? 'true' : 'false',
        s.isGlitch && s.expectedDirection ? `expected_${s.expectedDirection}` : 'normal',
      ].join(','),
    );
  }
  return lines.join('\n');
}

function buttonCode(button: MouseButtonId): string {
  switch (button) {
    case 0:
      return 'left';
    case 1:
      return 'middle';
    case 2:
      return 'right';
    case 3:
      return 'back_x1';
    case 4:
      return 'forward_x2';
  }
}

export function formatRmaReport(
  clickSummary: ClickSummary,
  scrollSummary: ScrollSummary,
  thresholdMs: number,
  labels: ReportLabels,
): string {
  const fmtMs = (v: number | null) => (v !== null ? `${v.toFixed(1)} ${labels.msUnit}` : '—');
  const fmtPct = (fraction: number) => `${(fraction * 100).toFixed(1)}%`;

  const lines: string[] = [
    labels.title,
    '='.repeat(Math.max(24, labels.title.length)),
    `${labels.sourceLabel}: ${labels.sourceValue}`,
    `${labels.thresholdLabel}: ${thresholdMs} ${labels.msUnit}`,
    `${labels.overallVerdictLabel}: ${labels.overallVerdictValue}`,
    '',
    `[${labels.clickSectionTitle}]`,
    `${labels.totalClicksLabel}: ${clickSummary.totalClicks}`,
    `${labels.faultClicksLabel}: ${clickSummary.faultCount} (${labels.pressBounceLabel}: ${clickSummary.pressBounceCount}, ${labels.releaseBounceLabel}: ${clickSummary.releaseBounceCount})`,
    `${labels.faultRateLabel}: ${fmtPct(clickSummary.faultRate)}`,
    `${labels.minGapLabel}: ${fmtMs(clickSummary.minGapMs)}`,
    `${labels.avgGapLabel}: ${fmtMs(clickSummary.avgGapMs)}`,
    `${labels.avgHoldLabel}: ${fmtMs(clickSummary.avgHoldMs)}`,
    `${labels.clickVerdictLabel}: ${labels.clickVerdictValue}`,
  ];

  for (const btn of clickSummary.byButton) {
    if (btn.totalClicks > 0) {
      lines.push(
        `  - ${labels.buttonNames[btn.button]}: ${btn.totalClicks} ${labels.reportClicksUnit}, ${btn.faultCount} ${labels.reportFaultsUnit} (${fmtPct(btn.faultRate)}), ${labels.reportMinShort} ${fmtMs(btn.minGapMs)}`,
      );
    }
  }

  lines.push(
    '',
    `[${labels.scrollSectionTitle}]`,
    `${labels.totalNotchesLabel}: ${scrollSummary.totalNotches}`,
    `${labels.upDownLabel}: ${scrollSummary.upCount} / ${scrollSummary.downCount}`,
    `${labels.totalPixelsLabel}: ${scrollSummary.totalAbsPixels} ${labels.pxUnit}`,
    `${labels.glitchesLabel}: ${scrollSummary.glitchCount}`,
    `${labels.glitchRateLabel}: ${fmtPct(scrollSummary.glitchRate)}`,
    `${labels.scrollVerdictLabel}: ${labels.scrollVerdictValue}`,
  );

  return lines.join('\n');
}

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}
