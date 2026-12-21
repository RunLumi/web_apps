import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  IconActivity,
  IconAlertTriangle,
  IconCircleCheck,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconHandClick,
  IconInfoCircle,
  IconLayoutGrid,
  IconMaximize,
  IconMinimize,
  IconRefresh,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_GHOST_DRIFT_THRESHOLD_PX,
  DEFAULT_GRID_PRESET_ID,
  GHOST_DURATION_PRESETS,
  GRID_PRESETS,
  MAX_GHOST_EVENTS,
  MAX_SIMULTANEOUS_POINTERS,
  MAX_TRAIL_SAMPLES,
  buildDiagnosticReport,
  classifyGhostInput,
  computeCoverageStats,
  computeOverallVerdict,
  computePinchTelemetry,
  computeTrailStats,
  getGridPreset,
  getPointerColor,
  normalizePointerType,
  paintGridSegment,
  serializeDiagnosticReport,
  summarizeGhostEvents,
  type DiagnosticMode,
  type GhostDurationPreset,
  type GhostEvent,
  type GhostEventKind,
  type GhostSeverity,
  type GridCell,
  type GridPreset,
  type HardwareCapabilities,
  type OverallVerdict,
  type PointerKind,
  type PointerSnapshot,
  type TrailSample,
} from './digitizer';

const DEFAULT_CAPABILITIES: HardwareCapabilities = {
  maxTouchPoints: 0,
  coarsePointer: false,
  finePointer: false,
  hoverCapable: false,
  viewportWidth: 0,
  viewportHeight: 0,
  dpr: 1,
};

function readCapabilities(): HardwareCapabilities {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return DEFAULT_CAPABILITIES;
  }
  const hasMatchMedia = typeof window.matchMedia === 'function';
  return {
    maxTouchPoints: Number.isFinite(navigator.maxTouchPoints) ? navigator.maxTouchPoints : 0,
    coarsePointer: hasMatchMedia ? window.matchMedia('(pointer: coarse)').matches : false,
    finePointer: hasMatchMedia ? window.matchMedia('(pointer: fine)').matches : false,
    hoverCapable: hasMatchMedia ? window.matchMedia('(hover: hover)').matches : false,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    dpr: Number.isFinite(window.devicePixelRatio) ? Number(window.devicePixelRatio.toFixed(2)) : 1,
  };
}

function getPointerTypeLabel(ui: Record<string, string>, kind: PointerKind): string {
  switch (kind) {
    case 'touch':
      return ui.pointerTouch;
    case 'pen':
      return ui.pointerPen;
    case 'mouse':
      return ui.pointerMouse;
    default:
      return ui.pointerUnknown;
  }
}

function getGhostKindLabel(ui: Record<string, string>, kind: GhostEventKind): string {
  switch (kind) {
    case 'phantom-tap':
      return ui.ghostKindTap;
    case 'drift':
      return ui.ghostKindDrift;
    case 'micro-jitter':
      return ui.ghostKindJitter;
  }
}

function getGhostSeverityLabel(ui: Record<string, string>, severity: GhostSeverity): string {
  switch (severity) {
    case 'clean':
      return ui.ghostSeverityClean;
    case 'jitter':
      return ui.ghostSeverityJitter;
    case 'ghost-detected':
      return ui.ghostSeverityDetected;
  }
}

function getVerdictLabel(ui: Record<string, string>, verdict: OverallVerdict): string {
  switch (verdict) {
    case 'pass':
      return ui.verdictPass;
    case 'review':
      return ui.verdictReview;
    case 'issue':
      return ui.verdictIssue;
  }
}

function verdictBadgeStyle(verdict: OverallVerdict): CSSProperties {
  const palette =
    verdict === 'pass'
      ? { color: '#047857', bg: 'rgba(4, 120, 87, 0.12)', border: 'rgba(4, 120, 87, 0.45)' }
      : verdict === 'review'
        ? { color: '#b45309', bg: 'rgba(180, 83, 9, 0.12)', border: 'rgba(180, 83, 9, 0.45)' }
        : { color: '#be123c', bg: 'rgba(190, 18, 60, 0.14)', border: 'rgba(190, 18, 60, 0.5)' };
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    padding: '0.2rem 0.65rem',
    borderRadius: '999px',
    fontSize: '0.84rem',
    fontWeight: 600,
    color: palette.color,
    background: palette.bg,
    border: `1px solid ${palette.border}`,
    whiteSpace: 'nowrap',
  };
}

const tabularStyle: CSSProperties = {
  fontVariantNumeric: 'tabular-nums',
  direction: 'ltr',
};

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;

  const [mode, setMode] = useState<DiagnosticMode>('grid');
  const [capabilities, setCapabilities] = useState<HardwareCapabilities>(DEFAULT_CAPABILITIES);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showJson, setShowJson] = useState(true);

  // Mode 1: Dead-Zone Grid
  const [presetId, setPresetId] = useState<GridPreset['id']>(DEFAULT_GRID_PRESET_ID);
  const [painted, setPainted] = useState<Set<number>>(() => new Set<number>());
  const gridPadRef = useRef<HTMLDivElement | null>(null);
  const gridActiveRef = useRef<Map<number, GridCell>>(new Map());
  const gridPaintedRef = useRef<Set<number>>(new Set<number>());

  // Mode 2: Multi-Touch & Pointer Counter
  const [activePointers, setActivePointers] = useState<PointerSnapshot[]>([]);
  const [maxTouches, setMaxTouches] = useState(0);
  const [seenPointerTypes, setSeenPointerTypes] = useState<PointerKind[]>([]);
  const [lastPinchDistance, setLastPinchDistance] = useState<number | null>(null);
  const [mtPadSize, setMtPadSize] = useState<{ w: number; h: number }>({ w: 640, h: 360 });
  const mtPadRef = useRef<HTMLDivElement | null>(null);
  const pointerSlotsRef = useRef<Map<number, number>>(new Map());
  const pointerMapRef = useRef<Map<number, PointerSnapshot>>(new Map());
  const pinchBaselineRef = useRef<number | null>(null);

  // Mode 3: Ghost-Touch Monitor
  const [ghostDuration, setGhostDuration] = useState<GhostDurationPreset>(30);
  const [ghostArmed, setGhostArmed] = useState(false);
  const [ghostComplete, setGhostComplete] = useState(false);
  const [ghostElapsedSec, setGhostElapsedSec] = useState(0);
  const [ghostEvents, setGhostEvents] = useState<GhostEvent[]>([]);
  const ghostStartMsRef = useRef<number>(0);
  const ghostSeqRef = useRef<number>(0);
  const ghostLastPosRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const ghostPadRef = useRef<HTMLDivElement | null>(null);

  // Mode 4: Drawing Trail & Sample Rate
  const [trailSamples, setTrailSamples] = useState<TrailSample[]>([]);
  const trailCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trailContainerRef = useRef<HTMLDivElement | null>(null);
  const trailSamplesRef = useRef<TrailSample[]>([]);
  const trailActivePointersRef = useRef<Map<number, { strokeId: number; x: number; y: number }>>(
    new Map(),
  );
  const trailStrokeSeqRef = useRef<number>(0);

  // Fullscreen container ref
  const stageRef = useRef<HTMLDivElement | null>(null);

  const preset = useMemo(() => getGridPreset(presetId), [presetId]);
  const coverage = useMemo(
    () => computeCoverageStats(painted, preset.cols, preset.rows),
    [painted, preset.cols, preset.rows],
  );

  const pinchTelemetry = useMemo(() => {
    if (activePointers.length < 2) return null;
    const p1 = activePointers[0];
    const p2 = activePointers[1];
    return computePinchTelemetry(
      { x: p1.x, y: p1.y },
      { x: p2.x, y: p2.y },
      pinchBaselineRef.current,
    );
  }, [activePointers]);

  const ghostSummary = useMemo(
    () => summarizeGhostEvents(ghostEvents, ghostElapsedSec),
    [ghostEvents, ghostElapsedSec],
  );

  const trailStats = useMemo(() => computeTrailStats(trailSamples), [trailSamples]);

  const overallVerdict = useMemo(
    () => computeOverallVerdict(coverage, ghostSummary, trailStats),
    [coverage, ghostSummary, trailStats],
  );

  const reportJson = useMemo(() => {
    const report = buildDiagnosticReport({
      presetId: preset.id,
      coverage,
      maxSimultaneousTouches: maxTouches,
      seenPointerTypes,
      lastPinchDistancePx: lastPinchDistance,
      ghost: ghostSummary,
      trail: trailStats,
      capabilities,
    });
    return serializeDiagnosticReport(report);
  }, [
    preset.id,
    coverage,
    maxTouches,
    seenPointerTypes,
    lastPinchDistance,
    ghostSummary,
    trailStats,
    capabilities,
  ]);

  // Detect capabilities and resize updates
  useEffect(() => {
    const update = () => setCapabilities(readCapabilities());
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  // Track Fullscreen API state
  useEffect(() => {
    const onFsChange = () => {
      const hasFs = typeof document !== 'undefined' && Boolean(document.fullscreenElement);
      if (!hasFs && stageRef.current && stageRef.current.dataset.fsFallback !== 'true') {
        setIsFullscreen(false);
      } else if (hasFs) {
        setIsFullscreen(true);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = stageRef.current;
    if (!el) return;

    if (isFullscreen) {
      if (document.fullscreenElement && 'exitFullscreen' in document && typeof document.exitFullscreen === 'function') {
        try {
          await document.exitFullscreen();
        } catch {
          // ignore exit failure and clear fallback state
        }
      }
      delete el.dataset.fsFallback;
      setIsFullscreen(false);
      return;
    }

    if ('requestFullscreen' in el && typeof el.requestFullscreen === 'function') {
      try {
        await el.requestFullscreen();
        delete el.dataset.fsFallback;
        setIsFullscreen(true);
        return;
      } catch {
        // fallback to CSS fixed overlay below
      }
    }
    el.dataset.fsFallback = 'true';
    setIsFullscreen(true);
  }, [isFullscreen]);

  // Sync Multi-Touch pad dimensions for SVG crosshair/ring overlay
  useEffect(() => {
    if (mode !== 'multitouch') return;
    const node = mtPadRef.current;
    if (!node) return;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setMtPadSize({ w: Math.round(rect.width), h: Math.round(rect.height) });
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(node);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [mode, isFullscreen]);

  // Ghost-touch timer loop
  useEffect(() => {
    if (!ghostArmed) return;
    const id = window.setInterval(() => {
      const elapsed = Math.max(0, (performance.now() - ghostStartMsRef.current) / 1000);
      if (ghostDuration > 0 && elapsed >= ghostDuration) {
        setGhostElapsedSec(ghostDuration);
        setGhostArmed(false);
        setGhostComplete(true);
        ghostLastPosRef.current.clear();
      } else {
        setGhostElapsedSec(Number(elapsed.toFixed(1)));
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [ghostArmed, ghostDuration]);

  // Drawing Trail canvas sizing & redraw
  const redrawTrailCanvas = useCallback(() => {
    const canvas = trailCanvasRef.current;
    const container = trailContainerRef.current;
    if (!canvas || !container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Subtle calibration grid
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.14)';
    ctx.lineWidth = 1;
    const step = 40;
    for (let x = step; x < rect.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, rect.height);
      ctx.stroke();
    }
    for (let y = step; y < rect.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(rect.width, y);
      ctx.stroke();
    }

    const samples = trailSamplesRef.current;
    if (samples.length === 0) return;

    for (let i = 1; i < samples.length; i += 1) {
      const prev = samples[i - 1];
      const curr = samples[i];
      if (curr.strokeId !== prev.strokeId || curr.pointerId !== prev.pointerId) continue;

      const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
      const isJump = dist > 48;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.strokeStyle = isJump ? '#dc2626' : getPointerColor(curr.strokeId - 1);
      ctx.lineWidth = isJump ? 2.5 : Math.max(2, Math.min(7, 2 + curr.pressure * 4.5));
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (isJump) {
        ctx.setLineDash([6, 4]);
      } else {
        ctx.setLineDash([]);
      }
      ctx.stroke();
    }

    ctx.setLineDash([]);
    // Draw sample dots for recent visibility
    const dotStep = samples.length > 400 ? Math.ceil(samples.length / 400) : 1;
    for (let i = 0; i < samples.length; i += dotStep) {
      const s = samples[i];
      ctx.beginPath();
      ctx.arc(s.x, s.y, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = getPointerColor(s.strokeId - 1);
      ctx.fill();
    }
  }, []);

  useEffect(() => {
    if (mode !== 'trail') return;
    redrawTrailCanvas();
    const container = trailContainerRef.current;
    if (!container) return;
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(redrawTrailCanvas);
      ro.observe(container);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', redrawTrailCanvas);
    return () => window.removeEventListener('resize', redrawTrailCanvas);
  }, [mode, isFullscreen, redrawTrailCanvas]);

  const recordPointerType = useCallback((kind: PointerKind) => {
    setSeenPointerTypes((prev) => (prev.includes(kind) ? prev : [...prev, kind]));
  }, []);

  // --- Mode 1: Grid handlers ---
  const clearGrid = useCallback(() => {
    gridActiveRef.current.clear();
    gridPaintedRef.current = new Set<number>();
    setPainted(new Set<number>());
  }, []);

  const handleSelectPreset = useCallback((nextId: GridPreset['id']) => {
    setPresetId(nextId);
    gridActiveRef.current.clear();
    gridPaintedRef.current = new Set<number>();
    setPainted(new Set<number>());
  }, []);

  const applyGridPaint = useCallback(
    (pointerId: number, clientX: number, clientY: number, isDown: boolean) => {
      const pad = gridPadRef.current;
      if (!pad) return;
      const rect = pad.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const prevCell = isDown ? null : (gridActiveRef.current.get(pointerId) ?? null);
      const fromX = prevCell
        ? ((prevCell.col + 0.5) / preset.cols) * rect.width
        : x;
      const fromY = prevCell
        ? ((prevCell.row + 0.5) / preset.rows) * rect.height
        : y;

      const result = paintGridSegment(
        gridPaintedRef.current,
        fromX,
        fromY,
        x,
        y,
        rect.width,
        rect.height,
        preset.cols,
        preset.rows,
      );

      if (result.lastCell) {
        gridActiveRef.current.set(pointerId, result.lastCell);
      }
      if (result.added > 0) {
        gridPaintedRef.current = result.painted;
        setPainted(result.painted);
      }
    },
    [preset.cols, preset.rows],
  );

  const onGridPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    recordPointerType(normalizePointerType(e.pointerType));
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported capture
    }
    applyGridPaint(e.pointerId, e.clientX, e.clientY, true);
  };

  const onGridPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!gridActiveRef.current.has(e.pointerId)) return;
    e.preventDefault();
    applyGridPaint(e.pointerId, e.clientX, e.clientY, false);
  };

  const onGridPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    gridActiveRef.current.delete(e.pointerId);
  };

  // --- Mode 2: Multi-Touch handlers ---
  const allocateSlot = (pointerId: number): number => {
    const existing = pointerSlotsRef.current.get(pointerId);
    if (existing !== undefined) return existing;
    const used = new Set<number>(pointerSlotsRef.current.values());
    for (let i = 0; i < MAX_SIMULTANEOUS_POINTERS; i += 1) {
      if (!used.has(i)) {
        pointerSlotsRef.current.set(pointerId, i);
        return i;
      }
    }
    const fallback = pointerSlotsRef.current.size % MAX_SIMULTANEOUS_POINTERS;
    pointerSlotsRef.current.set(pointerId, fallback);
    return fallback;
  };

  const syncPointersState = useCallback(() => {
    const list: PointerSnapshot[] = [...pointerMapRef.current.values()].sort(
      (a, b) => a.slot - b.slot,
    );
    setActivePointers(list);
    if (list.length >= 2) {
      const dist = Math.hypot(list[1].x - list[0].x, list[1].y - list[0].y);
      if (pinchBaselineRef.current === null && dist > 0) {
        pinchBaselineRef.current = dist;
      }
      setLastPinchDistance(Number(dist.toFixed(1)));
    } else {
      pinchBaselineRef.current = null;
    }
    setMaxTouches((prev) => Math.max(prev, list.length));
  }, []);

  const toPointerSnapshot = (
    e: ReactPointerEvent<HTMLDivElement>,
    rect: DOMRect,
  ): PointerSnapshot => {
    const pressureRaw = 'pressure' in e && Number.isFinite(e.pressure) ? e.pressure : 0;
    const widthRaw = 'width' in e && Number.isFinite(e.width) ? e.width : 0;
    const heightRaw = 'height' in e && Number.isFinite(e.height) ? e.height : 0;
    return {
      id: e.pointerId,
      slot: allocateSlot(e.pointerId),
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
      pointerType: normalizePointerType(e.pointerType),
      pressure: Number(Math.max(0, Math.min(1, pressureRaw)).toFixed(2)),
      radiusX: Number((widthRaw / 2).toFixed(1)),
      radiusY: Number((heightRaw / 2).toFixed(1)),
      timestampMs: e.timeStamp || performance.now(),
    };
  };

  const onMtPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const pad = mtPadRef.current;
    if (!pad) return;
    if (
      !pointerMapRef.current.has(e.pointerId) &&
      pointerMapRef.current.size >= MAX_SIMULTANEOUS_POINTERS
    ) {
      return;
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported capture
    }
    const snap = toPointerSnapshot(e, pad.getBoundingClientRect());
    recordPointerType(snap.pointerType);
    pointerMapRef.current.set(e.pointerId, snap);
    syncPointersState();
  };

  const onMtPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointerMapRef.current.has(e.pointerId)) return;
    e.preventDefault();
    const pad = mtPadRef.current;
    if (!pad) return;
    const snap = toPointerSnapshot(e, pad.getBoundingClientRect());
    pointerMapRef.current.set(e.pointerId, snap);
    syncPointersState();
  };

  const onMtPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointerMapRef.current.has(e.pointerId)) return;
    pointerMapRef.current.delete(e.pointerId);
    pointerSlotsRef.current.delete(e.pointerId);
    syncPointersState();
  };

  // --- Mode 3: Ghost-Touch handlers ---
  const startGhostMonitor = useCallback(() => {
    ghostStartMsRef.current = performance.now();
    ghostLastPosRef.current.clear();
    setGhostElapsedSec(0);
    setGhostComplete(false);
    setGhostArmed(true);
  }, []);

  const stopGhostMonitor = useCallback(() => {
    const elapsed = Math.max(0, (performance.now() - ghostStartMsRef.current) / 1000);
    setGhostElapsedSec(Number(elapsed.toFixed(1)));
    setGhostArmed(false);
    setGhostComplete(true);
    ghostLastPosRef.current.clear();
  }, []);

  const clearGhostLog = useCallback(() => {
    ghostLastPosRef.current.clear();
    ghostSeqRef.current = 0;
    setGhostEvents([]);
    setGhostElapsedSec(0);
    setGhostComplete(false);
  }, []);

  const logGhostEvent = useCallback(
    (phase: 'down' | 'move', e: ReactPointerEvent<HTMLDivElement>) => {
      if (!ghostArmed) return;
      const pad = ghostPadRef.current;
      if (!pad) return;
      const rect = pad.getBoundingClientRect();
      const x = Number(Math.max(0, Math.min(rect.width, e.clientX - rect.left)).toFixed(1));
      const y = Number(Math.max(0, Math.min(rect.height, e.clientY - rect.top)).toFixed(1));
      const prev = ghostLastPosRef.current.get(e.pointerId);
      const dist = phase === 'move' && prev ? Math.hypot(x - prev.x, y - prev.y) : 0;
      ghostLastPosRef.current.set(e.pointerId, { x, y });

      if (phase === 'move' && dist < 0.5) return;

      const kind = classifyGhostInput(phase, dist, DEFAULT_GHOST_DRIFT_THRESHOLD_PX);
      const now = performance.now();
      const elapsedSec = Number(Math.max(0, (now - ghostStartMsRef.current) / 1000).toFixed(2));
      ghostSeqRef.current += 1;

      const pointerKind = normalizePointerType(e.pointerType);
      recordPointerType(pointerKind);

      const nextEvent: GhostEvent = {
        id: ghostSeqRef.current,
        timestampMs: now,
        elapsedSec,
        pointerId: e.pointerId,
        pointerType: pointerKind,
        kind,
        x,
        y,
        moveDistancePx: Number(dist.toFixed(1)),
      };
      setGhostEvents((prevList) => [nextEvent, ...prevList].slice(0, MAX_GHOST_EVENTS));
    },
    [ghostArmed, recordPointerType],
  );

  const onGhostPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    ghostLastPosRef.current.delete(e.pointerId);
  };

  // --- Mode 4: Drawing Trail handlers ---
  const clearTrail = useCallback(() => {
    trailSamplesRef.current = [];
    trailActivePointersRef.current.clear();
    trailStrokeSeqRef.current = 0;
    setTrailSamples([]);
    redrawTrailCanvas();
  }, [redrawTrailCanvas]);

  const appendTrailSamples = useCallback(
    (incoming: TrailSample[]) => {
      if (incoming.length === 0) return;
      const merged = [...trailSamplesRef.current, ...incoming];
      const bounded =
        merged.length > MAX_TRAIL_SAMPLES
          ? merged.slice(merged.length - MAX_TRAIL_SAMPLES)
          : merged;
      trailSamplesRef.current = bounded;
      setTrailSamples(bounded);
      redrawTrailCanvas();
    },
    [redrawTrailCanvas],
  );

  const onTrailPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported capture
    }
    recordPointerType(normalizePointerType(e.pointerType));
    trailStrokeSeqRef.current += 1;
    const strokeId = trailStrokeSeqRef.current;
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    const pressure = 'pressure' in e && Number.isFinite(e.pressure) ? e.pressure : 0.5;
    trailActivePointersRef.current.set(e.pointerId, { strokeId, x, y });
    appendTrailSamples([
      {
        x,
        y,
        timestampMs: e.timeStamp || performance.now(),
        pointerId: e.pointerId,
        pressure,
        strokeId,
      },
    ]);
  };

  const onTrailPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const active = trailActivePointersRef.current.get(e.pointerId);
    if (!active) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();

    const batch: TrailSample[] = [];
    const native = e.nativeEvent;
    if (
      native &&
      'getCoalescedEvents' in native &&
      typeof native.getCoalescedEvents === 'function'
    ) {
      const coalesced = native.getCoalescedEvents();
      if (Array.isArray(coalesced) && coalesced.length > 0) {
        for (const ev of coalesced) {
          batch.push({
            x: Math.max(0, Math.min(rect.width, ev.clientX - rect.left)),
            y: Math.max(0, Math.min(rect.height, ev.clientY - rect.top)),
            timestampMs: ev.timeStamp || performance.now(),
            pointerId: e.pointerId,
            pressure: Number.isFinite(ev.pressure) ? ev.pressure : 0.5,
            strokeId: active.strokeId,
          });
        }
      }
    }

    if (batch.length === 0) {
      batch.push({
        x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
        y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
        timestampMs: e.timeStamp || performance.now(),
        pointerId: e.pointerId,
        pressure: 'pressure' in e && Number.isFinite(e.pressure) ? e.pressure : 0.5,
        strokeId: active.strokeId,
      });
    }

    const last = batch[batch.length - 1];
    trailActivePointersRef.current.set(e.pointerId, {
      strokeId: active.strokeId,
      x: last.x,
      y: last.y,
    });
    appendTrailSamples(batch);
  };

  const onTrailPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    trailActivePointersRef.current.delete(e.pointerId);
  };

  // Global reset
  const resetAll = useCallback(() => {
    clearGrid();
    pointerMapRef.current.clear();
    pointerSlotsRef.current.clear();
    pinchBaselineRef.current = null;
    setActivePointers([]);
    setMaxTouches(0);
    setSeenPointerTypes([]);
    setLastPinchDistance(null);
    setGhostArmed(false);
    clearGhostLog();
    clearTrail();
  }, [clearGrid, clearGhostLog, clearTrail]);

  const stageStyle: CSSProperties = isFullscreen
    ? {
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'var(--bg, #ffffff)',
        padding: '1rem',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
      }
    : {
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
      };

  const pointerCapLabel = capabilities.coarsePointer
    ? ui.capPointerCoarse
    : capabilities.finePointer
      ? ui.capPointerFine
      : ui.capUnknown;

  const hoverCapLabel = capabilities.hoverCapable ? ui.capHoverYes : ui.capHoverNo;
  const remainingGhostSec =
    ghostDuration > 0 ? Math.max(0, Number((ghostDuration - ghostElapsedSec).toFixed(1))) : null;

  return (
    <div className="stack" dir={dir} style={{ gap: '1rem' }}>
      {/* Hardware Capabilities Summary */}
      <section className="panel stack" style={{ gap: '0.65rem' }}>
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
            {capabilities.coarsePointer ? (
              <IconDeviceMobile size={18} aria-hidden />
            ) : (
              <IconDeviceDesktop size={18} aria-hidden />
            )}
            {ui.capsTitle}
          </span>
          <span style={verdictBadgeStyle(overallVerdict)}>
            {overallVerdict === 'pass' ? (
              <IconCircleCheck size={15} aria-hidden />
            ) : (
              <IconAlertTriangle size={15} aria-hidden />
            )}
            {ui.reportOverallLabel}: {getVerdictLabel(ui, overallVerdict)}
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
            gap: '0.6rem',
          }}
        >
          <div className="stat">
            <span className="meta">{ui.capMaxTouchPoints}</span>
            <strong style={tabularStyle}>
              {formatNumber(lang, capabilities.maxTouchPoints, { maximumFractionDigits: 0 })}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.capPointerType}</span>
            <strong>{pointerCapLabel}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.capHover}</span>
            <strong>{hoverCapLabel}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.capViewport}</span>
            <strong style={tabularStyle}>
              {capabilities.viewportWidth > 0
                ? `${capabilities.viewportWidth}×${capabilities.viewportHeight} @${capabilities.dpr}×`
                : '—'}
            </strong>
          </div>
        </div>
      </section>

      {/* Main Interactive Stage (Fullscreen-capable) */}
      <div ref={stageRef} className="panel" style={stageStyle}>
        {/* Mode Tabs + Stage Actions */}
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div
            role="tablist"
            aria-label={ui.modeTabsAria}
            style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'grid'}
              className={mode === 'grid' ? 'btn primary' : 'btn'}
              onClick={() => setMode('grid')}
            >
              <IconLayoutGrid size={17} aria-hidden />
              {ui.modeGrid}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'multitouch'}
              className={mode === 'multitouch' ? 'btn primary' : 'btn'}
              onClick={() => setMode('multitouch')}
            >
              <IconHandClick size={17} aria-hidden />
              {ui.modeMultiTouch}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'ghost'}
              className={mode === 'ghost' ? 'btn primary' : 'btn'}
              onClick={() => setMode('ghost')}
            >
              <IconActivity size={17} aria-hidden />
              {ui.modeGhost}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'trail'}
              className={mode === 'trail' ? 'btn primary' : 'btn'}
              onClick={() => setMode('trail')}
            >
              <IconSparkles size={17} aria-hidden />
              {ui.modeTrail}
            </button>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={toggleFullscreen}>
              {isFullscreen ? <IconMinimize size={17} aria-hidden /> : <IconMaximize size={17} aria-hidden />}
              {isFullscreen ? ui.fullscreenExit : ui.fullscreenEnter}
            </button>
            <button type="button" className="btn" onClick={resetAll}>
              <IconRefresh size={17} aria-hidden />
              {common.reset}
            </button>
          </div>
        </div>

        {/* MODE 1: DEAD-ZONE COVERAGE GRID */}
        {mode === 'grid' && (
          <div className="stack" style={{ gap: '0.75rem', flex: isFullscreen ? 1 : undefined }}>
            <p className="meta" style={{ margin: 0, display: 'flex', alignItems: 'flex-start', gap: '0.4rem' }}>
              <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
              <span>{ui.gridHint}</span>
            </p>

            <div
              className="row"
              style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                <span className="meta">{ui.gridPresetLabel}:</span>
                {GRID_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={presetId === p.id ? 'btn primary' : 'btn'}
                    onClick={() => handleSelectPreset(p.id)}
                    style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}
                  >
                    {p.cols}×{p.rows}
                  </button>
                ))}
              </div>
              <button type="button" className="btn" onClick={clearGrid}>
                <IconRefresh size={16} aria-hidden />
                {ui.gridClearBtn}
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
                gap: '0.55rem',
              }}
            >
              <div className="stat">
                <span className="meta">{ui.gridCoverageLabel}</span>
                <strong style={tabularStyle}>{formatPercent(lang, coverage.coverageFraction)}</strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.gridPaintedLabel}</span>
                <strong style={tabularStyle}>
                  {formatNumber(lang, coverage.paintedCount, { maximumFractionDigits: 0 })} /{' '}
                  {formatNumber(lang, coverage.totalCells, { maximumFractionDigits: 0 })}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.gridRemainingLabel}</span>
                <strong style={tabularStyle}>
                  {formatNumber(lang, coverage.remainingCount, { maximumFractionDigits: 0 })}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.gridIsolatedLabel}</span>
                <strong style={tabularStyle}>
                  {formatNumber(lang, coverage.isolatedDeadCells, { maximumFractionDigits: 0 })}
                </strong>
              </div>
            </div>

            {coverage.remainingCount === 0 && (
              <div
                role="status"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.6rem 0.8rem',
                  borderRadius: '0.6rem',
                  background: 'rgba(4, 120, 87, 0.12)',
                  border: '1px solid rgba(4, 120, 87, 0.45)',
                  color: '#047857',
                  fontWeight: 600,
                }}
              >
                <IconCircleCheck size={18} aria-hidden />
                <span>{ui.gridCompleteBadge}</span>
              </div>
            )}

            {coverage.hasGapWarning && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.25rem',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.6rem',
                  background: 'rgba(180, 83, 9, 0.1)',
                  border: '1px solid rgba(180, 83, 9, 0.45)',
                  color: '#92400e',
                  fontSize: '0.9rem',
                }}
              >
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <IconAlertTriangle size={17} aria-hidden />
                  {ui.gridGapWarningTitle}
                </strong>
                <span>{ui.gridGapWarningBody}</span>
                {coverage.unvisitedRows.length > 0 && (
                  <span style={tabularStyle}>
                    {ui.gridRowStripNote}: {coverage.unvisitedRows.map((r) => r + 1).join(', ')}
                  </span>
                )}
                {coverage.unvisitedCols.length > 0 && (
                  <span style={tabularStyle}>
                    {ui.gridColStripNote}: {coverage.unvisitedCols.map((c) => c + 1).join(', ')}
                  </span>
                )}
                <span style={{ opacity: 0.85 }}>{ui.gridResetWarningHint}</span>
              </div>
            )}

            <div
              ref={gridPadRef}
              role="application"
              aria-label={ui.gridAria}
              onPointerDown={onGridPointerDown}
              onPointerMove={onGridPointerMove}
              onPointerUp={onGridPointerUp}
              onPointerCancel={onGridPointerUp}
              style={{
                touchAction: 'none',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                display: 'grid',
                gridTemplateColumns: `repeat(${preset.cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${preset.rows}, minmax(0, 1fr))`,
                gap: '2px',
                width: '100%',
                minHeight: isFullscreen ? '62vh' : '380px',
                flex: isFullscreen ? 1 : undefined,
                padding: '4px',
                borderRadius: '0.75rem',
                border: '1.5px solid rgba(100, 116, 139, 0.35)',
                background: 'rgba(15, 23, 42, 0.08)',
                cursor: 'crosshair',
              }}
            >
              {Array.from({ length: coverage.totalCells }, (_, idx) => {
                const isPainted = painted.has(idx);
                return (
                  <div
                    key={idx}
                    style={{
                      borderRadius: '4px',
                      background: isPainted
                        ? 'linear-gradient(135deg, #10b981, #059669)'
                        : 'rgba(255, 255, 255, 0.82)',
                      border: isPainted
                        ? '1px solid #047857'
                        : '1px solid rgba(100, 116, 139, 0.25)',
                      transition: 'background 90ms ease',
                    }}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* MODE 2: MULTI-TOUCH & POINTER COUNTER */}
        {mode === 'multitouch' && (
          <div className="stack" style={{ gap: '0.75rem', flex: isFullscreen ? 1 : undefined }}>
            <p className="meta" style={{ margin: 0, display: 'flex', alignItems: 'flex-start', gap: '0.4rem' }}>
              <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
              <span>{ui.mtHint}</span>
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                gap: '0.55rem',
              }}
            >
              <div className="stat">
                <span className="meta">{ui.mtActiveLabel}</span>
                <strong style={tabularStyle}>{formatNumber(lang, activePointers.length, { maximumFractionDigits: 0 })}</strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.mtMaxLabel}</span>
                <strong style={tabularStyle}>{formatNumber(lang, maxTouches, { maximumFractionDigits: 0 })}</strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.mtPinchDistanceLabel}</span>
                <strong style={tabularStyle}>
                  {pinchTelemetry
                    ? `${formatNumber(lang, pinchTelemetry.distancePx, { maximumFractionDigits: 1 })} ${ui.unitPx}`
                    : lastPinchDistance !== null
                      ? `${formatNumber(lang, lastPinchDistance, { maximumFractionDigits: 1 })} ${ui.unitPx}`
                      : '—'}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.mtPinchAngleLabel}</span>
                <strong style={tabularStyle}>
                  {pinchTelemetry
                    ? `${formatNumber(lang, pinchTelemetry.angleDeg, { maximumFractionDigits: 1 })}${ui.unitDeg}`
                    : '—'}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.mtPinchScaleLabel}</span>
                <strong style={tabularStyle}>
                  {pinchTelemetry && pinchTelemetry.scaleRatio !== null
                    ? `${formatNumber(lang, pinchTelemetry.scaleRatio, { maximumFractionDigits: 2 })}×`
                    : '—'}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.mtCentroidLabel}</span>
                <strong style={tabularStyle}>
                  {pinchTelemetry
                    ? `${Math.round(pinchTelemetry.centroid.x)}, ${Math.round(pinchTelemetry.centroid.y)}`
                    : '—'}
                </strong>
              </div>
            </div>

            <div
              ref={mtPadRef}
              role="application"
              aria-label={ui.mtPadAria}
              onPointerDown={onMtPointerDown}
              onPointerMove={onMtPointerMove}
              onPointerUp={onMtPointerUp}
              onPointerCancel={onMtPointerUp}
              style={{
                position: 'relative',
                touchAction: 'none',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                width: '100%',
                minHeight: isFullscreen ? '58vh' : '360px',
                flex: isFullscreen ? 1 : undefined,
                borderRadius: '0.75rem',
                border: '1.5px solid rgba(100, 116, 139, 0.35)',
                background:
                  'radial-gradient(circle at center, rgba(14, 165, 233, 0.05), rgba(15, 23, 42, 0.04))',
                overflow: 'hidden',
                cursor: 'crosshair',
              }}
            >
              {activePointers.length === 0 && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '1.25rem',
                    textAlign: 'center',
                    pointerEvents: 'none',
                    opacity: 0.72,
                  }}
                >
                  <span>{ui.mtEmptyState}</span>
                </div>
              )}

              <svg
                aria-hidden="true"
                viewBox={`0 0 ${Math.max(1, mtPadSize.w)} ${Math.max(1, mtPadSize.h)}`}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  pointerEvents: 'none',
                  display: 'block',
                  direction: 'ltr',
                }}
              >
                {/* 2-finger pinch vector line and centroid */}
                {pinchTelemetry && activePointers.length >= 2 && (
                  <g>
                    <line
                      x1={activePointers[0].x}
                      y1={activePointers[0].y}
                      x2={activePointers[1].x}
                      y2={activePointers[1].y}
                      stroke="#0f172a"
                      strokeWidth={2}
                      strokeDasharray="6 4"
                      opacity={0.7}
                    />
                    <circle
                      cx={pinchTelemetry.centroid.x}
                      cy={pinchTelemetry.centroid.y}
                      r={7}
                      fill="#ffffff"
                      stroke="#0f172a"
                      strokeWidth={2}
                    />
                    <text
                      x={pinchTelemetry.centroid.x}
                      y={Math.max(18, pinchTelemetry.centroid.y - 12)}
                      textAnchor="middle"
                      fontSize={12}
                      fontWeight={700}
                      fill="#0f172a"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {formatNumber(lang, pinchTelemetry.distancePx, { maximumFractionDigits: 1 })} {ui.unitPx}
                    </text>
                  </g>
                )}

                {/* Simultaneous pointer rings & full crosshairs */}
                {activePointers.map((pt) => {
                  const color = getPointerColor(pt.slot);
                  const ringRadius = Math.max(24, Math.min(48, Math.max(pt.radiusX, pt.radiusY, 26)));
                  return (
                    <g key={pt.id}>
                      <line
                        x1={pt.x}
                        y1={0}
                        x2={pt.x}
                        y2={mtPadSize.h}
                        stroke={color}
                        strokeWidth={1}
                        opacity={0.4}
                      />
                      <line
                        x1={0}
                        y1={pt.y}
                        x2={mtPadSize.w}
                        y2={pt.y}
                        stroke={color}
                        strokeWidth={1}
                        opacity={0.4}
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={ringRadius}
                        fill={`${color}26`}
                        stroke={color}
                        strokeWidth={3}
                      />
                      <circle cx={pt.x} cy={pt.y} r={5} fill={color} />
                      <text
                        x={pt.x}
                        y={Math.max(16, pt.y - ringRadius - 8)}
                        textAnchor="middle"
                        fontSize={12}
                        fontWeight={700}
                        fill={color}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        #{pt.slot + 1} ({Math.round(pt.x)}, {Math.round(pt.y)})
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {activePointers.length > 0 && (
              <div className="table-scroll">
                <table>
                  <caption>{ui.mtTableCaption}</caption>
                  <thead>
                    <tr>
                      <th>{ui.mtColPointer}</th>
                      <th>{ui.mtColType}</th>
                      <th>{ui.mtColCoords}</th>
                      <th>{ui.mtColPressure}</th>
                      <th>{ui.mtColRadius}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activePointers.map((pt) => (
                      <tr key={pt.id}>
                        <td style={tabularStyle}>
                          <span
                            style={{
                              display: 'inline-block',
                              width: 10,
                              height: 10,
                              borderRadius: '999px',
                              background: getPointerColor(pt.slot),
                              marginInlineEnd: '0.4rem',
                            }}
                          />
                          #{pt.slot + 1}
                        </td>
                        <td>{getPointerTypeLabel(ui, pt.pointerType)}</td>
                        <td style={tabularStyle}>
                          {Math.round(pt.x)}, {Math.round(pt.y)}
                        </td>
                        <td style={tabularStyle}>
                          {formatNumber(lang, pt.pressure, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                        <td style={tabularStyle}>
                          {formatNumber(lang, pt.radiusX, { maximumFractionDigits: 1 })} ×{' '}
                          {formatNumber(lang, pt.radiusY, { maximumFractionDigits: 1 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* MODE 3: GHOST-TOUCH & IDLE NOISE MONITOR */}
        {mode === 'ghost' && (
          <div className="stack" style={{ gap: '0.75rem', flex: isFullscreen ? 1 : undefined }}>
            <div
              className="row"
              style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                <span className="meta">{ui.ghostDurationLabel}:</span>
                {GHOST_DURATION_PRESETS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={ghostArmed}
                    className={ghostDuration === sec ? 'btn primary' : 'btn'}
                    onClick={() => setGhostDuration(sec)}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {sec === 0 ? ui.ghostDurationManual : `${sec}${ui.ghostDurationSecSuffix}`}
                  </button>
                ))}
              </div>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {ghostArmed ? (
                  <button type="button" className="btn primary" onClick={stopGhostMonitor}>
                    {ui.ghostStopBtn}
                  </button>
                ) : (
                  <button type="button" className="btn primary" onClick={startGhostMonitor}>
                    {ui.ghostStartBtn}
                  </button>
                )}
                <button type="button" className="btn" onClick={clearGhostLog} disabled={ghostArmed}>
                  {ui.ghostClearBtn}
                </button>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
                gap: '0.55rem',
              }}
            >
              <div className="stat">
                <span className="meta">
                  {remainingGhostSec !== null ? ui.ghostRemainingLabel : ui.ghostElapsedLabel}
                </span>
                <strong style={tabularStyle}>
                  {remainingGhostSec !== null
                    ? `${formatNumber(lang, remainingGhostSec, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${ui.unitSec}`
                    : `${formatNumber(lang, ghostElapsedSec, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${ui.unitSec}`}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.ghostTotalEventsLabel}</span>
                <strong style={tabularStyle}>
                  {formatNumber(lang, ghostSummary.totalEvents, { maximumFractionDigits: 0 })}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.ghostPhantomTapsLabel}</span>
                <strong style={tabularStyle}>
                  {formatNumber(lang, ghostSummary.phantomTaps, { maximumFractionDigits: 0 })}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.ghostDriftLabel}</span>
                <strong style={tabularStyle}>
                  {formatNumber(lang, ghostSummary.driftEvents, { maximumFractionDigits: 0 })}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.ghostJitterLabel}</span>
                <strong style={tabularStyle}>
                  {formatNumber(lang, ghostSummary.microJitterEvents, { maximumFractionDigits: 0 })}
                </strong>
              </div>
            </div>

            <div
              role={ghostSummary.severity === 'ghost-detected' ? 'alert' : 'status'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.45rem 0.75rem',
                borderRadius: '0.6rem',
                alignSelf: 'flex-start',
                fontWeight: 600,
                fontSize: '0.9rem',
                color:
                  ghostSummary.severity === 'clean'
                    ? '#047857'
                    : ghostSummary.severity === 'jitter'
                      ? '#b45309'
                      : '#be123c',
                background:
                  ghostSummary.severity === 'clean'
                    ? 'rgba(4, 120, 87, 0.12)'
                    : ghostSummary.severity === 'jitter'
                      ? 'rgba(180, 83, 9, 0.12)'
                      : 'rgba(190, 18, 60, 0.14)',
                border:
                  ghostSummary.severity === 'clean'
                    ? '1px solid rgba(4, 120, 87, 0.4)'
                    : ghostSummary.severity === 'jitter'
                      ? '1px solid rgba(180, 83, 9, 0.4)'
                      : '1px solid rgba(190, 18, 60, 0.45)',
              }}
            >
              {ghostSummary.severity === 'clean' ? (
                <IconCircleCheck size={17} aria-hidden />
              ) : (
                <IconAlertTriangle size={17} aria-hidden />
              )}
              <span>{getGhostSeverityLabel(ui, ghostSummary.severity)}</span>
            </div>

            <div
              ref={ghostPadRef}
              role="application"
              aria-label={ui.ghostPadAria}
              onPointerDown={(e) => logGhostEvent('down', e)}
              onPointerMove={(e) => logGhostEvent('move', e)}
              onPointerUp={onGhostPointerUp}
              onPointerCancel={onGhostPointerUp}
              style={{
                position: 'relative',
                touchAction: 'none',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                width: '100%',
                minHeight: isFullscreen ? '48vh' : '260px',
                borderRadius: '0.75rem',
                border: ghostArmed
                  ? '2px solid #0284c7'
                  : '1.5px dashed rgba(100, 116, 139, 0.4)',
                background: ghostArmed
                  ? 'rgba(2, 132, 199, 0.06)'
                  : 'rgba(15, 23, 42, 0.03)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1.25rem',
                textAlign: 'center',
                overflow: 'hidden',
              }}
            >
              <span style={{ maxWidth: '38ch', fontWeight: ghostArmed ? 600 : 400 }}>
                {ghostArmed
                  ? ui.ghostPadArmed
                  : ghostComplete
                    ? ui.ghostPadComplete
                    : ui.ghostPadIdle}
              </span>
            </div>

            {ghostEvents.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.ghostLogEmpty}
              </p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.ghostColTime}</th>
                      <th>{ui.ghostColKind}</th>
                      <th>{ui.ghostColPointer}</th>
                      <th>{ui.ghostColCoords}</th>
                      <th>{ui.ghostColDistance}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ghostEvents.slice(0, 20).map((ev) => (
                      <tr key={ev.id}>
                        <td style={tabularStyle}>
                          {formatNumber(lang, ev.elapsedSec, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                          {ui.unitSec}
                        </td>
                        <td>{getGhostKindLabel(ui, ev.kind)}</td>
                        <td>{getPointerTypeLabel(ui, ev.pointerType)}</td>
                        <td style={tabularStyle}>
                          {Math.round(ev.x)}, {Math.round(ev.y)}
                        </td>
                        <td style={tabularStyle}>
                          {formatNumber(lang, ev.moveDistancePx, { maximumFractionDigits: 1 })} {ui.unitPx}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* MODE 4: DRAWING SMOOTHNESS & REPORT RATE TRAIL */}
        {mode === 'trail' && (
          <div className="stack" style={{ gap: '0.75rem', flex: isFullscreen ? 1 : undefined }}>
            <div
              className="row"
              style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <p className="meta" style={{ margin: 0, display: 'flex', alignItems: 'flex-start', gap: '0.4rem', flex: 1 }}>
                <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                <span>{ui.trailHint}</span>
              </p>
              <button type="button" className="btn" onClick={clearTrail}>
                <IconRefresh size={16} aria-hidden />
                {ui.trailClearBtn}
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                gap: '0.55rem',
              }}
            >
              <div className="stat">
                <span className="meta">{ui.trailRateLabel}</span>
                <strong style={tabularStyle}>
                  {formatNumber(lang, trailStats.sampleRateHz, { maximumFractionDigits: 1 })} {ui.unitHz}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.trailAvgGapLabel}</span>
                <strong style={tabularStyle}>
                  {formatNumber(lang, trailStats.avgGapPx, { maximumFractionDigits: 1 })} {ui.unitPx}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.trailMaxGapLabel}</span>
                <strong style={tabularStyle}>
                  {formatNumber(lang, trailStats.maxGapPx, { maximumFractionDigits: 1 })} {ui.unitPx}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.trailJumpsLabel}</span>
                <strong style={tabularStyle}>
                  {formatNumber(lang, trailStats.gapJumps, { maximumFractionDigits: 0 })}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.trailSmoothnessLabel}</span>
                <strong style={tabularStyle}>
                  {formatNumber(lang, trailStats.smoothnessScore, { maximumFractionDigits: 0 })}/100
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.trailLengthLabel}</span>
                <strong style={tabularStyle}>
                  {formatNumber(lang, trailStats.totalLengthPx, { maximumFractionDigits: 1 })} {ui.unitPx}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.trailSamplesLabel}</span>
                <strong style={tabularStyle}>
                  {formatNumber(lang, trailStats.sampleCount, { maximumFractionDigits: 0 })}
                </strong>
              </div>
            </div>

            <div
              ref={trailContainerRef}
              style={{
                position: 'relative',
                width: '100%',
                minHeight: isFullscreen ? '58vh' : '360px',
                flex: isFullscreen ? 1 : undefined,
                borderRadius: '0.75rem',
                border: '1.5px solid rgba(100, 116, 139, 0.35)',
                background: 'rgba(255, 255, 255, 0.92)',
                overflow: 'hidden',
              }}
            >
              {trailStats.sampleCount === 0 && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '1.25rem',
                    textAlign: 'center',
                    pointerEvents: 'none',
                    opacity: 0.68,
                  }}
                >
                  <span>{ui.trailEmptyHint}</span>
                </div>
              )}
              <canvas
                ref={trailCanvasRef}
                aria-label={ui.trailCanvasAria}
                onPointerDown={onTrailPointerDown}
                onPointerMove={onTrailPointerMove}
                onPointerUp={onTrailPointerUp}
                onPointerCancel={onTrailPointerUp}
                style={{
                  touchAction: 'none',
                  display: 'block',
                  width: '100%',
                  height: isFullscreen ? '58vh' : '360px',
                  cursor: 'crosshair',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Diagnostic JSON Report Export */}
      <section className="panel stack" style={{ gap: '0.65rem' }}>
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div>
            <strong>{ui.reportTitle}</strong>
            <p className="meta" style={{ margin: '0.2rem 0 0' }}>
              {ui.reportSummaryHint}
            </p>
          </div>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <Copy text={reportJson} common={common} />
            <Download
              common={common}
              text={reportJson}
              name="touch-digitizer-report.json"
              type="application/json"
            />
            <button
              type="button"
              className="btn"
              onClick={() => setShowJson((prev) => !prev)}
            >
              {showJson ? ui.reportToggleHide : ui.reportToggleShow}
            </button>
          </div>
        </div>

        {showJson && (
          <pre
            dir="ltr"
            aria-label={ui.reportJsonAria}
            className="output"
            style={{
              margin: 0,
              maxHeight: '260px',
              overflow: 'auto',
              fontSize: '0.8rem',
              lineHeight: 1.45,
              direction: 'ltr',
              textAlign: 'left',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {reportJson}
          </pre>
        )}
      </section>
    </div>
  );
}
