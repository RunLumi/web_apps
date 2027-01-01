import { useMemo, useState } from 'react';
import { Copy, Download, Range } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import { getLocale } from '../../lib/i18n/locales';
import type { AppProps } from '../../lib/model';
import {
  buildBlueprintSvg,
  centerFootprint,
  DEFAULT_DIAMETER,
  generateShapePlan,
  is3dMode,
  MAX_SIZE,
  MIN_SIZE,
  stackUnit,
  totalLayersFor,
  viewLayerLabel,
  type ShapeMode,
  type ShapePlan,
  type ThicknessMode,
  type VoxelError,
} from './voxel';

type HoverCell = {
  x: number;
  z: number;
};

const SHAPE_MODES: readonly ShapeMode[] = ['circle', 'disc', 'ellipse', 'dome', 'sphere'];
const THICKNESS_MODES: readonly ThicknessMode[] = ['thin', 'thick', 'filled'];

function shapeLabel(mode: ShapeMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'circle':
      return ui.shapeCircle;
    case 'disc':
      return ui.shapeDisc;
    case 'ellipse':
      return ui.shapeEllipse;
    case 'dome':
      return ui.shapeDome;
    case 'sphere':
      return ui.shapeSphere;
  }
}

function thicknessLabel(thickness: ThicknessMode, ui: Record<string, string>): string {
  switch (thickness) {
    case 'thin':
      return ui.thicknessThin;
    case 'thick':
      return ui.thicknessThick;
    case 'filled':
      return ui.thicknessFilled;
  }
}

function errorLabel(error: VoxelError, ui: Record<string, string>): string {
  switch (error) {
    case 'invalidSize':
      return ui.errorInvalidSize;
    case 'sizeOutOfBounds':
      return ui.errorSizeOutOfBounds;
    case 'layerOutOfBounds':
      return ui.errorLayerOutOfBounds;
  }
}

function formatStacks(
  stacks: number,
  remainder: number,
  lang: AppProps['lang'],
  ui: Record<string, string>,
): string {
  const unit = stackUnit(getLocale(lang).code, stacks, ui.stackOne, ui.stackMany);
  return `${formatNumber(lang, stacks)} ${unit} + ${formatNumber(lang, remainder)}`;
}

function formatOffset(value: number, lang: AppProps['lang']): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${formatNumber(lang, value, { maximumFractionDigits: 1 })}`;
}

function BlueprintGrid({
  plan,
  showGrid,
  showCenter,
  showQuadrants,
  showGhost,
  hover,
  onHover,
  ariaLabel,
}: {
  plan: ShapePlan;
  showGrid: boolean;
  showCenter: boolean;
  showQuadrants: boolean;
  showGhost: boolean;
  hover: HoverCell | null;
  onHover: (cell: HoverCell | null) => void;
  ariaLabel: string;
}) {
  const { slice } = plan;
  const cell = 16;
  const pad = 16;
  const gridW = slice.width * cell;
  const gridH = slice.height * cell;
  const viewW = gridW + pad * 2;
  const viewH = gridH + pad * 2;
  const cx = pad + (slice.centerX + 0.5) * cell;
  const cz = pad + (slice.centerZ + 0.5) * cell;

  const activeCells: { x: number; z: number }[] = [];
  const ghostCells: { x: number; z: number }[] = [];

  for (let z = 0; z < slice.height; z++) {
    for (let x = 0; x < slice.width; x++) {
      if (slice.cells[z][x]) {
        activeCells.push({ x, z });
      } else if (showGhost && slice.ghost && slice.ghost[z][x]) {
        ghostCells.push({ x, z });
      }
    }
  }

  return (
    <div style={{ width: '100%', overflow: 'hidden' }}>
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        role="img"
        aria-label={ariaLabel}
        style={{
          direction: 'ltr',
          width: '100%',
          maxWidth: '580px',
          height: 'auto',
          display: 'block',
          margin: '0 auto',
          cursor: 'crosshair',
        }}
        onMouseLeave={() => onHover(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;
          const svgX = ((e.clientX - rect.left) / rect.width) * viewW;
          const svgY = ((e.clientY - rect.top) / rect.height) * viewH;
          const gx = Math.floor((svgX - pad) / cell);
          const gz = Math.floor((svgY - pad) / cell);
          if (gx >= 0 && gx < slice.width && gz >= 0 && gz < slice.height) {
            onHover({ x: gx, z: gz });
          } else {
            onHover(null);
          }
        }}
      >
        <rect
          x={pad}
          y={pad}
          width={gridW}
          height={gridH}
          fill="#f8fafc"
          stroke="#cbd5e1"
          strokeWidth={1}
        />

        {showQuadrants && (
          <g>
            <rect
              x={pad}
              y={pad}
              width={gridW / 2}
              height={gridH / 2}
              fill="#e0f2fe"
              fillOpacity={0.5}
            />
            <rect
              x={pad + gridW / 2}
              y={pad + gridH / 2}
              width={gridW / 2}
              height={gridH / 2}
              fill="#e0f2fe"
              fillOpacity={0.5}
            />
            <rect
              x={pad + gridW / 2}
              y={pad}
              width={gridW / 2}
              height={gridH / 2}
              fill="#fef3c7"
              fillOpacity={0.42}
            />
            <rect
              x={pad}
              y={pad + gridH / 2}
              width={gridW / 2}
              height={gridH / 2}
              fill="#fef3c7"
              fillOpacity={0.42}
            />
          </g>
        )}

        {ghostCells.map((pt) => (
          <rect
            key={`g-${pt.x}-${pt.z}`}
            x={pad + pt.x * cell}
            y={pad + pt.z * cell}
            width={cell}
            height={cell}
            fill="#94a3b8"
            fillOpacity={0.34}
            stroke="#64748b"
            strokeOpacity={0.3}
            strokeWidth={0.6}
          />
        ))}

        {activeCells.map((pt) => (
          <rect
            key={`a-${pt.x}-${pt.z}`}
            x={pad + pt.x * cell}
            y={pad + pt.z * cell}
            width={cell}
            height={cell}
            fill="#2563eb"
            stroke="#1e3a8a"
            strokeWidth={0.75}
          />
        ))}

        {showGrid && (
          <g pointerEvents="none">
            {Array.from({ length: slice.width + 1 }, (_, x) => {
              const px = pad + x * cell;
              const major = x % 4 === 0;
              return (
                <line
                  key={`vx-${x}`}
                  x1={px}
                  y1={pad}
                  x2={px}
                  y2={pad + gridH}
                  stroke={major ? '#94a3b8' : '#cbd5e1'}
                  strokeWidth={major ? 0.9 : 0.45}
                  strokeOpacity={major ? 0.65 : 0.6}
                />
              );
            })}
            {Array.from({ length: slice.height + 1 }, (_, z) => {
              const pz = pad + z * cell;
              const major = z % 4 === 0;
              return (
                <line
                  key={`hz-${z}`}
                  x1={pad}
                  y1={pz}
                  x2={pad + gridW}
                  y2={pz}
                  stroke={major ? '#94a3b8' : '#cbd5e1'}
                  strokeWidth={major ? 0.9 : 0.45}
                  strokeOpacity={major ? 0.65 : 0.6}
                />
              );
            })}
          </g>
        )}

        {showCenter && (
          <g pointerEvents="none">
            <line
              x1={cx}
              y1={pad}
              x2={cx}
              y2={pad + gridH}
              stroke="#dc2626"
              strokeWidth={1.2}
              strokeDasharray="4 3"
              strokeOpacity={0.85}
            />
            <line
              x1={pad}
              y1={cz}
              x2={pad + gridW}
              y2={cz}
              stroke="#dc2626"
              strokeWidth={1.2}
              strokeDasharray="4 3"
              strokeOpacity={0.85}
            />
            <circle cx={cx} cy={cz} r={3.2} fill="#dc2626" stroke="#ffffff" strokeWidth={1} />
          </g>
        )}

        {hover && (
          <rect
            pointerEvents="none"
            x={pad + hover.x * cell}
            y={pad + hover.z * cell}
            width={cell}
            height={cell}
            fill="#f59e0b"
            fillOpacity={0.35}
            stroke="#b45309"
            strokeWidth={1.6}
          />
        )}
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<ShapeMode>('circle');
  const [thickness, setThickness] = useState<ThicknessMode>('thin');
  const [width, setWidth] = useState<number>(DEFAULT_DIAMETER);
  const [height, setHeight] = useState<number>(DEFAULT_DIAMETER);
  const [layerY, setLayerY] = useState<number>(1);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showCenter, setShowCenter] = useState<boolean>(true);
  const [showQuadrants, setShowQuadrants] = useState<boolean>(false);
  const [showGhost, setShowGhost] = useState<boolean>(true);
  const [hover, setHover] = useState<HoverCell | null>(null);

  const is3d = is3dMode(mode);
  const maxLayer = totalLayersFor(mode, width);
  const clampedLayerY = is3d ? Math.min(Math.max(1, layerY), maxLayer) : 1;

  const csvDelimiter = csvLayoutFor(lang).delimiter;
  const result = useMemo(
    () =>
      generateShapePlan({
        mode,
        thickness,
        width,
        height: mode === 'ellipse' ? height : width,
        layerY: clampedLayerY,
        csvDelimiter,
      }),
    [mode, thickness, width, height, clampedLayerY, csvDelimiter],
  );

  const svgExport = useMemo(() => {
    if (!result.ok) return '';
    return buildBlueprintSvg(result.value, {
      showGrid,
      showCenter,
      showQuadrants,
      showGhost,
      ariaLabel: `${ui.blueprintAria} ${result.value.width}×${result.value.height}`,
    });
  }, [result, showGrid, showCenter, showQuadrants, showGhost, ui.blueprintAria]);

  const handleModeChange = (nextMode: ShapeMode) => {
    setMode(nextMode);
    setHover(null);
    if (nextMode === 'disc') {
      setThickness('filled');
    } else if (mode === 'disc') {
      setThickness('thin');
    }
    if (is3dMode(nextMode)) {
      const nextMax = totalLayersFor(nextMode, width);
      setLayerY((prev) => Math.min(Math.max(1, prev), nextMax));
    } else {
      setLayerY(1);
    }
  };

  const handleWidthChange = (nextWidth: number) => {
    setWidth(nextWidth);
    if (is3d) {
      const nextMax = totalLayersFor(mode, nextWidth);
      setLayerY((prev) => Math.min(Math.max(1, prev), nextMax));
    }
  };

  const handleReset = () => {
    setMode('circle');
    setThickness('thin');
    setWidth(DEFAULT_DIAMETER);
    setHeight(DEFAULT_DIAMETER);
    setLayerY(1);
    setShowGrid(true);
    setShowCenter(true);
    setShowQuadrants(false);
    setShowGhost(true);
    setHover(null);
  };

  const center = centerFootprint(width, mode === 'ellipse' ? height : width);
  const parityText =
    center.x !== center.z
      ? ui.parityMixed.replace('{x}', String(center.x)).replace('{z}', String(center.z))
      : center.x === 1
        ? ui.parityOdd
        : ui.parityEven;

  const hoverStatus = (() => {
    if (!hover || !result.ok) return null;
    const { slice } = result.value;
    if (hover.z < 0 || hover.z >= slice.height || hover.x < 0 || hover.x >= slice.width) {
      return null;
    }
    const isActive = slice.cells[hover.z][hover.x];
    const isGhost = Boolean(showGhost && slice.ghost && slice.ghost[hover.z][hover.x]);
    const dx = hover.x - slice.centerX;
    const dz = hover.z - slice.centerZ;
    const stateLabel = isActive ? ui.hoverFilled : isGhost ? ui.hoverGhost : ui.hoverBlank;
    return {
      x: hover.x + 1,
      z: hover.z + 1,
      dx,
      dz,
      stateLabel,
    };
  })();

  const baseName = result.ok
    ? `minecraft-${result.value.mode}-${result.value.width}x${result.value.height}${is3d ? `-y${result.value.activeY}` : ''}`
    : 'minecraft-blueprint';

  return (
    <div className="split">
      <div className="stack">
        <section className="panel stack">
          <div className="row">
            <strong>{ui.controlsHeading}</strong>
            <button type="button" className="btn" onClick={handleReset}>
              {ui.resetDefaults}
            </button>
          </div>

          <div className="stack">
            <span className="meta">{ui.shapeLabel}</span>
            <div className="actions">
              {SHAPE_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={mode === m ? 'btn primary' : 'btn'}
                  aria-pressed={mode === m}
                  onClick={() => handleModeChange(m)}
                >
                  {shapeLabel(m, ui)}
                </button>
              ))}
            </div>
          </div>

          <div className="stack">
            <span className="meta">{ui.thicknessLabel}</span>
            <div className="actions">
              {THICKNESS_MODES.map((t) => {
                const disabled = mode === 'disc' && t !== 'filled';
                const active = mode === 'disc' ? t === 'filled' : thickness === t;
                return (
                  <button
                    key={t}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    disabled={disabled}
                    onClick={() => setThickness(t)}
                  >
                    {thicknessLabel(t, ui)}
                  </button>
                );
              })}
            </div>
            {mode === 'disc' && <span className="meta">{ui.thicknessDiscNote}</span>}
          </div>

          <Range
            label={mode === 'ellipse' ? ui.widthLabel : ui.diameterLabel}
            value={width}
            min={MIN_SIZE}
            max={MAX_SIZE}
            step={1}
            unit={` ${ui.blocksUnit}`}
            onChange={handleWidthChange}
          />
          <span className="meta">{parityText}</span>

          {mode === 'ellipse' && (
            <Range
              label={ui.heightLabel}
              value={height}
              min={MIN_SIZE}
              max={MAX_SIZE}
              step={1}
              unit={` ${ui.blocksUnit}`}
              onChange={setHeight}
            />
          )}

          {is3d && (
            <div className="stack">
              <Range
                label={ui.layerLabel}
                value={clampedLayerY}
                min={1}
                max={maxLayer}
                step={1}
                unit={` / ${maxLayer}`}
                onChange={setLayerY}
              />
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  disabled={clampedLayerY <= 1}
                  onClick={() => setLayerY((y) => Math.max(1, y - 1))}
                >
                  {ui.layerPrev}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={clampedLayerY >= maxLayer}
                  onClick={() => setLayerY((y) => Math.min(maxLayer, y + 1))}
                >
                  {ui.layerNext}
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="panel stack">
          <strong>{ui.overlaysHeading}</strong>
          <label className="row">
            <span>{ui.toggleGrid}</span>
            <input
              type="checkbox"
              checked={showGrid}
              onChange={(e) => setShowGrid(e.target.checked)}
            />
          </label>
          <label className="row">
            <span>{ui.toggleCenter}</span>
            <input
              type="checkbox"
              checked={showCenter}
              onChange={(e) => setShowCenter(e.target.checked)}
            />
          </label>
          <label className="row">
            <span>{ui.toggleQuadrants}</span>
            <input
              type="checkbox"
              checked={showQuadrants}
              onChange={(e) => setShowQuadrants(e.target.checked)}
            />
          </label>
          {is3d && (
            <label className="row">
              <span>{ui.toggleGhost}</span>
              <input
                type="checkbox"
                checked={showGhost}
                onChange={(e) => setShowGhost(e.target.checked)}
              />
            </label>
          )}
        </section>

        {result.ok && (
          <section className="panel stack">
            <strong>{ui.exportHeading}</strong>
            <div className="actions">
              <span title={ui.downloadSvgLabel}>
                <Download
                  common={common}
                  text={svgExport}
                  name={`${baseName}.svg`}
                  type="image/svg+xml"
                />
              </span>
              <Copy text={result.value.ascii} common={common}>
                {ui.copyAscii}
              </Copy>
            </div>
            <label className="stack">
              <span className="meta">{ui.asciiLabel}</span>
              <pre className="output" dir="ltr" style={{ maxHeight: '220px', overflow: 'auto', margin: 0 }}>
                {result.value.ascii}
              </pre>
            </label>
          </section>
        )}
      </div>

      <div className="stack">
        {!result.ok ? (
          <div className="panel" role="alert">
            {errorLabel(result.error, ui)}
          </div>
        ) : (
          <>
            <div className="pair">
              <div className="stat">
                <span className="meta">{ui.statTotalBlocks}</span>
                <strong>{formatNumber(lang, result.value.totalBlocks)}</strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statStacks}</span>
                <strong>
                  {formatStacks(
                    result.value.totalStacks.stacks,
                    result.value.totalStacks.remainder,
                    lang,
                    ui,
                  )}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statLayerBlocks}</span>
                <strong>{formatNumber(lang, result.value.slice.blockCount)}</strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statDimensions}</span>
                <strong dir="ltr">
                  {`${formatNumber(lang, result.value.width)} × ${formatNumber(lang, result.value.height)}`}
                  {is3d ? ` × ${formatNumber(lang, result.value.totalLayers)}` : ''}
                </strong>
              </div>
            </div>

            <section className="panel stack">
              <div className="row">
                <strong>{ui.blueprintHeading}</strong>
                <span className="meta" dir="ltr">
                  {is3d
                    ? `Y = ${formatNumber(lang, result.value.activeY)} / ${formatNumber(lang, result.value.totalLayers)}`
                    : `${formatNumber(lang, result.value.width)} × ${formatNumber(lang, result.value.height)}`}
                </span>
              </div>

              <BlueprintGrid
                plan={result.value}
                showGrid={showGrid}
                showCenter={showCenter}
                showQuadrants={showQuadrants}
                showGhost={showGhost}
                hover={hover}
                onHover={setHover}
                ariaLabel={`${ui.blueprintAria} ${result.value.width}×${result.value.height}`}
              />

              <div className="row">
                <span className="meta" aria-live="polite">
                  {hoverStatus
                    ? `${ui.hoverReadout} (${formatNumber(lang, hoverStatus.x)}, ${formatNumber(lang, hoverStatus.z)}) · ${ui.hoverOffset} (${formatOffset(hoverStatus.dx, lang)}, ${formatOffset(hoverStatus.dz, lang)}) · ${hoverStatus.stateLabel}`
                    : ui.hoverEmptyHint}
                </span>
              </div>

              <div className="actions">
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    aria-hidden
                    style={{
                      width: '12px',
                      height: '12px',
                      display: 'inline-block',
                      backgroundColor: '#2563eb',
                      border: '1px solid #1e3a8a',
                    }}
                  />
                  {ui.legendActive}
                </span>
                {is3d && showGhost && (
                  <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span
                      aria-hidden
                      style={{
                        width: '12px',
                        height: '12px',
                        display: 'inline-block',
                        backgroundColor: 'rgba(148, 163, 184, 0.45)',
                        border: '1px solid rgba(100, 116, 139, 0.45)',
                      }}
                    />
                    {ui.legendGhost}
                  </span>
                )}
                {showCenter && (
                  <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span
                      aria-hidden
                      style={{
                        width: '12px',
                        height: '2px',
                        display: 'inline-block',
                        backgroundColor: '#dc2626',
                      }}
                    />
                    {ui.legendCenter}
                  </span>
                )}
              </div>
            </section>

            {is3d && (
              <section className="panel stack">
                <div className="row">
                  <strong>{ui.layerTableHeading}</strong>
                  <span title={ui.downloadCsvLabel}>
                    <Download
                      common={common}
                      text={result.value.csv}
                      name={`${baseName}-layers.csv`}
                      type="text/csv"
                    />
                  </span>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colLayer}</th>
                        <th>{ui.colBlocks}</th>
                        <th>{ui.colCumulative}</th>
                        <th>{ui.colStacks}</th>
                        <th>{ui.colSpan}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {result.value.layers.map((layer) => {
                        const active = layer.y === result.value.activeY;
                        return (
                          <tr key={layer.y} aria-current={active ? 'true' : undefined}>
                            <td dir="ltr">{formatNumber(lang, layer.y)}</td>
                            <td>{formatNumber(lang, layer.blocks)}</td>
                            <td>{formatNumber(lang, layer.cumulativeBlocks)}</td>
                            <td dir="ltr">
                              {formatStacks(layer.stacks, layer.remainder, lang, ui)}
                            </td>
                            <td dir="ltr">
                              {`${formatNumber(lang, layer.spanX)} × ${formatNumber(lang, layer.spanZ)}`}
                            </td>
                            <td>
                              <button
                                type="button"
                                className={active ? 'btn primary' : 'btn'}
                                aria-label={viewLayerLabel(
                                  ui.viewLayer,
                                  ui.colLayer,
                                  formatNumber(lang, layer.y),
                                )}
                                onClick={() => setLayerY(layer.y)}
                              >
                                {ui.viewLayer}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
