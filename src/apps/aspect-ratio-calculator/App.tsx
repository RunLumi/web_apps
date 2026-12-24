import { useId, useMemo, useState } from 'react';
import { IconArrowsExchange, IconLock, IconLockOpen, IconRestore } from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  RATIO_PRESETS,
  analyzeAspectRatio,
  buildResolutionTable,
  compareFit,
  formatScale,
  formatTrimmed,
  getPresetById,
  parseDimension,
  resizedSize,
  scaleFromHeight,
  scaleFromWidth,
  type FitComparison,
  type PresetId,
  type ResolutionRow,
  type ValidationErrorCode,
  type ValidationField,
} from './ratio';

const DEFAULT_WIDTH = '1920';
const DEFAULT_HEIGHT = '1080';
const DEFAULT_TARGET_WIDTH = '1280';
const DEFAULT_TARGET_HEIGHT = '720';
const DEFAULT_FIT_PRESET: PresetId = '4-5';

function errorMessage(
  ui: Record<string, string>,
  code: ValidationErrorCode,
  field?: ValidationField,
): string {
  const prefixMap: Record<ValidationField, string> = {
    width: ui.errWidthPrefix,
    height: ui.errHeightPrefix,
    targetWidth: ui.errTargetWidthPrefix,
    targetHeight: ui.errTargetHeightPrefix,
  };
  const bodyMap: Record<ValidationErrorCode, string> = {
    empty: field === 'targetWidth' || field === 'targetHeight' ? ui.errTargetEmpty : ui.errEmpty,
    invalid_number: ui.errInvalidNumber,
    non_positive: ui.errNonPositive,
    too_small: ui.errTooSmall,
    too_large: ui.errTooLarge,
    too_many_decimals: ui.errTooManyDecimals,
  };
  const prefix = field ? prefixMap[field] + ' ' : '';
  return prefix + bodyMap[code];
}

function resolutionLabel(ui: Record<string, string>, id: ResolutionRow['id']): string {
  switch (id) {
    case '360p':
      return ui.res360p;
    case '480p':
      return ui.res480p;
    case '720p':
      return ui.res720p;
    case '1080p':
      return ui.res1080p;
    case '1440p':
      return ui.res1440p;
    case '4k':
      return ui.res4k;
  }
}

function FitDiagram({
  fit,
  coverLabel,
  containLabel,
}: {
  fit: FitComparison;
  coverLabel: string;
  containLabel: string;
}) {
  const boxW = 112;
  const boxH = 84;

  const targetScale = Math.min(boxW / fit.targetRatio, boxH);
  const tW = targetScale * fit.targetRatio;
  const tH = targetScale;

  const fitScale = Math.min(tW / fit.sourceRatio, tH);
  const containW = fitScale * fit.sourceRatio;
  const containH = fitScale;

  const coverScale = Math.max(tW / fit.sourceRatio, tH);
  const coverW = Math.min(132, coverScale * fit.sourceRatio);
  const coverH = Math.min(96, coverScale);
  const cX = 72 - coverW / 2;
  const cY = 58 - coverH / 2;
  const tX = 72 - tW / 2;
  const tY = 58 - tH / 2;

  const rX = 216 - tW / 2;
  const rY = 58 - tH / 2;
  const iX = 216 - containW / 2;
  const iY = 58 - containH / 2;

  return (
    <div className="panel" style={{ padding: '0.75rem' }}>
      <div className="pair" style={{ gap: '0.75rem', fontSize: '0.82rem', textAlign: 'center' }}>
        <span>{coverLabel}</span>
        <span>{containLabel}</span>
      </div>
      <svg
        viewBox="0 0 288 116"
        aria-hidden="true"
        style={{ width: '100%', maxWidth: '100%', height: 'auto', display: 'block', marginTop: '0.25rem' }}
      >
        <rect
          x={cX}
          y={cY}
          width={coverW}
          height={coverH}
          rx={3}
          fill="rgba(239, 68, 68, 0.2)"
          stroke="rgba(220, 38, 38, 0.65)"
          strokeDasharray="4 2"
          strokeWidth={1.25}
        />
        <rect
          x={tX}
          y={tY}
          width={tW}
          height={tH}
          rx={2}
          fill="rgba(37, 99, 235, 0.22)"
          stroke="var(--blue, #2563eb)"
          strokeWidth={2}
        />

        <rect
          x={rX}
          y={rY}
          width={tW}
          height={tH}
          rx={2}
          fill="rgba(15, 23, 42, 0.28)"
          stroke="var(--blue, #2563eb)"
          strokeWidth={2}
        />
        <rect
          x={iX}
          y={iY}
          width={containW}
          height={containH}
          rx={1.5}
          fill="rgba(37, 99, 235, 0.35)"
          stroke="var(--blue, #2563eb)"
          strokeWidth={1.25}
        />
      </svg>
    </div>
  );
}

export default function App({ ui, common }: AppProps) {
  const [widthInput, setWidthInput] = useState(DEFAULT_WIDTH);
  const [heightInput, setHeightInput] = useState(DEFAULT_HEIGHT);
  const [locked, setLocked] = useState(true);
  const [targetWidthInput, setTargetWidthInput] = useState(DEFAULT_TARGET_WIDTH);
  const [targetHeightInput, setTargetHeightInput] = useState(DEFAULT_TARGET_HEIGHT);
  const [lastAxis, setLastAxis] = useState<'width' | 'height'>('width');
  const [fitPresetId, setFitPresetId] = useState<PresetId>(DEFAULT_FIT_PRESET);

  const parsedWidth = useMemo(() => parseDimension(widthInput, 'width'), [widthInput]);
  const parsedHeight = useMemo(() => parseDimension(heightInput, 'height'), [heightInput]);

  const analysisResult = useMemo(() => {
    if (!parsedWidth.ok) return parsedWidth;
    if (!parsedHeight.ok) return parsedHeight;
    return analyzeAspectRatio(parsedWidth.value, parsedHeight.value);
  }, [parsedWidth, parsedHeight]);

  const activeAnalysis = analysisResult.ok ? analysisResult.value : null;

  const resizeResult = useMemo(() => {
    if (!activeAnalysis || !locked) return null;
    if (lastAxis === 'width') {
      const tw = parseDimension(targetWidthInput, 'targetWidth');
      if (!tw.ok) return tw;
      return scaleFromWidth(activeAnalysis.width, activeAnalysis.height, tw.value);
    }
    const th = parseDimension(targetHeightInput, 'targetHeight');
    if (!th.ok) return th;
    return scaleFromHeight(activeAnalysis.width, activeAnalysis.height, th.value);
  }, [activeAnalysis, locked, lastAxis, targetWidthInput, targetHeightInput]);

  const resolutionTable = useMemo(() => {
    if (!activeAnalysis) return null;
    const res = buildResolutionTable(activeAnalysis.width, activeAnalysis.height);
    return res.ok ? res.value : null;
  }, [activeAnalysis]);

  const fitPreset = getPresetById(fitPresetId) ?? RATIO_PRESETS[0];

  const fitResult = useMemo(() => {
    if (!activeAnalysis) return null;
    const res = compareFit(
      activeAnalysis.width,
      activeAnalysis.height,
      fitPreset.width,
      fitPreset.height,
    );
    return res.ok ? res.value : null;
  }, [activeAnalysis, fitPreset]);

  function applyBaseDimensions(nextW: string, nextH: string) {
    setWidthInput(nextW);
    setHeightInput(nextH);
    const pw = parseDimension(nextW, 'width');
    const ph = parseDimension(nextH, 'height');
    if (locked && pw.ok && ph.ok) {
      if (lastAxis === 'width') {
        const tw = parseDimension(targetWidthInput, 'targetWidth');
        if (tw.ok) {
          const scaled = scaleFromWidth(pw.value, ph.value, tw.value);
          if (scaled.ok) {
            setTargetHeightInput(String(scaled.value.roundedValue));
            return;
          }
        }
      } else {
        const th = parseDimension(targetHeightInput, 'targetHeight');
        if (th.ok) {
          const scaled = scaleFromHeight(pw.value, ph.value, th.value);
          if (scaled.ok) {
            setTargetWidthInput(String(scaled.value.roundedValue));
            return;
          }
        }
      }
      setTargetWidthInput(nextW);
      setTargetHeightInput(nextH);
    }
  }

  function handleWidthChange(value: string) {
    applyBaseDimensions(value, heightInput);
  }

  function handleHeightChange(value: string) {
    applyBaseDimensions(widthInput, value);
  }

  function handleSwap() {
    applyBaseDimensions(heightInput, widthInput);
  }

  function handleTargetWidthChange(value: string) {
    setLastAxis('width');
    setTargetWidthInput(value);
    if (!locked || !activeAnalysis) return;
    const tw = parseDimension(value, 'targetWidth');
    if (tw.ok) {
      const scaled = scaleFromWidth(activeAnalysis.width, activeAnalysis.height, tw.value);
      if (scaled.ok) {
        setTargetHeightInput(String(scaled.value.roundedValue));
      }
    }
  }

  function handleTargetHeightChange(value: string) {
    setLastAxis('height');
    setTargetHeightInput(value);
    if (!locked || !activeAnalysis) return;
    const th = parseDimension(value, 'targetHeight');
    if (th.ok) {
      const scaled = scaleFromHeight(activeAnalysis.width, activeAnalysis.height, th.value);
      if (scaled.ok) {
        setTargetWidthInput(String(scaled.value.roundedValue));
      }
    }
  }

  function handleApplyEven() {
    if (!resizeResult || !resizeResult.ok) return;
    const even = String(resizeResult.value.nearestEvenValue);
    if (resizeResult.value.axis === 'height') {
      setTargetHeightInput(even);
    } else {
      setTargetWidthInput(even);
    }
  }

  function handleApplyResizeAsCurrent() {
    if (!resizeResult || !resizeResult.ok) return;
    const scaled = resizeResult.value;
    const next = resizedSize(scaled, scaled.axis === 'height' ? targetHeightInput : targetWidthInput);
    setWidthInput(String(next.width));
    setHeightInput(String(next.height));
  }

  function handleReset() {
    setWidthInput(DEFAULT_WIDTH);
    setHeightInput(DEFAULT_HEIGHT);
    setLocked(true);
    setTargetWidthInput(DEFAULT_TARGET_WIDTH);
    setTargetHeightInput(DEFAULT_TARGET_HEIGHT);
    setLastAxis('width');
    setFitPresetId(DEFAULT_FIT_PRESET);
  }

  const baseErrorId = useId();
  const resizeErrorId = useId();
  // Only one field is named per message, so only that input is marked invalid.
  const invalidField = !analysisResult.ok
    ? analysisResult.field
    : resizeResult && !resizeResult.ok
      ? resizeResult.field
      : undefined;

  const orientationText = activeAnalysis
    ? activeAnalysis.orientation === 'landscape'
      ? ui.orientationLandscape
      : activeAnalysis.orientation === 'portrait'
        ? ui.orientationPortrait
        : ui.orientationSquare
    : '';

  const previewScale = activeAnalysis
    ? (() => {
        const maxW = 280;
        const maxH = 190;
        const ratio = activeAnalysis.width / activeAnalysis.height;
        if (ratio >= maxW / maxH) {
          return { width: maxW, height: Math.max(24, Math.round(maxW / ratio)) };
        }
        return { width: Math.max(24, Math.round(maxH * ratio)), height: maxH };
      })()
    : { width: 240, height: 135 };

  const activePresetId = activeAnalysis
    ? RATIO_PRESETS.find(
        (p) => p.width === activeAnalysis.width && p.height === activeAnalysis.height,
      )?.id
    : undefined;

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      <div className="split">
        <div className="stack">
          <div className="panel stack">
            <div className="pair">
              <label>
                {ui.widthLabel} ({ui.unitPx})
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={widthInput}
                  aria-invalid={invalidField === 'width'}
                  aria-describedby={invalidField === 'width' ? baseErrorId : undefined}
                  placeholder={ui.widthPlaceholder}
                  onChange={(e) => handleWidthChange(e.target.value)}
                />
              </label>
              <label>
                {ui.heightLabel} ({ui.unitPx})
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={heightInput}
                  aria-invalid={invalidField === 'height'}
                  aria-describedby={invalidField === 'height' ? baseErrorId : undefined}
                  placeholder={ui.heightPlaceholder}
                  onChange={(e) => handleHeightChange(e.target.value)}
                />
              </label>
            </div>

            {!analysisResult.ok && (
              <p id={baseErrorId} role="alert">
                {errorMessage(ui, analysisResult.error, analysisResult.field)}
              </p>
            )}

            <div className="actions">
              <button type="button" className="btn" onClick={handleSwap}>
                <IconArrowsExchange size={18} aria-hidden />
                {ui.swapLabel}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRestore size={18} aria-hidden />
                {common.reset}
              </button>
            </div>

            <div className="stack" style={{ gap: '0.5rem' }}>
              <span className="meta">{ui.presetsHeading}</span>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                {RATIO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={activePresetId === preset.id ? 'btn primary' : 'btn'}
                    onClick={() => applyBaseDimensions(String(preset.width), String(preset.height))}
                  >
                    {ui[preset.labelKey]}
                    <span className="meta" dir="ltr" style={{ opacity: 0.8 }}>
                      {' '}
                      {preset.width}
                      {ui.unitX}
                      {preset.height}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="panel stack">
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong>{ui.resizeHeading}</strong>
              <label className="check">
                <input
                  type="checkbox"
                  checked={locked}
                  onChange={(e) => setLocked(e.target.checked)}
                />
                {locked ? <IconLock size={16} aria-hidden /> : <IconLockOpen size={16} aria-hidden />}
                {ui.lockRatioLabel}
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.targetWidthLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={targetWidthInput}
                  aria-invalid={invalidField === 'targetWidth'}
                  aria-describedby={invalidField === 'targetWidth' ? resizeErrorId : undefined}
                  onChange={(e) => handleTargetWidthChange(e.target.value)}
                />
              </label>
              <label>
                {ui.targetHeightLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={targetHeightInput}
                  aria-invalid={invalidField === 'targetHeight'}
                  aria-describedby={invalidField === 'targetHeight' ? resizeErrorId : undefined}
                  onChange={(e) => handleTargetHeightChange(e.target.value)}
                />
              </label>
            </div>

            {resizeResult && !resizeResult.ok && (
              <p id={resizeErrorId} role="alert">
                {errorMessage(ui, resizeResult.error, resizeResult.field)}
              </p>
            )}

            {resizeResult && resizeResult.ok && (
              <div className="stack" style={{ gap: '0.5rem' }}>
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
                  <span className="meta" dir="ltr">
                    {ui.exactValueLabel}: <strong>{formatTrimmed(resizeResult.value.exactValue, 2)}</strong>{' '}
                    {ui.unitPx}
                  </span>
                  <span className="meta" dir="ltr">
                    {ui.evenValueLabel}: <strong>{resizeResult.value.nearestEvenValue}</strong>{' '}
                    {ui.unitPx}
                  </span>
                  <span className="meta" dir="ltr">
                    {ui.scaleFactorLabel}: <strong>{formatScale(resizeResult.value.scaleFactor)}x</strong>
                  </span>
                </div>

                {resizeResult.value.needsEvenWarning && (
                  <p role="status" className="meta" style={{ color: '#b45309' }}>
                    {resizeResult.value.isFractional ? ui.fractionalWarning : ui.oddWarning}
                  </p>
                )}

                <div className="actions">
                  {resizeResult.value.needsEvenWarning && (
                    <button type="button" className="btn" onClick={handleApplyEven}>
                      {ui.useEvenLabel} ({resizeResult.value.nearestEvenValue} {ui.unitPx})
                    </button>
                  )}
                  <button type="button" className="btn primary" onClick={handleApplyResizeAsCurrent}>
                    {ui.applyResizeLabel}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="stack">
          <div className="panel stack">
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong>{ui.previewHeading}</strong>
              {activeAnalysis && (
                <span className="meta" dir="ltr">
                  {formatTrimmed(activeAnalysis.width, 2)} {ui.unitX} {formatTrimmed(activeAnalysis.height, 2)}{' '}
                  {ui.unitPx}
                </span>
              )}
            </div>

            <div
              style={{
                minHeight: 220,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0.75rem',
                borderRadius: '0.5rem',
                border: '1px dashed var(--line, #cbd5e1)',
              }}
            >
              <div
                style={{
                  width: previewScale.width,
                  maxWidth: '100%',
                  // Height follows the width, so the shape stays true when a narrow screen caps it.
                  aspectRatio: `${previewScale.width} / ${previewScale.height}`,
                  minWidth: 0,
                  minHeight: 0,
                  border: '2px solid var(--blue, #2563eb)',
                  background: 'rgba(37, 99, 235, 0.12)',
                  borderRadius: '0.375rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.2rem',
                  padding: '0.25rem',
                  textAlign: 'center',
                  boxSizing: 'border-box',
                  transition: 'width 160ms ease',
                }}
              >
                <strong dir="ltr" style={{ fontSize: '1.15rem' }}>
                  {activeAnalysis ? activeAnalysis.ratioLabel : '—'}
                </strong>
                <span className="meta" dir="ltr" style={{ fontSize: '0.8rem' }}>
                  {activeAnalysis ? orientationText : ''}
                </span>
              </div>
            </div>

            {activeAnalysis && (
              <div className="pair" style={{ gap: '0.75rem' }}>
                <div className="stat">
                  <span className="meta">{ui.exactRatioLabel}</span>
                  <strong dir="ltr">{activeAnalysis.ratioLabel}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.decimalRatioLabel}</span>
                  <strong dir="ltr">{activeAnalysis.decimalRatioLabel}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.orientationLabel}</span>
                  <strong>{orientationText}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.megapixelsLabel}</span>
                  <strong dir="ltr">
                    {activeAnalysis.megapixels.toFixed(2)} {ui.unitMp}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.paddingBottomLabel}</span>
                  <strong dir="ltr">
                    {formatTrimmed(activeAnalysis.paddingBottomPercent, 2)}
                    {ui.unitPercent}
                  </strong>
                </div>
              </div>
            )}
          </div>

          {activeAnalysis && (
            <div className="panel stack">
              <strong>{ui.cssHeading}</strong>
              <span className="meta">{ui.cssModernLabel}</span>
              <code className="output" dir="ltr">
                {activeAnalysis.cssAspectRatio}
              </code>
              <span className="meta">{ui.cssFallbackLabel}</span>
              <code className="output" dir="ltr">
                {activeAnalysis.cssPaddingBottom}
              </code>
              <div className="actions">
                <Copy common={common} text={activeAnalysis.cssSnippet}>
                  {ui.copyCss}
                </Copy>
                <Copy common={common} text={activeAnalysis.cssFallbackSnippet}>
                  {ui.copyFallback}
                </Copy>
              </div>
            </div>
          )}
        </div>
      </div>

      {activeAnalysis && fitResult && (
        <div className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
            <strong>{ui.fitHeading}</strong>
            <label style={{ minWidth: 'min(100%, 240px)' }}>
              {ui.fitTargetLabel}
              <select
                value={fitPresetId}
                onChange={(e) => setFitPresetId(e.target.value as PresetId)}
              >
                {RATIO_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {ui[preset.labelKey]} ({preset.width}
                    {ui.unitX}
                    {preset.height})
                  </option>
                ))}
              </select>
            </label>
          </div>

          {fitResult.fitMode === 'exact' ? (
            <p className="meta">{ui.fitExactStatus}</p>
          ) : (
            <div className="split">
              <div className="stack" style={{ gap: '0.75rem' }}>
                <div className="stat">
                  <span className="meta">{ui.fitCoverLabel}</span>
                  <strong dir="ltr">
                    {formatTrimmed(fitResult.cropPercent, 2)}
                    {ui.unitPercent}
                  </strong>
                  <span className="meta">
                    {fitResult.croppedAxis === 'sides' ? ui.fitCropSides : ui.fitCropTopBottom}{' '}
                    {ui.presetMetaSep}{' '}
                    <span dir="ltr">
                      {formatTrimmed(fitResult.cropEachSidePercent, 2)}
                      {ui.unitPercent}
                    </span>{' '}
                    {ui.fitEachSide}
                  </span>
                  <span className="meta" dir="ltr">
                    {ui.fitPixelsLabel}: {Math.round(fitResult.coverWidth)} {ui.unitX}{' '}
                    {Math.round(fitResult.coverHeight)} {ui.unitPx}
                  </span>
                </div>

                <div className="stat">
                  <span className="meta">{ui.fitContainLabel}</span>
                  <strong dir="ltr">
                    {formatTrimmed(fitResult.barPercent, 2)}
                    {ui.unitPercent}
                  </strong>
                  <span className="meta">
                    {fitResult.barAxis === 'top-bottom' ? ui.fitBarsTopBottom : ui.fitBarsSides}{' '}
                    {ui.presetMetaSep}{' '}
                    <span dir="ltr">
                      {formatTrimmed(fitResult.barEachSidePercent, 2)}
                      {ui.unitPercent}
                    </span>{' '}
                    {ui.fitEachSide}
                  </span>
                  <span className="meta" dir="ltr">
                    {ui.fitPixelsLabel}: {Math.round(fitResult.containWidth)} {ui.unitX}{' '}
                    {Math.round(fitResult.containHeight)} {ui.unitPx}
                  </span>
                </div>
              </div>

              <FitDiagram
                fit={fitResult}
                coverLabel={ui.fitPreviewCover}
                containLabel={ui.fitPreviewBars}
              />
            </div>
          )}
        </div>
      )}

      {resolutionTable && (
        <div className="panel stack">
          <strong>{ui.tableHeading}</strong>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colStandard}</th>
                  <th>{ui.colDimensions}</th>
                  <th>{ui.colEven}</th>
                  <th>{ui.colMegapixels}</th>
                  <th>{ui.colNote}</th>
                </tr>
              </thead>
              <tbody>
                {resolutionTable.map((row) => (
                  <tr key={row.id}>
                    <td>{resolutionLabel(ui, row.id)}</td>
                    <td dir="ltr">
                      {formatTrimmed(row.widthExact, 2)} {ui.unitX} {row.height}
                    </td>
                    <td dir="ltr">
                      {row.widthEven} {ui.unitX} {row.height}
                    </td>
                    <td dir="ltr">{row.megapixels.toFixed(2)}</td>
                    <td>
                      {row.isFractional
                        ? ui.noteFractional
                        : row.isOdd
                          ? ui.noteOdd
                          : ui.noteExact}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
