import { useMemo, useState, type CSSProperties } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconLayoutGrid,
  IconPlus,
  IconRestore,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  addTile,
  analyzeGrid,
  buildFullHtmlDocument,
  findFirstOpenSlot,
  getPresetConfig,
  GRID_PRESETS,
  MAX_COLUMNS,
  MAX_GAP_PX,
  MAX_HEIGHT_PX,
  MAX_LABEL_LENGTH,
  MAX_ROWS,
  MIN_COLUMNS,
  MIN_GAP_PX,
  MIN_HEIGHT_PX,
  MIN_ROWS,
  removeTile,
  resizeGrid,
  updateTile,
  validateCustomTemplate,
  type GridConfig,
  type GridErrorCode,
  type OutputFormat,
  type PresetId,
  type TemplateMode,
} from './grid';

type AccentStyle = {
  bg: string;
  border: string;
  text: string;
};

const TILE_ACCENTS: readonly AccentStyle[] = [
  { bg: 'rgba(37, 99, 235, 0.14)', border: 'rgba(37, 99, 235, 0.45)', text: 'inherit' },
  { bg: 'rgba(13, 148, 136, 0.14)', border: 'rgba(13, 148, 136, 0.45)', text: 'inherit' },
  { bg: 'rgba(124, 58, 237, 0.13)', border: 'rgba(124, 58, 237, 0.42)', text: 'inherit' },
  { bg: 'rgba(217, 119, 6, 0.14)', border: 'rgba(217, 119, 6, 0.48)', text: 'inherit' },
  { bg: 'rgba(225, 29, 72, 0.12)', border: 'rgba(225, 29, 72, 0.42)', text: 'inherit' },
  { bg: 'rgba(5, 150, 105, 0.14)', border: 'rgba(5, 150, 105, 0.45)', text: 'inherit' },
  { bg: 'rgba(2, 132, 199, 0.14)', border: 'rgba(2, 132, 199, 0.45)', text: 'inherit' },
  { bg: 'rgba(71, 85, 105, 0.15)', border: 'rgba(71, 85, 105, 0.45)', text: 'inherit' },
];

const INITIAL_PRESET: PresetId = 'bento';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    return Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match;
  });
}

function getPresetLabel(ui: Record<string, string>, id: PresetId): string {
  switch (id) {
    case 'bento':
      return ui.presetBento;
    case 'hero-sidebar':
      return ui.presetHeroSidebar;
    case 'holy-grail':
      return ui.presetHolyGrail;
    case 'feature-3col':
      return ui.presetFeature3col;
    case 'dashboard':
      return ui.presetDashboard;
    case 'asymmetric':
      return ui.presetAsymmetric;
  }
}

function getErrorMessage(ui: Record<string, string>, code: GridErrorCode): string {
  switch (code) {
    case 'invalid_template':
      return ui.errInvalidTemplate;
    case 'too_many_tiles':
      return ui.errTooManyTiles;
    case 'invalid_columns':
      return ui.errInvalidColumns;
    case 'invalid_rows':
      return ui.errInvalidRows;
    case 'invalid_gap':
      return ui.errInvalidGap;
    case 'invalid_height':
      return ui.errInvalidHeight;
    case 'invalid_number':
      return ui.errInvalidNumber;
  }
}

function rangeOptions(count: number): number[] {
  return Array.from({ length: Math.max(1, count) }, (_, idx) => idx + 1);
}

export default function App({ lang, ui, common }: AppProps) {
  const [config, setConfig] = useState<GridConfig>(() => getPresetConfig(INITIAL_PRESET));
  const [activePreset, setActivePreset] = useState<PresetId | null>(INITIAL_PRESET);
  const [selectedId, setSelectedId] = useState<string | null>(
    () => getPresetConfig(INITIAL_PRESET).tiles[0]?.id ?? null,
  );
  const [outputTab, setOutputTab] = useState<OutputFormat>('css');
  const [actionError, setActionError] = useState<GridErrorCode | null>(null);
  const [fullNotice, setFullNotice] = useState(false);

  const analysis = useMemo(() => analyzeGrid(config), [config]);

  const templateError = useMemo<GridErrorCode | null>(() => {
    if (config.templateMode !== 'custom') return null;
    const checked = validateCustomTemplate(config.customColTemplate);
    return checked.ok ? null : checked.error;
  }, [config.templateMode, config.customColTemplate]);

  const selectedTile = useMemo(
    () => analysis.config.tiles.find((tile) => tile.id === selectedId) ?? null,
    [analysis.config.tiles, selectedId],
  );

  const overlappingSet = useMemo(
    () => new Set(analysis.overlaps.overlappingTileIds),
    [analysis.overlaps.overlappingTileIds],
  );

  const emptyCellsList = useMemo(() => {
    const occupied = new Set<string>();
    for (const tile of analysis.config.tiles) {
      for (let r = tile.rowStart; r < tile.rowStart + tile.rowSpan; r += 1) {
        for (let c = tile.colStart; c < tile.colStart + tile.colSpan; c += 1) {
          occupied.add(`${r}:${c}`);
        }
      }
    }
    const cells: { row: number; col: number }[] = [];
    for (let r = 1; r <= analysis.config.rows; r += 1) {
      for (let c = 1; c <= analysis.config.columns; c += 1) {
        if (!occupied.has(`${r}:${c}`)) {
          cells.push({ row: r, col: c });
        }
      }
    }
    return cells;
  }, [analysis.config.columns, analysis.config.rows, analysis.config.tiles]);

  const activeCode = useMemo(() => {
    switch (outputTab) {
      case 'css':
        return analysis.cssOutput;
      case 'html':
        return analysis.htmlOutput;
      case 'tailwind':
        return analysis.tailwindOutput;
      case 'areas':
        return analysis.areasOutput;
    }
  }, [analysis, outputTab]);

  const activeCssForDownload = outputTab === 'areas' ? analysis.areasOutput : analysis.cssOutput;

  const fullHtmlDownload = useMemo(
    () => buildFullHtmlDocument(ui.outputHeading, activeCssForDownload, analysis.htmlOutput, lang),
    [ui.outputHeading, activeCssForDownload, analysis.htmlOutput, lang],
  );

  const coverageDisplay = useMemo(
    () =>
      formatNumber(lang, analysis.stats.coverageRatio, {
        style: 'percent',
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
      }),
    [lang, analysis.stats.coverageRatio],
  );

  const previewColGap = Math.min(config.colGap, 32);
  const previewRowGap = Math.min(config.rowGap, 32);
  const previewMinHeight = Math.max(220, Math.min(config.minHeight || 280, 440));
  // Fixed pixel tracks would squeeze the fr columns to nothing on a narrow screen.
  const hasFixedTracks = config.templateMode === 'custom' && analysis.cssTemplateColumns.includes('px');
  const canvasMinWidth = config.columns >= 9 || hasFixedTracks ? 640 : config.columns >= 6 ? 480 : 0;

  function applyPreset(id: PresetId) {
    const next = getPresetConfig(id);
    setConfig(next);
    setActivePreset(id);
    setSelectedId(next.tiles[0]?.id ?? null);
    setActionError(null);
    setFullNotice(false);
  }

  function handleReset() {
    applyPreset(INITIAL_PRESET);
    setOutputTab('css');
  }

  function handleAddTile(preferredSlot?: { rowStart: number; colStart: number }) {
    const openSlot =
      preferredSlot ?? findFirstOpenSlot(config.tiles, config.columns, config.rows);
    const label = `${ui.tileLabelPrefix} ${config.tiles.length + 1}`;
    const result = addTile(config, label, preferredSlot);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    setConfig(result.value.config);
    setSelectedId(result.value.addedTile.id);
    setActivePreset(null);
    setActionError(null);
    setFullNotice(openSlot === null);
  }

  function handleRemoveSelected() {
    if (!selectedTile) return;
    const next = removeTile(config, selectedTile.id);
    setConfig(next);
    setSelectedId(next.tiles[0]?.id ?? null);
    setActivePreset(null);
    setActionError(null);
    setFullNotice(false);
  }

  function handlePatchTile(
    patch: Partial<{
      label: string;
      colStart: number;
      rowStart: number;
      colSpan: number;
      rowSpan: number;
    }>,
  ) {
    if (!selectedTile) return;
    setConfig((prev) => updateTile(prev, selectedTile.id, patch));
    setActivePreset(null);
    setActionError(null);
    setFullNotice(false);
  }

  function handleColumnsChange(nextCols: number) {
    setConfig((prev) => resizeGrid(prev, nextCols, prev.rows));
    setActivePreset(null);
    setActionError(null);
    setFullNotice(false);
  }

  function handleRowsChange(nextRows: number) {
    setConfig((prev) => resizeGrid(prev, prev.columns, nextRows));
    setActivePreset(null);
    setActionError(null);
    setFullNotice(false);
  }

  const maxColSpanForSelected = selectedTile
    ? config.columns - selectedTile.colStart + 1
    : config.columns;
  const maxRowSpanForSelected = selectedTile ? config.rows - selectedTile.rowStart + 1 : config.rows;

  const canvasGridStyle: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: analysis.cssTemplateColumns,
    gridTemplateRows: `repeat(${analysis.config.rows}, minmax(56px, 1fr))`,
    columnGap: `${previewColGap}px`,
    rowGap: `${previewRowGap}px`,
    minHeight: `${previewMinHeight}px`,
    minWidth: canvasMinWidth ? `${canvasMinWidth}px` : undefined,
    padding: '0.75rem',
    borderRadius: 12,
    border: '1px solid var(--border, rgba(128, 128, 128, 0.25))',
    background: 'rgba(148, 163, 184, 0.06)',
  };

  const tabs: { id: OutputFormat; label: string }[] = [
    { id: 'css', label: ui.tabCss },
    { id: 'html', label: ui.tabHtml },
    { id: 'tailwind', label: ui.tabTailwind },
    { id: 'areas', label: ui.tabAreas },
  ];

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      {/* Presets bar */}
      <section className="panel stack" style={{ minWidth: 0, gap: '0.6rem' }}>
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <strong className="meta">{ui.presetsHeading}</strong>
          <button type="button" className="btn" onClick={handleReset}>
            <IconRestore size={17} aria-hidden />
            {common.reset}
          </button>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          {GRID_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={activePreset === preset.id ? 'btn primary' : 'btn'}
              aria-pressed={activePreset === preset.id}
              onClick={() => applyPreset(preset.id)}
            >
              {getPresetLabel(ui, preset.id)}
            </button>
          ))}
        </div>
      </section>

      {/* Stats */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="stat">
          <span className="meta">{ui.statGridLabel}</span>
          <strong dir="ltr">
            {analysis.stats.columns}×{analysis.stats.rows}
          </strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statTilesLabel}</span>
          <strong dir="ltr">{analysis.stats.tileCount}</strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statOverlapsLabel}</span>
          <strong
            dir="ltr"
            style={{ color: analysis.stats.hasOverlaps ? '#b91c1c' : undefined }}
          >
            {analysis.stats.overlapCellCount}
          </strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statCoverageLabel}</span>
          <strong dir="ltr">{coverageDisplay}</strong>
          <span className="meta">
            {formatTemplate(ui.statSlotsValue, {
              covered: analysis.stats.coveredCells,
              total: analysis.stats.totalCells,
            })}
          </span>
        </div>
      </section>

      {/* Overlap alert */}
      {analysis.stats.hasOverlaps && (
        <div
          role="alert"
          className="panel row"
          style={{
            gap: '0.65rem',
            alignItems: 'flex-start',
            justifyContent: 'flex-start',
            borderColor: 'rgba(217, 119, 6, 0.55)',
            background: 'rgba(217, 119, 6, 0.1)',
          }}
        >
          <IconAlertTriangle size={20} aria-hidden style={{ flexShrink: 0, color: '#b45309' }} />
          <div className="stack" style={{ gap: '0.2rem', minWidth: 0 }}>
            <strong>{ui.overlapWarningTitle}</strong>
            <span className="meta">
              {formatTemplate(ui.overlapWarningDetail, {
                cells: analysis.stats.overlapCellCount,
                pairs: analysis.stats.overlapPairCount,
              })}
            </span>
          </div>
        </div>
      )}

      {/* Main split: Controls & Interactive Canvas */}
      <div className="split">
        {/* Controls panel */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{ui.containerHeading}</h2>

          <Range
            label={ui.columnsLabel}
            value={config.columns}
            min={MIN_COLUMNS}
            max={MAX_COLUMNS}
            onChange={handleColumnsChange}
          />
          <Range
            label={ui.rowsLabel}
            value={config.rows}
            min={MIN_ROWS}
            max={MAX_ROWS}
            onChange={handleRowsChange}
          />

          <label>
            {ui.templateModeLabel}
            <select
              value={config.templateMode}
              onChange={(e) => {
                const nextMode = e.target.value as TemplateMode;
                setConfig((prev) => ({
                  ...prev,
                  templateMode: nextMode,
                  customColTemplate:
                    nextMode === 'custom' && !prev.customColTemplate.trim()
                      ? `repeat(${prev.columns}, minmax(0, 1fr))`
                      : prev.customColTemplate,
                }));
                setActivePreset(null);
              }}
            >
              <option value="minmax">{ui.templateMinmax}</option>
              <option value="fr">{ui.templateFr}</option>
              <option value="custom">{ui.templateCustom}</option>
            </select>
          </label>

          {config.templateMode === 'custom' && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <label>
                {ui.customTemplateLabel}
                <input
                  type="text"
                  dir="ltr"
                  value={config.customColTemplate}
                  placeholder={ui.customTemplatePlaceholder}
                  maxLength={200}
                  onChange={(e) => {
                    setConfig((prev) => ({ ...prev, customColTemplate: e.target.value }));
                    setActivePreset(null);
                  }}
                />
              </label>
              {templateError && (
                <p role="alert" style={{ margin: 0, color: '#b91c1c', fontSize: '0.88rem' }}>
                  {getErrorMessage(ui, templateError)}
                </p>
              )}
            </div>
          )}

          <div className="pair">
            <Range
              label={ui.colGapLabel}
              value={config.colGap}
              min={MIN_GAP_PX}
              max={MAX_GAP_PX}
              step={2}
              unit="px"
              onChange={(val) => {
                setConfig((prev) => ({ ...prev, colGap: val }));
                setActivePreset(null);
              }}
            />
            <Range
              label={ui.rowGapLabel}
              value={config.rowGap}
              min={MIN_GAP_PX}
              max={MAX_GAP_PX}
              step={2}
              unit="px"
              onChange={(val) => {
                setConfig((prev) => ({ ...prev, rowGap: val }));
                setActivePreset(null);
              }}
            />
          </div>

          <Range
            label={ui.minHeightLabel}
            value={config.minHeight}
            min={MIN_HEIGHT_PX}
            max={MAX_HEIGHT_PX}
            step={20}
            unit="px"
            onChange={(val) => {
              setConfig((prev) => ({ ...prev, minHeight: val }));
              setActivePreset(null);
            }}
          />

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.55rem',
              cursor: 'pointer',
              flexDirection: 'row',
            }}
          >
            <input
              type="checkbox"
              checked={config.mobileStack}
              onChange={(e) => {
                setConfig((prev) => ({ ...prev, mobileStack: e.target.checked }));
                setActivePreset(null);
              }}
              style={{ width: 'auto', margin: 0 }}
            />
            <span>{ui.mobileStackLabel}</span>
          </label>

          <hr
            style={{
              border: 0,
              borderTop: '1px solid var(--border, rgba(128, 128, 128, 0.25))',
              margin: '0.25rem 0',
            }}
          />

          {/* Selected tile editor */}
          <div className="stack" style={{ gap: '0.65rem' }}>
            <div
              className="row"
              style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{ui.tileEditorHeading}</h2>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <button type="button" className="btn primary" onClick={() => handleAddTile()}>
                  <IconPlus size={17} aria-hidden />
                  {ui.addTile}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!selectedTile}
                  onClick={handleRemoveSelected}
                >
                  <IconTrash size={17} aria-hidden />
                  {ui.removeTile}
                </button>
              </div>
            </div>

            {actionError && (
              <p role="alert" style={{ margin: 0, color: '#b91c1c', fontSize: '0.88rem' }}>
                {getErrorMessage(ui, actionError)}
              </p>
            )}

            {fullNotice && (
              <p role="status" className="meta" style={{ margin: 0 }}>
                {ui.fullGridNotice}
              </p>
            )}

            {!selectedTile ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.noTileSelected}
              </p>
            ) : (
              <div className="stack" style={{ gap: '0.65rem' }}>
                <label>
                  {ui.tileNameLabel}
                  <input
                    type="text"
                    maxLength={MAX_LABEL_LENGTH}
                    value={selectedTile.label}
                    onChange={(e) => handlePatchTile({ label: e.target.value })}
                  />
                </label>

                <div className="pair">
                  <label>
                    {ui.colStartLabel}
                    <select
                      value={selectedTile.colStart}
                      onChange={(e) => handlePatchTile({ colStart: Number(e.target.value) })}
                    >
                      {rangeOptions(config.columns).map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {ui.rowStartLabel}
                    <select
                      value={selectedTile.rowStart}
                      onChange={(e) => handlePatchTile({ rowStart: Number(e.target.value) })}
                    >
                      {rangeOptions(config.rows).map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="pair">
                  <label>
                    {ui.colSpanLabel}
                    <select
                      value={selectedTile.colSpan}
                      onChange={(e) => handlePatchTile({ colSpan: Number(e.target.value) })}
                    >
                      {rangeOptions(maxColSpanForSelected).map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {ui.rowSpanLabel}
                    <select
                      value={selectedTile.rowSpan}
                      onChange={(e) => handlePatchTile({ rowSpan: Number(e.target.value) })}
                    >
                      {rangeOptions(maxRowSpanForSelected).map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Visual interactive canvas */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="stack" style={{ gap: '0.2rem' }}>
            <div
              className="row"
              style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.08rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <IconLayoutGrid size={18} aria-hidden />
                {ui.canvasHeading}
              </h2>
              <span className="meta" dir="ltr">
                {analysis.stats.columns} × {analysis.stats.rows}
              </span>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.canvasHint}
            </p>
          </div>

          <div
            style={{
              overflowX: 'auto',
              maxWidth: '100%',
              minWidth: 0,
            }}
          >
            <div role="region" aria-label={ui.canvasAriaLabel} dir="ltr" style={canvasGridStyle}>
              {/* Empty background cell slots */}
              {emptyCellsList.map((cell) => (
                <button
                  key={`empty-${cell.row}-${cell.col}`}
                  type="button"
                  aria-label={formatTemplate(ui.emptySlotAria, {
                    row: cell.row,
                    col: cell.col,
                  })}
                  onClick={() => handleAddTile({ rowStart: cell.row, colStart: cell.col })}
                  style={{
                    gridRow: `${cell.row} / span 1`,
                    gridColumn: `${cell.col} / span 1`,
                    minHeight: 56,
                    borderRadius: 10,
                    border: '1px dashed var(--border, rgba(128, 128, 128, 0.4))',
                    background: 'transparent',
                    color: 'inherit',
                    opacity: 0.55,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0.25rem',
                    fontSize: '0.75rem',
                  }}
                >
                  <IconPlus size={14} aria-hidden />
                </button>
              ))}

              {/* Active tiles */}
              {analysis.config.tiles.map((tile) => {
                const isSelected = tile.id === selectedId;
                const isOverlap = overlappingSet.has(tile.id);
                const accent = TILE_ACCENTS[tile.accent % TILE_ACCENTS.length];
                return (
                  <button
                    key={tile.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedId(tile.id);
                      setFullNotice(false);
                    }}
                    style={{
                      gridColumn: `${tile.colStart} / span ${tile.colSpan}`,
                      gridRow: `${tile.rowStart} / span ${tile.rowSpan}`,
                      zIndex: isSelected ? 4 : isOverlap ? 3 : 2,
                      minHeight: 56,
                      minWidth: 0,
                      borderRadius: 10,
                      padding: '0.5rem 0.6rem',
                      border: isOverlap
                        ? '2px dashed #d97706'
                        : isSelected
                          ? '2px solid var(--blue, #2563eb)'
                          : `1px solid ${accent.border}`,
                      background: isOverlap ? 'rgba(217, 119, 6, 0.2)' : accent.bg,
                      color: accent.text,
                      boxShadow: isSelected
                        ? '0 0 0 3px rgba(37, 99, 235, 0.22)'
                        : undefined,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.2rem',
                      textAlign: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: '0.9rem',
                        maxWidth: '100%',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {tile.label || analysis.areaNamesById[tile.id] || tile.id}
                    </span>
                    <span
                      className="meta"
                      dir="ltr"
                      style={{ fontSize: '0.72rem', opacity: 0.85 }}
                    >
                      {tile.colSpan}×{tile.rowSpan}
                    </span>
                    {(isOverlap || isSelected) && (
                      <span
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 600,
                          padding: '0.05rem 0.4rem',
                          borderRadius: 999,
                          background: isOverlap
                            ? 'rgba(180, 83, 9, 0.18)'
                            : 'rgba(37, 99, 235, 0.18)',
                          color: isOverlap ? '#92400e' : '#1d4ed8',
                        }}
                      >
                        {isOverlap ? ui.overlapBadge : ui.selectedBadge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {analysis.config.tiles.length === 0 && (
            <p className="meta" role="status" style={{ margin: 0 }}>
              {ui.emptyGridNotice}
            </p>
          )}
        </section>
      </div>

      {/* Generated code panel */}
      <section className="panel stack" style={{ minWidth: 0 }}>
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.6rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{ui.outputHeading}</h2>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }} role="tablist">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={outputTab === tab.id}
                className={outputTab === tab.id ? 'btn primary' : 'btn'}
                onClick={() => setOutputTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {outputTab === 'areas' && !analysis.areasValid && (
          <p role="alert" style={{ margin: 0, color: '#b45309', fontSize: '0.9rem' }}>
            {ui.areasInvalidNotice}
          </p>
        )}

        <pre
          className="output"
          dir="ltr"
          style={{
            margin: 0,
            overflowX: 'auto',
            whiteSpace: 'pre',
            maxHeight: 360,
            overflowY: 'auto',
            lineHeight: 1.5,
          }}
        >
          <code>{activeCode}</code>
        </pre>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <Copy common={common} text={activeCode}>
            {ui.copyCode}
          </Copy>
          <Download
            common={common}
            text={activeCssForDownload}
            name={ui.downloadCssLabel}
            type="text/css"
          />
          <Download
            common={common}
            text={fullHtmlDownload}
            name={ui.downloadHtmlLabel}
            type="text/html"
          />
        </div>

        <p className="meta" style={{ margin: 0 }}>
          {ui.exportHint}
        </p>
      </section>

      {/* Tile placement table */}
      <section className="panel stack" style={{ minWidth: 0 }}>
        <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{ui.tileTableHeading}</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colTile}</th>
                <th>{ui.colArea}</th>
                <th>{ui.colPosition}</th>
                <th>{ui.colSpan}</th>
                <th>{ui.colStatus}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {analysis.config.tiles.map((tile) => {
                const isOverlap = overlappingSet.has(tile.id);
                const isSelected = tile.id === selectedId;
                return (
                  <tr key={tile.id}>
                    <td>
                      <strong>{tile.label || analysis.areaNamesById[tile.id] || tile.id}</strong>
                    </td>
                    <td>
                      <code dir="ltr">{analysis.areaNamesById[tile.id]}</code>
                    </td>
                    <td dir="ltr">
                      ({tile.colStart}, {tile.rowStart})
                    </td>
                    <td dir="ltr">
                      {tile.colSpan} × {tile.rowSpan}
                    </td>
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          color: isOverlap ? '#b45309' : '#15803d',
                        }}
                      >
                        {isOverlap ? (
                          <IconAlertTriangle size={14} aria-hidden />
                        ) : (
                          <IconCheck size={14} aria-hidden />
                        )}
                        {isOverlap ? ui.statusOverlap : ui.statusOk}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={isSelected ? 'btn primary' : 'btn'}
                        onClick={() => setSelectedId(tile.id)}
                      >
                        {ui.selectTileBtn}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
