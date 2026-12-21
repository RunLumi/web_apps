import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconDeviceDesktop,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  CIRCULARITY_SECTORS,
  DEFAULT_DEADZONE_PERCENT,
  MAX_DEADZONE_PERCENT,
  MAX_POLL_TIMESTAMPS,
  MAX_REST_SAMPLES,
  MAX_TRAIL_POINTS,
  MIN_DEADZONE_PERCENT,
  STANDARD_BUTTON_COUNT,
  analyzePollingRate,
  analyzeRestDrift,
  buildDemoStickData,
  buildDiagnosticReport,
  clampAxis,
  clampDeadzonePercent,
  computeCircularityMetrics,
  computeStickOutput,
  createEmptyCircularityState,
  detectControllerSkin,
  getAllButtonLegends,
  recordCircularitySample,
  serializeDiagnosticReport,
  simulateGamepadFrame,
  type CircularityGrade,
  type CircularityState,
  type ControllerSkin,
  type DeadzoneMode,
  type DriftGrade,
  type SimulatorScenario,
  type StickSide,
  type TelemetrySource,
  type Vec2,
} from './gamepad';

type ConnectedPadInfo = {
  index: number;
  id: string;
  hasVibration: boolean;
};

type VibrationActuatorLike = {
  playEffect?: (
    type: string,
    params: {
      startDelay: number;
      duration: number;
      weakMagnitude: number;
      strongMagnitude: number;
    },
  ) => Promise<unknown>;
};

type GamepadWithVibration = Gamepad & {
  vibrationActuator?: VibrationActuatorLike;
};

const SKINS: readonly ControllerSkin[] = ['xbox', 'playstation', 'switch', 'generic'];
const SCENARIOS: readonly SimulatorScenario[] = [
  'healthy',
  'mild_drift',
  'severe_drift',
  'circularity_sweep',
];
const DEADZONE_MODES: readonly DeadzoneMode[] = ['radial', 'axial'];

const SVG_SIZE = 280;
const SVG_CENTER = SVG_SIZE / 2;
const SVG_UNIT_RADIUS = 104;

function formatNumber(lang: AppProps['lang'], value: number, decimals = 2): string {
  try {
    return new Intl.NumberFormat(lang, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value);
  } catch {
    return value.toFixed(decimals);
  }
}

function formatSigned(lang: AppProps['lang'], value: number, decimals = 3): string {
  const safe = Object.is(value, -0) ? 0 : value;
  const formatted = formatNumber(lang, Math.abs(safe), decimals);
  if (safe > 0) return `+${formatted}`;
  if (safe < 0) return `−${formatted}`;
  return formatted;
}

function formatPercent(lang: AppProps['lang'], fraction: number): string {
  const safe = Number.isFinite(fraction) ? Math.min(2, Math.max(0, fraction)) : 0;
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

function driftColor(grade: DriftGrade): string {
  switch (grade) {
    case 'clean':
      return '#047857';
    case 'mild':
      return '#b45309';
    case 'moderate':
      return '#c2410c';
    case 'severe':
      return '#be123c';
  }
}

function circularityColor(grade: CircularityGrade | 'empty'): string {
  switch (grade) {
    case 'excellent':
      return '#10b981';
    case 'acceptable':
      return '#f59e0b';
    case 'poor':
      return '#ef4444';
    case 'empty':
      return '#64748b';
  }
}

function getSkinLabel(ui: Record<string, string>, skin: ControllerSkin): string {
  switch (skin) {
    case 'xbox':
      return ui.skinXbox;
    case 'playstation':
      return ui.skinPlayStation;
    case 'switch':
      return ui.skinSwitch;
    case 'generic':
      return ui.skinGeneric;
  }
}

function getScenarioLabel(ui: Record<string, string>, scenario: SimulatorScenario): string {
  switch (scenario) {
    case 'healthy':
      return ui.scenarioHealthy;
    case 'mild_drift':
      return ui.scenarioMild;
    case 'severe_drift':
      return ui.scenarioSevere;
    case 'circularity_sweep':
      return ui.scenarioSweep;
  }
}

function getDriftLabel(ui: Record<string, string>, grade: DriftGrade): string {
  switch (grade) {
    case 'clean':
      return ui.gradeClean;
    case 'mild':
      return ui.gradeMild;
    case 'moderate':
      return ui.gradeModerate;
    case 'severe':
      return ui.gradeSevere;
  }
}

function getCircLabel(ui: Record<string, string>, grade: CircularityGrade | 'empty'): string {
  switch (grade) {
    case 'excellent':
      return ui.circExcellent;
    case 'acceptable':
      return ui.circAcceptable;
    case 'poor':
      return ui.circPoor;
    case 'empty':
      return ui.circEmpty;
  }
}

function StickGauge({
  side,
  lang,
  ui,
  raw,
  output,
  drift,
  circularity,
  trail,
  deadzonePercent,
  deadzoneMode,
  isSampling,
  interactive,
  onSteer,
  onStartSample,
  onClear,
}: {
  side: StickSide;
  lang: AppProps['lang'];
  ui: Record<string, string>;
  raw: Vec2;
  output: ReturnType<typeof computeStickOutput>;
  drift: ReturnType<typeof analyzeRestDrift>;
  circularity: ReturnType<typeof computeCircularityMetrics>;
  trail: readonly Vec2[];
  deadzonePercent: number;
  deadzoneMode: DeadzoneMode;
  isSampling: boolean;
  interactive: boolean;
  onSteer: (side: StickSide, pos: Vec2) => void;
  onStartSample: (side: StickSide) => void;
  onClear: (side: StickSide) => void;
}) {
  const draggingRef = useRef(false);

  const updateFromPointer = useCallback(
    (e: ReactPointerEvent<SVGSVGElement>) => {
      if (!interactive) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * SVG_SIZE;
      const ny = ((e.clientY - rect.top) / rect.height) * SVG_SIZE;
      const x = clampAxis((nx - SVG_CENTER) / SVG_UNIT_RADIUS);
      const y = clampAxis((ny - SVG_CENTER) / SVG_UNIT_RADIUS);
      onSteer(side, { x, y });
    },
    [interactive, onSteer, side],
  );

  const dzPx = (clampDeadzonePercent(deadzonePercent) / 100) * SVG_UNIT_RADIUS;
  const rawX = SVG_CENTER + raw.x * SVG_UNIT_RADIUS;
  const rawY = SVG_CENTER + raw.y * SVG_UNIT_RADIUS;
  const outX = SVG_CENTER + output.output.x * SVG_UNIT_RADIUS;
  const outY = SVG_CENTER + output.output.y * SVG_UNIT_RADIUS;
  const ghostX = SVG_CENTER + drift.offsetX * SVG_UNIT_RADIUS;
  const ghostY = SVG_CENTER + drift.offsetY * SVG_UNIT_RADIUS;

  const trailPoints = useMemo(
    () =>
      trail
        .map(
          (p) =>
            `${(SVG_CENTER + p.x * SVG_UNIT_RADIUS).toFixed(1)},${(SVG_CENTER + p.y * SVG_UNIT_RADIUS).toFixed(1)}`,
        )
        .join(' '),
    [trail],
  );

  const sectorPolygonPoints = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i < circularity.sectors.length; i += 1) {
      const s = circularity.sectors[i];
      if (s.samples > 0) {
        pts.push(
          `${(SVG_CENTER + s.peakX * SVG_UNIT_RADIUS).toFixed(1)},${(SVG_CENTER + s.peakY * SVG_UNIT_RADIUS).toFixed(1)}`,
        );
      }
    }
    return pts.join(' ');
  }, [circularity.sectors]);

  const activeBadgeColor = output.insideDeadzone ? '#475569' : '#0f766e';
  const gradeAccent = driftColor(drift.grade);
  const circAccent = circularityColor(circularity.grade);

  return (
    <article className="panel stack" style={{ gap: '0.85rem', minWidth: 0 }}>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
          {side === 'left' ? ui.leftStickTitle : ui.rightStickTitle}
        </h3>
        <div className="row" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.28rem',
              fontSize: '0.78rem',
              fontWeight: 600,
              padding: '0.18rem 0.55rem',
              borderRadius: '999px',
              background: gradeAccent,
              color: '#ffffff',
            }}
          >
            {drift.grade === 'clean' ? (
              <IconCheck size={13} aria-hidden />
            ) : (
              <IconAlertTriangle size={13} aria-hidden />
            )}
            {getDriftLabel(ui, drift.grade)}
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              fontSize: '0.75rem',
              fontWeight: 600,
              padding: '0.18rem 0.5rem',
              borderRadius: '999px',
              border: `1px solid ${activeBadgeColor}`,
              color: activeBadgeColor,
            }}
          >
            {output.insideDeadzone ? ui.insideDzBadge : ui.activeOutputBadge}
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <svg
          role="img"
          aria-label={side === 'left' ? ui.stickSvgAriaLeft : ui.stickSvgAriaRight}
          viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
          width={SVG_SIZE}
          height={SVG_SIZE}
          onPointerDown={(e) => {
            if (!interactive) return;
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateFromPointer(e);
          }}
          onPointerMove={(e) => {
            if (!interactive || !draggingRef.current) return;
            updateFromPointer(e);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
          style={{
            width: '100%',
            maxWidth: '280px',
            height: 'auto',
            borderRadius: '14px',
            background: '#0f172a',
            border: '1px solid #334155',
            touchAction: interactive ? 'none' : 'auto',
            cursor: interactive ? 'crosshair' : 'default',
            userSelect: 'none',
          }}
        >
          {/* Square physical gate box */}
          <rect
            x={SVG_CENTER - SVG_UNIT_RADIUS}
            y={SVG_CENTER - SVG_UNIT_RADIUS}
            width={SVG_UNIT_RADIUS * 2}
            height={SVG_UNIT_RADIUS * 2}
            fill="none"
            stroke="#1e293b"
            strokeWidth={1}
          />

          {/* 8-sector polar radial spokes */}
          {Array.from({ length: CIRCULARITY_SECTORS }, (_, i) => {
            const rad = ((i * 360) / CIRCULARITY_SECTORS) * (Math.PI / 180);
            const x2 = SVG_CENTER + Math.cos(rad) * (SVG_UNIT_RADIUS + 18);
            const y2 = SVG_CENTER + Math.sin(rad) * (SVG_UNIT_RADIUS + 18);
            return (
              <line
                key={i}
                x1={SVG_CENTER}
                y1={SVG_CENTER}
                x2={x2}
                y2={y2}
                stroke="#1e293b"
                strokeWidth={1}
              />
            );
          })}

          {/* Reference unit circle (r = 1.0) */}
          <circle
            cx={SVG_CENTER}
            cy={SVG_CENTER}
            r={SVG_UNIT_RADIUS}
            fill="#111827"
            fillOpacity={0.65}
            stroke="#475569"
            strokeWidth={1.5}
          />

          {/* 50% inner guide circle */}
          <circle
            cx={SVG_CENTER}
            cy={SVG_CENTER}
            r={SVG_UNIT_RADIUS * 0.5}
            fill="none"
            stroke="#1f2937"
            strokeDasharray="3 4"
            strokeWidth={1}
          />

          {/* Polar circularity polygon fill */}
          {circularity.coveredSectors >= 3 && (
            <polygon
              points={sectorPolygonPoints}
              fill={circAccent}
              fillOpacity={0.14}
              stroke={circAccent}
              strokeWidth={1.25}
              strokeOpacity={0.45}
            />
          )}

          {/* Smooth swept trail */}
          {trail.length >= 2 && (
            <polyline
              points={trailPoints}
              fill="none"
              stroke="#38bdf8"
              strokeOpacity={0.35}
              strokeWidth={1.25}
            />
          )}

          {/* Color-coded 8-sector polar outer rim segments */}
          {circularity.sectors.map((sec, idx) => {
            if (sec.samples === 0) return null;
            const next = circularity.sectors[(idx + 1) % circularity.sectors.length];
            const color = circularityColor(sec.grade);
            const px = SVG_CENTER + sec.peakX * SVG_UNIT_RADIUS;
            const py = SVG_CENTER + sec.peakY * SVG_UNIT_RADIUS;
            return (
              <g key={sec.sector}>
                {next.samples > 0 && (
                  <line
                    x1={px}
                    y1={py}
                    x2={SVG_CENTER + next.peakX * SVG_UNIT_RADIUS}
                    y2={SVG_CENTER + next.peakY * SVG_UNIT_RADIUS}
                    stroke={color}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                  />
                )}
                <circle cx={px} cy={py} r={3.5} fill={color} stroke="#0f172a" strokeWidth={1} />
              </g>
            );
          })}

          {/* Deadzone boundary (dashed circle or square) */}
          {dzPx > 0 &&
            (deadzoneMode === 'radial' ? (
              <circle
                cx={SVG_CENTER}
                cy={SVG_CENTER}
                r={dzPx}
                fill="#f59e0b"
                fillOpacity={0.09}
                stroke="#f59e0b"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
            ) : (
              <rect
                x={SVG_CENTER - dzPx}
                y={SVG_CENTER - dzPx}
                width={dzPx * 2}
                height={dzPx * 2}
                fill="#f59e0b"
                fillOpacity={0.09}
                stroke="#f59e0b"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
            ))}

          {/* Cardinal degree labels */}
          <text x={SVG_CENTER} y={18} textAnchor="middle" fill="#94a3b8" fontSize={10}>
            270°
          </text>
          <text x={SVG_CENTER} y={SVG_SIZE - 10} textAnchor="middle" fill="#94a3b8" fontSize={10}>
            90°
          </text>
          <text x={16} y={SVG_CENTER + 3} textAnchor="middle" fill="#94a3b8" fontSize={10}>
            180°
          </text>
          <text x={SVG_SIZE - 14} y={SVG_CENTER + 3} textAnchor="middle" fill="#94a3b8" fontSize={10}>
            0°
          </text>

          {/* True center crosshair */}
          <line
            x1={SVG_CENTER - 6}
            y1={SVG_CENTER}
            x2={SVG_CENTER + 6}
            y2={SVG_CENTER}
            stroke="#64748b"
            strokeWidth={1}
          />
          <line
            x1={SVG_CENTER}
            y1={SVG_CENTER - 6}
            x2={SVG_CENTER}
            y2={SVG_CENTER + 6}
            stroke="#64748b"
            strokeWidth={1}
          />

          {/* Ghost rest-center offset marker */}
          {drift.sampleCount > 0 && (
            <g>
              <line
                x1={SVG_CENTER}
                y1={SVG_CENTER}
                x2={ghostX}
                y2={ghostY}
                stroke="#f43f5e"
                strokeWidth={1.25}
                strokeDasharray="2 2"
                strokeOpacity={0.85}
              />
              <circle
                cx={ghostX}
                cy={ghostY}
                r={5.5}
                fill="none"
                stroke="#f43f5e"
                strokeWidth={1.75}
              />
              <line
                x1={ghostX - 3.5}
                y1={ghostY}
                x2={ghostX + 3.5}
                y2={ghostY}
                stroke="#f43f5e"
                strokeWidth={1.25}
              />
              <line
                x1={ghostX}
                y1={ghostY - 3.5}
                x2={ghostX}
                y2={ghostY + 3.5}
                stroke="#f43f5e"
                strokeWidth={1.25}
              />
            </g>
          )}

          {/* Vector tether from center to raw */}
          <line
            x1={SVG_CENTER}
            y1={SVG_CENTER}
            x2={rawX}
            y2={rawY}
            stroke="#38bdf8"
            strokeWidth={1.25}
            strokeOpacity={0.7}
          />

          {/* Filtered output dot */}
          <circle
            cx={outX}
            cy={outY}
            r={5}
            fill="#2dd4bf"
            stroke="#0f172a"
            strokeWidth={1.5}
          />

          {/* Raw live stick position dot */}
          <circle
            cx={rawX}
            cy={rawY}
            r={6.5}
            fill={output.insideDeadzone ? '#fb7185' : '#38bdf8'}
            stroke="#f8fafc"
            strokeWidth={1.75}
          />
        </svg>
      </div>

      {/* Coordinates */}
      <div className="pair" style={{ gap: '0.5rem' }}>
        <div className="stat" style={{ padding: '0.55rem 0.65rem' }}>
          <span className="meta">{ui.rawCoordLabel}</span>
          <code className="output" dir="ltr" style={{ fontSize: '0.84rem', padding: '0.2rem 0.35rem' }}>
            {ui.axisX} {formatSigned(lang, raw.x, 3)} / {ui.axisY} {formatSigned(lang, raw.y, 3)}
          </code>
        </div>
        <div className="stat" style={{ padding: '0.55rem 0.65rem' }}>
          <span className="meta">{ui.outputCoordLabel}</span>
          <code className="output" dir="ltr" style={{ fontSize: '0.84rem', padding: '0.2rem 0.35rem' }}>
            {ui.axisX} {formatSigned(lang, output.output.x, 3)} / {ui.axisY}{' '}
            {formatSigned(lang, output.output.y, 3)}
          </code>
        </div>
      </div>

      {/* Drift & Circularity stats grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
          gap: '0.5rem',
        }}
      >
        <div className="stat" style={{ padding: '0.55rem 0.65rem' }}>
          <span className="meta">{ui.driftOffsetLabel}</span>
          <strong style={{ color: gradeAccent }}>
            {formatPercent(lang, drift.offsetPercent / 100)}
          </strong>
        </div>
        <div className="stat" style={{ padding: '0.55rem 0.65rem' }}>
          <span className="meta">{ui.driftJitterLabel}</span>
          <strong>{formatPercent(lang, drift.jitterPercent / 100)}</strong>
        </div>
        <div className="stat" style={{ padding: '0.55rem 0.65rem' }}>
          <span className="meta">{ui.recommendedDzLabel}</span>
          <strong>
            {formatNumber(lang, drift.recommendedDeadzonePercent, 0)}
            {ui.percentUnit}
          </strong>
        </div>
        <div className="stat" style={{ padding: '0.55rem 0.65rem' }}>
          <span className="meta">{ui.circAvgLabel}</span>
          <strong style={{ color: circAccent }}>
            {circularity.coveredSectors > 0
              ? formatPercent(lang, circularity.avgErrorPercent / 100)
              : '—'}
          </strong>
        </div>
        <div className="stat" style={{ padding: '0.55rem 0.65rem' }}>
          <span className="meta">{ui.circRmsLabel}</span>
          <strong>
            {circularity.coveredSectors > 0
              ? formatPercent(lang, circularity.rmsErrorPercent / 100)
              : '—'}
          </strong>
        </div>
        <div className="stat" style={{ padding: '0.55rem 0.65rem' }}>
          <span className="meta">{ui.circCoverageLabel}</span>
          <strong>
            {circularity.coveredSectors}/{circularity.sectorCount}
          </strong>
        </div>
      </div>

      {/* Per-stick controls */}
      <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
        <button
          type="button"
          className={isSampling ? 'btn primary' : 'btn'}
          disabled={isSampling}
          onClick={() => onStartSample(side)}
        >
          <IconActivity size={16} aria-hidden />
          {isSampling ? ui.btnSamplingRest : ui.btnCollectRest}
        </button>
        <button type="button" className="btn" onClick={() => onClear(side)}>
          <IconRefresh size={16} aria-hidden />
          {ui.btnClearStick}
        </button>
      </div>
    </article>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const initialLeft = useMemo(() => buildDemoStickData('left'), []);
  const initialRight = useMemo(() => buildDemoStickData('right'), []);

  const [source, setSource] = useState<TelemetrySource>('simulator');
  const [hasGamepadApi, setHasGamepadApi] = useState<boolean>(true);
  const [connectedPads, setConnectedPads] = useState<ConnectedPadInfo[]>([]);
  const [activePadIndex, setActivePadIndex] = useState<number | null>(null);
  const [skin, setSkin] = useState<ControllerSkin>('xbox');
  const [skinManualOverride, setSkinManualOverride] = useState<boolean>(false);

  const [scenario, setScenario] = useState<SimulatorScenario>('mild_drift');
  const [deadzonePercent, setDeadzonePercent] = useState<number>(DEFAULT_DEADZONE_PERCENT);
  const [deadzoneMode, setDeadzoneMode] = useState<DeadzoneMode>('radial');
  const [recenterOffset, setRecenterOffset] = useState<boolean>(false);

  const [leftRaw, setLeftRaw] = useState<Vec2>(initialLeft.liveRaw);
  const [rightRaw, setRightRaw] = useState<Vec2>(initialRight.liveRaw);
  const [leftRestSamples, setLeftRestSamples] = useState<Vec2[]>(initialLeft.restSamples);
  const [rightRestSamples, setRightRestSamples] = useState<Vec2[]>(initialRight.restSamples);
  const [leftCirc, setLeftCirc] = useState<CircularityState>(initialLeft.circularity);
  const [rightCirc, setRightCirc] = useState<CircularityState>(initialRight.circularity);
  const [leftTrail, setLeftTrail] = useState<Vec2[]>(initialLeft.trail);
  const [rightTrail, setRightTrail] = useState<Vec2[]>(initialRight.trail);

  const [leftTrigger, setLeftTrigger] = useState<number>(0.18);
  const [rightTrigger, setRightTrigger] = useState<number>(0.64);
  const [buttonValues, setButtonValues] = useState<number[]>(() => {
    const arr = new Array<number>(STANDARD_BUTTON_COUNT).fill(0);
    arr[0] = 1;
    arr[7] = 0.64;
    arr[6] = 0.18;
    return arr;
  });

  const [pollTimestamps, setPollTimestamps] = useState<number[]>([
    0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 96,
  ]);

  const [samplingSide, setSamplingSide] = useState<StickSide | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    kind: 'info' | 'ok' | 'warn';
    text: string;
  } | null>(null);
  const [reportTimestamp, setReportTimestamp] = useState<string>('2026-12-21T00:00:00.000Z');

  // Mutable refs for rAF loop without excessive re-subscription
  const sourceRef = useRef<TelemetrySource>(source);
  const activePadIndexRef = useRef<number | null>(activePadIndex);
  const samplingSideRef = useRef<StickSide | null>(samplingSide);
  const lastPadTsRef = useRef<number>(-1);
  const manualSteerRef = useRef<{ left: Vec2 | null; right: Vec2 | null }>({
    left: null,
    right: null,
  });
  const scenarioRef = useRef<SimulatorScenario>(scenario);
  const sampleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  sourceRef.current = source;
  activePadIndexRef.current = activePadIndex;
  samplingSideRef.current = samplingSide;
  scenarioRef.current = scenario;

  const refreshConnectedPads = useCallback(() => {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      setHasGamepadApi(false);
      return;
    }
    setHasGamepadApi(true);
    const list = navigator.getGamepads();
    const found: ConnectedPadInfo[] = [];
    for (let i = 0; i < list.length; i += 1) {
      const gp = list[i] as GamepadWithVibration | null;
      if (gp && gp.connected) {
        found.push({
          index: gp.index,
          id: gp.id,
          hasVibration: typeof gp.vibrationActuator?.playEffect === 'function',
        });
      }
    }
    setConnectedPads(found);
    if (found.length > 0 && activePadIndexRef.current === null) {
      setActivePadIndex(found[0].index);
      if (!skinManualOverride) {
        setSkin(detectControllerSkin(found[0].id));
      }
    } else if (found.length === 0 && activePadIndexRef.current !== null) {
      setActivePadIndex(null);
    }
  }, [skinManualOverride]);

  // Listen for gamepad connect/disconnect
  useEffect(() => {
    if (typeof window === 'undefined') return;
    refreshConnectedPads();
    const onConnect = (e: GamepadEvent) => {
      const gp = e.gamepad;
      refreshConnectedPads();
      setActivePadIndex(gp.index);
      setSource('hardware');
      if (!skinManualOverride) {
        setSkin(detectControllerSkin(gp.id));
      }
      setStatusNotice(null);
    };
    const onDisconnect = () => {
      refreshConnectedPads();
    };
    window.addEventListener('gamepadconnected', onConnect);
    window.addEventListener('gamepaddisconnected', onDisconnect);
    return () => {
      window.removeEventListener('gamepadconnected', onConnect);
      window.removeEventListener('gamepaddisconnected', onDisconnect);
    };
  }, [refreshConnectedPads, skinManualOverride]);

  // Cleanup sampling timer on unmount
  useEffect(() => {
    return () => {
      if (sampleTimerRef.current !== null) {
        clearTimeout(sampleTimerRef.current);
      }
    };
  }, []);

  // Refresh report timestamp when switching actions
  useEffect(() => {
    setReportTimestamp(new Date().toISOString());
  }, [source, deadzonePercent, deadzoneMode, recenterOffset, skin]);

  // Live Hardware / Simulator rAF polling loop
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;
    const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let lastSimTick = 0;

    const pushRestSample = (side: StickSide, pt: Vec2) => {
      if (side === 'left') {
        setLeftRestSamples((prev) =>
          prev.length >= MAX_REST_SAMPLES ? [...prev.slice(1), pt] : [...prev, pt],
        );
      } else {
        setRightRestSamples((prev) =>
          prev.length >= MAX_REST_SAMPLES ? [...prev.slice(1), pt] : [...prev, pt],
        );
      }
    };

    const pushCircAndTrail = (side: StickSide, pt: Vec2) => {
      const mag = Math.hypot(pt.x, pt.y);
      if (mag >= 0.5) {
        if (side === 'left') {
          setLeftCirc((prev) => recordCircularitySample(prev, pt.x, pt.y));
          setLeftTrail((prev) =>
            prev.length >= MAX_TRAIL_POINTS ? [...prev.slice(1), pt] : [...prev, pt],
          );
        } else {
          setRightCirc((prev) => recordCircularitySample(prev, pt.x, pt.y));
          setRightTrail((prev) =>
            prev.length >= MAX_TRAIL_POINTS ? [...prev.slice(1), pt] : [...prev, pt],
          );
        }
      }
    };

    const loop = (now: number) => {
      if (sourceRef.current === 'hardware') {
        if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
          const pads = navigator.getGamepads();
          const idx = activePadIndexRef.current;
          let pad: Gamepad | null = idx !== null ? (pads[idx] ?? null) : null;
          if (!pad) {
            for (let i = 0; i < pads.length; i += 1) {
              const cand = pads[i];
              if (cand && cand.connected) {
                pad = cand;
                setActivePadIndex(cand.index);
                if (!skinManualOverride) {
                  setSkin(detectControllerSkin(cand.id));
                }
                break;
              }
            }
          }

          if (pad && pad.connected) {
            const lx = clampAxis(pad.axes[0] ?? 0);
            const ly = clampAxis(pad.axes[1] ?? 0);
            const rx = clampAxis(pad.axes[2] ?? 0);
            const ry = clampAxis(pad.axes[3] ?? 0);
            const lPt = { x: lx, y: ly };
            const rPt = { x: rx, y: ry };

            setLeftRaw(lPt);
            setRightRaw(rPt);

            const btns: number[] = [];
            const count = Math.max(STANDARD_BUTTON_COUNT, pad.buttons.length);
            for (let i = 0; i < count; i += 1) {
              btns.push(pad.buttons[i]?.value ?? (pad.buttons[i]?.pressed ? 1 : 0));
            }
            setButtonValues(btns);
            setLeftTrigger(btns[6] ?? 0);
            setRightTrigger(btns[7] ?? 0);

            if (pad.timestamp !== lastPadTsRef.current) {
              lastPadTsRef.current = pad.timestamp;
              setPollTimestamps((prev) => {
                const next = [...prev, now];
                return next.length > MAX_POLL_TIMESTAMPS
                  ? next.slice(next.length - MAX_POLL_TIMESTAMPS)
                  : next;
              });
            }

            if (samplingSideRef.current === 'left') {
              pushRestSample('left', lPt);
            } else if (samplingSideRef.current === 'right') {
              pushRestSample('right', rPt);
            }

            pushCircAndTrail('left', lPt);
            pushCircAndTrail('right', rPt);
          }
        }
      } else {
        // Simulator mode updates cleanly at ~20Hz to keep DOM light and smooth
        if (now - lastSimTick >= 50) {
          lastSimTick = now;
          const tSec = (now - startMs) / 1000;
          const frame = simulateGamepadFrame(tSec, scenarioRef.current);

          const lPt = manualSteerRef.current.left ?? frame.left;
          const rPt = manualSteerRef.current.right ?? frame.right;

          if (scenarioRef.current === 'circularity_sweep' || manualSteerRef.current.left) {
            setLeftRaw(lPt);
            pushCircAndTrail('left', lPt);
          } else if (samplingSideRef.current === 'left') {
            setLeftRaw(lPt);
          }

          if (scenarioRef.current === 'circularity_sweep' || manualSteerRef.current.right) {
            setRightRaw(rPt);
            pushCircAndTrail('right', rPt);
          } else if (samplingSideRef.current === 'right') {
            setRightRaw(rPt);
          }

          if (samplingSideRef.current === 'left') {
            pushRestSample('left', lPt);
          } else if (samplingSideRef.current === 'right') {
            pushRestSample('right', rPt);
          }
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [skinManualOverride]);

  const activePad = useMemo(
    () => connectedPads.find((p) => p.index === activePadIndex) ?? null,
    [activePadIndex, connectedPads],
  );

  const loadDriftDemo = useCallback(() => {
    const ld = buildDemoStickData('left');
    const rd = buildDemoStickData('right');
    manualSteerRef.current = { left: null, right: null };
    setLeftRaw(ld.liveRaw);
    setLeftRestSamples(ld.restSamples);
    setLeftCirc(ld.circularity);
    setLeftTrail(ld.trail);
    setRightRaw(rd.liveRaw);
    setRightRestSamples(rd.restSamples);
    setRightCirc(rd.circularity);
    setRightTrail(rd.trail);
    setLeftTrigger(0.18);
    setRightTrigger(0.64);
    const arr = new Array<number>(STANDARD_BUTTON_COUNT).fill(0);
    arr[0] = 1;
    arr[6] = 0.18;
    arr[7] = 0.64;
    setButtonValues(arr);
    setPollTimestamps([0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 96]);
    setReportTimestamp(new Date().toISOString());
    setStatusNotice(null);
  }, []);

  const resetAllTraces = useCallback(() => {
    manualSteerRef.current = { left: null, right: null };
    setLeftRaw({ x: 0, y: 0 });
    setRightRaw({ x: 0, y: 0 });
    setLeftRestSamples([]);
    setRightRestSamples([]);
    setLeftCirc(createEmptyCircularityState(CIRCULARITY_SECTORS));
    setRightCirc(createEmptyCircularityState(CIRCULARITY_SECTORS));
    setLeftTrail([]);
    setRightTrail([]);
    setLeftTrigger(0);
    setRightTrigger(0);
    setButtonValues(new Array<number>(STANDARD_BUTTON_COUNT).fill(0));
    setPollTimestamps([]);
    setReportTimestamp(new Date().toISOString());
  }, []);

  const clearStick = useCallback((side: StickSide) => {
    if (side === 'left') {
      manualSteerRef.current.left = null;
      setLeftRaw({ x: 0, y: 0 });
      setLeftRestSamples([]);
      setLeftCirc(createEmptyCircularityState(CIRCULARITY_SECTORS));
      setLeftTrail([]);
    } else {
      manualSteerRef.current.right = null;
      setRightRaw({ x: 0, y: 0 });
      setRightRestSamples([]);
      setRightCirc(createEmptyCircularityState(CIRCULARITY_SECTORS));
      setRightTrail([]);
    }
    setReportTimestamp(new Date().toISOString());
  }, []);

  const startRestSample = useCallback((side: StickSide) => {
    if (sampleTimerRef.current !== null) {
      clearTimeout(sampleTimerRef.current);
    }
    if (side === 'left') {
      setLeftRestSamples([]);
    } else {
      setRightRestSamples([]);
    }
    setSamplingSide(side);
    samplingSideRef.current = side;
    sampleTimerRef.current = setTimeout(() => {
      setSamplingSide(null);
      samplingSideRef.current = null;
      setReportTimestamp(new Date().toISOString());
      sampleTimerRef.current = null;
    }, 1500);
  }, []);

  const handleSteer = useCallback((side: StickSide, pos: Vec2) => {
    if (side === 'left') {
      manualSteerRef.current.left = pos;
      setLeftRaw(pos);
      if (Math.hypot(pos.x, pos.y) >= 0.5) {
        setLeftCirc((prev) => recordCircularitySample(prev, pos.x, pos.y));
        setLeftTrail((prev) =>
          prev.length >= MAX_TRAIL_POINTS ? [...prev.slice(1), pos] : [...prev, pos],
        );
      }
    } else {
      manualSteerRef.current.right = pos;
      setRightRaw(pos);
      if (Math.hypot(pos.x, pos.y) >= 0.5) {
        setRightCirc((prev) => recordCircularitySample(prev, pos.x, pos.y));
        setRightTrail((prev) =>
          prev.length >= MAX_TRAIL_POINTS ? [...prev.slice(1), pos] : [...prev, pos],
        );
      }
    }
  }, []);

  const handleToggleSimButton = useCallback((index: number) => {
    setButtonValues((prev) => {
      const next = prev.slice();
      while (next.length <= index) next.push(0);
      const nextVal = next[index] > 0.5 ? 0 : 1;
      next[index] = nextVal;
      if (index === 6) setLeftTrigger(nextVal);
      if (index === 7) setRightTrigger(nextVal);
      return next;
    });
  }, []);

  const handleTriggerSlider = useCallback((side: 'left' | 'right', val: number) => {
    const idx = side === 'left' ? 6 : 7;
    if (side === 'left') setLeftTrigger(val);
    else setRightTrigger(val);
    setButtonValues((prev) => {
      const next = prev.slice();
      while (next.length <= idx) next.push(0);
      next[idx] = val;
      return next;
    });
  }, []);

  const triggerRumble = useCallback(async () => {
    if (source !== 'hardware' || activePadIndex === null) {
      setStatusNotice({ kind: 'warn', text: ui.rumbleUnsupported });
      return;
    }
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      setStatusNotice({ kind: 'warn', text: ui.rumbleUnsupported });
      return;
    }
    const pad = navigator.getGamepads()[activePadIndex] as GamepadWithVibration | null;
    const actuator = pad?.vibrationActuator;
    if (!actuator || typeof actuator.playEffect !== 'function') {
      setStatusNotice({ kind: 'warn', text: ui.rumbleUnsupported });
      return;
    }
    try {
      await actuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration: 280,
        weakMagnitude: 0.7,
        strongMagnitude: 0.85,
      });
      setStatusNotice({ kind: 'ok', text: ui.rumbleOk });
    } catch {
      setStatusNotice({ kind: 'warn', text: ui.rumbleError });
    }
  }, [activePadIndex, source, ui.rumbleError, ui.rumbleOk, ui.rumbleUnsupported]);

  // Derived analytics
  const leftDrift = useMemo(() => analyzeRestDrift(leftRestSamples), [leftRestSamples]);
  const rightDrift = useMemo(() => analyzeRestDrift(rightRestSamples), [rightRestSamples]);
  const leftCircMetrics = useMemo(() => computeCircularityMetrics(leftCirc), [leftCirc]);
  const rightCircMetrics = useMemo(() => computeCircularityMetrics(rightCirc), [rightCirc]);
  const pollingStats = useMemo(() => analyzePollingRate(pollTimestamps), [pollTimestamps]);

  const leftOutput = useMemo(
    () =>
      computeStickOutput(
        leftRaw,
        { x: leftDrift.offsetX, y: leftDrift.offsetY },
        deadzonePercent,
        deadzoneMode,
        recenterOffset,
      ),
    [deadzoneMode, deadzonePercent, leftDrift.offsetX, leftDrift.offsetY, leftRaw, recenterOffset],
  );
  const rightOutput = useMemo(
    () =>
      computeStickOutput(
        rightRaw,
        { x: rightDrift.offsetX, y: rightDrift.offsetY },
        deadzonePercent,
        deadzoneMode,
        recenterOffset,
      ),
    [
      deadzoneMode,
      deadzonePercent,
      recenterOffset,
      rightDrift.offsetX,
      rightDrift.offsetY,
      rightRaw,
    ],
  );

  const buttonLegends = useMemo(
    () => getAllButtonLegends(skin, Math.max(STANDARD_BUTTON_COUNT, buttonValues.length)),
    [buttonValues.length, skin],
  );

  const activeButtons = useMemo(() => {
    const ids: number[] = [];
    for (let i = 0; i < buttonValues.length; i += 1) {
      if (buttonValues[i] > 0.15) ids.push(i);
    }
    return ids;
  }, [buttonValues]);

  const reportJson = useMemo(() => {
    const report = buildDiagnosticReport({
      generatedAtIso: reportTimestamp,
      source,
      controllerId: source === 'hardware' && activePad ? activePad.id : ui.noControllerId,
      skin,
      deadzonePercent,
      deadzoneMode,
      recenterOffset,
      polling: pollingStats,
      leftRaw,
      leftDrift,
      leftCircularity: leftCircMetrics,
      rightRaw,
      rightDrift,
      rightCircularity: rightCircMetrics,
      leftTrigger,
      rightTrigger,
      activeButtons,
      vibrationSupported: Boolean(activePad?.hasVibration),
    });
    return serializeDiagnosticReport(report);
  }, [
    activeButtons,
    activePad,
    deadzoneMode,
    deadzonePercent,
    leftCircMetrics,
    leftDrift,
    leftRaw,
    leftTrigger,
    pollingStats,
    recenterOffset,
    reportTimestamp,
    rightCircMetrics,
    rightDrift,
    rightRaw,
    rightTrigger,
    skin,
    source,
    ui.noControllerId,
  ]);

  const connectionStatusText = !hasGamepadApi
    ? ui.statusNoApi
    : source === 'simulator'
      ? ui.statusSimulator
      : activePad
        ? `${ui.statusConnected}: ${activePad.id}`
        : ui.statusWaiting;

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      {/* Source, Status & Skin Controls */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <div className="actions" role="group" aria-label={ui.sourceLabel} style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <button
              type="button"
              className={source === 'hardware' ? 'btn primary' : 'btn'}
              aria-pressed={source === 'hardware'}
              onClick={() => {
                setSource('hardware');
                refreshConnectedPads();
                setStatusNotice(null);
              }}
            >
              <IconDeviceDesktop size={17} aria-hidden />
              {ui.sourceHardware}
            </button>
            <button
              type="button"
              className={source === 'simulator' ? 'btn primary' : 'btn'}
              aria-pressed={source === 'simulator'}
              onClick={() => {
                setSource('simulator');
                manualSteerRef.current = { left: null, right: null };
                setStatusNotice(null);
              }}
            >
              <IconSparkles size={17} aria-hidden />
              {ui.sourceSimulator}
            </button>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <button type="button" className="btn" onClick={loadDriftDemo}>
              <IconSparkles size={16} aria-hidden />
              {ui.btnLoadDemo}
            </button>
            <button type="button" className="btn" onClick={triggerRumble}>
              <IconActivity size={16} aria-hidden />
              {ui.btnRumble}
            </button>
            <button type="button" className="btn" onClick={resetAllTraces}>
              <IconRefresh size={16} aria-hidden />
              {ui.btnResetAll}
            </button>
          </div>
        </div>

        {/* Status Bar & Controller Picker */}
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}
        >
          <div
            className="row"
            style={{
              gap: '0.4rem',
              fontSize: '0.88rem',
              fontWeight: 600,
              color: source === 'hardware' && activePad ? '#047857' : '#334155',
            }}
          >
            {source === 'hardware' && activePad ? (
              <IconCheck size={16} aria-hidden />
            ) : (
              <IconInfoCircle size={16} aria-hidden />
            )}
            <span>{connectionStatusText}</span>
          </div>

          {source === 'hardware' && connectedPads.length > 1 && (
            <label className="row" style={{ gap: '0.4rem', fontSize: '0.85rem' }}>
              <span>{ui.controllerSelectLabel}</span>
              <select
                value={activePadIndex ?? connectedPads[0].index}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setActivePadIndex(idx);
                  const found = connectedPads.find((p) => p.index === idx);
                  if (found && !skinManualOverride) {
                    setSkin(detectControllerSkin(found.id));
                  }
                }}
              >
                {connectedPads.map((p) => (
                  <option key={p.index} value={p.index}>
                    {p.id}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {/* Skin Selector & Simulator Scenarios */}
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <div className="actions" role="group" aria-label={ui.skinLabel} style={{ flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
            <span className="meta" style={{ marginInlineEnd: '0.2rem' }}>{ui.skinLabel}:</span>
            {SKINS.map((s) => (
              <button
                key={s}
                type="button"
                className={skin === s ? 'btn primary' : 'btn'}
                aria-pressed={skin === s}
                onClick={() => {
                  setSkin(s);
                  setSkinManualOverride(true);
                }}
                style={{ fontSize: '0.82rem', padding: '0.32rem 0.6rem' }}
              >
                {getSkinLabel(ui, s)}
              </button>
            ))}
          </div>

          {source === 'simulator' && (
            <div className="actions" role="group" aria-label={ui.scenarioLabel} style={{ flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
              <span className="meta" style={{ marginInlineEnd: '0.2rem' }}>{ui.scenarioLabel}:</span>
              {SCENARIOS.map((sc) => (
                <button
                  key={sc}
                  type="button"
                  className={scenario === sc ? 'btn primary' : 'btn'}
                  aria-pressed={scenario === sc}
                  onClick={() => {
                    manualSteerRef.current = { left: null, right: null };
                    setScenario(sc);
                    if (sc === 'healthy') {
                      setLeftRaw({ x: 0.004, y: -0.003 });
                      setRightRaw({ x: -0.003, y: 0.004 });
                    } else if (sc === 'mild_drift') {
                      setLeftRaw({ x: 0.044, y: -0.025 });
                      setRightRaw({ x: 0.011, y: 0.009 });
                    } else if (sc === 'severe_drift') {
                      setLeftRaw({ x: 0.145, y: -0.112 });
                      setRightRaw({ x: -0.078, y: 0.052 });
                    }
                  }}
                  style={{ fontSize: '0.82rem', padding: '0.32rem 0.6rem' }}
                >
                  {getScenarioLabel(ui, sc)}
                </button>
              ))}
            </div>
          )}
        </div>

        {source === 'simulator' && (
          <p className="meta" style={{ margin: 0 }}>{ui.simHint}</p>
        )}

        {statusNotice && (
          <div
            role="alert"
            className="row"
            style={{
              justifyContent: 'space-between',
              gap: '0.6rem',
              padding: '0.55rem 0.75rem',
              borderRadius: '10px',
              background: statusNotice.kind === 'ok' ? '#ecfdf5' : '#fff7ed',
              border: `1px solid ${statusNotice.kind === 'ok' ? '#6ee7b7' : '#fdba74'}`,
              color: statusNotice.kind === 'ok' ? '#065f46' : '#9a3412',
              fontSize: '0.88rem',
            }}
          >
            <span>{statusNotice.text}</span>
            <button
              type="button"
              className="btn"
              aria-label={ui.btnDismiss}
              onClick={() => setStatusNotice(null)}
              style={{ padding: '0.2rem 0.45rem' }}
            >
              <IconX size={14} aria-hidden />
            </button>
          </div>
        )}
      </section>

      {/* Deadzone & Polling Telemetry Bar */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
          <IconAdjustments size={19} aria-hidden />
          <h3 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.deadzoneTitle}</h3>
        </div>

        <div className="split" style={{ gap: '1rem', alignItems: 'center' }}>
          <div className="stack" style={{ gap: '0.65rem', minWidth: 0 }}>
            <Range
              label={ui.deadzoneSliderLabel}
              value={deadzonePercent}
              min={MIN_DEADZONE_PERCENT}
              max={MAX_DEADZONE_PERCENT}
              step={1}
              unit={ui.percentUnit}
              onChange={(val) => setDeadzonePercent(val)}
            />
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center' }}>
              <div className="actions" role="group" aria-label={ui.deadzoneModeLabel} style={{ gap: '0.35rem' }}>
                {DEADZONE_MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={deadzoneMode === m ? 'btn primary' : 'btn'}
                    aria-pressed={deadzoneMode === m}
                    onClick={() => setDeadzoneMode(m)}
                    style={{ fontSize: '0.84rem', padding: '0.32rem 0.65rem' }}
                  >
                    {m === 'radial' ? ui.modeRadial : ui.modeAxial}
                  </button>
                ))}
              </div>
              <label className="row" style={{ gap: '0.4rem', fontSize: '0.88rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={recenterOffset}
                  onChange={(e) => setRecenterOffset(e.target.checked)}
                />
                <span>{ui.recenterLabel}</span>
              </label>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(105px, 1fr))',
              gap: '0.5rem',
              minWidth: 0,
            }}
          >
            <div className="stat" style={{ padding: '0.55rem 0.65rem' }}>
              <span className="meta">{ui.pollingAvgHz}</span>
              <strong>
                {formatNumber(lang, pollingStats.avgHz, 1)} {ui.hzUnit}
              </strong>
            </div>
            <div className="stat" style={{ padding: '0.55rem 0.65rem' }}>
              <span className="meta">{ui.pollingPeakHz}</span>
              <strong>
                {formatNumber(lang, pollingStats.peakHz, 1)} {ui.hzUnit}
              </strong>
            </div>
            <div className="stat" style={{ padding: '0.55rem 0.65rem' }}>
              <span className="meta">{ui.pollingInterval}</span>
              <strong>
                {formatNumber(lang, pollingStats.avgIntervalMs, 2)} {ui.msUnit}
              </strong>
            </div>
            <div className="stat" style={{ padding: '0.55rem 0.65rem' }}>
              <span className="meta">{ui.pollingJitter}</span>
              <strong>
                {formatNumber(lang, pollingStats.jitterMs, 2)} {ui.msUnit}
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* Dual Stick Vector Gauges */}
      <section className="pair" style={{ gap: '1rem', alignItems: 'stretch' }}>
        <StickGauge
          side="left"
          lang={lang}
          ui={ui}
          raw={leftRaw}
          output={leftOutput}
          drift={leftDrift}
          circularity={leftCircMetrics}
          trail={leftTrail}
          deadzonePercent={deadzonePercent}
          deadzoneMode={deadzoneMode}
          isSampling={samplingSide === 'left'}
          interactive={source === 'simulator'}
          onSteer={handleSteer}
          onStartSample={startRestSample}
          onClear={clearStick}
        />
        <StickGauge
          side="right"
          lang={lang}
          ui={ui}
          raw={rightRaw}
          output={rightOutput}
          drift={rightDrift}
          circularity={rightCircMetrics}
          trail={rightTrail}
          deadzonePercent={deadzonePercent}
          deadzoneMode={deadzoneMode}
          isSampling={samplingSide === 'right'}
          interactive={source === 'simulator'}
          onSteer={handleSteer}
          onStartSample={startRestSample}
          onClear={clearStick}
        />
      </section>

      {/* Compact SVG Color Legend */}
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.85rem', fontSize: '0.82rem', justifyContent: 'center' }}>
        <span className="row" style={{ gap: '0.3rem' }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#38bdf8', display: 'inline-block' }} />
          {ui.legendRaw}
        </span>
        <span className="row" style={{ gap: '0.3rem' }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#2dd4bf', display: 'inline-block' }} />
          {ui.legendOutput}
        </span>
        <span className="row" style={{ gap: '0.3rem' }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', border: '2px solid #f43f5e', display: 'inline-block' }} />
          {ui.legendRestGhost}
        </span>
        <span className="row" style={{ gap: '0.3rem' }}>
          <span style={{ width: 12, height: 0, borderTop: '2px dashed #f59e0b', display: 'inline-block' }} />
          {ui.legendDeadzone}
        </span>
        <span className="row" style={{ gap: '0.3rem' }}>
          <span style={{ width: 10, height: 10, borderRadius: '2px', background: '#10b981', display: 'inline-block' }} />
          {ui.legendCircGood}
        </span>
        <span className="row" style={{ gap: '0.3rem' }}>
          <span style={{ width: 10, height: 10, borderRadius: '2px', background: '#f59e0b', display: 'inline-block' }} />
          {ui.legendCircWarn}
        </span>
        <span className="row" style={{ gap: '0.3rem' }}>
          <span style={{ width: 10, height: 10, borderRadius: '2px', background: '#ef4444', display: 'inline-block' }} />
          {ui.legendCircBad}
        </span>
      </div>

      {/* Analog Triggers & Button Matrix */}
      <section className="panel stack" style={{ gap: '0.9rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.triggersTitle}</h3>
          <span className="meta">
            {source === 'simulator' ? ui.buttonsHintSim : ui.buttonsHintHardware}
          </span>
        </div>

        {/* L2 / R2 Analog Pressure Bars */}
        <div className="pair" style={{ gap: '0.85rem' }}>
          {[
            { key: 'left' as const, label: ui.leftTriggerLabel, code: buttonLegends[6]?.short ?? 'L2', val: leftTrigger },
            { key: 'right' as const, label: ui.rightTriggerLabel, code: buttonLegends[7]?.short ?? 'R2', val: rightTrigger },
          ].map((tr) => (
            <div key={tr.key} className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
              <div className="row" style={{ justifyContent: 'space-between', fontSize: '0.88rem' }}>
                <strong>
                  {tr.label} ({tr.code})
                </strong>
                <code className="output" dir="ltr" style={{ padding: '0.1rem 0.35rem', fontSize: '0.82rem' }}>
                  {formatNumber(lang, tr.val, 2)} · {formatPercent(lang, tr.val)}
                </code>
              </div>
              <div
                style={{
                  width: '100%',
                  height: '14px',
                  borderRadius: '999px',
                  background: '#e2e8f0',
                  overflow: 'hidden',
                  border: '1px solid #cbd5e1',
                }}
              >
                <div
                  style={{
                    width: `${Math.min(100, Math.max(0, tr.val * 100)).toFixed(1)}%`,
                    height: '100%',
                    background: tr.val > 0.75 ? '#047857' : tr.val > 0.2 ? '#0284c7' : '#64748b',
                    transition: 'width 60ms linear',
                  }}
                />
              </div>
              {source === 'simulator' && (
                <input
                  type="range"
                  aria-label={`${tr.label} (${tr.code})`}
                  min={0}
                  max={1}
                  step={0.01}
                  value={tr.val}
                  onChange={(e) => handleTriggerSlider(tr.key, Number(e.target.value))}
                />
              )}
            </div>
          ))}
        </div>

        {/* 17+ Standard Button Matrix */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
            gap: '0.45rem',
          }}
        >
          {buttonLegends.map((btn) => {
            const val = buttonValues[btn.index] ?? 0;
            const pressed = val > 0.15;
            return (
              <button
                key={btn.index}
                type="button"
                aria-pressed={pressed}
                aria-label={`${btn.short} (${btn.index})`}
                onClick={() => {
                  if (source === 'simulator') handleToggleSimButton(btn.index);
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.15rem',
                  padding: '0.5rem 0.35rem',
                  borderRadius: '10px',
                  border: pressed ? '2px solid #047857' : '1px solid #cbd5e1',
                  background: pressed ? '#047857' : '#f8fafc',
                  color: pressed ? '#ffffff' : '#0f172a',
                  cursor: source === 'simulator' ? 'pointer' : 'default',
                  fontFamily: 'inherit',
                }}
              >
                <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>{btn.short}</span>
                <span style={{ fontSize: '0.72rem', opacity: pressed ? 0.92 : 0.65 }}>
                  B{btn.index} · {formatNumber(lang, val, 2)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 8-Sector Polar Circularity Breakdown Table */}
      <section className="panel stack" style={{ gap: '0.75rem' }}>
        <div className="row" style={{ gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <IconTable size={19} aria-hidden />
          <h3 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.sectorTableTitle}</h3>
        </div>
        <p className="meta" style={{ margin: 0 }}>{ui.sectorTableSubtitle}</p>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colSector}</th>
                <th>{ui.colLeftRadius}</th>
                <th>{ui.colLeftErr}</th>
                <th>{ui.colLeftGrade}</th>
                <th>{ui.colRightRadius}</th>
                <th>{ui.colRightErr}</th>
                <th>{ui.colRightGrade}</th>
                <th>{ui.colSamples}</th>
              </tr>
            </thead>
            <tbody>
              {leftCircMetrics.sectors.map((ls, idx) => {
                const rs = rightCircMetrics.sectors[idx];
                return (
                  <tr key={ls.sector}>
                    <td dir="ltr">
                      <strong>
                        {formatNumber(lang, ls.angleDeg, 0)}
                        {ui.degUnit}
                      </strong>
                    </td>
                    <td dir="ltr">
                      {ls.samples > 0 ? formatNumber(lang, ls.maxRadius, 3) : '—'}
                    </td>
                    <td dir="ltr">
                      {ls.samples > 0
                        ? `${formatSigned(lang, ls.errorPercent, 2)}${ui.percentUnit}`
                        : '—'}
                    </td>
                    <td style={{ color: circularityColor(ls.grade), fontWeight: 600 }}>
                      {getCircLabel(ui, ls.grade)}
                    </td>
                    <td dir="ltr">
                      {rs && rs.samples > 0 ? formatNumber(lang, rs.maxRadius, 3) : '—'}
                    </td>
                    <td dir="ltr">
                      {rs && rs.samples > 0
                        ? `${formatSigned(lang, rs.errorPercent, 2)}${ui.percentUnit}`
                        : '—'}
                    </td>
                    <td style={{ color: circularityColor(rs?.grade ?? 'empty'), fontWeight: 600 }}>
                      {getCircLabel(ui, rs?.grade ?? 'empty')}
                    </td>
                    <td dir="ltr">
                      {ls.samples} / {rs?.samples ?? 0}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* JSON Diagnostic Report Export */}
      <section className="panel stack" style={{ gap: '0.75rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.reportTitle}</h3>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <Copy text={reportJson} common={common} />
            <Download
              common={common}
              text={reportJson}
              name="gamepad-diagnostic-report.json"
              type="application/json"
            />
          </div>
        </div>
        <p className="meta" style={{ margin: 0 }}>{ui.reportHint}</p>
        <pre
          className="output"
          dir="ltr"
          style={{
            maxHeight: '220px',
            overflow: 'auto',
            margin: 0,
            fontSize: '0.78rem',
            lineHeight: 1.45,
          }}
        >
          {reportJson}
        </pre>
      </section>

      <p className="meta" style={{ margin: 0, textAlign: 'center' }}>
        {ui.privacyNote}
      </p>
    </div>
  );
}
