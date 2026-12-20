import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  IconCube,
  IconPlayerPause,
  IconPlayerPlay,
  IconRestore,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  CUBE_PRESETS,
  MAX_DIM,
  MAX_EXPLODE,
  MAX_OPACITY,
  MAX_PERSPECTIVE,
  MAX_ROTATE,
  MAX_SPIN_DURATION,
  MIN_DIM,
  MIN_EXPLODE,
  MIN_OPACITY,
  MIN_PERSPECTIVE,
  MIN_ROTATE,
  MIN_SPIN_DURATION,
  TRUE_ISOMETRIC_X,
  TRUE_ISOMETRIC_Y,
  applyPreset,
  buildCubeTransformCss,
  buildDownloadHtmlDocument,
  clamp,
  computeBoxMetrics,
  computeFaceGeometries,
  computeTransformMatrix,
  createDefaultState,
  formatMatrix3d,
  formatOutput,
  generateCssCode,
  hexToRgba,
  isValidHexColor,
  matrixToRows,
  roundTo,
  utf8ByteLength,
  validateCubeState,
  wrapAngle,
  type CubeColors,
  type CubeErrorCode,
  type CubeState,
  type FaceId,
  type OutputTab,
  type PresetId,
} from './cube3d';

type DragOrigin = {
  pointerId: number;
  startX: number;
  startY: number;
  baseRotateX: number;
  baseRotateY: number;
};

function getPresetLabel(ui: Record<string, string>, id: PresetId): string {
  switch (id) {
    case 'true-isometric':
      return ui.presetTrueIsometric;
    case 'dimetric-stack':
      return ui.presetDimetricStack;
    case 'floating-monolith':
      return ui.presetFloatingMonolith;
    case 'exploded-wireframe':
      return ui.presetExplodedWireframe;
    case 'glass-prism':
      return ui.presetGlassPrism;
    case 'packaging-box':
      return ui.presetPackagingBox;
    case 'flat-card-tilt':
      return ui.presetFlatCardTilt;
    case 'retro-terminal':
      return ui.presetRetroTerminal;
    default:
      return ui.presetTrueIsometric;
  }
}

function getFaceLabels(ui: Record<string, string>): Record<FaceId, string> {
  return {
    front: ui.faceFront,
    back: ui.faceBack,
    right: ui.faceRight,
    left: ui.faceLeft,
    top: ui.faceTop,
    bottom: ui.faceBottom,
  };
}

function getErrorLabel(ui: Record<string, string>, code: CubeErrorCode): string {
  switch (code) {
    case 'INVALID_NUMBER':
      return ui.errInvalidNumber;
    case 'DIM_OUT_OF_RANGE':
      return ui.errDimOutOfRange;
    case 'PERSPECTIVE_OUT_OF_RANGE':
      return ui.errPerspectiveOutOfRange;
    case 'ROTATION_OUT_OF_RANGE':
      return ui.errRotationOutOfRange;
    case 'EXPLODE_OUT_OF_RANGE':
      return ui.errExplodeOutOfRange;
    case 'OPACITY_OUT_OF_RANGE':
      return ui.errOpacityOutOfRange;
    case 'INVALID_COLOR':
      return ui.errInvalidColor;
    case 'INVALID_DURATION':
      return ui.errInvalidDuration;
    default:
      return ui.errInvalidNumber;
  }
}

function getContrastText(hex: string): string {
  const clean = hex.trim().replace('#', '');
  if (clean.length !== 6 || !/^[0-9a-fA-F]{6}$/.test(clean)) return '#f8fafc';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.58 ? '#0f172a' : '#f8fafc';
}

export default function App({ lang, ui, common }: AppProps) {
  const [state, setState] = useState<CubeState>(() => createDefaultState());
  const [outputTab, setOutputTab] = useState<OutputTab>('css');
  const [includeKeyframes, setIncludeKeyframes] = useState<boolean>(false);
  const [dragging, setDragging] = useState<boolean>(false);
  const [actionError, setActionError] = useState<CubeErrorCode | null>(null);

  const dragRef = useRef<DragOrigin | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  const faceLabels = useMemo(() => getFaceLabels(ui), [ui]);

  // Smooth orbit animation when autoSpin is enabled (paused while pointer dragging)
  useEffect(() => {
    if (!state.autoSpin || dragging) {
      lastFrameRef.current = null;
      return;
    }
    let rafId = 0;
    const step = (timestamp: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = timestamp;
      }
      const dt = Math.min(0.1, (timestamp - lastFrameRef.current) / 1000);
      lastFrameRef.current = timestamp;
      setState((prev) => {
        if (!prev.autoSpin) return prev;
        const degPerSec = 360 / Math.max(MIN_SPIN_DURATION, prev.spinDuration);
        return {
          ...prev,
          presetId: null,
          rotateY: wrapAngle(prev.rotateY + degPerSec * dt),
        };
      });
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      lastFrameRef.current = null;
    };
  }, [state.autoSpin, dragging]);

  const validation = useMemo(() => validateCubeState(state), [state]);
  const errorCode: CubeErrorCode | null = actionError ?? (!validation.ok ? validation.error : null);

  const faces = useMemo(() => computeFaceGeometries(state), [state]);
  const transformCss = useMemo(() => buildCubeTransformCss(state), [state]);
  const transformMatrix = useMemo(() => computeTransformMatrix(state), [state]);
  const matrixRows = useMemo(() => matrixToRows(transformMatrix), [transformMatrix]);
  const matrixExpr = useMemo(() => formatMatrix3d(transformMatrix, 6), [transformMatrix]);
  const metrics = useMemo(() => computeBoxMetrics(state), [state]);

  const cssForSize = useMemo(
    () => generateCssCode(state, { includeKeyframes: state.autoSpin || includeKeyframes }),
    [state, includeKeyframes],
  );
  const cssBytes = useMemo(() => utf8ByteLength(cssForSize), [cssForSize]);

  const outputCode = useMemo(
    () =>
      formatOutput(state, outputTab, {
        includeKeyframes: outputTab === 'css' ? includeKeyframes || state.autoSpin : false,
        faceLabels,
      }),
    [state, outputTab, includeKeyframes, faceLabels],
  );

  const downloadCss = useMemo(
    () =>
      generateCssCode(state, {
        includeKeyframes: includeKeyframes || state.autoSpin,
        includeHeader: ui.downloadHeader,
      }),
    [state, includeKeyframes, ui.downloadHeader],
  );

  const downloadHtml = useMemo(
    () => buildDownloadHtmlDocument(state, ui.downloadTitle, faceLabels),
    [state, ui.downloadTitle, faceLabels],
  );

  // Keep large boxes comfortably framed inside the responsive stage container
  const stageScale = useMemo(() => {
    const maxExtent = Math.max(state.width, state.height, state.depth) + state.explode * 2;
    if (maxExtent <= 185) return 1;
    return clamp(185 / maxExtent, 0.48, 1);
  }, [state.width, state.height, state.depth, state.explode]);

  const handleSelectPreset = (presetId: PresetId) => {
    setActionError(null);
    const next = applyPreset(presetId);
    setState(next);
  };

  const handleSnapIsometric = () => {
    setActionError(null);
    setState((prev) => ({
      ...prev,
      presetId: null,
      projection: 'orthographic',
      rotateX: TRUE_ISOMETRIC_X,
      rotateY: TRUE_ISOMETRIC_Y,
      rotateZ: 0,
      autoSpin: false,
    }));
  };

  const handleReset = () => {
    setActionError(null);
    setState(createDefaultState());
    setOutputTab('css');
    setIncludeKeyframes(false);
  };

  const handleColorChange = (channel: keyof CubeColors, value: string) => {
    if (!isValidHexColor(value)) {
      setActionError('INVALID_COLOR');
      return;
    }
    setActionError(null);
    setState((prev) => ({
      ...prev,
      presetId: null,
      colors: {
        ...prev.colors,
        [channel]: value.toLowerCase(),
      },
    }));
  };

  const handleStagePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        baseRotateX: state.rotateX,
        baseRotateY: state.rotateY,
      };
      setDragging(true);
    },
    [state.rotateX, state.rotateY],
  );

  const handleStagePointerMove = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const origin = dragRef.current;
    if (!origin || origin.pointerId !== e.pointerId) return;
    const dx = e.clientX - origin.startX;
    const dy = e.clientY - origin.startY;
    const sensitivity = 0.55;
    const nextY = clamp(roundTo(origin.baseRotateY + dx * sensitivity, 1), MIN_ROTATE, MAX_ROTATE);
    const nextX = clamp(roundTo(origin.baseRotateX - dy * sensitivity, 1), MIN_ROTATE, MAX_ROTATE);
    setActionError(null);
    setState((prev) => ({
      ...prev,
      presetId: null,
      rotateX: nextX,
      rotateY: nextY,
    }));
  }, []);

  const handleStagePointerUp = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const origin = dragRef.current;
    if (!origin || origin.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setDragging(false);
  }, []);

  const handleStageKeyDown = useCallback((e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      setActionError(null);
      setState(createDefaultState());
      return;
    }
    const step = e.shiftKey ? 15 : 5;
    let dX = 0;
    let dY = 0;
    if (e.key === 'ArrowLeft') dY = -step;
    else if (e.key === 'ArrowRight') dY = step;
    else if (e.key === 'ArrowUp') dX = step;
    else if (e.key === 'ArrowDown') dX = -step;
    else return;
    e.preventDefault();
    setActionError(null);
    setState((prev) => ({
      ...prev,
      presetId: null,
      rotateX: clamp(roundTo(prev.rotateX + dX, 1), MIN_ROTATE, MAX_ROTATE),
      rotateY: clamp(roundTo(prev.rotateY + dY, 1), MIN_ROTATE, MAX_ROTATE),
    }));
  }, []);

  const formattedDimStat = `${formatNumber(lang, Math.round(state.width))} × ${formatNumber(lang, Math.round(state.height))} × ${formatNumber(lang, Math.round(state.depth))} ${ui.unitPx}`;
  const formattedRotStat = `${formatNumber(lang, roundTo(state.rotateX, 1))}${ui.unitDeg} / ${formatNumber(lang, roundTo(state.rotateY, 1))}${ui.unitDeg} / ${formatNumber(lang, roundTo(state.rotateZ, 1))}${ui.unitDeg}`;
  const formattedPerspectiveStat =
    state.projection === 'orthographic'
      ? ui.statPerspectiveOrtho
      : `${formatNumber(lang, Math.round(state.perspective))} ${ui.unitPx}`;
  const formattedBytesStat = `${formatNumber(lang, cssBytes)} ${ui.unitBytes}`;

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="meta">{ui.presetsHeading}</div>
          <div className="actions">
            {CUBE_PRESETS.map((preset) => {
              const active = state.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => handleSelectPreset(preset.id)}
                >
                  {getPresetLabel(ui, preset.id)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.dimensionsHeading}</span>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={17} aria-hidden />
              {ui.resetViewBtn}
            </button>
          </div>

          <Range
            label={ui.widthLabel}
            value={Math.round(state.width)}
            min={MIN_DIM}
            max={MAX_DIM}
            step={2}
            unit={` ${ui.unitPx}`}
            onChange={(v) => {
              setActionError(null);
              setState((prev) => ({ ...prev, presetId: null, width: v }));
            }}
          />
          <Range
            label={ui.heightLabel}
            value={Math.round(state.height)}
            min={MIN_DIM}
            max={MAX_DIM}
            step={2}
            unit={` ${ui.unitPx}`}
            onChange={(v) => {
              setActionError(null);
              setState((prev) => ({ ...prev, presetId: null, height: v }));
            }}
          />
          <Range
            label={ui.depthLabel}
            value={Math.round(state.depth)}
            min={MIN_DIM}
            max={MAX_DIM}
            step={2}
            unit={` ${ui.unitPx}`}
            onChange={(v) => {
              setActionError(null);
              setState((prev) => ({ ...prev, presetId: null, depth: v }));
            }}
          />
        </div>

        <div className="panel stack">
          <div className="meta">{ui.cameraHeading}</div>
          <div className="meta" style={{ fontSize: '0.85em' }}>
            {ui.projectionLabel}
          </div>
          <div className="actions">
            <button
              type="button"
              className={state.projection === 'orthographic' ? 'btn primary' : 'btn'}
              aria-pressed={state.projection === 'orthographic'}
              onClick={() =>
                setState((prev) => ({ ...prev, presetId: null, projection: 'orthographic' }))
              }
            >
              {ui.projOrthographic}
            </button>
            <button
              type="button"
              className={state.projection === 'perspective' ? 'btn primary' : 'btn'}
              aria-pressed={state.projection === 'perspective'}
              onClick={() =>
                setState((prev) => ({ ...prev, presetId: null, projection: 'perspective' }))
              }
            >
              {ui.projPerspective}
            </button>
          </div>

          {state.projection === 'perspective' && (
            <Range
              label={ui.perspectiveLabel}
              value={Math.round(state.perspective)}
              min={MIN_PERSPECTIVE}
              max={MAX_PERSPECTIVE}
              step={10}
              unit={` ${ui.unitPx}`}
              onChange={(v) => {
                setActionError(null);
                setState((prev) => ({ ...prev, presetId: null, perspective: v }));
              }}
            />
          )}

          <Range
            label={ui.rotateXLabel}
            value={roundTo(state.rotateX, 1)}
            min={MIN_ROTATE}
            max={MAX_ROTATE}
            step={0.5}
            unit={ui.unitDeg}
            onChange={(v) => {
              setActionError(null);
              setState((prev) => ({ ...prev, presetId: null, rotateX: v }));
            }}
          />
          <Range
            label={ui.rotateYLabel}
            value={roundTo(state.rotateY, 1)}
            min={MIN_ROTATE}
            max={MAX_ROTATE}
            step={0.5}
            unit={ui.unitDeg}
            onChange={(v) => {
              setActionError(null);
              setState((prev) => ({ ...prev, presetId: null, rotateY: v }));
            }}
          />
          <Range
            label={ui.rotateZLabel}
            value={roundTo(state.rotateZ, 1)}
            min={MIN_ROTATE}
            max={MAX_ROTATE}
            step={0.5}
            unit={ui.unitDeg}
            onChange={(v) => {
              setActionError(null);
              setState((prev) => ({ ...prev, presetId: null, rotateZ: v }));
            }}
          />
          <Range
            label={ui.explodeLabel}
            value={Math.round(state.explode)}
            min={MIN_EXPLODE}
            max={MAX_EXPLODE}
            step={1}
            unit={` ${ui.unitPx}`}
            onChange={(v) => {
              setActionError(null);
              setState((prev) => ({ ...prev, presetId: null, explode: v }));
            }}
          />

          <div className="actions">
            <button type="button" className="btn" onClick={handleSnapIsometric}>
              <IconCube size={17} aria-hidden />
              {ui.snapIsoBtn}
            </button>
            <button
              type="button"
              className={state.autoSpin ? 'btn primary' : 'btn'}
              aria-pressed={state.autoSpin}
              onClick={() =>
                setState((prev) => ({ ...prev, presetId: null, autoSpin: !prev.autoSpin }))
              }
            >
              {state.autoSpin ? (
                <IconPlayerPause size={17} aria-hidden />
              ) : (
                <IconPlayerPlay size={17} aria-hidden />
              )}
              {ui.autoSpinLabel}
            </button>
          </div>

          {state.autoSpin && (
            <Range
              label={ui.spinDurationLabel}
              value={roundTo(state.spinDuration, 1)}
              min={MIN_SPIN_DURATION}
              max={MAX_SPIN_DURATION}
              step={0.5}
              unit={` ${ui.unitSec}`}
              onChange={(v) => {
                setActionError(null);
                setState((prev) => ({ ...prev, spinDuration: v }));
              }}
            />
          )}
        </div>

        <div className="panel stack">
          <div className="meta">{ui.appearanceHeading}</div>
          <Range
            label={ui.opacityLabel}
            value={roundTo(state.opacity, 2)}
            min={MIN_OPACITY}
            max={MAX_OPACITY}
            step={0.02}
            onChange={(v) => {
              setActionError(null);
              setState((prev) => ({ ...prev, presetId: null, opacity: v }));
            }}
          />

          <div className="stack" style={{ gap: 8 }}>
            <label className="row" style={{ justifyContent: 'flex-start', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={state.backfaceHidden}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    presetId: null,
                    backfaceHidden: e.target.checked,
                  }))
                }
              />
              <span className="meta">{ui.backfaceHiddenLabel}</span>
            </label>
            <label className="row" style={{ justifyContent: 'flex-start', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={state.showLabels}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, presetId: null, showLabels: e.target.checked }))
                }
              />
              <span className="meta">{ui.showLabelsLabel}</span>
            </label>
            <label className="row" style={{ justifyContent: 'flex-start', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={state.directionalShading}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    presetId: null,
                    directionalShading: e.target.checked,
                  }))
                }
              />
              <span className="meta">{ui.directionalShadingLabel}</span>
            </label>
            <label className="row" style={{ justifyContent: 'flex-start', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={state.wireframe}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, presetId: null, wireframe: e.target.checked }))
                }
              />
              <span className="meta">{ui.wireframeLabel}</span>
            </label>
          </div>

          <div className="meta">{ui.paletteHeading}</div>
          <div className="pair" style={{ gap: 10 }}>
            <label className="row" style={{ gap: 8 }}>
              <span className="meta">{ui.colorFrontLabel}</span>
              <input
                type="color"
                aria-label={ui.colorFrontLabel}
                value={state.colors.front}
                onChange={(e) => handleColorChange('front', e.target.value)}
                style={{ width: 38, height: 28, padding: 0, border: 'none', cursor: 'pointer' }}
              />
            </label>
            <label className="row" style={{ gap: 8 }}>
              <span className="meta">{ui.colorTopLabel}</span>
              <input
                type="color"
                aria-label={ui.colorTopLabel}
                value={state.colors.top}
                onChange={(e) => handleColorChange('top', e.target.value)}
                style={{ width: 38, height: 28, padding: 0, border: 'none', cursor: 'pointer' }}
              />
            </label>
            <label className="row" style={{ gap: 8 }}>
              <span className="meta">{ui.colorRightLabel}</span>
              <input
                type="color"
                aria-label={ui.colorRightLabel}
                value={state.colors.right}
                onChange={(e) => handleColorChange('right', e.target.value)}
                style={{ width: 38, height: 28, padding: 0, border: 'none', cursor: 'pointer' }}
              />
            </label>
            <label className="row" style={{ gap: 8 }}>
              <span className="meta">{ui.colorAccentLabel}</span>
              <input
                type="color"
                aria-label={ui.colorAccentLabel}
                value={state.colors.accent}
                onChange={(e) => handleColorChange('accent', e.target.value)}
                style={{ width: 38, height: 28, padding: 0, border: 'none', cursor: 'pointer' }}
              />
            </label>
          </div>
        </div>

        {errorCode && <p role="alert">{getErrorLabel(ui, errorCode)}</p>}
      </div>

      <div className="stack">
        <div className="panel stack">
          <div
            role="group"
            tabIndex={0}
            aria-label={ui.stageAriaLabel}
            dir="ltr"
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
            onKeyDown={handleStageKeyDown}
            style={{
              position: 'relative',
              width: '100%',
              minHeight: 340,
              display: 'grid',
              placeItems: 'center',
              overflow: 'hidden',
              borderRadius: 12,
              cursor: dragging ? 'grabbing' : 'grab',
              touchAction: 'none',
              userSelect: 'none',
              background:
                'radial-gradient(circle at 50% 42%, rgba(59, 130, 246, 0.14), rgba(15, 23, 42, 0.04) 68%)',
              backgroundImage:
                'radial-gradient(circle at 50% 42%, rgba(59, 130, 246, 0.16), transparent 64%), linear-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
              backgroundSize: '100% 100%, 28px 28px, 28px 28px',
              border: '1px solid rgba(148, 163, 184, 0.25)',
            }}
          >
            {/* Outer scale keeps oversized boxes framed inside narrow 320px viewports */}
            <div
              style={{
                transform: `scale(${roundTo(stageScale, 3)})`,
                transformOrigin: 'center center',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <div
                style={{
                  width: Math.round(state.width),
                  height: Math.round(state.height),
                  perspective:
                    state.projection === 'perspective'
                      ? `${Math.round(state.perspective)}px`
                      : 'none',
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    height: '100%',
                    transformStyle: 'preserve-3d',
                    transform: transformCss,
                    transition: dragging || state.autoSpin ? 'none' : 'transform 120ms ease-out',
                  }}
                >
                  {faces.map((face) => {
                    const bgColor = hexToRgba(face.shadedHex, state.opacity);
                    const borderColor = state.wireframe
                      ? state.colors.accent
                      : hexToRgba(state.colors.accent, 0.42);
                    const textColor = state.wireframe
                      ? state.colors.accent
                      : getContrastText(face.shadedHex);

                    return (
                      <div
                        key={face.id}
                        style={{
                          position: 'absolute',
                          left: face.offsetX,
                          top: face.offsetY,
                          width: Math.round(face.width),
                          height: Math.round(face.height),
                          transform: face.transform,
                          backfaceVisibility: state.backfaceHidden ? 'hidden' : 'visible',
                          display: 'grid',
                          placeItems: 'center',
                          boxSizing: 'border-box',
                          backgroundColor: bgColor,
                          border: state.wireframe
                            ? `2px solid ${borderColor}`
                            : `1px solid ${borderColor}`,
                          boxShadow: state.wireframe
                            ? `inset 0 0 18px ${hexToRgba(state.colors.accent, 0.2)}`
                            : `inset 0 0 24px ${hexToRgba('#ffffff', 0.08)}`,
                          color: textColor,
                          fontSize: 13,
                          fontWeight: 600,
                          letterSpacing: '0.04em',
                          textTransform: 'uppercase',
                          pointerEvents: 'none',
                        }}
                      >
                        {state.showLabels ? faceLabels[face.id] : ''}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <p className="meta" style={{ textAlign: 'center', margin: 0 }}>
            {ui.stageHint}
          </p>

          <div className="pair">
            <div className="stat">
              <span>{ui.statDimensions}</span>
              <strong dir="ltr">{formattedDimStat}</strong>
            </div>
            <div className="stat">
              <span>{ui.statRotation}</span>
              <strong dir="ltr">{formattedRotStat}</strong>
            </div>
            <div className="stat">
              <span>{ui.statPerspective}</span>
              <strong dir="ltr">{formattedPerspectiveStat}</strong>
            </div>
            <div className="stat">
              <span>{ui.statCssBytes}</span>
              <strong dir="ltr">{formattedBytesStat}</strong>
            </div>
          </div>

          <div className="meta">{ui.metricsHeading}</div>
          <div className="row" style={{ flexWrap: 'wrap', gap: 16 }}>
            <span className="meta">
              {ui.metricVolume}:{' '}
              <strong dir="ltr">
                {formatNumber(lang, metrics.volumePx3)} {ui.unitPx3}
              </strong>
            </span>
            <span className="meta">
              {ui.metricSurfaceArea}:{' '}
              <strong dir="ltr">
                {formatNumber(lang, metrics.surfaceAreaPx2)} {ui.unitPx2}
              </strong>
            </span>
            <span className="meta">
              {ui.metricDiagonal}:{' '}
              <strong dir="ltr">
                {formatNumber(lang, metrics.diagonalPx)} {ui.unitPx}
              </strong>
            </span>
          </div>
        </div>

        <div className="panel stack">
          <div className="meta">{ui.outputHeading}</div>
          <div className="actions" role="tablist" aria-label={ui.outputHeading}>
            <button
              type="button"
              role="tab"
              aria-selected={outputTab === 'css'}
              className={outputTab === 'css' ? 'btn primary' : 'btn'}
              onClick={() => setOutputTab('css')}
            >
              {ui.tabCss}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={outputTab === 'html'}
              className={outputTab === 'html' ? 'btn primary' : 'btn'}
              onClick={() => setOutputTab('html')}
            >
              {ui.tabHtml}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={outputTab === 'matrix'}
              className={outputTab === 'matrix' ? 'btn primary' : 'btn'}
              onClick={() => setOutputTab('matrix')}
            >
              {ui.tabMatrix}
            </button>
          </div>

          {outputTab === 'css' && (
            <label className="row" style={{ justifyContent: 'flex-start', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={includeKeyframes || state.autoSpin}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIncludeKeyframes(checked);
                  if (!checked && state.autoSpin) {
                    setState((prev) => ({ ...prev, presetId: null, autoSpin: false }));
                  }
                }}
              />
              <span className="meta">{ui.includeKeyframesLabel}</span>
            </label>
          )}

          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              overflowWrap: 'anywhere',
            }}
          >
            <code>{outputCode}</code>
          </pre>

          {outputTab === 'matrix' && (
            <div className="stack" style={{ gap: 8 }}>
              <div className="meta">{ui.matrixTableHeading}</div>
              <div className="table-scroll">
                <table dir="ltr">
                  <thead>
                    <tr>
                      <th>{ui.rowLabel}</th>
                      <th>c1</th>
                      <th>c2</th>
                      <th>c3</th>
                      <th>c4</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matrixRows.map((row, rowIdx) => (
                      <tr key={rowIdx}>
                        <td>{rowIdx + 1}</td>
                        {row.map((val, colIdx) => (
                          <td key={colIdx}>{roundTo(val, 5)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <code className="output" dir="ltr" style={{ wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
                {matrixExpr}
              </code>
            </div>
          )}

          <div className="actions">
            <Copy common={common} text={outputCode}>
              {ui.copyCodeBtn}
            </Copy>
            <Download common={common} text={downloadCss} name="css-3d-cube.css" type="text/css" />
            <Download
              common={common}
              text={downloadHtml}
              name="css-3d-cube.html"
              type="text/html"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
