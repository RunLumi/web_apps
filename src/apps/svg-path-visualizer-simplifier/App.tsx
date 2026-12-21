import { useMemo, useState } from 'react';
import {
  IconArrowBackUp,
  IconArrowsExchange,
  IconCheck,
  IconFocusCentered,
  IconRestore,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_TRANSFORM_OPTIONS,
  MAX_PRECISION,
  MAX_RDP_TOLERANCE,
  MAX_SCALE,
  MAX_TRANSLATE,
  MIN_PRECISION,
  MIN_RDP_TOLERANCE,
  MIN_SCALE,
  STARTER_PATHS,
  computePaddedViewBox,
  extractCommandSegmentD,
  formatCoord,
  transformPath,
  type CoordinateMode,
  type PathCommand,
  type PathErrorCode,
  type Point,
  type TransformOptions,
} from './svgPath';

const ERROR_UI_KEYS: Record<PathErrorCode, string> = {
  EMPTY_INPUT: 'errEmptyInput',
  TOO_LONG: 'errTooLong',
  TOO_MANY_COMMANDS: 'errTooManyCommands',
  INVALID_COMMAND: 'errInvalidCommand',
  MISSING_FIRST_MOVETO: 'errMissingFirstMoveto',
  INVALID_NUMBER: 'errInvalidNumber',
  MISSING_ARGUMENTS: 'errMissingArguments',
  INVALID_ARC_FLAG: 'errInvalidArcFlag',
  TRAILING_TOKENS: 'errTrailingTokens',
  INVALID_SCALE: 'errInvalidScale',
  INVALID_TRANSLATE: 'errInvalidTranslate',
  INVALID_PRECISION: 'errInvalidPrecision',
  INVALID_TOLERANCE: 'errInvalidTolerance',
};

type LayerState = {
  grid: boolean;
  anchors: boolean;
  handles: boolean;
  bbox: boolean;
  fill: boolean;
  ghost: boolean;
};

const DEFAULT_LAYERS: LayerState = {
  grid: true,
  anchors: true,
  handles: true,
  bbox: true,
  fill: true,
  ghost: true,
};

function formatCoordPair(lang: AppProps['lang'], p: Point): string {
  return `(${formatNumber(lang, Number(p.x.toFixed(2)))}, ${formatNumber(lang, Number(p.y.toFixed(2)))})`;
}

function formatArgList(args: readonly number[]): string {
  if (args.length === 0) return '—';
  return args.map((n) => formatCoord(n, 3, false)).join(', ');
}

function buildGridLines(
  minX: number,
  minY: number,
  width: number,
  height: number,
  step: number,
): { xs: number[]; ys: number[] } {
  const maxLines = 48;
  const xStart = Math.floor(minX / step) * step;
  const xEnd = minX + width;
  const yStart = Math.floor(minY / step) * step;
  const yEnd = minY + height;
  const xs: number[] = [];
  const ys: number[] = [];

  for (let x = xStart; x <= xEnd + step * 0.01 && xs.length < maxLines; x += step) {
    xs.push(x);
  }
  for (let y = yStart; y <= yEnd + step * 0.01 && ys.length < maxLines; y += step) {
    ys.push(y);
  }
  return { xs, ys };
}

function diamondPoints(x: number, y: number, r: number): string {
  return `${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`;
}

function formatStatBytes(lang: AppProps['lang'], value: number, unit: string): string {
  return `${formatNumber(lang, value)} ${unit}`;
}

function formatNumericInput(val: number): string {
  return Number.isFinite(val) ? String(val) : '0';
}

export default function App({ lang, ui, common }: AppProps) {
  const [sourceD, setSourceD] = useState<string>(STARTER_PATHS[0].d);
  const [options, setOptions] = useState<TransformOptions>(() => ({ ...DEFAULT_TRANSFORM_OPTIONS }));
  const [dxText, setDxText] = useState<string>('0');
  const [dyText, setDyText] = useState<string>('0');
  const [sxText, setSxText] = useState<string>('1');
  const [syText, setSyText] = useState<string>('1');
  const [layers, setLayers] = useState<LayerState>(() => ({ ...DEFAULT_LAYERS }));
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const result = useMemo(() => transformPath(sourceD, options), [sourceD, options]);

  const data = result.ok ? result.value : null;
  const activeIndex = hoveredIndex ?? selectedIndex;

  const activeCommand: PathCommand | null = useMemo(() => {
    if (!data || activeIndex === null) return null;
    return data.transformed.commands[activeIndex] ?? null;
  }, [data, activeIndex]);

  const viewBoxInfo = useMemo(() => {
    if (!data) return null;
    const origBox = data.original.bbox;
    const trBox = data.transformed.bbox;
    const showGhost =
      layers.ghost &&
      (options.dx !== 0 ||
        options.dy !== 0 ||
        options.sx !== 1 ||
        options.sy !== 1 ||
        options.normalizeOrigin ||
        options.rdpTolerance > 0);
    const unionBox = showGhost
      ? {
          minX: Math.min(origBox.minX, trBox.minX),
          minY: Math.min(origBox.minY, trBox.minY),
          maxX: Math.max(origBox.maxX, trBox.maxX),
          maxY: Math.max(origBox.maxY, trBox.maxY),
          width:
            Math.max(origBox.maxX, trBox.maxX) - Math.min(origBox.minX, trBox.minX),
          height:
            Math.max(origBox.maxY, trBox.maxY) - Math.min(origBox.minY, trBox.minY),
        }
      : trBox;
    return computePaddedViewBox(unionBox);
  }, [data, layers.ghost, options]);

  const gridLines = useMemo(() => {
    if (!viewBoxInfo || !layers.grid) return null;
    return buildGridLines(
      viewBoxInfo.minX,
      viewBoxInfo.minY,
      viewBoxInfo.width,
      viewBoxInfo.height,
      viewBoxInfo.gridStep,
    );
  }, [viewBoxInfo, layers.grid]);

  const strokeUnit = viewBoxInfo ? Math.max(viewBoxInfo.width, viewBoxInfo.height) * 0.0085 : 1;
  const anchorRadius = viewBoxInfo ? Math.max(viewBoxInfo.width, viewBoxInfo.height) * 0.017 : 1;
  const handleRadius = anchorRadius * 0.85;

  const isTransformedVisually =
    options.dx !== 0 ||
    options.dy !== 0 ||
    options.sx !== 1 ||
    options.sy !== 1 ||
    options.normalizeOrigin ||
    options.reverse ||
    options.rdpTolerance > 0;

  const setNumericField = (
    raw: string,
    setText: (v: string) => void,
    field: 'dx' | 'dy' | 'sx' | 'sy',
  ) => {
    setText(raw);
    const trimmed = raw.trim();
    if (trimmed === '' || trimmed === '-' || trimmed === '.') return;
    const num = Number(trimmed);
    if (!Number.isFinite(num)) return;
    setOptions((prev) => ({ ...prev, [field]: num }));
  };

  const handleLoadStarter = (d: string) => {
    setSourceD(d);
    setSelectedIndex(null);
    setHoveredIndex(null);
  };

  const handleClear = () => {
    setSourceD('');
    setSelectedIndex(null);
    setHoveredIndex(null);
  };

  const handleResetTransforms = () => {
    setOptions({ ...DEFAULT_TRANSFORM_OPTIONS });
    setDxText('0');
    setDyText('0');
    setSxText('1');
    setSyText('1');
    setSelectedIndex(null);
    setHoveredIndex(null);
  };

  const handleBakeToInput = () => {
    if (!data) return;
    setSourceD(data.outputD);
    setOptions({
      ...DEFAULT_TRANSFORM_OPTIONS,
      mode: options.mode,
      compact: options.compact,
      roundEnabled: options.roundEnabled,
      precision: options.precision,
    });
    setDxText('0');
    setDyText('0');
    setSxText('1');
    setSyText('1');
    setSelectedIndex(null);
    setHoveredIndex(null);
  };

  const toggleLayer = (key: keyof LayerState) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const chosenModeLabel = data
    ? data.chosenMode === 'absolute'
      ? ui.chosenAbs
      : data.chosenMode === 'relative'
        ? ui.chosenRel
        : ui.chosenOrig
    : '';

  const errorMessage = !result.ok
    ? `${ui[ERROR_UI_KEYS[result.error.code]]}${
        result.error.token ? ` (${result.error.token})` : ''
      }`
    : '';

  const activeSegmentD = activeCommand ? extractCommandSegmentD(activeCommand) : '';

  const modeButtons: readonly { id: CoordinateMode; label: string }[] = [
    { id: 'original', label: ui.modeOriginal },
    { id: 'absolute', label: ui.modeAbsolute },
    { id: 'relative', label: ui.modeRelative },
    { id: 'shortest', label: ui.modeShortest },
  ];

  const layerButtons: readonly { key: keyof LayerState; label: string }[] = [
    { key: 'grid', label: ui.layerGrid },
    { key: 'anchors', label: ui.layerAnchors },
    { key: 'handles', label: ui.layerHandles },
    { key: 'bbox', label: ui.layerBBox },
    { key: 'fill', label: ui.layerFill },
    { key: 'ghost', label: ui.layerGhost },
  ];

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.sourceLabel}</span>
            <button type="button" className="btn" onClick={handleClear}>
              <IconTrash size={15} aria-hidden />
              {ui.clearBtn}
            </button>
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta" style={{ fontSize: 12 }}>
              {ui.startersLabel}
            </span>
            <div className="actions" style={{ gap: 6, flexWrap: 'wrap' }}>
              {STARTER_PATHS.map((starter) => {
                const isActive = sourceD.trim() === starter.d;
                return (
                  <button
                    key={starter.id}
                    type="button"
                    className={isActive ? 'btn primary' : 'btn'}
                    aria-pressed={isActive}
                    onClick={() => handleLoadStarter(starter.d)}
                    style={{ padding: '5px 10px', fontSize: 12.5 }}
                  >
                    {ui[starter.labelKey]}
                  </button>
                );
              })}
            </div>
          </div>

          <label>
            <span className="meta">{ui.sourceLabel}</span>
            <textarea
              dir="ltr"
              rows={5}
              value={sourceD}
              placeholder={ui.sourcePlaceholder}
              onChange={(e) => setSourceD(e.target.value)}
              spellCheck={false}
              style={{
                width: '100%',
                minHeight: 118,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                fontSize: 12.5,
                lineHeight: 1.5,
                resize: 'vertical',
              }}
            />
          </label>

          <p className="meta" style={{ margin: 0, fontSize: 12 }}>
            {ui.sourceHint}
          </p>

          {errorMessage && (
            <p role="alert" style={{ margin: 0 }}>
              {errorMessage}
            </p>
          )}
        </div>

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.transformsLabel}</span>
            <div className="actions" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn"
                disabled={!data}
                onClick={handleBakeToInput}
              >
                <IconCheck size={15} aria-hidden />
                {ui.bakeBtn}
              </button>
              <button type="button" className="btn" onClick={handleResetTransforms}>
                <IconRestore size={15} aria-hidden />
                {ui.resetTransformsBtn}
              </button>
            </div>
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta" style={{ fontSize: 12 }}>
              {ui.modeLabel}
            </span>
            <div className="actions" role="group" aria-label={ui.modeLabel} style={{ gap: 6, flexWrap: 'wrap' }}>
              {modeButtons.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={options.mode === item.id ? 'btn primary' : 'btn'}
                  aria-pressed={options.mode === item.id}
                  onClick={() => setOptions((prev) => ({ ...prev, mode: item.id }))}
                  style={{ padding: '5px 10px', fontSize: 12.5 }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <label
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: 8,
              cursor: 'pointer',
              fontSize: 13.5,
            }}
          >
            <input
              type="checkbox"
              checked={options.compact}
              onChange={() => setOptions((prev) => ({ ...prev, compact: !prev.compact }))}
              style={{ marginTop: 3, flexShrink: 0 }}
            />
            <span>{ui.compactLabel}</span>
          </label>

          <div className="stack" style={{ gap: 6 }}>
            <label
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: 8,
                cursor: 'pointer',
                fontSize: 13.5,
              }}
            >
              <input
                type="checkbox"
                checked={options.roundEnabled}
                onChange={() =>
                  setOptions((prev) => ({ ...prev, roundEnabled: !prev.roundEnabled }))
                }
                style={{ marginTop: 3, flexShrink: 0 }}
              />
              <span>{ui.roundLabel}</span>
            </label>
            {options.roundEnabled && (
              <div style={{ paddingInlineStart: 24 }}>
                <Range
                  label={ui.precisionLabel}
                  min={MIN_PRECISION}
                  max={MAX_PRECISION}
                  step={1}
                  value={options.precision}
                  onChange={(value) => setOptions((prev) => ({ ...prev, precision: value }))}
                />
              </div>
            )}
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta" style={{ fontSize: 12 }}>
              {ui.translateLabel}
            </span>
            <div className="pair">
              <label>
                <span className="meta" style={{ fontSize: 12 }}>
                  {ui.dxLabel}
                </span>
                <input
                  dir="ltr"
                  type="number"
                  step="any"
                  min={-MAX_TRANSLATE}
                  max={MAX_TRANSLATE}
                  value={dxText}
                  onChange={(e) => setNumericField(e.target.value, setDxText, 'dx')}
                  onBlur={() => setDxText(formatNumericInput(options.dx))}
                />
              </label>
              <label>
                <span className="meta" style={{ fontSize: 12 }}>
                  {ui.dyLabel}
                </span>
                <input
                  dir="ltr"
                  type="number"
                  step="any"
                  min={-MAX_TRANSLATE}
                  max={MAX_TRANSLATE}
                  value={dyText}
                  onChange={(e) => setNumericField(e.target.value, setDyText, 'dy')}
                  onBlur={() => setDyText(formatNumericInput(options.dy))}
                />
              </label>
            </div>
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta" style={{ fontSize: 12 }}>
              {ui.scaleLabel}
            </span>
            <div className="pair">
              <label>
                <span className="meta" style={{ fontSize: 12 }}>
                  {ui.sxLabel}
                </span>
                <input
                  dir="ltr"
                  type="number"
                  step="0.1"
                  min={MIN_SCALE}
                  max={MAX_SCALE}
                  value={sxText}
                  onChange={(e) => setNumericField(e.target.value, setSxText, 'sx')}
                  onBlur={() => setSxText(formatNumericInput(options.sx))}
                />
              </label>
              <label>
                <span className="meta" style={{ fontSize: 12 }}>
                  {ui.syLabel}
                </span>
                <input
                  dir="ltr"
                  type="number"
                  step="0.1"
                  min={MIN_SCALE}
                  max={MAX_SCALE}
                  value={syText}
                  onChange={(e) => setNumericField(e.target.value, setSyText, 'sy')}
                  onBlur={() => setSyText(formatNumericInput(options.sy))}
                />
              </label>
            </div>
          </div>

          <div className="actions" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={options.normalizeOrigin ? 'btn primary' : 'btn'}
              aria-pressed={options.normalizeOrigin}
              onClick={() =>
                setOptions((prev) => ({ ...prev, normalizeOrigin: !prev.normalizeOrigin }))
              }
            >
              <IconFocusCentered size={16} aria-hidden />
              {ui.normalizeBtn}
            </button>
            <button
              type="button"
              className={options.reverse ? 'btn primary' : 'btn'}
              aria-pressed={options.reverse}
              onClick={() => setOptions((prev) => ({ ...prev, reverse: !prev.reverse }))}
            >
              <IconArrowsExchange size={16} aria-hidden />
              {ui.reverseBtn}
            </button>
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <Range
              label={ui.rdpLabel}
              min={MIN_RDP_TOLERANCE}
              max={MAX_RDP_TOLERANCE}
              step={0.25}
              value={options.rdpTolerance}
              onChange={(value) => setOptions((prev) => ({ ...prev, rdpTolerance: value }))}
            />
            <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
              <span className="meta" style={{ fontSize: 12 }}>
                {ui.rdpHint}
              </span>
              {data && options.rdpTolerance > 0 && (
                <span className="meta" style={{ fontSize: 12, fontWeight: 600 }}>
                  {ui.rdpRemovedLabel}:{' '}
                  <strong dir="ltr">{formatNumber(lang, data.removedVertices)}</strong>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.canvasLabel}</span>
            <div className="actions" style={{ gap: 6, flexWrap: 'wrap' }}>
              {layerButtons.map((btn) => (
                <button
                  key={btn.key}
                  type="button"
                  className={layers[btn.key] ? 'btn primary' : 'btn'}
                  aria-pressed={layers[btn.key]}
                  onClick={() => toggleLayer(btn.key)}
                  style={{ padding: '4px 9px', fontSize: 12 }}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>

          {data && viewBoxInfo ? (
            <>
              <div
                style={{
                  borderRadius: 12,
                  border: '1px solid rgba(148, 163, 184, 0.28)',
                  background: '#0f172a',
                  overflow: 'hidden',
                  padding: 8,
                }}
              >
                <svg
                  role="img"
                  aria-label={ui.canvasAriaLabel}
                  viewBox={viewBoxInfo.viewBox}
                  preserveAspectRatio="xMidYMid meet"
                  style={{
                    width: '100%',
                    height: 'auto',
                    maxHeight: 360,
                    minHeight: 220,
                    display: 'block',
                  }}
                >
                  {gridLines && (
                    <g opacity={0.22}>
                      {gridLines.xs.map((x) => (
                        <line
                          key={`vx-${x}`}
                          x1={x}
                          y1={viewBoxInfo.minY}
                          x2={x}
                          y2={viewBoxInfo.minY + viewBoxInfo.height}
                          stroke={Math.abs(x) < 1e-6 ? '#38bdf8' : '#94a3b8'}
                          strokeWidth={Math.abs(x) < 1e-6 ? strokeUnit * 0.9 : strokeUnit * 0.4}
                        />
                      ))}
                      {gridLines.ys.map((y) => (
                        <line
                          key={`hy-${y}`}
                          x1={viewBoxInfo.minX}
                          y1={y}
                          x2={viewBoxInfo.minX + viewBoxInfo.width}
                          y2={y}
                          stroke={Math.abs(y) < 1e-6 ? '#38bdf8' : '#94a3b8'}
                          strokeWidth={Math.abs(y) < 1e-6 ? strokeUnit * 0.9 : strokeUnit * 0.4}
                        />
                      ))}
                    </g>
                  )}

                  {layers.bbox && (
                    <rect
                      x={data.transformed.bbox.minX}
                      y={data.transformed.bbox.minY}
                      width={Math.max(data.transformed.bbox.width, strokeUnit * 0.5)}
                      height={Math.max(data.transformed.bbox.height, strokeUnit * 0.5)}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth={strokeUnit * 0.65}
                      strokeDasharray={`${strokeUnit * 2.5} ${strokeUnit * 2}`}
                      opacity={0.75}
                    />
                  )}

                  {layers.ghost && isTransformedVisually && (
                    <path
                      d={data.originalD}
                      fill="none"
                      stroke="#94a3b8"
                      strokeWidth={strokeUnit * 1.1}
                      strokeDasharray={`${strokeUnit * 2} ${strokeUnit * 2}`}
                      opacity={0.5}
                    />
                  )}

                  <path
                    d={data.outputD}
                    fill={layers.fill ? 'rgba(56, 189, 248, 0.16)' : 'none'}
                    stroke="#e2e8f0"
                    strokeWidth={strokeUnit * 1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {activeSegmentD && (
                    <path
                      d={activeSegmentD}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth={strokeUnit * 2.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}

                  {layers.handles && (
                    <g>
                      {data.transformed.commands.map((cmd) => {
                        const isCmdActive = activeIndex === cmd.index;
                        if (cmd.handles.length === 0) return null;
                        return (
                          <g
                            key={`h-${cmd.index}`}
                            opacity={activeIndex === null || isCmdActive ? 0.92 : 0.25}
                          >
                            {cmd.handles.map((line, li) => (
                              <g key={`hl-${cmd.index}-${li}`}>
                                <line
                                  x1={line.anchor.x}
                                  y1={line.anchor.y}
                                  x2={line.control.x}
                                  y2={line.control.y}
                                  stroke={isCmdActive ? '#f59e0b' : '#f472b6'}
                                  strokeWidth={strokeUnit * (isCmdActive ? 0.95 : 0.65)}
                                  strokeDasharray={`${strokeUnit * 1.6} ${strokeUnit * 1.2}`}
                                />
                                <polygon
                                  points={diamondPoints(
                                    line.control.x,
                                    line.control.y,
                                    handleRadius * (isCmdActive ? 1.25 : 0.95),
                                  )}
                                  fill={isCmdActive ? '#f59e0b' : '#f472b6'}
                                  stroke="#0f172a"
                                  strokeWidth={strokeUnit * 0.45}
                                />
                              </g>
                            ))}
                          </g>
                        );
                      })}
                    </g>
                  )}

                  {layers.anchors && (
                    <g>
                      {data.transformed.commands.map((cmd) => {
                        if (cmd.type === 'Z') return null;
                        const isStart = cmd.type === 'M' && cmd.index === 0;
                        const isSelected = activeIndex === cmd.index;
                        const fill = isSelected
                          ? '#f59e0b'
                          : isStart
                            ? '#22c55e'
                            : cmd.type === 'M'
                              ? '#4ade80'
                              : '#38bdf8';
                        return (
                          <circle
                            key={`pt-${cmd.index}`}
                            cx={cmd.end.x}
                            cy={cmd.end.y}
                            r={anchorRadius * (isSelected ? 1.45 : isStart ? 1.2 : 0.95)}
                            fill={fill}
                            stroke="#0f172a"
                            strokeWidth={strokeUnit * 0.6}
                            style={{ cursor: 'pointer' }}
                            onClick={() =>
                              setSelectedIndex((prev) => (prev === cmd.index ? null : cmd.index))
                            }
                            onMouseEnter={() => setHoveredIndex(cmd.index)}
                            onMouseLeave={() => setHoveredIndex(null)}
                          />
                        );
                      })}
                    </g>
                  )}
                </svg>
              </div>

              <div className="actions" style={{ gap: 12, flexWrap: 'wrap', fontSize: 12 }}>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#22c55e', display: 'inline-block' }} />
                  {ui.legendStart}
                </span>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#38bdf8', display: 'inline-block' }} />
                  {ui.legendAnchor}
                </span>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 8, height: 8, transform: 'rotate(45deg)', background: '#f472b6', display: 'inline-block' }} />
                  {ui.legendControl}
                </span>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 12, height: 0, borderTop: '2px dashed #38bdf8', display: 'inline-block' }} />
                  {ui.legendBBox}
                </span>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 12, height: 0, borderTop: '3px solid #f59e0b', display: 'inline-block' }} />
                  {ui.legendActive}
                </span>
                {isTransformedVisually && (
                  <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 12, height: 0, borderTop: '2px dashed #94a3b8', display: 'inline-block' }} />
                    {ui.legendBefore}
                  </span>
                )}
              </div>

              <div
                style={{
                  borderRadius: 10,
                  border: '1px solid rgba(128, 128, 128, 0.25)',
                  padding: '10px 12px',
                  fontSize: 12.5,
                }}
                className="stack"
              >
                <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                  <span className="meta">{ui.inspectorLabel}</span>
                  {activeCommand && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setSelectedIndex(null);
                        setHoveredIndex(null);
                      }}
                      style={{ padding: '2px 8px', fontSize: 11.5 }}
                    >
                      <IconArrowBackUp size={13} aria-hidden />
                      {ui.clearBtn}
                    </button>
                  )}
                </div>

                {activeCommand ? (
                  <div className="stack" style={{ gap: 6 }}>
                    <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                      <strong dir="ltr">
                        {`${ui.inspectorStep} #${activeCommand.index + 1}: ${activeCommand.code} (${
                          activeCommand.relative ? ui.modeTagRel : ui.modeTagAbs
                        })`}
                      </strong>
                      <span dir="ltr" className="meta">
                        {`${ui.inspectorStartEnd}: ${formatCoordPair(lang, activeCommand.start)} → ${formatCoordPair(lang, activeCommand.end)}`}
                      </span>
                    </div>
                    <div className="pair" style={{ gap: 6 }}>
                      <div>
                        <span className="meta" style={{ fontSize: 11.5 }}>{ui.inspectorAbsArgs}: </span>
                        <code dir="ltr" style={{ fontSize: 12 }}>{formatArgList(activeCommand.absArgs)}</code>
                      </div>
                      <div>
                        <span className="meta" style={{ fontSize: 11.5 }}>{ui.inspectorRelArgs}: </span>
                        <code dir="ltr" style={{ fontSize: 12 }}>{formatArgList(activeCommand.relArgs)}</code>
                      </div>
                    </div>
                    {activeCommand.controlPoints.length > 0 && (
                      <div>
                        <span className="meta" style={{ fontSize: 11.5 }}>{ui.inspectorControls}: </span>
                        <span dir="ltr">
                          {activeCommand.controlPoints.map((pt) => formatCoordPair(lang, pt)).join(' , ')}
                        </span>
                      </div>
                    )}
                    {activeCommand.arcInfo && (
                      <div className="stack" style={{ gap: 4, paddingTop: 4, borderTop: '1px solid rgba(128,128,128,0.2)' }}>
                        <span className="meta" style={{ fontSize: 11.5, fontWeight: 600 }}>
                          {ui.inspectorArcTitle}
                        </span>
                        <div className="pair" style={{ gap: 4, fontSize: 12 }}>
                          <div>
                            <span className="meta">{ui.inspectorArcRadii}: </span>
                            <span dir="ltr">
                              {`${formatCoord(activeCommand.arcInfo.rx, 2, false)}, ${formatCoord(activeCommand.arcInfo.ry, 2, false)}`}
                            </span>
                          </div>
                          <div>
                            <span className="meta">{ui.inspectorArcClamped}: </span>
                            <span dir="ltr">
                              {`${formatCoord(activeCommand.arcInfo.clampedRx, 2, false)}, ${formatCoord(activeCommand.arcInfo.clampedRy, 2, false)}`}
                            </span>
                          </div>
                          <div>
                            <span className="meta">{ui.inspectorArcRotation}: </span>
                            <span dir="ltr">{`${formatCoord(activeCommand.arcInfo.xAxisRotation, 2, false)}°`}</span>
                          </div>
                          <div>
                            <span className="meta">{ui.inspectorArcFlags}: </span>
                            <span dir="ltr">{`${activeCommand.arcInfo.largeArcFlag}, ${activeCommand.arcInfo.sweepFlag}`}</span>
                          </div>
                          <div>
                            <span className="meta">{ui.inspectorArcCenter}: </span>
                            <span dir="ltr">
                              {formatCoordPair(lang, {
                                x: activeCommand.arcInfo.cx,
                                y: activeCommand.arcInfo.cy,
                              })}
                            </span>
                          </div>
                          <div>
                            <span className="meta">{ui.inspectorArcSweep}: </span>
                            <span dir="ltr">
                              {`${formatCoord((activeCommand.arcInfo.deltaAngle * 180) / Math.PI, 1, false)}°`}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="meta" style={{ margin: 0, fontSize: 12 }}>
                    {ui.inspectorEmpty}
                  </p>
                )}
              </div>
            </>
          ) : (
            <div
              style={{
                borderRadius: 10,
                padding: 24,
                border: '1px dashed rgba(128, 128, 128, 0.35)',
                textAlign: 'center',
              }}
            >
              <span className="meta">{ui.canvasEmpty}</span>
            </div>
          )}
        </div>

        {data && (
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <span className="meta">{ui.telemetryLabel}</span>
              <span className="meta" style={{ fontSize: 12 }}>
                {chosenModeLabel}
              </span>
            </div>

            <div className="pair">
              <div className="stat">
                <span>{ui.statOriginalBytes}</span>
                <strong dir="ltr">{formatStatBytes(lang, data.originalBytes, ui.unitBytes)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statOutputBytes}</span>
                <strong dir="ltr">{formatStatBytes(lang, data.outputBytes, ui.unitBytes)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statSavings}</span>
                <strong dir="ltr">
                  {`${formatPercent(lang, data.savingsFraction)} (${data.savedBytes >= 0 ? '-' : '+'}${formatStatBytes(lang, Math.abs(data.savedBytes), ui.unitBytes)})`}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statBBox}</span>
                <strong dir="ltr" style={{ fontSize: 'clamp(14px, 2vw, 17px)' }}>
                  {`${formatCoord(data.transformed.bbox.width, 2, false)} × ${formatCoord(data.transformed.bbox.height, 2, false)}`}
                </strong>
              </div>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: 12, fontSize: 12 }}>
              <span className="meta">
                {ui.statOrigin}:{' '}
                <strong dir="ltr">
                  {formatCoordPair(lang, {
                    x: data.transformed.bbox.minX,
                    y: data.transformed.bbox.minY,
                  })}
                </strong>
              </span>
              <span className="meta">
                {ui.statCommands}: <strong dir="ltr">{formatNumber(lang, data.transformed.commands.length)}</strong>
              </span>
              <span className="meta">
                {ui.statSubpaths}: <strong dir="ltr">{formatNumber(lang, data.transformed.subpathCount)}</strong>
              </span>
              <span className="meta">
                {ui.statClosed}: <strong dir="ltr">{formatNumber(lang, data.transformed.closedCount)}</strong>
              </span>
              <span className="meta">
                {ui.statLength}:{' '}
                <strong dir="ltr">{formatNumber(lang, Number(data.transformed.lengthApprox.toFixed(2)))}</strong>
              </span>
              <span className="meta">
                {ui.statAbsVsRel}:{' '}
                <strong dir="ltr">
                  {`${formatStatBytes(lang, data.absoluteD.length, ui.unitBytes)} / ${formatStatBytes(lang, data.relativeD.length, ui.unitBytes)}`}
                </strong>
              </span>
            </div>

            <label>
              <span className="meta">{ui.outputLabel}</span>
              <pre
                className="output"
                dir="ltr"
                style={{
                  margin: 0,
                  maxHeight: 160,
                  overflow: 'auto',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-all',
                  fontSize: 12,
                  lineHeight: 1.5,
                }}
              >
                <code dir="ltr">{data.outputD}</code>
              </pre>
            </label>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy common={common} text={data.outputD}>
                {ui.copyPathBtn}
              </Copy>
              <Copy common={common} text={data.svgSnippet}>
                {ui.copySvgBtn}
              </Copy>
            </div>
          </div>
        )}

        {data && (
          <div className="panel stack">
            <span className="meta">{ui.tableLabel}</span>
            <div className="table-scroll" style={{ maxHeight: 320, overflowY: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>{ui.colIndex}</th>
                    <th>{ui.colCmd}</th>
                    <th>{ui.colMode}</th>
                    <th>{ui.colParams}</th>
                    <th style={{ textAlign: 'end' }}>{ui.colEnd}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.transformed.commands.map((cmd) => {
                    const isSelected = activeIndex === cmd.index;
                    return (
                      <tr
                        key={cmd.index}
                        onClick={() =>
                          setSelectedIndex((prev) => (prev === cmd.index ? null : cmd.index))
                        }
                        onMouseEnter={() => setHoveredIndex(cmd.index)}
                        onMouseLeave={() => setHoveredIndex(null)}
                        style={{
                          cursor: 'pointer',
                          background: isSelected ? 'rgba(245, 158, 11, 0.16)' : undefined,
                        }}
                      >
                        <td dir="ltr">{cmd.index + 1}</td>
                        <td dir="ltr" style={{ fontWeight: 700, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                          {cmd.code}
                        </td>
                        <td>{cmd.relative ? ui.modeTagRel : ui.modeTagAbs}</td>
                        <td
                          dir="ltr"
                          style={{
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            fontSize: 12,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {formatArgList(cmd.args)}
                        </td>
                        <td
                          dir="ltr"
                          style={{
                            textAlign: 'end',
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            fontSize: 12,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {`${formatCoord(cmd.end.x, 2, false)}, ${formatCoord(cmd.end.y, 2, false)}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
