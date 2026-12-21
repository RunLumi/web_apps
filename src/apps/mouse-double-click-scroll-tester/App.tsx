import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  IconActivity,
  IconAlertTriangle,
  IconArrowDown,
  IconArrowUp,
  IconCheck,
  IconCircleCheck,
  IconClock,
  IconHandClick,
  IconInfoCircle,
  IconRestore,
  IconShieldCheck,
  IconSparkles,
  IconTable,
  IconWaveSine,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_THRESHOLD_MS,
  MAX_CLICK_EVENTS,
  MAX_SCROLL_EVENTS,
  MAX_THRESHOLD_MS,
  MIN_THRESHOLD_MS,
  MOUSE_BUTTON_IDS,
  buildDemoTrace,
  clampThresholdMs,
  classifyClicks,
  classifyScrollEvents,
  combineVerdicts,
  computeClickSummary,
  computeScrollSummary,
  exportEventsToCsv,
  formatRmaReport,
  normalizeButton,
  recordMouseDown,
  recordMouseUp,
  recordScrollEvent,
  scrollDeltaToPixels,
  type BounceKind,
  type ClassifiedClick,
  type ClassifiedScrollEvent,
  type ClickEvent,
  type DataSource,
  type DemoProfileId,
  type MouseButtonId,
  type ScrollDirection,
  type ScrollEvent,
  type VerdictTier,
} from './mouseTest';

type SourceOption = {
  id: DataSource;
  labelKey: string;
};

type LogTab = 'clicks' | 'scrolls';

const SOURCE_OPTIONS: readonly SourceOption[] = [
  { id: 'live', labelKey: 'sourceLive' },
  { id: 'healthy-switch', labelKey: 'demoHealthy' },
  { id: 'failing-omron', labelKey: 'demoFailing' },
  { id: 'glitchy-encoder', labelKey: 'demoEncoder' },
];

const GAP_CHART_W = 640;
const GAP_CHART_H = 230;
const SCROLL_CHART_W = 640;
const SCROLL_CHART_H = 210;
const RECENT_LOG_LIMIT = 24;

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

function getButtonLabel(ui: Record<string, string>, button: MouseButtonId): string {
  switch (button) {
    case 0:
      return ui.btnLeft;
    case 1:
      return ui.btnMiddle;
    case 2:
      return ui.btnRight;
    case 3:
      return ui.btnBack;
    case 4:
      return ui.btnForward;
  }
}

function getDirectionLabel(ui: Record<string, string>, dir: ScrollDirection): string {
  switch (dir) {
    case 'up':
      return ui.scrollDirectionUp;
    case 'down':
      return ui.scrollDirectionDown;
    case 'left':
      return ui.scrollDirectionLeft;
    case 'right':
      return ui.scrollDirectionRight;
  }
}

function getBounceLabel(ui: Record<string, string>, kind: BounceKind): string {
  switch (kind) {
    case 'press-bounce':
      return ui.bouncePress;
    case 'release-bounce':
      return ui.bounceRelease;
    case 'none':
      return ui.bounceNone;
  }
}

function getVerdictLabel(ui: Record<string, string>, tier: VerdictTier): string {
  switch (tier) {
    case 'idle':
      return ui.verdictIdle;
    case 'pass':
      return ui.verdictPass;
    case 'watch':
      return ui.verdictWatch;
    case 'failing':
      return ui.verdictFailing;
  }
}

function getVerdictColor(tier: VerdictTier): string {
  switch (tier) {
    case 'pass':
      return '#047857';
    case 'watch':
      return '#b45309';
    case 'failing':
      return '#be123c';
    case 'idle':
      return '#475569';
  }
}

function getSourceLabel(ui: Record<string, string>, source: DataSource): string {
  switch (source) {
    case 'live':
      return ui.sourceLive;
    case 'healthy-switch':
      return ui.demoHealthy;
    case 'failing-omron':
      return ui.demoFailing;
    case 'glitchy-encoder':
      return ui.demoEncoder;
  }
}

function isDemoSource(source: DataSource): source is DemoProfileId {
  return source !== 'live';
}

function VerdictBadge({
  tier,
  label,
}: {
  tier: VerdictTier;
  label: string;
}) {
  const color = getVerdictColor(tier);
  const bg =
    tier === 'pass'
      ? 'rgba(4, 120, 87, 0.12)'
      : tier === 'watch'
        ? 'rgba(180, 83, 9, 0.12)'
        : tier === 'failing'
          ? 'rgba(190, 18, 60, 0.14)'
          : 'rgba(100, 116, 139, 0.12)';
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.32rem',
        padding: '0.18rem 0.6rem',
        borderRadius: '999px',
        border: `1px solid ${color}`,
        background: bg,
        color,
        fontWeight: 600,
        fontSize: '0.84rem',
        whiteSpace: 'nowrap',
      }}
    >
      {tier === 'pass' ? (
        <IconCircleCheck size={15} aria-hidden />
      ) : tier === 'failing' ? (
        <IconX size={15} aria-hidden />
      ) : tier === 'watch' ? (
        <IconAlertTriangle size={15} aria-hidden />
      ) : (
        <IconClock size={15} aria-hidden />
      )}
      {label}
    </span>
  );
}

function ClickGapChart({
  lang,
  ui,
  clicks,
  thresholdMs,
}: {
  lang: AppProps['lang'];
  ui: Record<string, string>;
  clicks: readonly ClassifiedClick[];
  thresholdMs: number;
}) {
  const gapPoints = clicks.filter((c): c is ClassifiedClick & { gapMs: number } => c.gapMs !== null);
  const padL = 50;
  const padR = 18;
  const padT = 22;
  const padB = 34;
  const plotW = GAP_CHART_W - padL - padR;
  const plotH = GAP_CHART_H - padT - padB;

  const maxDataGap = gapPoints.reduce((acc, p) => Math.max(acc, p.gapMs), 0);
  const rawMax = Math.max(thresholdMs * 1.8, Math.min(320, Math.max(160, maxDataGap + 24)));
  const yMax = Math.ceil(rawMax / 40) * 40;

  const yForMs = (ms: number) => {
    const clamped = Math.min(yMax, Math.max(0, ms));
    return padT + plotH - (clamped / yMax) * plotH;
  };

  const thresholdY = yForMs(thresholdMs);
  const yTicks: number[] = [];
  const tickStep = yMax <= 200 ? 40 : yMax <= 280 ? 70 : 80;
  for (let v = 0; v <= yMax; v += tickStep) {
    yTicks.push(v);
  }
  if (yTicks[yTicks.length - 1] !== yMax) {
    yTicks.push(yMax);
  }

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          role="img"
          aria-label={ui.chartGapAria}
          viewBox={`0 0 ${GAP_CHART_W} ${GAP_CHART_H}`}
          style={{
            width: '100%',
            height: 'auto',
            display: 'block',
            borderRadius: '0.6rem',
            border: '1px solid rgba(100, 116, 139, 0.28)',
            background: 'rgba(15, 23, 42, 0.025)',
          }}
        >
          {/* Danger bounce band below active threshold */}
          <rect
            x={padL}
            y={thresholdY}
            width={plotW}
            height={Math.max(0, padT + plotH - thresholdY)}
            fill="rgba(190, 18, 60, 0.09)"
          />

          {/* Horizontal gridlines and Y labels */}
          {yTicks.map((tick) => {
            const y = yForMs(tick);
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={padL + plotW}
                  y2={y}
                  stroke="rgba(100, 116, 139, 0.22)"
                  strokeWidth={1}
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="currentColor"
                  opacity={0.72}
                  fontSize={11}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatNumber(lang, tick, 0)}
                </text>
              </g>
            );
          })}

          {/* Y axis unit label */}
          <text
            x={padL - 8}
            y={12}
            textAnchor="end"
            fill="currentColor"
            opacity={0.68}
            fontSize={10}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {ui.msUnit}
          </text>

          {/* Dashed threshold line */}
          <line
            x1={padL}
            y1={thresholdY}
            x2={padL + plotW}
            y2={thresholdY}
            stroke="#be123c"
            strokeWidth={1.75}
            strokeDasharray="6 4"
          />
          <rect
            x={padL + plotW - 102}
            y={Math.max(padT + 2, thresholdY - 19)}
            width={98}
            height={16}
            rx={4}
            fill="#be123c"
          />
          <text
            x={padL + plotW - 53}
            y={Math.max(padT + 13, thresholdY - 7)}
            textAnchor="middle"
            fill="#ffffff"
            fontSize={10}
            fontWeight={600}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {ui.chartGapThresholdPrefix}: {formatNumber(lang, thresholdMs, 0)} {ui.msUnit}
          </text>

          {/* Empty state */}
          {gapPoints.length === 0 ? (
            <text
              x={padL + plotW / 2}
              y={padT + plotH / 2}
              textAnchor="middle"
              fill="currentColor"
              opacity={0.65}
              fontSize={13}
            >
              {ui.chartGapEmpty}
            </text>
          ) : (
            gapPoints.map((pt, i) => {
              const step = gapPoints.length > 1 ? plotW / (gapPoints.length - 1) : 0;
              const x =
                gapPoints.length === 1
                  ? padL + plotW / 2
                  : padL + 8 + (i * (plotW - 16)) / Math.max(1, gapPoints.length - 1);
              const y = yForMs(pt.gapMs);
              const isClipped = pt.gapMs > yMax;
              const color =
                pt.bounceKind === 'press-bounce'
                  ? '#c2410c'
                  : pt.bounceKind === 'release-bounce'
                    ? '#be123c'
                    : '#047857';
              const showLabel =
                gapPoints.length <= 16 ||
                pt.isFault ||
                i === 0 ||
                i === gapPoints.length - 1 ||
                i % Math.ceil(gapPoints.length / 8) === 0;

              return (
                <g key={pt.index}>
                  <line
                    x1={x}
                    y1={padT + plotH}
                    x2={x}
                    y2={y}
                    stroke={color}
                    strokeWidth={pt.isFault ? 2.5 : 1.75}
                    opacity={pt.isFault ? 0.9 : 0.55}
                  />
                  {pt.bounceKind === 'press-bounce' ? (
                    <polygon
                      points={`${x},${y - 6.5} ${x + 6.5},${y} ${x},${y + 6.5} ${x - 6.5},${y}`}
                      fill={color}
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                  ) : (
                    <circle
                      cx={x}
                      cy={y}
                      r={pt.isFault ? 5.5 : 4.2}
                      fill={color}
                      stroke="#ffffff"
                      strokeWidth={1.4}
                    />
                  )}
                  {pt.isFault && (
                    <text
                      x={x}
                      y={Math.max(padT + 11, y - 9)}
                      textAnchor="middle"
                      fill={color}
                      fontSize={10}
                      fontWeight={700}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {formatNumber(lang, pt.gapMs, 0)}
                    </text>
                  )}
                  {showLabel && (
                    <text
                      x={x}
                      y={padT + plotH + 17}
                      textAnchor="middle"
                      fill="currentColor"
                      opacity={0.72}
                      fontSize={10}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      #{pt.index}
                    </text>
                  )}
                  {isClipped && step >= 0 && (
                    <text
                      x={x}
                      y={padT + 8}
                      textAnchor="middle"
                      fill={color}
                      fontSize={9}
                      fontWeight={700}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      ^
                    </text>
                  )}
                </g>
              );
            })
          )}

          {/* Baseline */}
          <line
            x1={padL}
            y1={padT + plotH}
            x2={padL + plotW}
            y2={padT + plotH}
            stroke="rgba(100, 116, 139, 0.55)"
            strokeWidth={1.2}
          />
        </svg>
      </div>

      <div
        className="row meta"
        style={{ flexWrap: 'wrap', gap: '0.85rem', fontSize: '0.8rem', justifyContent: 'flex-start' }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{ width: 10, height: 10, borderRadius: '999px', background: '#047857' }}
          />
          {ui.chartGapLegendHealthy}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{ width: 10, height: 10, borderRadius: '999px', background: '#be123c' }}
          />
          {ui.chartGapLegendRelease}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              width: 9,
              height: 9,
              background: '#c2410c',
              transform: 'rotate(45deg)',
              display: 'inline-block',
            }}
          />
          {ui.chartGapLegendPress}
        </span>
      </div>
    </div>
  );
}

function ScrollWaveformChart({
  lang,
  ui,
  scrolls,
}: {
  lang: AppProps['lang'];
  ui: Record<string, string>;
  scrolls: readonly ClassifiedScrollEvent[];
}) {
  const padL = 50;
  const padR = 18;
  const padT = 22;
  const padB = 30;
  const plotW = SCROLL_CHART_W - padL - padR;
  const plotH = SCROLL_CHART_H - padT - padB;
  const midY = padT + plotH / 2;
  const maxAmp = plotH * 0.42;

  const visible = scrolls.length > 60 ? scrolls.slice(scrolls.length - 60) : scrolls;
  const barGap = 2;
  const barW =
    visible.length > 0
      ? Math.max(4, Math.min(20, (plotW - barGap * Math.max(0, visible.length - 1)) / visible.length))
      : 10;

  const totalBarsW = visible.length * barW + Math.max(0, visible.length - 1) * barGap;
  const startX = padL + Math.max(0, (plotW - totalBarsW) / 2);

  const maxDelta = visible.reduce((acc, ev) => {
    const px = Math.abs(
      ev.direction === 'up' || ev.direction === 'down'
        ? scrollDeltaToPixels(ev.deltaY, ev.deltaMode)
        : scrollDeltaToPixels(ev.deltaX, ev.deltaMode),
    );
    return Math.max(acc, px);
  }, 100);

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          role="img"
          aria-label={ui.chartScrollAria}
          viewBox={`0 0 ${SCROLL_CHART_W} ${SCROLL_CHART_H}`}
          style={{
            width: '100%',
            height: 'auto',
            display: 'block',
            borderRadius: '0.6rem',
            border: '1px solid rgba(100, 116, 139, 0.28)',
            background: 'rgba(15, 23, 42, 0.025)',
          }}
        >
          {/* Side axis labels */}
          <text
            x={padL - 8}
            y={padT + 14}
            textAnchor="end"
            fill="#0f766e"
            fontSize={10}
            fontWeight={600}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {ui.scrollDirectionUp}
          </text>
          <text
            x={padL - 8}
            y={midY + 4}
            textAnchor="end"
            fill="currentColor"
            opacity={0.62}
            fontSize={10}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            0
          </text>
          <text
            x={padL - 8}
            y={padT + plotH - 6}
            textAnchor="end"
            fill="#047857"
            fontSize={10}
            fontWeight={600}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {ui.scrollDirectionDown}
          </text>

          {/* Subtle center zero baseline */}
          <line
            x1={padL}
            y1={midY}
            x2={padL + plotW}
            y2={midY}
            stroke="rgba(100, 116, 139, 0.55)"
            strokeWidth={1.2}
          />

          {/* Guide lines */}
          <line
            x1={padL}
            y1={midY - maxAmp}
            x2={padL + plotW}
            y2={midY - maxAmp}
            stroke="rgba(100, 116, 139, 0.16)"
            strokeWidth={1}
            strokeDasharray="4 4"
          />
          <line
            x1={padL}
            y1={midY + maxAmp}
            x2={padL + plotW}
            y2={midY + maxAmp}
            stroke="rgba(100, 116, 139, 0.16)"
            strokeWidth={1}
            strokeDasharray="4 4"
          />

          {visible.length === 0 ? (
            <text
              x={padL + plotW / 2}
              y={midY - 12}
              textAnchor="middle"
              fill="currentColor"
              opacity={0.65}
              fontSize={13}
            >
              {ui.chartScrollEmpty}
            </text>
          ) : (
            visible.map((ev, i) => {
              const x = startX + i * (barW + barGap);
              const px = Math.abs(
                ev.direction === 'up' || ev.direction === 'down'
                  ? scrollDeltaToPixels(ev.deltaY, ev.deltaMode)
                  : scrollDeltaToPixels(ev.deltaX, ev.deltaMode),
              );
              const ratio = Math.min(1, Math.max(0.32, px / Math.max(100, maxDelta)));
              const barH = Math.round(maxAmp * ratio);
              const goesUp = ev.direction === 'up' || ev.direction === 'left';
              const y = goesUp ? midY - barH : midY;
              const fill = ev.isGlitch
                ? '#be123c'
                : goesUp
                  ? '#0f766e'
                  : '#047857';
              const cx = x + barW / 2;

              const showIdx =
                visible.length <= 16 ||
                i === 0 ||
                i === visible.length - 1 ||
                i % Math.ceil(visible.length / 8) === 0;

              return (
                <g key={ev.index}>
                  {ev.isGlitch && (
                    <rect
                      x={x - 1.5}
                      y={padT}
                      width={barW + 3}
                      height={plotH}
                      fill="rgba(190, 18, 60, 0.11)"
                      rx={2}
                    />
                  )}
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={2.5}
                    fill={fill}
                  />
                  {ev.isGlitch && (
                    <polygon
                      points={`${cx},${(goesUp ? y - 8 : y + barH + 2) - 4} ${cx + 4.5},${goesUp ? y - 8 : y + barH + 2} ${cx},${(goesUp ? y - 8 : y + barH + 2) + 4} ${cx - 4.5},${goesUp ? y - 8 : y + barH + 2}`}
                      fill="#be123c"
                    />
                  )}
                  {showIdx && (
                    <text
                      x={cx}
                      y={padT + plotH + 17}
                      textAnchor="middle"
                      fill="currentColor"
                      opacity={0.7}
                      fontSize={10}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {formatNumber(lang, ev.index, 0)}
                    </text>
                  )}
                </g>
              );
            })
          )}
        </svg>
      </div>

      <div
        className="row meta"
        style={{ flexWrap: 'wrap', gap: '0.85rem', fontSize: '0.8rem', justifyContent: 'flex-start' }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{ width: 10, height: 10, borderRadius: '2px', background: '#0f766e' }}
          />
          {ui.chartScrollLegendUp}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{ width: 10, height: 10, borderRadius: '2px', background: '#047857' }}
          />
          {ui.chartScrollLegendDown}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{ width: 10, height: 10, borderRadius: '2px', background: '#be123c' }}
          />
          {ui.chartScrollLegendGlitch}
        </span>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const initialDemo = useMemo(() => buildDemoTrace('failing-omron'), []);

  const [source, setSource] = useState<DataSource>('failing-omron');
  const [thresholdMs, setThresholdMs] = useState<number>(DEFAULT_THRESHOLD_MS);
  const [clicks, setClicks] = useState<ClickEvent[]>(initialDemo.clicks);
  const [scrolls, setScrolls] = useState<ScrollEvent[]>(initialDemo.scrolls);
  const [activeButton, setActiveButton] = useState<MouseButtonId | null>(null);
  const [lastClickLabel, setLastClickLabel] = useState<string>('');
  const [lastScrollDir, setLastScrollDir] = useState<ScrollDirection | null>(null);
  const [logTab, setLogTab] = useState<LogTab>('clicks');

  const sourceRef = useRef<DataSource>('failing-omron');
  const clicksRef = useRef<ClickEvent[]>(initialDemo.clicks);
  const scrollsRef = useRef<ScrollEvent[]>(initialDemo.scrolls);
  const scrollPadRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    sourceRef.current = source;
  }, [source]);

  const handleSelectSource = useCallback((next: DataSource) => {
    if (next === 'live') {
      sourceRef.current = 'live';
      clicksRef.current = [];
      scrollsRef.current = [];
      setSource('live');
      setClicks([]);
      setScrolls([]);
      setActiveButton(null);
      setLastClickLabel('');
      setLastScrollDir(null);
      return;
    }
    const demo = buildDemoTrace(next);
    sourceRef.current = next;
    clicksRef.current = demo.clicks;
    scrollsRef.current = demo.scrolls;
    setSource(next);
    setClicks(demo.clicks);
    setScrolls(demo.scrolls);
    setActiveButton(null);
    setLastClickLabel('');
    setLastScrollDir(null);
    if (next === 'glitchy-encoder') {
      setLogTab('scrolls');
    } else {
      setLogTab('clicks');
    }
  }, []);

  const handleThresholdChange = useCallback((val: number) => {
    setThresholdMs(clampThresholdMs(val));
  }, []);

  const handlePadMouseDown = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      event.preventDefault();
      const btn = normalizeButton(event.button);
      if (btn === null) return;

      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      let baseClicks = clicksRef.current;

      if (sourceRef.current !== 'live') {
        sourceRef.current = 'live';
        baseClicks = [];
        scrollsRef.current = [];
        setSource('live');
        setScrolls([]);
        setLastScrollDir(null);
      }

      const nextClicks = recordMouseDown(baseClicks, btn, now, MAX_CLICK_EVENTS);
      clicksRef.current = nextClicks;
      setClicks(nextClicks);
      setActiveButton(btn);
      setLastClickLabel(getButtonLabel(ui, btn));
      setLogTab('clicks');
    },
    [ui],
  );

  const handlePadMouseUp = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    const btn = normalizeButton(event.button);
    if (btn === null) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const nextClicks = recordMouseUp(clicksRef.current, btn, now);
    clicksRef.current = nextClicks;
    setClicks(nextClicks);
    setActiveButton((prev) => (prev === btn ? null : prev));
  }, []);

  const handlePadAuxClick = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    event.preventDefault();
  }, []);

  const handlePadContextMenu = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    event.preventDefault();
  }, []);

  // Attach non-passive wheel listener so scrolling inside the pad never scrolls the page
  useEffect(() => {
    const pad = scrollPadRef.current;
    if (!pad) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      let baseScrolls = scrollsRef.current;

      if (sourceRef.current !== 'live') {
        sourceRef.current = 'live';
        baseScrolls = [];
        clicksRef.current = [];
        setSource('live');
        setClicks([]);
        setActiveButton(null);
        setLastClickLabel('');
      }

      const nextScrolls = recordScrollEvent(
        baseScrolls,
        event.deltaY,
        event.deltaX,
        event.deltaMode,
        now,
        MAX_SCROLL_EVENTS,
      );
      if (nextScrolls.length !== baseScrolls.length || nextScrolls.length > 0) {
        scrollsRef.current = nextScrolls;
        setScrolls(nextScrolls);
        const latest = nextScrolls[nextScrolls.length - 1];
        if (latest) {
          setLastScrollDir(latest.direction);
        }
        setLogTab('scrolls');
      }
    };

    pad.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      pad.removeEventListener('wheel', onWheel);
    };
  }, []);

  const classifiedClicks = useMemo(
    () => classifyClicks(clicks, thresholdMs),
    [clicks, thresholdMs],
  );
  const clickSummary = useMemo(
    () => computeClickSummary(classifiedClicks),
    [classifiedClicks],
  );
  const classifiedScrolls = useMemo(
    () => classifyScrollEvents(scrolls),
    [scrolls],
  );
  const scrollSummary = useMemo(
    () => computeScrollSummary(classifiedScrolls),
    [classifiedScrolls],
  );

  const overallVerdict = useMemo(
    () => combineVerdicts(clickSummary.verdict, scrollSummary.verdict),
    [clickSummary.verdict, scrollSummary.verdict],
  );

  const csvText = useMemo(
    () =>
      classifiedClicks.length > 0 || classifiedScrolls.length > 0
        ? exportEventsToCsv(classifiedClicks, classifiedScrolls)
        : '',
    [classifiedClicks, classifiedScrolls],
  );

  const reportText = useMemo(() => {
    if (classifiedClicks.length === 0 && classifiedScrolls.length === 0) return '';
    return formatRmaReport(clickSummary, scrollSummary, thresholdMs, {
      title: ui.reportTitle,
      sourceLabel: ui.reportSourceLabel,
      sourceValue: getSourceLabel(ui, source),
      thresholdLabel: ui.reportThresholdLabel,
      overallVerdictLabel: ui.overallVerdictLabel,
      overallVerdictValue: getVerdictLabel(ui, overallVerdict),
      clickSectionTitle: ui.reportClickSection,
      totalClicksLabel: ui.statTotalClicks,
      faultClicksLabel: ui.statFaultClicks,
      pressBounceLabel: ui.reportPressBounce,
      releaseBounceLabel: ui.reportReleaseBounce,
      faultRateLabel: ui.statFaultRate,
      minGapLabel: ui.statMinGap,
      avgGapLabel: ui.statAvgGap,
      avgHoldLabel: ui.statAvgHold,
      clickVerdictLabel: ui.statClickVerdict,
      clickVerdictValue: getVerdictLabel(ui, clickSummary.verdict),
      buttonNames: {
        0: ui.btnLeft,
        1: ui.btnMiddle,
        2: ui.btnRight,
        3: ui.btnBack,
        4: ui.btnForward,
      },
      scrollSectionTitle: ui.reportScrollSection,
      totalNotchesLabel: ui.statNotches,
      upDownLabel: ui.statUpDown,
      totalPixelsLabel: ui.statTotalPixels,
      glitchesLabel: ui.statReversals,
      glitchRateLabel: ui.statGlitchRate,
      scrollVerdictLabel: ui.statScrollVerdict,
      scrollVerdictValue: getVerdictLabel(ui, scrollSummary.verdict),
      msUnit: ui.msUnit,
      pxUnit: ui.pxUnit,
      reportClicksUnit: ui.reportClicksUnit,
      reportFaultsUnit: ui.reportFaultsUnit,
      reportMinShort: ui.reportMinShort,
    });
  }, [
    classifiedClicks.length,
    classifiedScrolls.length,
    clickSummary,
    overallVerdict,
    scrollSummary,
    source,
    thresholdMs,
    ui,
  ]);

  const recentClicks = useMemo(
    () => classifiedClicks.slice(-RECENT_LOG_LIMIT).reverse(),
    [classifiedClicks],
  );
  const recentScrolls = useMemo(
    () => classifiedScrolls.slice(-RECENT_LOG_LIMIT).reverse(),
    [classifiedScrolls],
  );

  const isDemo = isDemoSource(source);
  const alerts: { id: string; text: string; color: string }[] = [];
  if (clickSummary.verdict === 'failing') {
    alerts.push({ id: 'switch-fail', text: ui.alertSwitchFailing, color: '#be123c' });
  }
  if (scrollSummary.verdict === 'failing') {
    alerts.push({ id: 'encoder-fail', text: ui.alertEncoderFailing, color: '#be123c' });
  }
  if (thresholdMs < MIN_THRESHOLD_MS || thresholdMs > MAX_THRESHOLD_MS) {
    alerts.push({ id: 'threshold-bounds', text: ui.alertThresholdRange, color: '#b45309' });
  }

  return (
    <div className="stack" dir={dir}>
      {/* Controls & Threshold bar */}
      <section className="panel stack" style={{ gap: '0.9rem' }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.85rem',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
          }}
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

          <div className="stack" style={{ gap: '0.35rem', alignItems: 'flex-end' }}>
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.overallVerdictLabel}
            </span>
            <VerdictBadge tier={overallVerdict} label={getVerdictLabel(ui, overallVerdict)} />
          </div>
        </div>

        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '1rem',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
          }}
        >
          <div style={{ flex: '1 1 260px', maxWidth: '420px' }}>
            <Range
              label={ui.thresholdLabel}
              value={thresholdMs}
              min={MIN_THRESHOLD_MS}
              max={MAX_THRESHOLD_MS}
              step={1}
              unit={` ${ui.msUnit}`}
              onChange={handleThresholdChange}
            />
            <span className="meta" style={{ fontSize: '0.8rem', display: 'block', marginTop: '0.25rem' }}>
              {ui.thresholdHint}
            </span>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="button" className="btn" onClick={() => handleSelectSource('live')}>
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
        </div>

        {alerts.map((alert) => (
          <div
            key={alert.id}
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.55rem',
              padding: '0.65rem 0.85rem',
              borderRadius: '0.6rem',
              border: `1px solid ${alert.color}`,
              background:
                alert.color === '#be123c'
                  ? 'rgba(190, 18, 60, 0.09)'
                  : 'rgba(245, 158, 11, 0.1)',
              fontSize: '0.9rem',
            }}
          >
            <IconAlertTriangle
              size={18}
              aria-hidden
              style={{ flexShrink: 0, marginTop: '0.1rem', color: alert.color }}
            />
            <span>{alert.text}</span>
          </div>
        ))}
      </section>

      {/* Dual Interactive Hardware Test Pads */}
      <div className="split" style={{ alignItems: 'stretch' }}>
        {/* Left: 5-Button Double-Click Test Pad */}
        <section className="panel stack" style={{ gap: '0.75rem' }}>
          <div
            className="row"
            style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconHandClick size={18} aria-hidden />
              {ui.clickPadTitle}
            </strong>
            <span
              className="meta"
              style={{
                fontWeight: 600,
                padding: '0.15rem 0.6rem',
                borderRadius: '999px',
                border: `1px solid ${isDemo ? '#0f766e' : '#047857'}`,
                background: isDemo ? 'rgba(13, 148, 136, 0.11)' : 'rgba(4, 120, 87, 0.11)',
                fontSize: '0.78rem',
              }}
            >
              {isDemo ? ui.clickPadBadgeDemo : ui.clickPadBadgeLive}
            </span>
          </div>

          <p className="meta" style={{ margin: 0, fontSize: '0.86rem' }}>
            {ui.clickPadHint}
          </p>

          <div
            role="application"
            tabIndex={0}
            aria-label={ui.clickPadAria}
            onMouseDown={handlePadMouseDown}
            onMouseUp={handlePadMouseUp}
            onAuxClick={handlePadAuxClick}
            onContextMenu={handlePadContextMenu}
            style={{
              minHeight: '190px',
              borderRadius: '0.75rem',
              border: `2px dashed ${
                activeButton !== null
                  ? '#be123c'
                  : clickSummary.verdict === 'failing'
                    ? 'rgba(190, 18, 60, 0.55)'
                    : 'rgba(15, 118, 110, 0.5)'
              }`,
              background:
                activeButton !== null
                  ? 'rgba(190, 18, 60, 0.08)'
                  : 'rgba(15, 118, 110, 0.045)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.75rem',
              padding: '1.15rem',
              textAlign: 'center',
              cursor: 'pointer',
              userSelect: 'none',
            }}
          >
            {/* 5-button hardware indicator pills */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.45rem',
                justifyContent: 'center',
              }}
            >
              {MOUSE_BUTTON_IDS.map((btnId) => {
                const btnStat = clickSummary.byButton[btnId];
                const isDown = activeButton === btnId;
                const hasFault = btnStat.faultCount > 0;
                const border = isDown
                  ? '#0f172a'
                  : hasFault
                    ? '#be123c'
                    : btnStat.totalClicks > 0
                      ? '#047857'
                      : 'rgba(100, 116, 139, 0.45)';
                const bg = isDown
                  ? '#0f172a'
                  : hasFault
                    ? 'rgba(190, 18, 60, 0.14)'
                    : btnStat.totalClicks > 0
                      ? 'rgba(4, 120, 87, 0.11)'
                      : 'transparent';
                const fg = isDown ? '#ffffff' : 'inherit';

                return (
                  <span
                    key={btnId}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      padding: '0.28rem 0.65rem',
                      borderRadius: '0.5rem',
                      border: `1.5px solid ${border}`,
                      background: bg,
                      color: fg,
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {getButtonLabel(ui, btnId)}: {formatNumber(lang, btnStat.totalClicks, 0)}
                    {hasFault && (
                      <span style={{ color: isDown ? '#fecdd3' : '#be123c' }}>
                        ({formatNumber(lang, btnStat.faultCount, 0)})
                      </span>
                    )}
                  </span>
                );
              })}
            </div>

            <span className="meta" style={{ fontSize: '0.84rem', maxWidth: '34ch' }}>
              {isDemo ? ui.clickPadDemoPrompt : ui.clickPadActivePrompt}
            </span>

            {lastClickLabel && (
              <span
                className="meta"
                style={{
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {ui.clickPadLastLabel}: {lastClickLabel}
              </span>
            )}
          </div>

          {/* Click KPI grid */}
          <div className="pair" style={{ gap: '0.6rem' }}>
            <div className="stat">
              <span className="meta">{ui.statTotalClicks}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, clickSummary.totalClicks, 0)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statFaultClicks}</span>
              <strong
                style={{
                  fontVariantNumeric: 'tabular-nums',
                  color: clickSummary.faultCount > 0 ? '#be123c' : '#047857',
                }}
              >
                {formatNumber(lang, clickSummary.faultCount, 0)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statFaultRate}</span>
              <strong
                style={{
                  fontVariantNumeric: 'tabular-nums',
                  color: clickSummary.faultCount > 0 ? '#be123c' : 'inherit',
                }}
              >
                {formatPercent(lang, clickSummary.faultRate)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statMinGap}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {clickSummary.minGapMs !== null
                  ? `${formatNumber(lang, clickSummary.minGapMs, 1)} ${ui.msUnit}`
                  : ui.dashEmpty}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statAvgGap}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {clickSummary.avgGapMs !== null
                  ? `${formatNumber(lang, clickSummary.avgGapMs, 1)} ${ui.msUnit}`
                  : ui.dashEmpty}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statAvgHold}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {clickSummary.avgHoldMs !== null
                  ? `${formatNumber(lang, clickSummary.avgHoldMs, 1)} ${ui.msUnit}`
                  : ui.dashEmpty}
              </strong>
            </div>
          </div>
        </section>

        {/* Right: Scroll Wheel Encoder Test Pad */}
        <section className="panel stack" style={{ gap: '0.75rem' }}>
          <div
            className="row"
            style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconWaveSine size={18} aria-hidden />
              {ui.scrollPadTitle}
            </strong>
            <VerdictBadge
              tier={scrollSummary.verdict}
              label={getVerdictLabel(ui, scrollSummary.verdict)}
            />
          </div>

          <p className="meta" style={{ margin: 0, fontSize: '0.86rem' }}>
            {ui.scrollPadHint}
          </p>

          <div
            ref={scrollPadRef}
            role="application"
            tabIndex={0}
            aria-label={ui.scrollPadAria}
            style={{
              minHeight: '190px',
              borderRadius: '0.75rem',
              border: `2px dashed ${
                scrollSummary.verdict === 'failing'
                  ? 'rgba(190, 18, 60, 0.55)'
                  : 'rgba(15, 118, 110, 0.5)'
              }`,
              background:
                scrollSummary.verdict === 'failing'
                  ? 'rgba(190, 18, 60, 0.04)'
                  : 'rgba(15, 118, 110, 0.045)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.65rem',
              padding: '1.15rem',
              textAlign: 'center',
              cursor: 'ns-resize',
              userSelect: 'none',
              overscrollBehavior: 'contain',
            }}
          >
            <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  fontWeight: 700,
                  color: lastScrollDir === 'up' ? '#0f766e' : 'inherit',
                  opacity: lastScrollDir === 'up' ? 1 : 0.65,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <IconArrowUp size={24} aria-hidden />
                {formatNumber(lang, scrollSummary.upCount, 0)}
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  fontWeight: 700,
                  color: lastScrollDir === 'down' ? '#047857' : 'inherit',
                  opacity: lastScrollDir === 'down' ? 1 : 0.65,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <IconArrowDown size={24} aria-hidden />
                {formatNumber(lang, scrollSummary.downCount, 0)}
              </span>
            </div>

            <span className="meta" style={{ fontSize: '0.84rem', maxWidth: '34ch' }}>
              {isDemo ? ui.scrollPadDemoPrompt : ui.scrollPadActivePrompt}
            </span>

            {lastScrollDir && (
              <span className="meta" style={{ fontWeight: 600, fontSize: '0.82rem' }}>
                {ui.clickPadLastLabel}: {getDirectionLabel(ui, lastScrollDir)}
              </span>
            )}
          </div>

          {/* Scroll KPI grid */}
          <div className="pair" style={{ gap: '0.6rem' }}>
            <div className="stat">
              <span className="meta">{ui.statNotches}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, scrollSummary.totalNotches, 0)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statReversals}</span>
              <strong
                style={{
                  fontVariantNumeric: 'tabular-nums',
                  color: scrollSummary.glitchCount > 0 ? '#be123c' : '#047857',
                }}
              >
                {formatNumber(lang, scrollSummary.glitchCount, 0)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statGlitchRate}</span>
              <strong
                style={{
                  fontVariantNumeric: 'tabular-nums',
                  color: scrollSummary.glitchCount > 0 ? '#be123c' : 'inherit',
                }}
              >
                {formatPercent(lang, scrollSummary.glitchRate)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statUpDown}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, scrollSummary.upCount, 0)} {ui.slashSep}{' '}
                {formatNumber(lang, scrollSummary.downCount, 0)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statTotalPixels}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, scrollSummary.totalAbsPixels, 0)} {ui.pxUnit}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statScrollVerdict}</span>
              <strong style={{ color: getVerdictColor(scrollSummary.verdict) }}>
                {getVerdictLabel(ui, scrollSummary.verdict)}
              </strong>
            </div>
          </div>
        </section>
      </div>

      {/* Two Crisp SVG Diagnostic Visualizations */}
      <div className="split" style={{ alignItems: 'start' }}>
        <section className="panel stack" style={{ gap: '0.6rem' }}>
          <div className="stack" style={{ gap: '0.2rem' }}>
            <strong>{ui.chartGapTitle}</strong>
            <span className="meta" style={{ fontSize: '0.84rem' }}>
              {ui.chartGapSubtitle}
            </span>
          </div>
          <ClickGapChart
            lang={lang}
            ui={ui}
            clicks={classifiedClicks}
            thresholdMs={thresholdMs}
          />
        </section>

        <section className="panel stack" style={{ gap: '0.6rem' }}>
          <div className="stack" style={{ gap: '0.2rem' }}>
            <strong>{ui.chartScrollTitle}</strong>
            <span className="meta" style={{ fontSize: '0.84rem' }}>
              {ui.chartScrollSubtitle}
            </span>
          </div>
          <ScrollWaveformChart
            lang={lang}
            ui={ui}
            scrolls={classifiedScrolls}
          />
        </section>
      </div>

      {/* Per-Button Switch Breakdown Table */}
      <section className="panel stack" style={{ gap: '0.65rem' }}>
        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
          <IconTable size={18} aria-hidden />
          {ui.buttonTableTitle}
        </strong>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colButton}</th>
                <th>{ui.colClicks}</th>
                <th>{ui.colFaults}</th>
                <th>{ui.colBounceSplit}</th>
                <th>{ui.colFaultRate}</th>
                <th>{ui.colMinGap}</th>
                <th>{ui.colAvgHold}</th>
                <th>{ui.colVerdict}</th>
              </tr>
            </thead>
            <tbody>
              {clickSummary.byButton.map((row) => (
                <tr key={row.button}>
                  <td>
                    <strong>{getButtonLabel(ui, row.button)}</strong>
                  </td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, row.totalClicks, 0)}
                  </td>
                  <td
                    style={{
                      fontVariantNumeric: 'tabular-nums',
                      color: row.faultCount > 0 ? '#be123c' : 'inherit',
                      fontWeight: row.faultCount > 0 ? 700 : 400,
                    }}
                  >
                    {formatNumber(lang, row.faultCount, 0)}
                  </td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, row.pressBounceCount, 0)} {ui.slashSep}{' '}
                    {formatNumber(lang, row.releaseBounceCount, 0)}
                  </td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {row.totalClicks > 0 ? formatPercent(lang, row.faultRate) : ui.dashEmpty}
                  </td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {row.minGapMs !== null
                      ? `${formatNumber(lang, row.minGapMs, 1)} ${ui.msUnit}`
                      : ui.dashEmpty}
                  </td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {row.avgHoldMs !== null
                      ? `${formatNumber(lang, row.avgHoldMs, 1)} ${ui.msUnit}`
                      : ui.dashEmpty}
                  </td>
                  <td>
                    <VerdictBadge tier={row.verdict} label={getVerdictLabel(ui, row.verdict)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Tabbed Recent Event Log */}
      <section className="panel stack" style={{ gap: '0.65rem' }}>
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.6rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <strong>{ui.logTitle}</strong>
          <div className="actions" role="tablist" aria-label={ui.logTitle}>
            <button
              type="button"
              role="tab"
              aria-selected={logTab === 'clicks'}
              className={logTab === 'clicks' ? 'btn primary' : 'btn'}
              onClick={() => setLogTab('clicks')}
            >
              {ui.logTabClicks} ({formatNumber(lang, classifiedClicks.length, 0)})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={logTab === 'scrolls'}
              className={logTab === 'scrolls' ? 'btn primary' : 'btn'}
              onClick={() => setLogTab('scrolls')}
            >
              {ui.logTabScrolls} ({formatNumber(lang, classifiedScrolls.length, 0)})
            </button>
          </div>
        </div>

        <div className="table-scroll">
          {logTab === 'clicks' ? (
            recentClicks.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.logEmptyClicks}
              </p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>{ui.colIndex}</th>
                    <th>{ui.colDetail}</th>
                    <th>{ui.colHoldDelta}</th>
                    <th>{ui.colGapInterval}</th>
                    <th>{ui.colClassification}</th>
                  </tr>
                </thead>
                <tbody>
                  {recentClicks.map((ev) => (
                    <tr key={ev.index}>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>#{ev.index}</td>
                      <td>{getButtonLabel(ui, ev.button)}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {ev.holdMs !== null
                          ? `${formatNumber(lang, ev.holdMs, 1)} ${ui.msUnit}`
                          : ui.dashEmpty}
                      </td>
                      <td
                        style={{
                          fontVariantNumeric: 'tabular-nums',
                          color: ev.isFault ? '#be123c' : 'inherit',
                          fontWeight: ev.isFault ? 700 : 400,
                        }}
                      >
                        {ev.gapMs !== null
                          ? `${formatNumber(lang, ev.gapMs, 1)} ${ui.msUnit}`
                          : ui.dashEmpty}
                      </td>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.28rem',
                            color:
                              ev.bounceKind === 'press-bounce'
                                ? '#c2410c'
                                : ev.bounceKind === 'release-bounce'
                                  ? '#be123c'
                                  : '#047857',
                            fontWeight: ev.isFault ? 700 : 500,
                          }}
                        >
                          {ev.isFault ? (
                            <IconAlertTriangle size={14} aria-hidden />
                          ) : (
                            <IconCheck size={14} aria-hidden />
                          )}
                          {getBounceLabel(ui, ev.bounceKind)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : recentScrolls.length === 0 ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.logEmptyScrolls}
            </p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>{ui.colIndex}</th>
                  <th>{ui.colDetail}</th>
                  <th>{ui.colHoldDelta}</th>
                  <th>{ui.colGapInterval}</th>
                  <th>{ui.colClassification}</th>
                </tr>
              </thead>
              <tbody>
                {recentScrolls.map((ev) => {
                  const px =
                    ev.direction === 'up' || ev.direction === 'down'
                      ? scrollDeltaToPixels(ev.deltaY, ev.deltaMode)
                      : scrollDeltaToPixels(ev.deltaX, ev.deltaMode);
                  return (
                    <tr key={ev.index}>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>#{ev.index}</td>
                      <td>{getDirectionLabel(ui, ev.direction)}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, Math.abs(px), 0)} {ui.pxUnit}
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {ev.intervalMs !== null
                          ? `${formatNumber(lang, ev.intervalMs, 1)} ${ui.msUnit}`
                          : ui.dashEmpty}
                      </td>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.28rem',
                            color: ev.isGlitch ? '#be123c' : '#047857',
                            fontWeight: ev.isGlitch ? 700 : 500,
                          }}
                        >
                          {ev.isGlitch ? (
                            <IconAlertTriangle size={14} aria-hidden />
                          ) : (
                            <IconCheck size={14} aria-hidden />
                          )}
                          {ev.isGlitch && ev.expectedDirection
                            ? `${ui.scrollGlitchPrefix} ${getDirectionLabel(ui, ev.expectedDirection)}`
                            : ui.scrollNormalLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Hardware tips & privacy notice */}
      <section className="panel stack" style={{ gap: '0.5rem' }}>
        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
          <IconShieldCheck size={18} aria-hidden />
          {ui.privacyTitle}
        </strong>
        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyBody1}
        </p>
        <p className="meta" style={{ margin: 0, display: 'inline-flex', alignItems: 'flex-start', gap: '0.4rem' }}>
          <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
          <span>{ui.privacyBody2}</span>
        </p>
        <p className="meta" style={{ margin: 0, fontSize: '0.82rem' }}>
          {ui.alertBrowserSideButtons}
        </p>
      </section>
    </div>
  );
}
