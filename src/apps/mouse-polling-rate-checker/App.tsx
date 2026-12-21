import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  IconActivity,
  IconAlertTriangle,
  IconCheck,
  IconHandClick,
  IconInfoCircle,
  IconRestore,
  IconShieldCheck,
  IconSparkles,
  IconTable,
  IconWaveSine,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  MAX_SAMPLES,
  SPEC_REFERENCE_ROWS,
  appendSamplesWithLimit,
  buildIntervalHistogram,
  buildTimeSeries,
  computePollingStats,
  exportSamplesToCsv,
  formatDiagnosticReport,
  generateDemoTrace,
  processPointerBatch,
  type CaptureMode,
  type DataSource,
  type DemoProfileId,
  type HistogramBin,
  type PointerPoint,
  type PollingSample,
  type SpecTierKey,
  type StabilityTier,
  type TimeSeriesPoint,
} from './polling';

type TrailPoint = {
  x: number;
  y: number;
  timeMs: number;
  speedPxPerMs: number;
};

type SourceOption = {
  id: DataSource;
  labelKey: string;
};

const SOURCE_OPTIONS: readonly SourceOption[] = [
  { id: 'live', labelKey: 'sourceLive' },
  { id: 'office-125', labelKey: 'demoOffice' },
  { id: 'gaming-1000', labelKey: 'demoGaming' },
  { id: 'esports-4000', labelKey: 'demoEsports' },
];

const DEMO_PROFILE_IDS: readonly DemoProfileId[] = [
  'office-125',
  'gaming-1000',
  'esports-4000',
];

const ARENA_HEIGHT_PX = 270;
const TRAIL_LIFETIME_MS = 750;
const FLUSH_INTERVAL_MS = 70;
const CHART_W = 640;
const CHART_H = 240;

function formatNumber(lang: AppProps['lang'], value: number, decimals = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  try {
    return new Intl.NumberFormat(lang, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(safe);
  } catch {
    return safe.toFixed(decimals);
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

function formatSignedPercent(lang: AppProps['lang'], percentValue: number): string {
  const safe = Number.isFinite(percentValue) ? percentValue : 0;
  const sign = safe > 0 ? '+' : '';
  return `${sign}${formatNumber(lang, safe, 1)}%`;
}

function formatIntervalSmart(lang: AppProps['lang'], ms: number): string {
  if (ms >= 2) return formatNumber(lang, ms, 2);
  return formatNumber(lang, ms, 3);
}

function getStabilityLabel(ui: Record<string, string>, tier: StabilityTier): string {
  switch (tier) {
    case 'locked':
      return ui.tierLocked;
    case 'steady':
      return ui.tierSteady;
    case 'moderate':
      return ui.tierModerate;
    case 'jittery':
      return ui.tierJittery;
    case 'insufficient':
      return ui.tierInsufficient;
  }
}

function getStabilityColor(tier: StabilityTier): string {
  switch (tier) {
    case 'locked':
      return '#047857';
    case 'steady':
      return '#0f766e';
    case 'moderate':
      return '#b45309';
    case 'jittery':
      return '#be123c';
    case 'insufficient':
      return '#475569';
  }
}

function getSpecTierLabel(ui: Record<string, string>, key: SpecTierKey): string {
  switch (key) {
    case 'office':
      return ui.specOffice;
    case 'entry':
      return ui.specEntry;
    case 'standard':
      return ui.specStandard;
    case 'gaming':
      return ui.specGaming;
    case 'pro':
      return ui.specPro;
    case 'esports':
      return ui.specEsports;
    case 'ultra':
      return ui.specUltra;
  }
}

function getSourceLabel(ui: Record<string, string>, source: DataSource): string {
  switch (source) {
    case 'live':
      return ui.sourceLive;
    case 'office-125':
      return ui.demoOffice;
    case 'gaming-1000':
      return ui.demoGaming;
    case 'esports-4000':
      return ui.demoEsports;
  }
}

function isDemoSource(source: DataSource): source is DemoProfileId {
  return DEMO_PROFILE_IDS.includes(source as DemoProfileId);
}

function trailColorForSpeed(speedPxPerMs: number, alpha: number): string {
  if (speedPxPerMs >= 2.2) return `rgba(225, 29, 72, ${alpha})`;
  if (speedPxPerMs >= 1.2) return `rgba(217, 119, 6, ${alpha})`;
  if (speedPxPerMs >= 0.5) return `rgba(13, 148, 136, ${alpha})`;
  return `rgba(2, 132, 199, ${alpha})`;
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const initialDemo = useMemo(() => generateDemoTrace('gaming-1000', 180), []);

  const [source, setSource] = useState<DataSource>('gaming-1000');
  const [captureMode, setCaptureMode] = useState<CaptureMode>('coalesced');
  const [coalescedSupported, setCoalescedSupported] = useState<boolean>(true);
  const [samples, setSamples] = useState<PollingSample[]>(initialDemo);
  const [lastCoalescedBatch, setLastCoalescedBatch] = useState<number>(7);
  const [ignoredPauses, setIgnoredPauses] = useState<number>(0);
  const [ignoredDupes, setIgnoredDupes] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const trailRef = useRef<TrailPoint[]>([]);
  const samplesRef = useRef<PollingSample[]>(initialDemo);
  const lastTimeRef = useRef<number | null>(null);
  const nextIndexRef = useRef<number>(1);
  const sourceRef = useRef<DataSource>('gaming-1000');
  const captureModeRef = useRef<CaptureMode>('coalesced');
  const pausedCountRef = useRef<number>(0);
  const dupeCountRef = useRef<number>(0);
  const batchCountRef = useRef<number>(7);
  const dirtyRef = useRef<boolean>(false);
  const lastFlushRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    sourceRef.current = source;
  }, [source]);

  useEffect(() => {
    captureModeRef.current = captureMode;
  }, [captureMode]);

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.PointerEvent !== 'undefined') {
      const supported =
        typeof window.PointerEvent.prototype.getCoalescedEvents === 'function';
      setCoalescedSupported(supported);
      if (!supported) {
        setCaptureMode('standard');
        captureModeRef.current = 'standard';
      }
    }
  }, []);

  const flushLiveSamples = useCallback((force = false) => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!dirtyRef.current && !force) return;
    if (!force && now - lastFlushRef.current < FLUSH_INTERVAL_MS) return;

    dirtyRef.current = false;
    lastFlushRef.current = now;
    setSamples(samplesRef.current.slice());
    setLastCoalescedBatch(batchCountRef.current);
    setIgnoredPauses(pausedCountRef.current);
    setIgnoredDupes(dupeCountRef.current);
  }, []);

  const switchToLive = useCallback((clearExisting: boolean) => {
    sourceRef.current = 'live';
    setSource('live');
    if (clearExisting) {
      samplesRef.current = [];
      trailRef.current = [];
      lastTimeRef.current = null;
      nextIndexRef.current = 1;
      pausedCountRef.current = 0;
      dupeCountRef.current = 0;
      batchCountRef.current = 0;
      dirtyRef.current = false;
      setSamples([]);
      setLastCoalescedBatch(0);
      setIgnoredPauses(0);
      setIgnoredDupes(0);
    }
  }, []);

  const handleSelectSource = useCallback(
    (nextSource: DataSource) => {
      if (nextSource === 'live') {
        switchToLive(true);
        return;
      }
      const trace = generateDemoTrace(nextSource, 180);
      sourceRef.current = nextSource;
      samplesRef.current = trace;
      trailRef.current = [];
      lastTimeRef.current = null;
      nextIndexRef.current = trace.length + 1;
      pausedCountRef.current = 0;
      dupeCountRef.current = 0;
      const avgBatch =
        trace.length > 0
          ? Math.round(trace.reduce((acc, s) => acc + s.coalescedCount, 0) / trace.length)
          : 1;
      batchCountRef.current = avgBatch;
      dirtyRef.current = false;
      setSource(nextSource);
      setSamples(trace);
      setLastCoalescedBatch(avgBatch);
      setIgnoredPauses(0);
      setIgnoredDupes(0);
    },
    [switchToLive],
  );

  const handleModeChange = useCallback(
    (nextMode: CaptureMode) => {
      setCaptureMode(nextMode);
      captureModeRef.current = nextMode;
      if (sourceRef.current === 'live') {
        lastTimeRef.current = null;
      }
    },
    [],
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const nativeEv = event.nativeEvent;

      if (sourceRef.current !== 'live') {
        // Instantly switch from demo preview into live measurement on pointer sweep
        switchToLive(true);
      }

      const useCoalesced =
        captureModeRef.current === 'coalesced' &&
        typeof nativeEv.getCoalescedEvents === 'function';

      const rawEvents: PointerEvent[] = useCoalesced ? nativeEv.getCoalescedEvents() : [nativeEv];
      const eventList = rawEvents.length > 0 ? rawEvents : [nativeEv];

      const points: PointerPoint[] = eventList.map((ev) => ({
        timeMs: ev.timeStamp,
        x: ev.clientX - rect.left,
        y: ev.clientY - rect.top,
      }));

      batchCountRef.current = eventList.length;

      const result = processPointerBatch(
        points,
        lastTimeRef.current,
        nextIndexRef.current,
        eventList.length,
      );

      lastTimeRef.current = result.nextLastTimeMs;
      nextIndexRef.current = result.nextIndex;
      pausedCountRef.current += result.ignoredPauseCount;
      dupeCountRef.current += result.ignoredDuplicateCount;

      if (result.newSamples.length > 0) {
        samplesRef.current = appendSamplesWithLimit(
          samplesRef.current,
          result.newSamples,
          MAX_SAMPLES,
        );
        dirtyRef.current = true;
      }

      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const trail = trailRef.current;
      for (const pt of points) {
        const prev = trail.length > 0 ? trail[trail.length - 1] : null;
        let speed = 0;
        if (prev) {
          const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
          const dt = Math.max(0.25, now - prev.timeMs);
          speed = dist / dt;
        }
        trail.push({ x: pt.x, y: pt.y, timeMs: now, speedPxPerMs: speed });
      }
      if (trail.length > 320) {
        trailRef.current = trail.slice(trail.length - 320);
      }

      flushLiveSamples(false);
    },
    [flushLiveSamples, switchToLive],
  );

  const handlePointerLeave = useCallback(() => {
    lastTimeRef.current = null;
    if (dirtyRef.current) {
      flushLiveSamples(true);
    }
  }, [flushLiveSamples]);

  const handlePointerDown = useCallback(() => {
    if (sourceRef.current !== 'live') {
      switchToLive(true);
    }
  }, [switchToLive]);

  // Smooth render-only rAF loop for the velocity trail canvas (never throttles pointer capture)
  useEffect(() => {
    const drawFrame = () => {
      const canvas = canvasRef.current;
      const arena = arenaRef.current;
      if (canvas && arena) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cssWidth = Math.max(240, Math.floor(arena.clientWidth));
        const cssHeight = ARENA_HEIGHT_PX;
        const targetW = Math.floor(cssWidth * dpr);
        const targetH = Math.floor(cssHeight * dpr);

        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, cssWidth, cssHeight);

          // Subtle radar grid background
          ctx.strokeStyle = 'rgba(100, 116, 139, 0.16)';
          ctx.lineWidth = 1;
          const gridStep = 40;
          ctx.beginPath();
          for (let gx = gridStep; gx < cssWidth; gx += gridStep) {
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, cssHeight);
          }
          for (let gy = gridStep; gy < cssHeight; gy += gridStep) {
            ctx.moveTo(0, gy);
            ctx.lineTo(cssWidth, gy);
          }
          ctx.stroke();

          // Concentric guide circles centered on the arena
          const cx = cssWidth / 2;
          const cy = cssHeight / 2;
          const maxR = Math.min(cssWidth, cssHeight) * 0.42;
          ctx.setLineDash([4, 5]);
          ctx.strokeStyle = 'rgba(15, 118, 110, 0.24)';
          for (const ratio of [0.42, 0.72, 1.0]) {
            ctx.beginPath();
            ctx.arc(cx, cy, maxR * ratio, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.setLineDash([]);

          // Animated orbit marker during demo trace preview
          const now = performance.now();
          if (sourceRef.current !== 'live') {
            const angle = (now * 0.0022) % (Math.PI * 2);
            const orbitRx = Math.min(cssWidth * 0.3, 150);
            const orbitRy = Math.min(cssHeight * 0.34, 88);
            const tailSteps = 28;
            for (let i = 1; i <= tailSteps; i += 1) {
              const a0 = angle - ((i - 1) / tailSteps) * 1.9;
              const a1 = angle - (i / tailSteps) * 1.9;
              const alpha = (1 - i / tailSteps) * 0.55;
              ctx.strokeStyle = `rgba(13, 148, 136, ${alpha})`;
              ctx.lineWidth = Math.max(1.2, 4.2 * (1 - i / tailSteps));
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(cx + Math.cos(a0) * orbitRx, cy + Math.sin(a0) * orbitRy);
              ctx.lineTo(cx + Math.cos(a1) * orbitRx, cy + Math.sin(a1) * orbitRy);
              ctx.stroke();
            }
            const hx = cx + Math.cos(angle) * orbitRx;
            const hy = cy + Math.sin(angle) * orbitRy;
            ctx.fillStyle = '#0f766e';
            ctx.beginPath();
            ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.9)';
            ctx.lineWidth = 2;
            ctx.stroke();
          } else {
            // Live fading velocity-colored trail
            const cutoff = now - TRAIL_LIFETIME_MS;
            const trail = trailRef.current.filter((pt) => pt.timeMs >= cutoff);
            trailRef.current = trail;
            ctx.lineCap = 'round';
            for (let i = 1; i < trail.length; i += 1) {
              const prev = trail[i - 1];
              const curr = trail[i];
              const age = now - curr.timeMs;
              const life = Math.max(0, 1 - age / TRAIL_LIFETIME_MS);
              ctx.strokeStyle = trailColorForSpeed(curr.speedPxPerMs, life * 0.85);
              ctx.lineWidth = 1.5 + life * 3.8;
              ctx.beginPath();
              ctx.moveTo(prev.x, prev.y);
              ctx.lineTo(curr.x, curr.y);
              ctx.stroke();
            }
            if (trail.length > 0) {
              const head = trail[trail.length - 1];
              ctx.fillStyle = trailColorForSpeed(head.speedPxPerMs, 0.95);
              ctx.beginPath();
              ctx.arc(head.x, head.y, 5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      if (dirtyRef.current) {
        flushLiveSamples(false);
      }

      rafRef.current = window.requestAnimationFrame(drawFrame);
    };

    rafRef.current = window.requestAnimationFrame(drawFrame);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [flushLiveSamples]);

  const stats = useMemo(() => computePollingStats(samples), [samples]);
  const timeSeries = useMemo(() => buildTimeSeries(samples, 120), [samples]);
  const histogram = useMemo(
    () => buildIntervalHistogram(samples, stats.specIntervalMs, 12),
    [samples, stats.specIntervalMs],
  );

  const csvText = useMemo(() => (samples.length > 0 ? exportSamplesToCsv(samples) : ''), [samples]);

  const reportText = useMemo(() => {
    if (samples.length === 0) return '';
    return formatDiagnosticReport(stats, {
      title: ui.reportTitle,
      sourceLabel: ui.reportSourceLabel,
      sourceValue: getSourceLabel(ui, source),
      modeLabel: ui.reportModeLabel,
      modeValue: captureMode === 'coalesced' ? ui.modeCoalesced : ui.modeStandard,
      samplesLabel: ui.statSamples,
      durationLabel: ui.statDurationLabel,
      currentHzLabel: ui.statCurrentHz,
      avgHzLabel: ui.statAvgHz,
      medianHzLabel: ui.statMedianHz,
      peakHzLabel: ui.statPeakHz,
      p95HzLabel: ui.metricP5P95Hz,
      closestSpecLabel: ui.statClosestSpec,
      deviationLabel: ui.statDeviationLabel,
      avgIntervalLabel: ui.metricAvgInterval,
      medianIntervalLabel: ui.metricMedianInterval,
      p95IntervalLabel: ui.metricP95Interval,
      stdDevLabel: ui.metricStdDev,
      jitterLabel: ui.statJitterMs,
      cvLabel: ui.metricCv,
      withinSpecLabel: ui.withinSpecLabel,
      stabilityLabel: ui.metricStability,
      stabilityValue: getStabilityLabel(ui, stats.stabilityTier),
      coalescedLabel: ui.metricCoalesced,
      hzUnit: ui.hzUnit,
      msUnit: ui.msUnit,
    });
  }, [captureMode, samples.length, source, stats, ui]);

  const stabilityColor = getStabilityColor(stats.stabilityTier);
  const isDemo = isDemoSource(source);

  const alerts: { id: string; text: string }[] = [];
  if (!coalescedSupported) {
    alerts.push({ id: 'no-coalesced', text: ui.alertNoCoalesced });
  } else if (captureMode === 'standard') {
    alerts.push({ id: 'standard-cap', text: ui.alertStandardCap });
  }
  if (source === 'live' && stats.sampleCount > 0 && stats.sampleCount < 10) {
    alerts.push({ id: 'few-samples', text: ui.alertTooFewSamples });
  }

  return (
    <div className="stack" dir={dir}>
      {/* Top control bar */}
      <section className="panel stack">
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.sourceGroupLabel}
            </span>
            <div className="actions" role="group" aria-label={ui.sourceGroupLabel}>
              {SOURCE_OPTIONS.map((opt) => {
                const active = source === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => handleSelectSource(opt.id)}
                  >
                    {opt.id === 'live' ? (
                      <IconActivity size={17} aria-hidden />
                    ) : (
                      <IconSparkles size={17} aria-hidden />
                    )}
                    {ui[opt.labelKey]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.modeGroupLabel}
            </span>
            <div className="actions" role="group" aria-label={ui.modeGroupLabel}>
              <button
                type="button"
                className={captureMode === 'coalesced' ? 'btn primary' : 'btn'}
                aria-pressed={captureMode === 'coalesced'}
                disabled={!coalescedSupported}
                onClick={() => handleModeChange('coalesced')}
              >
                <IconWaveSine size={17} aria-hidden />
                {ui.modeCoalesced}
              </button>
              <button
                type="button"
                className={captureMode === 'standard' ? 'btn primary' : 'btn'}
                aria-pressed={captureMode === 'standard'}
                onClick={() => handleModeChange('standard')}
              >
                <IconHandClick size={17} aria-hidden />
                {ui.modeStandard}
              </button>
            </div>
            <span className="meta" style={{ fontSize: '0.8rem' }}>
              {coalescedSupported ? ui.modeSupportedNote : ui.modeUnsupportedNote}
            </span>
          </div>
        </div>

        <div
          className="actions"
          style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="button" className="btn" onClick={() => switchToLive(true)}>
              <IconRestore size={17} aria-hidden />
              {ui.resetBtn}
            </button>
            <Copy text={reportText} common={common}>
              {ui.copyReportBtn}
            </Copy>
            <Download
              common={common}
              text={csvText}
              name={ui.csvFilename}
              type="text/csv"
            />
          </div>

          <span
            className="meta"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontWeight: 600,
              color: stabilityColor,
            }}
          >
            {stats.stabilityTier === 'locked' || stats.stabilityTier === 'steady' ? (
              <IconCheck size={17} aria-hidden />
            ) : (
              <IconAlertTriangle size={17} aria-hidden />
            )}
            {ui.metricStability}: {getStabilityLabel(ui, stats.stabilityTier)}
          </span>
        </div>

        {alerts.map((alert) => (
          <div
            key={alert.id}
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.5rem',
              padding: '0.65rem 0.85rem',
              borderRadius: '0.6rem',
              border: '1px solid #d97706',
              background: 'rgba(245, 158, 11, 0.1)',
              color: 'inherit',
              fontSize: '0.9rem',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <span>{alert.text}</span>
          </div>
        ))}
      </section>

      {/* High-frequency interactive canvas arena */}
      <section className="panel stack" style={{ gap: '0.75rem' }}>
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconHandClick size={18} aria-hidden />
            {ui.arenaTitle}
          </strong>
          <span
            className="meta"
            style={{
              fontWeight: 600,
              padding: '0.2rem 0.65rem',
              borderRadius: '999px',
              border: `1px solid ${isDemo ? '#0f766e' : stats.sampleCount > 0 ? '#047857' : '#64748b'}`,
              background: isDemo
                ? 'rgba(13, 148, 136, 0.12)'
                : stats.sampleCount > 0
                  ? 'rgba(4, 120, 87, 0.12)'
                  : 'rgba(100, 116, 139, 0.1)',
            }}
          >
            {isDemo
              ? ui.arenaBadgeDemo
              : stats.sampleCount > 0
                ? ui.arenaBadgeLiveActive
                : ui.arenaBadgeLiveReady}
          </span>
        </div>

        <div
          ref={arenaRef}
          style={{
            position: 'relative',
            width: '100%',
            height: `${ARENA_HEIGHT_PX}px`,
            borderRadius: '0.75rem',
            border: '2px dashed rgba(15, 118, 110, 0.45)',
            background: 'rgba(15, 118, 110, 0.04)',
            overflow: 'hidden',
            userSelect: 'none',
            touchAction: 'none',
          }}
        >
          <canvas
            ref={canvasRef}
            aria-label={ui.arenaAria}
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerDown}
            onPointerLeave={handlePointerLeave}
            style={{
              display: 'block',
              width: '100%',
              height: '100%',
              cursor: 'crosshair',
            }}
          />

          <div
            style={{
              position: 'absolute',
              insetInlineStart: '0.85rem',
              insetInlineEnd: '0.85rem',
              bottom: '0.75rem',
              pointerEvents: 'none',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.5rem',
              alignItems: 'center',
              fontSize: '0.82rem',
              background: 'rgba(15, 23, 42, 0.72)',
              color: '#f8fafc',
              padding: '0.35rem 0.7rem',
              borderRadius: '0.5rem',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <span>{isDemo ? ui.arenaPromptDemo : ui.arenaPromptLive}</span>
          </div>

          <div
            dir="ltr"
            style={{
              position: 'absolute',
              insetInlineEnd: '0.85rem',
              top: '0.75rem',
              pointerEvents: 'none',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.6rem',
              fontSize: '0.8rem',
              background: 'rgba(15, 23, 42, 0.72)',
              color: '#f8fafc',
              padding: '0.28rem 0.65rem',
              borderRadius: '0.5rem',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <span>
              {formatNumber(lang, lastCoalescedBatch, 0)} {ui.arenaEventsPerFrame}
            </span>
            {ignoredPauses > 0 && (
              <span>
                · {formatNumber(lang, ignoredPauses, 0)} {ui.arenaPausedIgnored}
              </span>
            )}
            {ignoredDupes > 0 && (
              <span>
                · {formatNumber(lang, ignoredDupes, 0)} {ui.arenaDupesIgnored}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Headline KPI strip */}
      <section className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <div className="panel stat" style={{ fontVariantNumeric: 'tabular-nums' }}>
          <span className="meta">{ui.statCurrentHz}</span>
          <strong dir="ltr" style={{ fontSize: '1.75rem' }}>
            {stats.sampleCount > 0 ? `${formatNumber(lang, stats.currentHz, 0)} ${ui.hzUnit}` : '—'}
          </strong>
          <span className="meta">{ui.statCurrentNote}</span>
        </div>

        <div className="panel stat" style={{ fontVariantNumeric: 'tabular-nums' }}>
          <span className="meta">{ui.statPeakHz}</span>
          <strong dir="ltr" style={{ fontSize: '1.75rem' }}>
            {stats.sampleCount > 0 ? `${formatNumber(lang, stats.peakHz, 0)} ${ui.hzUnit}` : '—'}
          </strong>
          <span className="meta">{ui.statPeakNote}</span>
        </div>

        <div className="panel stat" style={{ fontVariantNumeric: 'tabular-nums' }}>
          <span className="meta">{ui.statAvgHz}</span>
          <strong dir="ltr" style={{ fontSize: '1.75rem' }}>
            {stats.sampleCount > 0 ? `${formatNumber(lang, stats.avgHz, 1)} ${ui.hzUnit}` : '—'}
          </strong>
          <span className="meta">{ui.statAvgNote}</span>
        </div>

        <div className="panel stat" style={{ fontVariantNumeric: 'tabular-nums' }}>
          <span className="meta">{ui.statMedianHz}</span>
          <strong dir="ltr" style={{ fontSize: '1.75rem' }}>
            {stats.sampleCount > 0 ? `${formatNumber(lang, stats.medianHz, 1)} ${ui.hzUnit}` : '—'}
          </strong>
          <span className="meta">{ui.statMedianNote}</span>
        </div>

        <div className="panel stat" style={{ fontVariantNumeric: 'tabular-nums' }}>
          <span className="meta">{ui.statJitterMs}</span>
          <strong dir="ltr" style={{ fontSize: '1.75rem' }}>
            {stats.sampleCount > 1
              ? `${formatIntervalSmart(lang, stats.jitterMs)} ${ui.msUnit}`
              : '—'}
          </strong>
          <span className="meta">{ui.statJitterNote}</span>
        </div>

        <div className="panel stat" style={{ fontVariantNumeric: 'tabular-nums' }}>
          <span className="meta">{ui.statClosestSpec}</span>
          <strong dir="ltr" style={{ fontSize: '1.75rem', color: stabilityColor }}>
            {stats.sampleCount > 0
              ? `${formatNumber(lang, stats.closestSpecHz, 0)} ${ui.hzUnit}`
              : '—'}
          </strong>
          <span className="meta">
            {stats.sampleCount > 0
              ? `${formatSignedPercent(lang, stats.specDeviationPercent)} ${ui.statDeviationLabel}`
              : ui.statSamples}
          </span>
        </div>

        <div className="panel stat" style={{ fontVariantNumeric: 'tabular-nums' }}>
          <span className="meta">{ui.statSamples}</span>
          <strong dir="ltr" style={{ fontSize: '1.75rem' }}>
            {formatNumber(lang, stats.sampleCount, 0)}
          </strong>
          <span className="meta" dir="ltr">
            {formatNumber(lang, stats.durationMs / 1000, 2)} {ui.secUnit} {ui.statDurationLabel}
          </span>
        </div>
      </section>

      {/* Dual SVG Visualizations */}
      <section className="split">
        <div className="panel stack" style={{ gap: '0.5rem' }}>
          <div className="stack" style={{ gap: '0.15rem' }}>
            <strong>{ui.chartSeriesTitle}</strong>
            <span className="meta">{ui.chartSeriesSubtitle}</span>
          </div>
          {timeSeries.length === 0 ? (
            <div
              className="stack"
              style={{
                minHeight: '220px',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                opacity: 0.8,
              }}
            >
              <strong>{ui.chartEmptyTitle}</strong>
              <span className="meta">{ui.chartEmptyHint}</span>
            </div>
          ) : (
            <PollingTimeSeriesSvg
              lang={lang}
              points={timeSeries}
              specHz={stats.closestSpecHz}
              ariaLabel={ui.chartSeriesAria}
              targetPrefix={ui.chartSeriesTargetPrefix}
              peakPrefix={ui.chartSeriesPeakPrefix}
              hzUnit={ui.hzUnit}
              secUnit={ui.secUnit}
            />
          )}
        </div>

        <div className="panel stack" style={{ gap: '0.5rem' }}>
          <div className="stack" style={{ gap: '0.15rem' }}>
            <strong>{ui.chartHistTitle}</strong>
            <span className="meta">{ui.chartHistSubtitle}</span>
          </div>
          {histogram.length === 0 ? (
            <div
              className="stack"
              style={{
                minHeight: '220px',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                opacity: 0.8,
              }}
            >
              <strong>{ui.chartEmptyTitle}</strong>
              <span className="meta">{ui.chartEmptyHint}</span>
            </div>
          ) : (
            <IntervalHistogramSvg
              lang={lang}
              bins={histogram}
              specIntervalMs={stats.specIntervalMs}
              ariaLabel={ui.chartHistAria}
              specLineLabel={ui.chartHistSpecLine}
              msUnit={ui.msUnit}
            />
          )}
        </div>
      </section>

      {/* Stability Verdict & Spec Reference Table */}
      <section className="split">
        <div className="panel stack" style={{ gap: '0.75rem' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconShieldCheck size={18} aria-hidden />
            {ui.statsPanelTitle}
          </strong>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="meta">{ui.withinSpecLabel}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', color: stabilityColor }}>
                {formatPercent(lang, stats.withinSpecPercent)}
              </strong>
            </div>
            <div
              style={{
                width: '100%',
                height: '0.6rem',
                borderRadius: '999px',
                background: 'rgba(100, 116, 139, 0.2)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.round(Math.min(1, Math.max(0, stats.withinSpecPercent)) * 100)}%`,
                  height: '100%',
                  background: stabilityColor,
                  transition: 'width 160ms ease',
                }}
              />
            </div>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colMetric}</th>
                  <th>{ui.colValue}</th>
                </tr>
              </thead>
              <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                <tr>
                  <td>{ui.metricStability}</td>
                  <td style={{ fontWeight: 700, color: stabilityColor }}>
                    {getStabilityLabel(ui, stats.stabilityTier)}
                  </td>
                </tr>
                <tr>
                  <td>{ui.metricP5P95Hz}</td>
                  <td dir="ltr">
                    {stats.sampleCount > 0
                      ? `${formatNumber(lang, stats.p5Hz, 0)} ${ui.slashSep} ${formatNumber(lang, stats.p95Hz, 0)} ${ui.hzUnit}`
                      : '—'}
                  </td>
                </tr>
                <tr>
                  <td>{ui.metricMinMaxMs}</td>
                  <td dir="ltr">
                    {stats.sampleCount > 0
                      ? `${formatIntervalSmart(lang, stats.minIntervalMs)} ${ui.slashSep} ${formatIntervalSmart(lang, stats.maxIntervalMs)} ${ui.msUnit}`
                      : '—'}
                  </td>
                </tr>
                <tr>
                  <td>{ui.metricAvgInterval}</td>
                  <td dir="ltr">
                    {stats.sampleCount > 0
                      ? `${formatIntervalSmart(lang, stats.avgIntervalMs)} ${ui.msUnit}`
                      : '—'}
                  </td>
                </tr>
                <tr>
                  <td>{ui.metricMedianInterval}</td>
                  <td dir="ltr">
                    {stats.sampleCount > 0
                      ? `${formatIntervalSmart(lang, stats.medianIntervalMs)} ${ui.msUnit}`
                      : '—'}
                  </td>
                </tr>
                <tr>
                  <td>{ui.metricP95Interval}</td>
                  <td dir="ltr">
                    {stats.sampleCount > 0
                      ? `${formatIntervalSmart(lang, stats.p95IntervalMs)} ${ui.msUnit}`
                      : '—'}
                  </td>
                </tr>
                <tr>
                  <td>{ui.metricStdDev}</td>
                  <td dir="ltr">
                    {stats.sampleCount > 0
                      ? `${formatIntervalSmart(lang, stats.intervalStdDevMs)} ${ui.msUnit}`
                      : '—'}
                  </td>
                </tr>
                <tr>
                  <td>{ui.metricCv}</td>
                  <td dir="ltr">
                    {stats.sampleCount > 0 ? `${formatNumber(lang, stats.cvPercent, 1)}%` : '—'}
                  </td>
                </tr>
                <tr>
                  <td>{ui.metricCoalesced}</td>
                  <td dir="ltr">
                    {stats.sampleCount > 0
                      ? formatNumber(lang, stats.avgCoalescedPerEvent, 1)
                      : '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel stack" style={{ gap: '0.75rem' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconTable size={18} aria-hidden />
            {ui.refPanelTitle}
          </strong>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colSpecHz}</th>
                  <th>{ui.colSpecMs}</th>
                  <th>{ui.colSpecProfile}</th>
                  <th>{ui.colSpecMatch}</th>
                </tr>
              </thead>
              <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                {SPEC_REFERENCE_ROWS.map((row) => {
                  const matched = stats.sampleCount > 0 && stats.closestSpecHz === row.hz;
                  return (
                    <tr
                      key={row.hz}
                      style={
                        matched
                          ? {
                              background: 'rgba(13, 148, 136, 0.14)',
                              fontWeight: 600,
                            }
                          : undefined
                      }
                    >
                      <td dir="ltr">
                        {formatNumber(lang, row.hz, 0)} {ui.hzUnit}
                      </td>
                      <td dir="ltr">
                        {formatNumber(lang, row.intervalMs, row.intervalMs < 0.2 ? 3 : 2)}{' '}
                        {ui.msUnit}
                      </td>
                      <td>{getSpecTierLabel(ui, row.tierKey)}</td>
                      <td>
                        {matched ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                              color: '#047857',
                              fontWeight: 700,
                            }}
                          >
                            <IconCheck size={15} aria-hidden />
                            {ui.refMatchBadge}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Honest Browser Measurement Caveat & Privacy Note */}
      <section className="panel stack" style={{ gap: '0.45rem' }}>
        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
          <IconInfoCircle size={18} aria-hidden />
          {ui.caveatTitle}
        </strong>
        <p className="meta" style={{ margin: 0, lineHeight: 1.55 }}>
          {ui.caveatBody1}
        </p>
        <p className="meta" style={{ margin: 0, lineHeight: 1.55 }}>
          {ui.caveatBody2}
        </p>
      </section>
    </div>
  );
}

function PollingTimeSeriesSvg({
  lang,
  points,
  specHz,
  ariaLabel,
  targetPrefix,
  peakPrefix,
  hzUnit,
  secUnit,
}: {
  lang: AppProps['lang'];
  points: readonly TimeSeriesPoint[];
  specHz: number;
  ariaLabel: string;
  targetPrefix: string;
  peakPrefix: string;
  hzUnit: string;
  secUnit: string;
}) {
  const padL = 56;
  const padR = 18;
  const padT = 22;
  const padB = 34;
  const innerW = CHART_W - padL - padR;
  const innerH = CHART_H - padT - padB;

  const maxDataHz = points.reduce((m, p) => Math.max(m, p.hz), specHz);
  const yMax = Math.max(specHz * 1.25, maxDataHz * 1.12, 150);
  const yMin = 0;

  const totalMs = Math.max(1, points[points.length - 1].timeMs);

  const mapX = (t: number) => padL + (t / totalMs) * innerW;
  const mapY = (hz: number) => padT + innerH - ((hz - yMin) / (yMax - yMin)) * innerH;

  const lineCoords = points.map((p) => `${mapX(p.timeMs).toFixed(1)},${mapY(p.hz).toFixed(1)}`);
  const linePath = `M ${lineCoords.join(' L ')}`;
  const areaPath = `${linePath} L ${mapX(points[points.length - 1].timeMs).toFixed(1)},${(padT + innerH).toFixed(1)} L ${mapX(points[0].timeMs).toFixed(1)},${(padT + innerH).toFixed(1)} Z`;

  const specY = mapY(specHz);
  const peakPoint = points.find((p) => p.isPeak) ?? points[0];
  const peakX = mapX(peakPoint.timeMs);
  const peakY = mapY(peakPoint.hz);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => yMin + f * (yMax - yMin));
  const xTicks = [0, 0.5, 1].map((f) => f * totalMs);

  const peakAnchor = peakX > CHART_W - 135 ? 'end' : 'start';
  const peakLabelX = peakAnchor === 'end' ? peakX - 8 : peakX + 8;
  const peakLabelY = Math.max(padT + 12, peakY - 8);

  return (
    <svg
      viewBox={`0 0 ${CHART_W} ${CHART_H}`}
      role="img"
      aria-label={ariaLabel}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <defs>
        <linearGradient id="mprc-area-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0d9488" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#0d9488" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Gridlines & Y ticks */}
      {yTicks.map((tick, idx) => {
        const y = mapY(tick);
        return (
          <g key={idx}>
            <line
              x1={padL}
              y1={y}
              x2={CHART_W - padR}
              y2={y}
              stroke="currentColor"
              strokeOpacity="0.14"
              strokeWidth="1"
            />
            <text
              x={padL - 8}
              y={y + 4}
              textAnchor="end"
              fontSize="11"
              fill="currentColor"
              fillOpacity="0.72"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatNumber(lang, tick, 0)}
            </text>
          </g>
        );
      })}

      {/* X ticks */}
      {xTicks.map((t, idx) => {
        const x = mapX(t);
        const anchor = idx === 0 ? 'start' : idx === xTicks.length - 1 ? 'end' : 'middle';
        return (
          <text
            key={idx}
            x={x}
            y={CHART_H - 10}
            textAnchor={anchor}
            fontSize="11"
            fill="currentColor"
            fillOpacity="0.72"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {formatNumber(lang, t / 1000, 2)} {secUnit}
          </text>
        );
      })}

      {/* Area & line */}
      <path d={areaPath} fill="url(#mprc-area-grad)" />
      <path
        d={linePath}
        fill="none"
        stroke="#0f766e"
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Dashed target spec line */}
      <line
        x1={padL}
        y1={specY}
        x2={CHART_W - padR}
        y2={specY}
        stroke="#d97706"
        strokeWidth="1.6"
        strokeDasharray="6 4"
      />
      <text
        x={padL + 6}
        y={Math.max(padT + 11, specY - 5)}
        fontSize="11"
        fontWeight="600"
        fill="#b45309"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {targetPrefix}: {formatNumber(lang, specHz, 0)} {hzUnit}
      </text>

      {/* Peak marker */}
      <circle cx={peakX} cy={peakY} r="4.5" fill="#be123c" stroke="#ffffff" strokeWidth="1.8" />
      <text
        x={peakLabelX}
        y={peakLabelY}
        textAnchor={peakAnchor}
        fontSize="11"
        fontWeight="700"
        fill="#be123c"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {peakPrefix}: {formatNumber(lang, peakPoint.hz, 0)} {hzUnit}
      </text>
    </svg>
  );
}

function IntervalHistogramSvg({
  lang,
  bins,
  specIntervalMs,
  ariaLabel,
  specLineLabel,
  msUnit,
}: {
  lang: AppProps['lang'];
  bins: readonly HistogramBin[];
  specIntervalMs: number;
  ariaLabel: string;
  specLineLabel: string;
  msUnit: string;
}) {
  const padL = 48;
  const padR = 18;
  const padT = 22;
  const padB = 38;
  const innerW = CHART_W - padL - padR;
  const innerH = CHART_H - padT - padB;

  const maxFraction = Math.max(0.1, bins.reduce((m, b) => Math.max(m, b.fraction), 0) * 1.15);
  const barSlot = innerW / bins.length;
  const barGap = 4;
  const barW = Math.max(6, barSlot - barGap);

  const minMs = bins[0].minMs;
  const maxMs = bins[bins.length - 1].maxMs;
  const specRatio = Math.min(1, Math.max(0, (specIntervalMs - minMs) / Math.max(0.001, maxMs - minMs)));
  const specX = padL + specRatio * innerW;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * maxFraction);
  const labelDecimals = maxMs >= 10 ? 1 : 2;

  return (
    <svg
      viewBox={`0 0 ${CHART_W} ${CHART_H}`}
      role="img"
      aria-label={ariaLabel}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {/* Horizontal gridlines & Y ticks */}
      {yTicks.map((tick, idx) => {
        const y = padT + innerH - (tick / maxFraction) * innerH;
        return (
          <g key={idx}>
            <line
              x1={padL}
              y1={y}
              x2={CHART_W - padR}
              y2={y}
              stroke="currentColor"
              strokeOpacity="0.14"
              strokeWidth="1"
            />
            <text
              x={padL - 8}
              y={y + 4}
              textAnchor="end"
              fontSize="11"
              fill="currentColor"
              fillOpacity="0.72"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatNumber(lang, tick * 100, 0)}%
            </text>
          </g>
        );
      })}

      {/* Histogram bars */}
      {bins.map((bin, idx) => {
        const x = padL + idx * barSlot + barGap / 2;
        const barH = (bin.fraction / maxFraction) * innerH;
        const y = padT + innerH - barH;
        const showLabel = idx % 2 === 0 || idx === bins.length - 1;
        return (
          <g key={idx}>
            <rect
              x={x}
              y={y}
              width={barW}
              height={Math.max(0, barH)}
              rx="3"
              fill={bin.isSpecBin ? '#0f766e' : '#0284c7'}
              fillOpacity={bin.isSpecBin ? '0.92' : '0.52'}
            />
            {showLabel && (
              <text
                x={x + barW / 2}
                y={CHART_H - 12}
                textAnchor="middle"
                fontSize="10.5"
                fill="currentColor"
                fillOpacity="0.72"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatNumber(lang, bin.minMs, labelDecimals)}
                {bin.isOverflow ? '+' : ''}
              </text>
            )}
          </g>
        );
      })}

      {/* Spec interval vertical dashed line */}
      <line
        x1={specX}
        y1={padT}
        x2={specX}
        y2={padT + innerH}
        stroke="#d97706"
        strokeWidth="1.8"
        strokeDasharray="5 4"
      />
      <text
        x={Math.min(CHART_W - padR - 4, Math.max(padL + 4, specX))}
        y={padT - 6}
        textAnchor={specX > CHART_W - 120 ? 'end' : specX < padL + 90 ? 'start' : 'middle'}
        fontSize="11"
        fontWeight="700"
        fill="#b45309"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {specLineLabel}: {formatIntervalSmart(lang, specIntervalMs)} {msUnit}
      </text>

      {/* Baseline axis label */}
      <text
        x={CHART_W - padR}
        y={CHART_H - 2}
        textAnchor="end"
        fontSize="10"
        fill="currentColor"
        fillOpacity="0.6"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {msUnit}
      </text>
    </svg>
  );
}
