import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconFlag,
  IconKeyboard,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
  IconRestore,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  LANE_COLORS,
  MAX_LANES,
  MAX_LANE_NAME_LENGTH,
  MIN_LANES,
  addLane,
  canRecordLap,
  collectExportRows,
  computeLaneStats,
  countRunningLanes,
  countTotalLaps,
  createInitialState,
  deleteLane,
  exportLapsCsv,
  exportLapsMarkdown,
  formatElapsedMs,
  formatPercent,
  formatSeconds,
  formatSignedDeltaSeconds,
  getLaneElapsedMs,
  hasRunningLane,
  lapAllRunningLanes,
  pauseAllLanes,
  pauseLane,
  recordLap,
  renameLane,
  resetAllLanes,
  resetLane,
  selectActiveLane,
  setLaneColor,
  startAllLanes,
  startLane,
  toggleLane,
  type ConsistencyRating,
  type ExportHeaders,
  type ExportSortMode,
  type LaneColor,
  type LaneLapStats,
  type StateErrorCode,
  type StopwatchState,
} from './stopwatch';

const CHART_MAX_BARS = 40;
const FASTEST_BAR_COLOR = '#16a34a';
const SLOWEST_BAR_COLOR = '#d97706';

const COLOR_HEX: Record<LaneColor, string> = {
  blue: '#2563eb',
  emerald: '#059669',
  amber: '#d97706',
  rose: '#e11d48',
  violet: '#7c3aed',
  cyan: '#0891b2',
  orange: '#ea580c',
  slate: '#475569',
};

function getColorLabel(ui: Record<string, string>, color: LaneColor): string {
  switch (color) {
    case 'blue':
      return ui.colorBlue;
    case 'emerald':
      return ui.colorEmerald;
    case 'amber':
      return ui.colorAmber;
    case 'rose':
      return ui.colorRose;
    case 'violet':
      return ui.colorViolet;
    case 'cyan':
      return ui.colorCyan;
    case 'orange':
      return ui.colorOrange;
    case 'slate':
      return ui.colorSlate;
  }
}

function getConsistencyLabel(ui: Record<string, string>, rating: ConsistencyRating): string {
  switch (rating) {
    case 'excellent':
      return ui.consistencyExcellent;
    case 'steady':
      return ui.consistencySteady;
    case 'variable':
      return ui.consistencyVariable;
    case 'single':
      return ui.consistencySingle;
    case 'none':
      return ui.consistencyNone;
  }
}

function getErrorMessage(ui: Record<string, string>, code: StateErrorCode): string {
  switch (code) {
    case 'max_lanes':
      return ui.errorMaxLanes;
    case 'min_lanes':
      return ui.errorMinLanes;
    case 'empty_name':
      return ui.errorEmptyName;
    case 'max_laps':
      return ui.errorMaxLaps;
    case 'not_found':
      return ui.errorMinLanes;
  }
}

function getNowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function buildExportHeaders(ui: Record<string, string>): ExportHeaders {
  return {
    order: ui.csvOrder,
    lane: ui.csvLane,
    color: ui.csvColor,
    lap: ui.csvLap,
    splitTime: ui.csvSplitTime,
    splitMs: ui.csvSplitMs,
    cumulativeTime: ui.csvCumulativeTime,
    cumulativeMs: ui.csvCumulativeMs,
    deltaVsAvg: ui.csvDeltaVsAvg,
  };
}

function buildColorLabels(ui: Record<string, string>): Record<LaneColor, string> {
  return {
    blue: ui.colorBlue,
    emerald: ui.colorEmerald,
    amber: ui.colorAmber,
    rose: ui.colorRose,
    violet: ui.colorViolet,
    cyan: ui.colorCyan,
    orange: ui.colorOrange,
    slate: ui.colorSlate,
  };
}

type SplitBarChartProps = {
  laneName: string;
  laneColor: LaneColor;
  stats: LaneLapStats;
  ui: Record<string, string>;
};

function SplitBarChart({ laneName, laneColor, stats, ui }: SplitBarChartProps) {
  const isTruncated = stats.deltas.length > CHART_MAX_BARS;
  const visibleRows = isTruncated
    ? stats.deltas.slice(stats.deltas.length - CHART_MAX_BARS)
    : stats.deltas;

  const avgMs = stats.averageMs ?? 0;
  let maxSplitMs = avgMs;
  for (const row of visibleRows) {
    if (row.lap.splitMs > maxSplitMs) maxSplitMs = row.lap.splitMs;
  }
  const safeMax = maxSplitMs > 0 ? maxSplitMs * 1.12 : 1000;

  const viewWidth = 640;
  const viewHeight = 210;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 34;
  const plotWidth = viewWidth - padLeft - padRight;
  const plotHeight = viewHeight - padTop - padBottom;

  const slotWidth = plotWidth / Math.max(visibleRows.length, 1);
  const gap = Math.min(8, Math.max(2, slotWidth * 0.2));
  const barWidth = Math.max(4, Math.min(44, slotWidth - gap));
  const avgY = padTop + plotHeight - (avgMs / safeMax) * plotHeight;
  const midMs = safeMax / 2;
  const midY = padTop + plotHeight - (midMs / safeMax) * plotHeight;

  const ariaLabel = `${ui.chartAriaPrefix} ${laneName}`;
  const showAllBarLabels = visibleRows.length <= 16;

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <strong style={{ fontSize: '0.95rem' }}>{ui.chartTitle}</strong>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.75rem',
            fontSize: '0.8rem',
            alignItems: 'center',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <span
              aria-hidden
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '2px',
                backgroundColor: FASTEST_BAR_COLOR,
              }}
            />
            {ui.chartLegendFastest}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <span
              aria-hidden
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '2px',
                backgroundColor: SLOWEST_BAR_COLOR,
              }}
            />
            {ui.chartLegendSlowest}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <span
              aria-hidden
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '2px',
                backgroundColor: COLOR_HEX[laneColor],
              }}
            />
            {ui.chartLegendNormal}
          </span>
        </div>
      </div>

      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${viewWidth} ${viewHeight}`}
          role="img"
          aria-label={ariaLabel}
          style={{ width: '100%', maxWidth: '100%', height: 'auto', display: 'block' }}
        >
          <line
            x1={padLeft}
            y1={padTop}
            x2={viewWidth - padRight}
            y2={padTop}
            stroke="currentColor"
            strokeOpacity={0.12}
            strokeWidth={1}
          />
          <line
            x1={padLeft}
            y1={midY}
            x2={viewWidth - padRight}
            y2={midY}
            stroke="currentColor"
            strokeOpacity={0.12}
            strokeWidth={1}
          />
          <line
            x1={padLeft}
            y1={padTop + plotHeight}
            x2={viewWidth - padRight}
            y2={padTop + plotHeight}
            stroke="currentColor"
            strokeOpacity={0.35}
            strokeWidth={1}
          />

          <text
            x={padLeft - 8}
            y={padTop + 4}
            textAnchor="end"
            fontSize={10}
            fill="currentColor"
            fillOpacity={0.7}
          >
            {formatSeconds(safeMax, ui.secondsShort)}
          </text>
          <text
            x={padLeft - 8}
            y={midY + 4}
            textAnchor="end"
            fontSize={10}
            fill="currentColor"
            fillOpacity={0.7}
          >
            {formatSeconds(midMs, ui.secondsShort)}
          </text>
          <text
            x={padLeft - 8}
            y={padTop + plotHeight + 4}
            textAnchor="end"
            fontSize={10}
            fill="currentColor"
            fillOpacity={0.7}
          >
            {formatSeconds(0, ui.secondsShort)}
          </text>

          {visibleRows.map((row, index) => {
            const ratio = Math.min(1, Math.max(0, row.lap.splitMs / safeMax));
            const height = Math.max(2, ratio * plotHeight);
            const x = padLeft + index * slotWidth + (slotWidth - barWidth) / 2;
            const y = padTop + plotHeight - height;
            const fill = row.isFastest
              ? FASTEST_BAR_COLOR
              : row.isSlowest
                ? SLOWEST_BAR_COLOR
                : COLOR_HEX[laneColor];
            const showLapTick =
              showAllBarLabels ||
              index === 0 ||
              index === visibleRows.length - 1 ||
              index % Math.ceil(visibleRows.length / 8) === 0;

            return (
              <g key={row.lap.lapNumber}>
                <rect x={x} y={y} width={barWidth} height={height} rx={3} fill={fill} />
                {showAllBarLabels && (
                  <text
                    x={x + barWidth / 2}
                    y={Math.max(12, y - 5)}
                    textAnchor="middle"
                    fontSize={9.5}
                    fontWeight={row.isFastest || row.isSlowest ? 700 : 500}
                    fill="currentColor"
                    fillOpacity={0.85}
                  >
                    {formatSeconds(row.lap.splitMs, '')}
                  </text>
                )}
                {showLapTick && (
                  <text
                    x={x + barWidth / 2}
                    y={padTop + plotHeight + 16}
                    textAnchor="middle"
                    fontSize={10}
                    fill="currentColor"
                    fillOpacity={0.75}
                  >
                    #{row.lap.lapNumber}
                  </text>
                )}
              </g>
            );
          })}

          {avgMs > 0 && (
            <>
              <line
                x1={padLeft}
                y1={avgY}
                x2={viewWidth - padRight}
                y2={avgY}
                stroke="currentColor"
                strokeOpacity={0.75}
                strokeWidth={1.5}
                strokeDasharray="5 4"
              />
              <text
                x={viewWidth - padRight}
                y={Math.max(padTop + 10, avgY - 5)}
                textAnchor="end"
                fontSize={10}
                fontWeight={600}
                fill="currentColor"
                fillOpacity={0.85}
              >
                {`${ui.chartAverageLine}: ${formatElapsedMs(avgMs)}`}
              </text>
            </>
          )}
        </svg>
      </div>

      {isTruncated && (
        <p className="meta" style={{ margin: 0, fontSize: '0.82rem' }}>
          {ui.chartTruncatedNote}
        </p>
      )}
    </div>
  );
}

export default function App({ ui, common }: AppProps) {
  const [state, setState] = useState<StopwatchState>(() =>
    createInitialState([ui.defaultLane1, ui.defaultLane2]),
  );
  const [nowMs, setNowMs] = useState<number>(() => getNowMs());
  const [draftNames, setDraftNames] = useState<Record<string, string>>(() => ({
    'lane-1': ui.defaultLane1,
    'lane-2': ui.defaultLane2,
  }));
  const [shortcutsEnabled, setShortcutsEnabled] = useState(true);
  const [sortMode, setSortMode] = useState<ExportSortMode>('chronological');
  const [previewFormat, setPreviewFormat] = useState<'csv' | 'markdown'>('csv');
  const [errorCode, setErrorCode] = useState<StateErrorCode | null>(null);

  const stateRef = useRef<StopwatchState>(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const anyRunning = hasRunningLane(state);
  const runningCount = countRunningLanes(state);
  const totalLaps = countTotalLaps(state);

  useEffect(() => {
    if (!anyRunning) return;
    let rafId = 0;
    const tick = () => {
      setNowMs(getNowMs());
      rafId = requestAnimationFrame(tick);
    };
    setNowMs(getNowMs());
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [anyRunning]);

  const handleToggleLane = useCallback((laneId: string) => {
    const t = getNowMs();
    setNowMs(t);
    setErrorCode(null);
    setState((current) => toggleLane(selectActiveLane(current, laneId), laneId, t));
  }, []);

  const handleLapLane = useCallback((laneId: string) => {
    const t = getNowMs();
    setNowMs(t);
    setState((current) => {
      const result = recordLap(selectActiveLane(current, laneId), laneId, t);
      if (!result.ok && result.error) {
        setErrorCode(result.error);
      } else {
        setErrorCode(null);
      }
      return result.state;
    });
  }, []);

  const handleResetLane = useCallback((laneId: string) => {
    const t = getNowMs();
    setNowMs(t);
    setErrorCode(null);
    setState((current) => resetLane(current, laneId));
  }, []);

  const handleAddLane = useCallback(() => {
    setState((current) => {
      const defaultName = `${ui.newLaneDefaultPrefix} ${current.nextLaneSeq}`;
      const result = addLane(current, defaultName);
      if (!result.ok) {
        setErrorCode(result.error ?? 'max_lanes');
        return current;
      }
      setErrorCode(null);
      if (result.addedLaneId) {
        const addedId = result.addedLaneId;
        setDraftNames((prev) => ({ ...prev, [addedId]: defaultName }));
      }
      return result.state;
    });
  }, [ui.newLaneDefaultPrefix]);

  const handleDeleteLane = useCallback((laneId: string) => {
    setState((current) => {
      const result = deleteLane(current, laneId);
      if (!result.ok) {
        setErrorCode(result.error ?? 'min_lanes');
        return current;
      }
      setErrorCode(null);
      setDraftNames((prev) => {
        const next: Record<string, string> = { ...prev };
        delete next[laneId];
        return next;
      });
      return result.state;
    });
  }, []);

  const handleRenameInput = useCallback((laneId: string, rawValue: string) => {
    setDraftNames((prev) => ({ ...prev, [laneId]: rawValue }));
    if (rawValue.trim().length > 0) {
      setErrorCode(null);
      setState((current) => renameLane(current, laneId, rawValue).state);
    }
  }, []);

  const handleRenameBlur = useCallback((laneId: string) => {
    const currentLane = stateRef.current.lanes.find((lane) => lane.id === laneId);
    if (!currentLane) return;
    setDraftNames((prev) => {
      const draft = prev[laneId] ?? currentLane.name;
      if (!draft.trim()) {
        setErrorCode('empty_name');
        return { ...prev, [laneId]: currentLane.name };
      }
      const result = renameLane(stateRef.current, laneId, draft);
      if (result.ok) {
        setErrorCode(null);
        setState(result.state);
        const committed = result.state.lanes.find((lane) => lane.id === laneId)?.name ?? draft;
        return { ...prev, [laneId]: committed };
      }
      return { ...prev, [laneId]: currentLane.name };
    });
  }, []);

  const handleStartAll = useCallback(() => {
    const t = getNowMs();
    setNowMs(t);
    setErrorCode(null);
    setState((current) => startAllLanes(current, t));
  }, []);

  const handlePauseAll = useCallback(() => {
    const t = getNowMs();
    setNowMs(t);
    setErrorCode(null);
    setState((current) => pauseAllLanes(current, t));
  }, []);

  const handleLapAll = useCallback(() => {
    const t = getNowMs();
    setNowMs(t);
    setErrorCode(null);
    setState((current) => lapAllRunningLanes(current, t));
  }, []);

  const handleResetAll = useCallback(() => {
    const t = getNowMs();
    setNowMs(t);
    setErrorCode(null);
    setState((current) => resetAllLanes(current));
  }, []);

  useEffect(() => {
    if (!shortcutsEnabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isEditable =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(target?.isContentEditable);
      if (isEditable) return;

      const activeId = stateRef.current.activeLaneId;
      if (e.code === 'Space' || e.key === ' ') {
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        const t = getNowMs();
        setNowMs(t);
        setErrorCode(null);
        setState((current) => toggleLane(current, activeId, t));
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === 'l') {
        e.preventDefault();
        const t = getNowMs();
        setNowMs(t);
        setState((current) => {
          const result = recordLap(current, activeId, t);
          if (!result.ok && result.error) setErrorCode(result.error);
          else setErrorCode(null);
          return result.state;
        });
        return;
      }

      if (lower === 'r') {
        e.preventDefault();
        const t = getNowMs();
        setNowMs(t);
        setErrorCode(null);
        setState((current) => resetLane(current, activeId));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcutsEnabled]);

  const activeLane = useMemo(
    () => state.lanes.find((lane) => lane.id === state.activeLaneId) ?? state.lanes[0],
    [state.lanes, state.activeLaneId],
  );

  const activeStats = useMemo(
    () => computeLaneStats(activeLane ? activeLane.laps : []),
    [activeLane],
  );

  const exportHeaders = useMemo(() => buildExportHeaders(ui), [ui]);
  const colorLabels = useMemo(() => buildColorLabels(ui), [ui]);

  const exportRowCount = useMemo(
    () => collectExportRows(state, sortMode).length,
    [state, sortMode],
  );

  const csvOutput = useMemo(
    () => exportLapsCsv(state, { sortMode, headers: exportHeaders, colorLabels }),
    [state, sortMode, exportHeaders, colorLabels],
  );

  const markdownOutput = useMemo(
    () => exportLapsMarkdown(state, { sortMode, headers: exportHeaders, colorLabels }),
    [state, sortMode, exportHeaders, colorLabels],
  );

  const canStartAny = state.lanes.some((lane) => !lane.running);
  const canPauseAny = runningCount > 0;
  const canLapAll = state.lanes.some((lane) => lane.running && canRecordLap(lane, nowMs));
  const canResetAny = state.lanes.some(
    (lane) => lane.running || lane.accumulatedMs > 0 || lane.laps.length > 0,
  );
  const atMaxLanes = state.lanes.length >= MAX_LANES;
  const atMinLanes = state.lanes.length <= MIN_LANES;

  const previewText = previewFormat === 'csv' ? csvOutput : markdownOutput;

  return (
    <div className="stack">
      <div className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}
        >
          <p role="status" aria-live="polite" style={{ margin: 0, fontWeight: 600 }}>
            {ui.runningLabel}: <strong dir="ltr">{runningCount}</strong> ·{' '}
            {ui.lanesLabel}: <strong dir="ltr">{state.lanes.length}/{MAX_LANES}</strong> ·{' '}
            {ui.totalLapsLabel}: <strong dir="ltr">{totalLaps}</strong> ·{' '}
            {ui.activeLaneLabel}:{' '}
            <strong style={{ color: COLOR_HEX[activeLane.color] }}>{activeLane.name}</strong>
          </p>
          <button
            type="button"
            className={shortcutsEnabled ? 'btn primary' : 'btn'}
            aria-pressed={shortcutsEnabled}
            onClick={() => setShortcutsEnabled((prev) => !prev)}
          >
            <IconKeyboard size={18} aria-hidden />
            {shortcutsEnabled ? ui.shortcutsOn : ui.shortcutsOff}
          </button>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn primary"
            disabled={!canStartAny}
            onClick={handleStartAll}
          >
            <IconPlayerPlay size={18} aria-hidden />
            {ui.startAll}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!canPauseAny}
            onClick={handlePauseAll}
          >
            <IconPlayerPause size={18} aria-hidden />
            {ui.pauseAll}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!canLapAll}
            onClick={handleLapAll}
          >
            <IconFlag size={18} aria-hidden />
            {ui.lapAll}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!canResetAny}
            onClick={handleResetAll}
          >
            <IconRestore size={18} aria-hidden />
            {ui.resetAll}
          </button>
          <button
            type="button"
            className="btn"
            disabled={atMaxLanes}
            onClick={handleAddLane}
          >
            <IconPlus size={18} aria-hidden />
            {ui.addLane} ({state.lanes.length}/{MAX_LANES})
          </button>
        </div>

        <p className="meta" style={{ margin: 0, fontSize: '0.85rem' }}>
          {ui.shortcutsHint}
        </p>

        {errorCode && (
          <p role="alert" style={{ margin: 0, color: '#b91c1c', fontWeight: 600 }}>
            {getErrorMessage(ui, errorCode)}
          </p>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
          gap: '1rem',
        }}
      >
        {state.lanes.map((lane) => {
          const isSelected = lane.id === state.activeLaneId;
          const accent = COLOR_HEX[lane.color];
          const elapsedMs = getLaneElapsedMs(lane, nowMs);
          const lapAllowed = canRecordLap(lane, nowMs);
          const laneStats = computeLaneStats(lane.laps);
          const hasAnyProgress = lane.running || lane.accumulatedMs > 0 || lane.laps.length > 0;
          const statusText = lane.running
            ? ui.statusRunning
            : lane.accumulatedMs > 0 || lane.laps.length > 0
              ? ui.statusPaused
              : ui.statusReady;

          return (
            <section
              key={lane.id}
              data-lane-id={lane.id}
              className="panel stack"
              style={{
                gap: '0.75rem',
                borderWidth: isSelected ? '2px' : undefined,
                borderColor: isSelected ? accent : undefined,
                boxShadow: isSelected
                  ? `0 0 0 2px color-mix(in srgb, ${accent} 24%, transparent)`
                  : undefined,
                borderTopWidth: '5px',
                borderTopColor: accent,
              }}
            >
              <div
                className="row"
                style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                  }}
                >
                  <span
                    aria-hidden
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '999px',
                      backgroundColor: accent,
                    }}
                  />
                  {statusText} · {ui.lapsCountLabel}:{' '}
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {lane.laps.length}
                  </strong>
                </span>
                <button
                  type="button"
                  className={isSelected ? 'btn primary' : 'btn'}
                  aria-pressed={isSelected}
                  style={{ padding: '0.25rem 0.65rem', fontSize: '0.8rem' }}
                  onClick={() => setState((current) => selectActiveLane(current, lane.id))}
                >
                  {isSelected ? ui.selectedBadge : ui.selectLane}
                </button>
              </div>

              <label style={{ fontSize: '0.82rem', gap: '0.25rem' }}>
                {ui.laneNameLabel}
                <input
                  type="text"
                  maxLength={MAX_LANE_NAME_LENGTH}
                  value={draftNames[lane.id] ?? lane.name}
                  placeholder={ui.laneNamePlaceholder}
                  onFocus={() => setState((current) => selectActiveLane(current, lane.id))}
                  onChange={(e) => handleRenameInput(lane.id, e.target.value)}
                  onBlur={() => handleRenameBlur(lane.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.currentTarget.blur();
                    }
                  }}
                />
              </label>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.35rem',
                  alignItems: 'center',
                }}
                role="group"
                aria-label={`${ui.colorTagLabel}: ${lane.name}`}
              >
                {LANE_COLORS.map((color) => {
                  const selectedColor = lane.color === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      aria-label={`${ui.colorTagLabel}: ${getColorLabel(ui, color)}`}
                      aria-pressed={selectedColor}
                      onClick={() => setState((current) => setLaneColor(current, lane.id, color))}
                      style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '999px',
                        padding: 0,
                        cursor: 'pointer',
                        backgroundColor: COLOR_HEX[color],
                        border: selectedColor
                          ? '2px solid currentColor'
                          : '2px solid transparent',
                        outline: selectedColor ? '2px solid transparent' : 'none',
                        boxShadow: selectedColor ? '0 0 0 1px #ffffff inset' : 'none',
                      }}
                    />
                  );
                })}
              </div>

              <div
                role="timer"
                dir="ltr"
                style={{
                  fontSize: 'clamp(2rem, 5vw, 2.75rem)',
                  fontWeight: 800,
                  lineHeight: 1.1,
                  letterSpacing: '-0.02em',
                  fontVariantNumeric: 'tabular-nums',
                  textAlign: 'center',
                  paddingBlock: '0.25rem',
                }}
              >
                {formatElapsedMs(elapsedMs)}
              </div>

              {laneStats.count > 0 && laneStats.fastestLap && laneStats.averageMs !== null && laneStats.slowestLap && (
                <div
                  className="row"
                  style={{
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                    fontSize: '0.78rem',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>
                    {ui.miniFastest}:{' '}
                    <strong dir="ltr" style={{ color: FASTEST_BAR_COLOR }}>
                      {formatElapsedMs(laneStats.fastestLap.splitMs)}
                    </strong>
                  </span>
                  <span>
                    {ui.miniAverage}:{' '}
                    <strong dir="ltr">{formatElapsedMs(laneStats.averageMs)}</strong>
                  </span>
                  <span>
                    {ui.miniSlowest}:{' '}
                    <strong dir="ltr" style={{ color: SLOWEST_BAR_COLOR }}>
                      {formatElapsedMs(laneStats.slowestLap.splitMs)}
                    </strong>
                  </span>
                </div>
              )}

              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                <button
                  type="button"
                  className={lane.running ? 'btn' : 'btn primary'}
                  onClick={() => handleToggleLane(lane.id)}
                >
                  {lane.running ? (
                    <IconPlayerPause size={17} aria-hidden />
                  ) : (
                    <IconPlayerPlay size={17} aria-hidden />
                  )}
                  {lane.running ? ui.pause : ui.start}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!lapAllowed}
                  onClick={() => handleLapLane(lane.id)}
                >
                  <IconFlag size={17} aria-hidden />
                  {ui.lap}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!hasAnyProgress}
                  onClick={() => handleResetLane(lane.id)}
                >
                  <IconRestore size={17} aria-hidden />
                  {ui.reset}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={atMinLanes}
                  aria-label={`${ui.deleteLane}: ${lane.name}`}
                  onClick={() => handleDeleteLane(lane.id)}
                >
                  <IconTrash size={17} aria-hidden />
                  {ui.deleteLane}
                </button>
              </div>
            </section>
          );
        })}
      </div>

      <div className="panel stack" style={{ gap: '1rem' }}>
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}
        >
          <h2 style={{ margin: 0 }}>{ui.statsTitle}</h2>
          <div
            className="actions"
            role="group"
            aria-label={ui.selectLaneToInspect}
            style={{ flexWrap: 'wrap', gap: '0.4rem' }}
          >
            {state.lanes.map((lane) => {
              const selected = lane.id === activeLane.id;
              return (
                <button
                  key={lane.id}
                  type="button"
                  className={selected ? 'btn primary' : 'btn'}
                  aria-pressed={selected}
                  style={{ padding: '0.3rem 0.65rem', fontSize: '0.82rem' }}
                  onClick={() => setState((current) => selectActiveLane(current, lane.id))}
                >
                  <span
                    aria-hidden
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '999px',
                      backgroundColor: selected ? 'currentColor' : COLOR_HEX[lane.color],
                    }}
                  />
                  {lane.name}
                </button>
              );
            })}
          </div>
        </div>

        {activeStats.count === 0 ? (
          <p className="meta" style={{ margin: 0 }}>
            {ui.noLapsYet}
          </p>
        ) : (
          <>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 145px), 1fr))',
                gap: '0.75rem',
              }}
            >
              <div className="stat">
                <span>{ui.statFastest}</span>
                <strong dir="ltr" style={{ color: FASTEST_BAR_COLOR }}>
                  {activeStats.fastestLap ? formatElapsedMs(activeStats.fastestLap.splitMs) : '—'}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statSlowest}</span>
                <strong dir="ltr" style={{ color: SLOWEST_BAR_COLOR }}>
                  {activeStats.slowestLap ? formatElapsedMs(activeStats.slowestLap.splitMs) : '—'}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statAverage}</span>
                <strong dir="ltr">
                  {activeStats.averageMs !== null ? formatElapsedMs(activeStats.averageMs) : '—'}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statStdDev}</span>
                <strong dir="ltr">
                  {activeStats.stdDevMs !== null
                    ? formatSeconds(activeStats.stdDevMs, ui.secondsShort)
                    : '—'}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statConsistency}</span>
                <strong>
                  {getConsistencyLabel(ui, activeStats.consistencyRating)}
                  {activeStats.coefficientOfVariation !== null && activeStats.count >= 2 && (
                    <span dir="ltr" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 500 }}>
                      {formatPercent(activeStats.coefficientOfVariation)}
                    </span>
                  )}
                </strong>
              </div>
            </div>

            <SplitBarChart
              laneName={activeLane.name}
              laneColor={activeLane.color}
              stats={activeStats}
              ui={ui}
            />

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.tableLap}</th>
                    <th>{ui.tableSplit}</th>
                    <th>{ui.tableCumulative}</th>
                    <th>{ui.tableDeltaAvg}</th>
                    <th>{ui.tableStatus}</th>
                  </tr>
                </thead>
                <tbody>
                  {activeStats.deltas.map((row) => {
                    const deltaColor = row.isFastest
                      ? FASTEST_BAR_COLOR
                      : row.isSlowest
                        ? SLOWEST_BAR_COLOR
                        : undefined;
                    const badgeLabels: string[] = [];
                    if (row.isFastest) badgeLabels.push(ui.badgeFastest);
                    if (row.isSlowest) badgeLabels.push(ui.badgeSlowest);
                    if (row.isOutlier) badgeLabels.push(ui.badgeOutlier);
                    if (badgeLabels.length === 0) badgeLabels.push(ui.badgeNormal);

                    return (
                      <tr key={row.lap.lapNumber}>
                        <td dir="ltr">#{row.lap.lapNumber}</td>
                        <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                          {formatElapsedMs(row.lap.splitMs)}
                        </td>
                        <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatElapsedMs(row.lap.cumulativeMs)}
                        </td>
                        <td
                          dir="ltr"
                          style={{
                            fontVariantNumeric: 'tabular-nums',
                            fontWeight: 600,
                            color: deltaColor,
                          }}
                        >
                          {formatSignedDeltaSeconds(row.deltaVsAvgMs, ui.secondsShort)}
                        </td>
                        <td style={{ color: deltaColor, fontWeight: row.isFastest || row.isSlowest ? 600 : 400 }}>
                          {badgeLabels.join(' · ')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}
        >
          <h2 style={{ margin: 0 }}>{ui.exportTitle}</h2>
          {exportRowCount > 0 && (
            <span className="meta" style={{ fontSize: '0.85rem' }}>
              {ui.exportedRowsLabel}: <strong dir="ltr">{exportRowCount}</strong>
            </span>
          )}
        </div>

        <div className="pair">
          <label>
            {ui.sortLabel}
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as ExportSortMode)}
            >
              <option value="chronological">{ui.sortChronological}</option>
              <option value="by-lane">{ui.sortByLane}</option>
            </select>
          </label>
          <label>
            {ui.previewFormatLabel}
            <select
              value={previewFormat}
              onChange={(e) => setPreviewFormat(e.target.value as 'csv' | 'markdown')}
            >
              <option value="csv">{ui.previewCsv}</option>
              <option value="markdown">{ui.previewMarkdown}</option>
            </select>
          </label>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <Download
            common={common}
            text={csvOutput}
            name="multi-stopwatch-laps.csv"
            type="text/csv"
          />
          <Copy text={csvOutput} common={common}>
            {ui.copyCsv}
          </Copy>
          <Copy text={markdownOutput} common={common}>
            {ui.copyMarkdown}
          </Copy>
        </div>

        {exportRowCount === 0 ? (
          <p className="meta" style={{ margin: 0 }}>
            {ui.exportEmpty}
          </p>
        ) : (
          <pre
            dir="ltr"
            style={{
              margin: 0,
              overflowX: 'auto',
              maxHeight: '280px',
              whiteSpace: 'pre',
              fontSize: '0.82rem',
            }}
          >
            {previewText}
          </pre>
        )}
      </div>
    </div>
  );
}
