import { useMemo, useState } from 'react';
import {
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconFileTypePdf,
  IconRestore,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildPageGeometry,
  clamp,
  DEFAULT_PAPER_CONFIG,
  inToMm,
  MAJOR_INTERVAL_OPTIONS,
  MAX_DOT_RADIUS_PT,
  MAX_HEADER_LENGTH,
  MAX_LINE_WEIGHT_PT,
  MAX_MARGIN_MM,
  MAX_PAGES,
  MAX_SPACING_MM,
  MIN_DOT_RADIUS_PT,
  MIN_LINE_WEIGHT_PT,
  MIN_MARGIN_MM,
  MIN_PAGES,
  MIN_SPACING_MM,
  mmToIn,
  PAPER_IDS,
  round2,
  sanitizeOutputFilename,
  sanitizeWinAnsi,
  TEMPLATE_IDS,
  THEME_IDS,
  THEME_PRESETS,
  validatePaperConfig,
  type HexOrientation,
  type MajorInterval,
  type MobileLayout,
  type Orientation,
  type PaperConfig,
  type PaperSizeId,
  type SegmentRole,
  type SpacingUnit,
  type TemplateId,
  type ThemePresetId,
} from './paper';
import { generateGridPdf } from './pdf';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function formatFileSize(
  bytes: number,
  lang: AppProps['lang'],
  units: { b: string; kb: string; mb: string },
): string {
  const fmt = new Intl.NumberFormat(getLocale(lang).code, { maximumFractionDigits: 1 });
  if (bytes < 1024) return `${fmt.format(bytes)} ${units.b}`;
  if (bytes < 1024 * 1024) return `${fmt.format(bytes / 1024)} ${units.kb}`;
  return `${fmt.format(bytes / (1024 * 1024))} ${units.mb}`;
}

function triggerPdfDownload(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes.slice()], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function templateLabel(id: TemplateId, ui: Record<string, string>): string {
  switch (id) {
    case 'graph':
      return ui.templateGraph;
    case 'dot-grid':
      return ui.templateDotGrid;
    case 'isometric':
      return ui.templateIsometric;
    case 'hexagonal':
      return ui.templateHexagonal;
    case 'lined':
      return ui.templateLined;
    case 'desktop-wireframe':
      return ui.templateDesktopWireframe;
    case 'mobile-wireframe':
      return ui.templateMobileWireframe;
    case 'blueprint':
      return ui.templateBlueprint;
  }
}

function paperLabel(id: PaperSizeId, ui: Record<string, string>): string {
  switch (id) {
    case 'a4':
      return ui.paperA4;
    case 'a5':
      return ui.paperA5;
    case 'letter':
      return ui.paperLetter;
    case 'legal':
      return ui.paperLegal;
    case 'tabloid':
      return ui.paperTabloid;
  }
}

function themeLabel(id: ThemePresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'gray':
      return ui.themeGray;
    case 'green':
      return ui.themeGreen;
    case 'blueprint':
      return ui.themeBlueprint;
    case 'cream':
      return ui.themeCream;
    case 'black':
      return ui.themeBlack;
  }
}

export default function App({ lang, ui }: AppProps) {
  const [config, setConfig] = useState<PaperConfig>({ ...DEFAULT_PAPER_CONFIG });
  const [previewPage, setPreviewPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const safe = useMemo(() => validatePaperConfig(config), [config]);
  const safePreviewPage = clamp(previewPage, 1, safe.pageCount);
  const theme = THEME_PRESETS[config.theme];

  const geom = useMemo(
    () => buildPageGeometry(config, safePreviewPage),
    [config, safePreviewPage],
  );

  const outputFilename = useMemo(
    () => sanitizeOutputFilename(config.headerTitle, config.template, config.paper),
    [config.headerTitle, config.template, config.paper],
  );

  const sizeUnits = useMemo(
    () => ({ b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb }),
    [ui.unitBytes, ui.unitKb, ui.unitMb],
  );

  function updateConfig<K extends keyof PaperConfig>(key: K, value: PaperConfig[K]) {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setErrorMessage('');
    setSuccessMessage('');
  }

  function handleTemplateSelect(nextTemplate: TemplateId) {
    setConfig((prev) => ({
      ...prev,
      template: nextTemplate,
      theme: nextTemplate === 'blueprint' ? 'blueprint' : prev.template === 'blueprint' && prev.theme === 'blueprint' ? 'gray' : prev.theme,
      spacingMm: nextTemplate === 'lined' && prev.spacingMm === 5 ? 7 : nextTemplate === 'dot-grid' && prev.spacingMm === 7 ? 5 : prev.spacingMm,
    }));
    setErrorMessage('');
    setSuccessMessage('');
  }

  function handleSpacingUnitChange(nextUnit: SpacingUnit) {
    setConfig((prev) => ({ ...prev, spacingUnit: nextUnit }));
    setErrorMessage('');
    setSuccessMessage('');
  }

  function handleReset() {
    setConfig({ ...DEFAULT_PAPER_CONFIG });
    setPreviewPage(1);
    setErrorMessage('');
    setSuccessMessage('');
  }

  async function handleDownloadPdf() {
    setErrorMessage('');
    setSuccessMessage('');
    setExporting(true);
    try {
      const result = await generateGridPdf(config, {
        headerDateLabel: ui.headerDateLabel,
        pageLabel: ui.pageIndicator,
        bpProject: ui.bpProject,
        bpScale: ui.bpScale,
        bpDate: ui.bpDate,
        bpSheet: ui.bpSheet,
      });
      triggerPdfDownload(result.bytes, outputFilename);
      setSuccessMessage(
        formatTemplate(ui.successPdf, {
          filename: outputFilename,
          pages: result.pageCount,
          size: formatFileSize(result.bytes.byteLength, lang, sizeUnits),
        }),
      );
    } catch {
      setErrorMessage(ui.errorPdf);
    } finally {
      setExporting(false);
    }
  }

  const strokeForRole = (role: SegmentRole) => {
    switch (role) {
      case 'major':
        return { stroke: theme.majorHex, width: Math.max(0.65, safe.lineWeightPt * 1.65) };
      case 'accent':
        return { stroke: theme.accentHex, width: Math.max(0.65, safe.lineWeightPt * 1.35) };
      case 'border':
        return { stroke: theme.majorHex, width: Math.max(0.75, safe.lineWeightPt * 1.6) };
      default:
        return { stroke: theme.minorHex, width: safe.lineWeightPt };
    }
  };

  const titleSafe = sanitizeWinAnsi(config.headerTitle.trim());
  const displaySpacing =
    config.spacingUnit === 'in'
      ? round2(mmToIn(safe.spacingMm))
      : safe.spacingMm;
  const minSpacingDisplay =
    config.spacingUnit === 'in'
      ? round2(mmToIn(MIN_SPACING_MM))
      : MIN_SPACING_MM;
  const maxSpacingDisplay =
    config.spacingUnit === 'in'
      ? round2(mmToIn(MAX_SPACING_MM))
      : MAX_SPACING_MM;
  const stepSpacingDisplay = config.spacingUnit === 'in' ? 0.05 : 0.5;
  const spacingUnitSuffix = config.spacingUnit === 'in' ? ui.unitIn : ui.unitMm;

  const showMajorControl =
    config.template === 'graph' ||
    config.template === 'isometric' ||
    config.template === 'blueprint';
  const showSpacingControl = config.template !== 'mobile-wireframe';
  const idPrefix = 'grid-paper';

  return (
    <div className="split">
      {/* LEFT COLUMN — CONTROLS */}
      <div className="stack">
        {/* Template Selector */}
        <section className="panel stack" aria-label={ui.sectionTemplate}>
          <strong>{ui.sectionTemplate}</strong>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(138px, 1fr))',
              gap: '0.45rem',
            }}
          >
            {TEMPLATE_IDS.map((id) => {
              const active = config.template === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  disabled={exporting}
                  onClick={() => handleTemplateSelect(id)}
                  style={{ fontSize: '0.84rem', padding: '0.45rem 0.6rem', textAlign: 'center' }}
                >
                  {templateLabel(id, ui)}
                </button>
              );
            })}
          </div>
        </section>

        {/* Paper & Pages */}
        <section className="panel stack" aria-label={ui.sectionPage}>
          <strong>{ui.sectionPage}</strong>

          <div className="pair">
            <label htmlFor={`${idPrefix}-paper`}>
              {ui.paperLabel}
              <select
                id={`${idPrefix}-paper`}
                value={config.paper}
                disabled={exporting}
                onChange={(e) => updateConfig('paper', e.target.value as PaperSizeId)}
              >
                {PAPER_IDS.map((id) => (
                  <option key={id} value={id}>
                    {paperLabel(id, ui)}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor={`${idPrefix}-orientation`}>
              {ui.orientationLabel}
              <select
                id={`${idPrefix}-orientation`}
                value={config.orientation}
                disabled={exporting}
                onChange={(e) => updateConfig('orientation', e.target.value as Orientation)}
              >
                <option value="portrait">{ui.orientationPortrait}</option>
                <option value="landscape">{ui.orientationLandscape}</option>
              </select>
            </label>
          </div>

          <Range
            label={ui.pageCountLabel}
            value={safe.pageCount}
            min={MIN_PAGES}
            max={MAX_PAGES}
            step={1}
            onChange={(v) => {
              updateConfig('pageCount', v);
              setPreviewPage((prev) => clamp(prev, 1, v));
            }}
          />

          {safe.pageCount > 1 && (
            <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
              <input
                type="checkbox"
                checked={config.showPageNumbers}
                disabled={exporting}
                onChange={(e) => updateConfig('showPageNumbers', e.target.checked)}
              />
              <span>{ui.pageNumbersLabel}</span>
            </label>
          )}
        </section>

        {/* Grid Geometry & Style */}
        <section className="panel stack" aria-label={ui.sectionGrid}>
          <strong>{ui.sectionGrid}</strong>

          {showSpacingControl && (
            <div className="stack" style={{ gap: '0.45rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <span className="meta" style={{ margin: 0 }}>
                  {ui.spacingUnitLabel}
                </span>
                <div className="actions" style={{ gap: '0.35rem' }}>
                  <button
                    type="button"
                    className={config.spacingUnit === 'mm' ? 'btn primary' : 'btn'}
                    aria-pressed={config.spacingUnit === 'mm'}
                    disabled={exporting}
                    onClick={() => handleSpacingUnitChange('mm')}
                    style={{ fontSize: '0.8rem', padding: '0.28rem 0.6rem' }}
                  >
                    {ui.unitMm}
                  </button>
                  <button
                    type="button"
                    className={config.spacingUnit === 'in' ? 'btn primary' : 'btn'}
                    aria-pressed={config.spacingUnit === 'in'}
                    disabled={exporting}
                    onClick={() => handleSpacingUnitChange('in')}
                    style={{ fontSize: '0.8rem', padding: '0.28rem 0.6rem' }}
                  >
                    {ui.unitIn}
                  </button>
                </div>
              </div>

              <Range
                label={ui.spacingLabel}
                value={displaySpacing}
                min={minSpacingDisplay}
                max={maxSpacingDisplay}
                step={stepSpacingDisplay}
                unit={` ${spacingUnitSuffix}`}
                onChange={(v) => {
                  const mm = config.spacingUnit === 'in' ? inToMm(v) : v;
                  updateConfig('spacingMm', round2(clamp(mm, MIN_SPACING_MM, MAX_SPACING_MM)));
                }}
              />
            </div>
          )}

          {config.template === 'dot-grid' && (
            <Range
              label={ui.dotRadiusLabel}
              value={safe.dotRadiusPt}
              min={MIN_DOT_RADIUS_PT}
              max={MAX_DOT_RADIUS_PT}
              step={0.05}
              unit={` ${ui.unitPt}`}
              onChange={(v) => updateConfig('dotRadiusPt', v)}
            />
          )}

          <Range
            label={ui.lineWeightLabel}
            value={safe.lineWeightPt}
            min={MIN_LINE_WEIGHT_PT}
            max={MAX_LINE_WEIGHT_PT}
            step={0.05}
            unit={` ${ui.unitPt}`}
            onChange={(v) => updateConfig('lineWeightPt', v)}
          />

          <Range
            label={ui.marginLabel}
            value={safe.marginMm}
            min={MIN_MARGIN_MM}
            max={MAX_MARGIN_MM}
            step={1}
            unit={` ${ui.unitMm}`}
            onChange={(v) => updateConfig('marginMm', v)}
          />

          {showMajorControl && (
            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta" style={{ margin: 0 }}>
                {ui.majorEveryLabel}
              </span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
                {MAJOR_INTERVAL_OPTIONS.map((interval: MajorInterval) => (
                  <button
                    key={interval}
                    type="button"
                    className={config.majorEvery === interval ? 'btn primary' : 'btn'}
                    aria-pressed={config.majorEvery === interval}
                    disabled={exporting}
                    onClick={() => updateConfig('majorEvery', interval)}
                    style={{ fontSize: '0.82rem', padding: '0.32rem 0.6rem' }}
                  >
                    {interval === 0
                      ? ui.majorNone
                      : formatTemplate(ui.majorCount, { count: interval })}
                  </button>
                ))}
              </div>
            </div>
          )}

          {config.template === 'hexagonal' && (
            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta" style={{ margin: 0 }}>
                {ui.hexOrientationLabel}
              </span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <button
                  type="button"
                  className={config.hexOrientation === 'flat' ? 'btn primary' : 'btn'}
                  aria-pressed={config.hexOrientation === 'flat'}
                  disabled={exporting}
                  onClick={() => updateConfig('hexOrientation', 'flat' as HexOrientation)}
                >
                  {ui.hexFlat}
                </button>
                <button
                  type="button"
                  className={config.hexOrientation === 'pointy' ? 'btn primary' : 'btn'}
                  aria-pressed={config.hexOrientation === 'pointy'}
                  disabled={exporting}
                  onClick={() => updateConfig('hexOrientation', 'pointy' as HexOrientation)}
                >
                  {ui.hexPointy}
                </button>
              </div>
            </div>
          )}

          {config.template === 'lined' && (
            <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
              <input
                type="checkbox"
                checked={config.showMarginLine}
                disabled={exporting}
                onChange={(e) => updateConfig('showMarginLine', e.target.checked)}
              />
              <span>{ui.marginLineLabel}</span>
            </label>
          )}

          {config.template === 'mobile-wireframe' && (
            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta" style={{ margin: 0 }}>
                {ui.mobileLayoutLabel}
              </span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <button
                  type="button"
                  className={config.mobileLayout === '2x3' ? 'btn primary' : 'btn'}
                  aria-pressed={config.mobileLayout === '2x3'}
                  disabled={exporting}
                  onClick={() => updateConfig('mobileLayout', '2x3' as MobileLayout)}
                >
                  {ui.mobile2x3}
                </button>
                <button
                  type="button"
                  className={config.mobileLayout === '3x2' ? 'btn primary' : 'btn'}
                  aria-pressed={config.mobileLayout === '3x2'}
                  disabled={exporting}
                  onClick={() => updateConfig('mobileLayout', '3x2' as MobileLayout)}
                >
                  {ui.mobile3x2}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Theme & Optional Header */}
        <section className="panel stack" aria-label={ui.sectionTheme}>
          <strong>{ui.sectionTheme}</strong>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            {THEME_IDS.map((id) => {
              const preset = THEME_PRESETS[id];
              const active = config.theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  disabled={exporting}
                  onClick={() => updateConfig('theme', id)}
                  style={{ fontSize: '0.82rem', padding: '0.35rem 0.6rem', gap: '0.4rem' }}
                >
                  <span
                    aria-hidden
                    style={{
                      display: 'inline-block',
                      width: '12px',
                      height: '12px',
                      borderRadius: '50%',
                      background: preset.paperHex,
                      border: `2px solid ${preset.majorHex}`,
                      flexShrink: 0,
                    }}
                  />
                  {themeLabel(id, ui)}
                </button>
              );
            })}
          </div>

          <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <input
              type="checkbox"
              checked={config.showHeader}
              disabled={exporting}
              onChange={(e) => updateConfig('showHeader', e.target.checked)}
            />
            <span>{ui.showHeaderLabel}</span>
          </label>

          {(config.showHeader || config.template === 'blueprint') && (
            <label htmlFor={`${idPrefix}-header-title`}>
              {ui.headerTitleLabel}
              <input
                id={`${idPrefix}-header-title`}
                type="text"
                maxLength={MAX_HEADER_LENGTH}
                value={config.headerTitle}
                placeholder={ui.headerTitlePlaceholder}
                disabled={exporting}
                onChange={(e) => updateConfig('headerTitle', e.target.value)}
              />
            </label>
          )}
        </section>

        {/* Actions */}
        <div className="panel stack">
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn primary"
              disabled={exporting}
              onClick={() => void handleDownloadPdf()}
            >
              <IconDownload size={18} aria-hidden />
              {exporting ? ui.generatingPdf : ui.downloadPdf}
            </button>
            <button
              type="button"
              className="btn"
              disabled={exporting}
              onClick={handleReset}
            >
              <IconRestore size={18} aria-hidden />
              {ui.resetDefaults}
            </button>
          </div>

          {errorMessage && (
            <p role="alert" style={{ margin: 0, color: '#b91c1c', fontSize: '0.9rem' }}>
              {errorMessage}
            </p>
          )}

          {successMessage && (
            <p role="status" style={{ margin: 0, fontSize: '0.9rem' }}>
              <IconFileTypePdf
                size={16}
                aria-hidden
                style={{ verticalAlign: '-3px', marginInlineEnd: '0.35rem' }}
              />
              {successMessage}
            </p>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN — LIVE SCALED VECTOR SVG PREVIEW & SPECS */}
      <div className="stack">
        <section className="panel stack" aria-label={ui.previewHeading}>
          <strong>{ui.previewHeading}</strong>

          {safe.pageCount > 1 && (
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn"
                disabled={safePreviewPage <= 1}
                onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
              >
                <IconChevronLeft size={16} aria-hidden />
                {ui.prevPage}
              </button>
              <span className="meta" style={{ margin: 0 }}>
                {formatTemplate(ui.pageIndicator, {
                  page: safePreviewPage,
                  total: safe.pageCount,
                })}
              </span>
              <button
                type="button"
                className="btn"
                disabled={safePreviewPage >= safe.pageCount}
                onClick={() => setPreviewPage((p) => Math.min(safe.pageCount, p + 1))}
              >
                {ui.nextPage}
                <IconChevronRight size={16} aria-hidden />
              </button>
            </div>
          )}

          <div
            style={{
              background: 'var(--bg-muted, rgba(148, 163, 184, 0.14))',
              borderRadius: '10px',
              padding: '0.85rem',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              overflow: 'hidden',
            }}
          >
            <svg
              role="img"
              aria-label={formatTemplate(ui.previewAria, {
                template: templateLabel(config.template, ui),
                page: safePreviewPage,
                total: safe.pageCount,
              })}
              viewBox={`0 0 ${geom.pageWidth} ${geom.pageHeight}`}
              style={{
                width: '100%',
                maxWidth: config.orientation === 'landscape' ? '640px' : '460px',
                height: 'auto',
                display: 'block',
                background: theme.paperHex,
                borderRadius: '4px',
                boxShadow: '0 8px 24px rgba(15, 23, 42, 0.18)',
              }}
            >
              {/* Paper background */}
              <rect
                x={0}
                y={0}
                width={geom.pageWidth}
                height={geom.pageHeight}
                fill={theme.paperHex}
              />

              {/* Optional header bar */}
              {geom.header && (
                <g>
                  {titleSafe && (
                    <text
                      x={geom.header.leftX}
                      y={geom.header.baselineY}
                      fill={theme.textHex}
                      fontFamily="Helvetica, Arial, sans-serif"
                      fontWeight="700"
                      fontSize={10.5}
                    >
                      {titleSafe}
                    </text>
                  )}
                  <text
                    x={geom.header.dateLineStartX - 4}
                    y={geom.header.baselineY}
                    textAnchor="end"
                    fill={theme.majorHex}
                    fontFamily="Helvetica, Arial, sans-serif"
                    fontSize={8}
                  >
                    {ui.headerDateLabel}
                  </text>
                  <line
                    x1={geom.header.dateLineStartX}
                    y1={geom.header.baselineY + 1.5}
                    x2={geom.header.dateLineEndX}
                    y2={geom.header.baselineY + 1.5}
                    stroke={theme.majorHex}
                    strokeWidth={0.5}
                    strokeLinecap="butt"
                  />
                  <line
                    x1={geom.header.leftX}
                    y1={geom.header.dividerY}
                    x2={geom.header.rightX}
                    y2={geom.header.dividerY}
                    stroke={theme.majorHex}
                    strokeWidth={0.65}
                    strokeLinecap="butt"
                  />
                </g>
              )}

              {/* Subtle filled column bands (desktop wireframe) */}
              {geom.rects.map((rect, idx) => {
                if (!rect.fillSubtle) return null;
                return (
                  <rect
                    key={`fill-${idx}`}
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    fill={theme.minorHex}
                    fillOpacity={theme.isDark ? 0.16 : 0.12}
                    stroke={theme.minorHex}
                    strokeOpacity={theme.isDark ? 0.45 : 0.35}
                    strokeWidth={Math.max(0.25, safe.lineWeightPt * 0.65)}
                  />
                );
              })}

              {/* Line segments */}
              {geom.lines.map((seg, idx) => {
                const st = strokeForRole(seg.role);
                return (
                  <line
                    key={`ln-${idx}`}
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke={st.stroke}
                    strokeWidth={st.width}
                    strokeLinecap={seg.role === 'accent' ? 'round' : 'butt'}
                  />
                );
              })}

              {/* Outlined rounded rects (browser/phone frames & notches) */}
              {geom.rects.map((rect, idx) => {
                if (rect.fillSubtle) return null;
                const st = strokeForRole(rect.role);
                return (
                  <rect
                    key={`rc-${idx}`}
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    rx={rect.radius}
                    ry={rect.radius}
                    fill="none"
                    stroke={st.stroke}
                    strokeWidth={st.width}
                  />
                );
              })}

              {/* Dot grid points */}
              {geom.dots.map((dot, idx) => (
                <circle
                  key={`dt-${idx}`}
                  cx={dot.x}
                  cy={dot.y}
                  r={dot.r}
                  fill={theme.majorHex}
                />
              ))}

              {/* Architectural blueprint title block */}
              {geom.titleBlock && (
                <g>
                  <rect
                    x={geom.titleBlock.x}
                    y={geom.titleBlock.y}
                    width={geom.titleBlock.width}
                    height={geom.titleBlock.height}
                    fill={theme.paperHex}
                    stroke={theme.accentHex}
                    strokeWidth={Math.max(0.8, safe.lineWeightPt * 1.65)}
                  />
                  <line
                    x1={geom.titleBlock.x}
                    y1={geom.titleBlock.rowY}
                    x2={geom.titleBlock.x + geom.titleBlock.width}
                    y2={geom.titleBlock.rowY}
                    stroke={theme.accentHex}
                    strokeWidth={Math.max(0.5, safe.lineWeightPt)}
                  />
                  <line
                    x1={geom.titleBlock.splitX}
                    y1={geom.titleBlock.y}
                    x2={geom.titleBlock.splitX}
                    y2={geom.titleBlock.y + geom.titleBlock.height}
                    stroke={theme.accentHex}
                    strokeWidth={Math.max(0.5, safe.lineWeightPt)}
                  />
                  <text
                    x={geom.titleBlock.x + 4}
                    y={geom.titleBlock.y + 8}
                    fill={theme.accentHex}
                    fontFamily="Helvetica, Arial, sans-serif"
                    fontWeight="700"
                    fontSize={5.5}
                  >
                    {ui.bpProject}
                  </text>
                  {titleSafe && (
                    <text
                      x={geom.titleBlock.x + 4}
                      y={geom.titleBlock.y + 17}
                      fill={theme.textHex}
                      fontFamily="Helvetica, Arial, sans-serif"
                      fontSize={6.5}
                    >
                      {titleSafe.slice(0, 26)}
                    </text>
                  )}
                  <text
                    x={geom.titleBlock.splitX + 4}
                    y={geom.titleBlock.y + 8}
                    fill={theme.accentHex}
                    fontFamily="Helvetica, Arial, sans-serif"
                    fontWeight="700"
                    fontSize={5.5}
                  >
                    {ui.bpScale}
                  </text>
                  <text
                    x={geom.titleBlock.x + 4}
                    y={geom.titleBlock.rowY + 8}
                    fill={theme.accentHex}
                    fontFamily="Helvetica, Arial, sans-serif"
                    fontWeight="700"
                    fontSize={5.5}
                  >
                    {ui.bpDate}
                  </text>
                  <text
                    x={geom.titleBlock.splitX + 4}
                    y={geom.titleBlock.rowY + 8}
                    fill={theme.accentHex}
                    fontFamily="Helvetica, Arial, sans-serif"
                    fontWeight="700"
                    fontSize={5.5}
                  >
                    {ui.bpSheet}
                  </text>
                  <text
                    x={geom.titleBlock.splitX + 4}
                    y={geom.titleBlock.rowY + 17}
                    fill={theme.textHex}
                    fontFamily="Helvetica, Arial, sans-serif"
                    fontSize={6.5}
                  >
                    {`${safePreviewPage} / ${safe.pageCount}`}
                  </text>
                </g>
              )}

              {/* Footer page number */}
              {geom.footerY !== null && (
                <text
                  x={geom.pageWidth / 2}
                  y={geom.footerY}
                  textAnchor="middle"
                  fill={theme.majorHex}
                  fontFamily="Helvetica, Arial, sans-serif"
                  fontSize={7.5}
                >
                  {formatTemplate(ui.pageIndicator, {
                    page: safePreviewPage,
                    total: safe.pageCount,
                  })}
                </text>
              )}
            </svg>
          </div>
        </section>

        {/* Sheet Specs Summary */}
        <section className="panel stack">
          <div className="pair">
            <div className="stat">
              <span className="meta">{ui.statPageSize}</span>
              <strong dir="ltr">{`${geom.pageWidth} × ${geom.pageHeight} pt`}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statGridSize}</span>
              <strong dir="ltr">{`${geom.gridCols} × ${geom.gridRows}`}</strong>
            </div>
          </div>
          <div className="pair">
            <div className="stat">
              <span className="meta">{ui.statSpacingPt}</span>
              <strong dir="ltr">{`${geom.spacingPt} pt`}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statVectorCount}</span>
              <strong>{geom.elementCount}</strong>
            </div>
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <span className="meta" style={{ margin: 0 }}>
              {ui.statFilename}
            </span>
            <code className="output" dir="ltr">
              {outputFilename}
            </code>
          </div>
        </section>
      </div>
    </div>
  );
}
