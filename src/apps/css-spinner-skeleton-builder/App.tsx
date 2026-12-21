import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconCheck,
  IconCode,
  IconEye,
  IconInfoCircle,
  IconMoon,
  IconPalette,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
  IconSparkles,
  IconSun,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BOUNDS,
  PALETTE_SWATCHES,
  SKELETON_IDS,
  SPINNER_IDS,
  createDefaultConfig,
  evaluateEasing,
  generateOutput,
  isValidHexColor,
  isValidPrefix,
  normalizeHex6,
  validateConfig,
  type CodeTab,
  type CssDialect,
  type EasingPresetId,
  type LoaderConfig,
  type PaletteSwatch,
  type SkeletonId,
  type SpinnerId,
} from './loader';

const SPINNER_LABEL_KEYS: Record<SpinnerId, string> = {
  'classic-ring': 'spinnerClassicRing',
  'dual-ring': 'spinnerDualRing',
  'orbit-dot': 'spinnerOrbitDot',
  'three-dot-bounce': 'spinnerThreeDotBounce',
  'pulse-ripple': 'spinnerPulseRipple',
  'bars-equalizer': 'spinnerBarsEqualizer',
  'dashed-arc': 'spinnerDashedArc',
  'square-flip': 'spinnerSquareFlip',
  'indeterminate-bar': 'spinnerIndeterminateBar',
  'clock-hand': 'spinnerClockHand',
};

const SKELETON_LABEL_KEYS: Record<SkeletonId, string> = {
  'product-card': 'skeletonProductCard',
  'profile-header': 'skeletonProfileHeader',
  'blog-article': 'skeletonBlogArticle',
  'feed-list': 'skeletonFeedList',
  'data-table': 'skeletonDataTable',
  'kpi-grid': 'skeletonKpiGrid',
};

const EASING_OPTIONS: readonly { id: EasingPresetId; key: string }[] = [
  { id: 'linear', key: 'easingLinear' },
  { id: 'ease', key: 'easingEase' },
  { id: 'ease-in-out', key: 'easingEaseInOut' },
  { id: 'cubic-smooth', key: 'easingCubicSmooth' },
];

const SWATCH_LABEL_KEYS: Record<PaletteSwatch['id'], string> = {
  ocean: 'swatchOcean',
  emerald: 'swatchEmerald',
  indigo: 'swatchIndigo',
  'slate-dark': 'swatchSlateDark',
};

const CODE_TAB_OPTIONS: readonly { id: CodeTab; key: string }[] = [
  { id: 'css', key: 'codeTabCss' },
  { id: 'html', key: 'codeTabHtml' },
  { id: 'combined', key: 'codeTabCombined' },
];

function formatBytes(lang: AppProps['lang'], bytes: number, unit: string): string {
  return `${formatNumber(lang, bytes, { maximumFractionDigits: 0 })} ${unit}`;
}

function formatGzip(lang: AppProps['lang'], bytes: number, prefix: string, unit: string): string {
  return `${prefix} ~${formatBytes(lang, bytes, unit)}`;
}

function badgeStyle(tone: 'neutral' | 'accent' | 'warn'): CSSProperties {
  if (tone === 'accent') {
    return {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      paddingBlock: 3,
      paddingInline: 9,
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 600,
      background: 'rgba(16, 185, 129, 0.14)',
      color: '#047857',
      border: '1px solid rgba(16, 185, 129, 0.4)',
    };
  }
  if (tone === 'warn') {
    return {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      paddingBlock: 3,
      paddingInline: 9,
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 600,
      background: 'rgba(245, 158, 11, 0.16)',
      color: '#92400e',
      border: '1px solid rgba(245, 158, 11, 0.45)',
    };
  }
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    paddingBlock: 3,
    paddingInline: 9,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 600,
    background: 'rgba(100, 116, 139, 0.14)',
    color: 'inherit',
    border: '1px solid rgba(100, 116, 139, 0.35)',
  };
}

function useAnimationPhase(speedSec: number, easing: EasingPresetId, active: boolean): number {
  const [phase, setPhase] = useState<number>(0);
  const startRef = useRef<number | null>(null);
  const lastRawRef = useRef<number>(0);

  useEffect(() => {
    if (!active) return;
    let rafId = 0;
    const durationMs = Math.max(400, speedSec * 1000);
    startRef.current = performance.now() - lastRawRef.current * durationMs;

    const tick = (now: number) => {
      if (startRef.current === null) startRef.current = now;
      const elapsed = now - startRef.current;
      const raw = ((elapsed % durationMs) + durationMs) % durationMs / durationMs;
      lastRawRef.current = raw;
      setPhase(raw);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [speedSec, easing, active]);

  return phase;
}

function SpinnerPreview({
  config,
  rawPhase,
  frozen,
  ariaAlt,
}: {
  config: LoaderConfig;
  rawPhase: number;
  frozen: boolean;
  ariaAlt: string;
}) {
  const size = config.size;
  const stroke = Math.max(1, Math.min(config.thickness, Math.floor(size / 2) - 1));
  const primary = normalizeHex6(config.primaryColor, '#2563eb');
  const track = normalizeHex6(config.trackColor, '#e2e8f0');
  const radius = Math.min(config.radius, Math.round(size / 2));
  const p = frozen ? 0 : evaluateEasing(config.easing, rawPhase);
  const half = size / 2;
  const r = Math.max(4, half - stroke / 2);

  switch (config.spinnerId) {
    case 'classic-ring': {
      const deg = frozen ? 35 : p * 360;
      const dashLen = 2 * Math.PI * r;
      const arc = frozen ? dashLen * 0.42 : dashLen * 0.28;
      return (
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={ariaAlt}
          style={{ display: 'block', opacity: frozen ? 0.85 : 1 }}
        >
          <circle cx={half} cy={half} r={r} fill="none" stroke={track} strokeWidth={stroke} />
          <circle
            cx={half}
            cy={half}
            r={r}
            fill="none"
            stroke={primary}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${arc} ${dashLen}`}
            transform={`rotate(${deg - 90} ${half} ${half})`}
          />
        </svg>
      );
    }

    case 'dual-ring': {
      const outerDeg = frozen ? 20 : p * 360;
      const innerDeg = frozen ? -20 : -evaluateEasing(config.easing, (rawPhase * 1.22) % 1) * 360;
      const rIn = Math.max(4, r * 0.62);
      const innerStroke = Math.max(1, stroke * 0.8);
      const cOut = 2 * Math.PI * r;
      const cIn = 2 * Math.PI * rIn;
      return (
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={ariaAlt}
          style={{ display: 'block', opacity: frozen ? 0.85 : 1 }}
        >
          <circle
            cx={half}
            cy={half}
            r={r}
            fill="none"
            stroke={primary}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${cOut * 0.25} ${cOut * 0.25}`}
            transform={`rotate(${outerDeg} ${half} ${half})`}
          />
          <circle
            cx={half}
            cy={half}
            r={rIn}
            fill="none"
            stroke={track}
            strokeWidth={innerStroke}
          />
          <circle
            cx={half}
            cy={half}
            r={rIn}
            fill="none"
            stroke={primary}
            strokeWidth={innerStroke}
            strokeLinecap="round"
            strokeDasharray={`${cIn * 0.26} ${cIn * 0.74}`}
            transform={`rotate(${innerDeg} ${half} ${half})`}
          />
        </svg>
      );
    }

    case 'orbit-dot': {
      const deg = frozen ? 45 : p * 360;
      const rad = ((deg - 90) * Math.PI) / 180;
      const dotR = Math.max(3, Math.min(9, stroke * 1.1));
      const pad = dotR + 2;
      const svgSize = size + pad * 2;
      const center = svgSize / 2;
      const cx = center + r * Math.cos(rad);
      const cy = center + r * Math.sin(rad);
      return (
        <svg
          width={svgSize}
          height={svgSize}
          viewBox={`0 0 ${svgSize} ${svgSize}`}
          role="img"
          aria-label={ariaAlt}
          style={{ display: 'block', opacity: frozen ? 0.9 : 1 }}
        >
          <circle cx={center} cy={center} r={r} fill="none" stroke={track} strokeWidth={stroke} />
          <circle cx={cx} cy={cy} r={dotR} fill={primary} />
        </svg>
      );
    }

    case 'three-dot-bounce': {
      const dot = Math.max(6, Math.round(size * 0.24));
      const gap = Math.max(4, Math.round(size * 0.14));
      const lift = Math.max(6, Math.round(size * 0.28));
      const offsets = [0, 0.16, 0.32];
      return (
        <div
          role="img"
          aria-label={ariaAlt}
          style={{ display: 'inline-flex', alignItems: 'center', gap, height: size }}
        >
          {offsets.map((delay, idx) => {
            const t = (rawPhase - delay + 1) % 1;
            const wave = frozen ? 0 : t < 0.8 ? Math.sin((t / 0.8) * Math.PI) : 0;
            const y = -wave * lift;
            const opacity = frozen ? 0.85 : 0.45 + wave * 0.55;
            return (
              <span
                key={idx}
                style={{
                  width: dot,
                  height: dot,
                  borderRadius: '50%',
                  background: primary,
                  opacity,
                  transform: `translateY(${y.toFixed(1)}px)`,
                }}
              />
            );
          })}
        </div>
      );
    }

    case 'pulse-ripple': {
      const rings = [0, 0.5];
      return (
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={ariaAlt}
          style={{ display: 'block' }}
        >
          {rings.map((delay, idx) => {
            const t = frozen ? 0.72 : evaluateEasing(config.easing, (rawPhase + delay) % 1);
            const ringR = Math.max(2, r * (frozen ? 0.72 : 0.18 + t * 0.82));
            const opacity = frozen ? (idx === 0 ? 0.7 : 0.35) : Math.max(0, 1 - t);
            return (
              <circle
                key={idx}
                cx={half}
                cy={half}
                r={ringR}
                fill="none"
                stroke={primary}
                strokeWidth={stroke}
                opacity={opacity}
              />
            );
          })}
        </svg>
      );
    }

    case 'bars-equalizer': {
      const barWidth = Math.max(3, Math.round(size * 0.11));
      const gap = Math.max(3, Math.round(size * 0.08));
      const barRadius = Math.min(radius, Math.ceil(barWidth / 2));
      const delays = [0, 0.12, 0.24, 0.36, 0.48];
      return (
        <div
          role="img"
          aria-label={ariaAlt}
          style={{ display: 'inline-flex', alignItems: 'center', gap, height: size }}
        >
          {delays.map((delay, idx) => {
            const t = (rawPhase + delay) % 1;
            const wave = frozen ? 0.5 : 0.5 - 0.5 * Math.cos(t * Math.PI * 2);
            const scaleY = frozen ? 0.65 : 0.28 + wave * 0.72;
            const opacity = frozen ? 0.85 : 0.55 + wave * 0.45;
            return (
              <span
                key={idx}
                style={{
                  width: barWidth,
                  height: size,
                  borderRadius: barRadius,
                  background: primary,
                  opacity,
                  transform: `scaleY(${scaleY.toFixed(2)})`,
                  transformOrigin: 'center',
                }}
              />
            );
          })}
        </div>
      );
    }

    case 'dashed-arc': {
      const deg = frozen ? 0 : p * 360;
      const circumference = 2 * Math.PI * r;
      const seg = circumference / 16;
      return (
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={ariaAlt}
          style={{ display: 'block', opacity: frozen ? 0.85 : 1 }}
        >
          <circle
            cx={half}
            cy={half}
            r={r}
            fill="none"
            stroke={primary}
            strokeWidth={stroke}
            strokeDasharray={`${seg} ${seg}`}
            transform={`rotate(${deg} ${half} ${half})`}
          />
        </svg>
      );
    }

    case 'square-flip': {
      let rx = 0;
      let ry = 0;
      if (!frozen) {
        if (p < 0.5) {
          rx = -180 * (p * 2);
        } else {
          rx = -180;
          ry = -180 * ((p - 0.5) * 2);
        }
      }
      return (
        <div
          role="img"
          aria-label={ariaAlt}
          style={{
            width: size,
            height: size,
            borderRadius: radius,
            background: primary,
            opacity: frozen ? 0.85 : 1,
            transform: `perspective(${size * 3}px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg)`,
          }}
        />
      );
    }

    case 'indeterminate-bar': {
      const barWidth = Math.max(120, Math.round(size * 3.5));
      const barHeight = Math.max(4, Math.min(18, config.thickness * 1.5));
      const startPct = frozen ? 15 : -45 + p * 145;
      const widthPct = frozen ? 70 : p < 0.5 ? 45 + p * 20 : 55 - (p - 0.5) * 50;
      return (
        <div
          role="img"
          aria-label={ariaAlt}
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: barWidth,
            height: barHeight,
            overflow: 'hidden',
            borderRadius: radius,
            background: track,
          }}
        >
          <span
            style={{
              position: 'absolute',
              insetBlock: 0,
              insetInlineStart: `${startPct.toFixed(1)}%`,
              width: `${widthPct.toFixed(1)}%`,
              borderRadius: radius,
              background: primary,
              opacity: frozen ? 0.8 : 1,
            }}
          />
        </div>
      );
    }

    case 'clock-hand': {
      const handW = Math.max(2, Math.min(6, Math.round(stroke * 0.75)));
      const minLen = Math.max(8, Math.round(size * 0.34));
      const hourLen = Math.max(6, Math.round(size * 0.22));
      const minDeg = frozen ? 40 : p * 360;
      const hourDeg = frozen ? 150 : ((rawPhase * 0.25) % 1) * 360;
      const mRad = ((minDeg - 90) * Math.PI) / 180;
      const hRad = ((hourDeg - 90) * Math.PI) / 180;
      return (
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={ariaAlt}
          style={{ display: 'block' }}
        >
          <circle cx={half} cy={half} r={r} fill="none" stroke={track} strokeWidth={stroke} />
          <line
            x1={half}
            y1={half}
            x2={half + hourLen * Math.cos(hRad)}
            y2={half + hourLen * Math.sin(hRad)}
            stroke={primary}
            strokeWidth={handW}
            strokeLinecap="round"
            opacity={0.65}
          />
          <line
            x1={half}
            y1={half}
            x2={half + minLen * Math.cos(mRad)}
            y2={half + minLen * Math.sin(mRad)}
            stroke={primary}
            strokeWidth={handW}
            strokeLinecap="round"
          />
          <circle cx={half} cy={half} r={Math.max(1.5, handW * 0.6)} fill={primary} />
        </svg>
      );
    }
  }
}

function SkeletonPreview({
  config,
  rawPhase,
  frozen,
  ariaAlt,
}: {
  config: LoaderConfig;
  rawPhase: number;
  frozen: boolean;
  ariaAlt: string;
}) {
  const track = normalizeHex6(config.trackColor, '#e2e8f0');
  const highlight = normalizeHex6(config.highlightColor, '#f8fafc');
  const surfaceBg = config.backdrop === 'dark' ? '#0f172a' : '#ffffff';
  const surfaceBorder = config.backdrop === 'dark' ? '#1e293b' : '#e2e8f0';
  const radius = config.radius;
  const p = frozen ? 0 : evaluateEasing(config.easing, rawPhase);
  const bgPos = `${(200 - p * 400).toFixed(1)}% 0`;

  const shimmerStyle = (extra: CSSProperties = {}): CSSProperties => ({
    display: 'block',
    borderRadius: radius,
    background: frozen ? track : `linear-gradient(90deg, ${track} 25%, ${highlight} 50%, ${track} 75%)`,
    backgroundSize: frozen ? undefined : '200% 100%',
    backgroundPosition: frozen ? undefined : bgPos,
    ...extra,
  });

  const containerStyle: CSSProperties = {
    width: '100%',
    maxWidth: 440,
    padding: 16,
    borderRadius: radius + 4,
    background: surfaceBg,
    border: `1px solid ${surfaceBorder}`,
    boxSizing: 'border-box',
  };

  return (
    <div role="img" aria-label={ariaAlt} style={containerStyle}>
      {config.skeletonId === 'product-card' && (
        <>
          <div style={shimmerStyle({ width: '100%', height: 140, marginBlockEnd: 14 })} />
          <div style={shimmerStyle({ width: 72, height: 22, borderRadius: 999, marginBlockEnd: 10 })} />
          <div style={shimmerStyle({ width: '68%', height: 18, marginBlockEnd: 10 })} />
          <div style={shimmerStyle({ width: '100%', height: 12 })} />
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBlockStart: 14,
            }}
          >
            <div style={shimmerStyle({ width: 84, height: 20 })} />
            <div style={shimmerStyle({ width: 108, height: 34 })} />
          </div>
        </>
      )}

      {config.skeletonId === 'profile-header' && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={shimmerStyle({ width: 64, height: 64, borderRadius: '50%', flexShrink: 0 })} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={shimmerStyle({ width: '68%', height: 18, marginBlockEnd: 10 })} />
              <div style={shimmerStyle({ width: '42%', height: 12 })} />
            </div>
          </div>
          <div style={shimmerStyle({ width: '100%', height: 12, marginBlockStart: 14 })} />
          <div style={{ display: 'flex', gap: 10, marginBlockStart: 14 }}>
            <div style={shimmerStyle({ width: 96, height: 32 })} />
            <div style={shimmerStyle({ width: 96, height: 32 })} />
          </div>
        </>
      )}

      {config.skeletonId === 'blog-article' && (
        <>
          <div style={shimmerStyle({ width: '100%', height: 126, marginBlockEnd: 14 })} />
          <div style={shimmerStyle({ width: '36%', height: 12, marginBlockEnd: 10 })} />
          <div style={shimmerStyle({ width: '100%', height: 18, marginBlockEnd: 12 })} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBlockEnd: 14 }}>
            <div style={shimmerStyle({ width: 32, height: 32, borderRadius: '50%', flexShrink: 0 })} />
            <div style={shimmerStyle({ width: '58%', height: 12 })} />
          </div>
          <div style={shimmerStyle({ width: '100%', height: 12, marginBlockEnd: 8 })} />
          <div style={shimmerStyle({ width: '100%', height: 12, marginBlockEnd: 8 })} />
          <div style={shimmerStyle({ width: '68%', height: 12 })} />
        </>
      )}

      {config.skeletonId === 'feed-list' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {[
            { top: '68%', bot: '100%' },
            { top: '42%', bot: '100%' },
            { top: '68%', bot: '48%' },
          ].map((row, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={shimmerStyle({ width: 40, height: 40, borderRadius: '50%', flexShrink: 0 })} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={shimmerStyle({ width: row.top, height: 12, marginBlockEnd: 8 })} />
                <div style={shimmerStyle({ width: row.bot, height: 12 })} />
              </div>
            </div>
          ))}
        </div>
      )}

      {config.skeletonId === 'data-table' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[0, 1, 2, 3, 4].map((rowIdx) => (
            <div
              key={rowIdx}
              style={{ display: 'grid', gridTemplateColumns: '2fr 1.2fr 1fr 0.8fr', gap: 10 }}
            >
              <div style={shimmerStyle({ height: rowIdx === 0 ? 14 : 12, opacity: rowIdx === 0 ? 0.9 : 1 })} />
              <div style={shimmerStyle({ height: rowIdx === 0 ? 14 : 12, opacity: rowIdx === 0 ? 0.9 : 1 })} />
              <div style={shimmerStyle({ height: rowIdx === 0 ? 14 : 12, opacity: rowIdx === 0 ? 0.9 : 1 })} />
              <div style={shimmerStyle({ height: rowIdx === 0 ? 14 : 12, opacity: rowIdx === 0 ? 0.9 : 1 })} />
            </div>
          ))}
        </div>
      )}

      {config.skeletonId === 'kpi-grid' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              style={{
                padding: 14,
                borderRadius: radius,
                border: `1px solid ${surfaceBorder}`,
              }}
            >
              <div style={shimmerStyle({ width: '48%', height: 12 })} />
              <div style={shimmerStyle({ width: '66%', height: 22, marginBlock: 8 })} />
              <div style={shimmerStyle({ width: '100%', height: 6, marginBlockStart: 8 })} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [config, setConfig] = useState<LoaderConfig>(() => createDefaultConfig(ui.defaultAriaLabel));
  const [prefixInput, setPrefixInput] = useState<string>('ui');
  const [primaryInput, setPrimaryInput] = useState<string>(config.primaryColor);
  const [trackInput, setTrackInput] = useState<string>(config.trackColor);
  const [highlightInput, setHighlightInput] = useState<string>(config.highlightColor);
  const [codeTab, setCodeTab] = useState<CodeTab>('css');

  const isFrozen = config.paused || config.simulateReducedMotion;
  const rawPhase = useAnimationPhase(config.speed, config.easing, !isFrozen);

  const output = useMemo(() => generateOutput(config), [config]);
  const errors = useMemo(() => validateConfig(config), [config]);

  const prefixValid = isValidPrefix(prefixInput);
  const primaryValid = isValidHexColor(primaryInput);
  const trackValid = isValidHexColor(trackInput);
  const highlightValid = isValidHexColor(highlightInput);
  const ariaValid = config.ariaLabel.trim().length > 0 && config.ariaLabel.length <= BOUNDS.ariaLabelMaxLen;

  const activeCode =
    codeTab === 'css' ? output.css : codeTab === 'html' ? output.html : output.combined;
  const slugName =
    config.mode === 'spinner' ? config.spinnerId : `skeleton-${config.skeletonId}`;
  const downloadName =
    codeTab === 'css'
      ? `${output.safePrefix}-${slugName}.css`
      : `${output.safePrefix}-${slugName}.html`;
  const downloadText = codeTab === 'css' ? output.css : codeTab === 'html' ? output.html : output.combined;
  const downloadMime = codeTab === 'css' ? 'text/css' : 'text/html';

  function updateConfig(patch: Partial<LoaderConfig>) {
    setConfig((prev) => ({ ...prev, ...patch }));
  }

  function applySwatch(swatch: PaletteSwatch) {
    setPrimaryInput(swatch.primaryColor);
    setTrackInput(swatch.trackColor);
    setHighlightInput(swatch.highlightColor);
    updateConfig({
      primaryColor: swatch.primaryColor,
      trackColor: swatch.trackColor,
      highlightColor: swatch.highlightColor,
      backdrop: swatch.backdrop,
    });
  }

  function handleHexInput(
    field: 'primaryColor' | 'trackColor' | 'highlightColor',
    raw: string,
    setText: (v: string) => void,
  ) {
    setText(raw);
    if (isValidHexColor(raw)) {
      updateConfig({ [field]: normalizeHex6(raw, config[field]) });
    }
  }

  function handleReset() {
    const fresh = createDefaultConfig(ui.defaultAriaLabel);
    setConfig(fresh);
    setPrefixInput(fresh.prefix);
    setPrimaryInput(fresh.primaryColor);
    setTrackInput(fresh.trackColor);
    setHighlightInput(fresh.highlightColor);
    setCodeTab('css');
  }

  const previewSurfaceStyle: CSSProperties = {
    display: 'grid',
    placeItems: 'center',
    minHeight: config.mode === 'skeleton' ? 280 : 210,
    padding: 24,
    borderRadius: 12,
    border: config.backdrop === 'dark' ? '1px solid #1e293b' : '1px solid #cbd5e1',
    background:
      config.backdrop === 'dark'
        ? 'radial-gradient(circle at top, #172033 0%, #0b1220 100%)'
        : 'radial-gradient(circle at top, #ffffff 0%, #f1f5f9 100%)',
    color: config.backdrop === 'dark' ? '#e2e8f0' : '#0f172a',
    overflow: 'hidden',
  };

  return (
    <div className="split">
      {/* Left Column: Controls */}
      <div className="stack">
        {/* Mode Switcher & Gallery */}
        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconSparkles size={18} aria-hidden />
              {ui.modeGroup}
            </strong>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetAll}
            </button>
          </div>

          <div className="pair">
            <button
              type="button"
              className={`btn${config.mode === 'spinner' ? ' primary' : ''}`}
              onClick={() => updateConfig({ mode: 'spinner' })}
            >
              {ui.modeSpinner}
            </button>
            <button
              type="button"
              className={`btn${config.mode === 'skeleton' ? ' primary' : ''}`}
              onClick={() => updateConfig({ mode: 'skeleton' })}
            >
              {ui.modeSkeleton}
            </button>
          </div>

          <div className="stack" style={{ gap: 8 }}>
            <span className="meta">{ui.galleryGroup}</span>
            {config.mode === 'spinner' ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(128px, 1fr))',
                  gap: 8,
                }}
              >
                {SPINNER_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={`btn${config.spinnerId === id ? ' primary' : ''}`}
                    style={{ justifyContent: 'flex-start', textAlign: 'start', fontSize: 13 }}
                    onClick={() => updateConfig({ spinnerId: id })}
                  >
                    {ui[SPINNER_LABEL_KEYS[id]]}
                  </button>
                ))}
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                  gap: 8,
                }}
              >
                {SKELETON_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={`btn${config.skeletonId === id ? ' primary' : ''}`}
                    style={{ justifyContent: 'flex-start', textAlign: 'start', fontSize: 13 }}
                    onClick={() => updateConfig({ skeletonId: id })}
                  >
                    {ui[SKELETON_LABEL_KEYS[id]]}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Motion & Geometry */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconAdjustments size={18} aria-hidden />
            {ui.controlsGroup}
          </strong>

          <div className="pair">
            {config.mode === 'spinner' && (
              <Range
                label={ui.sizeLabel}
                value={config.size}
                min={BOUNDS.size.min}
                max={BOUNDS.size.max}
                step={2}
                unit={` ${ui.pxUnit}`}
                onChange={(value) => updateConfig({ size: value })}
              />
            )}
            {config.mode === 'spinner' && (
              <Range
                label={ui.thicknessLabel}
                value={config.thickness}
                min={BOUNDS.thickness.min}
                max={BOUNDS.thickness.max}
                step={1}
                unit={` ${ui.pxUnit}`}
                onChange={(value) => updateConfig({ thickness: value })}
              />
            )}
            <Range
              label={ui.speedLabel}
              value={config.speed}
              min={BOUNDS.speed.min}
              max={BOUNDS.speed.max}
              step={0.1}
              unit={` ${ui.secUnit}`}
              onChange={(value) => updateConfig({ speed: Number(value.toFixed(1)) })}
            />
            <Range
              label={ui.radiusLabel}
              value={config.radius}
              min={BOUNDS.radius.min}
              max={BOUNDS.radius.max}
              step={1}
              unit={` ${ui.pxUnit}`}
              onChange={(value) => updateConfig({ radius: value })}
            />
          </div>

          <label className="stack" style={{ gap: 4 }}>
            <span className="meta">{ui.easingLabel}</span>
            <select
              value={config.easing}
              onChange={(e) => updateConfig({ easing: e.target.value as EasingPresetId })}
            >
              {EASING_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {ui[opt.key]}
                </option>
              ))}
            </select>
          </label>
        </section>

        {/* Palette & Surfaces */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconPalette size={18} aria-hidden />
            {ui.colorsGroup}
          </strong>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.quickPaletteLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {PALETTE_SWATCHES.map((swatch) => (
                <button
                  key={swatch.id}
                  type="button"
                  className="btn"
                  style={{ fontSize: 13 }}
                  onClick={() => applySwatch(swatch)}
                >
                  <span
                    aria-hidden
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: '50%',
                      background: swatch.primaryColor,
                      border: '1px solid rgba(0,0,0,0.2)',
                    }}
                  />
                  {ui[SWATCH_LABEL_KEYS[swatch.id]]}
                </button>
              ))}
            </div>
          </div>

          <div className="pair">
            <label className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.primaryColorLabel}</span>
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <input
                  type="color"
                  aria-label={ui.primaryColorLabel}
                  value={normalizeHex6(config.primaryColor, '#2563eb')}
                  onChange={(e) => handleHexInput('primaryColor', e.target.value, setPrimaryInput)}
                />
                <input
                  type="text"
                  dir="ltr"
                  value={primaryInput}
                  onChange={(e) => handleHexInput('primaryColor', e.target.value, setPrimaryInput)}
                />
              </div>
              {!primaryValid && (
                <span role="alert" className="meta" style={{ color: '#b91c1c' }}>
                  {ui.errorHexColor}
                </span>
              )}
            </label>

            <label className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.trackColorLabel}</span>
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <input
                  type="color"
                  aria-label={ui.trackColorLabel}
                  value={normalizeHex6(config.trackColor, '#e2e8f0')}
                  onChange={(e) => handleHexInput('trackColor', e.target.value, setTrackInput)}
                />
                <input
                  type="text"
                  dir="ltr"
                  value={trackInput}
                  onChange={(e) => handleHexInput('trackColor', e.target.value, setTrackInput)}
                />
              </div>
              {!trackValid && (
                <span role="alert" className="meta" style={{ color: '#b91c1c' }}>
                  {ui.errorHexColor}
                </span>
              )}
            </label>
          </div>

          {config.mode === 'skeleton' && (
            <label className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.highlightColorLabel}</span>
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <input
                  type="color"
                  aria-label={ui.highlightColorLabel}
                  value={normalizeHex6(config.highlightColor, '#f8fafc')}
                  onChange={(e) => handleHexInput('highlightColor', e.target.value, setHighlightInput)}
                />
                <input
                  type="text"
                  dir="ltr"
                  value={highlightInput}
                  onChange={(e) => handleHexInput('highlightColor', e.target.value, setHighlightInput)}
                />
              </div>
              {!highlightValid && (
                <span role="alert" className="meta" style={{ color: '#b91c1c' }}>
                  {ui.errorHexColor}
                </span>
              )}
            </label>
          )}
        </section>

        {/* Accessibility & Code Options */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconInfoCircle size={18} aria-hidden />
            {ui.a11yGroup}
          </strong>

          <div className="pair">
            <label className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.prefixLabel}</span>
              <input
                type="text"
                dir="ltr"
                value={prefixInput}
                placeholder={ui.prefixPlaceholder}
                maxLength={BOUNDS.prefixMaxLen}
                onChange={(e) => {
                  const val = e.target.value;
                  setPrefixInput(val);
                  if (isValidPrefix(val)) {
                    updateConfig({ prefix: val.trim() });
                  }
                }}
              />
              {(!prefixValid || errors.prefix) && (
                <span role="alert" className="meta" style={{ color: '#b91c1c' }}>
                  {ui.errorPrefix}
                </span>
              )}
            </label>

            <label className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.cssDialectLabel}</span>
              <select
                value={config.cssDialect}
                onChange={(e) => updateConfig({ cssDialect: e.target.value as CssDialect })}
              >
                <option value="plain">{ui.dialectPlain}</option>
                <option value="tailwind-v4">{ui.dialectTailwind}</option>
              </select>
            </label>
          </div>

          <label className="stack" style={{ gap: 4 }}>
            <span className="meta">{ui.ariaLabelInput}</span>
            <input
              type="text"
              value={config.ariaLabel}
              placeholder={ui.ariaLabelPlaceholder}
              maxLength={BOUNDS.ariaLabelMaxLen}
              onChange={(e) => updateConfig({ ariaLabel: e.target.value })}
            />
            {(!ariaValid || errors.ariaLabel) && (
              <span role="alert" className="meta" style={{ color: '#b91c1c' }}>
                {ui.errorAriaLabel}
              </span>
            )}
          </label>

          <label className="row" style={{ gap: 8, alignItems: 'center', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.respectReducedMotion}
              onChange={(e) => updateConfig({ respectReducedMotion: e.target.checked })}
            />
            <span>{ui.reducedMotionLabel}</span>
          </label>
        </section>
      </div>

      {/* Right Column: Live Preview & Export */}
      <div className="stack">
        {/* Live Interactive Preview */}
        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconEye size={18} aria-hidden />
              {ui.previewGroup}
            </strong>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <span style={badgeStyle('accent')}>
                <IconCheck size={13} aria-hidden />
                {ui.previewBadgeZeroJs}
              </span>
              <span style={badgeStyle('neutral')}>{ui.previewBadgeA11y}</span>
              {config.paused && <span style={badgeStyle('warn')}>{ui.previewBadgePaused}</span>}
              {config.simulateReducedMotion && (
                <span style={badgeStyle('warn')}>{ui.previewBadgeReduced}</span>
              )}
            </div>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn${config.backdrop === 'light' ? ' primary' : ''}`}
              aria-label={`${ui.backdropLabel}: ${ui.backdropLight}`}
              onClick={() => updateConfig({ backdrop: 'light' })}
            >
              <IconSun size={16} aria-hidden />
              {ui.backdropLight}
            </button>
            <button
              type="button"
              className={`btn${config.backdrop === 'dark' ? ' primary' : ''}`}
              aria-label={`${ui.backdropLabel}: ${ui.backdropDark}`}
              onClick={() => updateConfig({ backdrop: 'dark' })}
            >
              <IconMoon size={16} aria-hidden />
              {ui.backdropDark}
            </button>
            <button
              type="button"
              className={`btn${config.paused ? ' primary' : ''}`}
              onClick={() => updateConfig({ paused: !config.paused })}
            >
              {config.paused ? <IconPlayerPlay size={16} aria-hidden /> : <IconPlayerPause size={16} aria-hidden />}
              {config.paused ? ui.resumeLabel : ui.pauseLabel}
            </button>
            <label className="row" style={{ gap: 6, alignItems: 'center', cursor: 'pointer', fontSize: 13 }}>
              <input
                type="checkbox"
                checked={config.simulateReducedMotion}
                onChange={(e) => updateConfig({ simulateReducedMotion: e.target.checked })}
              />
              <span>{ui.simulateReducedLabel}</span>
            </label>
          </div>

          <div style={previewSurfaceStyle}>
            {config.mode === 'spinner' ? (
              <SpinnerPreview
                config={config}
                rawPhase={rawPhase}
                frozen={isFrozen}
                ariaAlt={config.ariaLabel.trim() || ui.svgPreviewAlt}
              />
            ) : (
              <SkeletonPreview
                config={config}
                rawPhase={rawPhase}
                frozen={isFrozen}
                ariaAlt={config.ariaLabel.trim() || ui.svgPreviewAlt}
              />
            )}
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {ui.previewCaption}
          </p>
        </section>

        {/* Export Panel */}
        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconCode size={18} aria-hidden />
              {ui.outputGroup}
            </strong>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy text={activeCode} common={common} />
              <Copy text={output.tsx} common={common}>
                {ui.copyTsxButton}
              </Copy>
              <Download common={common} text={downloadText} name={downloadName} type={downloadMime} />
            </div>
          </div>

          {/* 3 Clean Export Tabs */}
          <div className="actions" role="tablist" aria-label={ui.outputGroup}>
            {CODE_TAB_OPTIONS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={codeTab === tab.id}
                className={`btn${codeTab === tab.id ? ' primary' : ''}`}
                onClick={() => setCodeTab(tab.id)}
              >
                {ui[tab.key]}
              </button>
            ))}
          </div>

          {/* Byte & Gzip Stats */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: 10,
            }}
          >
            <div className="stat">
              <span className="meta">{ui.statCssSize}</span>
              <strong>{formatBytes(lang, output.cssSize.utf8Bytes, ui.bytesUnit)}</strong>
              <span className="meta">
                {formatGzip(lang, output.cssSize.gzipBytes, ui.statGzipPrefix, ui.bytesUnit)}
              </span>
            </div>
            <div className="stat">
              <span className="meta">{ui.statHtmlSize}</span>
              <strong>{formatBytes(lang, output.htmlSize.utf8Bytes, ui.bytesUnit)}</strong>
              <span className="meta">
                {formatGzip(lang, output.htmlSize.gzipBytes, ui.statGzipPrefix, ui.bytesUnit)}
              </span>
            </div>
            <div className="stat">
              <span className="meta">{ui.statCombinedSize}</span>
              <strong>{formatBytes(lang, output.combinedSize.utf8Bytes, ui.bytesUnit)}</strong>
              <span className="meta">
                {formatGzip(lang, output.combinedSize.gzipBytes, ui.statGzipPrefix, ui.bytesUnit)}
              </span>
            </div>
          </div>

          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              maxHeight: 380,
              overflow: 'auto',
              whiteSpace: 'pre',
              fontSize: 12.5,
              lineHeight: 1.5,
            }}
          >
            <code dir="ltr">{activeCode}</code>
          </pre>
        </section>
      </div>
    </div>
  );
}
