import { useMemo, useState } from 'react';
import { IconArrowsExchange, IconCheck, IconRestore } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps, LocaleId } from '../../lib/model';
import {
  DEFAULT_DPI,
  DEFAULT_GSM,
  DEFAULT_PRIMARY_ID,
  DEFAULT_SECONDARY_ID,
  DPI_OPTIONS,
  GSM_OPTIONS,
  PAPER_CATALOG,
  PAPER_PRESETS,
  SERIES_ORDER,
  UNIT_OPTIONS,
  buildReferenceCsv,
  buildReferenceRows,
  buildSheetDimensions,
  compareSheets,
  formatEditableValue,
  getPaperById,
  mmToUnit,
  parseCustomDimension,
  unitDecimals,
  type AlignmentMode,
  type CustomDimensionErrorCode,
  type CustomDimensionField,
  type DpiOption,
  type GsmOption,
  type Orientation,
  type PaperComparison,
  type PaperPreset,
  type PaperSeriesId,
  type PaperSide,
  type PaperUnit,
  type PresetId,
  type SheetDimensions,
} from './papers';

const CUSTOM_ID = 'custom';
const DEFAULT_CUSTOM_WIDTH_MM = 200;
const DEFAULT_CUSTOM_HEIGHT_MM = 280;

type SheetState = {
  id: string;
  orientation: Orientation;
  customWidthText: string;
  customHeightText: string;
};

function makeInitialSheet(id: string): SheetState {
  return {
    id,
    orientation: 'portrait',
    customWidthText: String(DEFAULT_CUSTOM_WIDTH_MM),
    customHeightText: String(DEFAULT_CUSTOM_HEIGHT_MM),
  };
}

function unitLabel(ui: Record<string, string>, unit: PaperUnit): string {
  switch (unit) {
    case 'mm':
      return ui.unitMm;
    case 'cm':
      return ui.unitCm;
    case 'in':
      return ui.unitIn;
    case 'pt':
      return ui.unitPt;
  }
}

function seriesLabel(ui: Record<string, string>, series: PaperSeriesId): string {
  switch (series) {
    case 'iso-a':
      return ui.seriesIsoA;
    case 'iso-b':
      return ui.seriesIsoB;
    case 'iso-c':
      return ui.seriesIsoC;
    case 'us-ansi':
      return ui.seriesUsAnsi;
    case 'arch':
      return ui.seriesArch;
    case 'photo':
      return ui.seriesPhoto;
  }
}

function presetLabel(ui: Record<string, string>, id: PresetId): string {
  switch (id) {
    case 'a4VsLetter':
      return ui.presetA4VsLetter;
    case 'a3VsTabloid':
      return ui.presetA3VsTabloid;
    case 'a5VsHalfLetter':
      return ui.presetA5VsHalfLetter;
    case 'a0VsArchE':
      return ui.presetA0VsArchE;
    case 'photo4x6Vs5x7':
      return ui.presetPhoto4x6Vs5x7;
  }
}

function formatErrorText(
  ui: Record<string, string>,
  side: PaperSide,
  field: CustomDimensionField,
  error: CustomDimensionErrorCode,
): string {
  const sidePrefix = side === 'primary' ? ui.errPrimaryPrefix : ui.errSecondaryPrefix;
  const fieldText = field === 'width' ? ui.errFieldWidth : ui.errFieldHeight;
  let body = ui.errInvalidNumber;
  if (error === 'empty') body = ui.errEmpty;
  else if (error === 'non_positive') body = ui.errNonPositive;
  else if (error === 'too_small') body = ui.errTooSmall;
  else if (error === 'too_large') body = ui.errTooLarge;
  return `${sidePrefix} ${fieldText} ${body}`;
}

function formatMeasure(
  lang: LocaleId,
  mm: number,
  unit: PaperUnit,
  ui: Record<string, string>,
): string {
  const decimals = unitDecimals(unit);
  const value = mmToUnit(mm, unit);
  return `${formatNumber(lang, value, {
    minimumFractionDigits: decimals === 0 ? 0 : value % 1 === 0 ? 0 : decimals,
    maximumFractionDigits: decimals,
  })} ${unitLabel(ui, unit)}`;
}

function formatSignedMeasure(
  lang: LocaleId,
  diffMm: number,
  unit: PaperUnit,
  ui: Record<string, string>,
): string {
  const decimals = unitDecimals(unit);
  const value = mmToUnit(diffMm, unit);
  const formatted = formatNumber(lang, value, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    signDisplay: 'always',
  });
  return `${formatted} ${unitLabel(ui, unit)}`;
}

function formatPair(
  lang: LocaleId,
  widthMm: number,
  heightMm: number,
  unit: PaperUnit,
  ui: Record<string, string>,
): string {
  const decimals = unitDecimals(unit);
  const w = formatNumber(lang, mmToUnit(widthMm, unit), {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
  const h = formatNumber(lang, mmToUnit(heightMm, unit), {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
  return `${w} × ${h} ${unitLabel(ui, unit)}`;
}

function formatPct(lang: LocaleId, ratio: number): string {
  return formatNumber(lang, ratio, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function formatCompactMeasure(
  lang: LocaleId,
  mm: number,
  unit: PaperUnit,
  ui: Record<string, string>,
): string {
  const decimals = unit === 'in' || unit === 'cm' ? 2 : 1;
  const val = formatNumber(lang, mmToUnit(mm, unit), {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
  return `${val} ${unitLabel(ui, unit)}`;
}

function resolveSheet(
  state: SheetState,
  side: PaperSide,
  unit: PaperUnit,
  ui: Record<string, string>,
):
  | { ok: true; value: SheetDimensions }
  | {
      ok: false;
      side: PaperSide;
      field: CustomDimensionField;
      error: CustomDimensionErrorCode;
    } {
  if (state.id === CUSTOM_ID) {
    const w = parseCustomDimension(state.customWidthText, unit, 'width', side);
    if (!w.ok) return w;
    const h = parseCustomDimension(state.customHeightText, unit, 'height', side);
    if (!h.ok) return h;
    return {
      ok: true,
      value: buildSheetDimensions(
        CUSTOM_ID,
        ui.customOption,
        'custom',
        w.value,
        h.value,
        state.orientation,
      ),
    };
  }
  const found = getPaperById(state.id) ?? getPaperById(DEFAULT_PRIMARY_ID)!;
  return {
    ok: true,
    value: buildSheetDimensions(
      found.id,
      found.label,
      found.series,
      found.widthMm,
      found.heightMm,
      state.orientation,
    ),
  };
}

function PaperComparisonDiagram({
  lang,
  comparison,
  alignment,
  unit,
  ui,
}: {
  lang: LocaleId;
  comparison: PaperComparison;
  alignment: AlignmentMode;
  unit: PaperUnit;
  ui: Record<string, string>;
}) {
  const { primary, secondary } = comparison;

  const viewW = 460;
  const viewH = 320;
  const padLeft = 56;
  const padRight = 56;
  const padTop = 36;
  const padBottom = 52;
  const drawW = viewW - padLeft - padRight;
  const drawH = viewH - padTop - padBottom;
  const gapPx = 28;

  let pX = 0;
  let pY = 0;
  let pW = 0;
  let pH = 0;
  let sX = 0;
  let sY = 0;
  let sW = 0;
  let sH = 0;
  let showOverlap = false;
  let oX = 0;
  let oY = 0;
  let oW = 0;
  let oH = 0;

  if (alignment === 'sideBySide') {
    const totalMmW = primary.widthMm + secondary.widthMm;
    const maxMmH = Math.max(primary.heightMm, secondary.heightMm);
    const scale = Math.min((drawW - gapPx) / totalMmW, drawH / maxMmH);
    pW = primary.widthMm * scale;
    pH = primary.heightMm * scale;
    sW = secondary.widthMm * scale;
    sH = secondary.heightMm * scale;
    const totalPxW = pW + gapPx + sW;
    const startX = padLeft + (drawW - totalPxW) / 2;
    const baselineY = viewH - padBottom;
    pX = startX;
    pY = baselineY - pH;
    sX = startX + pW + gapPx;
    sY = baselineY - sH;
  } else {
    const maxMmW = Math.max(primary.widthMm, secondary.widthMm);
    const maxMmH = Math.max(primary.heightMm, secondary.heightMm);
    const scale = Math.min(drawW / maxMmW, drawH / maxMmH);
    pW = primary.widthMm * scale;
    pH = primary.heightMm * scale;
    sW = secondary.widthMm * scale;
    sH = secondary.heightMm * scale;

    if (alignment === 'corner') {
      const originX = padLeft + (drawW - maxMmW * scale) / 2;
      const originY = viewH - padBottom;
      pX = originX;
      pY = originY - pH;
      sX = originX;
      sY = originY - sH;
    } else {
      const cx = padLeft + drawW / 2;
      const cy = padTop + drawH / 2;
      pX = cx - pW / 2;
      pY = cy - pH / 2;
      sX = cx - sW / 2;
      sY = cy - sH / 2;
    }

    oX = Math.max(pX, sX);
    oY = Math.max(pY, sY);
    oW = Math.max(0, Math.min(pX + pW, sX + sW) - oX);
    oH = Math.max(0, Math.min(pY + pH, sY + sH) - oY);
    showOverlap = oW > 0.5 && oH > 0.5;
  }

  const primaryWidthText = formatCompactMeasure(lang, primary.widthMm, unit, ui);
  const primaryHeightText = formatCompactMeasure(lang, primary.heightMm, unit, ui);
  const secondaryWidthText = formatCompactMeasure(lang, secondary.widthMm, unit, ui);
  const secondaryHeightText = formatCompactMeasure(lang, secondary.heightMm, unit, ui);

  const primaryBigger = primary.areaMm2 >= secondary.areaMm2;

  const primaryRect = (
    <rect
      key="primary-rect"
      x={pX}
      y={pY}
      width={pW}
      height={pH}
      rx={2}
      fill="rgba(37, 99, 235, 0.14)"
      stroke="#2563eb"
      strokeWidth={2.25}
    />
  );

  const secondaryRect = (
    <rect
      key="secondary-rect"
      x={sX}
      y={sY}
      width={sW}
      height={sH}
      rx={2}
      fill="rgba(5, 150, 105, 0.12)"
      stroke="#059669"
      strokeWidth={2.25}
      strokeDasharray="7 4"
    />
  );

  const baselineY = viewH - padBottom;

  return (
    <div className="stack" style={{ gap: '0.65rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '0.6rem',
          borderRadius: '0.65rem',
          border: '1px dashed var(--line, #cbd5e1)',
          background: 'rgba(148, 163, 184, 0.06)',
        }}
      >
        <svg
          role="img"
          aria-label={ui.diagramAria}
          viewBox={`0 0 ${viewW} ${viewH}`}
          style={{
            direction: 'ltr',
            width: '100%',
            maxWidth: '520px',
            height: 'auto',
            display: 'block',
          }}
        >
          {/* Baseline guide */}
          <line
            x1={padLeft - 14}
            y1={baselineY}
            x2={viewW - padRight + 14}
            y2={baselineY}
            stroke="rgba(100, 116, 139, 0.3)"
            strokeWidth={1}
          />

          {/* Centered crosshair guides */}
          {alignment === 'center' && (
            <>
              <line
                x1={padLeft + drawW / 2}
                y1={padTop - 10}
                x2={padLeft + drawW / 2}
                y2={baselineY + 8}
                stroke="rgba(100, 116, 139, 0.25)"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <line
                x1={padLeft - 10}
                y1={padTop + drawH / 2}
                x2={viewW - padRight + 10}
                y2={padTop + drawH / 2}
                stroke="rgba(100, 116, 139, 0.25)"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            </>
          )}

          {/* Sheets */}
          {primaryBigger ? [primaryRect, secondaryRect] : [secondaryRect, primaryRect]}

          {/* Overlap shading */}
          {showOverlap && (
            <rect
              x={oX}
              y={oY}
              width={oW}
              height={oH}
              fill="rgba(79, 70, 229, 0.1)"
              stroke="none"
              pointerEvents="none"
            />
          )}

          {/* Bottom-left origin marker */}
          {alignment === 'corner' && (
            <circle cx={pX} cy={baselineY} r={3.5} fill="#0f172a" />
          )}

          {/* Labels & callouts */}
          {alignment === 'sideBySide' ? (
            <>
              <text
                x={pX + pW / 2}
                y={pY + pH / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={12}
                fontWeight={700}
                fill="#1d4ed8"
              >
                {primary.label}
              </text>
              <text
                x={pX + pW / 2}
                y={baselineY + 18}
                textAnchor="middle"
                fontSize={11}
                fontWeight={600}
                fill="#1d4ed8"
              >
                {primaryWidthText}
              </text>
              <text
                x={pX - 8}
                y={pY + pH / 2}
                textAnchor="end"
                dominantBaseline="middle"
                fontSize={10.5}
                fill="#1d4ed8"
                transform={`rotate(-90 ${pX - 8} ${pY + pH / 2})`}
              >
                {primaryHeightText}
              </text>

              <text
                x={sX + sW / 2}
                y={sY + sH / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={12}
                fontWeight={700}
                fill="#047857"
              >
                {secondary.label}
              </text>
              <text
                x={sX + sW / 2}
                y={baselineY + 18}
                textAnchor="middle"
                fontSize={11}
                fontWeight={600}
                fill="#047857"
              >
                {secondaryWidthText}
              </text>
              <text
                x={sX + sW + 10}
                y={sY + sH / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={10.5}
                fill="#047857"
                transform={`rotate(90 ${sX + sW + 10} ${sY + sH / 2})`}
              >
                {secondaryHeightText}
              </text>
            </>
          ) : (
            <>
              {/* Primary callouts (left + bottom) */}
              <text
                x={pX + pW / 2}
                y={baselineY + 18}
                textAnchor="middle"
                fontSize={11}
                fontWeight={600}
                fill="#1d4ed8"
              >
                {primary.label}: {primaryWidthText}
              </text>
              <text
                x={Math.min(pX, sX) - 12}
                y={pY + pH / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={10.5}
                fontWeight={600}
                fill="#1d4ed8"
                transform={`rotate(-90 ${Math.min(pX, sX) - 12} ${pY + pH / 2})`}
              >
                {primaryHeightText}
              </text>

              {/* Secondary callouts (top + right) */}
              <text
                x={sX + sW / 2}
                y={Math.min(pY, sY) - 12}
                textAnchor="middle"
                fontSize={11}
                fontWeight={600}
                fill="#047857"
              >
                {secondary.label}: {secondaryWidthText}
              </text>
              <text
                x={Math.max(pX + pW, sX + sW) + 14}
                y={sY + sH / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={10.5}
                fontWeight={600}
                fill="#047857"
                transform={`rotate(90 ${Math.max(pX + pW, sX + sW) + 14} ${sY + sH / 2})`}
              >
                {secondaryHeightText}
              </text>

              {/* Center overlap label */}
              {showOverlap && oW > 64 && oH > 32 && (
                <text
                  x={oX + oW / 2}
                  y={oY + oH / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={11.5}
                  fontWeight={700}
                  fill="#312e81"
                >
                  {formatPct(lang, comparison.overlapOfPrimaryRatio)}
                </text>
              )}
            </>
          )}
        </svg>
      </div>

      <div
        className="row"
        style={{ justifyContent: 'center', flexWrap: 'wrap', gap: '1rem', fontSize: '0.85rem' }}
      >
        <span className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
          <span
            aria-hidden="true"
            style={{
              display: 'inline-block',
              width: 14,
              height: 4,
              background: '#2563eb',
              borderRadius: 2,
            }}
          />
          <span>
            {ui.legendPrimary}: <strong dir="ltr">{primary.label}</strong>
          </span>
        </span>
        <span className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
          <span
            aria-hidden="true"
            style={{
              display: 'inline-block',
              width: 14,
              height: 0,
              borderTop: '3px dashed #059669',
            }}
          />
          <span>
            {ui.legendSecondary}: <strong dir="ltr">{secondary.label}</strong>
          </span>
        </span>
        {alignment !== 'sideBySide' && (
          <span className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
            <span
              aria-hidden="true"
              style={{
                display: 'inline-block',
                width: 12,
                height: 12,
                background: 'rgba(79, 70, 229, 0.22)',
                border: '1px solid rgba(79, 70, 229, 0.45)',
                borderRadius: 2,
              }}
            />
            <span>{ui.legendOverlap}</span>
          </span>
        )}
      </div>
    </div>
  );
}

function SheetSelectorCard({
  side,
  heading,
  state,
  unit,
  ui,
  errorText,
  onSelectId,
  onToggleOrientation,
  onCustomChange,
}: {
  side: PaperSide;
  heading: string;
  state: SheetState;
  unit: PaperUnit;
  ui: Record<string, string>;
  errorText: string | null;
  onSelectId: (nextId: string) => void;
  onToggleOrientation: (nextOrientation: Orientation) => void;
  onCustomChange: (field: CustomDimensionField, raw: string) => void;
}) {
  const activeUnitText = unitLabel(ui, unit);

  return (
    <div className="panel stack" style={{ gap: '0.75rem' }}>
      <strong>{heading}</strong>
      <label>
        {ui.sheetLabel}
        <select
          aria-label={`${heading} — ${ui.sheetLabel}`}
          value={state.id}
          onChange={(e) => onSelectId(e.target.value)}
        >
          {SERIES_ORDER.map((seriesId) => (
            <optgroup key={seriesId} label={seriesLabel(ui, seriesId)}>
              {PAPER_CATALOG.filter((p) => p.series === seriesId).map((paper) => (
                <option key={paper.id} value={paper.id}>
                  {paper.label} ({paper.widthMm} × {paper.heightMm} {ui.unitMm})
                </option>
              ))}
            </optgroup>
          ))}
          <option value={CUSTOM_ID}>{ui.customOption}</option>
        </select>
      </label>

      {state.id === CUSTOM_ID && (
        <div className="pair" style={{ gap: '0.6rem' }}>
          <label>
            {ui.customWidthLabel} ({activeUnitText})
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              aria-label={`${heading} — ${ui.customWidthLabel}`}
              value={state.customWidthText}
              onChange={(e) => onCustomChange('width', e.target.value)}
            />
          </label>
          <label>
            {ui.customHeightLabel} ({activeUnitText})
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              aria-label={`${heading} — ${ui.customHeightLabel}`}
              value={state.customHeightText}
              onChange={(e) => onCustomChange('height', e.target.value)}
            />
          </label>
        </div>
      )}

      <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
        <span className="meta">{ui.orientationLabel}</span>
        <div className="actions" style={{ gap: '0.4rem' }}>
          <button
            type="button"
            className={state.orientation === 'portrait' ? 'btn primary' : 'btn'}
            aria-pressed={state.orientation === 'portrait'}
            aria-label={`${side === 'primary' ? ui.primaryHeading : ui.secondaryHeading} ${ui.orientationPortrait}`}
            onClick={() => onToggleOrientation('portrait')}
          >
            {ui.orientationPortrait}
          </button>
          <button
            type="button"
            className={state.orientation === 'landscape' ? 'btn primary' : 'btn'}
            aria-pressed={state.orientation === 'landscape'}
            aria-label={`${side === 'primary' ? ui.primaryHeading : ui.secondaryHeading} ${ui.orientationLandscape}`}
            onClick={() => onToggleOrientation('landscape')}
          >
            {ui.orientationLandscape}
          </button>
        </div>
      </div>

      {errorText && (
        <p role="alert" style={{ color: '#b91c1c', margin: 0 }}>
          {errorText}
        </p>
      )}
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [primary, setPrimary] = useState<SheetState>(() => makeInitialSheet(DEFAULT_PRIMARY_ID));
  const [secondary, setSecondary] = useState<SheetState>(() =>
    makeInitialSheet(DEFAULT_SECONDARY_ID),
  );
  const [unit, setUnit] = useState<PaperUnit>('mm');
  const [alignment, setAlignment] = useState<AlignmentMode>('corner');
  const [dpi, setDpi] = useState<DpiOption>(DEFAULT_DPI);
  const [gsm, setGsm] = useState<GsmOption>(DEFAULT_GSM);
  const [seriesFilter, setSeriesFilter] = useState<PaperSeriesId | 'all'>('all');

  const resolvedPrimary = useMemo(
    () => resolveSheet(primary, 'primary', unit, ui),
    [primary, unit, ui],
  );
  const resolvedSecondary = useMemo(
    () => resolveSheet(secondary, 'secondary', unit, ui),
    [secondary, unit, ui],
  );

  const comparison = useMemo(() => {
    if (!resolvedPrimary.ok || !resolvedSecondary.ok) return null;
    return compareSheets(resolvedPrimary.value, resolvedSecondary.value, dpi, gsm);
  }, [resolvedPrimary, resolvedSecondary, dpi, gsm]);

  const seriesNames = useMemo<Record<PaperSeriesId, string>>(
    () => ({
      'iso-a': ui.seriesIsoA,
      'iso-b': ui.seriesIsoB,
      'iso-c': ui.seriesIsoC,
      'us-ansi': ui.seriesUsAnsi,
      arch: ui.seriesArch,
      photo: ui.seriesPhoto,
    }),
    [ui],
  );

  const referenceRows = useMemo(
    () => buildReferenceRows(seriesFilter, dpi, gsm),
    [seriesFilter, dpi, gsm],
  );

  const csvText = useMemo(() => {
    const headers = [
      ui.csvColName,
      ui.csvColSeries,
      ui.csvColWidthMm,
      ui.csvColHeightMm,
      ui.csvColWidthIn,
      ui.csvColHeightIn,
      ui.csvColWidthPt,
      ui.csvColHeightPt,
      ui.csvColAreaCm2,
      ui.csvColRatio,
      ui.csvColPixels,
      ui.csvColSheetWeight,
      ui.csvColReamWeight,
    ];
    return buildReferenceCsv(referenceRows, headers, seriesNames, dpi, gsm);
  }, [referenceRows, seriesNames, dpi, gsm, ui]);

  function convertCustomSheetState(state: SheetState, fromUnit: PaperUnit, toUnit: PaperUnit): SheetState {
    if (state.id !== CUSTOM_ID) return state;
    const w = parseCustomDimension(state.customWidthText, fromUnit, 'width', 'primary');
    const h = parseCustomDimension(state.customHeightText, fromUnit, 'height', 'primary');
    return {
      ...state,
      customWidthText: w.ok ? formatEditableValue(w.value, toUnit) : state.customWidthText,
      customHeightText: h.ok ? formatEditableValue(h.value, toUnit) : state.customHeightText,
    };
  }

  function handleUnitChange(nextUnit: PaperUnit) {
    if (nextUnit === unit) return;
    setPrimary((prev) => convertCustomSheetState(prev, unit, nextUnit));
    setSecondary((prev) => convertCustomSheetState(prev, unit, nextUnit));
    setUnit(nextUnit);
  }

  function handleSelectId(side: PaperSide, nextId: string) {
    const updater = side === 'primary' ? setPrimary : setSecondary;
    updater((prev) => {
      if (nextId === CUSTOM_ID) {
        const refPaper = getPaperById(prev.id) ?? getPaperById(DEFAULT_PRIMARY_ID)!;
        const wMm = prev.orientation === 'landscape' ? refPaper.heightMm : refPaper.widthMm;
        const hMm = prev.orientation === 'landscape' ? refPaper.widthMm : refPaper.heightMm;
        return {
          ...prev,
          id: CUSTOM_ID,
          customWidthText: formatEditableValue(wMm, unit),
          customHeightText: formatEditableValue(hMm, unit),
        };
      }
      return { ...prev, id: nextId };
    });
  }

  function handleOrientationChange(side: PaperSide, nextOrientation: Orientation) {
    const updater = side === 'primary' ? setPrimary : setSecondary;
    updater((prev) => {
      if (prev.id === CUSTOM_ID) {
        const w = parseCustomDimension(prev.customWidthText, unit, 'width', side);
        const h = parseCustomDimension(prev.customHeightText, unit, 'height', side);
        if (w.ok && h.ok) {
          const shortSide = Math.min(w.value, h.value);
          const longSide = Math.max(w.value, h.value);
          return {
            ...prev,
            orientation: nextOrientation,
            customWidthText: formatEditableValue(
              nextOrientation === 'landscape' ? longSide : shortSide,
              unit,
            ),
            customHeightText: formatEditableValue(
              nextOrientation === 'landscape' ? shortSide : longSide,
              unit,
            ),
          };
        }
      }
      return { ...prev, orientation: nextOrientation };
    });
  }

  function handleCustomChange(side: PaperSide, field: CustomDimensionField, raw: string) {
    const updater = side === 'primary' ? setPrimary : setSecondary;
    updater((prev) =>
      field === 'width' ? { ...prev, customWidthText: raw } : { ...prev, customHeightText: raw },
    );
  }

  function handlePreset(preset: PaperPreset) {
    setPrimary((prev) => ({ ...prev, id: preset.primaryId, orientation: 'portrait' }));
    setSecondary((prev) => ({ ...prev, id: preset.secondaryId, orientation: 'portrait' }));
  }

  function handleSwap() {
    const prevPrimary = primary;
    const prevSecondary = secondary;
    setPrimary(prevSecondary);
    setSecondary(prevPrimary);
  }

  function handleReset() {
    setPrimary(makeInitialSheet(DEFAULT_PRIMARY_ID));
    setSecondary(makeInitialSheet(DEFAULT_SECONDARY_ID));
    setUnit('mm');
    setAlignment('corner');
    setDpi(DEFAULT_DPI);
    setGsm(DEFAULT_GSM);
    setSeriesFilter('all');
  }

  const activePresetId =
    primary.id !== CUSTOM_ID && secondary.id !== CUSTOM_ID
      ? PAPER_PRESETS.find(
          (p) => p.primaryId === primary.id && p.secondaryId === secondary.id,
        )?.id
      : undefined;

  const primaryError = !resolvedPrimary.ok
    ? formatErrorText(ui, 'primary', resolvedPrimary.field, resolvedPrimary.error)
    : null;
  const secondaryError = !resolvedSecondary.ok
    ? formatErrorText(ui, 'secondary', resolvedSecondary.field, resolvedSecondary.error)
    : null;

  const summaryText = comparison
    ? [
        ui.summaryTitle,
        `${ui.summaryPrimary}: ${comparison.primary.label} (${formatPair(lang, comparison.primary.widthMm, comparison.primary.heightMm, unit, ui)})`,
        `${ui.summarySecondary}: ${comparison.secondary.label} (${formatPair(lang, comparison.secondary.widthMm, comparison.secondary.heightMm, unit, ui)})`,
        `${ui.summaryDiff}: ${formatSignedMeasure(lang, comparison.widthDiffMm, unit, ui)} / ${formatSignedMeasure(lang, comparison.heightDiffMm, unit, ui)}`,
        `${ui.summaryAreaRatio}: ${formatPct(lang, comparison.areaRatio)}`,
        `${ui.summaryOverlap}: ${formatPair(lang, comparison.overlapWidthMm, comparison.overlapHeightMm, unit, ui)} (${formatPct(lang, comparison.overlapOfPrimaryRatio)} ${ui.fitOverlapOfPrimary})`,
        `${ui.summaryPixels} (${dpi} ${ui.dpiUnit}): ${comparison.primary.label} ${formatNumber(lang, comparison.primaryPixels.widthPx)} × ${formatNumber(lang, comparison.primaryPixels.heightPx)} ${ui.pxUnit} | ${comparison.secondary.label} ${formatNumber(lang, comparison.secondaryPixels.widthPx)} × ${formatNumber(lang, comparison.secondaryPixels.heightPx)} ${ui.pxUnit}`,
        `${ui.summaryWeight} (${gsm} ${ui.gsmUnit}): ${comparison.primary.label} ${formatNumber(lang, comparison.primaryWeight.sheetGrams, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${ui.gramsUnit} (${formatNumber(lang, comparison.primaryWeight.reamKg, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} ${ui.kgUnit}) | ${comparison.secondary.label} ${formatNumber(lang, comparison.secondaryWeight.sheetGrams, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${ui.gramsUnit} (${formatNumber(lang, comparison.secondaryWeight.reamKg, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} ${ui.kgUnit})`,
      ].join('\n')
    : '';

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      {/* Presets & Display Toolbar */}
      <div className="panel stack" style={{ gap: '0.9rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.presetsHeading}</span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              {PAPER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={activePresetId === preset.id ? 'btn primary' : 'btn'}
                  onClick={() => handlePreset(preset)}
                >
                  {presetLabel(ui, preset.id)}
                </button>
              ))}
            </div>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <button type="button" className="btn" onClick={handleSwap}>
              <IconArrowsExchange size={18} aria-hidden />
              {ui.swapSheets}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={18} aria-hidden />
              {common.reset}
            </button>
          </div>
        </div>

        <div className="pair" style={{ gap: '0.85rem', alignItems: 'end' }}>
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.unitLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {UNIT_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={unit === opt ? 'btn primary' : 'btn'}
                  aria-pressed={unit === opt}
                  onClick={() => handleUnitChange(opt)}
                >
                  {unitLabel(ui, opt)}
                </button>
              ))}
            </div>
          </div>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.alignmentLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              <button
                type="button"
                className={alignment === 'corner' ? 'btn primary' : 'btn'}
                aria-pressed={alignment === 'corner'}
                onClick={() => setAlignment('corner')}
              >
                {ui.alignCorner}
              </button>
              <button
                type="button"
                className={alignment === 'center' ? 'btn primary' : 'btn'}
                aria-pressed={alignment === 'center'}
                onClick={() => setAlignment('center')}
              >
                {ui.alignCenter}
              </button>
              <button
                type="button"
                className={alignment === 'sideBySide' ? 'btn primary' : 'btn'}
                aria-pressed={alignment === 'sideBySide'}
                onClick={() => setAlignment('sideBySide')}
              >
                {ui.alignSideBySide}
              </button>
            </div>
          </div>
        </div>

        <div className="pair" style={{ gap: '0.85rem' }}>
          <label>
            {ui.dpiLabel}
            <select
              aria-label={ui.dpiLabel}
              value={dpi}
              onChange={(e) => setDpi(Number(e.target.value) as DpiOption)}
            >
              {DPI_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt} {ui.dpiUnit}
                </option>
              ))}
            </select>
          </label>

          <label>
            {ui.gsmLabel}
            <select
              aria-label={ui.gsmLabel}
              value={gsm}
              onChange={(e) => setGsm(Number(e.target.value) as GsmOption)}
            >
              {GSM_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt} {ui.gsmUnit}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Sheet Selectors */}
      <div className="pair" style={{ gap: '1rem' }}>
        <SheetSelectorCard
          side="primary"
          heading={ui.primaryHeading}
          state={primary}
          unit={unit}
          ui={ui}
          errorText={primaryError}
          onSelectId={(id) => handleSelectId('primary', id)}
          onToggleOrientation={(o) => handleOrientationChange('primary', o)}
          onCustomChange={(f, raw) => handleCustomChange('primary', f, raw)}
        />
        <SheetSelectorCard
          side="secondary"
          heading={ui.secondaryHeading}
          state={secondary}
          unit={unit}
          ui={ui}
          errorText={secondaryError}
          onSelectId={(id) => handleSelectId('secondary', id)}
          onToggleOrientation={(o) => handleOrientationChange('secondary', o)}
          onCustomChange={(f, raw) => handleCustomChange('secondary', f, raw)}
        />
      </div>

      {/* Visual Diagram + Key Stats */}
      {comparison && (
        <>
          <div className="split">
            <div className="panel stack" style={{ gap: '0.85rem' }}>
              <div
                className="row"
                style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
              >
                <strong>{ui.diagramHeading}</strong>
                {comparison.sameExactSize && (
                  <span
                    role="status"
                    className="row"
                    style={{
                      gap: '0.35rem',
                      padding: '0.2rem 0.6rem',
                      borderRadius: '999px',
                      background: 'rgba(16, 185, 129, 0.14)',
                      border: '1px solid rgba(5, 150, 105, 0.45)',
                      color: '#047857',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      alignItems: 'center',
                    }}
                  >
                    <IconCheck size={15} aria-hidden />
                    {ui.sameSizeBadge}
                  </span>
                )}
              </div>

              <PaperComparisonDiagram
                lang={lang}
                comparison={comparison}
                alignment={alignment}
                unit={unit}
                ui={ui}
              />
            </div>

            <div className="stack" style={{ gap: '1rem' }}>
              <div className="panel stack" style={{ gap: '0.75rem' }}>
                <div className="pair" style={{ gap: '0.75rem' }}>
                  <div className="stat">
                    <span className="meta">{ui.statPrimarySize}</span>
                    <strong dir="ltr">
                      {formatPair(
                        lang,
                        comparison.primary.widthMm,
                        comparison.primary.heightMm,
                        unit,
                        ui,
                      )}
                    </strong>
                    {unit !== 'mm' && (
                      <span className="meta" dir="ltr">
                        {formatPair(
                          lang,
                          comparison.primary.widthMm,
                          comparison.primary.heightMm,
                          'mm',
                          ui,
                        )}
                      </span>
                    )}
                  </div>

                  <div className="stat">
                    <span className="meta">{ui.statWidthHeightDiff}</span>
                    <strong dir="ltr">
                      {formatSignedMeasure(lang, comparison.widthDiffMm, unit, ui)} /{' '}
                      {formatSignedMeasure(lang, comparison.heightDiffMm, unit, ui)}
                    </strong>
                  </div>

                  <div className="stat">
                    <span className="meta">{ui.statAreaRatio}</span>
                    <strong dir="ltr">{formatPct(lang, comparison.areaRatio)}</strong>
                    <span className="meta" dir="ltr">
                      {comparison.secondary.label} ÷ {comparison.primary.label}
                    </span>
                  </div>

                  <div className="stat">
                    <span className="meta">
                      {ui.statPixelsAtDpi} ({dpi} {ui.dpiUnit})
                    </span>
                    <strong dir="ltr">
                      {formatNumber(lang, comparison.primaryPixels.widthPx)} ×{' '}
                      {formatNumber(lang, comparison.primaryPixels.heightPx)} {ui.pxUnit}
                    </strong>
                    <span className="meta" dir="ltr">
                      {formatNumber(lang, comparison.primaryPixels.megapixels, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}{' '}
                      {ui.mpUnit}
                    </span>
                  </div>
                </div>
              </div>

              <div className="panel stack" style={{ gap: '0.55rem' }}>
                <strong>{ui.fitHeading}</strong>
                <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <span className="meta">{ui.fitOverlapLabel}</span>
                  <strong dir="ltr">
                    {formatPair(
                      lang,
                      comparison.overlapWidthMm,
                      comparison.overlapHeightMm,
                      unit,
                      ui,
                    )}
                  </strong>
                </div>
                <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <span className="meta">{ui.fitOverlapOfPrimary}</span>
                  <strong dir="ltr">{formatPct(lang, comparison.overlapOfPrimaryRatio)}</strong>
                </div>
                <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <span className="meta">{ui.fitOverlapOfSecondary}</span>
                  <strong dir="ltr">{formatPct(lang, comparison.overlapOfSecondaryRatio)}</strong>
                </div>
                <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <span className="meta">{ui.fitPrimaryIntoSecondary}</span>
                  <strong dir="ltr">{formatPct(lang, comparison.fitScalePrimaryIntoSecondary)}</strong>
                </div>
                <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <span className="meta">{ui.fitSecondaryIntoPrimary}</span>
                  <strong dir="ltr">{formatPct(lang, comparison.fitScaleSecondaryIntoPrimary)}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Print Resolution & GSM Weight Cards */}
          <div className="panel stack" style={{ gap: '0.75rem' }}>
            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
            >
              <strong>{ui.printWeightHeading}</strong>
              <span className="meta" dir="ltr">
                {dpi} {ui.dpiUnit} · {gsm} {ui.gsmUnit}
              </span>
            </div>
            <div className="pair" style={{ gap: '0.85rem' }}>
              <div
                className="stack"
                style={{
                  gap: '0.35rem',
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  border: '1px solid rgba(37, 99, 235, 0.35)',
                  background: 'rgba(37, 99, 235, 0.05)',
                }}
              >
                <strong dir="ltr">
                  {comparison.primary.label} ({ui.legendPrimary})
                </strong>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="meta">{ui.pixelsLabel}</span>
                  <code className="output" dir="ltr">
                    {formatNumber(lang, comparison.primaryPixels.widthPx)} ×{' '}
                    {formatNumber(lang, comparison.primaryPixels.heightPx)} {ui.pxUnit}
                  </code>
                </div>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="meta">{ui.megapixelsLabel}</span>
                  <span dir="ltr">
                    {formatNumber(lang, comparison.primaryPixels.megapixels, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    {ui.mpUnit}
                  </span>
                </div>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="meta">{ui.singleSheetLabel}</span>
                  <span dir="ltr">
                    {formatNumber(lang, comparison.primaryWeight.sheetGrams, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    {ui.gramsUnit}
                  </span>
                </div>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="meta">{ui.reamLabel}</span>
                  <strong dir="ltr">
                    {formatNumber(lang, comparison.primaryWeight.reamKg, {
                      minimumFractionDigits: 3,
                      maximumFractionDigits: 3,
                    })}{' '}
                    {ui.kgUnit}{' '}
                    <span className="meta">
                      (
                      {formatNumber(lang, comparison.primaryWeight.reamLb, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{' '}
                      {ui.lbUnit})
                    </span>
                  </strong>
                </div>
              </div>

              <div
                className="stack"
                style={{
                  gap: '0.35rem',
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  border: '1px solid rgba(5, 150, 105, 0.35)',
                  background: 'rgba(5, 150, 105, 0.05)',
                }}
              >
                <strong dir="ltr">
                  {comparison.secondary.label} ({ui.legendSecondary})
                </strong>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="meta">{ui.pixelsLabel}</span>
                  <code className="output" dir="ltr">
                    {formatNumber(lang, comparison.secondaryPixels.widthPx)} ×{' '}
                    {formatNumber(lang, comparison.secondaryPixels.heightPx)} {ui.pxUnit}
                  </code>
                </div>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="meta">{ui.megapixelsLabel}</span>
                  <span dir="ltr">
                    {formatNumber(lang, comparison.secondaryPixels.megapixels, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    {ui.mpUnit}
                  </span>
                </div>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="meta">{ui.singleSheetLabel}</span>
                  <span dir="ltr">
                    {formatNumber(lang, comparison.secondaryWeight.sheetGrams, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    {ui.gramsUnit}
                  </span>
                </div>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="meta">{ui.reamLabel}</span>
                  <strong dir="ltr">
                    {formatNumber(lang, comparison.secondaryWeight.reamKg, {
                      minimumFractionDigits: 3,
                      maximumFractionDigits: 3,
                    })}{' '}
                    {ui.kgUnit}{' '}
                    <span className="meta">
                      (
                      {formatNumber(lang, comparison.secondaryWeight.reamLb, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{' '}
                      {ui.lbUnit})
                    </span>
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Comparison Table */}
          <div className="panel stack" style={{ gap: '0.75rem' }}>
            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
            >
              <strong>{ui.compareTableHeading}</strong>
              <Copy text={summaryText} common={common}>
                {ui.copySummary}
              </Copy>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colMetric}</th>
                    <th>{ui.colPrimary}</th>
                    <th>{ui.colSecondary}</th>
                    <th>{ui.colDifference}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.rowWidth}</td>
                    <td dir="ltr">{formatMeasure(lang, comparison.primary.widthMm, unit, ui)}</td>
                    <td dir="ltr">{formatMeasure(lang, comparison.secondary.widthMm, unit, ui)}</td>
                    <td dir="ltr">{formatSignedMeasure(lang, comparison.widthDiffMm, unit, ui)}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowHeight}</td>
                    <td dir="ltr">{formatMeasure(lang, comparison.primary.heightMm, unit, ui)}</td>
                    <td dir="ltr">{formatMeasure(lang, comparison.secondary.heightMm, unit, ui)}</td>
                    <td dir="ltr">{formatSignedMeasure(lang, comparison.heightDiffMm, unit, ui)}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowDiagonal}</td>
                    <td dir="ltr">
                      {formatMeasure(lang, comparison.primary.diagonalMm, unit, ui)}
                    </td>
                    <td dir="ltr">
                      {formatMeasure(lang, comparison.secondary.diagonalMm, unit, ui)}
                    </td>
                    <td dir="ltr">
                      {formatSignedMeasure(lang, comparison.diagonalDiffMm, unit, ui)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowArea}</td>
                    <td dir="ltr">
                      {unit === 'in'
                        ? `${formatNumber(lang, comparison.primary.areaIn2, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${ui.unitIn}²`
                        : `${formatNumber(lang, comparison.primary.areaCm2, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${ui.unitCm}²`}
                    </td>
                    <td dir="ltr">
                      {unit === 'in'
                        ? `${formatNumber(lang, comparison.secondary.areaIn2, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${ui.unitIn}²`
                        : `${formatNumber(lang, comparison.secondary.areaCm2, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${ui.unitCm}²`}
                    </td>
                    <td dir="ltr">
                      {formatNumber(lang, comparison.areaRatio - 1, {
                        style: 'percent',
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                        signDisplay: 'always',
                      })}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowAspect}</td>
                    <td dir="ltr">
                      1 :{' '}
                      {formatNumber(lang, comparison.primary.longToShortRatio, {
                        minimumFractionDigits: 3,
                        maximumFractionDigits: 3,
                      })}
                    </td>
                    <td dir="ltr">
                      1 :{' '}
                      {formatNumber(lang, comparison.secondary.longToShortRatio, {
                        minimumFractionDigits: 3,
                        maximumFractionDigits: 3,
                      })}
                    </td>
                    <td dir="ltr">—</td>
                  </tr>
                  <tr>
                    <td>
                      {ui.rowPixels} ({dpi} {ui.dpiUnit})
                    </td>
                    <td dir="ltr">
                      {formatNumber(lang, comparison.primaryPixels.widthPx)} ×{' '}
                      {formatNumber(lang, comparison.primaryPixels.heightPx)} {ui.pxUnit}
                    </td>
                    <td dir="ltr">
                      {formatNumber(lang, comparison.secondaryPixels.widthPx)} ×{' '}
                      {formatNumber(lang, comparison.secondaryPixels.heightPx)} {ui.pxUnit}
                    </td>
                    <td dir="ltr">
                      {formatNumber(
                        lang,
                        comparison.secondaryPixels.widthPx - comparison.primaryPixels.widthPx,
                        { signDisplay: 'always' },
                      )}{' '}
                      /{' '}
                      {formatNumber(
                        lang,
                        comparison.secondaryPixels.heightPx - comparison.primaryPixels.heightPx,
                        { signDisplay: 'always' },
                      )}{' '}
                      {ui.pxUnit}
                    </td>
                  </tr>
                  <tr>
                    <td>
                      {ui.rowSheetWeight} ({gsm} {ui.gsmUnit})
                    </td>
                    <td dir="ltr">
                      {formatNumber(lang, comparison.primaryWeight.sheetGrams, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{' '}
                      {ui.gramsUnit}
                    </td>
                    <td dir="ltr">
                      {formatNumber(lang, comparison.secondaryWeight.sheetGrams, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{' '}
                      {ui.gramsUnit}
                    </td>
                    <td dir="ltr">
                      {formatNumber(
                        lang,
                        comparison.secondaryWeight.sheetGrams - comparison.primaryWeight.sheetGrams,
                        {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                          signDisplay: 'always',
                        },
                      )}{' '}
                      {ui.gramsUnit}
                    </td>
                  </tr>
                  <tr>
                    <td>
                      {ui.rowReamWeight} ({gsm} {ui.gsmUnit})
                    </td>
                    <td dir="ltr">
                      {formatNumber(lang, comparison.primaryWeight.reamKg, {
                        minimumFractionDigits: 3,
                        maximumFractionDigits: 3,
                      })}{' '}
                      {ui.kgUnit}
                    </td>
                    <td dir="ltr">
                      {formatNumber(lang, comparison.secondaryWeight.reamKg, {
                        minimumFractionDigits: 3,
                        maximumFractionDigits: 3,
                      })}{' '}
                      {ui.kgUnit}
                    </td>
                    <td dir="ltr">
                      {formatNumber(
                        lang,
                        comparison.secondaryWeight.reamKg - comparison.primaryWeight.reamKg,
                        {
                          minimumFractionDigits: 3,
                          maximumFractionDigits: 3,
                          signDisplay: 'always',
                        },
                      )}{' '}
                      {ui.kgUnit}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Reference Table with Series Filter & CSV Export */}
      <div className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <div className="row" style={{ gap: '0.6rem', alignItems: 'baseline', flexWrap: 'wrap' }}>
            <strong>{ui.referenceHeading}</strong>
            <span className="meta">
              {referenceRows.length} {ui.referenceCount}
            </span>
          </div>
          <Download common={common} text={csvText} name={ui.csvFileName} type="text/csv" />
        </div>

        <div className="actions" role="tablist" aria-label={ui.referenceHeading} style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
          <button
            type="button"
            role="tab"
            aria-selected={seriesFilter === 'all'}
            className={seriesFilter === 'all' ? 'btn primary' : 'btn'}
            onClick={() => setSeriesFilter('all')}
          >
            {ui.seriesAll}
          </button>
          {SERIES_ORDER.map((seriesId) => (
            <button
              key={seriesId}
              type="button"
              role="tab"
              aria-selected={seriesFilter === seriesId}
              className={seriesFilter === seriesId ? 'btn primary' : 'btn'}
              onClick={() => setSeriesFilter(seriesId)}
            >
              {seriesLabel(ui, seriesId)}
            </button>
          ))}
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.refColName}</th>
                <th>{ui.refColSeries}</th>
                <th>
                  {ui.refColSelectedUnit} ({unitLabel(ui, unit)})
                </th>
                <th>{ui.refColMm}</th>
                <th>{ui.refColIn}</th>
                <th>{ui.refColRatio}</th>
                <th>
                  {ui.refColPixels} ({dpi})
                </th>
                <th>
                  {ui.refColWeight} ({gsm})
                </th>
                <th>{ui.refColActions}</th>
              </tr>
            </thead>
            <tbody>
              {referenceRows.map((row) => (
                <tr key={row.paper.id}>
                  <td>
                    <strong dir="ltr">{row.paper.label}</strong>
                  </td>
                  <td>{seriesLabel(ui, row.paper.series)}</td>
                  <td dir="ltr">
                    {formatPair(lang, row.paper.widthMm, row.paper.heightMm, unit, ui)}
                  </td>
                  <td dir="ltr">
                    {formatPair(lang, row.paper.widthMm, row.paper.heightMm, 'mm', ui)}
                  </td>
                  <td dir="ltr">
                    {formatPair(lang, row.paper.widthMm, row.paper.heightMm, 'in', ui)}
                  </td>
                  <td dir="ltr">
                    1 :{' '}
                    {formatNumber(lang, row.longToShortRatio, {
                      minimumFractionDigits: 3,
                      maximumFractionDigits: 3,
                    })}
                  </td>
                  <td dir="ltr">
                    {formatNumber(lang, row.pixels.widthPx)} ×{' '}
                    {formatNumber(lang, row.pixels.heightPx)}
                  </td>
                  <td dir="ltr">
                    {formatNumber(lang, row.weight.sheetGrams, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    {ui.gramsUnit} /{' '}
                    {formatNumber(lang, row.weight.reamKg, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    {ui.kgUnit}
                  </td>
                  <td>
                    <div className="actions" style={{ gap: '0.35rem', flexWrap: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.setPrimaryBtn}: ${row.paper.label}`}
                        onClick={() => handleSelectId('primary', row.paper.id)}
                      >
                        {ui.setPrimaryBtn}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.setSecondaryBtn}: ${row.paper.label}`}
                        onClick={() => handleSelectId('secondary', row.paper.id)}
                      >
                        {ui.setSecondaryBtn}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
