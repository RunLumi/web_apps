import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  IconActivity,
  IconAlertTriangle,
  IconCheck,
  IconClipboard,
  IconClock,
  IconEye,
  IconFocusCentered,
  IconHandClick,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  AIM_TARGET_COUNT,
  AIM_TARGET_SIZES,
  DEFAULT_ARENA_HEIGHT,
  DEFAULT_ARENA_WIDTH,
  REACTION_SET_OPTIONS,
  buildDistributionCurve,
  computeAimStats,
  computeReactionStats,
  computeWaitDelayMs,
  exportHistoryToCsv,
  formatResultCardText,
  generateNextTargetPosition,
  historyReducer,
  type AimTargetSize,
  type BenchmarkMode,
  type ReactionSetSize,
  type ReactionTier,
  type ReferenceMarkerId,
  type ResultCardLabels,
  type SessionRecord,
  type TargetPosition,
  validateReactionTrial,
} from './benchmark';

type ReactionPhase =
  | 'idle'
  | 'waiting'
  | 'go'
  | 'too_soon'
  | 'trial_result'
  | 'complete';

type AimPhase = 'idle' | 'playing' | 'complete';

const AIM_SIZE_OPTIONS: readonly AimTargetSize[] = ['small', 'medium', 'large'];

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function makeSeed(): number {
  const base = Date.now() & 0xffffffff;
  const jitter = Math.floor(Math.random() * 0xffffffff);
  return (base ^ jitter) >>> 0;
}

function formatNumber(lang: AppProps['lang'], value: number, decimals = 0): string {
  try {
    return new Intl.NumberFormat(lang, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value);
  } catch {
    return value.toFixed(decimals);
  }
}

function formatPercent(lang: AppProps['lang'], fraction: number): string {
  const safe = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0;
  try {
    return new Intl.NumberFormat(lang, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(safe);
  } catch {
    return `${(safe * 100).toFixed(1)}%`;
  }
}

function getTierLabel(ui: Record<string, string>, tier: ReactionTier): string {
  switch (tier) {
    case 'elite':
      return ui.tierElite;
    case 'fast':
      return ui.tierFast;
    case 'average':
      return ui.tierAverage;
    case 'relaxed':
      return ui.tierRelaxed;
    case 'slow':
      return ui.tierSlow;
  }
}

function getMarkerLabel(ui: Record<string, string>, id: ReferenceMarkerId | 'user'): string {
  switch (id) {
    case 'esports':
      return ui.markerEsports;
    case 'average':
      return ui.markerAverage;
    case 'relaxed':
      return ui.markerRelaxed;
    case 'user':
      return ui.markerYou;
  }
}

function getAimSizeLabel(ui: Record<string, string>, size: AimTargetSize): string {
  switch (size) {
    case 'small':
      return ui.sizeSmall;
    case 'medium':
      return ui.sizeMedium;
    case 'large':
      return ui.sizeLarge;
  }
}

const REFERENCE_TIERS: {
  tier: ReactionTier;
  range: string;
  profileKey: string;
  accent: string;
}[] = [
  { tier: 'elite', range: '< 190', profileKey: 'profileElite', accent: '#047857' },
  { tier: 'fast', range: '190–229', profileKey: 'profileFast', accent: '#0f766e' },
  { tier: 'average', range: '230–279', profileKey: 'profileAverage', accent: '#1d4ed8' },
  { tier: 'relaxed', range: '280–339', profileKey: 'profileRelaxed', accent: '#b45309' },
  { tier: 'slow', range: '340+', profileKey: 'profileSlow', accent: '#9f1239' },
];

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<BenchmarkMode>('reaction');

  // Reaction mode state
  const [trialTarget, setTrialTarget] = useState<ReactionSetSize>(5);
  const [reactionPhase, setReactionPhase] = useState<ReactionPhase>('idle');
  const [trialsMs, setTrialsMs] = useState<number[]>([]);
  const [falseStarts, setFalseStarts] = useState(0);
  const [lastTrialMs, setLastTrialMs] = useState<number | null>(null);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);

  // Aim mode state
  const [aimSize, setAimSize] = useState<AimTargetSize>('medium');
  const [aimPhase, setAimPhase] = useState<AimPhase>('idle');
  const [target, setTarget] = useState<TargetPosition | null>(null);
  const [aimHits, setAimHits] = useState(0);
  const [aimMisses, setAimMisses] = useState(0);
  const [aimCurrentStreak, setAimCurrentStreak] = useState(0);
  const [aimHitTimesMs, setAimHitTimesMs] = useState<number[]>([]);
  const [aimDistancesPx, setAimDistancesPx] = useState<number[]>([]);
  const [aimHitFlags, setAimHitFlags] = useState<boolean[]>([]);
  const [aimTotalDurationMs, setAimTotalDurationMs] = useState(0);
  const [missFlash, setMissFlash] = useState(false);

  // History state (in-memory only)
  const [history, dispatchHistory] = useReducer(historyReducer, []);

  // Refs for accurate low-latency timing and safe cleanup
  const waitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const missFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reactionGoAtRef = useRef<number>(0);
  const reactionPhaseRef = useRef<ReactionPhase>('idle');
  const trialsRef = useRef<number[]>([]);
  const falseStartsRef = useRef<number>(0);
  const trialTargetRef = useRef<ReactionSetSize>(5);
  const sessionSeqRef = useRef<number>(1);

  const aimArenaRef = useRef<HTMLDivElement | null>(null);
  const arenaDimsRef = useRef<{ width: number; height: number }>({
    width: DEFAULT_ARENA_WIDTH,
    height: DEFAULT_ARENA_HEIGHT,
  });
  const aimSeedRef = useRef<number>(123456789);
  const aimStartAtRef = useRef<number>(0);
  const aimTargetShownAtRef = useRef<number>(0);
  const aimHitsRef = useRef<number>(0);
  const aimMissesRef = useRef<number>(0);
  const aimHitTimesRef = useRef<number[]>([]);
  const aimDistancesRef = useRef<number[]>([]);
  const aimHitFlagsRef = useRef<boolean[]>([]);
  const aimTargetRef = useRef<TargetPosition | null>(null);

  reactionPhaseRef.current = reactionPhase;
  trialTargetRef.current = trialTarget;

  const clearWaitTimer = useCallback(() => {
    if (waitTimerRef.current !== null) {
      clearTimeout(waitTimerRef.current);
      waitTimerRef.current = null;
    }
  }, []);

  const clearMissFlashTimer = useCallback(() => {
    if (missFlashTimerRef.current !== null) {
      clearTimeout(missFlashTimerRef.current);
      missFlashTimerRef.current = null;
    }
  }, []);

  // Cleanup all timers on unmount
  useEffect(() => {
    return () => {
      clearWaitTimer();
      clearMissFlashTimer();
    };
  }, [clearWaitTimer, clearMissFlashTimer]);

  // Measure aim arena dimensions responsively
  const readArenaDims = useCallback((): { width: number; height: number } => {
    const el = aimArenaRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width >= 160 && rect.height >= 160) {
        const dims = { width: Math.floor(rect.width), height: Math.floor(rect.height) };
        arenaDimsRef.current = dims;
        return dims;
      }
    }
    return arenaDimsRef.current;
  }, []);

  useEffect(() => {
    if (mode !== 'aim') return;
    readArenaDims();
    const el = aimArenaRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      readArenaDims();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [mode, readArenaDims]);

  const recordSession = useCallback((record: SessionRecord) => {
    dispatchHistory({ type: 'add', record });
  }, []);

  const nextRecordId = useCallback((prefix: string): string => {
    const seq = sessionSeqRef.current;
    sessionSeqRef.current += 1;
    return `${prefix}-${Date.now()}-${seq}`;
  }, []);

  // Reaction mode transitions
  const armWaitPhase = useCallback(() => {
    clearWaitTimer();
    setAlertMessage(null);
    setReactionPhase('waiting');
    reactionPhaseRef.current = 'waiting';
    const delay = computeWaitDelayMs(Math.random());
    waitTimerRef.current = setTimeout(() => {
      waitTimerRef.current = null;
      reactionGoAtRef.current = nowMs();
      reactionPhaseRef.current = 'go';
      setReactionPhase('go');
    }, delay);
  }, [clearWaitTimer]);

  const resetReaction = useCallback(() => {
    clearWaitTimer();
    setAlertMessage(null);
    trialsRef.current = [];
    falseStartsRef.current = 0;
    setTrialsMs([]);
    setFalseStarts(0);
    setLastTrialMs(null);
    reactionPhaseRef.current = 'idle';
    setReactionPhase('idle');
  }, [clearWaitTimer]);

  const triggerReactionInput = useCallback(() => {
    const phase = reactionPhaseRef.current;

    if (phase === 'idle' || phase === 'complete') {
      trialsRef.current = [];
      falseStartsRef.current = 0;
      setTrialsMs([]);
      setFalseStarts(0);
      setLastTrialMs(null);
      armWaitPhase();
      return;
    }

    if (phase === 'too_soon' || phase === 'trial_result') {
      armWaitPhase();
      return;
    }

    if (phase === 'waiting') {
      clearWaitTimer();
      falseStartsRef.current += 1;
      setFalseStarts(falseStartsRef.current);
      reactionPhaseRef.current = 'too_soon';
      setReactionPhase('too_soon');
      return;
    }

    if (phase === 'go') {
      const elapsed = nowMs() - reactionGoAtRef.current;
      const check = validateReactionTrial(elapsed);
      if (!check.ok) {
        setAlertMessage(ui.errInvalidTrial);
        armWaitPhase();
        return;
      }

      const value = check.value;
      const nextTrials = [...trialsRef.current, value];
      trialsRef.current = nextTrials;
      setTrialsMs(nextTrials);
      setLastTrialMs(value);

      if (nextTrials.length >= trialTargetRef.current) {
        reactionPhaseRef.current = 'complete';
        setReactionPhase('complete');
        const finalStats = computeReactionStats(nextTrials, falseStartsRef.current);
        if (finalStats) {
          recordSession({
            id: nextRecordId('rx'),
            timestampIso: new Date().toISOString(),
            kind: 'reaction',
            trialCount: finalStats.count,
            medianMs: finalStats.medianMs,
            meanMs: finalStats.meanMs,
            trimmedMeanMs: finalStats.trimmedMeanMs,
            minMs: finalStats.minMs,
            maxMs: finalStats.maxMs,
            stdDevMs: finalStats.stdDevMs,
            falseStarts: finalStats.falseStarts,
            penaltyMs: finalStats.penaltyMs,
            fasterThanFraction: finalStats.fasterThanFraction,
            trialsMs: nextTrials,
          });
        }
      } else {
        reactionPhaseRef.current = 'trial_result';
        setReactionPhase('trial_result');
      }
    }
  }, [armWaitPhase, clearWaitTimer, nextRecordId, recordSession, ui.errInvalidTrial]);

  // Global Space key handler for Reaction mode (avoids scroll during test)
  useEffect(() => {
    if (mode !== 'reaction') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (e.repeat) return;
      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (tag === 'button' && targetEl?.getAttribute('data-arena-control') !== 'true') {
        return;
      }
      e.preventDefault();
      triggerReactionInput();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, triggerReactionInput]);

  // Aim mode transitions
  const resetAim = useCallback(() => {
    clearMissFlashTimer();
    setMissFlash(false);
    aimHitsRef.current = 0;
    aimMissesRef.current = 0;
    aimHitTimesRef.current = [];
    aimDistancesRef.current = [];
    aimHitFlagsRef.current = [];
    aimTargetRef.current = null;
    setAimHits(0);
    setAimMisses(0);
    setAimCurrentStreak(0);
    setAimHitTimesMs([]);
    setAimDistancesPx([]);
    setAimHitFlags([]);
    setAimTotalDurationMs(0);
    setTarget(null);
    setAimPhase('idle');
  }, [clearMissFlashTimer]);

  const startAim = useCallback(() => {
    clearMissFlashTimer();
    setMissFlash(false);
    const dims = readArenaDims();
    const sizePx = AIM_TARGET_SIZES[aimSize];
    const seed = makeSeed();
    const first = generateNextTargetPosition({
      arenaWidth: dims.width,
      arenaHeight: dims.height,
      targetSizePx: sizePx,
      seed,
      previous: null,
    });
    aimSeedRef.current = first.nextSeed;
    aimTargetRef.current = first;
    aimHitsRef.current = 0;
    aimMissesRef.current = 0;
    aimHitTimesRef.current = [];
    aimDistancesRef.current = [];
    aimHitFlagsRef.current = [];
    const ts = nowMs();
    aimStartAtRef.current = ts;
    aimTargetShownAtRef.current = ts;

    setAimHits(0);
    setAimMisses(0);
    setAimCurrentStreak(0);
    setAimHitTimesMs([]);
    setAimDistancesPx([]);
    setAimHitFlags([]);
    setAimTotalDurationMs(0);
    setTarget(first);
    setAimPhase('playing');
  }, [aimSize, clearMissFlashTimer, readArenaDims]);

  const handleAimHit = useCallback(() => {
    if (aimPhase !== 'playing' || !aimTargetRef.current) return;
    const ts = nowMs();
    const deltaMs = Math.max(1, Math.round((ts - aimTargetShownAtRef.current) * 10) / 10);
    const prevTarget = aimTargetRef.current;

    const nextHits = aimHitsRef.current + 1;
    const nextHitTimes = [...aimHitTimesRef.current, deltaMs];
    const nextDistances = [...aimDistancesRef.current, prevTarget.distancePx];
    const nextFlags = [...aimHitFlagsRef.current, true];

    aimHitsRef.current = nextHits;
    aimHitTimesRef.current = nextHitTimes;
    aimDistancesRef.current = nextDistances;
    aimHitFlagsRef.current = nextFlags;

    setAimHits(nextHits);
    setAimHitTimesMs(nextHitTimes);
    setAimDistancesPx(nextDistances);
    setAimHitFlags(nextFlags);
    setAimCurrentStreak((s) => s + 1);

    if (nextHits >= AIM_TARGET_COUNT) {
      const totalMs = Math.max(1, ts - aimStartAtRef.current);
      setAimTotalDurationMs(totalMs);
      setTarget(null);
      aimTargetRef.current = null;
      setAimPhase('complete');

      const finalStats = computeAimStats({
        hits: nextHits,
        misses: aimMissesRef.current,
        hitTimesMs: nextHitTimes,
        distancesPx: nextDistances,
        hitFlags: nextFlags,
        totalDurationMs: totalMs,
      });

      recordSession({
        id: nextRecordId('aim'),
        timestampIso: new Date().toISOString(),
        kind: 'aim',
        targetSize: aimSize,
        targetSizePx: AIM_TARGET_SIZES[aimSize],
        hits: finalStats.hits,
        misses: finalStats.misses,
        accuracy: finalStats.accuracy,
        avgTimeToHitMs: finalStats.avgTimeToHitMs,
        medianTimeToHitMs: finalStats.medianTimeToHitMs,
        targetsPerSec: finalStats.targetsPerSec,
        distanceNormalizedSpeedPxPerMs: finalStats.distanceNormalizedSpeedPxPerMs,
        bestStreak: finalStats.bestStreak,
        totalDurationMs: finalStats.totalDurationMs,
      });
      return;
    }

    const dims = readArenaDims();
    const sizePx = AIM_TARGET_SIZES[aimSize];
    const next = generateNextTargetPosition({
      arenaWidth: dims.width,
      arenaHeight: dims.height,
      targetSizePx: sizePx,
      seed: aimSeedRef.current,
      previous: { cx: prevTarget.cx, cy: prevTarget.cy },
    });
    aimSeedRef.current = next.nextSeed;
    aimTargetRef.current = next;
    aimTargetShownAtRef.current = ts;
    setTarget(next);
  }, [aimPhase, aimSize, nextRecordId, readArenaDims, recordSession]);

  const handleAimMiss = useCallback(() => {
    if (aimPhase !== 'playing') return;
    const nextMisses = aimMissesRef.current + 1;
    const nextFlags = [...aimHitFlagsRef.current, false];
    aimMissesRef.current = nextMisses;
    aimHitFlagsRef.current = nextFlags;
    setAimMisses(nextMisses);
    setAimHitFlags(nextFlags);
    setAimCurrentStreak(0);
    setMissFlash(true);
    clearMissFlashTimer();
    missFlashTimerRef.current = setTimeout(() => {
      setMissFlash(false);
    }, 180);
  }, [aimPhase, clearMissFlashTimer]);

  const switchMode = useCallback(
    (nextMode: BenchmarkMode) => {
      if (nextMode === mode) return;
      clearWaitTimer();
      clearMissFlashTimer();
      setMode(nextMode);
      resetReaction();
      resetAim();
    },
    [clearMissFlashTimer, clearWaitTimer, mode, resetAim, resetReaction],
  );

  const reactionStats = useMemo(
    () => computeReactionStats(trialsMs, falseStarts),
    [trialsMs, falseStarts],
  );

  const aimStats = useMemo(
    () =>
      computeAimStats({
        hits: aimHits,
        misses: aimMisses,
        hitTimesMs: aimHitTimesMs,
        distancesPx: aimDistancesPx,
        hitFlags: aimHitFlags,
        totalDurationMs: aimTotalDurationMs,
      }),
    [aimDistancesPx, aimHitFlags, aimHitTimesMs, aimHits, aimMisses, aimTotalDurationMs],
  );

  const latestReactionRecord = useMemo(
    () => history.find((item) => item.kind === 'reaction') ?? null,
    [history],
  );

  const activeCurveMs = useMemo(() => {
    if (reactionStats) return reactionStats.medianMs;
    if (latestReactionRecord && latestReactionRecord.kind === 'reaction') {
      return latestReactionRecord.medianMs;
    }
    return null;
  }, [latestReactionRecord, reactionStats]);

  const curve = useMemo(
    () => buildDistributionCurve({ userMs: activeCurveMs }),
    [activeCurveMs],
  );

  const barValues = mode === 'reaction' ? trialsMs : aimHitTimesMs;
  const barAverage = useMemo(() => {
    if (barValues.length === 0) return null;
    if (mode === 'reaction') return reactionStats?.medianMs ?? null;
    return aimStats.avgTimeToHitMs > 0 ? aimStats.avgTimeToHitMs : null;
  }, [aimStats.avgTimeToHitMs, barValues.length, mode, reactionStats]);

  const barChart = useMemo(() => {
    const width = 520;
    const height = 220;
    const padLeft = 42;
    const padRight = 18;
    const padTop = 24;
    const padBottom = 34;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const baselineY = padTop + plotH;

    const refMax = mode === 'reaction' ? 350 : 650;
    const dataMax = barValues.length > 0 ? Math.max(...barValues) : 0;
    const maxVal = Math.max(refMax, Math.ceil((dataMax * 1.15) / 50) * 50);

    const step = maxVal <= 400 ? 100 : maxVal <= 800 ? 200 : 250;
    const yTicks: { value: number; y: number }[] = [];
    for (let v = 0; v <= maxVal; v += step) {
      yTicks.push({ value: v, y: baselineY - (v / maxVal) * plotH });
    }

    const slotCount = Math.max(barValues.length, mode === 'reaction' ? trialTarget : 6);
    const slotW = plotW / slotCount;
    const barW = Math.min(36, Math.max(6, slotW * 0.68));

    const bars = barValues.map((val, idx) => {
      const h = Math.max(3, (val / maxVal) * plotH);
      return {
        index: idx,
        value: val,
        x: padLeft + idx * slotW + (slotW - barW) / 2,
        y: baselineY - h,
        width: barW,
        height: h,
      };
    });

    const avgY = barAverage !== null ? baselineY - Math.min(1, barAverage / maxVal) * plotH : null;

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotW,
      baselineY,
      maxVal,
      yTicks,
      bars,
      avgY,
    };
  }, [barAverage, barValues, mode, trialTarget]);

  const cardLabels: ResultCardLabels = useMemo(
    () => ({
      titleReaction: ui.cardTitleReaction,
      titleAim: ui.cardTitleAim,
      median: ui.statMedian,
      mean: ui.statMean,
      trimmedMean: ui.statTrimmedMean,
      minMax: ui.statMinMax,
      stdDev: ui.statStdDev,
      falseStarts: ui.statFalseStarts,
      fasterThan: ui.statFasterThan,
      trials: ui.cardTrials,
      avgTimeToHit: ui.statAvgTtk,
      accuracy: ui.statAccuracy,
      hitsMisses: ui.statHitsMisses,
      effectiveSpeed: ui.statEffectiveSpeed,
      distanceSpeed: ui.statDistanceSpeed,
      bestStreak: ui.statBestStreak,
      msUnit: ui.msUnit,
      tpsUnit: ui.tpsUnit,
      pxPerMsUnit: ui.pxPerMsUnit,
      pxUnit: ui.pxUnit,
    }),
    [ui],
  );

  const latestRecord = history[0] ?? null;
  const resultCardText = useMemo(
    () => (latestRecord ? formatResultCardText(latestRecord, cardLabels) : ''),
    [cardLabels, latestRecord],
  );
  const csvText = useMemo(
    () => (history.length > 0 ? exportHistoryToCsv(history) : ''),
    [history],
  );

  // Colorblind-safe reaction arena theme (distinct bg + border style + icon + text)
  const arenaTheme = useMemo(() => {
    switch (reactionPhase) {
      case 'waiting':
        return {
          bg: '#b45309',
          color: '#ffffff',
          border: '3px solid #fde68a',
          shadow: '0 0 0 3px rgba(180, 83, 9, 0.28)',
        };
      case 'go':
        return {
          bg: '#047857',
          color: '#ffffff',
          border: '4px double #d1fae5',
          shadow: '0 0 0 4px rgba(4, 120, 87, 0.35)',
        };
      case 'too_soon':
        return {
          bg: '#9f1239',
          color: '#ffffff',
          border: '3px dashed #fecdd3',
          shadow: '0 0 0 3px rgba(159, 18, 57, 0.28)',
        };
      case 'trial_result':
        return {
          bg: '#1d4ed8',
          color: '#ffffff',
          border: '3px solid #bfdbfe',
          shadow: 'none',
        };
      case 'complete':
        return {
          bg: '#0f766e',
          color: '#ffffff',
          border: '3px solid #99f6e4',
          shadow: 'none',
        };
      case 'idle':
      default:
        return {
          bg: '#1e293b',
          color: '#f8fafc',
          border: '2px dashed #64748b',
          shadow: 'none',
        };
    }
  }, [reactionPhase]);

  const activeArenaIcon = useMemo(() => {
    switch (reactionPhase) {
      case 'waiting':
        return <IconClock size={48} aria-hidden />;
      case 'go':
        return <IconCheck size={54} aria-hidden />;
      case 'too_soon':
        return <IconAlertTriangle size={48} aria-hidden />;
      case 'trial_result':
        return <IconSparkles size={46} aria-hidden />;
      case 'complete':
        return <IconActivity size={48} aria-hidden />;
      case 'idle':
      default:
        return <IconHandClick size={48} aria-hidden />;
    }
  }, [reactionPhase]);

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      {/* Top Mode & Config Controls */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <div className="actions" role="group" aria-label={ui.modeSwitcherLabel} style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <button
              type="button"
              className={mode === 'reaction' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'reaction'}
              onClick={() => switchMode('reaction')}
            >
              <IconEye size={17} aria-hidden />
              {ui.modeReaction}
            </button>
            <button
              type="button"
              className={mode === 'aim' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'aim'}
              onClick={() => switchMode('aim')}
            >
              <IconFocusCentered size={17} aria-hidden />
              {ui.modeAim}
            </button>
          </div>

          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            {mode === 'reaction' ? (
              <div className="actions" role="group" aria-label={ui.trialsLabel} style={{ gap: '0.35rem' }}>
                {REACTION_SET_OPTIONS.map((count) => (
                  <button
                    key={count}
                    type="button"
                    className={trialTarget === count ? 'btn primary' : 'btn'}
                    aria-pressed={trialTarget === count}
                    onClick={() => {
                      setTrialTarget(count);
                      trialTargetRef.current = count;
                      resetReaction();
                    }}
                    style={{ fontSize: '0.85rem', padding: '0.38rem 0.65rem' }}
                  >
                    {count === 5 ? ui.trials5 : ui.trials10}
                  </button>
                ))}
              </div>
            ) : (
              <div className="actions" role="group" aria-label={ui.targetSizeLabel} style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
                {AIM_SIZE_OPTIONS.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    className={aimSize === sz ? 'btn primary' : 'btn'}
                    aria-pressed={aimSize === sz}
                    onClick={() => {
                      setAimSize(sz);
                      if (aimPhase === 'playing') resetAim();
                    }}
                    style={{ fontSize: '0.85rem', padding: '0.38rem 0.65rem' }}
                  >
                    {getAimSizeLabel(ui, sz)}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              className="btn"
              onClick={mode === 'reaction' ? resetReaction : resetAim}
              style={{ fontSize: '0.85rem', padding: '0.38rem 0.65rem' }}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.resetBtn}
            </button>
          </div>
        </div>

        {alertMessage && (
          <div
            role="alert"
            className="row"
            style={{
              justifyContent: 'space-between',
              gap: '0.5rem',
              padding: '0.6rem 0.85rem',
              borderRadius: '0.5rem',
              background: 'rgba(220, 38, 38, 0.12)',
              border: '1px solid rgba(220, 38, 38, 0.4)',
            }}
          >
            <span className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
              <IconAlertTriangle size={17} aria-hidden />
              <span>{alertMessage}</span>
            </span>
            <button
              type="button"
              className="btn"
              onClick={() => setAlertMessage(null)}
              style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem' }}
            >
              <IconX size={14} aria-hidden />
              {ui.alertDismiss}
            </button>
          </div>
        )}

        {/* Benchmark Arena */}
        {mode === 'reaction' ? (
          <div className="stack" style={{ gap: '0.65rem' }}>
            <div
              role="button"
              tabIndex={0}
              data-arena-control="true"
              aria-live="assertive"
              onPointerDown={(e) => {
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                e.preventDefault();
                triggerReactionInput();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  triggerReactionInput();
                }
              }}
              style={{
                width: '100%',
                minHeight: '300px',
                borderRadius: '0.9rem',
                padding: '2rem 1.25rem',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                gap: '0.7rem',
                cursor: 'pointer',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                touchAction: 'manipulation',
                background: arenaTheme.bg,
                color: arenaTheme.color,
                border: arenaTheme.border,
                boxShadow: arenaTheme.shadow,
                transition: 'background-color 60ms linear, border-color 60ms linear',
              }}
            >
              {activeArenaIcon}

              {reactionPhase === 'idle' && (
                <>
                  <strong style={{ fontSize: 'clamp(1.35rem, 3vw, 2rem)', letterSpacing: '-0.01em' }}>
                    {ui.arenaIdleTitle}
                  </strong>
                  <span style={{ maxWidth: '34rem', opacity: 0.92, fontSize: '0.98rem' }}>
                    {ui.arenaIdleHint}
                  </span>
                  <span
                    style={{
                      marginTop: '0.4rem',
                      padding: '0.45rem 1rem',
                      borderRadius: '999px',
                      background: 'rgba(255, 255, 255, 0.16)',
                      fontWeight: 600,
                      fontSize: '0.92rem',
                    }}
                  >
                    {ui.arenaStartCta}
                  </span>
                </>
              )}

              {reactionPhase === 'waiting' && (
                <>
                  <strong style={{ fontSize: 'clamp(1.8rem, 4vw, 2.75rem)', letterSpacing: '0.04em' }}>
                    {ui.arenaWaitTitle}
                  </strong>
                  <span style={{ maxWidth: '32rem', opacity: 0.95, fontSize: '0.98rem' }}>
                    {ui.arenaWaitHint}
                  </span>
                </>
              )}

              {reactionPhase === 'go' && (
                <>
                  <strong style={{ fontSize: 'clamp(2rem, 5vw, 3.1rem)', letterSpacing: '0.04em' }}>
                    {ui.arenaGoTitle}
                  </strong>
                  <span style={{ maxWidth: '30rem', opacity: 0.95, fontSize: '1rem' }}>
                    {ui.arenaGoHint}
                  </span>
                </>
              )}

              {reactionPhase === 'too_soon' && (
                <>
                  <strong style={{ fontSize: 'clamp(1.7rem, 4vw, 2.5rem)', letterSpacing: '0.03em' }}>
                    {ui.arenaTooSoonTitle}
                  </strong>
                  <span style={{ maxWidth: '32rem', opacity: 0.95, fontSize: '0.98rem' }}>
                    {ui.arenaTooSoonHint}
                  </span>
                </>
              )}

              {reactionPhase === 'trial_result' && lastTrialMs !== null && (
                <>
                  <strong dir="ltr" style={{ fontSize: 'clamp(2.2rem, 5vw, 3.4rem)', fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, lastTrialMs, 0)} {ui.msUnit}
                  </strong>
                  <span style={{ opacity: 0.95, fontSize: '0.98rem' }}>
                    {ui.trialWord} {trialsMs.length} {ui.slashSep} {trialTarget} {ui.dotSep} {ui.arenaTrialHint}
                  </span>
                </>
              )}

              {reactionPhase === 'complete' && reactionStats && (
                <>
                  <span style={{ fontSize: '0.95rem', fontWeight: 600, opacity: 0.9 }}>
                    {ui.arenaCompleteTitle} {ui.dotSep} {ui.statTierLabel}: {getTierLabel(ui, reactionStats.tier)}
                  </span>
                  <strong dir="ltr" style={{ fontSize: 'clamp(2.2rem, 5vw, 3.4rem)', fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, reactionStats.medianMs, 1)} {ui.msUnit}
                  </strong>
                  <span style={{ fontSize: '1rem', opacity: 0.95 }}>
                    {ui.statFasterThan} <strong dir="ltr">{formatPercent(lang, reactionStats.fasterThanFraction)}</strong> {ui.dotSep} {ui.arenaCompleteHint}
                  </span>
                </>
              )}
            </div>

            {/* Trial Progress Pips */}
            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}
            >
              <div className="row" aria-label={ui.trialProgressLabel} style={{ gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="meta">{ui.trialProgressLabel}:</span>
                {Array.from({ length: trialTarget }, (_, idx) => {
                  const val = trialsMs[idx];
                  const hasVal = val !== undefined;
                  return (
                    <span
                      key={idx}
                      dir="ltr"
                      style={{
                        minWidth: '2.4rem',
                        textAlign: 'center',
                        padding: '0.18rem 0.45rem',
                        borderRadius: '0.35rem',
                        fontSize: '0.78rem',
                        fontWeight: hasVal ? 700 : 500,
                        fontVariantNumeric: 'tabular-nums',
                        background: hasVal ? 'var(--blue, #2563eb)' : 'rgba(148, 163, 184, 0.18)',
                        color: hasVal ? '#ffffff' : 'inherit',
                      }}
                    >
                      {hasVal ? `${Math.round(val)}` : idx + 1}
                    </span>
                  );
                })}
              </div>
              <span className="meta">{ui.keyboardHint}</span>
            </div>
          </div>
        ) : (
          <div className="stack" style={{ gap: '0.65rem' }}>
            {/* Slim Live Aim HUD */}
            <div
              className="row"
              style={{
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.5rem',
                padding: '0.5rem 0.75rem',
                borderRadius: '0.55rem',
                background: 'rgba(148, 163, 184, 0.12)',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <span className="meta">
                {ui.aimHudHits}: <strong dir="ltr">{aimHits}{ui.slashSep}{AIM_TARGET_COUNT}</strong>
              </span>
              <span className="meta">
                {ui.aimHudMisses}: <strong dir="ltr">{aimMisses}</strong>
              </span>
              <span className="meta">
                {ui.aimHudAccuracy}:{' '}
                <strong dir="ltr">
                  {aimStats.totalClicks > 0 ? formatPercent(lang, aimStats.accuracy) : '—'}
                </strong>
              </span>
              <span className="meta">
                {ui.aimHudStreak}: <strong dir="ltr">{aimCurrentStreak}</strong>
              </span>
              <span className="meta">
                {ui.aimHudAvgTtk}:{' '}
                <strong dir="ltr">
                  {aimStats.avgTimeToHitMs > 0
                    ? `${formatNumber(lang, aimStats.avgTimeToHitMs, 0)} ${ui.msUnit}`
                    : '—'}
                </strong>
              </span>
            </div>

            {/* Bounded Aim Target Arena */}
            <div
              ref={aimArenaRef}
              aria-label={ui.aimArenaAria}
              onPointerDown={(e) => {
                if (aimPhase !== 'playing') return;
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                if (e.target !== e.currentTarget) return;
                e.preventDefault();
                handleAimMiss();
              }}
              style={{
                position: 'relative',
                width: '100%',
                height: '360px',
                borderRadius: '0.9rem',
                overflow: 'hidden',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                touchAction: 'manipulation',
                background: '#0f172a',
                backgroundImage:
                  'radial-gradient(rgba(148, 163, 184, 0.16) 1px, transparent 1px)',
                backgroundSize: '28px 28px',
                border: missFlash ? '3px solid #f43f5e' : '2px solid #334155',
                cursor: aimPhase === 'playing' ? 'crosshair' : 'default',
              }}
            >
              {aimPhase === 'idle' && (
                <div
                  style={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    gap: '0.75rem',
                    padding: '1.5rem',
                    color: '#f8fafc',
                  }}
                >
                  <IconFocusCentered size={48} aria-hidden />
                  <strong style={{ fontSize: 'clamp(1.25rem, 2.8vw, 1.85rem)' }}>
                    {ui.aimIdleTitle}
                  </strong>
                  <span style={{ maxWidth: '30rem', opacity: 0.88, fontSize: '0.95rem' }}>
                    {ui.aimIdleHint}
                  </span>
                  <button type="button" className="btn primary" onClick={startAim}>
                    <IconFocusCentered size={17} aria-hidden />
                    {ui.startAimBtn}
                  </button>
                </div>
              )}

              {aimPhase === 'playing' && target && (
                <button
                  type="button"
                  aria-label={ui.aimTargetAria}
                  onPointerDown={(e) => {
                    if (e.button !== 0 && e.pointerType === 'mouse') return;
                    e.stopPropagation();
                    e.preventDefault();
                    handleAimHit();
                  }}
                  style={{
                    position: 'absolute',
                    left: `${target.x}px`,
                    top: `${target.y}px`,
                    width: `${target.sizePx}px`,
                    height: `${target.sizePx}px`,
                    padding: 0,
                    borderRadius: '999px',
                    border: '3px solid #ffffff',
                    background:
                      'radial-gradient(circle, #ffffff 0 18%, #047857 19% 46%, #10b981 47% 74%, #0f172a 75% 100%)',
                    boxShadow: '0 0 0 3px rgba(16, 185, 129, 0.55)',
                    cursor: 'crosshair',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconFocusCentered size={Math.max(14, Math.round(target.sizePx * 0.45))} color="#0f172a" aria-hidden />
                </button>
              )}

              {aimPhase === 'complete' && (
                <div
                  style={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    gap: '0.7rem',
                    padding: '1.5rem',
                    color: '#f8fafc',
                  }}
                >
                  <IconCheck size={48} color="#34d399" aria-hidden />
                  <strong style={{ fontSize: 'clamp(1.3rem, 2.8vw, 1.9rem)' }}>
                    {ui.aimCompleteTitle}
                  </strong>
                  <span dir="ltr" style={{ fontSize: '1.05rem', fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, aimStats.avgTimeToHitMs, 1)} {ui.msUnit} {ui.dotSep}{' '}
                    {formatPercent(lang, aimStats.accuracy)} {ui.dotSep}{' '}
                    {formatNumber(lang, aimStats.targetsPerSec, 2)} {ui.tpsUnit}
                  </span>
                  <span style={{ maxWidth: '30rem', opacity: 0.88, fontSize: '0.92rem' }}>
                    {ui.aimCompleteHint}
                  </span>
                  <button type="button" className="btn primary" onClick={startAim}>
                    <IconRefresh size={16} aria-hidden />
                    {ui.playAgainBtn}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <IconInfoCircle size={15} aria-hidden />
          <span className="meta">{ui.colorblindNote}</span>
        </div>
      </section>

      {/* Primary Metrics Grid */}
      {mode === 'reaction' ? (
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))',
            gap: '0.75rem',
          }}
        >
          <div className="stat">
            <span className="meta">{ui.statMedian}</span>
            <strong dir="ltr">
              {reactionStats ? `${formatNumber(lang, reactionStats.medianMs, 1)} ${ui.msUnit}` : '—'}
            </strong>
            <span className="meta">
              {reactionStats ? getTierLabel(ui, reactionStats.tier) : ui.statMedianNote}
            </span>
          </div>

          <div className="stat">
            <span className="meta">{ui.statMean}</span>
            <strong dir="ltr">
              {reactionStats ? `${formatNumber(lang, reactionStats.meanMs, 1)} ${ui.msUnit}` : '—'}
            </strong>
            <span className="meta">{ui.statRawAverageNote}</span>
          </div>

          <div className="stat">
            <span className="meta">{ui.statTrimmedMean}</span>
            <strong dir="ltr">
              {reactionStats ? `${formatNumber(lang, reactionStats.trimmedMeanMs, 1)} ${ui.msUnit}` : '—'}
            </strong>
            <span className="meta">{ui.statTrimmedNote}</span>
          </div>

          <div className="stat">
            <span className="meta">{ui.statMinMax}</span>
            <strong dir="ltr">
              {reactionStats
                ? `${formatNumber(lang, reactionStats.minMs, 0)} ${ui.slashSep} ${formatNumber(lang, reactionStats.maxMs, 0)}`
                : '—'}
            </strong>
            <span className="meta">{ui.msUnit}</span>
          </div>

          <div className="stat">
            <span className="meta">{ui.statStdDev}</span>
            <strong dir="ltr">
              {reactionStats ? `${formatNumber(lang, reactionStats.stdDevMs, 1)} ${ui.msUnit}` : '—'}
            </strong>
            <span className="meta">
              {reactionStats
                ? `${ui.statFasterThan} ${formatPercent(lang, reactionStats.fasterThanFraction)}`
                : ui.statNoRunYet}
            </span>
          </div>

          <div className="stat">
            <span className="meta">{ui.statFalseStarts}</span>
            <strong dir="ltr">{falseStarts}</strong>
            <span className="meta" dir="ltr">
              {reactionStats && reactionStats.penaltyMs > 0
                ? `+${reactionStats.penaltyMs} ${ui.msUnit} ${ui.statPenaltyNote} (${ui.statAdjustedMean}: ${formatNumber(lang, reactionStats.adjustedMeanMs, 1)})`
                : `0 ${ui.msUnit} ${ui.statPenaltyNote}`}
            </span>
          </div>
        </section>
      ) : (
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))',
            gap: '0.75rem',
          }}
        >
          <div className="stat">
            <span className="meta">{ui.statAvgTtk}</span>
            <strong dir="ltr">
              {aimStats.avgTimeToHitMs > 0
                ? `${formatNumber(lang, aimStats.avgTimeToHitMs, 1)} ${ui.msUnit}`
                : '—'}
            </strong>
            <span className="meta">
              {aimStats.medianTimeToHitMs > 0
                ? `${ui.statMedian}: ${formatNumber(lang, aimStats.medianTimeToHitMs, 1)} ${ui.msUnit}`
                : ui.statNoRunYet}
            </span>
          </div>

          <div className="stat">
            <span className="meta">{ui.statAccuracy}</span>
            <strong dir="ltr">
              {aimStats.totalClicks > 0 ? formatPercent(lang, aimStats.accuracy) : '—'}
            </strong>
            <span className="meta" dir="ltr">
              {ui.statHitsMisses}: {aimStats.hits} {ui.slashSep} {aimStats.misses}
            </span>
          </div>

          <div className="stat">
            <span className="meta">{ui.statMisses}</span>
            <strong dir="ltr">{aimStats.misses}</strong>
            <span className="meta" dir="ltr">
              {ui.statBestStreak}: {aimStats.bestStreak}
            </span>
          </div>

          <div className="stat">
            <span className="meta">{ui.statEffectiveSpeed}</span>
            <strong dir="ltr">
              {aimStats.targetsPerSec > 0
                ? `${formatNumber(lang, aimStats.targetsPerSec, 2)} ${ui.tpsUnit}`
                : '—'}
            </strong>
            <span className="meta" dir="ltr">
              {aimStats.totalDurationMs > 0
                ? `${ui.statDuration}: ${formatNumber(lang, aimStats.totalDurationMs / 1000, 2)} ${ui.secUnit}`
                : ui.statNoRunYet}
            </span>
          </div>

          <div className="stat">
            <span className="meta">{ui.statDistanceSpeed}</span>
            <strong dir="ltr">
              {aimStats.distanceNormalizedSpeedPxPerMs > 0
                ? `${formatNumber(lang, aimStats.distanceNormalizedSpeedPxPerMs, 2)} ${ui.pxPerMsUnit}`
                : '—'}
            </strong>
            <span className="meta" dir="ltr">
              {aimStats.totalDistancePx > 0
                ? `${ui.statTotalDistance}: ${formatNumber(lang, aimStats.totalDistancePx, 0)} ${ui.pxUnit}`
                : ui.statNoRunYet}
            </span>
          </div>
        </section>
      )}

      {/* Charts: Human Distribution Bell Curve + Per-Trial Bar Chart */}
      <div className="split">
        <section className="panel stack" style={{ gap: '0.6rem' }}>
          <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
            <IconActivity size={18} aria-hidden />
            <strong>{ui.chartCurveTitle}</strong>
          </div>
          <span className="meta">{ui.chartCurveSubtitle}</span>
          <div dir="ltr" style={{ width: '100%', overflow: 'hidden' }}>
            <svg
              role="img"
              aria-label={ui.chartCurveAria}
              viewBox={`0 0 ${curve.width} ${curve.height}`}
              style={{ width: '100%', height: 'auto', display: 'block' }}
            >
              {/* Baseline */}
              <line
                x1={curve.padLeft}
                y1={curve.baselineY}
                x2={curve.width - curve.padRight}
                y2={curve.baselineY}
                stroke="currentColor"
                strokeOpacity={0.28}
                strokeWidth={1}
              />

              {/* Curve Fill & Stroke */}
              <path d={curve.areaPath} fill="rgba(37, 99, 235, 0.14)" />
              <path d={curve.linePath} fill="none" stroke="#2563eb" strokeWidth={2.5} />

              {/* X-axis ticks */}
              {curve.ticks.map((tick) => (
                <g key={tick.ms}>
                  <line
                    x1={tick.x}
                    y1={curve.baselineY}
                    x2={tick.x}
                    y2={curve.baselineY + 5}
                    stroke="currentColor"
                    strokeOpacity={0.45}
                    strokeWidth={1}
                  />
                  <text
                    x={tick.x}
                    y={curve.baselineY + 19}
                    textAnchor="middle"
                    fontSize={11}
                    fill="currentColor"
                    fillOpacity={0.72}
                  >
                    {tick.ms}
                  </text>
                </g>
              ))}

              {/* Reference Markers */}
              {curve.markers.map((marker) => {
                const strokeColor =
                  marker.id === 'esports'
                    ? '#047857'
                    : marker.id === 'average'
                      ? '#1d4ed8'
                      : '#b45309';
                return (
                  <g key={marker.id}>
                    <line
                      x1={marker.x}
                      y1={curve.padTop - 2}
                      x2={marker.x}
                      y2={curve.baselineY}
                      stroke={strokeColor}
                      strokeDasharray="4 3"
                      strokeWidth={1.3}
                      strokeOpacity={0.8}
                    />
                    <text
                      x={marker.x}
                      y={16}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontWeight={600}
                      fill={strokeColor}
                    >
                      {getMarkerLabel(ui, marker.id)} ({marker.ms})
                    </text>
                  </g>
                );
              })}

              {/* User Marker */}
              {curve.userMarker && (
                <g>
                  <line
                    x1={curve.userMarker.x}
                    y1={curve.padTop}
                    x2={curve.userMarker.x}
                    y2={curve.baselineY}
                    stroke="#e11d48"
                    strokeWidth={2.4}
                  />
                  <circle
                    cx={curve.userMarker.x}
                    cy={curve.userMarker.y}
                    r={6}
                    fill="#e11d48"
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                  <text
                    x={Math.min(curve.width - 52, Math.max(52, curve.userMarker.x))}
                    y={curve.baselineY - 12}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={700}
                    fill="#e11d48"
                  >
                    {ui.markerYou}: {formatNumber(lang, curve.userMarker.ms, 0)} {ui.msUnit}
                  </text>
                </g>
              )}
            </svg>
          </div>
          <span className="meta">
            {curve.userMarker
              ? curve.userMarker.clamped
                ? ui.clampedMarkerNote
                : `${ui.markerYou}: ${formatNumber(lang, curve.userMarker.ms, 1)} ${ui.msUnit} (${ui.statFasterThan} ${formatPercent(lang, reactionStats?.fasterThanFraction ?? latestReactionRecord?.fasterThanFraction ?? 0.5)})`
              : ui.chartCurveReadyNote}
          </span>
        </section>

        <section className="panel stack" style={{ gap: '0.6rem' }}>
          <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
            <IconSparkles size={18} aria-hidden />
            <strong>{mode === 'reaction' ? ui.chartBarsTitle : ui.chartAimBarsTitle}</strong>
          </div>
          <span className="meta">{ui.chartBarsSubtitle}</span>
          <div dir="ltr" style={{ width: '100%', overflow: 'hidden' }}>
            <svg
              role="img"
              aria-label={ui.chartBarsAria}
              viewBox={`0 0 ${barChart.width} ${barChart.height}`}
              style={{ width: '100%', height: 'auto', display: 'block' }}
            >
              {/* Horizontal Gridlines & Y Ticks */}
              {barChart.yTicks.map((tick) => (
                <g key={tick.value}>
                  <line
                    x1={barChart.padLeft}
                    y1={tick.y}
                    x2={barChart.width - barChart.padRight}
                    y2={tick.y}
                    stroke="currentColor"
                    strokeOpacity={tick.value === 0 ? 0.35 : 0.14}
                    strokeWidth={1}
                  />
                  <text
                    x={barChart.padLeft - 6}
                    y={tick.y + 4}
                    textAnchor="end"
                    fontSize={10.5}
                    fill="currentColor"
                    fillOpacity={0.7}
                  >
                    {tick.value}
                  </text>
                </g>
              ))}

              {/* Bars */}
              {barChart.bars.map((bar) => (
                <g key={bar.index}>
                  <rect
                    x={bar.x}
                    y={bar.y}
                    width={bar.width}
                    height={bar.height}
                    rx={3}
                    fill={mode === 'reaction' ? '#2563eb' : '#0f766e'}
                  />
                  {barChart.bars.length <= 12 && (
                    <text
                      x={bar.x + bar.width / 2}
                      y={bar.y - 5}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={600}
                      fill="currentColor"
                    >
                      {Math.round(bar.value)}
                    </text>
                  )}
                  {(barChart.bars.length <= 12 || (bar.index + 1) % 5 === 0 || bar.index === 0) && (
                    <text
                      x={bar.x + bar.width / 2}
                      y={barChart.baselineY + 18}
                      textAnchor="middle"
                      fontSize={10.5}
                      fill="currentColor"
                      fillOpacity={0.72}
                    >
                      {bar.index + 1}
                    </text>
                  )}
                </g>
              ))}

              {/* Average / Median Dashed Line */}
              {barChart.avgY !== null && (
                <line
                  x1={barChart.padLeft}
                  y1={barChart.avgY}
                  x2={barChart.width - barChart.padRight}
                  y2={barChart.avgY}
                  stroke="#e11d48"
                  strokeDasharray="5 4"
                  strokeWidth={1.6}
                />
              )}
            </svg>
          </div>
          {barValues.length === 0 && <span className="meta">{ui.chartBarsEmpty}</span>}
        </section>
      </div>

      {/* Reference Tiers Table */}
      <section className="panel stack" style={{ gap: '0.65rem' }}>
        <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
          <IconTable size={18} aria-hidden />
          <strong>{ui.refTableTitle}</strong>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">{ui.colTier}</th>
                <th scope="col">{ui.colRange}</th>
                <th scope="col">{ui.colProfile}</th>
              </tr>
            </thead>
            <tbody>
              {REFERENCE_TIERS.map((row) => {
                const isActive = reactionStats?.tier === row.tier;
                return (
                  <tr
                    key={row.tier}
                    style={{
                      background: isActive ? 'rgba(37, 99, 235, 0.08)' : undefined,
                      fontWeight: isActive ? 600 : undefined,
                    }}
                  >
                    <td style={{ color: row.accent, fontWeight: 700 }}>{getTierLabel(ui, row.tier)}</td>
                    <td dir="ltr">
                      {row.range} {ui.msUnit}
                    </td>
                    <td>{ui[row.profileKey]}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Export Result Card & CSV */}
      <section className="panel stack" style={{ gap: '0.75rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.65rem' }}
        >
          <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
            <IconClipboard size={18} aria-hidden />
            <strong>{ui.exportTitle}</strong>
          </div>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <Copy text={resultCardText} common={common}>
              {ui.copyCardBtn}
            </Copy>
            <Copy text={csvText} common={common}>
              {ui.copyCsvBtn}
            </Copy>
            <Download
              common={common}
              text={csvText}
              name="aim-reaction-benchmark.csv"
              type="text/csv"
            />
          </div>
        </div>

        {resultCardText ? (
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.resultCardPreviewLabel}</span>
            <pre
              dir="ltr"
              className="output"
              style={{
                margin: 0,
                padding: '0.8rem 1rem',
                whiteSpace: 'pre-wrap',
                overflowX: 'auto',
                fontSize: '0.88rem',
              }}
            >
              {resultCardText}
            </pre>
          </div>
        ) : (
          <span className="meta">{ui.noResultCardYet}</span>
        )}
      </section>

      {/* In-Memory History Table */}
      <section className="panel stack" style={{ gap: '0.75rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.65rem' }}
        >
          <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
            <IconClock size={18} aria-hidden />
            <strong>{ui.historyTitle}</strong>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              className="btn"
              onClick={() => dispatchHistory({ type: 'clear' })}
              style={{ fontSize: '0.84rem', padding: '0.36rem 0.65rem' }}
            >
              <IconTrash size={15} aria-hidden />
              {ui.clearHistoryBtn}
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <span className="meta">{ui.historyEmpty}</span>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">{ui.colMode}</th>
                  <th scope="col">{ui.colConfig}</th>
                  <th scope="col">{ui.colPrimary}</th>
                  <th scope="col">{ui.colSecondary}</th>
                  <th scope="col">{ui.colQuality}</th>
                  <th scope="col">{ui.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {item.kind === 'reaction' ? ui.historyModeReaction : ui.historyModeAim}
                    </td>
                    <td dir="ltr">
                      {item.kind === 'reaction'
                        ? `${item.trialCount} ${ui.dotSep} ${ui.cardTrials}`
                        : `${item.targetSizePx} ${ui.pxUnit}`}
                    </td>
                    <td dir="ltr" style={{ fontWeight: 700 }}>
                      {item.kind === 'reaction'
                        ? `${formatNumber(lang, item.medianMs, 1)} ${ui.msUnit}`
                        : `${formatNumber(lang, item.avgTimeToHitMs, 1)} ${ui.msUnit}`}
                    </td>
                    <td dir="ltr">
                      {item.kind === 'reaction'
                        ? `${ui.statMean}: ${formatNumber(lang, item.meanMs, 1)} ${ui.msUnit}`
                        : `${formatNumber(lang, item.targetsPerSec, 2)} ${ui.tpsUnit}`}
                    </td>
                    <td dir="ltr">
                      {item.kind === 'reaction'
                        ? `${ui.statFalseStarts}: ${item.falseStarts} ${ui.dotSep} ${formatPercent(lang, item.fasterThanFraction)}`
                        : `${formatPercent(lang, item.accuracy)} (${item.hits}${ui.slashSep}${item.misses})`}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn"
                        aria-label={ui.deleteRowAria}
                        onClick={() => dispatchHistory({ type: 'remove', id: item.id })}
                        style={{ padding: '0.25rem 0.45rem' }}
                      >
                        <IconTrash size={14} aria-hidden />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyNote}
        </p>
      </section>
    </div>
  );
}
