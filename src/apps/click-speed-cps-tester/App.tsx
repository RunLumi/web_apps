import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  IconActivity,
  IconAlertTriangle,
  IconCheck,
  IconClock,
  IconDownload,
  IconHandClick,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  analyzeRun,
  appendRipple,
  buildCurveGeometry,
  DEFAULT_DURATION_SEC,
  DEFAULT_INPUT_MODE,
  DURATION_MODES,
  findBestRecordId,
  formatHistoryCsv,
  initialSessionState,
  INPUT_MODES,
  MAX_RIPPLES,
  sessionReducer,
  TECHNIQUE_GUIDE,
  type DoubleClickRisk,
  type DurationMode,
  type InputMode,
  type RankTier,
  type RankTierId,
  type RunStats,
  type SessionRecord,
  type TechniqueId,
} from './cps';

type TestPhase = 'ready' | 'running' | 'done';

type Ripple = {
  id: number;
  xPct: number;
  yPct: number;
};

const CPS_LAB_CSS = `
.cps-lab {
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-width: 0;
}
.cps-controls-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--rule);
}
.cps-control-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.cps-control-label {
  font-size: 13px;
  font-weight: 560;
  color: var(--slate);
  letter-spacing: 0.01em;
}
.cps-btn-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.cps-btn-compact {
  min-height: 40px;
  padding: 7px 13px;
  font-size: 14px;
}
.cps-pad-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.cps-timer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.cps-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 560;
  border: 1px solid var(--border);
  background: white;
  color: var(--slate);
}
.cps-status-pill[data-phase='running'] {
  background: var(--soft);
  border-color: var(--blue);
  color: var(--blue);
}
.cps-status-pill[data-phase='done'] {
  background: #e9f5ee;
  border-color: var(--green);
  color: var(--green);
}
.cps-timer-readout {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--mono);
  font-size: 15px;
  font-weight: 600;
  color: var(--navy);
}
.cps-progress-track {
  width: 100%;
  height: 8px;
  border-radius: 999px;
  background: var(--rule);
  overflow: hidden;
}
.cps-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--blue);
  transition: width 0.05s linear;
}
.cps-progress-fill[data-phase='done'] {
  background: var(--green);
}
.cps-pad {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  min-height: 296px;
  padding: 28px 20px;
  border-radius: 12px;
  border: 2px dashed var(--strong);
  background:
    radial-gradient(#102a4314 1px, transparent 1px),
    #f9f7f2;
  background-size: 18px 18px;
  color: var(--navy);
  text-align: center;
  cursor: pointer;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
  touch-action: manipulation;
  transition:
    border-color 0.14s ease,
    background-color 0.14s ease,
    transform 0.06s ease,
    box-shadow 0.14s ease;
}
.cps-pad:hover {
  border-color: var(--blue);
  background-color: var(--soft);
}
.cps-pad:focus-visible {
  outline: 3px solid var(--blue);
  outline-offset: 2px;
}
.cps-pad:active {
  transform: scale(0.994);
}
.cps-pad[data-phase='running'] {
  border-style: solid;
  border-color: var(--blue);
  background-color: #eef7fc;
  box-shadow: inset 0 0 0 1px #00609322;
}
.cps-pad[data-phase='done'] {
  border-style: solid;
  border-color: var(--green);
  background-color: #f0f9f4;
  cursor: default;
}
.cps-pad[data-phase='done']:active {
  transform: none;
}
.cps-pad-content {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
  max-width: 34ch;
}
.cps-pad-count {
  font-family: var(--mono);
  font-size: clamp(46px, 7vw, 72px);
  font-weight: 600;
  line-height: 1.05;
  letter-spacing: -0.04em;
  color: var(--navy);
}
.cps-pad-count-label {
  font-size: 13px;
  font-weight: 560;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--slate);
}
.cps-pad-prompt {
  font-size: 15px;
  font-weight: 500;
  color: var(--slate);
  margin: 0;
}
.cps-pad-hint {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--slate);
  margin: 0;
}
.cps-ripple {
  position: absolute;
  z-index: 1;
  width: 24px;
  height: 24px;
  border-radius: 999px;
  transform: translate(-50%, -50%) scale(0);
  background: radial-gradient(circle, #00609352 0%, #00609318 60%, transparent 72%);
  border: 2px solid #00609366;
  pointer-events: none;
  animation: cps-ripple-expand 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
@keyframes cps-ripple-expand {
  0% {
    transform: translate(-50%, -50%) scale(0.35);
    opacity: 0.95;
  }
  100% {
    transform: translate(-50%, -50%) scale(5.4);
    opacity: 0;
  }
}
.cps-headline-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.cps-rank-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  border: 1px solid var(--border);
  background: white;
  color: var(--navy);
}
.cps-rank-badge[data-tone='blue'] {
  background: var(--soft);
  border-color: var(--blue);
  color: var(--blue);
}
.cps-rank-badge[data-tone='green'] {
  background: #e9f5ee;
  border-color: var(--green);
  color: var(--green);
}
.cps-rank-badge[data-tone='accent'] {
  background: #fff4ec;
  border-color: var(--risk);
  color: var(--risk);
}
.cps-kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.cps-kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: white;
  min-width: 0;
}
.cps-kpi-label {
  font-size: 12px;
  font-weight: 540;
  color: var(--slate);
}
.cps-kpi-value {
  font-family: var(--mono);
  font-size: 18px;
  font-weight: 600;
  color: var(--navy);
  overflow-wrap: anywhere;
}
.cps-alert-box {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: white;
  font-size: 14px;
  color: var(--slate);
}
.cps-alert-box[data-state='ok'] {
  border-color: #b7dec8;
  background: #f0f9f4;
  color: var(--green);
}
.cps-alert-box[data-state='warn'] {
  border-color: #f4c6a8;
  background: #fff5ee;
  color: var(--risk);
}
.cps-chart-wrap {
  width: 100%;
  background: white;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 12px;
}
.cps-chart-svg {
  display: block;
  width: 100%;
  height: auto;
}
.cps-chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 13px;
  color: var(--slate);
  margin-top: 8px;
}
.cps-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.cps-swatch-line {
  display: inline-block;
  width: 16px;
  height: 3px;
  border-radius: 999px;
  background: var(--blue);
}
.cps-swatch-dash {
  display: inline-block;
  width: 16px;
  height: 0;
  border-top: 2px dashed var(--green);
}
.cps-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}
.cps-section-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0;
}
.cps-best-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-inline-start: 6px;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  background: var(--blue);
  color: white;
  vertical-align: middle;
}
.cps-risk-pill {
  display: inline-flex;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid var(--border);
  background: white;
  color: var(--slate);
}
.cps-risk-pill[data-risk='low'] {
  background: #f0f9f4;
  border-color: #b7dec8;
  color: var(--green);
}
.cps-risk-pill[data-risk='medium'] {
  background: var(--soft);
  border-color: #9ecce7;
  color: var(--blue);
}
.cps-risk-pill[data-risk='high'] {
  background: #fff5ee;
  border-color: #f4c6a8;
  color: var(--risk);
}
.cps-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 34px;
  min-height: 34px;
  padding: 4px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--slate);
  cursor: pointer;
}
.cps-icon-btn:hover {
  border-color: var(--border);
  background: white;
  color: var(--risk);
}
@media (max-width: 480px) {
  .cps-kpi-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .cps-pad {
    min-height: 240px;
    padding: 22px 14px;
  }
}
`;

function getRankLabel(rankId: RankTierId, ui: Record<string, string>): string {
  switch (rankId) {
    case 'turtle':
      return ui.rankTurtle;
    case 'steady':
      return ui.rankSteady;
    case 'brisk':
      return ui.rankBrisk;
    case 'rapid':
      return ui.rankRapid;
    case 'cheetah':
      return ui.rankCheetah;
    case 'butterfly':
      return ui.rankButterfly;
    case 'pro':
      return ui.rankPro;
  }
}

function getInputLabel(mode: InputMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'left':
      return ui.inputLeft;
    case 'right':
      return ui.inputRight;
    case 'space':
      return ui.inputSpace;
  }
}

function getTechniqueCopy(
  id: TechniqueId,
  ui: Record<string, string>,
): { name: string; note: string } {
  switch (id) {
    case 'normal':
      return { name: ui.techNormal, note: ui.techNormalNote };
    case 'jitter':
      return { name: ui.techJitter, note: ui.techJitterNote };
    case 'butterfly':
      return { name: ui.techButterfly, note: ui.techButterflyNote };
    case 'drag':
      return { name: ui.techDrag, note: ui.techDragNote };
    case 'spacebar':
      return { name: ui.techSpacebar, note: ui.techSpacebarNote };
  }
}

function getRiskLabel(risk: DoubleClickRisk, ui: Record<string, string>): string {
  switch (risk) {
    case 'low':
      return ui.riskLow;
    case 'medium':
      return ui.riskMedium;
    case 'high':
      return ui.riskHigh;
  }
}

function formatCps(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatOne(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function formatInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
}

function formatClock(lang: AppProps['lang'], iso: string): string {
  try {
    return new Intl.DateTimeFormat(lang, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(11, 19);
  }
}

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : '',
  );
}

function formatDurationTick(lang: AppProps['lang'], sec: number, unit: string): string {
  const isWhole = Math.abs(sec - Math.round(sec)) < 0.001;
  const formatted = formatNumber(lang, sec, {
    minimumFractionDigits: isWhole ? 0 : 1,
    maximumFractionDigits: isWhole ? 0 : 1,
  });
  return `${formatted}${unit}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const [durationSec, setDurationSec] = useState<DurationMode>(DEFAULT_DURATION_SEC);
  const [inputMode, setInputMode] = useState<InputMode>(DEFAULT_INPUT_MODE);
  const [phase, setPhase] = useState<TestPhase>('ready');
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [stats, setStats] = useState<RunStats>(() => analyzeRun([], DEFAULT_DURATION_SEC, 0));
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const [session, dispatchSession] = useReducer(sessionReducer, undefined, initialSessionState);

  const padRef = useRef<HTMLDivElement | null>(null);
  const timestampsRef = useRef<number[]>([]);
  const phaseRef = useRef<TestPhase>('ready');
  const durationRef = useRef<DurationMode>(DEFAULT_DURATION_SEC);
  const inputModeRef = useRef<InputMode>(DEFAULT_INPUT_MODE);
  const startPerfRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const rippleIdRef = useRef<number>(1);
  const finalizedRef = useRef<boolean>(false);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    durationRef.current = durationSec;
  }, [durationSec]);

  useEffect(() => {
    inputModeRef.current = inputMode;
  }, [inputMode]);

  const cancelTimer = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const spawnRipple = useCallback((xPct: number, yPct: number) => {
    const id = rippleIdRef.current;
    rippleIdRef.current += 1;
    setRipples((prev) => appendRipple(prev, { id, xPct, yPct }, MAX_RIPPLES));
  }, []);

  const finalizeRun = useCallback(() => {
    if (finalizedRef.current) return;
    finalizedRef.current = true;
    cancelTimer();

    const activeDuration = durationRef.current;
    const durationMs = activeDuration * 1000;
    const finalStats = analyzeRun(timestampsRef.current, activeDuration, durationMs);

    phaseRef.current = 'done';
    setPhase('done');
    setElapsedMs(durationMs);
    setStats(finalStats);

    if (finalStats.totalClicks > 0) {
      const record: Omit<SessionRecord, 'id'> = {
        timestampIso: new Date().toISOString(),
        durationSec: activeDuration,
        inputMode: inputModeRef.current,
        totalClicks: finalStats.totalClicks,
        cps: finalStats.cps,
        peak1sCps: finalStats.peak1sCps,
        cpm: finalStats.cpm,
        avgIntervalMs: finalStats.avgIntervalMs,
        jitterStdMs: finalStats.jitterStdMs,
        consistencyFraction: finalStats.consistencyFraction,
        anomalyCount: finalStats.anomalyCount,
        rankId: finalStats.rank.id,
      };
      dispatchSession({ type: 'add', record });
    }
  }, [cancelTimer]);

  const tick = useCallback(() => {
    if (phaseRef.current !== 'running') return;
    const now = performance.now();
    const durationMs = durationRef.current * 1000;
    const nextElapsed = Math.max(0, now - startPerfRef.current);

    if (nextElapsed >= durationMs) {
      finalizeRun();
      return;
    }

    setElapsedMs(nextElapsed);
    setStats(analyzeRun(timestampsRef.current, durationRef.current, nextElapsed));
    rafRef.current = requestAnimationFrame(tick);
  }, [finalizeRun]);

  const resetRun = useCallback(
    (nextDuration?: DurationMode) => {
      cancelTimer();
      finalizedRef.current = false;
      timestampsRef.current = [];
      const targetDuration = nextDuration ?? durationRef.current;
      phaseRef.current = 'ready';
      setPhase('ready');
      setElapsedMs(0);
      setRipples([]);
      setStats(analyzeRun([], targetDuration, 0));
    },
    [cancelTimer],
  );

  const registerClick = useCallback(
    (xPct: number, yPct: number) => {
      const currentPhase = phaseRef.current;
      if (currentPhase === 'done') return;

      const now = performance.now();
      const durationMs = durationRef.current * 1000;

      if (currentPhase === 'ready') {
        finalizedRef.current = false;
        startPerfRef.current = now;
        timestampsRef.current = [0];
        phaseRef.current = 'running';
        setPhase('running');
        setElapsedMs(0);
        setStats(analyzeRun(timestampsRef.current, durationRef.current, 0));
        spawnRipple(xPct, yPct);
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      const relMs = now - startPerfRef.current;
      if (relMs >= durationMs) {
        finalizeRun();
        return;
      }

      timestampsRef.current.push(Math.max(0, relMs));
      spawnRipple(xPct, yPct);
      setStats(analyzeRun(timestampsRef.current, durationRef.current, Math.max(relMs, 1)));
    },
    [finalizeRun, spawnRipple, tick],
  );

  useEffect(() => {
    return () => cancelTimer();
  }, [cancelTimer]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (inputModeRef.current !== 'space') return;
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (e.repeat) {
        e.preventDefault();
        return;
      }

      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
          return;
        }
        if (
          phaseRef.current !== 'running' &&
          tag === 'BUTTON' &&
          target.getAttribute('data-cps-control') === 'true'
        ) {
          return;
        }
      }

      e.preventDefault();
      if (phaseRef.current === 'done') return;

      const jitterX = 32 + Math.random() * 36;
      const jitterY = 32 + Math.random() * 36;
      registerClick(jitterX, jitterY);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [registerClick]);

  const handleSelectDuration = (nextDuration: DurationMode) => {
    setDurationSec(nextDuration);
    durationRef.current = nextDuration;
    resetRun(nextDuration);
  };

  const handleSelectInputMode = (nextMode: InputMode) => {
    setInputMode(nextMode);
    inputModeRef.current = nextMode;
    resetRun(durationRef.current);
    if (nextMode === 'space') {
      padRef.current?.focus();
    }
  };

  const handlePadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phaseRef.current === 'done') return;

    if (inputModeRef.current === 'left') {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
    } else if (inputModeRef.current === 'right') {
      if (e.button !== 2) return;
      e.preventDefault();
    } else if (inputModeRef.current === 'space') {
      if (e.pointerType === 'mouse') return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const xPct =
      rect.width > 0 ? Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100)) : 50;
    const yPct =
      rect.height > 0 ? Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100)) : 50;
    registerClick(xPct, yPct);
  };

  const handlePadKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (inputModeRef.current !== 'left') return;
    if (e.key !== 'Enter' && e.code !== 'Space') return;
    if (e.repeat) {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    registerClick(50, 50);
  };

  const handlePadContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    if (inputModeRef.current === 'right') {
      e.preventDefault();
    }
  };

  const handleExportCsv = () => {
    if (session.records.length === 0) return;
    const headers = [
      ui.csvColTimestamp,
      ui.csvColDuration,
      ui.csvColInput,
      ui.csvColClicks,
      ui.csvColCps,
      ui.csvColPeak,
      ui.csvColCpm,
      ui.csvColAvgMs,
      ui.csvColJitterMs,
      ui.csvColConsistencyPct,
      ui.csvColBounces,
      ui.csvColRank,
    ];
    const csv = formatHistoryCsv(session.records, headers);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = ui.csvFilename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  const durationMs = durationSec * 1000;
  const remainingSec = Math.max(0, (durationMs - elapsedMs) / 1000);
  const progressPct = Math.min(100, Math.max(0, (elapsedMs / durationMs) * 100));

  const currentRank: RankTier = stats.rank;
  const rankName = getRankLabel(currentRank.id, ui);

  const shortestAnomalyMs = useMemo(() => {
    if (stats.anomalies.length === 0) return null;
    let min = stats.anomalies[0].gapMs;
    for (let i = 1; i < stats.anomalies.length; i += 1) {
      if (stats.anomalies[i].gapMs < min) min = stats.anomalies[i].gapMs;
    }
    return min;
  }, [stats.anomalies]);

  const curve = useMemo(
    () => buildCurveGeometry(stats.buckets, stats.cps, 640, 210),
    [stats.buckets, stats.cps],
  );

  const bestRecordId = useMemo(
    () => findBestRecordId(session.records),
    [session.records],
  );

  const statusLabel =
    phase === 'running' ? ui.statusRunning : phase === 'done' ? ui.statusDone : ui.statusReady;

  const padPrompt =
    phase === 'running'
      ? ui.padPromptRunning
      : phase === 'done'
        ? ui.padPromptDone
        : inputMode === 'right'
          ? ui.padPromptRightReady
          : inputMode === 'space'
            ? ui.padPromptSpaceReady
            : ui.padPromptLeftReady;

  const summaryText =
    stats.totalClicks > 0
      ? [
          ui.summaryTitle,
          `${ui.durationLabel}: ${durationSec}${ui.durationUnitShort} (${getInputLabel(inputMode, ui)})`,
          `${ui.finalCpsLabel}: ${formatCps(lang, stats.cps)} ${ui.unitCps}`,
          `${ui.peakCpsLabel}: ${formatInt(lang, stats.peak1sCps)} ${ui.unitCps}`,
          `${ui.cpmLabel}: ${formatInt(lang, stats.cpm)} ${ui.unitCpm}`,
          `${ui.totalClicksLabel}: ${formatInt(lang, stats.totalClicks)}`,
          `${ui.avgIntervalLabel}: ${stats.avgIntervalMs === null ? ui.dashEmpty : `${formatOne(lang, stats.avgIntervalMs)} ${ui.unitMs}`}`,
          `${ui.jitterLabel}: ${stats.jitterStdMs === null ? ui.dashEmpty : `${formatOne(lang, stats.jitterStdMs)} ${ui.unitMs}`}`,
          `${ui.consistencyLabel}: ${stats.consistencyFraction === null ? ui.dashEmpty : formatPercent(lang, stats.consistencyFraction)}`,
          `${ui.rankLabel}: ${rankName}`,
          `${ui.colBounces}: ${formatInt(lang, stats.anomalyCount)}`,
        ].join('\n')
      : '';

  return (
    <div className="cps-lab">
      <style>{CPS_LAB_CSS}</style>

      <div className="cps-controls-bar" role="region" aria-label={ui.controlsHeading}>
        <div className="cps-control-group">
          <span className="cps-control-label">{ui.durationLabel}</span>
          <div className="cps-btn-row" role="group" aria-label={ui.durationLabel}>
            {DURATION_MODES.map((sec) => (
              <button
                key={sec}
                type="button"
                data-cps-control="true"
                className="btn cps-btn-compact"
                aria-pressed={durationSec === sec}
                onClick={() => handleSelectDuration(sec)}
              >
                <span dir="ltr">{`${sec}${ui.durationUnitShort}`}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="cps-control-group">
          <span className="cps-control-label">{ui.inputModeLabel}</span>
          <div className="cps-btn-row" role="group" aria-label={ui.inputModeLabel}>
            {INPUT_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                data-cps-control="true"
                className="btn cps-btn-compact"
                aria-pressed={inputMode === mode}
                onClick={() => handleSelectInputMode(mode)}
              >
                {getInputLabel(mode, ui)}
              </button>
            ))}
          </div>
        </div>

        <div className="cps-btn-row">
          <button
            type="button"
            data-cps-control="true"
            className="btn cps-btn-compact"
            onClick={() => resetRun()}
          >
            <IconRefresh size={16} aria-hidden />
            {phase === 'done' ? ui.tryAgainBtn : ui.resetBtn}
          </button>
        </div>
      </div>

      <div className="split">
        <div className="cps-pad-wrap" role="region" aria-label={ui.padHeading}>
          <div className="cps-timer-header">
            <span className="cps-status-pill" data-phase={phase}>
              {phase === 'done' ? (
                <IconCheck size={15} aria-hidden />
              ) : (
                <IconHandClick size={15} aria-hidden />
              )}
              {statusLabel}
            </span>
            <span
              className="cps-timer-readout"
              dir="ltr"
              aria-label={`${ui.timeRemainingLabel}: ${formatCps(lang, remainingSec)}${ui.durationUnitShort}`}
            >
              <IconClock size={16} aria-hidden />
              <span>{`${formatCps(lang, remainingSec)}${ui.durationUnitShort}`}</span>
            </span>
          </div>

          <div
            className="cps-progress-track"
            role="progressbar"
            aria-label={ui.progressAriaLabel}
            aria-valuemin={0}
            aria-valuemax={durationSec}
            aria-valuenow={Number((elapsedMs / 1000).toFixed(2))}
          >
            <div
              className="cps-progress-fill"
              data-phase={phase}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div
            ref={padRef}
            role="button"
            tabIndex={0}
            aria-label={ui.padAriaLabel}
            className="cps-pad"
            data-phase={phase}
            onPointerDown={handlePadPointerDown}
            onKeyDown={handlePadKeyDown}
            onContextMenu={handlePadContextMenu}
          >
            {ripples.map((r) => (
              <span
                key={r.id}
                className="cps-ripple"
                style={{ left: `${r.xPct}%`, top: `${r.yPct}%` }}
                aria-hidden
              />
            ))}

            <div className="cps-pad-content">
              <span className="cps-pad-count-label">{ui.clicksCounterLabel}</span>
              <span className="cps-pad-count" dir="ltr">
                {formatInt(lang, stats.totalClicks)}
              </span>
              <p className="cps-pad-prompt">{padPrompt}</p>
            </div>
          </div>

          {inputMode === 'right' && (
            <p className="cps-pad-hint">
              <IconInfoCircle size={15} aria-hidden />
              <span>{ui.rightClickHint}</span>
            </p>
          )}
          {inputMode === 'space' && (
            <p className="cps-pad-hint">
              <IconInfoCircle size={15} aria-hidden />
              <span>{ui.spacebarHint}</span>
            </p>
          )}
        </div>

        <div className="panel stack">
          <div className="cps-headline-row">
            <h2>{ui.telemetryHeading}</h2>
            <span className="cps-rank-badge" data-tone={currentRank.tone}>
              <IconSparkles size={14} aria-hidden />
              {rankName}
            </span>
          </div>

          <div className="stack" aria-live="polite">
            <div>
              <span className="cps-kpi-label">
                {phase === 'running' ? ui.liveCpsLabel : ui.finalCpsLabel}
              </span>
              <span className="stat" dir="ltr">
                {`${formatCps(lang, stats.cps)} ${ui.unitCps}`}
              </span>
              <span className="meta" dir="ltr">
                {`${ui.cpmLabel}: ${formatInt(lang, stats.cpm)} ${ui.unitCpm}`}
              </span>
            </div>

            <div className="cps-kpi-grid">
              <div className="cps-kpi-card">
                <span className="cps-kpi-label">{ui.totalClicksLabel}</span>
                <span className="cps-kpi-value" dir="ltr">
                  {formatInt(lang, stats.totalClicks)}
                </span>
              </div>
              <div className="cps-kpi-card">
                <span className="cps-kpi-label">{ui.peakCpsLabel}</span>
                <span className="cps-kpi-value" dir="ltr">
                  {`${formatInt(lang, stats.peak1sCps)} ${ui.unitCps}`}
                </span>
              </div>
              <div className="cps-kpi-card">
                <span className="cps-kpi-label">{ui.avgIntervalLabel}</span>
                <span className="cps-kpi-value" dir="ltr">
                  {stats.avgIntervalMs === null
                    ? ui.dashEmpty
                    : `${formatOne(lang, stats.avgIntervalMs)} ${ui.unitMs}`}
                </span>
              </div>
              <div className="cps-kpi-card">
                <span className="cps-kpi-label">{ui.minMaxIntervalLabel}</span>
                <span className="cps-kpi-value" dir="ltr">
                  {stats.minIntervalMs === null || stats.maxIntervalMs === null
                    ? ui.dashEmpty
                    : `${formatOne(lang, stats.minIntervalMs)} / ${formatOne(lang, stats.maxIntervalMs)} ${ui.unitMs}`}
                </span>
              </div>
              <div className="cps-kpi-card">
                <span className="cps-kpi-label">{ui.jitterLabel}</span>
                <span className="cps-kpi-value" dir="ltr">
                  {stats.jitterStdMs === null
                    ? ui.dashEmpty
                    : `${formatOne(lang, stats.jitterStdMs)} ${ui.unitMs}`}
                </span>
              </div>
              <div className="cps-kpi-card">
                <span className="cps-kpi-label">{ui.consistencyLabel}</span>
                <span className="cps-kpi-value" dir="ltr">
                  {stats.consistencyFraction === null
                    ? ui.dashEmpty
                    : formatPercent(lang, stats.consistencyFraction)}
                </span>
              </div>
            </div>

            {stats.anomalyCount > 0 && shortestAnomalyMs !== null ? (
              <div className="cps-alert-box" data-state="warn" role="alert">
                <IconAlertTriangle size={18} aria-hidden />
                <div className="stack" style={{ gap: '4px' }}>
                  <strong>{ui.bounceAlertTitle}</strong>
                  <span>
                    {formatTemplate(ui.bounceAlertDetail, {
                      count: formatInt(lang, stats.anomalyCount),
                      minGap: formatOne(lang, shortestAnomalyMs),
                    })}
                  </span>
                  <span>{ui.bounceTip}</span>
                </div>
              </div>
            ) : stats.totalClicks >= 2 ? (
              <div className="cps-alert-box" data-state="ok">
                <IconCheck size={18} aria-hidden />
                <span>{ui.bounceCleanStatus}</span>
              </div>
            ) : (
              <div className="cps-alert-box">
                <IconInfoCircle size={18} aria-hidden />
                <span>{ui.bounceWaitingStatus}</span>
              </div>
            )}

            <div className="actions">
              <button
                type="button"
                data-cps-control="true"
                className="btn primary"
                onClick={() => resetRun()}
              >
                <IconRefresh size={18} aria-hidden />
                {phase === 'done' ? ui.tryAgainBtn : ui.resetBtn}
              </button>
              <Copy common={common} text={summaryText}>
                {ui.copyResultBtn}
              </Copy>
            </div>
          </div>
        </div>
      </div>

      <section className="panel stack">
        <div className="cps-section-head">
          <div className="stack" style={{ gap: '4px' }}>
            <h2 className="cps-section-title">
              <IconActivity size={20} aria-hidden />
              {ui.chartHeading}
            </h2>
            <span className="meta">{ui.chartSubtitle}</span>
          </div>
        </div>

        <div className="cps-chart-wrap">
          <svg
            className="cps-chart-svg"
            viewBox={`0 0 ${curve.width} ${curve.height}`}
            role="img"
            aria-label={ui.chartAriaLabel}
          >
            <text
              x={curve.pad.left - 8}
              y={11}
              textAnchor="end"
              fontSize="10"
              fontWeight="600"
              fill="#5e6677"
            >
              {ui.chartYAxisLabel}
            </text>

            {curve.yTicks.map((tickItem) => (
              <g key={tickItem.value}>
                <line
                  x1={curve.pad.left}
                  y1={tickItem.y}
                  x2={curve.width - curve.pad.right}
                  y2={tickItem.y}
                  stroke="#d9dee8"
                  strokeWidth={1}
                />
                <text
                  x={curve.pad.left - 8}
                  y={tickItem.y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#5e6677"
                >
                  {formatInt(lang, tickItem.value)}
                </text>
              </g>
            ))}

            {curve.xTicks.map((tickItem) => (
              <text
                key={tickItem.valueSec}
                x={tickItem.x}
                y={curve.height - 8}
                textAnchor={
                  tickItem.valueSec === 0
                    ? 'start'
                    : tickItem.valueSec === durationSec
                      ? 'end'
                      : 'middle'
                }
                fontSize="11"
                fill="#5e6677"
              >
                {formatDurationTick(lang, tickItem.valueSec, ui.durationUnitShort)}
              </text>
            ))}

            <line
              x1={curve.pad.left}
              y1={curve.pad.top}
              x2={curve.pad.left}
              y2={curve.pad.top + curve.plotHeight}
              stroke="#c8d0de"
              strokeWidth={1}
            />

            {stats.totalClicks > 0 && curve.areaPolygon && (
              <polygon points={curve.areaPolygon} fill="#00609322" />
            )}

            {stats.totalClicks > 0 && (
              <line
                x1={curve.pad.left}
                y1={curve.avgY}
                x2={curve.width - curve.pad.right}
                y2={curve.avgY}
                stroke="#1f7a4d"
                strokeWidth={1.75}
                strokeDasharray="6 4"
              />
            )}

            {stats.totalClicks > 0 && curve.polyline && (
              <polyline
                points={curve.polyline}
                fill="none"
                stroke="#006093"
                strokeWidth={2.25}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {stats.totalClicks === 0 && (
              <text
                x={curve.pad.left + curve.plotWidth / 2}
                y={curve.pad.top + curve.plotHeight / 2 + 4}
                textAnchor="middle"
                fontSize="13"
                fill="#5e6677"
              >
                {ui.chartEmptyNote}
              </text>
            )}
          </svg>

          <div className="cps-chart-legend">
            <span className="cps-legend-item">
              <span className="cps-swatch-line" aria-hidden />
              <span>{ui.chartLegendBucket}</span>
            </span>
            <span className="cps-legend-item">
              <span className="cps-swatch-dash" aria-hidden />
              <span>
                {`${ui.chartLegendAverage}: `}
                <strong dir="ltr">{`${formatCps(lang, stats.cps)} ${ui.unitCps}`}</strong>
              </span>
            </span>
          </div>
        </div>
      </section>

      <section className="panel stack">
        <div className="cps-section-head">
          <h2 className="cps-section-title">
            <IconTable size={20} aria-hidden />
            {ui.historyHeading}
          </h2>
          <div className="cps-btn-row">
            <button
              type="button"
              data-cps-control="true"
              className="btn cps-btn-compact"
              disabled={session.records.length === 0}
              onClick={handleExportCsv}
            >
              <IconDownload size={16} aria-hidden />
              {ui.historyExportCsv}
            </button>
            <button
              type="button"
              data-cps-control="true"
              className="btn cps-btn-compact"
              disabled={session.records.length === 0}
              onClick={() => dispatchSession({ type: 'clear' })}
            >
              <IconTrash size={16} aria-hidden />
              {ui.historyClearBtn}
            </button>
          </div>
        </div>

        {session.records.length === 0 ? (
          <p className="meta">{ui.historyEmpty}</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colMode}</th>
                  <th>{ui.colInput}</th>
                  <th>{ui.colClicks}</th>
                  <th>{ui.colCps}</th>
                  <th>{ui.colPeak}</th>
                  <th>{ui.colConsistency}</th>
                  <th>{ui.colBounces}</th>
                  <th>{ui.colTimestamp}</th>
                  <th>{ui.colAction}</th>
                </tr>
              </thead>
              <tbody>
                {session.records.map((rec) => {
                  const isBest = rec.id === bestRecordId;
                  return (
                    <tr key={rec.id} className={isBest ? 'active' : undefined}>
                      <td dir="ltr">
                        <span>{`${rec.durationSec}${ui.durationUnitShort}`}</span>
                        {isBest && (
                          <span className="cps-best-tag">
                            <IconSparkles size={11} aria-hidden />
                            {ui.historyBestBadge}
                          </span>
                        )}
                      </td>
                      <td>{getInputLabel(rec.inputMode, ui)}</td>
                      <td dir="ltr">{formatInt(lang, rec.totalClicks)}</td>
                      <td dir="ltr">
                        <strong>{formatCps(lang, rec.cps)}</strong>
                      </td>
                      <td dir="ltr">{formatInt(lang, rec.peak1sCps)}</td>
                      <td dir="ltr">
                        {rec.consistencyFraction === null
                          ? ui.dashEmpty
                          : formatPercent(lang, rec.consistencyFraction)}
                      </td>
                      <td dir="ltr">{formatInt(lang, rec.anomalyCount)}</td>
                      <td dir="ltr">{formatClock(lang, rec.timestampIso)}</td>
                      <td>
                        <button
                          type="button"
                          data-cps-control="true"
                          className="cps-icon-btn"
                          aria-label={ui.historyRemoveAria}
                          onClick={() => dispatchSession({ type: 'remove', id: rec.id })}
                        >
                          <IconX size={16} aria-hidden />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel stack">
        <div className="stack" style={{ gap: '4px' }}>
          <h2>{ui.guideHeading}</h2>
          <span className="meta">{ui.guideSubtitle}</span>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colTechnique}</th>
                <th>{ui.colTypicalCps}</th>
                <th>{ui.colBounceRisk}</th>
              </tr>
            </thead>
            <tbody>
              {TECHNIQUE_GUIDE.map((item) => {
                const copy = getTechniqueCopy(item.id, ui);
                return (
                  <tr key={item.id}>
                    <td>
                      <div className="stack" style={{ gap: '2px' }}>
                        <strong>{copy.name}</strong>
                        <span className="meta">{copy.note}</span>
                      </div>
                    </td>
                    <td dir="ltr">
                      {`${formatInt(lang, item.typicalMinCps)}–${formatInt(lang, item.typicalMaxCps)} ${ui.unitCps}`}
                    </td>
                    <td>
                      <span className="cps-risk-pill" data-risk={item.doubleClickRisk}>
                        {getRiskLabel(item.doubleClickRisk, ui)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
