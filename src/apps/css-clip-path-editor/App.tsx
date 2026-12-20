import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import {
  IconFlipHorizontal,
  IconFlipVertical,
  IconPlus,
  IconRestore,
  IconRotateClockwise2,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_SURFACE_COLOR,
  MAX_POLYGON_VERTICES,
  MIN_POLYGON_VERTICES,
  POLYGON_PRESETS,
  SHAPE_MODES,
  SNAP_OPTIONS,
  applyPreset,
  buildDownloadCss,
  clamp,
  computeBoundingBox,
  computeVisibleAreaRatio,
  createDefaultState,
  deleteVertex,
  findNearestEdge,
  formatClipPathValue,
  formatNum,
  formatOutput,
  getControlCount,
  hexToRgba,
  insertVertexAt,
  insertVertexMidpoint,
  matchPolygonPreset,
  mirrorHorizontal,
  mirrorVertical,
  rotate90CW,
  snapValue,
  updateVertex,
  validateClipState,
  type ClipErrorCode,
  type ClipState,
  type OutputTab,
  type PresetId,
  type ShapeMode,
  type SnapStep,
  type SurfaceMode,
} from './clippath';

const VIEW_PAD = 8;
const VIEW_MIN = -VIEW_PAD;
const VIEW_SIZE = 100 + VIEW_PAD * 2;

type DragTarget =
  | { kind: 'vertex'; index: number }
  | { kind: 'circle-center' }
  | { kind: 'circle-radius' }
  | { kind: 'ellipse-center' }
  | { kind: 'ellipse-rx' }
  | { kind: 'ellipse-ry' }
  | { kind: 'inset-top' }
  | { kind: 'inset-right' }
  | { kind: 'inset-bottom' }
  | { kind: 'inset-left' };

function getModeLabel(ui: Record<string, string>, mode: ShapeMode): string {
  switch (mode) {
    case 'polygon':
      return ui.modePolygon;
    case 'circle':
      return ui.modeCircle;
    case 'ellipse':
      return ui.modeEllipse;
    case 'inset':
      return ui.modeInset;
    default:
      return ui.modePolygon;
  }
}

function getPresetLabel(ui: Record<string, string>, id: PresetId): string {
  switch (id) {
    case 'hexagon':
      return ui.presetHexagon;
    case 'rhombus':
      return ui.presetRhombus;
    case 'ticket-notch':
      return ui.presetTicketNotch;
    case 'chamfer-card':
      return ui.presetChamferCard;
    case 'bevel-frame':
      return ui.presetBevelFrame;
    case 'message-bubble':
      return ui.presetMessageBubble;
    case 'right-arrow':
      return ui.presetRightArrow;
    case 'chevron':
      return ui.presetChevron;
    case 'star-5':
      return ui.presetStar5;
    case 'burst-12':
      return ui.presetBurst12;
    case 'trapezoid':
      return ui.presetTrapezoid;
    case 'parallelogram':
      return ui.presetParallelogram;
    case 'organic-shield':
      return ui.presetOrganicShield;
    case 'diagonal-slash':
      return ui.presetDiagonalSlash;
    default:
      return ui.presetHexagon;
  }
}

function getErrorLabel(ui: Record<string, string>, code: ClipErrorCode): string {
  switch (code) {
    case 'INVALID_NUMBER':
      return ui.errInvalidNumber;
    case 'MIN_VERTICES':
      return ui.errMinVertices;
    case 'MAX_VERTICES':
      return ui.errMaxVertices;
    case 'INVALID_INDEX':
      return ui.errInvalidIndex;
    case 'OUT_OF_RANGE':
      return ui.errOutOfRange;
    case 'EMPTY_POINTS':
      return ui.errEmptyPoints;
    case 'INSET_COLLAPSED':
      return ui.errInsetCollapsed;
    default:
      return ui.errInvalidNumber;
  }
}

function buildSurfaceStyle(surface: SurfaceMode, accentHex: string): CSSProperties {
  if (surface === 'solid') {
    return {
      backgroundColor: accentHex,
    };
  }
  if (surface === 'pattern') {
    const strong = hexToRgba(accentHex, 0.92);
    const mid = hexToRgba(accentHex, 0.55);
    return {
      backgroundColor: '#0f172a',
      backgroundImage: [
        `radial-gradient(circle at 22% 24%, ${strong} 0%, transparent 46%)`,
        `radial-gradient(circle at 78% 76%, #14b8a6 0%, transparent 48%)`,
        `repeating-linear-gradient(45deg, ${mid} 0px, ${mid} 8px, transparent 8px, transparent 18px)`,
        `repeating-linear-gradient(-45deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 2px, transparent 2px, transparent 18px)`,
      ].join(', '),
    };
  }
  return {
    backgroundImage: `linear-gradient(135deg, ${accentHex} 0%, #6366f1 48%, #06b6d4 100%)`,
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const [state, setState] = useState<ClipState>(() => createDefaultState());
  const [selectedVertex, setSelectedVertex] = useState<number>(0);
  const [snap, setSnap] = useState<SnapStep>(1);
  const [surface, setSurface] = useState<SurfaceMode>('gradient');
  const [accentColor, setAccentColor] = useState<string>(DEFAULT_SURFACE_COLOR);
  const [showFrame, setShowFrame] = useState<boolean>(true);
  const [outputTab, setOutputTab] = useState<OutputTab>('css');
  const [includeWebkit, setIncludeWebkit] = useState<boolean>(true);
  const [dragging, setDragging] = useState<DragTarget | null>(null);
  const [actionError, setActionError] = useState<ClipErrorCode | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);

  const safeSelectedIndex =
    state.points.length > 0 ? Math.min(selectedVertex, state.points.length - 1) : 0;

  const validation = useMemo(() => validateClipState(state), [state]);
  const errorCode: ClipErrorCode | null = actionError ?? (!validation.ok ? validation.error : null);

  const clipValue = useMemo(() => formatClipPathValue(state), [state]);
  const areaRatio = useMemo(() => computeVisibleAreaRatio(state), [state]);
  const bbox = useMemo(() => computeBoundingBox(state), [state]);
  const controlCount = useMemo(() => getControlCount(state), [state]);

  const areaDisplay = useMemo(
    () =>
      formatNumber(lang, areaRatio, {
        style: 'percent',
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    [lang, areaRatio],
  );

  const outputCode = useMemo(
    () => formatOutput(state, outputTab, includeWebkit),
    [state, outputTab, includeWebkit],
  );

  const downloadCss = useMemo(
    () => buildDownloadCss(state, includeWebkit, ui.downloadHeader),
    [state, includeWebkit, ui.downloadHeader],
  );

  const matchedPreset = useMemo(
    () => (state.mode === 'polygon' ? matchPolygonPreset(state.points) : null),
    [state.mode, state.points],
  );

  const surfaceStyle = useMemo(
    () => buildSurfaceStyle(surface, accentColor),
    [surface, accentColor],
  );

  const gridTicks = useMemo(() => {
    const step = snap === 10 || snap === 5 ? snap : 10;
    const ticks: number[] = [];
    for (let v = step; v < 100; v += step) {
      ticks.push(v);
    }
    return ticks;
  }, [snap]);

  const clientToLocal = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const transformed = pt.matrixTransform(ctm.inverse());
    return {
      x: clamp(transformed.x, 0, 100),
      y: clamp(transformed.y, 0, 100),
    };
  }, []);

  const applyDrag = useCallback(
    (target: DragTarget, clientX: number, clientY: number) => {
      const local = clientToLocal(clientX, clientY);
      if (!local) return;

      setActionError(null);
      setState((prev) => {
        if (target.kind === 'vertex') {
          const updated = updateVertex(prev.points, target.index, local, snap);
          if (!updated.ok) return prev;
          return {
            ...prev,
            points: updated.value,
            presetId: null,
          };
        }
        if (target.kind === 'circle-center') {
          return {
            ...prev,
            circle: {
              ...prev.circle,
              cx: snapValue(local.x, snap),
              cy: snapValue(local.y, snap),
            },
          };
        }
        if (target.kind === 'circle-radius') {
          const dx = local.x - prev.circle.cx;
          const dy = local.y - prev.circle.cy;
          const dist = Math.sqrt(dx * dx + dy * dy);
          return {
            ...prev,
            circle: {
              ...prev.circle,
              radius: clamp(snapValue(dist, snap), 1, 100),
            },
          };
        }
        if (target.kind === 'ellipse-center') {
          return {
            ...prev,
            ellipse: {
              ...prev.ellipse,
              cx: snapValue(local.x, snap),
              cy: snapValue(local.y, snap),
            },
          };
        }
        if (target.kind === 'ellipse-rx') {
          const dist = Math.abs(local.x - prev.ellipse.cx);
          return {
            ...prev,
            ellipse: {
              ...prev.ellipse,
              rx: clamp(snapValue(dist, snap), 1, 100),
            },
          };
        }
        if (target.kind === 'ellipse-ry') {
          const dist = Math.abs(local.y - prev.ellipse.cy);
          return {
            ...prev,
            ellipse: {
              ...prev.ellipse,
              ry: clamp(snapValue(dist, snap), 1, 100),
            },
          };
        }
        if (target.kind === 'inset-top') {
          const maxTop = Math.max(0, Math.min(95, 99 - prev.inset.bottom));
          return {
            ...prev,
            inset: {
              ...prev.inset,
              top: clamp(snapValue(local.y, snap), 0, maxTop),
            },
          };
        }
        if (target.kind === 'inset-bottom') {
          const maxBottom = Math.max(0, Math.min(95, 99 - prev.inset.top));
          return {
            ...prev,
            inset: {
              ...prev.inset,
              bottom: clamp(snapValue(100 - local.y, snap), 0, maxBottom),
            },
          };
        }
        if (target.kind === 'inset-left') {
          const maxLeft = Math.max(0, Math.min(95, 99 - prev.inset.right));
          return {
            ...prev,
            inset: {
              ...prev.inset,
              left: clamp(snapValue(local.x, snap), 0, maxLeft),
            },
          };
        }
        const maxRight = Math.max(0, Math.min(95, 99 - prev.inset.left));
        return {
          ...prev,
          inset: {
            ...prev.inset,
            right: clamp(snapValue(100 - local.x, snap), 0, maxRight),
          },
        };
      });
    },
    [clientToLocal, snap],
  );

  const startDrag = useCallback(
    (target: DragTarget) => (e: PointerEvent<SVGElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(target);
      if (target.kind === 'vertex') {
        setSelectedVertex(target.index);
      }
      applyDrag(target, e.clientX, e.clientY);
    },
    [applyDrag],
  );

  const handleSvgPointerMove = useCallback(
    (e: PointerEvent<SVGSVGElement>) => {
      if (!dragging) return;
      applyDrag(dragging, e.clientX, e.clientY);
    },
    [dragging, applyDrag],
  );

  const handleSvgPointerUp = useCallback(() => {
    setDragging(null);
  }, []);

  const handleCanvasDoubleClick = useCallback(
    (e: MouseEvent<SVGSVGElement>) => {
      if (state.mode !== 'polygon') return;
      const local = clientToLocal(e.clientX, e.clientY);
      if (!local) return;
      const nearest = findNearestEdge(state.points, local);
      const inserted = insertVertexAt(state.points, nearest.edgeIndex, local, snap);
      if (!inserted.ok) {
        setActionError(inserted.error);
        return;
      }
      setActionError(null);
      setState((prev) => ({
        ...prev,
        points: inserted.value.points,
        presetId: null,
      }));
      setSelectedVertex(inserted.value.insertedIndex);
    },
    [state.mode, state.points, clientToLocal, snap],
  );

  const handleInsertMidpoint = useCallback(() => {
    const inserted = insertVertexMidpoint(state.points, safeSelectedIndex, snap);
    if (!inserted.ok) {
      setActionError(inserted.error);
      return;
    }
    setActionError(null);
    setState((prev) => ({
      ...prev,
      points: inserted.value.points,
      presetId: null,
    }));
    setSelectedVertex(inserted.value.insertedIndex);
  }, [state.points, safeSelectedIndex, snap]);

  const handleDeleteVertex = useCallback(
    (index: number) => {
      const removed = deleteVertex(state.points, index);
      if (!removed.ok) {
        setActionError(removed.error);
        return;
      }
      setActionError(null);
      setState((prev) => ({
        ...prev,
        points: removed.value,
        presetId: null,
      }));
      setSelectedVertex((prevIdx) => Math.min(prevIdx, removed.value.length - 1));
    },
    [state.points],
  );

  const handleVertexKeyDown = useCallback(
    (index: number) => (e: KeyboardEvent<SVGElement>) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteVertex(index);
        return;
      }
      const step = e.shiftKey ? 10 : snap > 0 ? snap : 1;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowLeft') dx = -step;
      else if (e.key === 'ArrowRight') dx = step;
      else if (e.key === 'ArrowUp') dy = -step;
      else if (e.key === 'ArrowDown') dy = step;
      else return;

      e.preventDefault();
      setActionError(null);
      setSelectedVertex(index);
      setState((prev) => {
        const current = prev.points[index];
        if (!current) return prev;
        const updated = updateVertex(
          prev.points,
          index,
          { x: current.x + dx, y: current.y + dy },
          e.shiftKey ? 0 : snap,
        );
        if (!updated.ok) return prev;
        return {
          ...prev,
          points: updated.value,
          presetId: null,
        };
      });
    },
    [handleDeleteVertex, snap],
  );

  const handleShapeHandleKeyDown = useCallback(
    (kind: Exclude<DragTarget['kind'], 'vertex'>) => (e: KeyboardEvent<SVGElement>) => {
      const step = e.shiftKey ? 10 : snap > 0 ? snap : 1;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowLeft') dx = -step;
      else if (e.key === 'ArrowRight') dx = step;
      else if (e.key === 'ArrowUp') dy = -step;
      else if (e.key === 'ArrowDown') dy = step;
      else return;

      e.preventDefault();
      setActionError(null);
      setState((prev) => {
        if (kind === 'circle-center') {
          return {
            ...prev,
            circle: {
              ...prev.circle,
              cx: clamp(prev.circle.cx + dx, 0, 100),
              cy: clamp(prev.circle.cy + dy, 0, 100),
            },
          };
        }
        if (kind === 'circle-radius') {
          return {
            ...prev,
            circle: {
              ...prev.circle,
              radius: clamp(prev.circle.radius + dx - dy, 1, 100),
            },
          };
        }
        if (kind === 'ellipse-center') {
          return {
            ...prev,
            ellipse: {
              ...prev.ellipse,
              cx: clamp(prev.ellipse.cx + dx, 0, 100),
              cy: clamp(prev.ellipse.cy + dy, 0, 100),
            },
          };
        }
        if (kind === 'ellipse-rx') {
          return {
            ...prev,
            ellipse: {
              ...prev.ellipse,
              rx: clamp(prev.ellipse.rx + dx, 1, 100),
            },
          };
        }
        if (kind === 'ellipse-ry') {
          return {
            ...prev,
            ellipse: {
              ...prev.ellipse,
              ry: clamp(prev.ellipse.ry + dy, 1, 100),
            },
          };
        }
        if (kind === 'inset-top') {
          const maxTop = Math.max(0, Math.min(95, 99 - prev.inset.bottom));
          return {
            ...prev,
            inset: { ...prev.inset, top: clamp(prev.inset.top + dy, 0, maxTop) },
          };
        }
        if (kind === 'inset-bottom') {
          const maxBottom = Math.max(0, Math.min(95, 99 - prev.inset.top));
          return {
            ...prev,
            inset: { ...prev.inset, bottom: clamp(prev.inset.bottom - dy, 0, maxBottom) },
          };
        }
        if (kind === 'inset-left') {
          const maxLeft = Math.max(0, Math.min(95, 99 - prev.inset.right));
          return {
            ...prev,
            inset: { ...prev.inset, left: clamp(prev.inset.left + dx, 0, maxLeft) },
          };
        }
        const maxRight = Math.max(0, Math.min(95, 99 - prev.inset.left));
        return {
          ...prev,
          inset: { ...prev.inset, right: clamp(prev.inset.right - dx, 0, maxRight) },
        };
      });
    },
    [snap],
  );

  const handleSelectMode = (mode: ShapeMode) => {
    setActionError(null);
    setState((prev) => ({ ...prev, mode }));
  };

  const handleSelectPreset = (presetId: PresetId) => {
    setActionError(null);
    setState((prev) => applyPreset(prev, presetId));
    setSelectedVertex(0);
  };

  const handleMirrorH = () => {
    setActionError(null);
    setState((prev) => ({
      ...prev,
      points: mirrorHorizontal(prev.points),
      presetId: null,
    }));
  };

  const handleMirrorV = () => {
    setActionError(null);
    setState((prev) => ({
      ...prev,
      points: mirrorVertical(prev.points),
      presetId: null,
    }));
  };

  const handleRotate90 = () => {
    setActionError(null);
    setState((prev) => ({
      ...prev,
      points: rotate90CW(prev.points),
      presetId: null,
    }));
  };

  const handleReset = () => {
    setActionError(null);
    setState(createDefaultState());
    setSelectedVertex(0);
    setOutputTab('css');
    setSnap(1);
  };

  const activePoint = state.points[safeSelectedIndex] ?? { x: 50, y: 50 };
  const nextPoint =
    state.points[(safeSelectedIndex + 1) % Math.max(1, state.points.length)] ?? activePoint;
  const midpointPreview = {
    x: (activePoint.x + nextPoint.x) / 2,
    y: (activePoint.y + nextPoint.y) / 2,
  };

  const polygonPointsAttr = state.points.map((p) => `${p.x},${p.y}`).join(' ');
  const insetX = state.inset.left;
  const insetY = state.inset.top;
  const insetW = Math.max(0, 100 - state.inset.left - state.inset.right);
  const insetH = Math.max(0, 100 - state.inset.top - state.inset.bottom);
  const insetR = Math.min(state.inset.round, insetW / 2, insetH / 2);

  const circleEdgeX = clamp(state.circle.cx + state.circle.radius, 0, 100);
  const ellipseEdgeX = clamp(state.ellipse.cx + state.ellipse.rx, 0, 100);
  const ellipseEdgeY = clamp(state.ellipse.cy + state.ellipse.ry, 0, 100);

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="meta">{ui.modeHeading}</div>
          <div className="actions">
            {SHAPE_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                className={state.mode === mode ? 'btn primary' : 'btn'}
                aria-pressed={state.mode === mode}
                onClick={() => handleSelectMode(mode)}
              >
                {getModeLabel(ui, mode)}
              </button>
            ))}
          </div>

          <div className="meta">{ui.snapHeading}</div>
          <div className="actions">
            {SNAP_OPTIONS.map((step) => (
              <button
                key={step}
                type="button"
                className={snap === step ? 'btn primary' : 'btn'}
                aria-pressed={snap === step}
                onClick={() => setSnap(step)}
              >
                {step === 0 ? ui.snapOff : `${step}%`}
              </button>
            ))}
          </div>

          <div className="meta">{ui.presetsHeading}</div>
          <div className="actions">
            {POLYGON_PRESETS.map((preset) => {
              const selected = state.mode === 'polygon' && matchedPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={selected ? 'btn primary' : 'btn'}
                  aria-pressed={selected}
                  onClick={() => handleSelectPreset(preset.id)}
                >
                  {getPresetLabel(ui, preset.id)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="panel stack">
          <div className="row">
            <span className="meta">{ui.controlsHeading}</span>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={17} aria-hidden />
              {common.reset}
            </button>
          </div>

          {state.mode === 'polygon' && (
            <>
              <div className="actions">
                <button type="button" className="btn" onClick={handleMirrorH}>
                  <IconFlipHorizontal size={17} aria-hidden />
                  {ui.mirrorHBtn}
                </button>
                <button type="button" className="btn" onClick={handleMirrorV}>
                  <IconFlipVertical size={17} aria-hidden />
                  {ui.mirrorVBtn}
                </button>
                <button type="button" className="btn" onClick={handleRotate90}>
                  <IconRotateClockwise2 size={17} aria-hidden />
                  {ui.rotate90Btn}
                </button>
              </div>

              <div className="meta">
                {ui.selectedVertexLabel}: #{safeSelectedIndex + 1}
              </div>

              <Range
                label={ui.vertexXLabel}
                value={activePoint.x}
                min={0}
                max={100}
                step={snap > 0 ? snap : 0.5}
                unit="%"
                onChange={(v) => {
                  setActionError(null);
                  setState((prev) => {
                    const updated = updateVertex(
                      prev.points,
                      safeSelectedIndex,
                      { x: v, y: activePoint.y },
                      0,
                    );
                    if (!updated.ok) return prev;
                    return { ...prev, points: updated.value, presetId: null };
                  });
                }}
              />
              <Range
                label={ui.vertexYLabel}
                value={activePoint.y}
                min={0}
                max={100}
                step={snap > 0 ? snap : 0.5}
                unit="%"
                onChange={(v) => {
                  setActionError(null);
                  setState((prev) => {
                    const updated = updateVertex(
                      prev.points,
                      safeSelectedIndex,
                      { x: activePoint.x, y: v },
                      0,
                    );
                    if (!updated.ok) return prev;
                    return { ...prev, points: updated.value, presetId: null };
                  });
                }}
              />

              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  disabled={state.points.length >= MAX_POLYGON_VERTICES}
                  onClick={handleInsertMidpoint}
                >
                  <IconPlus size={17} aria-hidden />
                  {ui.insertMidpointBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={state.points.length <= MIN_POLYGON_VERTICES}
                  onClick={() => handleDeleteVertex(safeSelectedIndex)}
                >
                  <IconTrash size={17} aria-hidden />
                  {ui.deleteVertexBtn}
                </button>
              </div>

              <div className="meta">{ui.vertexTableHeading}</div>
              <div className="table-scroll" style={{ maxHeight: 220, overflowY: 'auto' }}>
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colIndex}</th>
                      <th>{ui.colX}</th>
                      <th>{ui.colY}</th>
                      <th>{ui.colAction}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.points.map((pt, idx) => {
                      const isSelected = idx === safeSelectedIndex;
                      return (
                        <tr
                          key={idx}
                          style={
                            isSelected
                              ? { backgroundColor: 'rgba(37, 99, 235, 0.12)' }
                              : undefined
                          }
                        >
                          <td dir="ltr">{idx + 1}</td>
                          <td dir="ltr">{formatNum(pt.x, 1)}%</td>
                          <td dir="ltr">{formatNum(pt.y, 1)}%</td>
                          <td>
                            <div className="actions">
                              <button
                                type="button"
                                className={isSelected ? 'btn primary' : 'btn'}
                                aria-pressed={isSelected}
                                aria-label={`${ui.selectBtn} #${idx + 1}`}
                                onClick={() => setSelectedVertex(idx)}
                              >
                                {ui.selectBtn}
                              </button>
                              <button
                                type="button"
                                className="btn"
                                disabled={state.points.length <= MIN_POLYGON_VERTICES}
                                aria-label={`${ui.deleteVertexBtn} #${idx + 1}`}
                                onClick={() => handleDeleteVertex(idx)}
                              >
                                <IconTrash size={15} aria-hidden />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {state.mode === 'circle' && (
            <>
              <Range
                label={ui.circleRadiusLabel}
                value={state.circle.radius}
                min={1}
                max={100}
                step={snap > 0 ? snap : 0.5}
                unit="%"
                onChange={(v) =>
                  setState((prev) => ({ ...prev, circle: { ...prev.circle, radius: v } }))
                }
              />
              <Range
                label={ui.centerXLabel}
                value={state.circle.cx}
                min={0}
                max={100}
                step={snap > 0 ? snap : 0.5}
                unit="%"
                onChange={(v) =>
                  setState((prev) => ({ ...prev, circle: { ...prev.circle, cx: v } }))
                }
              />
              <Range
                label={ui.centerYLabel}
                value={state.circle.cy}
                min={0}
                max={100}
                step={snap > 0 ? snap : 0.5}
                unit="%"
                onChange={(v) =>
                  setState((prev) => ({ ...prev, circle: { ...prev.circle, cy: v } }))
                }
              />
            </>
          )}

          {state.mode === 'ellipse' && (
            <>
              <Range
                label={ui.ellipseRxLabel}
                value={state.ellipse.rx}
                min={1}
                max={100}
                step={snap > 0 ? snap : 0.5}
                unit="%"
                onChange={(v) =>
                  setState((prev) => ({ ...prev, ellipse: { ...prev.ellipse, rx: v } }))
                }
              />
              <Range
                label={ui.ellipseRyLabel}
                value={state.ellipse.ry}
                min={1}
                max={100}
                step={snap > 0 ? snap : 0.5}
                unit="%"
                onChange={(v) =>
                  setState((prev) => ({ ...prev, ellipse: { ...prev.ellipse, ry: v } }))
                }
              />
              <Range
                label={ui.centerXLabel}
                value={state.ellipse.cx}
                min={0}
                max={100}
                step={snap > 0 ? snap : 0.5}
                unit="%"
                onChange={(v) =>
                  setState((prev) => ({ ...prev, ellipse: { ...prev.ellipse, cx: v } }))
                }
              />
              <Range
                label={ui.centerYLabel}
                value={state.ellipse.cy}
                min={0}
                max={100}
                step={snap > 0 ? snap : 0.5}
                unit="%"
                onChange={(v) =>
                  setState((prev) => ({ ...prev, ellipse: { ...prev.ellipse, cy: v } }))
                }
              />
            </>
          )}

          {state.mode === 'inset' && (
            <>
              <Range
                label={ui.insetTopLabel}
                value={state.inset.top}
                min={0}
                max={Math.max(0, Math.min(95, 99 - state.inset.bottom))}
                step={snap > 0 ? snap : 0.5}
                unit="%"
                onChange={(v) =>
                  setState((prev) => ({ ...prev, inset: { ...prev.inset, top: v } }))
                }
              />
              <Range
                label={ui.insetRightLabel}
                value={state.inset.right}
                min={0}
                max={Math.max(0, Math.min(95, 99 - state.inset.left))}
                step={snap > 0 ? snap : 0.5}
                unit="%"
                onChange={(v) =>
                  setState((prev) => ({ ...prev, inset: { ...prev.inset, right: v } }))
                }
              />
              <Range
                label={ui.insetBottomLabel}
                value={state.inset.bottom}
                min={0}
                max={Math.max(0, Math.min(95, 99 - state.inset.top))}
                step={snap > 0 ? snap : 0.5}
                unit="%"
                onChange={(v) =>
                  setState((prev) => ({ ...prev, inset: { ...prev.inset, bottom: v } }))
                }
              />
              <Range
                label={ui.insetLeftLabel}
                value={state.inset.left}
                min={0}
                max={Math.max(0, Math.min(95, 99 - state.inset.right))}
                step={snap > 0 ? snap : 0.5}
                unit="%"
                onChange={(v) =>
                  setState((prev) => ({ ...prev, inset: { ...prev.inset, left: v } }))
                }
              />
              <Range
                label={ui.insetRoundLabel}
                value={state.inset.round}
                min={0}
                max={50}
                step={snap > 0 ? snap : 0.5}
                unit="%"
                onChange={(v) =>
                  setState((prev) => ({ ...prev, inset: { ...prev.inset, round: v } }))
                }
              />
            </>
          )}
        </div>

        {errorCode && <p role="alert">{getErrorLabel(ui, errorCode)}</p>}
      </div>

      <div className="stack">
        <div className="panel stack">
          <div
            dir="ltr"
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: 420,
              aspectRatio: '1 / 1',
              margin: '0 auto',
            }}
          >
            {/* Inner square aligned with SVG [0..100] coordinate box inside padded viewBox */}
            <div
              style={{
                position: 'absolute',
                left: `${(VIEW_PAD / VIEW_SIZE) * 100}%`,
                top: `${(VIEW_PAD / VIEW_SIZE) * 100}%`,
                right: `${(VIEW_PAD / VIEW_SIZE) * 100}%`,
                bottom: `${(VIEW_PAD / VIEW_SIZE) * 100}%`,
                overflow: 'hidden',
                borderRadius: 4,
                backgroundImage:
                  'repeating-conic-gradient(rgba(128,128,128,0.12) 0% 25%, transparent 0% 50%)',
                backgroundSize: '20px 20px',
              }}
            >
              {/* Ghosted unclipped reference */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: 0.2,
                  ...surfaceStyle,
                }}
              />
              {/* Live CSS clip-path rendered surface */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  clipPath: clipValue,
                  WebkitClipPath: clipValue,
                  ...surfaceStyle,
                  transition: dragging ? 'none' : 'clip-path 120ms ease-out',
                }}
              />
            </div>

            {/* Interactive SVG overlay */}
            <svg
              ref={svgRef}
              viewBox={`${VIEW_MIN} ${VIEW_MIN} ${VIEW_SIZE} ${VIEW_SIZE}`}
              role="group"
              aria-label={ui.canvasAriaLabel}
              onPointerMove={handleSvgPointerMove}
              onPointerUp={handleSvgPointerUp}
              onPointerCancel={handleSvgPointerUp}
              onDoubleClick={handleCanvasDoubleClick}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                display: 'block',
                touchAction: 'none',
                userSelect: 'none',
                cursor: dragging ? 'grabbing' : state.mode === 'polygon' ? 'crosshair' : 'default',
              }}
            >
              {/* Subtle snap grid lines */}
              {gridTicks.map((t) => (
                <g key={t}>
                  <line
                    x1={t}
                    y1={0}
                    x2={t}
                    y2={100}
                    stroke="currentColor"
                    strokeOpacity={t % 25 === 0 ? 0.16 : 0.07}
                    strokeWidth={0.35}
                  />
                  <line
                    x1={0}
                    y1={t}
                    x2={100}
                    y2={t}
                    stroke="currentColor"
                    strokeOpacity={t % 25 === 0 ? 0.16 : 0.07}
                    strokeWidth={0.35}
                  />
                </g>
              ))}

              {/* Optional outer frame */}
              {showFrame && (
                <rect
                  x={0}
                  y={0}
                  width={100}
                  height={100}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={0.45}
                  strokeWidth={0.6}
                  strokeDasharray="2 1.8"
                />
              )}

              {/* Polygon outline & handles */}
              {state.mode === 'polygon' && (
                <>
                  <polygon
                    points={polygonPointsAttr}
                    fill="none"
                    stroke="#ffffff"
                    strokeOpacity={0.85}
                    strokeWidth={0.8}
                  />
                  <polygon
                    points={polygonPointsAttr}
                    fill="none"
                    stroke="#2563eb"
                    strokeOpacity={0.95}
                    strokeWidth={0.45}
                    strokeDasharray="2 1.2"
                  />

                  {/* Midpoint hint dot on the next edge after selected vertex */}
                  {state.points.length < MAX_POLYGON_VERTICES && (
                    <circle
                      cx={midpointPreview.x}
                      cy={midpointPreview.y}
                      r={1.6}
                      fill="#14b8a6"
                      stroke="#ffffff"
                      strokeWidth={0.45}
                      style={{ cursor: 'copy' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleInsertMidpoint();
                      }}
                    />
                  )}

                  {state.points.map((pt, idx) => {
                    const isSelected = idx === safeSelectedIndex;
                    return (
                      <g key={idx}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={6.2}
                          fill="transparent"
                          style={{ cursor: dragging ? 'grabbing' : 'grab' }}
                          onPointerDown={startDrag({ kind: 'vertex', index: idx })}
                        />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isSelected ? 3.5 : 2.7}
                          fill={isSelected ? '#e11d48' : '#2563eb'}
                          stroke="#ffffff"
                          strokeWidth={0.85}
                          role="slider"
                          tabIndex={0}
                          aria-label={`${ui.vertexHandleAria} ${idx + 1}`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={pt.x}
                          aria-valuetext={`${formatNum(pt.x, 1)}%, ${formatNum(pt.y, 1)}%`}
                          style={{ cursor: dragging ? 'grabbing' : 'grab' }}
                          onPointerDown={startDrag({ kind: 'vertex', index: idx })}
                          onKeyDown={handleVertexKeyDown(idx)}
                          onFocus={() => setSelectedVertex(idx)}
                        />
                      </g>
                    );
                  })}
                </>
              )}

              {/* Circle outline & handles */}
              {state.mode === 'circle' && (
                <>
                  <circle
                    cx={state.circle.cx}
                    cy={state.circle.cy}
                    r={state.circle.radius}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={0.85}
                    strokeOpacity={0.9}
                  />
                  <line
                    x1={state.circle.cx}
                    y1={state.circle.cy}
                    x2={circleEdgeX}
                    y2={state.circle.cy}
                    stroke="#2563eb"
                    strokeWidth={0.55}
                    strokeDasharray="1.8 1.2"
                  />
                  <circle
                    cx={state.circle.cx}
                    cy={state.circle.cy}
                    r={6.5}
                    fill="transparent"
                    style={{ cursor: 'move' }}
                    onPointerDown={startDrag({ kind: 'circle-center' })}
                  />
                  <circle
                    cx={state.circle.cx}
                    cy={state.circle.cy}
                    r={3.2}
                    fill="#2563eb"
                    stroke="#ffffff"
                    strokeWidth={0.85}
                    role="slider"
                    tabIndex={0}
                    aria-label={ui.circleCenterAria}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={state.circle.cx}
                    aria-valuetext={`${formatNum(state.circle.cx, 1)}%, ${formatNum(state.circle.cy, 1)}%`}
                    style={{ cursor: 'move' }}
                    onPointerDown={startDrag({ kind: 'circle-center' })}
                    onKeyDown={handleShapeHandleKeyDown('circle-center')}
                  />
                  <circle
                    cx={circleEdgeX}
                    cy={state.circle.cy}
                    r={6.5}
                    fill="transparent"
                    style={{ cursor: 'ew-resize' }}
                    onPointerDown={startDrag({ kind: 'circle-radius' })}
                  />
                  <circle
                    cx={circleEdgeX}
                    cy={state.circle.cy}
                    r={3.1}
                    fill="#e11d48"
                    stroke="#ffffff"
                    strokeWidth={0.85}
                    role="slider"
                    tabIndex={0}
                    aria-label={ui.circleRadiusAria}
                    aria-valuemin={1}
                    aria-valuemax={100}
                    aria-valuenow={state.circle.radius}
                    aria-valuetext={`${formatNum(state.circle.radius, 1)}%`}
                    style={{ cursor: 'ew-resize' }}
                    onPointerDown={startDrag({ kind: 'circle-radius' })}
                    onKeyDown={handleShapeHandleKeyDown('circle-radius')}
                  />
                </>
              )}

              {/* Ellipse outline & handles */}
              {state.mode === 'ellipse' && (
                <>
                  <ellipse
                    cx={state.ellipse.cx}
                    cy={state.ellipse.cy}
                    rx={state.ellipse.rx}
                    ry={state.ellipse.ry}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={0.85}
                    strokeOpacity={0.9}
                  />
                  <line
                    x1={state.ellipse.cx}
                    y1={state.ellipse.cy}
                    x2={ellipseEdgeX}
                    y2={state.ellipse.cy}
                    stroke="#2563eb"
                    strokeWidth={0.5}
                    strokeDasharray="1.8 1.2"
                  />
                  <line
                    x1={state.ellipse.cx}
                    y1={state.ellipse.cy}
                    x2={state.ellipse.cx}
                    y2={ellipseEdgeY}
                    stroke="#14b8a6"
                    strokeWidth={0.5}
                    strokeDasharray="1.8 1.2"
                  />
                  <circle
                    cx={state.ellipse.cx}
                    cy={state.ellipse.cy}
                    r={6.5}
                    fill="transparent"
                    style={{ cursor: 'move' }}
                    onPointerDown={startDrag({ kind: 'ellipse-center' })}
                  />
                  <circle
                    cx={state.ellipse.cx}
                    cy={state.ellipse.cy}
                    r={3.2}
                    fill="#2563eb"
                    stroke="#ffffff"
                    strokeWidth={0.85}
                    role="slider"
                    tabIndex={0}
                    aria-label={ui.ellipseCenterAria}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={state.ellipse.cx}
                    aria-valuetext={`${formatNum(state.ellipse.cx, 1)}%, ${formatNum(state.ellipse.cy, 1)}%`}
                    style={{ cursor: 'move' }}
                    onPointerDown={startDrag({ kind: 'ellipse-center' })}
                    onKeyDown={handleShapeHandleKeyDown('ellipse-center')}
                  />
                  <circle
                    cx={ellipseEdgeX}
                    cy={state.ellipse.cy}
                    r={6.5}
                    fill="transparent"
                    style={{ cursor: 'ew-resize' }}
                    onPointerDown={startDrag({ kind: 'ellipse-rx' })}
                  />
                  <circle
                    cx={ellipseEdgeX}
                    cy={state.ellipse.cy}
                    r={3.0}
                    fill="#e11d48"
                    stroke="#ffffff"
                    strokeWidth={0.85}
                    role="slider"
                    tabIndex={0}
                    aria-label={ui.ellipseRxAria}
                    aria-valuemin={1}
                    aria-valuemax={100}
                    aria-valuenow={state.ellipse.rx}
                    aria-valuetext={`${formatNum(state.ellipse.rx, 1)}%`}
                    style={{ cursor: 'ew-resize' }}
                    onPointerDown={startDrag({ kind: 'ellipse-rx' })}
                    onKeyDown={handleShapeHandleKeyDown('ellipse-rx')}
                  />
                  <circle
                    cx={state.ellipse.cx}
                    cy={ellipseEdgeY}
                    r={6.5}
                    fill="transparent"
                    style={{ cursor: 'ns-resize' }}
                    onPointerDown={startDrag({ kind: 'ellipse-ry' })}
                  />
                  <circle
                    cx={state.ellipse.cx}
                    cy={ellipseEdgeY}
                    r={3.0}
                    fill="#14b8a6"
                    stroke="#ffffff"
                    strokeWidth={0.85}
                    role="slider"
                    tabIndex={0}
                    aria-label={ui.ellipseRyAria}
                    aria-valuemin={1}
                    aria-valuemax={100}
                    aria-valuenow={state.ellipse.ry}
                    aria-valuetext={`${formatNum(state.ellipse.ry, 1)}%`}
                    style={{ cursor: 'ns-resize' }}
                    onPointerDown={startDrag({ kind: 'ellipse-ry' })}
                    onKeyDown={handleShapeHandleKeyDown('ellipse-ry')}
                  />
                </>
              )}

              {/* Inset outline & edge handles */}
              {state.mode === 'inset' && (
                <>
                  <rect
                    x={insetX}
                    y={insetY}
                    width={insetW}
                    height={insetH}
                    rx={insetR}
                    ry={insetR}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={0.85}
                  />
                  {/* Top handle */}
                  <rect
                    x={insetX + insetW / 2 - 7}
                    y={insetY - 2.2}
                    width={14}
                    height={4.4}
                    rx={2}
                    fill="#2563eb"
                    stroke="#ffffff"
                    strokeWidth={0.7}
                    role="slider"
                    tabIndex={0}
                    aria-label={ui.insetTopAria}
                    aria-valuemin={0}
                    aria-valuemax={95}
                    aria-valuenow={state.inset.top}
                    aria-valuetext={`${formatNum(state.inset.top, 1)}%`}
                    style={{ cursor: 'ns-resize' }}
                    onPointerDown={startDrag({ kind: 'inset-top' })}
                    onKeyDown={handleShapeHandleKeyDown('inset-top')}
                  />
                  {/* Bottom handle */}
                  <rect
                    x={insetX + insetW / 2 - 7}
                    y={insetY + insetH - 2.2}
                    width={14}
                    height={4.4}
                    rx={2}
                    fill="#2563eb"
                    stroke="#ffffff"
                    strokeWidth={0.7}
                    role="slider"
                    tabIndex={0}
                    aria-label={ui.insetBottomAria}
                    aria-valuemin={0}
                    aria-valuemax={95}
                    aria-valuenow={state.inset.bottom}
                    aria-valuetext={`${formatNum(state.inset.bottom, 1)}%`}
                    style={{ cursor: 'ns-resize' }}
                    onPointerDown={startDrag({ kind: 'inset-bottom' })}
                    onKeyDown={handleShapeHandleKeyDown('inset-bottom')}
                  />
                  {/* Left handle */}
                  <rect
                    x={insetX - 2.2}
                    y={insetY + insetH / 2 - 7}
                    width={4.4}
                    height={14}
                    rx={2}
                    fill="#e11d48"
                    stroke="#ffffff"
                    strokeWidth={0.7}
                    role="slider"
                    tabIndex={0}
                    aria-label={ui.insetLeftAria}
                    aria-valuemin={0}
                    aria-valuemax={95}
                    aria-valuenow={state.inset.left}
                    aria-valuetext={`${formatNum(state.inset.left, 1)}%`}
                    style={{ cursor: 'ew-resize' }}
                    onPointerDown={startDrag({ kind: 'inset-left' })}
                    onKeyDown={handleShapeHandleKeyDown('inset-left')}
                  />
                  {/* Right handle */}
                  <rect
                    x={insetX + insetW - 2.2}
                    y={insetY + insetH / 2 - 7}
                    width={4.4}
                    height={14}
                    rx={2}
                    fill="#e11d48"
                    stroke="#ffffff"
                    strokeWidth={0.7}
                    role="slider"
                    tabIndex={0}
                    aria-label={ui.insetRightAria}
                    aria-valuemin={0}
                    aria-valuemax={95}
                    aria-valuenow={state.inset.right}
                    aria-valuetext={`${formatNum(state.inset.right, 1)}%`}
                    style={{ cursor: 'ew-resize' }}
                    onPointerDown={startDrag({ kind: 'inset-right' })}
                    onKeyDown={handleShapeHandleKeyDown('inset-right')}
                  />
                </>
              )}
            </svg>
          </div>

          <p className="meta" style={{ textAlign: 'center', margin: 0 }}>
            {ui.canvasHint}
          </p>

          <div className="pair">
            <div className="stat">
              <span>{ui.statShapeType}</span>
              <strong>{getModeLabel(ui, state.mode)}</strong>
            </div>
            <div className="stat">
              <span>{state.mode === 'polygon' ? ui.statVertices : ui.statControls}</span>
              <strong dir="ltr">{controlCount}</strong>
            </div>
            <div className="stat">
              <span>{ui.statVisibleArea}</span>
              <strong dir="ltr">{areaDisplay}</strong>
            </div>
            <div className="stat">
              <span>{ui.statBoundingBox}</span>
              <strong dir="ltr">
                {formatNum(bbox.width, 1)} × {formatNum(bbox.height, 1)}%
              </strong>
            </div>
          </div>

          <div className="meta">{ui.surfaceHeading}</div>
          <div className="actions">
            <button
              type="button"
              className={surface === 'gradient' ? 'btn primary' : 'btn'}
              aria-pressed={surface === 'gradient'}
              onClick={() => setSurface('gradient')}
            >
              {ui.surfaceGradient}
            </button>
            <button
              type="button"
              className={surface === 'pattern' ? 'btn primary' : 'btn'}
              aria-pressed={surface === 'pattern'}
              onClick={() => setSurface('pattern')}
            >
              {ui.surfacePattern}
            </button>
            <button
              type="button"
              className={surface === 'solid' ? 'btn primary' : 'btn'}
              aria-pressed={surface === 'solid'}
              onClick={() => setSurface('solid')}
            >
              {ui.surfaceSolid}
            </button>
          </div>

          <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
            <label className="row" style={{ gap: 8 }}>
              <span className="meta">{ui.surfaceColorLabel}</span>
              <input
                type="color"
                aria-label={ui.surfaceColorLabel}
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                style={{ width: 38, height: 28, padding: 0, border: 'none', cursor: 'pointer' }}
              />
            </label>
            <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showFrame}
                onChange={(e) => setShowFrame(e.target.checked)}
              />
              <span className="meta">{ui.showFrameLabel}</span>
            </label>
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
              aria-selected={outputTab === 'tailwind'}
              className={outputTab === 'tailwind' ? 'btn primary' : 'btn'}
              onClick={() => setOutputTab('tailwind')}
            >
              {ui.tabTailwind}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={outputTab === 'svg'}
              className={outputTab === 'svg' ? 'btn primary' : 'btn'}
              onClick={() => setOutputTab('svg')}
            >
              {ui.tabSvg}
            </button>
          </div>

          {outputTab === 'css' && (
            <label className="row" style={{ justifyContent: 'flex-start', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={includeWebkit}
                onChange={(e) => setIncludeWebkit(e.target.checked)}
              />
              <span className="meta">{ui.includeWebkitLabel}</span>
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

          <div className="actions">
            <Copy common={common} text={outputCode}>
              {ui.copyCodeBtn}
            </Copy>
            <Download
              common={common}
              text={downloadCss}
              name="clip-path.css"
              type="text/css"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
