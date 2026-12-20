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
  BARLINE_OPTIONS,
  BASS_CLEF_PATH,
  buildBraceSvgPath,
  buildPageLayout,
  CHORD_STRIP_OPTIONS,
  clamp,
  DEFAULT_SHEET_CONFIG,
  INK_PRESETS,
  MAX_COMPOSER_LENGTH,
  MAX_LINE_GAP_MM,
  MAX_LINE_WEIGHT_PT,
  MAX_MARGIN_MM,
  MAX_META_LENGTH,
  MAX_PAGES,
  MAX_STAVES_PER_PAGE,
  MAX_SYSTEM_GAP_MM,
  MAX_TITLE_LENGTH,
  MIN_LINE_GAP_MM,
  MIN_LINE_WEIGHT_PT,
  MIN_MARGIN_MM,
  MIN_PAGES,
  MIN_STAVES_PER_PAGE,
  MIN_SYSTEM_GAP_MM,
  ptToMm,
  round2,
  sanitizeOutputFilename,
  sanitizeWinAnsi,
  SHEET_TEMPLATE_IDS,
  TREBLE_CLEF_PATH,
  validateSheetConfig,
  type BarlineCount,
  type ChordBoxRect,
  type ChordStripCount,
  type InkPresetId,
  type Orientation,
  type PaperSizeId,
  type SheetConfig,
  type SheetTemplateId,
  type StaffBand,
} from './sheet';
import { generateSheetPdf } from './pdf';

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

function templateLabel(id: SheetTemplateId, ui: Record<string, string>): string {
  switch (id) {
    case 'treble':
      return ui.templateTreble;
    case 'bass':
      return ui.templateBass;
    case 'grand':
      return ui.templateGrand;
    case 'guitar-tab':
      return ui.templateGuitarTab;
    case 'notation-tab':
      return ui.templateNotationTab;
    case 'bass-tab':
      return ui.templateBassTab;
    case 'drum':
      return ui.templateDrum;
    case 'chord-grid':
      return ui.templateChordGrid;
  }
}

function inkLabel(id: InkPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'black':
      return ui.inkBlack;
    case 'standard':
      return ui.inkStandard;
    case 'draft':
      return ui.inkDraft;
    case 'blueprint':
      return ui.inkBlueprint;
  }
}

function SvgChordBox({
  box,
  inkHex,
  lineWidth,
}: {
  box: ChordBoxRect;
  inkHex: string;
  lineWidth: number;
}) {
  const nutWidth = Math.max(1.6, lineWidth * 2.8);
  const stringLines: number[] = [];
  for (let s = 0; s < box.stringCount; s += 1) {
    stringLines.push(box.x + s * box.stringSpacing);
  }
  const fretLines: number[] = [];
  for (let f = 0; f <= box.fretCount; f += 1) {
    fretLines.push(box.nutY + f * box.fretSpacing);
  }

  return (
    <g>
      <line
        x1={box.x + 2}
        y1={box.labelLineY + 7}
        x2={box.x + box.width - 2}
        y2={box.labelLineY + 7}
        stroke="#64748b"
        strokeWidth={Math.max(0.35, lineWidth * 0.7)}
        strokeOpacity={0.45}
      />
      {stringLines.map((sx, idx) => (
        <line
          key={`s-${idx}`}
          x1={sx}
          y1={box.nutY}
          x2={sx}
          y2={box.nutY + box.height}
          stroke={inkHex}
          strokeWidth={lineWidth}
          strokeLinecap="square"
        />
      ))}
      {fretLines.map((fy, idx) => (
        <line
          key={`f-${idx}`}
          x1={box.x}
          y1={fy}
          x2={box.x + box.width}
          y2={fy}
          stroke={inkHex}
          strokeWidth={idx === 0 ? nutWidth : lineWidth}
          strokeLinecap="square"
        />
      ))}
    </g>
  );
}

function SvgBandClef({
  xStart,
  band,
  inkHex,
  lineWidth,
}: {
  xStart: number;
  band: StaffBand;
  inkHex: string;
  lineWidth: number;
}) {
  const g = band.lineGapPt;
  if (band.kind === 'treble') {
    const originX = xStart + 2.5;
    return (
      <g>
        <g transform={`translate(${originX}, ${band.topY}) scale(${g})`}>
          <path
            d={TREBLE_CLEF_PATH}
            fill="none"
            stroke={inkHex}
            strokeWidth={Math.max(0.85, lineWidth * 1.45) / g}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <circle
          cx={originX + 1.18 * g}
          cy={band.topY + 4.55 * g}
          r={Math.max(0.9, g * 0.2)}
          fill={inkHex}
        />
      </g>
    );
  }

  if (band.kind === 'bass') {
    const originX = xStart + 4;
    const dotX = originX + 3.12 * g;
    const dotR = Math.max(0.75, g * 0.16);
    return (
      <g>
        <g transform={`translate(${originX}, ${band.topY}) scale(${g})`}>
          <path
            d={BASS_CLEF_PATH}
            fill="none"
            stroke={inkHex}
            strokeWidth={Math.max(1.05, lineWidth * 1.85) / g}
            strokeLinecap="round"
          />
        </g>
        <circle
          cx={originX + 1.05 * g}
          cy={band.topY + 1.02 * g}
          r={Math.max(1.1, g * 0.28)}
          fill={inkHex}
        />
        <circle cx={dotX} cy={band.topY + 0.52 * g} r={dotR} fill={inkHex} />
        <circle cx={dotX} cy={band.topY + 1.48 * g} r={dotR} fill={inkHex} />
      </g>
    );
  }

  if (band.kind === 'drum') {
    const barH = g * 2;
    const barW = Math.max(2, g * 0.34);
    const barY = band.topY + g;
    return (
      <g fill={inkHex}>
        <rect x={xStart + 6} y={barY} width={barW} height={barH} />
        <rect x={xStart + 6 + barW + Math.max(2.6, g * 0.45)} y={barY} width={barW} height={barH} />
      </g>
    );
  }

  const staffH = band.bottomY - band.topY;
  const letterSize = Math.max(6, Math.min(13, staffH * 0.28));
  const letters = ['T', 'A', 'B'] as const;
  const centerX = xStart + Math.max(10, g * 1.45);
  const stepY = staffH / 3;

  return (
    <g fill={inkHex} fontFamily="Helvetica, Arial, sans-serif" fontWeight="700" fontSize={letterSize}>
      {letters.map((ch, idx) => (
        <text
          key={ch}
          x={centerX}
          y={band.topY + stepY * (idx + 0.5) + letterSize * 0.35}
          textAnchor="middle"
        >
          {ch}
        </text>
      ))}
    </g>
  );
}

export default function App({ lang, ui }: AppProps) {
  const [config, setConfig] = useState<SheetConfig>({ ...DEFAULT_SHEET_CONFIG });
  const [previewPage, setPreviewPage] = useState(1);
  const [showGuides, setShowGuides] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const safe = useMemo(() => validateSheetConfig(config), [config]);
  const safePreviewPage = clamp(previewPage, 1, safe.pageCount);
  const inkSpec = INK_PRESETS[config.inkPreset];

  const pageLayout = useMemo(
    () => buildPageLayout(config, safePreviewPage),
    [config, safePreviewPage],
  );

  const totalSystems = useMemo(() => {
    let sum = 0;
    for (let p = 1; p <= safe.pageCount; p += 1) {
      sum += buildPageLayout(config, p).systems.length;
    }
    return sum;
  }, [config, safe.pageCount]);

  const outputFilename = useMemo(
    () => sanitizeOutputFilename(config.title, config.template),
    [config.title, config.template],
  );

  const sizeUnits = useMemo(
    () => ({ b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb }),
    [ui.unitBytes, ui.unitKb, ui.unitMb],
  );

  function updateConfig<K extends keyof SheetConfig>(key: K, value: SheetConfig[K]) {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setErrorMessage('');
    setSuccessMessage('');
  }

  function handleInkChange(preset: InkPresetId) {
    setConfig((prev) => ({
      ...prev,
      inkPreset: preset,
      lineWeightPt: INK_PRESETS[preset].defaultWeightPt,
    }));
    setErrorMessage('');
    setSuccessMessage('');
  }

  function handleReset() {
    setConfig({ ...DEFAULT_SHEET_CONFIG });
    setPreviewPage(1);
    setErrorMessage('');
    setSuccessMessage('');
  }

  async function handleDownloadPdf() {
    setErrorMessage('');
    setSuccessMessage('');
    setExporting(true);
    try {
      const result = await generateSheetPdf(config, {
        composerLabel: ui.headerComposerShort,
        tempoLabel: ui.headerTempoShort,
        keyLabel: ui.headerKeyShort,
        timeLabel: ui.headerTimeShort,
        pageLabel: ui.pageIndicator,
      });
      triggerPdfDownload(result.bytes, outputFilename);
      setSuccessMessage(
        formatTemplate(ui.successPdf, {
          filename: outputFilename,
          pages: result.pageCount,
          systems: result.totalSystems,
          size: formatFileSize(result.bytes.byteLength, lang, sizeUnits),
        }),
      );
    } catch {
      setErrorMessage(ui.errorPdf);
    } finally {
      setExporting(false);
    }
  }

  const leftMetaParts: string[] = [];
  const tempoSafe = sanitizeWinAnsi(config.tempo.trim());
  const keySafe = sanitizeWinAnsi(config.keySignature.trim());
  const timeSafe = sanitizeWinAnsi(config.timeSignature.trim());
  const titleSafe = sanitizeWinAnsi(config.title.trim());
  const composerSafe = sanitizeWinAnsi(config.composer.trim());
  if (tempoSafe) leftMetaParts.push(`${ui.headerTempoShort}: ${tempoSafe}`);
  if (keySafe) leftMetaParts.push(`${ui.headerKeyShort}: ${keySafe}`);
  if (timeSafe) leftMetaParts.push(`${ui.headerTimeShort}: ${timeSafe}`);
  const leftMetaLine = leftMetaParts.join('   |   ');

  const idPrefix = 'music-sheet';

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
              gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
              gap: '0.45rem',
            }}
          >
            {SHEET_TEMPLATE_IDS.map((id) => {
              const active = config.template === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  disabled={exporting}
                  onClick={() => updateConfig('template', id)}
                  style={{ fontSize: '0.84rem', padding: '0.45rem 0.6rem', textAlign: 'center' }}
                >
                  {templateLabel(id, ui)}
                </button>
              );
            })}
          </div>
        </section>

        {/* Paper & Booklet */}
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
                <option value="a4">{ui.paperA4}</option>
                <option value="letter">{ui.paperLetter}</option>
                <option value="legal">{ui.paperLegal}</option>
                <option value="tabloid">{ui.paperTabloid}</option>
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

          <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <input
              type="checkbox"
              checked={config.showPageNumbers}
              disabled={exporting}
              onChange={(e) => updateConfig('showPageNumbers', e.target.checked)}
            />
            <span>{ui.pageNumbersLabel}</span>
          </label>
        </section>

        {/* Staves & Print Typography */}
        <section className="panel stack" aria-label={ui.sectionLayout}>
          <strong>{ui.sectionLayout}</strong>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta" style={{ margin: 0 }}>
              {ui.stavesModeLabel}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              <button
                type="button"
                className={config.stavesMode === 'auto' ? 'btn primary' : 'btn'}
                aria-pressed={config.stavesMode === 'auto'}
                disabled={exporting}
                onClick={() => updateConfig('stavesMode', 'auto')}
              >
                {ui.stavesAuto} ({pageLayout.autoFitSystems})
              </button>
              <button
                type="button"
                className={config.stavesMode === 'manual' ? 'btn primary' : 'btn'}
                aria-pressed={config.stavesMode === 'manual'}
                disabled={exporting}
                onClick={() => updateConfig('stavesMode', 'manual')}
              >
                {ui.stavesManual}
              </button>
            </div>
          </div>

          {config.stavesMode === 'manual' && (
            <Range
              label={ui.manualStavesLabel}
              value={safe.manualStavesPerPage}
              min={MIN_STAVES_PER_PAGE}
              max={MAX_STAVES_PER_PAGE}
              step={1}
              onChange={(v) => updateConfig('manualStavesPerPage', v)}
            />
          )}

          {pageLayout.isCramped && (
            <p role="alert" style={{ margin: 0, color: '#b91c1c', fontSize: '0.88rem' }}>
              {pageLayout.overflowPt > 0
                ? formatTemplate(ui.overflowWarning, {
                    requested: safe.manualStavesPerPage,
                    mm: round2(ptToMm(pageLayout.overflowPt)),
                  })
                : formatTemplate(ui.crampedWarning, {
                    requested: safe.manualStavesPerPage,
                  })}
            </p>
          )}

          <Range
            label={ui.lineGapLabel}
            value={safe.lineGapMm}
            min={MIN_LINE_GAP_MM}
            max={MAX_LINE_GAP_MM}
            step={0.1}
            unit={ui.unitMm}
            onChange={(v) => updateConfig('lineGapMm', v)}
          />

          <Range
            label={ui.systemGapLabel}
            value={safe.systemGapMm}
            min={MIN_SYSTEM_GAP_MM}
            max={MAX_SYSTEM_GAP_MM}
            step={0.5}
            unit={ui.unitMm}
            onChange={(v) => updateConfig('systemGapMm', v)}
          />

          {config.template !== 'chord-grid' && (
            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta" style={{ margin: 0 }}>
                {ui.barlinesLabel}
              </span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {BARLINE_OPTIONS.map((count: BarlineCount) => (
                  <button
                    key={count}
                    type="button"
                    className={config.barlinesPerStaff === count ? 'btn primary' : 'btn'}
                    aria-pressed={config.barlinesPerStaff === count}
                    disabled={exporting}
                    onClick={() => updateConfig('barlinesPerStaff', count)}
                    style={{ fontSize: '0.84rem', padding: '0.35rem 0.65rem' }}
                  >
                    {count === 0
                      ? ui.barlinesNone
                      : formatTemplate(ui.barlinesCount, { count })}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta" style={{ margin: 0 }}>
              {ui.inkLabel}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {(Object.keys(INK_PRESETS) as InkPresetId[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={config.inkPreset === preset ? 'btn primary' : 'btn'}
                  aria-pressed={config.inkPreset === preset}
                  disabled={exporting}
                  onClick={() => handleInkChange(preset)}
                  style={{ fontSize: '0.82rem', padding: '0.35rem 0.6rem' }}
                >
                  {inkLabel(preset, ui)}
                </button>
              ))}
            </div>
          </div>

          <Range
            label={ui.lineWeightLabel}
            value={safe.lineWeightPt}
            min={MIN_LINE_WEIGHT_PT}
            max={MAX_LINE_WEIGHT_PT}
            step={0.05}
            unit={ui.unitPt}
            onChange={(v) => updateConfig('lineWeightPt', v)}
          />

          <div className="pair">
            <Range
              label={ui.marginTopLabel}
              value={safe.marginTopMm}
              min={MIN_MARGIN_MM}
              max={MAX_MARGIN_MM}
              step={1}
              unit={ui.unitMm}
              onChange={(v) => updateConfig('marginTopMm', v)}
            />
            <Range
              label={ui.marginBottomLabel}
              value={safe.marginBottomMm}
              min={MIN_MARGIN_MM}
              max={MAX_MARGIN_MM}
              step={1}
              unit={ui.unitMm}
              onChange={(v) => updateConfig('marginBottomMm', v)}
            />
          </div>

          <Range
            label={ui.marginSideLabel}
            value={safe.marginSideMm}
            min={MIN_MARGIN_MM}
            max={MAX_MARGIN_MM}
            step={1}
            unit={ui.unitMm}
            onChange={(v) => updateConfig('marginSideMm', v)}
          />

          {config.template !== 'chord-grid' && (
            <>
              <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={config.showClef}
                  disabled={exporting}
                  onChange={(e) => updateConfig('showClef', e.target.checked)}
                />
                <span>{ui.showClefLabel}</span>
              </label>

              <div className="stack" style={{ gap: '0.4rem' }}>
                <span className="meta" style={{ margin: 0 }}>
                  {ui.chordStripLabel}
                </span>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                  {CHORD_STRIP_OPTIONS.map((count: ChordStripCount) => (
                    <button
                      key={count}
                      type="button"
                      className={config.chordBoxCount === count ? 'btn primary' : 'btn'}
                      aria-pressed={config.chordBoxCount === count}
                      disabled={exporting}
                      onClick={() => updateConfig('chordBoxCount', count)}
                      style={{ fontSize: '0.82rem', padding: '0.35rem 0.6rem' }}
                    >
                      {count === 0
                        ? ui.chordStripNone
                        : formatTemplate(ui.chordStripCount, { count })}
                    </button>
                  ))}
                </div>
              </div>

              {config.chordBoxCount > 0 && safe.pageCount > 1 && (
                <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
                  <input
                    type="checkbox"
                    checked={config.chordRowAllPages}
                    disabled={exporting}
                    onChange={(e) => updateConfig('chordRowAllPages', e.target.checked)}
                  />
                  <span>{ui.chordStripAllPagesLabel}</span>
                </label>
              )}
            </>
          )}
        </section>

        {/* Optional Header Metadata */}
        <section className="panel stack" aria-label={ui.sectionHeader}>
          <strong>{ui.sectionHeader}</strong>

          <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <input
              type="checkbox"
              checked={config.showHeader}
              disabled={exporting}
              onChange={(e) => updateConfig('showHeader', e.target.checked)}
            />
            <span>{ui.showHeaderLabel}</span>
          </label>

          {config.showHeader && (
            <div className="stack" style={{ gap: '0.65rem' }}>
              <label htmlFor={`${idPrefix}-title`}>
                {ui.titleLabel}
                <input
                  id={`${idPrefix}-title`}
                  type="text"
                  maxLength={MAX_TITLE_LENGTH}
                  value={config.title}
                  placeholder={ui.titlePlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateConfig('title', e.target.value)}
                />
              </label>

              <label htmlFor={`${idPrefix}-composer`}>
                {ui.composerLabel}
                <input
                  id={`${idPrefix}-composer`}
                  type="text"
                  maxLength={MAX_COMPOSER_LENGTH}
                  value={config.composer}
                  placeholder={ui.composerPlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateConfig('composer', e.target.value)}
                />
              </label>

              <div className="pair">
                <label htmlFor={`${idPrefix}-tempo`}>
                  {ui.tempoLabel}
                  <input
                    id={`${idPrefix}-tempo`}
                    type="text"
                    maxLength={MAX_META_LENGTH}
                    value={config.tempo}
                    placeholder={ui.tempoPlaceholder}
                    disabled={exporting}
                    onChange={(e) => updateConfig('tempo', e.target.value)}
                  />
                </label>

                <label htmlFor={`${idPrefix}-key`}>
                  {ui.keyLabel}
                  <input
                    id={`${idPrefix}-key`}
                    type="text"
                    maxLength={MAX_META_LENGTH}
                    value={config.keySignature}
                    placeholder={ui.keyPlaceholder}
                    disabled={exporting}
                    onChange={(e) => updateConfig('keySignature', e.target.value)}
                  />
                </label>
              </div>

              <label htmlFor={`${idPrefix}-time`}>
                {ui.timeLabel}
                <input
                  id={`${idPrefix}-time`}
                  type="text"
                  maxLength={MAX_META_LENGTH}
                  value={config.timeSignature}
                  placeholder={ui.timePlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateConfig('timeSignature', e.target.value)}
                />
              </label>

              <p className="meta" style={{ margin: 0 }}>
                {ui.winAnsiNote}
              </p>
            </div>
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

      {/* RIGHT COLUMN — LIVE VECTOR PREVIEW & STATS */}
      <div className="stack">
        <section className="panel stack" aria-label={ui.previewHeading}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.previewHeading}</strong>
            <label
              className="row"
              style={{ gap: '0.35rem', fontSize: '0.84rem', justifyContent: 'flex-start' }}
            >
              <input
                type="checkbox"
                checked={showGuides}
                onChange={(e) => setShowGuides(e.target.checked)}
              />
              <span>{ui.guideToggleLabel}</span>
            </label>
          </div>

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

          {/* Crisp Scaled Vector SVG Sheet Preview */}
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
                page: safePreviewPage,
                total: safe.pageCount,
              })}
              viewBox={`0 0 ${pageLayout.pageWidth} ${pageLayout.pageHeight}`}
              style={{
                width: '100%',
                maxWidth: config.orientation === 'landscape' ? '640px' : '460px',
                height: 'auto',
                display: 'block',
                background: '#ffffff',
                borderRadius: '4px',
                boxShadow: '0 8px 24px rgba(15, 23, 42, 0.16)',
              }}
            >
              {/* Pure white paper surface */}
              <rect
                x={0}
                y={0}
                width={pageLayout.pageWidth}
                height={pageLayout.pageHeight}
                fill="#ffffff"
              />

              {/* Preview-only printable margin guide */}
              {showGuides && (
                <rect
                  x={pageLayout.contentLeft}
                  y={pageLayout.marginTopPt}
                  width={pageLayout.contentWidth}
                  height={Math.max(
                    10,
                    pageLayout.pageHeight - pageLayout.marginTopPt - pageLayout.marginBottomPt,
                  )}
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth={0.7}
                  strokeDasharray="4 4"
                  strokeOpacity={0.35}
                />
              )}

              {/* Header on page 1 */}
              {pageLayout.header && (
                <g>
                  {titleSafe ? (
                    <text
                      x={pageLayout.header.centerX}
                      y={pageLayout.header.titleY}
                      textAnchor="middle"
                      fill="#18181b"
                      fontFamily="Helvetica, Arial, sans-serif"
                      fontWeight="700"
                      fontSize={16}
                    >
                      {titleSafe}
                    </text>
                  ) : (
                    <line
                      x1={
                        pageLayout.header.centerX -
                        Math.min(240, pageLayout.contentWidth * 0.48) / 2
                      }
                      y1={pageLayout.header.titleY + 2}
                      x2={
                        pageLayout.header.centerX +
                        Math.min(240, pageLayout.contentWidth * 0.48) / 2
                      }
                      y2={pageLayout.header.titleY + 2}
                      stroke="#64748b"
                      strokeWidth={0.6}
                      strokeOpacity={0.5}
                    />
                  )}

                  {leftMetaLine && (
                    <text
                      x={pageLayout.header.leftX}
                      y={pageLayout.header.metaY}
                      fill="#52525b"
                      fontFamily="Helvetica, Arial, sans-serif"
                      fontSize={8.5}
                    >
                      {leftMetaLine}
                    </text>
                  )}

                  {composerSafe && (
                    <text
                      x={pageLayout.header.rightX}
                      y={pageLayout.header.metaY}
                      textAnchor="end"
                      fill="#52525b"
                      fontFamily="Helvetica, Arial, sans-serif"
                      fontSize={8.5}
                    >
                      {`${ui.headerComposerShort}: ${composerSafe}`}
                    </text>
                  )}

                  <line
                    x1={pageLayout.header.leftX}
                    y1={pageLayout.header.dividerY}
                    x2={pageLayout.header.rightX}
                    y2={pageLayout.header.dividerY}
                    stroke="#64748b"
                    strokeWidth={0.5}
                    strokeOpacity={0.35}
                  />
                </g>
              )}

              {/* Optional top blank chord box row */}
              {pageLayout.chordStrip.map((box, idx) => (
                <SvgChordBox
                  key={`strip-${idx}`}
                  box={box}
                  inkHex={inkSpec.hex}
                  lineWidth={safe.lineWeightPt}
                />
              ))}

              {/* Systems */}
              {pageLayout.systems.map((sys) => {
                if (sys.chordBoxes.length > 0) {
                  return (
                    <g key={`sys-${sys.index}`}>
                      {sys.chordBoxes.map((box, cIdx) => (
                        <SvgChordBox
                          key={`cb-${sys.index}-${cIdx}`}
                          box={box}
                          inkHex={inkSpec.hex}
                          lineWidth={safe.lineWeightPt}
                        />
                      ))}
                    </g>
                  );
                }

                const topLine = sys.bands[0]?.topY ?? sys.topY;
                const botLine = sys.bands[sys.bands.length - 1]?.bottomY ?? sys.bottomY;
                const connectsAll = config.template === 'grand' || config.template === 'notation-tab';

                return (
                  <g key={`sys-${sys.index}`}>
                    {sys.bands.map((band, bIdx) => (
                      <g key={`band-${sys.index}-${bIdx}`}>
                        {band.lineYs.map((ly, lIdx) => (
                          <line
                            key={`line-${sys.index}-${bIdx}-${lIdx}`}
                            x1={sys.xStart}
                            y1={ly}
                            x2={sys.xEnd}
                            y2={ly}
                            stroke={inkSpec.hex}
                            strokeWidth={safe.lineWeightPt}
                            strokeLinecap="square"
                          />
                        ))}
                      </g>
                    ))}

                    {sys.hasLeftBar && (
                      <line
                        x1={sys.xStart}
                        y1={topLine}
                        x2={sys.xStart}
                        y2={botLine}
                        stroke={inkSpec.hex}
                        strokeWidth={Math.max(0.85, safe.lineWeightPt * 1.4)}
                        strokeLinecap="square"
                      />
                    )}

                    {sys.hasRightBar && (
                      <line
                        x1={sys.xEnd}
                        y1={topLine}
                        x2={sys.xEnd}
                        y2={botLine}
                        stroke={inkSpec.hex}
                        strokeWidth={Math.max(0.85, safe.lineWeightPt * 1.4)}
                        strokeLinecap="square"
                      />
                    )}

                    {sys.barlineXs.map((bx, i) =>
                      connectsAll ? (
                        <line
                          key={`bar-${sys.index}-${i}`}
                          x1={bx}
                          y1={topLine}
                          x2={bx}
                          y2={botLine}
                          stroke={inkSpec.hex}
                          strokeWidth={Math.max(0.45, safe.lineWeightPt * 0.9)}
                        />
                      ) : (
                        sys.bands.map((band, bIdx) => (
                          <line
                            key={`bar-${sys.index}-${i}-${bIdx}`}
                            x1={bx}
                            y1={band.topY}
                            x2={bx}
                            y2={band.bottomY}
                            stroke={inkSpec.hex}
                            strokeWidth={Math.max(0.45, safe.lineWeightPt * 0.9)}
                          />
                        ))
                      ),
                    )}

                    {sys.hasBrace && sys.bands.length >= 2 && (
                      <path
                        d={buildBraceSvgPath(sys.xStart, topLine, botLine)}
                        fill="none"
                        stroke={inkSpec.hex}
                        strokeWidth={Math.max(1.2, safe.lineWeightPt * 2.1)}
                        strokeLinecap="round"
                      />
                    )}

                    {config.showClef &&
                      sys.bands.map((band, bIdx) => (
                        <SvgBandClef
                          key={`clef-${sys.index}-${bIdx}`}
                          xStart={sys.xStart}
                          band={band}
                          inkHex={inkSpec.hex}
                          lineWidth={safe.lineWeightPt}
                        />
                      ))}
                  </g>
                );
              })}

              {/* Footer page number */}
              {pageLayout.footerY !== null && (
                <text
                  x={pageLayout.pageWidth / 2}
                  y={pageLayout.footerY}
                  textAnchor="middle"
                  fill="#64748b"
                  fontFamily="Helvetica, Arial, sans-serif"
                  fontSize={8}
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
              <strong dir="ltr">{`${pageLayout.pageWidth} × ${pageLayout.pageHeight} pt`}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statSystemsPage}</span>
              <strong>{pageLayout.systems.length}</strong>
            </div>
          </div>
          <div className="pair">
            <div className="stat">
              <span className="meta">{ui.statTotalSystems}</span>
              <strong>{totalSystems}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statLineGapPt}</span>
              <strong dir="ltr">{`${pageLayout.effectiveLineGapPt} pt`}</strong>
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
