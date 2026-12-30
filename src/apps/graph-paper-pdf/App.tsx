import { useMemo, useState } from 'react';
import { IconDownload } from '@tabler/icons-react';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildGridGeometry,
  COLOR_PRESETS,
  DEFAULT_GRID_CONFIG,
  GRID_PATTERNS,
  MAX_MARGIN_MM,
  MAX_OPACITY,
  MAX_PAGE_COUNT,
  MAX_SPACING_MM,
  MAX_THICKNESS_PT,
  MIN_MARGIN_MM,
  MIN_OPACITY,
  MIN_PAGE_COUNT,
  MIN_SPACING_MM,
  MIN_THICKNESS_PT,
  normalizeHexColor,
  PAGE_ORIENTATIONS,
  PAPER_SIZE_IDS,
  type ColorPreset,
  type GridConfig,
  type GridError,
  type GridGeometry,
  type GridPattern,
  type PageOrientation,
  type PaperSizeId,
} from './grid';
import { generateGridPdf, GridPdfError } from './pdf';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function fmtSvg(n: number): string {
  return n.toFixed(2).replace(/\.00$/, '');
}

function patternLabel(pattern: GridPattern, ui: Record<string, string>): string {
  switch (pattern) {
    case 'dot':
      return ui.patternDot;
    case 'graph':
      return ui.patternGraph;
    case 'lined':
      return ui.patternLined;
    case 'isometric':
      return ui.patternIsometric;
    case 'hex':
      return ui.patternHex;
  }
}

function paperLabel(paper: PaperSizeId, ui: Record<string, string>): string {
  switch (paper) {
    case 'A4':
      return ui.paperA4;
    case 'Letter':
      return ui.paperLetter;
    case 'A5':
      return ui.paperA5;
    case 'Legal':
      return ui.paperLegal;
  }
}

function orientationLabel(orientation: PageOrientation, ui: Record<string, string>): string {
  return orientation === 'portrait' ? ui.orientationPortrait : ui.orientationLandscape;
}

function presetLabel(id: ColorPreset['id'], ui: Record<string, string>): string {
  switch (id) {
    case 'coolGray':
      return ui.colorPresetCoolGray;
    case 'blueprintBlue':
      return ui.colorPresetBlueprintBlue;
    case 'softSlate':
      return ui.colorPresetSoftSlate;
    case 'warmSepia':
      return ui.colorPresetWarmSepia;
  }
}

function mapGridError(error: GridError, ui: Record<string, string>, numFmt: Intl.NumberFormat): string {
  const limit = (value: number) => numFmt.format(value);
  switch (error.code) {
    case 'invalidPattern':
      return ui.errorInvalidPattern;
    case 'invalidPaperSize':
      return ui.errorInvalidPaperSize;
    case 'invalidOrientation':
      return ui.errorInvalidOrientation;
    case 'invalidSpacing':
      return formatTemplate(ui.errorInvalidSpacing, {
        min: limit(error.min ?? MIN_SPACING_MM),
        max: limit(error.max ?? MAX_SPACING_MM),
      });
    case 'invalidMargin':
      return formatTemplate(ui.errorInvalidMargin, {
        min: limit(error.min ?? MIN_MARGIN_MM),
        max: limit(error.max ?? MAX_MARGIN_MM),
      });
    case 'marginTooLarge':
      return formatTemplate(ui.errorMarginTooLarge, {
        max: limit(error.max ?? 0),
      });
    case 'invalidThickness':
      return formatTemplate(ui.errorInvalidThickness, {
        min: limit(error.min ?? MIN_THICKNESS_PT),
        max: limit(error.max ?? MAX_THICKNESS_PT),
      });
    case 'invalidOpacity':
      return formatTemplate(ui.errorInvalidOpacity, {
        min: limit(error.min ?? MIN_OPACITY),
        max: limit(error.max ?? MAX_OPACITY),
      });
    case 'invalidColor':
      return ui.errorInvalidColor;
    case 'invalidPageCount':
      return formatTemplate(ui.errorInvalidPageCount, {
        min: limit(error.min ?? MIN_PAGE_COUNT),
        max: limit(error.max ?? MAX_PAGE_COUNT),
      });
    default:
      return ui.errorPdfFailed;
  }
}

interface SvgLineGroup {
  key: string;
  colorHex: string;
  thicknessPt: number;
  opacity: number;
  d: string;
}

function buildSvgLineGroups(geometry: GridGeometry): SvgLineGroup[] {
  const map = new Map<string, { colorHex: string; thicknessPt: number; opacity: number; parts: string[] }>();
  const h = geometry.pageHeightPt;

  for (const line of geometry.lines) {
    const key = `${line.colorHex}|${line.thicknessPt.toFixed(3)}|${line.opacity.toFixed(3)}`;
    let group = map.get(key);
    if (!group) {
      group = {
        colorHex: line.colorHex,
        thicknessPt: line.thicknessPt,
        opacity: line.opacity,
        parts: [],
      };
      map.set(key, group);
    }
    group.parts.push(`M${fmtSvg(line.x1)} ${fmtSvg(h - line.y1)}L${fmtSvg(line.x2)} ${fmtSvg(h - line.y2)}`);
  }

  return Array.from(map.entries()).map(([key, group]) => ({
    key,
    colorHex: group.colorHex,
    thicknessPt: group.thicknessPt,
    opacity: group.opacity,
    d: group.parts.join(''),
  }));
}

function buildSvgDotsPath(geometry: GridGeometry): string {
  if (geometry.dots.length === 0) return '';
  const h = geometry.pageHeightPt;
  const parts: string[] = new Array(geometry.dots.length);

  for (let i = 0; i < geometry.dots.length; i++) {
    const dot = geometry.dots[i];
    const r = dot.radiusPt;
    const x = fmtSvg(dot.x);
    const y = fmtSvg(h - dot.y);
    const rStr = fmtSvg(r);
    const dStr = fmtSvg(r * 2);
    parts[i] = `M${x} ${y}m-${rStr},0a${rStr},${rStr} 0 1,0 ${dStr},0a${rStr},${rStr} 0 1,0 -${dStr},0`;
  }
  return parts.join('');
}

export default function App({ lang, ui }: AppProps) {
  const [pattern, setPattern] = useState<GridPattern>(DEFAULT_GRID_CONFIG.pattern);
  const [paperSize, setPaperSize] = useState<PaperSizeId>(DEFAULT_GRID_CONFIG.paperSize);
  const [orientation, setOrientation] = useState<PageOrientation>(DEFAULT_GRID_CONFIG.orientation);
  const [spacingText, setSpacingText] = useState(String(DEFAULT_GRID_CONFIG.spacingMm));
  const [marginText, setMarginText] = useState(String(DEFAULT_GRID_CONFIG.marginMm));
  const [thicknessText, setThicknessText] = useState(String(DEFAULT_GRID_CONFIG.thicknessPt));
  const [opacityText, setOpacityText] = useState(String(DEFAULT_GRID_CONFIG.opacity));
  const [colorText, setColorText] = useState(DEFAULT_GRID_CONFIG.colorHex);
  const [pageCountText, setPageCountText] = useState(String(DEFAULT_GRID_CONFIG.pageCount));
  const [majorLines, setMajorLines] = useState(DEFAULT_GRID_CONFIG.majorLines);
  const [marginLine, setMarginLine] = useState(DEFAULT_GRID_CONFIG.marginLine);

  const [generating, setGenerating] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const localeCode = getLocale(lang).code;

  const numFmt = useMemo(
    () => new Intl.NumberFormat(localeCode, { maximumFractionDigits: 2 }),
    [localeCode],
  );
  const intFmt = useMemo(
    () => new Intl.NumberFormat(localeCode, { maximumFractionDigits: 0 }),
    [localeCode],
  );

  const config = useMemo<GridConfig>(() => {
    const parseNum = (raw: string) => (raw.trim() === '' ? Number.NaN : Number(raw));
    return {
      pattern,
      paperSize,
      orientation,
      spacingMm: parseNum(spacingText),
      marginMm: parseNum(marginText),
      thicknessPt: parseNum(thicknessText),
      opacity: parseNum(opacityText),
      colorHex: colorText,
      pageCount: parseNum(pageCountText),
      majorLines,
      marginLine,
    };
  }, [
    pattern,
    paperSize,
    orientation,
    spacingText,
    marginText,
    thicknessText,
    opacityText,
    colorText,
    pageCountText,
    majorLines,
    marginLine,
  ]);

  const result = useMemo(() => buildGridGeometry(config), [config]);
  const validationError = !result.ok ? mapGridError(result.error, ui, numFmt) : '';
  const geometry = result.ok ? result.value : null;

  const svgLineGroups = useMemo(
    () => (geometry && geometry.lines.length > 0 ? buildSvgLineGroups(geometry) : []),
    [geometry],
  );
  const svgDotsPath = useMemo(
    () => (geometry && geometry.dots.length > 0 ? buildSvgDotsPath(geometry) : ''),
    [geometry],
  );

  const normalizedColor = normalizeHexColor(colorText);
  const colorPickerValue = normalizedColor ?? DEFAULT_GRID_CONFIG.colorHex;

  function clearFeedback() {
    setPdfError('');
    setSuccessMessage('');
  }

  async function handleDownload() {
    if (!result.ok || generating) return;
    setPdfError('');
    setSuccessMessage('');
    setGenerating(true);

    try {
      const output = await generateGridPdf(result.value.config);
      const blob = new Blob([output.bytes.slice()], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = output.filename;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);

      setSuccessMessage(
        formatTemplate(ui.savedSuccess, {
          pages: output.geometry.config.pageCount,
          filename: output.filename,
        }),
      );
    } catch (err) {
      if (err instanceof GridPdfError && err.code === 'invalidConfig' && err.gridError) {
        setPdfError(mapGridError(err.gridError, ui, numFmt));
      } else {
        setPdfError(ui.errorPdfFailed);
      }
    } finally {
      setGenerating(false);
    }
  }

  const previewAriaLabel = geometry
    ? formatTemplate(ui.previewAriaLabel, {
        pattern: patternLabel(geometry.config.pattern, ui),
        paper: geometry.config.paperSize,
        orientation: orientationLabel(geometry.config.orientation, ui),
        spacing: numFmt.format(geometry.config.spacingMm),
      })
    : ui.previewTitle;

  const isDot = pattern === 'dot';

  return (
    <div className="split">
      <div className="panel stack">
        <strong style={{ fontSize: '0.95rem' }}>{ui.settingsTitle}</strong>

        <div className="stack" style={{ gap: '0.4rem' }}>
          <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>{ui.patternLabel}</span>
          <div
            role="tablist"
            aria-label={ui.patternLabel}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.4rem',
            }}
          >
            {GRID_PATTERNS.map((item) => {
              const active = pattern === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={active ? 'btn primary' : 'btn'}
                  onClick={() => {
                    setPattern(item);
                    clearFeedback();
                  }}
                  style={{
                    paddingInline: '0.7rem',
                    paddingBlock: '0.45rem',
                    fontSize: '0.85rem',
                  }}
                >
                  {patternLabel(item, ui)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pair">
          <label htmlFor="grid-paper-size">
            {ui.paperSizeLabel}
            <select
              id="grid-paper-size"
              value={paperSize}
              onChange={(e) => {
                setPaperSize(e.target.value as PaperSizeId);
                clearFeedback();
              }}
            >
              {PAPER_SIZE_IDS.map((sizeId) => (
                <option key={sizeId} value={sizeId}>
                  {paperLabel(sizeId, ui)}
                </option>
              ))}
            </select>
          </label>

          <div className="stack" style={{ gap: '0.3rem' }}>
            <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>{ui.orientationLabel}</span>
            <div className="row" role="group" aria-label={ui.orientationLabel} style={{ gap: '0.4rem' }}>
              {PAGE_ORIENTATIONS.map((orient) => {
                const active = orientation === orient;
                return (
                  <button
                    key={orient}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => {
                      setOrientation(orient);
                      clearFeedback();
                    }}
                    style={{ flex: 1, justifyContent: 'center', paddingInline: '0.5rem' }}
                  >
                    {orientationLabel(orient, ui)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="pair">
          <label htmlFor="grid-spacing">
            {ui.spacingLabel}
            <input
              id="grid-spacing"
              type="number"
              dir="ltr"
              min={MIN_SPACING_MM}
              max={MAX_SPACING_MM}
              step={0.5}
              value={spacingText}
              onChange={(e) => {
                setSpacingText(e.target.value);
                clearFeedback();
              }}
            />
          </label>

          <label htmlFor="grid-margin">
            {ui.marginLabel}
            <input
              id="grid-margin"
              type="number"
              dir="ltr"
              min={MIN_MARGIN_MM}
              max={MAX_MARGIN_MM}
              step={1}
              value={marginText}
              onChange={(e) => {
                setMarginText(e.target.value);
                clearFeedback();
              }}
            />
          </label>
        </div>

        {pattern === 'hex' && (
          <p className="meta" style={{ margin: 0 }}>
            {ui.spacingHexHint}
          </p>
        )}

        <div className="pair">
          <label htmlFor="grid-thickness">
            {isDot ? ui.thicknessDotLabel : ui.thicknessLineLabel}
            <input
              id="grid-thickness"
              type="number"
              dir="ltr"
              min={MIN_THICKNESS_PT}
              max={MAX_THICKNESS_PT}
              step={0.1}
              value={thicknessText}
              onChange={(e) => {
                setThicknessText(e.target.value);
                clearFeedback();
              }}
            />
          </label>

          <label htmlFor="grid-opacity">
            {ui.opacityLabel}
            <input
              id="grid-opacity"
              type="number"
              dir="ltr"
              min={MIN_OPACITY}
              max={MAX_OPACITY}
              step={0.05}
              value={opacityText}
              onChange={(e) => {
                setOpacityText(e.target.value);
                clearFeedback();
              }}
            />
          </label>
        </div>

        <div className="stack" style={{ gap: '0.4rem' }}>
          <label htmlFor="grid-color-hex">{ui.colorLabel}</label>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            {COLOR_PRESETS.map((preset) => {
              const active = normalizedColor === preset.hex;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => {
                    setColorText(preset.hex);
                    clearFeedback();
                  }}
                  style={{
                    gap: '0.4rem',
                    paddingInline: '0.6rem',
                    paddingBlock: '0.35rem',
                    fontSize: '0.82rem',
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: '0.85rem',
                      height: '0.85rem',
                      borderRadius: '999px',
                      backgroundColor: preset.hex,
                      border: '1px solid rgba(15, 23, 42, 0.25)',
                      flexShrink: 0,
                    }}
                  />
                  {presetLabel(preset.id, ui)}
                </button>
              );
            })}
          </div>
          <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
            <input
              id="grid-color-picker"
              type="color"
              aria-label={ui.colorLabel}
              value={colorPickerValue}
              onChange={(e) => {
                setColorText(e.target.value);
                clearFeedback();
              }}
              style={{ width: '2.6rem', minWidth: '2.6rem', height: '2.35rem', padding: '2px' }}
            />
            <input
              id="grid-color-hex"
              type="text"
              dir="ltr"
              value={colorText}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => {
                setColorText(e.target.value);
                clearFeedback();
              }}
              style={{ minWidth: 0, flex: 1 }}
            />
          </div>
        </div>

        <label htmlFor="grid-page-count">
          {ui.pageCountLabel}
          <input
            id="grid-page-count"
            type="number"
            dir="ltr"
            min={MIN_PAGE_COUNT}
            max={MAX_PAGE_COUNT}
            step={1}
            value={pageCountText}
            onChange={(e) => {
              setPageCountText(e.target.value);
              clearFeedback();
            }}
          />
        </label>

        {pattern === 'graph' && (
          <label
            htmlFor="grid-major-lines"
            className="row"
            style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}
          >
            <input
              id="grid-major-lines"
              type="checkbox"
              checked={majorLines}
              onChange={(e) => {
                setMajorLines(e.target.checked);
                clearFeedback();
              }}
              style={{ width: 'auto', minHeight: 'auto', margin: 0 }}
            />
            <span>{ui.majorLinesLabel}</span>
          </label>
        )}

        {pattern === 'lined' && (
          <label
            htmlFor="grid-margin-line"
            className="row"
            style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}
          >
            <input
              id="grid-margin-line"
              type="checkbox"
              checked={marginLine}
              onChange={(e) => {
                setMarginLine(e.target.checked);
                clearFeedback();
              }}
              style={{ width: 'auto', minHeight: 'auto', margin: 0 }}
            />
            <span>{ui.marginLineLabel}</span>
          </label>
        )}

        {validationError && (
          <p role="alert" style={{ margin: 0 }}>
            {validationError}
          </p>
        )}
      </div>

      <div className="panel stack" aria-live="polite">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <h2 style={{ margin: 0 }}>{ui.previewTitle}</h2>
          {geometry && (
            <span className="meta" dir="ltr" style={{ margin: 0 }}>
              {formatTemplate(ui.sheetDimensionsMm, {
                width: numFmt.format(geometry.pageWidthMm),
                height: numFmt.format(geometry.pageHeightMm),
              })}
            </span>
          )}
        </div>

        {pdfError && <p role="alert">{pdfError}</p>}

        {geometry && (
          <div
            dir="ltr"
            style={{
              padding: '1rem',
              borderRadius: '8px',
              background: 'var(--panel-subtle, rgba(148, 163, 184, 0.1))',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <svg
              role="img"
              aria-label={previewAriaLabel}
              viewBox={`0 0 ${geometry.pageWidthPt} ${geometry.pageHeightPt}`}
              style={{
                width: '100%',
                maxWidth: geometry.pageWidthPt > geometry.pageHeightPt ? '440px' : '320px',
                height: 'auto',
                display: 'block',
                background: '#ffffff',
                borderRadius: '4px',
                boxShadow: '0 4px 18px rgba(15, 23, 42, 0.12)',
                border: '1px solid rgba(148, 163, 184, 0.45)',
              }}
            >
              <rect
                x={0}
                y={0}
                width={geometry.pageWidthPt}
                height={geometry.pageHeightPt}
                fill="#ffffff"
              />
              {geometry.config.marginMm > 0 && (
                <rect
                  x={geometry.bounds.xMin}
                  y={geometry.bounds.yMin}
                  width={geometry.bounds.widthPt}
                  height={geometry.bounds.heightPt}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth={0.6}
                  strokeDasharray="4 4"
                  opacity={0.28}
                />
              )}
              {svgLineGroups.map((group) => (
                <path
                  key={group.key}
                  d={group.d}
                  fill="none"
                  stroke={group.colorHex}
                  strokeWidth={group.thicknessPt}
                  strokeOpacity={group.opacity}
                  strokeLinecap="square"
                />
              ))}
              {svgDotsPath && (
                <path
                  d={svgDotsPath}
                  fill={geometry.config.colorHex}
                  fillOpacity={geometry.config.opacity}
                />
              )}
            </svg>
          </div>
        )}

        {geometry && (
          <>
            <div className="pair" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
              <div className="stat">
                <span>{ui.statDimensionsPt}</span>
                <strong dir="ltr" style={{ fontSize: '0.95rem' }}>
                  {formatTemplate(ui.statDimensionsValue, {
                    width: numFmt.format(geometry.pageWidthPt),
                    height: numFmt.format(geometry.pageHeightPt),
                  })}
                </strong>
              </div>
              <div className="stat">
                <span>{geometry.config.pattern === 'dot' ? ui.statElementsDots : ui.statElementsLines}</span>
                <strong dir="ltr" style={{ fontSize: '0.95rem' }}>
                  {geometry.config.pattern === 'dot'
                    ? formatTemplate(ui.statDotsSummary, {
                        total: intFmt.format(geometry.stats.dotCount),
                        cols: intFmt.format(geometry.stats.columnCount),
                        rows: intFmt.format(geometry.stats.rowCount),
                      })
                    : intFmt.format(geometry.stats.lineCount)}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statPages}</span>
                <strong dir="ltr" style={{ fontSize: '0.95rem' }}>
                  {intFmt.format(geometry.config.pageCount)}
                </strong>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.outputFilenameLabel}</span>
              <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
                {geometry.filename}
              </code>
            </div>
          </>
        )}

        {successMessage && (
          <p className="meta" role="status" style={{ margin: 0 }}>
            {successMessage}
          </p>
        )}

        <div className="actions" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className="btn primary"
            disabled={!result.ok || generating}
            onClick={() => void handleDownload()}
          >
            <IconDownload size={18} aria-hidden />
            {generating ? ui.generatingPdf : ui.downloadButton}
          </button>
        </div>

        <p className="meta" style={{ margin: 0 }}>
          {ui.printTip}
        </p>

        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyNote}
        </p>
      </div>
    </div>
  );
}
