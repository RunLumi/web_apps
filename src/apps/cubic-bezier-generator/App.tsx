import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { IconArrowsExchange, IconPlayerPlay, IconRestore } from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_DURATION_MS,
  DEFAULT_POINTS,
  DURATION_MAX,
  DURATION_MIN,
  PRESETS,
  X_MAX,
  X_MIN,
  Y_MAX,
  Y_MIN,
  bezierMatches,
  clampCoord,
  formatCoord,
  formatCssSnippets,
  matchPreset,
  reverseBezier,
  sampleCurve,
  type BezierErrorCode,
  type BezierPoints,
  type PresetId,
} from './bezier';

// SVG logical coordinate system: unit square (0,0)-(1,1) inside full y ∈ [-0.6, 1.6]
const UNIT = 160;
const PAD_X = 48;
const PAD_Y = 20;
const SVG_W = PAD_X + UNIT + PAD_X; // 256
const SVG_H = PAD_Y + (Y_MAX - Y_MIN) * UNIT + PAD_Y; // 392

function toSvgX(x: number): number {
  return PAD_X + x * UNIT;
}

function toSvgY(y: number): number {
  return PAD_Y + (Y_MAX - y) * UNIT;
}

function fromSvgX(sx: number): number {
  return Math.round(clampCoord((sx - PAD_X) / UNIT, X_MIN, X_MAX) * 100) / 100;
}

function fromSvgY(sy: number): number {
  return Math.round(clampCoord(Y_MAX - (sy - PAD_Y) / UNIT, Y_MIN, Y_MAX) * 100) / 100;
}

const PRESET_UI_KEYS: Record<PresetId, string> = {
  ease: 'presetEase',
  'ease-in': 'presetEaseIn',
  'ease-out': 'presetEaseOut',
  'ease-in-out': 'presetEaseInOut',
  linear: 'presetLinear',
  'ease-out-back': 'presetEaseOutBack',
  'snappy-ui': 'presetSnappyUi',
  'smooth-decel': 'presetSmoothDecel',
  'material-standard': 'presetMaterialStandard',
};

const ERROR_UI_KEYS: Record<BezierErrorCode, string> = {
  INVALID_NUMBER: 'errInvalidNumber',
  X_OUT_OF_RANGE: 'errXOutOfRange',
  Y_OUT_OF_RANGE: 'errYOutOfRange',
  DURATION_OUT_OF_RANGE: 'errDurationOutOfRange',
};

export default function App({ ui, common }: AppProps) {
  const [points, setPoints] = useState<BezierPoints>(DEFAULT_POINTS);
  const [durationMs, setDurationMs] = useState<number>(DEFAULT_DURATION_MS);
  const [dragging, setDragging] = useState<'p1' | 'p2' | null>(null);
  const [hasPlayed, setHasPlayed] = useState(false);
  const [isAtEnd, setIsAtEnd] = useState(false);
  const [transitionActive, setTransitionActive] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const cancelPendingFrames = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => cancelPendingFrames, [cancelPendingFrames]);

  const sampleResult = useMemo(() => sampleCurve(points, 60), [points]);
  const snippetsResult = useMemo(
    () => formatCssSnippets(points, durationMs),
    [points, durationMs],
  );
  const activePreset = useMemo(() => matchPreset(points), [points]);

  const errorCode: BezierErrorCode | null = !sampleResult.ok
    ? sampleResult.error
    : !snippetsResult.ok
      ? snippetsResult.error
      : null;

  const triggerReplay = useCallback(() => {
    cancelPendingFrames();
    setHasPlayed(true);
    setTransitionActive(false);
    setIsAtEnd(false);

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = requestAnimationFrame(() => {
        setTransitionActive(true);
        setIsAtEnd(true);
        rafRef.current = null;
      });
    });
  }, [cancelPendingFrames]);

  const updatePointFromEvent = useCallback(
    (handle: 'p1' | 'p2', clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return;
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const local = pt.matrixTransform(ctm.inverse());
      const nx = fromSvgX(local.x);
      const ny = fromSvgY(local.y);
      setPoints((prev) =>
        handle === 'p1' ? { ...prev, x1: nx, y1: ny } : { ...prev, x2: nx, y2: ny },
      );
    },
    [],
  );

  const handlePointerDown = useCallback(
    (handle: 'p1' | 'p2') => (e: PointerEvent<SVGCircleElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(handle);
      updatePointFromEvent(handle, e.clientX, e.clientY);
    },
    [updatePointFromEvent],
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent<SVGSVGElement>) => {
      if (!dragging) return;
      updatePointFromEvent(dragging, e.clientX, e.clientY);
    },
    [dragging, updatePointFromEvent],
  );

  const handlePointerUp = useCallback(() => {
    setDragging(null);
  }, []);

  const handleHandleKeyDown = useCallback(
    (handle: 'p1' | 'p2') => (e: KeyboardEvent<SVGCircleElement>) => {
      const step = e.shiftKey ? 0.1 : 0.01;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowLeft') dx = -step;
      else if (e.key === 'ArrowRight') dx = step;
      else if (e.key === 'ArrowUp') dy = step;
      else if (e.key === 'ArrowDown') dy = -step;
      else return;

      e.preventDefault();
      setPoints((prev) => {
        if (handle === 'p1') {
          return {
            ...prev,
            x1: Math.round(clampCoord(prev.x1 + dx, X_MIN, X_MAX) * 100) / 100,
            y1: Math.round(clampCoord(prev.y1 + dy, Y_MIN, Y_MAX) * 100) / 100,
          };
        }
        return {
          ...prev,
          x2: Math.round(clampCoord(prev.x2 + dx, X_MIN, X_MAX) * 100) / 100,
          y2: Math.round(clampCoord(prev.y2 + dy, Y_MIN, Y_MAX) * 100) / 100,
        };
      });
    },
    [],
  );

  const handleReverse = useCallback(() => {
    const reversed = reverseBezier(points);
    if (reversed.ok) {
      setPoints(reversed.value);
    }
  }, [points]);

  const handleReset = useCallback(() => {
    cancelPendingFrames();
    setPoints(DEFAULT_POINTS);
    setDurationMs(DEFAULT_DURATION_MS);
    setHasPlayed(false);
    setTransitionActive(false);
    setIsAtEnd(false);
  }, [cancelPendingFrames]);

  const p0x = toSvgX(0);
  const p0y = toSvgY(0);
  const p1x = toSvgX(points.x1);
  const p1y = toSvgY(points.y1);
  const p2x = toSvgX(points.x2);
  const p2y = toSvgY(points.y2);
  const p3x = toSvgX(1);
  const p3y = toSvgY(1);

  const curvePath = `M ${p0x} ${p0y} C ${p1x} ${p1y}, ${p2x} ${p2y}, ${p3x} ${p3y}`;
  const functionValue = snippetsResult.ok ? snippetsResult.value.functionValue : '';
  const timingDecl = snippetsResult.ok ? snippetsResult.value.timingDeclaration : '';
  const transitionDecl = snippetsResult.ok ? snippetsResult.value.transitionDeclaration : '';
  const matchedKeyword = snippetsResult.ok ? snippetsResult.value.matchedKeyword : null;

  const trackTransform = isAtEnd ? 'translateX(100%)' : 'translateX(0%)';
  const customTransition = transitionActive
    ? `transform ${durationMs}ms ${functionValue}`
    : 'none';
  const linearTransition = transitionActive
    ? `transform ${durationMs}ms linear`
    : 'none';

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="meta">{ui.presetsLabel}</div>
          <div className="actions">
            {PRESETS.map((preset) => {
              const selected = bezierMatches(points, preset.points);
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={selected ? 'btn primary' : 'btn'}
                  aria-pressed={selected}
                  onClick={() => setPoints(preset.points)}
                >
                  {ui[PRESET_UI_KEYS[preset.id]]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="panel stack">
          <Range
            label={ui.x1Label}
            min={X_MIN}
            max={X_MAX}
            step={0.01}
            value={points.x1}
            onChange={(v) => setPoints((prev) => ({ ...prev, x1: v }))}
          />
          <Range
            label={ui.y1Label}
            min={Y_MIN}
            max={Y_MAX}
            step={0.01}
            value={points.y1}
            onChange={(v) => setPoints((prev) => ({ ...prev, y1: v }))}
          />
          <Range
            label={ui.x2Label}
            min={X_MIN}
            max={X_MAX}
            step={0.01}
            value={points.x2}
            onChange={(v) => setPoints((prev) => ({ ...prev, x2: v }))}
          />
          <Range
            label={ui.y2Label}
            min={Y_MIN}
            max={Y_MAX}
            step={0.01}
            value={points.y2}
            onChange={(v) => setPoints((prev) => ({ ...prev, y2: v }))}
          />
          <Range
            label={ui.durationLabel}
            min={DURATION_MIN}
            max={DURATION_MAX}
            step={50}
            value={durationMs}
            unit={` ${ui.msUnit}`}
            onChange={setDurationMs}
          />
          <div className="actions">
            <button type="button" className="btn" onClick={handleReverse}>
              <IconArrowsExchange size={18} aria-hidden />
              {ui.reverseBtn}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={18} aria-hidden />
              {common.reset}
            </button>
          </div>
        </div>

        {errorCode && <p role="alert">{ui[ERROR_UI_KEYS[errorCode]]}</p>}
      </div>

      <div className="stack">
        <div className="panel stack">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            role="group"
            aria-label={ui.graphLabel}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              width: '100%',
              maxWidth: 320,
              height: 'auto',
              display: 'block',
              margin: '0 auto',
              touchAction: 'none',
              userSelect: 'none',
              cursor: dragging ? 'grabbing' : 'default',
            }}
          >
            {/* Overshoot bands (y > 1 and y < 0) */}
            <rect
              x={p0x}
              y={toSvgY(Y_MAX)}
              width={UNIT}
              height={toSvgY(1) - toSvgY(Y_MAX)}
              fill="currentColor"
              fillOpacity={0.04}
            />
            <rect
              x={p0x}
              y={toSvgY(0)}
              width={UNIT}
              height={toSvgY(Y_MIN) - toSvgY(0)}
              fill="currentColor"
              fillOpacity={0.04}
            />

            {/* Unit square frame */}
            <rect
              x={p0x}
              y={p3y}
              width={UNIT}
              height={UNIT}
              fill="none"
              stroke="currentColor"
              strokeOpacity={0.28}
              strokeWidth={1.25}
            />

            {/* Interior grid lines at 0.25, 0.5, 0.75 */}
            {[0.25, 0.5, 0.75].map((tick) => (
              <g key={tick}>
                <line
                  x1={toSvgX(tick)}
                  y1={p3y}
                  x2={toSvgX(tick)}
                  y2={p0y}
                  stroke="currentColor"
                  strokeOpacity={0.1}
                  strokeWidth={1}
                />
                <line
                  x1={p0x}
                  y1={toSvgY(tick)}
                  x2={p3x}
                  y2={toSvgY(tick)}
                  stroke="currentColor"
                  strokeOpacity={0.1}
                  strokeWidth={1}
                />
              </g>
            ))}

            {/* Overshoot threshold dashed lines at y = 1 and y = 0 */}
            <line
              x1={p0x - 8}
              y1={p3y}
              x2={p3x + 8}
              y2={p3y}
              stroke="currentColor"
              strokeOpacity={0.35}
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <line
              x1={p0x - 8}
              y1={p0y}
              x2={p3x + 8}
              y2={p0y}
              stroke="currentColor"
              strokeOpacity={0.35}
              strokeDasharray="3 3"
              strokeWidth={1}
            />

            {/* Axis reference tick labels */}
            <text
              x={p0x - 8}
              y={toSvgY(1.5) + 4}
              fontSize={10}
              textAnchor="end"
              fill="currentColor"
              fillOpacity={0.55}
            >
              1.5
            </text>
            <text
              x={p0x - 8}
              y={p3y + 4}
              fontSize={10}
              textAnchor="end"
              fill="currentColor"
              fillOpacity={0.7}
            >
              1.0
            </text>
            <text
              x={p0x - 8}
              y={toSvgY(0.5) + 4}
              fontSize={10}
              textAnchor="end"
              fill="currentColor"
              fillOpacity={0.55}
            >
              0.5
            </text>
            <text
              x={p0x - 8}
              y={p0y + 4}
              fontSize={10}
              textAnchor="end"
              fill="currentColor"
              fillOpacity={0.7}
            >
              0.0
            </text>
            <text
              x={p0x - 8}
              y={toSvgY(-0.5) + 4}
              fontSize={10}
              textAnchor="end"
              fill="currentColor"
              fillOpacity={0.55}
            >
              -0.5
            </text>

            {/* Linear diagonal reference */}
            <line
              x1={p0x}
              y1={p0y}
              x2={p3x}
              y2={p3y}
              stroke="currentColor"
              strokeOpacity={0.25}
              strokeWidth={2}
              strokeDasharray="5 5"
            />

            {/* Control point tangent arms */}
            <line
              x1={p0x}
              y1={p0y}
              x2={p1x}
              y2={p1y}
              stroke="var(--blue, #2563eb)"
              strokeOpacity={0.6}
              strokeWidth={1.75}
            />
            <line
              x1={p3x}
              y1={p3y}
              x2={p2x}
              y2={p2y}
              stroke="var(--blue, #2563eb)"
              strokeOpacity={0.6}
              strokeWidth={1.75}
            />

            {/* Cubic bezier curve */}
            <path
              d={curvePath}
              fill="none"
              stroke="var(--blue, #2563eb)"
              strokeWidth={3.5}
              strokeLinecap="round"
            />

            {/* Fixed anchor endpoints P0 and P3 */}
            <circle cx={p0x} cy={p0y} r={4.5} fill="currentColor" fillOpacity={0.7} />
            <circle cx={p3x} cy={p3y} r={4.5} fill="currentColor" fillOpacity={0.7} />

            {/* Draggable handle P1 */}
            <circle
              cx={p1x}
              cy={p1y}
              r={18}
              fill="transparent"
              style={{ cursor: 'grab' }}
              onPointerDown={handlePointerDown('p1')}
            />
            <circle
              cx={p1x}
              cy={p1y}
              r={7.5}
              fill="#e11d48"
              stroke="#ffffff"
              strokeWidth={2.5}
              role="slider"
              tabIndex={0}
              aria-label={ui.p1HandleLabel}
              aria-valuemin={X_MIN}
              aria-valuemax={X_MAX}
              aria-valuenow={points.x1}
              aria-valuetext={`${formatCoord(points.x1)}, ${formatCoord(points.y1)}`}
              style={{ cursor: 'grab' }}
              onPointerDown={handlePointerDown('p1')}
              onKeyDown={handleHandleKeyDown('p1')}
            />

            {/* Draggable handle P2 */}
            <circle
              cx={p2x}
              cy={p2y}
              r={18}
              fill="transparent"
              style={{ cursor: 'grab' }}
              onPointerDown={handlePointerDown('p2')}
            />
            <circle
              cx={p2x}
              cy={p2y}
              r={7.5}
              fill="#0d9488"
              stroke="#ffffff"
              strokeWidth={2.5}
              role="slider"
              tabIndex={0}
              aria-label={ui.p2HandleLabel}
              aria-valuemin={X_MIN}
              aria-valuemax={X_MAX}
              aria-valuenow={points.x2}
              aria-valuetext={`${formatCoord(points.x2)}, ${formatCoord(points.y2)}`}
              style={{ cursor: 'grab' }}
              onPointerDown={handlePointerDown('p2')}
              onKeyDown={handleHandleKeyDown('p2')}
            />

            {/* Axis caption labels */}
            <text
              x={p0x + UNIT / 2}
              y={p0y + 18}
              fontSize={10}
              textAnchor="middle"
              fill="currentColor"
              fillOpacity={0.65}
            >
              {ui.axisTime}
            </text>
          </svg>

          {sampleResult.ok && (
            <div className="pair">
              <div className="stat">
                <span>{ui.statusLabel}</span>
                <strong>
                  {sampleResult.value.hasOvershoot ? ui.statusOvershoot : ui.statusStandard}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.minYLabel} / {ui.maxYLabel}</span>
                <strong dir="ltr">
                  {formatCoord(sampleResult.value.minY)} / {formatCoord(sampleResult.value.maxY)}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.keywordLabel}</span>
                <strong dir="ltr">
                  {matchedKeyword ?? (activePreset ? ui[PRESET_UI_KEYS[activePreset.id]] : ui.keywordNone)}
                </strong>
              </div>
            </div>
          )}
        </div>

        <div className="panel stack">
          <div className="row">
            <span className="meta">{ui.previewLabel}</span>
            <button type="button" className="btn primary" onClick={triggerReplay}>
              <IconPlayerPlay size={18} aria-hidden />
              {hasPlayed ? ui.replayBtn : ui.playBtn}
            </button>
          </div>

          <div className="stack" dir="ltr">
            <div className="row">
              <span className="meta">{ui.customTrack}</span>
              <span className="meta">{durationMs} {ui.msUnit}</span>
            </div>
            <div
              style={{
                position: 'relative',
                height: 36,
                paddingInline: 32,
                borderRadius: 10,
                background: 'rgba(128, 128, 128, 0.12)',
                display: 'flex',
                alignItems: 'center',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  height: 2,
                  background: 'rgba(128, 128, 128, 0.28)',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: -9,
                    right: 20,
                    left: 0,
                    height: 20,
                    transform: trackTransform,
                    transition: customTransition,
                    willChange: 'transform',
                  }}
                >
                  <div
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      background: 'var(--blue, #2563eb)',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="row">
              <span className="meta">{ui.linearTrack}</span>
              <span className="meta">{durationMs} {ui.msUnit}</span>
            </div>
            <div
              style={{
                position: 'relative',
                height: 36,
                paddingInline: 32,
                borderRadius: 10,
                background: 'rgba(128, 128, 128, 0.12)',
                display: 'flex',
                alignItems: 'center',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  height: 2,
                  background: 'rgba(128, 128, 128, 0.28)',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: -9,
                    right: 20,
                    left: 0,
                    height: 20,
                    transform: trackTransform,
                    transition: linearTransition,
                    willChange: 'transform',
                  }}
                >
                  <div
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      background: 'currentColor',
                      opacity: 0.65,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="panel stack">
          <span className="meta">{ui.timingLabel}</span>
          <code className="output" dir="ltr">
            {timingDecl}
          </code>
          <span className="meta">{ui.transitionLabel}</span>
          <code className="output" dir="ltr">
            {transitionDecl}
          </code>
          <div className="actions">
            <Copy common={common} text={timingDecl}>
              {ui.copyTiming}
            </Copy>
            <Copy common={common} text={transitionDecl}>
              {ui.copyTransition}
            </Copy>
          </div>
        </div>
      </div>
    </div>
  );
}
