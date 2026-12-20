import { useMemo, useState } from 'react';
import { IconAlertTriangle, IconPrinter, IconRestore } from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_CONFIG,
  DOCUMENT_PRESETS,
  MARGIN_MAX_IN,
  MARGIN_MAX_MM,
  MARGIN_MIN_IN,
  MARGIN_MIN_MM,
  ORPHANS_MAX,
  ORPHANS_MIN,
  PAPER_ORDER,
  WIDOWS_MAX,
  WIDOWS_MIN,
  computePageGeometry,
  convertMarginsUnit,
  generatePrintCss,
  simulatePagination,
  type BreakReason,
  type DocumentPresetId,
  type GeometryWarningCode,
  type MarginBox,
  type MarginUnit,
  type Orientation,
  type PaperId,
  type PlacedBlock,
  type PrintCssConfig,
  type PrintCssErrorCode,
} from './printCss';

const PRESET_UI_KEYS: Record<DocumentPresetId, string> = {
  invoice: 'presetInvoice',
  report: 'presetReport',
  article: 'presetArticle',
  resume: 'presetResume',
};

const PAPER_UI_KEYS: Record<PaperId, string> = {
  a4: 'paperA4',
  a5: 'paperA5',
  letter: 'paperLetter',
  legal: 'paperLegal',
  tabloid: 'paperTabloid',
};

const WARNING_UI_KEYS: Record<GeometryWarningCode, string> = {
  'tight-margins': 'warnTightMargins',
  'narrow-content-width': 'warnNarrowContent',
  'shallow-content-height': 'warnShallowContent',
};

const BREAK_BADGE_KEYS: Record<BreakReason, string | null> = {
  natural: null,
  'avoid-split': 'badgeAvoidSplit',
  'keep-with-next': 'badgeKeepWithNext',
  'orphan-widow-push': 'badgeOrphanWidow',
  'split-continuation': 'badgeSplitTail',
  'manual-break': 'badgeManualBreak',
};

function errorUiKey(code: PrintCssErrorCode, unit: MarginUnit): string {
  switch (code) {
    case 'INVALID_NUMBER':
      return 'errInvalidNumber';
    case 'MARGIN_OUT_OF_RANGE':
      return unit === 'mm' ? 'errMarginOutOfRangeMm' : 'errMarginOutOfRangeIn';
    case 'ORPHANS_OUT_OF_RANGE':
      return 'errOrphansOutOfRange';
    case 'WIDOWS_OUT_OF_RANGE':
      return 'errWidowsOutOfRange';
    case 'ZERO_CONTENT_WIDTH':
      return 'errZeroContentWidth';
    case 'ZERO_CONTENT_HEIGHT':
      return 'errZeroContentHeight';
  }
}

function formatPageOf(template: string, n: number, total: number): string {
  return template.replace('{n}', String(n)).replace('{total}', String(total));
}

function blockSurfaceStyle(
  blk: PlacedBlock,
  printColorAdjustExact: boolean,
): { background: string; border: string; color: string } {
  if (blk.isOverflow) {
    return {
      background: 'rgba(225, 29, 72, 0.14)',
      border: '1.5px solid #e11d48',
      color: '#9f1239',
    };
  }
  if (blk.isChrome) {
    return {
      background: 'repeating-linear-gradient(45deg, rgba(100,116,139,0.12), rgba(100,116,139,0.12) 4px, rgba(100,116,139,0.04) 4px, rgba(100,116,139,0.04) 8px)',
      border: '1px dashed rgba(100, 116, 139, 0.55)',
      color: '#475569',
    };
  }
  if (blk.kind === 'heading') {
    return {
      background: 'transparent',
      border: 'none',
      color: '#0f172a',
    };
  }
  if (blk.hasAccentBg && printColorAdjustExact) {
    return {
      background: blk.kind === 'callout' ? '#dbeafe' : '#eff6ff',
      border: '1px solid #93c5fd',
      color: '#1e3a8a',
    };
  }
  if (blk.kind === 'table') {
    return {
      background: printColorAdjustExact
        ? 'repeating-linear-gradient(to bottom, #f8fafc 0px, #f8fafc 7px, #e2e8f0 7px, #e2e8f0 8px)'
        : '#ffffff',
      border: '1px solid #cbd5e1',
      color: '#1e293b',
    };
  }
  if (blk.kind === 'card' || blk.kind === 'callout') {
    return {
      background: '#f8fafc',
      border: '1px solid #cbd5e1',
      color: '#1e293b',
    };
  }
  if (blk.kind === 'signature') {
    return {
      background: 'transparent',
      border: '1px dashed #cbd5e1',
      color: '#334155',
    };
  }
  return {
    background: 'rgba(241, 245, 249, 0.55)',
    border: '1px solid rgba(203, 213, 225, 0.6)',
    color: '#334155',
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const [config, setConfig] = useState<PrintCssConfig>(() => ({
    ...DEFAULT_CONFIG,
    margins: { ...DEFAULT_CONFIG.margins },
    headerTitle: ui.defaultHeaderTitle ?? '',
  }));

  const [marginInputs, setMarginInputs] = useState<Record<keyof MarginBox, string>>({
    top: String(DEFAULT_CONFIG.margins.top),
    right: String(DEFAULT_CONFIG.margins.right),
    bottom: String(DEFAULT_CONFIG.margins.bottom),
    left: String(DEFAULT_CONFIG.margins.left),
  });

  const geometryRes = useMemo(() => computePageGeometry(config), [config]);
  const paginationRes = useMemo(() => simulatePagination(config), [config]);
  const cssRes = useMemo(() => generatePrintCss(config), [config]);

  const errorCode: PrintCssErrorCode | null = !geometryRes.ok
    ? geometryRes.error
    : !paginationRes.ok
      ? paginationRes.error
      : !cssRes.ok
        ? cssRes.error
        : null;

  const updateMargin = (side: keyof MarginBox, raw: string) => {
    setMarginInputs((prev) => ({ ...prev, [side]: raw }));
    const parsed = raw.trim() === '' ? Number.NaN : Number(raw);
    setConfig((prev) => ({
      ...prev,
      margins: {
        ...prev.margins,
        [side]: parsed,
      },
    }));
  };

  const handleUnitChange = (nextUnit: MarginUnit) => {
    if (nextUnit === config.unit) return;
    const allFinite =
      Number.isFinite(config.margins.top) &&
      Number.isFinite(config.margins.right) &&
      Number.isFinite(config.margins.bottom) &&
      Number.isFinite(config.margins.left);

    const converted: MarginBox = allFinite
      ? convertMarginsUnit(config.margins, config.unit, nextUnit)
      : nextUnit === 'in'
        ? { top: 0.75, right: 0.6, bottom: 0.75, left: 0.6 }
        : { top: 20, right: 15, bottom: 20, left: 15 };

    setConfig((prev) => ({ ...prev, unit: nextUnit, margins: converted }));
    setMarginInputs({
      top: String(converted.top),
      right: String(converted.right),
      bottom: String(converted.bottom),
      left: String(converted.left),
    });
  };

  const handleReset = () => {
    setConfig({
      ...DEFAULT_CONFIG,
      margins: { ...DEFAULT_CONFIG.margins },
      headerTitle: ui.defaultHeaderTitle ?? '',
    });
    setMarginInputs({
      top: String(DEFAULT_CONFIG.margins.top),
      right: String(DEFAULT_CONFIG.margins.right),
      bottom: String(DEFAULT_CONFIG.margins.bottom),
      left: String(DEFAULT_CONFIG.margins.left),
    });
  };

  const marginMin = config.unit === 'mm' ? MARGIN_MIN_MM : MARGIN_MIN_IN;
  const marginMax = config.unit === 'mm' ? MARGIN_MAX_MM : MARGIN_MAX_IN;
  const marginStep = config.unit === 'mm' ? 1 : 0.1;

  const cssCode = cssRes.ok ? cssRes.value : '';
  const printableAreaPct = geometryRes.ok
    ? formatNumber(lang, geometryRes.value.printableAreaRatio, {
        style: 'percent',
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })
    : '—';

  const sheetMaxWidth =
    config.orientation === 'landscape' ? 'min(100%, 420px)' : 'min(100%, 300px)';

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {DOCUMENT_PRESETS.map((presetId) => {
              const active = config.presetId === presetId;
              return (
                <button
                  key={presetId}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => setConfig((prev) => ({ ...prev, presetId }))}
                >
                  {ui[PRESET_UI_KEYS[presetId]]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.paperControlsLabel}</span>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={16} aria-hidden />
              {ui.resetBtn}
            </button>
          </div>

          <label>
            {ui.paperSizeLabel}
            <select
              value={config.paperId}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, paperId: e.target.value as PaperId }))
              }
            >
              {PAPER_ORDER.map((id) => (
                <option key={id} value={id}>
                  {ui[PAPER_UI_KEYS[id]]}
                </option>
              ))}
            </select>
          </label>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.orientationLabel}</span>
            <div className="actions">
              {(['portrait', 'landscape'] as readonly Orientation[]).map((orient) => {
                const active = config.orientation === orient;
                return (
                  <button
                    key={orient}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => setConfig((prev) => ({ ...prev, orientation: orient }))}
                  >
                    {orient === 'portrait' ? ui.orientPortrait : ui.orientLandscape}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.marginsLabel}</span>
            <div className="actions" role="group" aria-label={ui.unitLabel}>
              {(['mm', 'in'] as readonly MarginUnit[]).map((u) => {
                const active = config.unit === u;
                return (
                  <button
                    key={u}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => handleUnitChange(u)}
                  >
                    {u === 'mm' ? ui.unitMm : ui.unitIn}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pair">
            {(
              [
                { key: 'top', label: ui.marginTop },
                { key: 'right', label: ui.marginRight },
                { key: 'bottom', label: ui.marginBottom },
                { key: 'left', label: ui.marginLeft },
              ] as readonly { key: keyof MarginBox; label: string }[]
            ).map((side) => (
              <label key={side.key}>
                {`${side.label} (${config.unit === 'mm' ? ui.unitMm : ui.unitIn})`}
                <input
                  type="number"
                  dir="ltr"
                  step={marginStep}
                  min={marginMin}
                  max={marginMax}
                  value={marginInputs[side.key]}
                  onChange={(e) => updateMargin(side.key, e.target.value)}
                />
              </label>
            ))}
          </div>
        </div>

        <div className="panel stack">
          <span className="meta">{ui.rulesLabel}</span>

          <Range
            label={ui.orphansLabel}
            min={ORPHANS_MIN}
            max={ORPHANS_MAX}
            step={1}
            value={config.orphans}
            onChange={(value) => setConfig((prev) => ({ ...prev, orphans: value }))}
          />
          <Range
            label={ui.widowsLabel}
            min={WIDOWS_MIN}
            max={WIDOWS_MAX}
            step={1}
            value={config.widows}
            onChange={(value) => setConfig((prev) => ({ ...prev, widows: value }))}
          />

          <div className="stack" style={{ gap: 8 }}>
            <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={config.breakInsideAvoid}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, breakInsideAvoid: e.target.checked }))
                }
              />
              <span>{ui.toggleBreakInside}</span>
            </label>

            <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={config.breakAfterAvoid}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, breakAfterAvoid: e.target.checked }))
                }
              />
              <span>{ui.toggleBreakAfter}</span>
            </label>

            <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={config.printColorAdjustExact}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, printColorAdjustExact: e.target.checked }))
                }
              />
              <span>{ui.toggleColorAdjust}</span>
            </label>

            <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={config.showLinkUrls}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, showLinkUrls: e.target.checked }))
                }
              />
              <span>{ui.toggleLinkUrls}</span>
            </label>

            <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={config.hideChrome}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, hideChrome: e.target.checked }))
                }
              />
              <span>{ui.toggleHideChrome}</span>
            </label>

            <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={config.pageMarginBoxes}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, pageMarginBoxes: e.target.checked }))
                }
              />
              <span>{ui.toggleMarginBoxes}</span>
            </label>
          </div>

          {config.pageMarginBoxes && (
            <label>
              {ui.headerTitleLabel}
              <input
                type="text"
                maxLength={80}
                placeholder={ui.headerTitlePlaceholder}
                value={config.headerTitle}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, headerTitle: e.target.value }))
                }
              />
            </label>
          )}
        </div>

        {errorCode && <p role="alert">{ui[errorUiKey(errorCode, config.unit)]}</p>}

        {geometryRes.ok &&
          geometryRes.value.warnings.map((w) => (
            <p
              key={w}
              role="status"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(245, 158, 11, 0.14)',
                border: '1px solid rgba(245, 158, 11, 0.4)',
                margin: 0,
                fontSize: 13.5,
              }}
            >
              <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{ui[WARNING_UI_KEYS[w]]}</span>
            </p>
          ))}
      </div>

      <div className="stack">
        {geometryRes.ok && paginationRes.ok && (
          <div className="panel stack">
            <div className="pair">
              <div className="stat">
                <span>{ui.statPages}</span>
                <strong dir="ltr">{paginationRes.value.pageCount}</strong>
              </div>
              <div className="stat">
                <span>{ui.statPrintableArea}</span>
                <strong dir="ltr">{printableAreaPct}</strong>
              </div>
              <div className="stat">
                <span>{ui.statContentMm}</span>
                <strong dir="ltr">
                  {`${geometryRes.value.contentWidthMm} × ${geometryRes.value.contentHeightMm}`}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statContentIn}</span>
                <strong dir="ltr">
                  {`${geometryRes.value.contentWidthIn} × ${geometryRes.value.contentHeightIn}`}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statContentPx}</span>
                <strong dir="ltr">
                  {`${geometryRes.value.contentWidthPx} × ${geometryRes.value.contentHeightPx}`}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statOverflow}</span>
                <strong
                  dir="ltr"
                  style={
                    paginationRes.value.overflowCount > 0 ? { color: '#e11d48' } : undefined
                  }
                >
                  {paginationRes.value.overflowCount}
                </strong>
              </div>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: 12, fontSize: 12.5 }}>
              <span className="meta">
                {`${ui.statHiddenChrome}: `}
                <strong dir="ltr">{paginationRes.value.hiddenChromeCount}</strong>
              </span>
              <span className="meta">
                {`${ui.statAvoidedSplits}: `}
                <strong dir="ltr">{paginationRes.value.avoidedSplitsCount}</strong>
              </span>
              <span className="meta">
                {`${ui.statPushedHeadings}: `}
                <strong dir="ltr">{paginationRes.value.pushedHeadingsCount}</strong>
              </span>
            </div>
          </div>
        )}

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconPrinter size={16} aria-hidden />
              {ui.previewLabel}
            </span>
            <div className="row" style={{ gap: 10, fontSize: 12, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span
                  aria-hidden
                  style={{
                    width: 11,
                    height: 11,
                    border: '1px dashed #2563eb',
                    background: '#ffffff',
                    display: 'inline-block',
                  }}
                />
                {ui.printableBoxLegend}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span
                  aria-hidden
                  style={{
                    width: 11,
                    height: 11,
                    background: 'rgba(100, 116, 139, 0.2)',
                    border: '1px solid rgba(100, 116, 139, 0.35)',
                    display: 'inline-block',
                  }}
                />
                {ui.marginZoneLegend}
              </span>
            </div>
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {ui.marginGuideNote}
          </p>

          {geometryRes.ok && paginationRes.ok && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 16,
                justifyContent: 'center',
                padding: '12px 8px',
                borderRadius: 12,
                background: 'rgba(128, 128, 128, 0.1)',
                border: '1px solid rgba(128, 128, 128, 0.2)',
              }}
            >
              {paginationRes.value.pages.map((page) => {
                const geom = geometryRes.value;
                const padTopPct = (geom.marginsMm.top / geom.sheetHeightMm) * 100;
                const padRightPct = (geom.marginsMm.right / geom.sheetWidthMm) * 100;
                const padBottomPct = (geom.marginsMm.bottom / geom.sheetHeightMm) * 100;
                const padLeftPct = (geom.marginsMm.left / geom.sheetWidthMm) * 100;
                const headerLabel = config.headerTitle.trim() || ui.defaultHeaderTitle;

                return (
                  <div
                    key={page.pageNumber}
                    className="stack"
                    style={{
                      width: sheetMaxWidth,
                      gap: 6,
                      alignItems: 'stretch',
                    }}
                  >
                    <div className="row" style={{ fontSize: 12 }}>
                      <strong dir="ltr">{`${ui.sheetLabel} ${page.pageNumber}`}</strong>
                      <span className="meta" dir="ltr">
                        {`${ui.usedLabel} ${page.usedHeightMm} mm · ${
                          page.overflowMm > 0
                            ? `${ui.overflowMmLabel} ${page.overflowMm} mm`
                            : `${ui.remainingLabel} ${page.remainingHeightMm} mm`
                        }`}
                      </span>
                    </div>

                    <div
                      dir="ltr"
                      style={{
                        position: 'relative',
                        width: '100%',
                        aspectRatio: `${geom.sheetWidthMm} / ${geom.sheetHeightMm}`,
                        background:
                          'repeating-linear-gradient(-45deg, #f1f5f9, #f1f5f9 5px, #e2e8f0 5px, #e2e8f0 6px)',
                        border:
                          page.overflowMm > 0
                            ? '2px solid #e11d48'
                            : '1px solid rgba(15, 23, 42, 0.22)',
                        borderRadius: 4,
                        boxShadow: '0 8px 20px rgba(15, 23, 42, 0.14)',
                        overflow: 'hidden',
                        boxSizing: 'border-box',
                      }}
                    >
                      {config.pageMarginBoxes && padTopPct >= 3 && (
                        <div
                          style={{
                            position: 'absolute',
                            top: '1.5%',
                            left: `${Math.max(4, padLeftPct)}%`,
                            right: `${Math.max(4, padRightPct)}%`,
                            fontSize: 8.5,
                            color: '#475569',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {headerLabel}
                        </div>
                      )}

                      <div
                        style={{
                          position: 'absolute',
                          top: `${padTopPct}%`,
                          right: `${padRightPct}%`,
                          bottom: `${padBottomPct}%`,
                          left: `${padLeftPct}%`,
                          background: '#ffffff',
                          border:
                            page.overflowMm > 0
                              ? '1.5px dashed #e11d48'
                              : '1px dashed rgba(37, 99, 235, 0.65)',
                          boxSizing: 'border-box',
                          padding: 4,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 3,
                          overflow: 'hidden',
                        }}
                      >
                        {page.blocks.map((blk) => {
                          const surface = blockSurfaceStyle(blk, config.printColorAdjustExact);
                          const heightPct = Math.min(
                            100,
                            Math.max(5, (blk.heightMm / geom.contentHeightMm) * 100),
                          );
                          const badgeKey = BREAK_BADGE_KEYS[blk.breakReason];
                          const showLines = blk.kind === 'paragraph' || blk.kind === 'list';

                          return (
                            <div
                              key={blk.instanceId}
                              style={{
                                flex: `0 0 ${heightPct.toFixed(2)}%`,
                                minHeight: blk.kind === 'heading' ? 14 : 18,
                                background: surface.background,
                                border: surface.border,
                                borderBottom:
                                  blk.kind === 'heading'
                                    ? '1.5px solid #cbd5e1'
                                    : surface.border,
                                borderRadius: blk.kind === 'heading' ? 0 : 3,
                                color: surface.color,
                                padding: '2px 5px',
                                boxSizing: 'border-box',
                                overflow: 'hidden',
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                fontSize: 8.5,
                                lineHeight: 1.2,
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 4,
                                  minWidth: 0,
                                }}
                              >
                                <span
                                  style={{
                                    fontWeight:
                                      blk.kind === 'heading' ||
                                      blk.kind === 'card' ||
                                      blk.kind === 'table'
                                        ? 700
                                        : 500,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {ui[blk.titleKey]}
                                </span>
                                {blk.isOverflow && (
                                  <span
                                    style={{
                                      flexShrink: 0,
                                      fontSize: 7.5,
                                      fontWeight: 700,
                                      padding: '1px 3px',
                                      borderRadius: 2,
                                      background: '#e11d48',
                                      color: '#ffffff',
                                    }}
                                  >
                                    {ui.badgeOverflow}
                                  </span>
                                )}
                                {!blk.isOverflow && blk.isChrome && (
                                  <span
                                    style={{
                                      flexShrink: 0,
                                      fontSize: 7.5,
                                      padding: '1px 3px',
                                      borderRadius: 2,
                                      background: '#64748b',
                                      color: '#ffffff',
                                    }}
                                  >
                                    {ui.badgeNoPrint}
                                  </span>
                                )}
                                {!blk.isOverflow && !blk.isChrome && badgeKey && (
                                  <span
                                    style={{
                                      flexShrink: 0,
                                      fontSize: 7,
                                      padding: '1px 3px',
                                      borderRadius: 2,
                                      background: 'rgba(37, 99, 235, 0.14)',
                                      color: '#1d4ed8',
                                    }}
                                  >
                                    {ui[badgeKey]}
                                  </span>
                                )}
                                {!blk.isOverflow && !blk.isChrome && !badgeKey && blk.isSplitHead && (
                                  <span
                                    style={{
                                      flexShrink: 0,
                                      fontSize: 7,
                                      padding: '1px 3px',
                                      borderRadius: 2,
                                      background: 'rgba(245, 158, 11, 0.2)',
                                      color: '#92400e',
                                    }}
                                  >
                                    {ui.badgeSplitHead}
                                  </span>
                                )}
                              </div>

                              {(blk.metaKey || showLines || (config.showLinkUrls && blk.linkUrl)) && (
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 4,
                                    fontSize: 7.5,
                                    opacity: 0.8,
                                    overflow: 'hidden',
                                    whiteSpace: 'nowrap',
                                    textOverflow: 'ellipsis',
                                  }}
                                >
                                  <span
                                    style={{
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                    }}
                                  >
                                    {blk.metaKey ? ui[blk.metaKey] : ''}
                                    {config.showLinkUrls && blk.linkUrl
                                      ? ` (${ui.linkHintPrefix} ${blk.linkUrl})`
                                      : ''}
                                  </span>
                                  {showLines && (
                                    <span style={{ flexShrink: 0 }}>
                                      {`${blk.linesShown}/${blk.totalLines} ${ui.linesLabel}`}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {config.pageMarginBoxes && padBottomPct >= 3 && (
                        <div
                          style={{
                            position: 'absolute',
                            bottom: '1.5%',
                            right: `${Math.max(4, padRightPct)}%`,
                            fontSize: 8.5,
                            color: '#475569',
                          }}
                        >
                          {formatPageOf(
                            ui.pageOfTemplate,
                            page.pageNumber,
                            paginationRes.value.pageCount,
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="panel stack">
          <span className="meta">{ui.cssOutputLabel}</span>
          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              maxHeight: 320,
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              fontSize: 12.5,
              lineHeight: 1.5,
            }}
          >
            <code dir="ltr">{cssCode}</code>
          </pre>

          <div className="actions">
            <Copy common={common} text={cssCode}>
              {ui.copyCssBtn}
            </Copy>
            <Download common={common} text={cssCode} name="print-styles.css" type="text/css" />
          </div>
        </div>
      </div>
    </div>
  );
}
