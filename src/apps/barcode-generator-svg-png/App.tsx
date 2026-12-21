import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconContrast,
  IconDownload,
  IconEye,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_RENDER_OPTIONS,
  DEFAULT_SCALE_OPTIONS,
  MAX_BAR_HEIGHT,
  MAX_BATCH_LINES,
  MAX_CODE128_LENGTH,
  MAX_CODE39_LENGTH,
  MAX_FONT_SIZE,
  MAX_MODULE_WIDTH,
  MAX_QUIET_ZONE,
  MIN_BAR_HEIGHT,
  MIN_FONT_SIZE,
  MIN_MODULE_WIDTH,
  MIN_QUIET_ZONE,
  SYMBOLOGY_SAMPLES,
  analyzeContrast,
  buildBarcodeSvg,
  buildBatchSvgSheet,
  computeBarcodeLayout,
  encodeBarcode,
  normalizeHexColor,
  parseBatchInput,
  type BarcodeErrorCode,
  type BarcodeRenderOptions,
  type BarcodeSymbology,
  type EncodedBarcode,
} from './barcode';

type AppMode = 'single' | 'batch';

const SYMBOLOGY_ORDER: readonly BarcodeSymbology[] = [
  'code128',
  'ean13',
  'ean8',
  'upca',
  'isbn13',
  'code39',
  'itf14',
];

const BATCH_SAMPLES: Record<BarcodeSymbology, string> = {
  code128: ['RUNLUMI-2026', 'SKU-00014582', 'LOT-88421000'].join('\n'),
  ean13: ['4006381333931', '5901234123457', '978030640615'].join('\n'),
  ean8: ['96385074', '55123457', '7351353'].join('\n'),
  upca: ['036000291452', '012345678905', '04210000526'].join('\n'),
  isbn13: ['978-0-306-40615-7', '978-1-56619-909-4', '979-10-90636-07-1'].join('\n'),
  code39: ['CODE-39/OK', 'ITEM-104', 'WH/A-09'].join('\n'),
  itf14: ['10012345678902', '00012345678905', '3001234567890'].join('\n'),
};

function fillTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key)
      ? String(values[key])
      : '',
  );
}

function sanitizeFilenamePart(value: string): string {
  const cleaned = value.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned.slice(0, 32) || 'code';
}

function getSymbologyLabel(
  sym: BarcodeSymbology,
  ui: Record<string, string>,
): string {
  switch (sym) {
    case 'code128':
      return ui.symCode128;
    case 'ean13':
      return ui.symEan13;
    case 'ean8':
      return ui.symEan8;
    case 'upca':
      return ui.symUpca;
    case 'isbn13':
      return ui.symIsbn13;
    case 'code39':
      return ui.symCode39;
    case 'itf14':
      return ui.symItf14;
  }
}

function getSymbologyDesc(
  sym: BarcodeSymbology,
  ui: Record<string, string>,
): string {
  switch (sym) {
    case 'code128':
      return ui.symDescCode128;
    case 'ean13':
      return ui.symDescEan13;
    case 'ean8':
      return ui.symDescEan8;
    case 'upca':
      return ui.symDescUpca;
    case 'isbn13':
      return ui.symDescIsbn13;
    case 'code39':
      return ui.symDescCode39;
    case 'itf14':
      return ui.symDescItf14;
  }
}

function getErrorMessage(
  code: BarcodeErrorCode,
  ui: Record<string, string>,
  lang: AppProps['lang'],
  extra?: { expected?: string; actual?: string; invalidChar?: string },
): string {
  switch (code) {
    case 'empty-input':
      return ui.errorEmptyInput;
    case 'invalid-symbology':
      return ui.errorInvalidSymbology;
    case 'code128-invalid-char':
      return fillTemplate(ui.errorCode128Char, {
        char: extra?.invalidChar ?? '',
      });
    case 'code128-too-long':
      return fillTemplate(ui.errorCode128TooLong, {
        max: formatNumber(lang, MAX_CODE128_LENGTH),
      });
    case 'ean13-length':
      return ui.errorEan13Length;
    case 'ean13-non-digit':
      return ui.errorEan13NonDigit;
    case 'ean13-check-digit':
      return fillTemplate(ui.errorEan13Check, {
        actual: extra?.actual ?? '',
        expected: extra?.expected ?? '',
      });
    case 'ean8-length':
      return ui.errorEan8Length;
    case 'ean8-non-digit':
      return ui.errorEan8NonDigit;
    case 'ean8-check-digit':
      return fillTemplate(ui.errorEan8Check, {
        actual: extra?.actual ?? '',
        expected: extra?.expected ?? '',
      });
    case 'upca-length':
      return ui.errorUpcaLength;
    case 'upca-non-digit':
      return ui.errorUpcaNonDigit;
    case 'upca-check-digit':
      return fillTemplate(ui.errorUpcaCheck, {
        actual: extra?.actual ?? '',
        expected: extra?.expected ?? '',
      });
    case 'isbn13-format':
      return ui.errorIsbn13Format;
    case 'isbn13-prefix':
      return ui.errorIsbn13Prefix;
    case 'isbn13-check-digit':
      return fillTemplate(ui.errorIsbn13Check, {
        actual: extra?.actual ?? '',
        expected: extra?.expected ?? '',
      });
    case 'code39-invalid-char':
      return fillTemplate(ui.errorCode39Char, {
        char: extra?.invalidChar ?? '',
      });
    case 'code39-too-long':
      return fillTemplate(ui.errorCode39TooLong, {
        max: formatNumber(lang, MAX_CODE39_LENGTH),
      });
    case 'itf14-length':
      return ui.errorItf14Length;
    case 'itf14-non-digit':
      return ui.errorItf14NonDigit;
    case 'itf14-check-digit':
      return fillTemplate(ui.errorItf14Check, {
        actual: extra?.actual ?? '',
        expected: extra?.expected ?? '',
      });
    case 'batch-empty':
      return ui.errorBatchEmpty;
    case 'batch-too-many':
      return fillTemplate(ui.errorBatchTooMany, {
        max: formatNumber(lang, MAX_BATCH_LINES),
      });
  }
}

function BarcodePreviewSvg({
  encoded,
  options,
  ariaLabel,
}: {
  encoded: EncodedBarcode;
  options: BarcodeRenderOptions;
  ariaLabel: string;
}) {
  const layout = useMemo(
    () => computeBarcodeLayout(encoded, options),
    [encoded, options],
  );
  const fg = normalizeHexColor(options.foreground) ?? '#111827';
  const bg = normalizeHexColor(options.background) ?? '#FFFFFF';

  const checkerStyle = options.transparentBg
    ? {
        backgroundImage:
          'linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)',
        backgroundSize: '16px 16px',
        backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
        backgroundColor: '#f9fafb',
      }
    : { backgroundColor: bg };

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '0.75rem',
        borderRadius: '0.5rem',
        border: '1px solid var(--border, rgba(128,128,128,0.28))',
        overflowX: 'auto',
        maxWidth: '100%',
        ...checkerStyle,
      }}
    >
      <svg
        role="img"
        aria-label={ariaLabel}
        width={layout.width}
        height={layout.height}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        shapeRendering="crispEdges"
        style={{
          maxWidth: '100%',
          height: 'auto',
          display: 'block',
        }}
      >
        {!options.transparentBg && (
          <rect width={layout.width} height={layout.height} fill={bg} />
        )}

        {options.showQuietGuide && layout.quietPx > 0 && (
          <>
            <rect
              x={layout.dataX - layout.quietPx}
              y={layout.dataY}
              width={layout.quietPx}
              height={layout.barHeight}
              fill="rgba(59, 130, 246, 0.14)"
              stroke="#3b82f6"
              strokeWidth={1}
              strokeDasharray="3 2"
            />
            <rect
              x={layout.dataX + layout.dataWidth}
              y={layout.dataY}
              width={layout.quietPx}
              height={layout.barHeight}
              fill="rgba(59, 130, 246, 0.14)"
              stroke="#3b82f6"
              strokeWidth={1}
              strokeDasharray="3 2"
            />
          </>
        )}

        {layout.bearerRects.map((rect, idx) => (
          <rect
            key={`bearer-${idx}`}
            x={rect.x}
            y={rect.y}
            width={rect.width}
            height={rect.height}
            fill={fg}
          />
        ))}

        {layout.bars.map((bar, idx) => (
          <rect
            key={`bar-${idx}`}
            x={bar.x}
            y={bar.y}
            width={bar.width}
            height={bar.height}
            fill={fg}
          />
        ))}

        {layout.texts.map((t, idx) => (
          <text
            key={`txt-${idx}`}
            x={t.x}
            y={t.y}
            fill={fg}
            fontFamily="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
            fontSize={t.fontSize}
            textAnchor={t.anchor}
            fontWeight="600"
          >
            {t.text}
          </text>
        ))}
      </svg>
    </div>
  );
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<AppMode>('single');
  const [symbology, setSymbology] = useState<BarcodeSymbology>('ean13');
  const [inputValue, setInputValue] = useState<string>(SYMBOLOGY_SAMPLES.ean13);
  const [batchText, setBatchText] = useState<string>(BATCH_SAMPLES.ean13);
  const [code39Mod43, setCode39Mod43] = useState<boolean>(false);

  const [moduleWidth, setModuleWidth] = useState<number>(
    DEFAULT_RENDER_OPTIONS.moduleWidth,
  );
  const [barHeight, setBarHeight] = useState<number>(
    DEFAULT_RENDER_OPTIONS.barHeight,
  );
  const [quietZone, setQuietZone] = useState<number>(
    DEFAULT_RENDER_OPTIONS.quietZone,
  );
  const [fontSize, setFontSize] = useState<number>(
    DEFAULT_RENDER_OPTIONS.fontSize,
  );
  const [foreground, setForeground] = useState<string>(
    DEFAULT_RENDER_OPTIONS.foreground,
  );
  const [background, setBackground] = useState<string>(
    DEFAULT_RENDER_OPTIONS.background,
  );
  const [transparentBg, setTransparentBg] = useState<boolean>(false);
  const [showText, setShowText] = useState<boolean>(true);
  const [showQuietGuide, setShowQuietGuide] = useState<boolean>(false);
  const [bearerBar, setBearerBar] = useState<boolean>(true);
  const [scale, setScale] = useState<number>(2);
  const [pngError, setPngError] = useState<boolean>(false);

  const renderOptions: BarcodeRenderOptions = useMemo(
    () => ({
      moduleWidth,
      barHeight,
      quietZone,
      foreground,
      background,
      transparentBg,
      showText,
      fontSize,
      scale,
      showQuietGuide,
      bearerBar,
    }),
    [
      moduleWidth,
      barHeight,
      quietZone,
      foreground,
      background,
      transparentBg,
      showText,
      fontSize,
      scale,
      showQuietGuide,
      bearerBar,
    ],
  );

  const contrast = useMemo(
    () => analyzeContrast(foreground, background),
    [foreground, background],
  );

  const encoded = useMemo(
    () => encodeBarcode(symbology, inputValue, { code39Mod43 }),
    [symbology, inputValue, code39Mod43],
  );

  const singleLayout = useMemo(
    () => (encoded.ok ? computeBarcodeLayout(encoded, renderOptions) : null),
    [encoded, renderOptions],
  );

  const singleSvg = useMemo(
    () => (encoded.ok ? buildBarcodeSvg(encoded, renderOptions) : ''),
    [encoded, renderOptions],
  );

  const batchResult = useMemo(
    () => parseBatchInput(symbology, batchText, { code39Mod43 }),
    [symbology, batchText, code39Mod43],
  );

  const validBatchItems = useMemo(() => {
    if (!batchResult.ok) return [];
    return batchResult.rows
      .filter((r): r is { lineNumber: number; input: string; result: EncodedBarcode } => r.result.ok)
      .map((r) => r.result);
  }, [batchResult]);

  const batchSvg = useMemo(
    () => buildBatchSvgSheet(validBatchItems, renderOptions),
    [validBatchItems, renderOptions],
  );

  const handleSymbologyChange = (next: BarcodeSymbology) => {
    setSymbology(next);
    setInputValue(SYMBOLOGY_SAMPLES[next]);
    setBatchText(BATCH_SAMPLES[next]);
    setPngError(false);
  };

  const handleDownloadSvg = () => {
    if (!encoded.ok || !singleSvg) return;
    const filename = fillTemplate(ui.svgFilename, {
      symbology: encoded.symbology,
      value: sanitizeFilenamePart(encoded.value),
    });
    triggerBlobDownload(
      new Blob([singleSvg], { type: 'image/svg+xml;charset=utf-8' }),
      filename,
    );
  };

  const handleDownloadPng = () => {
    if (!encoded.ok || !singleLayout || !singleSvg) return;
    setPngError(false);
    const outW = singleLayout.width * scale;
    const outH = singleLayout.height * scale;
    const svgBlob = new Blob([singleSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setPngError(true);
          URL.revokeObjectURL(url);
          return;
        }
        ctx.imageSmoothingEnabled = false;
        if (!transparentBg) {
          ctx.fillStyle = normalizeHexColor(background) ?? '#FFFFFF';
          ctx.fillRect(0, 0, outW, outH);
        }
        ctx.drawImage(img, 0, 0, outW, outH);
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(url);
          if (!blob) {
            setPngError(true);
            return;
          }
          const filename = fillTemplate(ui.pngFilename, {
            symbology: encoded.symbology,
            value: sanitizeFilenamePart(encoded.value),
          });
          triggerBlobDownload(blob, filename);
        }, 'image/png');
      } catch {
        URL.revokeObjectURL(url);
        setPngError(true);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setPngError(true);
    };
    img.src = url;
  };

  const handleDownloadBatchSvg = () => {
    if (!batchSvg) return;
    const filename = fillTemplate(ui.batchSvgFilename, { symbology });
    triggerBlobDownload(
      new Blob([batchSvg], { type: 'image/svg+xml;charset=utf-8' }),
      filename,
    );
  };

  const infoCopyText = useMemo(() => {
    if (!encoded.ok) return '';
    const symLabel = getSymbologyLabel(encoded.symbology, ui);
    if (encoded.symbology === 'code128') {
      return fillTemplate(ui.infoTemplateC128, {
        symbology: symLabel,
        value: encoded.value,
        checksum: formatNumber(lang, encoded.checksumValue ?? 0),
        symbols: formatNumber(lang, encoded.code128Symbols?.length ?? 0),
        modules: formatNumber(lang, encoded.totalModules),
      });
    }
    if (encoded.symbology === 'isbn13') {
      return fillTemplate(ui.infoTemplateIsbn, {
        symbology: symLabel,
        value: encoded.value,
        display: encoded.displayValue,
        check: encoded.checkDigit ?? ui.checkNone,
        isbn10: encoded.isbn10 ?? ui.metaIsbn10None,
        modules: formatNumber(lang, encoded.totalModules),
      });
    }
    return fillTemplate(ui.infoTemplate, {
      symbology: symLabel,
      value: encoded.value,
      display: encoded.displayValue,
      check: encoded.checkDigit ?? ui.checkNone,
      modules: formatNumber(lang, encoded.totalModules),
    });
  }, [encoded, lang, ui]);

  const contrastMessage = useMemo(() => {
    switch (contrast.status) {
      case 'pass':
        return ui.contrastPass;
      case 'borderline':
        return ui.contrastBorderline;
      case 'low':
        return ui.contrastLow;
      case 'inverted':
        return ui.contrastInverted;
    }
  }, [contrast.status, ui]);

  const showQuietWarning =
    encoded.ok &&
    (quietZone < encoded.recommendedQuietLeft ||
      quietZone < encoded.recommendedQuietRight);

  const clampedPcs = Math.max(-1, Math.min(1, contrast.pcs));

  return (
    <div className="stack">
      <p className="meta" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
        <IconInfoCircle size={16} aria-hidden />
        <span>{ui.privacyNote}</span>
      </p>

      <div className="split">
        {/* Controls panel */}
        <div className="panel stack" style={{ minWidth: 0 }}>
          {/* Mode switch */}
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <span style={{ fontWeight: 600 }}>{ui.modeLabel}</span>
            <div className="actions" role="tablist" aria-label={ui.modeLabel} style={{ gap: '0.35rem' }}>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'single'}
                className={mode === 'single' ? 'btn primary' : 'btn'}
                onClick={() => setMode('single')}
              >
                <IconEye size={16} aria-hidden />
                {ui.modeSingle}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'batch'}
                className={mode === 'batch' ? 'btn primary' : 'btn'}
                onClick={() => setMode('batch')}
              >
                <IconTable size={16} aria-hidden />
                {ui.modeBatch}
              </button>
            </div>
          </div>

          {/* Symbology selector */}
          <div className="stack" style={{ gap: '0.35rem' }}>
            <label htmlFor="bc-symbology">{ui.symbologyLabel}</label>
            <select
              id="bc-symbology"
              value={symbology}
              onChange={(e) => handleSymbologyChange(e.target.value as BarcodeSymbology)}
            >
              {SYMBOLOGY_ORDER.map((sym) => (
                <option key={sym} value={sym}>
                  {getSymbologyLabel(sym, ui)}
                </option>
              ))}
            </select>
            <span className="meta">{getSymbologyDesc(symbology, ui)}</span>
          </div>

          {/* Single / Batch data input */}
          {mode === 'single' ? (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                <label htmlFor="bc-value">{ui.valueLabel}</label>
                <div className="actions" style={{ gap: '0.4rem' }}>
                  <button
                    type="button"
                    className="plain"
                    onClick={() => setInputValue(SYMBOLOGY_SAMPLES[symbology])}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  >
                    <IconSparkles size={14} aria-hidden />
                    {ui.loadSample}
                  </button>
                  <button
                    type="button"
                    className="plain"
                    disabled={!inputValue}
                    onClick={() => setInputValue('')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  >
                    <IconTrash size={14} aria-hidden />
                    {ui.clearValue}
                  </button>
                </div>
              </div>
              <input
                id="bc-value"
                type="text"
                dir="ltr"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={ui.valuePlaceholder}
                value={inputValue}
                onChange={(e) => {
                  setInputValue(e.target.value);
                  setPngError(false);
                }}
              />
            </div>
          ) : (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                <label htmlFor="bc-batch">
                  {fillTemplate(ui.batchLabel, { max: formatNumber(lang, MAX_BATCH_LINES) })}
                </label>
                <div className="actions" style={{ gap: '0.4rem' }}>
                  <button
                    type="button"
                    className="plain"
                    onClick={() => setBatchText(BATCH_SAMPLES[symbology])}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  >
                    <IconSparkles size={14} aria-hidden />
                    {ui.batchLoadSamples}
                  </button>
                  <button
                    type="button"
                    className="plain"
                    disabled={!batchText}
                    onClick={() => setBatchText('')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  >
                    <IconTrash size={14} aria-hidden />
                    {ui.clearValue}
                  </button>
                </div>
              </div>
              <textarea
                id="bc-batch"
                dir="ltr"
                rows={5}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={ui.batchPlaceholder}
                value={batchText}
                onChange={(e) => setBatchText(e.target.value)}
              />
            </div>
          )}

          {/* Symbology-specific options */}
          {symbology === 'code39' && (
            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={code39Mod43}
                onChange={(e) => setCode39Mod43(e.target.checked)}
              />
              <span>{ui.code39Mod43Label}</span>
            </label>
          )}

          {symbology === 'itf14' && (
            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={bearerBar}
                onChange={(e) => setBearerBar(e.target.checked)}
              />
              <span>{ui.bearerBarLabel}</span>
            </label>
          )}

          {/* Print geometry controls */}
          <div className="stack" style={{ gap: '0.6rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border, rgba(128,128,128,0.22))' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
              <IconAdjustments size={18} aria-hidden />
              {ui.geometryHeading}
            </h2>

            <Range
              label={ui.moduleWidthLabel}
              value={moduleWidth}
              min={MIN_MODULE_WIDTH}
              max={MAX_MODULE_WIDTH}
              step={1}
              unit={` ${ui.pxUnit}`}
              onChange={setModuleWidth}
            />

            <Range
              label={ui.barHeightLabel}
              value={barHeight}
              min={MIN_BAR_HEIGHT}
              max={MAX_BAR_HEIGHT}
              step={2}
              unit={` ${ui.pxUnit}`}
              onChange={setBarHeight}
            />

            <Range
              label={ui.quietZoneLabel}
              value={quietZone}
              min={MIN_QUIET_ZONE}
              max={MAX_QUIET_ZONE}
              step={1}
              unit={` ${ui.modulesUnit}`}
              onChange={setQuietZone}
            />

            <div className="pair">
              <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                <label htmlFor="bc-fg">{ui.fgColorLabel}</label>
                <div className="row" style={{ gap: '0.4rem' }}>
                  <input
                    id="bc-fg"
                    type="color"
                    value={normalizeHexColor(foreground) ?? '#111827'}
                    onChange={(e) => setForeground(e.target.value.toUpperCase())}
                    style={{ width: '2.5rem', height: '2.25rem', padding: '0.15rem' }}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    aria-label={ui.fgColorLabel}
                    value={foreground}
                    onChange={(e) => setForeground(e.target.value)}
                    style={{ minWidth: 0, flex: 1 }}
                  />
                </div>
              </div>

              <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                <label htmlFor="bc-bg">{ui.bgColorLabel}</label>
                <div className="row" style={{ gap: '0.4rem' }}>
                  <input
                    id="bc-bg"
                    type="color"
                    disabled={transparentBg}
                    value={normalizeHexColor(background) ?? '#FFFFFF'}
                    onChange={(e) => setBackground(e.target.value.toUpperCase())}
                    style={{ width: '2.5rem', height: '2.25rem', padding: '0.15rem' }}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    aria-label={ui.bgColorLabel}
                    disabled={transparentBg}
                    value={background}
                    onChange={(e) => setBackground(e.target.value)}
                    style={{ minWidth: 0, flex: 1 }}
                  />
                </div>
              </div>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span
                className="meta"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <IconContrast size={15} aria-hidden />
                {ui.contrastLabel}:{' '}
                <strong dir="ltr">
                  {formatNumber(lang, contrast.ratio, { maximumFractionDigits: 1 })}:1
                </strong>{' '}
                ({ui.pcsLabel}:{' '}
                <strong dir="ltr">{formatPercent(lang, clampedPcs)}</strong>)
              </span>
              <button
                type="button"
                className="plain"
                onClick={() => {
                  setForeground(DEFAULT_RENDER_OPTIONS.foreground);
                  setBackground(DEFAULT_RENDER_OPTIONS.background);
                }}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
              >
                <IconRefresh size={14} aria-hidden />
                {ui.swapColors}
              </button>
            </div>

            {contrast.status !== 'pass' ? (
              <p
                role="alert"
                style={{
                  margin: 0,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.4rem',
                  fontSize: '0.9rem',
                }}
              >
                <IconAlertTriangle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                <span>{contrastMessage}</span>
              </p>
            ) : (
              <p
                className="meta"
                style={{
                  margin: 0,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <IconCheck size={15} aria-hidden />
                <span>{contrastMessage}</span>
              </p>
            )}

            <div className="pair">
              <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={showText}
                  onChange={(e) => setShowText(e.target.checked)}
                />
                <span>{ui.showTextLabel}</span>
              </label>

              <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={transparentBg}
                  onChange={(e) => setTransparentBg(e.target.checked)}
                />
                <span>{ui.transparentPngLabel}</span>
              </label>
            </div>

            {showText && (
              <Range
                label={ui.fontSizeLabel}
                value={fontSize}
                min={MIN_FONT_SIZE}
                max={MAX_FONT_SIZE}
                step={1}
                unit={` ${ui.pxUnit}`}
                onChange={setFontSize}
              />
            )}

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={showQuietGuide}
                  onChange={(e) => setShowQuietGuide(e.target.checked)}
                />
                <span>{ui.quietGuideLabel}</span>
              </label>

              <label className="row" style={{ gap: '0.45rem' }}>
                <span>{ui.scaleLabel}</span>
                <select
                  value={scale}
                  onChange={(e) => setScale(Number(e.target.value))}
                  aria-label={ui.scaleLabel}
                >
                  {DEFAULT_SCALE_OPTIONS.map((s) => (
                    <option key={s} value={s} dir="ltr">
                      {s}×
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </div>

        {/* Preview & Output panel */}
        <div className="panel stack" aria-live="polite" style={{ minWidth: 0 }}>
          {mode === 'single' ? (
            <>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h2 style={{ margin: 0 }}>{ui.previewHeading}</h2>
                {encoded.ok && (
                  <span className="meta">{getSymbologyLabel(encoded.symbology, ui)}</span>
                )}
              </div>

              {!encoded.ok ? (
                <p role="alert" style={{ margin: 0 }}>
                  {getErrorMessage(encoded.code, ui, lang, {
                    expected: encoded.expectedCheckDigit,
                    actual: encoded.actualCheckDigit,
                    invalidChar: encoded.invalidChar,
                  })}
                </p>
              ) : (
                <>
                  <BarcodePreviewSvg
                    encoded={encoded}
                    options={renderOptions}
                    ariaLabel={fillTemplate(ui.previewAriaLabel, {
                      symbology: getSymbologyLabel(encoded.symbology, ui),
                      value: encoded.displayValue,
                    })}
                  />

                  {showQuietWarning && (
                    <p
                      role="alert"
                      style={{
                        margin: 0,
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.4rem',
                        fontSize: '0.9rem',
                      }}
                    >
                      <IconAlertTriangle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                      <span>
                        {fillTemplate(ui.quietWarning, {
                          current: formatNumber(lang, quietZone),
                          symbology: getSymbologyLabel(encoded.symbology, ui),
                          min: formatNumber(lang, encoded.recommendedQuietLeft),
                          right: formatNumber(lang, encoded.recommendedQuietRight),
                        })}
                      </span>
                    </p>
                  )}

                  {transparentBg && (
                    <p className="meta" style={{ margin: 0 }}>
                      {ui.transparentNote}
                    </p>
                  )}

                  {pngError && (
                    <p role="alert" style={{ margin: 0 }}>
                      {ui.pngError}
                    </p>
                  )}

                  <div className="pair">
                    <div className="stat">
                      <span className="meta">{ui.metaNormalized}</span>
                      <strong dir="ltr" style={{ wordBreak: 'break-all' }}>
                        {encoded.displayValue}
                      </strong>
                    </div>

                    {encoded.symbology === 'code128' ? (
                      <div className="stat">
                        <span className="meta">{ui.metaChecksum}</span>
                        <strong dir="ltr">
                          {formatNumber(lang, encoded.checksumValue ?? 0)}
                        </strong>
                      </div>
                    ) : (
                      <div className="stat">
                        <span className="meta">
                          {ui.metaCheckDigit} (
                          {encoded.checkDigitComputed
                            ? ui.metaCheckComputed
                            : ui.metaCheckVerified}
                          )
                        </span>
                        <strong dir="ltr">
                          {encoded.checkDigit ?? ui.checkNone}
                        </strong>
                      </div>
                    )}
                  </div>

                  <div className="pair">
                    <div className="stat">
                      <span className="meta">{ui.metaModules}</span>
                      <strong dir="ltr">
                        {formatNumber(lang, encoded.totalModules)} {ui.modulesUnit}
                      </strong>
                    </div>

                    <div className="stat">
                      <span className="meta">{ui.metaDimensions}</span>
                      <strong dir="ltr">
                        {singleLayout
                          ? `${formatNumber(lang, singleLayout.width * scale)} × ${formatNumber(lang, singleLayout.height * scale)} ${ui.pxUnit}`
                          : ''}
                      </strong>
                    </div>
                  </div>

                  {encoded.symbology === 'isbn13' && (
                    <div className="stat">
                      <span className="meta">{ui.metaIsbn10}</span>
                      <strong dir="ltr">
                        {encoded.isbn10 ?? ui.metaIsbn10None}
                      </strong>
                    </div>
                  )}

                  {encoded.symbology === 'code128' && encoded.code128Symbols && (
                    <div className="stat">
                      <span className="meta">{ui.metaSymbols}</span>
                      <strong dir="ltr">
                        {formatNumber(lang, encoded.code128Symbols.length)}
                      </strong>
                    </div>
                  )}

                  <div className="actions" style={{ flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn primary"
                      onClick={handleDownloadSvg}
                    >
                      <IconDownload size={18} aria-hidden />
                      {ui.downloadSvg}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={handleDownloadPng}
                    >
                      <IconDownload size={18} aria-hidden />
                      {ui.downloadPng} ({scale}×)
                    </button>
                    <Copy text={singleSvg} common={common}>
                      {ui.copySvg}
                    </Copy>
                    <Copy text={infoCopyText} common={common}>
                      {ui.copyInfo}
                    </Copy>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h2 style={{ margin: 0 }}>{ui.batchPreviewHeading}</h2>
                {batchResult.ok && (
                  <span className="meta">
                    {fillTemplate(ui.batchSummary, {
                      valid: formatNumber(lang, batchResult.validCount),
                      invalid: formatNumber(lang, batchResult.errorCount),
                    })}
                  </span>
                )}
              </div>

              {!batchResult.ok ? (
                <p role="alert" style={{ margin: 0 }}>
                  {getErrorMessage(batchResult.code, ui, lang)}
                </p>
              ) : (
                <>
                  <div className="actions" style={{ flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn primary"
                      disabled={validBatchItems.length === 0}
                      onClick={handleDownloadBatchSvg}
                    >
                      <IconDownload size={18} aria-hidden />
                      {ui.batchDownloadSheet}
                    </button>
                    <Copy text={batchSvg} common={common}>
                      {ui.batchCopySheet}
                    </Copy>
                  </div>

                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.batchRowCol}</th>
                          <th>{ui.batchInputCol}</th>
                          <th>{ui.batchEncodedCol}</th>
                          <th>{ui.batchCheckCol}</th>
                          <th>{ui.batchStatusCol}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {batchResult.rows.map((row) => (
                          <tr key={`${row.lineNumber}-${row.input}`}>
                            <td dir="ltr">{formatNumber(lang, row.lineNumber)}</td>
                            <td dir="ltr">
                              <code className="output" dir="ltr">
                                {row.input}
                              </code>
                            </td>
                            <td dir="ltr">
                              {row.result.ok ? row.result.displayValue : '—'}
                            </td>
                            <td dir="ltr">
                              {row.result.ok
                                ? row.result.symbology === 'code128'
                                  ? formatNumber(lang, row.result.checksumValue ?? 0)
                                  : row.result.checkDigit ?? '—'
                                : '—'}
                            </td>
                            <td>
                              {row.result.ok ? (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                                  <IconCheck size={14} aria-hidden />
                                  {ui.batchStatusOk}
                                </span>
                              ) : (
                                <span role="alert">
                                  {getErrorMessage(row.result.code, ui, lang, {
                                    expected: row.result.expectedCheckDigit,
                                    actual: row.result.actualCheckDigit,
                                    invalidChar: row.result.invalidChar,
                                  })}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {validBatchItems.length > 0 && (
                    <div className="stack" style={{ gap: '0.5rem' }}>
                      <span className="meta">
                        {fillTemplate(ui.batchPreviewCaption, {
                          shown: formatNumber(lang, Math.min(4, validBatchItems.length)),
                          total: formatNumber(lang, validBatchItems.length),
                        })}
                      </span>
                      {validBatchItems.slice(0, 4).map((item, idx) => (
                        <BarcodePreviewSvg
                          key={`${item.value}-${idx}`}
                          encoded={item}
                          options={{ ...renderOptions, barHeight: Math.min(barHeight, 64) }}
                          ariaLabel={fillTemplate(ui.previewAriaLabel, {
                            symbology: getSymbologyLabel(item.symbology, ui),
                            value: item.displayValue,
                          })}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
