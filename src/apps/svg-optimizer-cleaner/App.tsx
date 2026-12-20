import { useMemo, useRef, useState, type CSSProperties, type ChangeEvent, type DragEvent } from 'react';
import {
  IconFileCode,
  IconRestore,
  IconShieldCheck,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_OPTIONS,
  MAX_SVG_BYTES,
  PRECISION_MAX,
  PRECISION_MIN,
  SAMPLE_BLOATED_SVG,
  SAMPLE_SECURITY_SVG,
  optimizeSvg,
  type ExportFormat,
  type OptimizationCounts,
  type OptimizeErrorCode,
  type OptimizeOptions,
} from './svgoLite';

type BackdropMode = 'checker' | 'light' | 'dark';

type BoolOptionKey = Exclude<keyof OptimizeOptions, 'precision'>;

const ERROR_UI_KEYS: Record<OptimizeErrorCode, string> = {
  EMPTY_INPUT: 'errEmptyInput',
  TOO_LARGE: 'errTooLarge',
  NOT_SVG: 'errNotSvg',
  UNCLOSED_SVG: 'errUnclosedSvg',
  INVALID_PRECISION: 'errInvalidPrecision',
};

const PASS_TOGGLES: readonly { key: BoolOptionKey; labelKey: string }[] = [
  { key: 'sanitizeSecurity', labelKey: 'passSanitizeSecurity' },
  { key: 'removeXmlDeclAndDoctype', labelKey: 'passRemoveXml' },
  { key: 'stripComments', labelKey: 'passStripComments' },
  { key: 'stripMetadata', labelKey: 'passStripMetadata' },
  { key: 'removeEditorNamespaces', labelKey: 'passRemoveEditorNs' },
  { key: 'collapseEmptyGroups', labelKey: 'passCollapseGroups' },
  { key: 'roundPrecision', labelKey: 'passRoundPrecision' },
  { key: 'shortenHexColors', labelKey: 'passShortenHex' },
  { key: 'removeDefaultAttrs', labelKey: 'passRemoveDefaults' },
  { key: 'minifyWhitespace', labelKey: 'passMinifyWs' },
  { key: 'preserveViewBox', labelKey: 'passPreserveViewBox' },
];

const BREAKDOWN_ROWS: readonly { key: keyof OptimizationCounts; labelKey: string }[] = [
  { key: 'securityThreatsRemoved', labelKey: 'countSecurity' },
  { key: 'xmlDeclAndDoctype', labelKey: 'countXml' },
  { key: 'comments', labelKey: 'countComments' },
  { key: 'metadataTags', labelKey: 'countMetadata' },
  { key: 'editorNodesAndAttrs', labelKey: 'countEditorNs' },
  { key: 'emptyGroups', labelKey: 'countEmptyGroups' },
  { key: 'numbersRounded', labelKey: 'countNumbers' },
  { key: 'hexColorsShortened', labelKey: 'countHex' },
  { key: 'defaultAttrsRemoved', labelKey: 'countDefaults' },
  { key: 'viewBoxAdjusted', labelKey: 'countViewBoxAdded' },
  { key: 'viewBoxRemoved', labelKey: 'countViewBoxRemoved' },
];

const ORIGINAL_PREVIEW_OPTIONS: OptimizeOptions = {
  removeXmlDeclAndDoctype: false,
  stripComments: false,
  stripMetadata: false,
  removeEditorNamespaces: false,
  collapseEmptyGroups: false,
  roundPrecision: false,
  precision: 2,
  shortenHexColors: false,
  removeDefaultAttrs: false,
  minifyWhitespace: false,
  sanitizeSecurity: true,
  preserveViewBox: true,
};

function formatByteStat(lang: AppProps['lang'], bytes: number, unit: string): string {
  return `${formatNumber(lang, bytes)} ${unit}`;
}

function backdropStyle(mode: BackdropMode): CSSProperties {
  if (mode === 'light') {
    return { background: '#f8fafc', border: '1px solid rgba(15, 23, 42, 0.14)' };
  }
  if (mode === 'dark') {
    return { background: '#0f172a', border: '1px solid rgba(148, 163, 184, 0.25)' };
  }
  return {
    backgroundColor: '#e2e8f0',
    backgroundImage:
      'linear-gradient(45deg, rgba(15,23,42,0.08) 25%, transparent 25%), linear-gradient(-45deg, rgba(15,23,42,0.08) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(15,23,42,0.08) 75%), linear-gradient(-45deg, transparent 75%, rgba(15,23,42,0.08) 75%)',
    backgroundSize: '16px 16px',
    backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0',
    border: '1px solid rgba(15, 23, 42, 0.14)',
  };
}

function getUtf8Length(text: string): number {
  return new TextEncoder().encode(text).length;
}

export default function App({ lang, ui, common }: AppProps) {
  const [sourceSvg, setSourceSvg] = useState<string>(SAMPLE_BLOATED_SVG);
  const [options, setOptions] = useState<OptimizeOptions>(() => ({ ...DEFAULT_OPTIONS }));
  const [exportTab, setExportTab] = useState<ExportFormat>('minified');
  const [backdrop, setBackdrop] = useState<BackdropMode>('checker');
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string>('');
  const [downloadName, setDownloadName] = useState<string>('mountain-badge.optimized.svg');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const result = useMemo(() => optimizeSvg(sourceSvg, options), [sourceSvg, options]);

  const originalPreviewResult = useMemo(
    () => optimizeSvg(sourceSvg, ORIGINAL_PREVIEW_OPTIONS),
    [sourceSvg],
  );

  const toggleOption = (key: BoolOptionKey) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleLoadSample = (sample: string, name: string) => {
    setUploadError('');
    setSourceSvg(sample);
    setDownloadName(name);
  };

  const handleClear = () => {
    setUploadError('');
    setSourceSvg('');
    setDownloadName('optimized.svg');
  };

  const handleResetPasses = () => {
    setOptions({ ...DEFAULT_OPTIONS });
  };

  const readSvgFile = (file: File | undefined) => {
    if (!file) return;
    const isSvgName = file.name.toLowerCase().endsWith('.svg');
    const isSvgType = file.type === 'image/svg+xml' || file.type === '';
    if (!isSvgName && !isSvgType) {
      setUploadError(ui.errInvalidFileType);
      return;
    }
    if (file.size > MAX_SVG_BYTES) {
      setUploadError(ui.errTooLarge);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setUploadError('');
      setSourceSvg(content);
      const base = file.name.replace(/\.svg$/i, '').replace(/[^\w.-]+/g, '-') || 'image';
      setDownloadName(`${base}.optimized.svg`);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    readSvgFile(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!dragActive) setDragActive(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    readSvgFile(e.dataTransfer.files?.[0]);
  };

  const optimized = result.ok ? result.value : null;
  const activeOutput = optimized
    ? exportTab === 'minified'
      ? optimized.minified
      : exportTab === 'pretty'
        ? optimized.pretty
        : optimized.cssDataUri
    : '';
  const activeOutputBytes = activeOutput ? getUtf8Length(activeOutput) : 0;

  const activeCopyLabel =
    exportTab === 'minified'
      ? ui.copyMinifiedBtn
      : exportTab === 'pretty'
        ? ui.copyPrettyBtn
        : ui.copyCssBtn;

  const originalPreviewUri = originalPreviewResult.ok
    ? originalPreviewResult.value.previewDataUri
    : '';

  const previewFrameStyle = backdropStyle(backdrop);

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.inputLabel}</span>
            <div className="actions" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  handleLoadSample(SAMPLE_BLOATED_SVG, 'mountain-badge.optimized.svg')
                }
              >
                <IconFileCode size={16} aria-hidden />
                {ui.loadBloatedBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  handleLoadSample(SAMPLE_SECURITY_SVG, 'sanitized-sample.optimized.svg')
                }
              >
                <IconShieldCheck size={16} aria-hidden />
                {ui.loadSecurityBtn}
              </button>
              <button type="button" className="btn" onClick={handleClear}>
                <IconTrash size={16} aria-hidden />
                {ui.clearBtn}
              </button>
            </div>
          </div>

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={ui.dropZoneLabel}
            style={{
              border: dragActive
                ? '2px dashed #3b82f6'
                : '1.5px dashed rgba(128, 128, 128, 0.4)',
              borderRadius: 10,
              padding: '12px 14px',
              background: dragActive ? 'rgba(59, 130, 246, 0.08)' : 'rgba(128, 128, 128, 0.04)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <IconUpload size={18} aria-hidden style={{ flexShrink: 0 }} />
            <div style={{ minWidth: 0, flex: '1 1 180px' }}>
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>{ui.dropZoneLabel}</div>
              <div className="meta" style={{ fontSize: 12 }}>
                {ui.dropZoneHint}
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".svg,image/svg+xml"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
          </div>

          <label>
            <span className="meta">{ui.inputLabel}</span>
            <textarea
              dir="ltr"
              rows={8}
              value={sourceSvg}
              placeholder={ui.inputPlaceholder}
              onChange={(e) => {
                setUploadError('');
                setSourceSvg(e.target.value);
              }}
              spellCheck={false}
              style={{
                width: '100%',
                minHeight: 170,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                fontSize: 12,
                lineHeight: 1.45,
                resize: 'vertical',
              }}
            />
          </label>

          {uploadError && <p role="alert">{uploadError}</p>}
          {!uploadError && !result.ok && <p role="alert">{ui[ERROR_UI_KEYS[result.error]]}</p>}
        </div>

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.passesLabel}</span>
            <button type="button" className="btn" onClick={handleResetPasses}>
              <IconRestore size={16} aria-hidden />
              {ui.resetPassesBtn}
            </button>
          </div>

          <div className="stack" style={{ gap: 8 }}>
            {PASS_TOGGLES.map((pass) => (
              <div key={pass.key} className="stack" style={{ gap: 6 }}>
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
                    checked={options[pass.key]}
                    onChange={() => toggleOption(pass.key)}
                    style={{ marginTop: 3, flexShrink: 0 }}
                  />
                  <span>{ui[pass.labelKey]}</span>
                </label>

                {pass.key === 'roundPrecision' && options.roundPrecision && (
                  <div style={{ paddingInlineStart: 24 }}>
                    <Range
                      label={ui.precisionLabel}
                      min={PRECISION_MIN}
                      max={PRECISION_MAX}
                      step={1}
                      value={options.precision}
                      onChange={(value) => setOptions((prev) => ({ ...prev, precision: value }))}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>

          <p className="meta" style={{ margin: 0, fontSize: 12 }}>
            {ui.securityHint}
          </p>
        </div>
      </div>

      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.previewLabel}</span>
            <div className="actions" role="group" aria-label={ui.previewBgLabel} style={{ gap: 6 }}>
              {(
                [
                  { id: 'checker', label: ui.bgChecker },
                  { id: 'light', label: ui.bgLight },
                  { id: 'dark', label: ui.bgDark },
                ] as readonly { id: BackdropMode; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={backdrop === item.id ? 'btn primary' : 'btn'}
                  aria-pressed={backdrop === item.id}
                  onClick={() => setBackdrop(item.id)}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {optimized ? (
            <div className="pair">
              <div className="stack" style={{ gap: 6 }}>
                <span className="meta" style={{ fontSize: 12 }}>
                  {ui.previewOriginal}
                </span>
                <div
                  style={{
                    ...previewFrameStyle,
                    borderRadius: 10,
                    minHeight: 150,
                    padding: 12,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}
                >
                  {originalPreviewUri && (
                    <img
                      src={originalPreviewUri}
                      alt={ui.previewAltOriginal}
                      style={{
                        maxWidth: '100%',
                        maxHeight: 180,
                        objectFit: 'contain',
                        display: 'block',
                      }}
                    />
                  )}
                </div>
              </div>

              <div className="stack" style={{ gap: 6 }}>
                <span className="meta" style={{ fontSize: 12 }}>
                  {ui.previewOptimized}
                </span>
                <div
                  style={{
                    ...previewFrameStyle,
                    borderRadius: 10,
                    minHeight: 150,
                    padding: 12,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}
                >
                  <img
                    src={optimized.previewDataUri}
                    alt={ui.previewAltOptimized}
                    style={{
                      maxWidth: '100%',
                      maxHeight: 180,
                      objectFit: 'contain',
                      display: 'block',
                    }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div
              style={{
                borderRadius: 10,
                padding: 20,
                border: '1px dashed rgba(128, 128, 128, 0.3)',
                textAlign: 'center',
              }}
            >
              <span className="meta">{ui.previewEmpty}</span>
            </div>
          )}
        </div>

        {optimized && (
          <div className="panel stack">
            <span className="meta">{ui.metricsLabel}</span>
            <div className="pair">
              <div className="stat">
                <span>{ui.statOriginal}</span>
                <strong dir="ltr">{formatByteStat(lang, optimized.originalBytes, ui.unitBytes)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statOptimized}</span>
                <strong dir="ltr">{formatByteStat(lang, optimized.optimizedBytes, ui.unitBytes)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statSavings}</span>
                <strong dir="ltr">
                  {`${formatPercent(lang, optimized.savingsFraction)} (${optimized.savedBytes >= 0 ? '-' : '+'}${formatByteStat(lang, Math.abs(optimized.savedBytes), ui.unitBytes)})`}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statGzipEst}</span>
                <strong dir="ltr" style={{ fontSize: 'clamp(14px, 2.2vw, 17px)' }}>
                  {`${formatByteStat(lang, optimized.estimatedGzipOriginal, ui.unitBytes)} → ${formatByteStat(lang, optimized.estimatedGzipOptimized, ui.unitBytes)}`}
                </strong>
              </div>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <span className="meta" style={{ fontSize: 12 }}>
                {ui.gzipNote}
              </span>
              <span className="meta" style={{ fontSize: 12 }}>
                {ui.statViewBox}:{' '}
                {optimized.hasViewBox ? (
                  <span dir="ltr">{optimized.viewBoxValue}</span>
                ) : (
                  ui.viewBoxMissing
                )}
              </span>
            </div>

            <div className="stack" style={{ gap: 6 }}>
              <span className="meta">{ui.breakdownLabel}</span>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.breakdownColPass}</th>
                      <th style={{ textAlign: 'end' }}>{ui.breakdownColCount}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {BREAKDOWN_ROWS.map((row) => {
                      const value = optimized.counts[row.key];
                      if (value === 0) return null;
                      return (
                        <tr key={row.key}>
                          <td>{ui[row.labelKey]}</td>
                          <td dir="ltr" style={{ textAlign: 'end', fontWeight: 600 }}>
                            {formatNumber(lang, value)}
                          </td>
                        </tr>
                      );
                    })}
                    <tr>
                      <td style={{ fontWeight: 700 }}>{ui.breakdownTotal}</td>
                      <td dir="ltr" style={{ textAlign: 'end', fontWeight: 700 }}>
                        {formatNumber(lang, optimized.totalRemoved)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.exportLabel}</span>
            {optimized && (
              <span className="meta" style={{ fontSize: 12 }}>
                {ui.outputSizeLabel}:{' '}
                <span dir="ltr">{formatByteStat(lang, activeOutputBytes, ui.unitBytes)}</span>
              </span>
            )}
          </div>

          <div className="actions" role="tablist" aria-label={ui.exportLabel}>
            {(
              [
                { id: 'minified', label: ui.tabMinified },
                { id: 'pretty', label: ui.tabPretty },
                { id: 'css', label: ui.tabCss },
              ] as readonly { id: ExportFormat; label: string }[]
            ).map((tab) => {
              const selected = exportTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={selected ? 'btn primary' : 'btn'}
                  onClick={() => setExportTab(tab.id)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              maxHeight: 260,
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all',
              fontSize: 12,
              lineHeight: 1.48,
            }}
          >
            <code dir="ltr">{activeOutput}</code>
          </pre>

          <div className="actions">
            <Copy common={common} text={activeOutput}>
              {activeCopyLabel}
            </Copy>
            <Download
              common={common}
              text={optimized?.minified ?? ''}
              name={downloadName}
              type="image/svg+xml"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
