import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconClock,
  IconDeviceDesktop,
  IconEye,
  IconMaximize,
  IconMinimize,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  FRAME_SKIP_SLOTS,
  MAX_ANALYSIS_FRAMES,
  MAX_HISTORY_FRAMES,
  SPEED_PRESETS,
  buildDiagnosticReport,
  buildIntervalHistogram,
  calculateStripPosition,
  calculateVsyncBarX,
  classifyFrameDelta,
  computeRefreshStats,
  type ContrastTheme,
  type DisplayMode,
  type HistogramBin,
  type RefreshStats,
  type StabilityGrade,
} from './refresh';

type TelemetrySnapshot = {
  stats: RefreshStats;
  recentDeltasMs: number[];
  histogram: HistogramBin[];
  isHidden: boolean;
  frameIndex: number;
};

type Palette = {
  bg: string;
  surface: string;
  grid: string;
  gridStrong: string;
  text: string;
  muted: string;
  blockPrimary: string;
  blockAccentA: string;
  blockAccentB: string;
  tileOff: string;
  tileBorder: string;
  tileActive: string;
  tileActiveText: string;
  vsyncBar: string;
  vsyncGlow: string;
};

function getPalette(theme: ContrastTheme): Palette {
  if (theme === 'gray') {
    return {
      bg: '#4b5563',
      surface: '#374151',
      grid: 'rgba(255, 255, 255, 0.14)',
      gridStrong: 'rgba(255, 255, 255, 0.34)',
      text: '#f9fafb',
      muted: '#d1d5db',
      blockPrimary: '#ffffff',
      blockAccentA: '#22d3ee',
      blockAccentB: '#111827',
      tileOff: '#2c3440',
      tileBorder: 'rgba(255, 255, 255, 0.25)',
      tileActive: '#fef08a',
      tileActiveText: '#0f172a',
      vsyncBar: '#ffffff',
      vsyncGlow: 'rgba(56, 189, 248, 0.45)',
    };
  }
  return {
    bg: '#090d16',
    surface: '#111827',
    grid: 'rgba(148, 163, 184, 0.16)',
    gridStrong: 'rgba(148, 163, 184, 0.35)',
    text: '#f8fafc',
    muted: '#94a3b8',
    blockPrimary: '#f8fafc',
    blockAccentA: '#38bdf8',
    blockAccentB: '#f59e0b',
    tileOff: '#172033',
    tileBorder: 'rgba(148, 163, 184, 0.28)',
    tileActive: '#ffffff',
    tileActiveText: '#090d16',
    vsyncBar: '#f8fafc',
    vsyncGlow: 'rgba(16, 185, 129, 0.45)',
  };
}

function gradeBadgeStyle(grade: StabilityGrade): { background: string; color: string; border: string } {
  switch (grade) {
    case 'A+':
    case 'A':
      return {
        background: 'rgba(16, 185, 129, 0.16)',
        color: '#059669',
        border: '1px solid rgba(16, 185, 129, 0.4)',
      };
    case 'B':
      return {
        background: 'rgba(14, 165, 233, 0.16)',
        color: '#0284c7',
        border: '1px solid rgba(14, 165, 233, 0.4)',
      };
    case 'C':
      return {
        background: 'rgba(245, 158, 11, 0.18)',
        color: '#b45309',
        border: '1px solid rgba(245, 158, 11, 0.45)',
      };
    case 'D':
      return {
        background: 'rgba(239, 68, 68, 0.14)',
        color: '#dc2626',
        border: '1px solid rgba(239, 68, 68, 0.4)',
      };
  }
}

function gradeDescription(ui: Record<string, string>, grade: StabilityGrade): string {
  switch (grade) {
    case 'A+':
      return ui.gradeDescAPlus;
    case 'A':
      return ui.gradeDescA;
    case 'B':
      return ui.gradeDescB;
    case 'C':
      return ui.gradeDescC;
    case 'D':
      return ui.gradeDescD;
  }
}

function formatFixed(lang: AppProps['lang'], value: number, digits: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function createEmptySnapshot(isHidden: boolean): TelemetrySnapshot {
  return {
    stats: computeRefreshStats([], { totalFrames: 0, throttledGaps: 0, isHidden }),
    recentDeltasMs: [],
    histogram: [],
    isHidden,
    frameIndex: 0,
  };
}

function getCanvasHeight(mode: DisplayMode): number {
  switch (mode) {
    case 'all':
      return 348;
    case 'motion':
      return 204;
    case 'frameskip':
      return 126;
    case 'vsync':
      return 120;
  }
}

function drawMotionTrack(
  ctx: CanvasRenderingContext2D,
  width: number,
  yTop: number,
  height: number,
  elapsedSec: number,
  speedPxPerSec: number,
  palette: Palette,
  rowLabels: readonly string[],
) {
  const rowCount = 3;
  const rowH = height / rowCount;
  const labelW = Math.min(58, Math.max(40, width * 0.11));
  const trackX = labelW;
  const trackW = Math.max(80, width - labelW - 10);
  const multipliers = [1, 0.5, 0.25];
  const blockW = Math.min(68, Math.max(36, trackW * 0.08));
  const spacing = Math.max(blockW + 44, trackW / 4);

  // Subtle vertical alignment reference lines across all 3 rows
  ctx.strokeStyle = palette.grid;
  ctx.lineWidth = 1;
  const refStep = Math.max(48, Math.round(trackW / 8));
  for (let gx = trackX; gx <= trackX + trackW; gx += refStep) {
    ctx.beginPath();
    ctx.moveTo(gx, yTop);
    ctx.lineTo(gx, yTop + height);
    ctx.stroke();
  }

  for (let r = 0; r < rowCount; r += 1) {
    const rowY = yTop + r * rowH;
    const midY = rowY + rowH / 2;

    if (r > 0) {
      ctx.strokeStyle = palette.gridStrong;
      ctx.beginPath();
      ctx.moveTo(0, rowY);
      ctx.lineTo(width, rowY);
      ctx.stroke();
    }

    // Row badge
    ctx.fillStyle = palette.surface;
    ctx.fillRect(0, rowY, labelW - 2, rowH - 1);
    ctx.fillStyle = palette.text;
    ctx.font = '600 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rowLabels[r], (labelW - 2) / 2, midY);

    // Clip track area
    ctx.save();
    ctx.beginPath();
    ctx.rect(trackX, rowY + 2, trackW, rowH - 4);
    ctx.clip();

    const rowSpeed = speedPxPerSec * multipliers[r];
    const patternSpan = spacing;
    const offset = ((elapsedSec * rowSpeed) % patternSpan + patternSpan) % patternSpan;
    const boxH = Math.max(22, rowH - 22);
    const boxY = rowY + (rowH - boxH) / 2;

    for (let x = trackX - patternSpan + offset; x < trackX + trackW + blockW; x += patternSpan) {
      // Pursuit block body (high contrast leading/trailing edges reveal ghosting & coronas)
      ctx.fillStyle = palette.blockPrimary;
      ctx.fillRect(x, boxY, blockW, boxH);

      // Left edge bar
      ctx.fillStyle = palette.blockAccentA;
      ctx.fillRect(x, boxY, 6, boxH);

      // Center vertical stripe (eye-tracking anchor)
      ctx.fillStyle = palette.blockAccentB;
      ctx.fillRect(x + blockW / 2 - 2, boxY + 2, 4, boxH - 4);

      // Trailing edge marker ticks
      ctx.fillStyle = palette.blockAccentA;
      ctx.fillRect(x + blockW - 4, boxY, 4, boxH);
    }

    // Keep track helper line visible even if paused
    const leadX = trackX + calculateStripPosition(elapsedSec, rowSpeed, trackW, blockW);
    ctx.strokeStyle = palette.blockAccentA;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(leadX + blockW / 2, rowY + 4);
    ctx.lineTo(leadX + blockW / 2, rowY + rowH - 4);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.restore();
  }
}

function drawFrameSkipTrack(
  ctx: CanvasRenderingContext2D,
  width: number,
  yTop: number,
  height: number,
  frameIndex: number,
  palette: Palette,
) {
  const padX = 12;
  const padY = 12;
  const cols = width < 480 ? 6 : FRAME_SKIP_SLOTS;
  const rows = Math.ceil(FRAME_SKIP_SLOTS / cols);
  const gap = 6;
  const availW = Math.max(80, width - padX * 2 - gap * (cols - 1));
  const availH = Math.max(36, height - padY * 2 - gap * (rows - 1));
  const tileW = availW / cols;
  const tileH = availH / rows;
  const activeSlot = ((frameIndex % FRAME_SKIP_SLOTS) + FRAME_SKIP_SLOTS) % FRAME_SKIP_SLOTS;

  for (let i = 0; i < FRAME_SKIP_SLOTS; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const tx = padX + col * (tileW + gap);
    const ty = yTop + padY + row * (tileH + gap);
    const isActive = i === activeSlot;

    ctx.fillStyle = isActive ? palette.tileActive : palette.tileOff;
    ctx.fillRect(tx, ty, tileW, tileH);

    ctx.strokeStyle = isActive ? palette.tileActive : palette.tileBorder;
    ctx.lineWidth = isActive ? 2 : 1;
    ctx.strokeRect(tx + 0.5, ty + 0.5, tileW - 1, tileH - 1);

    // Checkerboard corner marker inside active tile for easy photo readout
    if (isActive) {
      ctx.fillStyle = palette.tileActiveText;
      ctx.fillRect(tx + 4, ty + 4, 6, 6);
      ctx.fillRect(tx + tileW - 10, ty + tileH - 10, 6, 6);
    }

    ctx.fillStyle = isActive ? palette.tileActiveText : palette.muted;
    ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), tx + tileW / 2, ty + tileH / 2);
  }
}

function drawVsyncTrack(
  ctx: CanvasRenderingContext2D,
  width: number,
  yTop: number,
  height: number,
  elapsedSec: number,
  speedPxPerSec: number,
  palette: Palette,
) {
  const padX = 14;
  const barW = 14;
  const usableW = Math.max(40, width - padX * 2 - barW);
  const barX = padX + calculateVsyncBarX(elapsedSec, speedPxPerSec, usableW);

  // Subtle horizontal & vertical calibration ticks
  ctx.strokeStyle = palette.grid;
  ctx.lineWidth = 1;
  const step = Math.max(24, usableW / 12);
  for (let gx = padX; gx <= width - padX; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, yTop + 10);
    ctx.lineTo(gx, yTop + height - 10);
    ctx.stroke();
  }
  ctx.strokeStyle = palette.gridStrong;
  ctx.beginPath();
  ctx.moveTo(padX, yTop + height / 2);
  ctx.lineTo(width - padX, yTop + height / 2);
  ctx.stroke();

  // Soft trail halo
  ctx.fillStyle = palette.vsyncGlow;
  ctx.fillRect(barX - 8, yTop + 8, barW + 16, height - 16);

  // Crisp full-height bar for spotting tearing & micro-stutter
  ctx.fillStyle = palette.vsyncBar;
  ctx.fillRect(barX, yTop + 6, barW, height - 12);

  // Inner reference notch
  ctx.fillStyle = palette.blockAccentB;
  ctx.fillRect(barX + 5, yTop + height / 2 - 2, barW - 10, 4);
}

function FrameTimeChart({
  deltas,
  nominalIntervalMs,
  dropThresholdMs,
  ariaLabel,
  emptyHint,
  lang,
  unitMs,
}: {
  deltas: readonly number[];
  nominalIntervalMs: number;
  dropThresholdMs: number;
  ariaLabel: string;
  emptyHint: string;
  lang: AppProps['lang'];
  unitMs: string;
}) {
  if (deltas.length < 2) {
    return (
      <div className="panel" style={{ padding: '1.25rem', textAlign: 'center' }}>
        <p className="meta" style={{ margin: 0 }}>{emptyHint}</p>
      </div>
    );
  }

  const width = 720;
  const height = 190;
  const padL = 48;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxData = Math.max(...deltas);
  const maxY = Math.max(
    dropThresholdMs > 0 ? dropThresholdMs * 1.25 : 25,
    Math.min(maxData * 1.15, nominalIntervalMs > 0 ? nominalIntervalMs * 4 : 120),
  );
  const minY = 0;

  const toX = (idx: number): number => {
    if (deltas.length <= 1) return padL;
    return padL + (idx / (deltas.length - 1)) * plotW;
  };
  const toY = (val: number): number => {
    const clamped = Math.max(minY, Math.min(maxY, val));
    return padT + plotH - ((clamped - minY) / (maxY - minY)) * plotH;
  };

  const points = deltas.map((d, i) => `${toX(i).toFixed(1)},${toY(d).toFixed(1)}`).join(' ');
  const areaPoints = `${padL},${padT + plotH} ${points} ${toX(deltas.length - 1).toFixed(1)},${padT + plotH}`;

  const nominalY = nominalIntervalMs > 0 ? toY(nominalIntervalMs) : null;
  const thresholdY = dropThresholdMs > 0 ? toY(dropThresholdMs) : null;
  const yTicks = [0, maxY * 0.5, maxY];

  return (
    <div style={{ width: '100%', overflow: 'hidden' }}>
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <rect x={padL} y={padT} width={plotW} height={plotH} rx={4} fill="rgba(15, 23, 42, 0.06)" />

        {yTicks.map((tick, i) => {
          const y = toY(tick);
          return (
            <g key={i}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="currentColor"
                strokeOpacity={0.14}
                strokeWidth={1}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize={11}
                fill="currentColor"
                fillOpacity={0.68}
              >
                {`${formatFixed(lang, tick, 0)}`}
              </text>
            </g>
          );
        })}

        {nominalY !== null && (
          <line
            x1={padL}
            y1={nominalY}
            x2={width - padR}
            y2={nominalY}
            stroke="#10b981"
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
        )}

        {thresholdY !== null && (
          <line
            x1={padL}
            y1={thresholdY}
            x2={width - padR}
            y2={thresholdY}
            stroke="#ef4444"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
        )}

        <polygon points={areaPoints} fill="rgba(14, 165, 233, 0.14)" />
        <polyline
          points={points}
          fill="none"
          stroke="#0284c7"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {deltas.map((d, i) => {
          if (dropThresholdMs <= 0 || d <= dropThresholdMs) return null;
          return (
            <circle
              key={i}
              cx={toX(i)}
              cy={toY(d)}
              r={3.5}
              fill="#ef4444"
              stroke="#ffffff"
              strokeWidth={1}
            />
          );
        })}

        <text
          x={padL}
          y={height - 6}
          fontSize={11}
          fill="currentColor"
          fillOpacity={0.6}
        >
          {`#${1}`}
        </text>
        <text
          x={width - padR}
          y={height - 6}
          textAnchor="end"
          fontSize={11}
          fill="currentColor"
          fillOpacity={0.6}
        >
          {`#${deltas.length} (${unitMs})`}
        </text>
      </svg>
    </div>
  );
}

function HistogramChart({
  bins,
  ariaLabel,
  emptyHint,
}: {
  bins: readonly HistogramBin[];
  ariaLabel: string;
  emptyHint: string;
}) {
  if (bins.length === 0) {
    return (
      <div className="panel" style={{ padding: '1.25rem', textAlign: 'center' }}>
        <p className="meta" style={{ margin: 0 }}>{emptyHint}</p>
      </div>
    );
  }

  const width = 480;
  const height = 170;
  const padL = 16;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxCount = Math.max(1, ...bins.map((b) => b.count));
  const gap = 6;
  const barW = Math.max(12, (plotW - gap * (bins.length - 1)) / bins.length);

  return (
    <div style={{ width: '100%', overflow: 'hidden' }}>
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <line
          x1={padL}
          y1={padT + plotH}
          x2={width - padR}
          y2={padT + plotH}
          stroke="currentColor"
          strokeOpacity={0.2}
          strokeWidth={1}
        />
        {bins.map((bin, i) => {
          const x = padL + i * (barW + gap);
          const h = (bin.count / maxCount) * plotH;
          const y = padT + plotH - h;
          const fill = bin.isDrop ? '#ef4444' : bin.isNominal ? '#10b981' : '#0284c7';
          return (
            <g key={bin.label}>
              <rect x={x} y={y} width={barW} height={Math.max(2, h)} rx={3} fill={fill} fillOpacity={0.85} />
              {bin.count > 0 && (
                <text
                  x={x + barW / 2}
                  y={Math.max(12, y - 4)}
                  textAnchor="middle"
                  fontSize={10}
                  fill="currentColor"
                  fillOpacity={0.8}
                >
                  {String(bin.count)}
                </text>
              )}
              <text
                x={x + barW / 2}
                y={height - 14}
                textAnchor="middle"
                fontSize={9}
                fill="currentColor"
                fillOpacity={0.65}
              >
                {bin.label.split('–')[0]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [running, setRunning] = useState(true);
  const [mode, setMode] = useState<DisplayMode>('all');
  const [speed, setSpeed] = useState<number>(960);
  const [theme, setTheme] = useState<ContrastTheme>('dark');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);

  const [snapshot, setSnapshot] = useState<TelemetrySnapshot>(() => createEmptySnapshot(false));
  const [reportText, setReportText] = useState<string>('');

  const benchRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const deltasRef = useRef<number[]>([]);
  const totalFramesRef = useRef<number>(0);
  const throttledGapsRef = useRef<number>(0);
  const lastTimestampRef = useRef<number | null>(null);
  const elapsedSecRef = useRef<number>(0);
  const frameIndexRef = useRef<number>(0);
  const lastUiSyncRef = useRef<number>(0);
  const lastReportSyncRef = useRef<number>(0);
  const isHiddenRef = useRef<boolean>(false);

  const rowLabelsRef = useRef<readonly string[]>([
    ui.speedRowFull,
    ui.speedRowHalf,
    ui.speedRowQuarter,
  ]);
  rowLabelsRef.current = [ui.speedRowFull, ui.speedRowHalf, ui.speedRowQuarter];

  const buildSnapshot = useCallback((): TelemetrySnapshot => {
    const deltas = deltasRef.current;
    const stats = computeRefreshStats(deltas, {
      totalFrames: totalFramesRef.current,
      throttledGaps: throttledGapsRef.current,
      isHidden: isHiddenRef.current,
    });
    const recentDeltasMs = deltas.slice(-MAX_HISTORY_FRAMES);
    const histogram = buildIntervalHistogram(deltas, stats.nominalIntervalMs, 8);
    return {
      stats,
      recentDeltasMs,
      histogram,
      isHidden: isHiddenRef.current,
      frameIndex: frameIndexRef.current,
    };
  }, []);

  const updateReport = useCallback(
    (snap: TelemetrySnapshot) => {
      const report = buildDiagnosticReport(snap.stats, snap.recentDeltasMs, snap.histogram, {
        generatedAt: new Date().toISOString(),
        visibilityState: isHiddenRef.current ? 'hidden' : 'visible',
        speedPxPerSec: speed,
      });
      setReportText(JSON.stringify(report, null, 2));
    },
    [speed],
  );

  const drawCanvas = useCallback(
    (elapsedSec: number, frameIdx: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const parent = canvas.parentElement;
      const cssWidth = Math.max(240, Math.floor(parent?.clientWidth ?? 720));
      const cssHeight = getCanvasHeight(mode);
      const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;

      const targetW = Math.floor(cssWidth * dpr);
      const targetH = Math.floor(cssHeight * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      canvas.style.height = `${cssHeight}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      const palette = getPalette(theme);
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, cssWidth, cssHeight);

      if (mode === 'all') {
        drawMotionTrack(ctx, cssWidth, 0, 168, elapsedSec, speed, palette, rowLabelsRef.current);
        ctx.fillStyle = palette.gridStrong;
        ctx.fillRect(0, 168, cssWidth, 2);
        drawFrameSkipTrack(ctx, cssWidth, 170, 92, frameIdx, palette);
        ctx.fillStyle = palette.gridStrong;
        ctx.fillRect(0, 262, cssWidth, 2);
        drawVsyncTrack(ctx, cssWidth, 264, 84, elapsedSec, speed, palette);
      } else if (mode === 'motion') {
        drawMotionTrack(ctx, cssWidth, 0, cssHeight, elapsedSec, speed, palette, rowLabelsRef.current);
      } else if (mode === 'frameskip') {
        drawFrameSkipTrack(ctx, cssWidth, 0, cssHeight, frameIdx, palette);
      } else if (mode === 'vsync') {
        drawVsyncTrack(ctx, cssWidth, 0, cssHeight, elapsedSec, speed, palette);
      }

      ctx.restore();
    },
    [mode, speed, theme],
  );

  // Detect fullscreen capability & listen to visibility / fullscreen changes
  useEffect(() => {
    if (typeof document === 'undefined') return;
    isHiddenRef.current = document.visibilityState === 'hidden';
    setCanFullscreen(Boolean(document.fullscreenEnabled && benchRef.current?.requestFullscreen));

    const handleVisibility = () => {
      const hidden = document.visibilityState === 'hidden';
      isHiddenRef.current = hidden;
      lastTimestampRef.current = null;
      const snap = buildSnapshot();
      setSnapshot(snap);
    };

    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener('visibilitychange', handleVisibility);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [buildSnapshot]);

  // Draw immediately on mount and whenever layout/mode/speed/theme changes
  useEffect(() => {
    drawCanvas(elapsedSecRef.current, frameIndexRef.current);
  }, [drawCanvas]);

  // Re-render crisp canvas on container resize
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      drawCanvas(elapsedSecRef.current, frameIndexRef.current);
    };
    window.addEventListener('resize', handleResize);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && canvasRef.current?.parentElement) {
      observer = new ResizeObserver(handleResize);
      observer.observe(canvasRef.current.parentElement);
    }
    return () => {
      window.removeEventListener('resize', handleResize);
      observer?.disconnect();
    };
  }, [drawCanvas]);

  // Ensure initial report exists on first render
  useEffect(() => {
    if (!reportText) {
      updateReport(buildSnapshot());
    }
  }, [buildSnapshot, reportText, updateReport]);

  // High-precision requestAnimationFrame sampling loop
  useEffect(() => {
    if (!running || typeof window === 'undefined' || typeof requestAnimationFrame !== 'function') {
      return;
    }

    let rafId = 0;
    let active = true;
    lastTimestampRef.current = null;

    const tick = (now: number) => {
      if (!active) return;

      const safeNow = Number.isFinite(now) ? now : 0;
      const prev = lastTimestampRef.current;

      if (prev !== null) {
        const delta = safeNow - prev;
        const status = classifyFrameDelta(delta);

        if (status === 'accepted') {
          deltasRef.current.push(delta);
          if (deltasRef.current.length > MAX_ANALYSIS_FRAMES) {
            deltasRef.current.splice(0, deltasRef.current.length - MAX_ANALYSIS_FRAMES);
          }
          totalFramesRef.current += 1;
          elapsedSecRef.current += delta / 1000;
          frameIndexRef.current += 1;
        } else if (status === 'throttled_gap') {
          throttledGapsRef.current += 1;
          // Keep visual continuity bounded after a tab suspend
          elapsedSecRef.current += 0.016;
          frameIndexRef.current += 1;
        }
      }

      lastTimestampRef.current = safeNow;
      drawCanvas(elapsedSecRef.current, frameIndexRef.current);

      const shouldSyncEarly = totalFramesRef.current <= 5 && totalFramesRef.current > 0;
      if (shouldSyncEarly || safeNow - lastUiSyncRef.current >= 100) {
        lastUiSyncRef.current = safeNow;
        const snap = buildSnapshot();
        setSnapshot(snap);
        if (shouldSyncEarly || safeNow - lastReportSyncRef.current >= 1000) {
          lastReportSyncRef.current = safeNow;
          updateReport(snap);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
    };
  }, [buildSnapshot, drawCanvas, running, updateReport]);

  const handleToggleRun = () => {
    setRunning((prev) => {
      const next = !prev;
      if (!next) {
        const snap = buildSnapshot();
        setSnapshot(snap);
        updateReport(snap);
      }
      return next;
    });
  };

  const handleReset = () => {
    deltasRef.current = [];
    totalFramesRef.current = 0;
    throttledGapsRef.current = 0;
    lastTimestampRef.current = null;
    elapsedSecRef.current = 0;
    frameIndexRef.current = 0;
    lastUiSyncRef.current = 0;
    lastReportSyncRef.current = 0;
    const empty = createEmptySnapshot(isHiddenRef.current);
    setSnapshot(empty);
    updateReport(empty);
    drawCanvas(0, 0);
  };

  const handleToggleFullscreen = async () => {
    if (typeof document === 'undefined') return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (benchRef.current?.requestFullscreen) {
        await benchRef.current.requestFullscreen();
      }
    } catch {
      // Safe fallback if browser denies fullscreen in sandbox/iframe
    }
  };

  const handleManualSnapshot = () => {
    const snap = buildSnapshot();
    setSnapshot(snap);
    updateReport(snap);
  };

  const { stats, recentDeltasMs, histogram } = snapshot;
  const hasData = stats.windowFrames > 0;
  const badgeStyle = gradeBadgeStyle(stats.stabilityGrade);

  const modes: { id: DisplayMode; label: string }[] = useMemo(
    () => [
      { id: 'all', label: ui.modeAll },
      { id: 'motion', label: ui.modeMotion },
      { id: 'frameskip', label: ui.modeFrameSkip },
      { id: 'vsync', label: ui.modeVsync },
    ],
    [ui.modeAll, ui.modeFrameSkip, ui.modeMotion, ui.modeVsync],
  );

  const warningMessages = useMemo(() => {
    const list: string[] = [];
    if (snapshot.isHidden) list.push(ui.warningHidden);
    if (stats.throttledGaps > 0) list.push(ui.warningThrottled);
    if (hasData && stats.medianHz > 0 && stats.medianHz < 32) list.push(ui.warningLowRate);
    return list;
  }, [hasData, snapshot.isHidden, stats.medianHz, stats.throttledGaps, ui.warningHidden, ui.warningLowRate, ui.warningThrottled]);

  return (
    <div className="stack">
      {/* Control Toolbar */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn primary"
              onClick={handleToggleRun}
              aria-pressed={running}
            >
              {running ? <IconPlayerPause size={18} aria-hidden /> : <IconPlayerPlay size={18} aria-hidden />}
              {running ? common.pause : common.start}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRefresh size={18} aria-hidden />
              {common.reset}
            </button>
            {canFullscreen && (
              <button type="button" className="btn" onClick={handleToggleFullscreen}>
                {isFullscreen ? <IconMinimize size={18} aria-hidden /> : <IconMaximize size={18} aria-hidden />}
                {isFullscreen ? ui.fullscreenExit : ui.fullscreenEnter}
              </button>
            )}
          </div>

          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }} aria-live="polite">
            <IconActivity size={16} aria-hidden />
            {running ? (hasData ? ui.statusRunning : ui.statusWarming) : ui.statusPaused}
          </span>
        </div>

        {/* Mode, Speed, Theme selectors */}
        <div className="pair" style={{ gap: '0.85rem', alignItems: 'start' }}>
          <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconDeviceDesktop size={15} aria-hidden />
              {ui.modeHeading}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
              {modes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={mode === m.id ? 'btn primary' : 'btn'}
                  aria-pressed={mode === m.id}
                  onClick={() => setMode(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconAdjustments size={15} aria-hidden />
              {ui.speedHeading}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
              {SPEED_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={speed === preset ? 'btn primary' : 'btn'}
                  aria-pressed={speed === preset}
                  onClick={() => setSpeed(preset)}
                >
                  {`${preset} ${ui.unitPxSec}`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <IconEye size={15} aria-hidden />
            {ui.themeHeading}
          </span>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
            <button
              type="button"
              className={theme === 'dark' ? 'btn primary' : 'btn'}
              aria-pressed={theme === 'dark'}
              onClick={() => setTheme('dark')}
            >
              {ui.themeDark}
            </button>
            <button
              type="button"
              className={theme === 'gray' ? 'btn primary' : 'btn'}
              aria-pressed={theme === 'gray'}
              onClick={() => setTheme('gray')}
            >
              {ui.themeGray}
            </button>
          </div>
        </div>
      </section>

      {/* Throttling / Visibility Warning */}
      {warningMessages.length > 0 && (
        <div
          role="alert"
          className="panel"
          style={{
            borderColor: 'rgba(245, 158, 11, 0.55)',
            background: 'rgba(245, 158, 11, 0.1)',
          }}
        >
          <div className="stack" style={{ gap: '0.35rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAlertTriangle size={18} aria-hidden />
              {ui.warningTitle}
            </strong>
            {warningMessages.map((msg, idx) => (
              <p key={idx} className="meta" style={{ margin: 0 }}>{msg}</p>
            ))}
            <p className="meta" style={{ margin: 0 }}>{ui.warningHeadlessHint}</p>
          </div>
        </div>
      )}

      {/* Primary Telemetry Readout */}
      <section className="split" style={{ alignItems: 'stretch' }}>
        <div className="panel stack" style={{ justifyContent: 'space-between', gap: '0.75rem', minWidth: 0 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div className="stat">
              <span className="meta">{ui.nominalLabel}</span>
              <strong style={{ fontSize: '2.4rem', lineHeight: 1.05 }} dir="ltr">
                {hasData ? `${stats.nominalHz} ${ui.unitHz}` : ui.pendingValue}
              </strong>
            </div>

            <div
              style={{
                padding: '0.35rem 0.7rem',
                borderRadius: '999px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontWeight: 700,
                fontSize: '0.9rem',
                ...badgeStyle,
              }}
            >
              <IconSparkles size={15} aria-hidden />
              <span>{`${ui.gradeLabel}: ${stats.stabilityGrade}`}</span>
            </div>
          </div>

          <p className="meta" style={{ margin: 0 }}>{gradeDescription(ui, stats.stabilityGrade)}</p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
              gap: '0.6rem',
            }}
          >
            <div className="panel" style={{ padding: '0.55rem 0.7rem', minWidth: 0 }}>
              <span className="meta">{ui.trimmedMeanLabel}</span>
              <strong style={{ display: 'block', fontSize: '1.1rem' }} dir="ltr">
                {hasData ? `${formatFixed(lang, stats.trimmedMeanHz, 1)} ${ui.unitHz}` : ui.pendingValue}
              </strong>
            </div>
            <div className="panel" style={{ padding: '0.55rem 0.7rem', minWidth: 0 }}>
              <span className="meta">{ui.medianLabel}</span>
              <strong style={{ display: 'block', fontSize: '1.1rem' }} dir="ltr">
                {hasData ? `${formatFixed(lang, stats.medianHz, 1)} ${ui.unitHz}` : ui.pendingValue}
              </strong>
            </div>
            <div className="panel" style={{ padding: '0.55rem 0.7rem', minWidth: 0 }}>
              <span className="meta">{ui.instantLabel}</span>
              <strong style={{ display: 'block', fontSize: '1.1rem' }} dir="ltr">
                {hasData ? `${formatFixed(lang, stats.instantHz, 1)} ${ui.unitHz}` : ui.pendingValue}
              </strong>
            </div>
          </div>
        </div>

        <div
          className="panel"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(132px, 1fr))',
            gap: '0.65rem',
            alignContent: 'start',
            minWidth: 0,
          }}
        >
          <div className="stat">
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <IconClock size={14} aria-hidden />
              {ui.frameTimeLabel}
            </span>
            <strong dir="ltr">
              {hasData ? `${formatFixed(lang, stats.trimmedMeanDeltaMs, 2)} ${ui.unitMs}` : ui.pendingValue}
            </strong>
          </div>

          <div className="stat">
            <span className="meta">{ui.onePercentLowLabel}</span>
            <strong dir="ltr">
              {hasData ? `${formatFixed(lang, stats.onePercentLowFps, 1)} ${ui.unitFps}` : ui.pendingValue}
            </strong>
          </div>

          <div className="stat">
            <span className="meta">{ui.jitterLabel}</span>
            <strong dir="ltr">
              {hasData ? `${formatFixed(lang, stats.jitterMs, 2)} ${ui.unitMs}` : ui.pendingValue}
            </strong>
          </div>

          <div className="stat">
            <span className="meta">{ui.droppedLabel}</span>
            <strong dir="ltr" style={{ color: stats.droppedFrames > 0 ? '#dc2626' : undefined }}>
              {hasData ? `${stats.droppedFrames} (${formatPercent(lang, stats.dropRate)})` : '0 (0%)'}
            </strong>
          </div>

          <div className="stat">
            <span className="meta">{ui.framesSampledLabel}</span>
            <strong dir="ltr">{formatNumber(lang, stats.totalFrames)}</strong>
          </div>

          <div className="stat">
            <span className="meta">{ui.dropThresholdLabel}</span>
            <strong dir="ltr">
              {hasData ? `${formatFixed(lang, stats.dropThresholdMs, 2)} ${ui.unitMs}` : ui.pendingValue}
            </strong>
          </div>

          <div className="stat">
            <span className="meta">{ui.rangeLabel}</span>
            <strong dir="ltr" style={{ fontSize: '0.95rem' }}>
              {hasData
                ? `${formatFixed(lang, stats.minDeltaMs, 1)} / ${formatFixed(lang, stats.maxDeltaMs, 1)} ${ui.unitMs}`
                : ui.pendingValue}
            </strong>
          </div>
        </div>
      </section>

      {/* Motion Clarity & Ghosting Canvas Bench */}
      <section ref={benchRef} className="panel stack" style={{ gap: '0.65rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconEye size={18} aria-hidden />
            {ui.benchHeading}
          </strong>
          <span className="meta" dir="ltr">
            {`${ui.frameCounterPrefix}: #${formatNumber(lang, snapshot.frameIndex)} · ${speed} ${ui.unitPxSec}`}
          </span>
        </div>

        <div style={{ width: '100%', borderRadius: '8px', overflow: 'hidden', border: '1px solid rgba(148, 163, 184, 0.3)' }}>
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={ui.benchAriaLabel}
            style={{ width: '100%', display: 'block', height: `${getCanvasHeight(mode)}px` }}
          />
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '0.65rem',
          }}
        >
          {(mode === 'all' || mode === 'motion') && (
            <div className="stack" style={{ gap: '0.15rem' }}>
              <strong style={{ fontSize: '0.88rem' }}>{ui.trackMotionTitle}</strong>
              <p className="meta" style={{ margin: 0 }}>{ui.trackMotionHint}</p>
            </div>
          )}
          {(mode === 'all' || mode === 'frameskip') && (
            <div className="stack" style={{ gap: '0.15rem' }}>
              <strong style={{ fontSize: '0.88rem' }}>{ui.trackFrameSkipTitle}</strong>
              <p className="meta" style={{ margin: 0 }}>{ui.trackFrameSkipHint}</p>
            </div>
          )}
          {(mode === 'all' || mode === 'vsync') && (
            <div className="stack" style={{ gap: '0.15rem' }}>
              <strong style={{ fontSize: '0.88rem' }}>{ui.trackVsyncTitle}</strong>
              <p className="meta" style={{ margin: 0 }}>{ui.trackVsyncHint}</p>
            </div>
          )}
        </div>
      </section>

      {/* Telemetry Graph + Interval Histogram */}
      <section className="panel stack" style={{ gap: '0.75rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong>{ui.graphHeading}</strong>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.82rem' }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 10, height: 3, background: '#0284c7', display: 'inline-block' }} aria-hidden />
              {ui.legendFrameTime}
            </span>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 10, height: 2, background: '#10b981', display: 'inline-block' }} aria-hidden />
              {ui.legendNominal}
            </span>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 10, height: 2, background: '#ef4444', display: 'inline-block' }} aria-hidden />
              {ui.legendDropThreshold}
            </span>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#ef4444', display: 'inline-block' }} aria-hidden />
              {ui.legendDropped}
            </span>
          </div>
        </div>

        <FrameTimeChart
          deltas={recentDeltasMs}
          nominalIntervalMs={stats.nominalIntervalMs}
          dropThresholdMs={stats.dropThresholdMs}
          ariaLabel={ui.graphAriaLabel}
          emptyHint={ui.emptyChartHint}
          lang={lang}
          unitMs={ui.unitMs}
        />
      </section>

      <section className="split" style={{ alignItems: 'start' }}>
        <div className="panel stack" style={{ gap: '0.65rem', minWidth: 0 }}>
          <strong>{ui.histogramHeading}</strong>
          <HistogramChart
            bins={histogram}
            ariaLabel={ui.histogramAriaLabel}
            emptyHint={ui.emptyChartHint}
          />
        </div>

        <div className="panel stack" style={{ gap: '0.65rem', minWidth: 0 }}>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colBin}</th>
                  <th>{ui.colCount}</th>
                  <th>{ui.colShare}</th>
                  <th>{ui.colStatus}</th>
                </tr>
              </thead>
              <tbody>
                {histogram.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="meta">{ui.emptyChartHint}</td>
                  </tr>
                ) : (
                  histogram.map((bin) => (
                    <tr key={bin.label}>
                      <td dir="ltr">{bin.label}</td>
                      <td dir="ltr">{formatNumber(lang, bin.count)}</td>
                      <td dir="ltr">{formatPercent(lang, bin.fraction)}</td>
                      <td>
                        {bin.isDrop
                          ? ui.statusBinDrop
                          : bin.isNominal
                            ? ui.statusBinNominal
                            : ui.statusBinNormal}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Diagnostic JSON Report */}
      <section className="panel stack" style={{ gap: '0.65rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div className="stack" style={{ gap: '0.15rem' }}>
            <strong>{ui.reportHeading}</strong>
            <span className="meta">{ui.reportHint}</span>
          </div>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="button" className="btn" onClick={handleManualSnapshot}>
              <IconRefresh size={17} aria-hidden />
              {ui.snapshotReport}
            </button>
            <Copy text={reportText} common={common}>
              {ui.copyReport}
            </Copy>
            <Download
              common={common}
              text={reportText}
              name="screen-refresh-rate-report.json"
              type="application/json"
            />
          </div>
        </div>

        <pre
          dir="ltr"
          className="output"
          style={{
            margin: 0,
            maxHeight: '220px',
            overflow: 'auto',
            fontSize: '0.8rem',
            lineHeight: 1.45,
          }}
        >
          {reportText}
        </pre>
      </section>
    </div>
  );
}
