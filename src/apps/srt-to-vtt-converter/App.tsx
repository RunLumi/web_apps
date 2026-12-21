import { useMemo, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconFileText,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_OPTIONS,
  FAST_CPS_THRESHOLD,
  MAX_INPUT_BYTES,
  MAX_PREVIEW_CUES,
  MAX_SHIFT_MS,
  MIN_SHIFT_MS,
  SAMPLE_SRT,
  convertSrt,
  formatTimestamp,
  getFormatMeta,
  type ConvertErrorCode,
  type ConvertOptions,
  type CueWarning,
  type OutputFormat,
  type PlainMode,
  type TsBracketStyle,
  type VttAlign,
} from './subtitleConvert';

const OUTPUT_FORMATS: readonly OutputFormat[] = ['vtt', 'plain', 'timestamped', 'csv', 'json'];
const VTT_ALIGNS: readonly VttAlign[] = ['none', 'start', 'center', 'end'];
const BRACKET_STYLES: readonly TsBracketStyle[] = ['square', 'paren', 'bare', 'dash'];

function resolveErrorText(code: ConvertErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty_input':
      return ui.errorEmptyInput;
    case 'input_too_large':
      return ui.errorInputTooLarge;
    case 'invalid_shift':
      return ui.errorInvalidShift;
    case 'invalid_vtt_line':
      return ui.errorInvalidVttLine;
    case 'no_valid_cues':
      return ui.errorNoValidCues;
  }
}

function resolveWarningLabel(kind: CueWarning['kind'], ui: Record<string, string>): string {
  switch (kind) {
    case 'malformed_block':
      return ui.warnMalformedBlock;
    case 'invalid_timestamp':
      return ui.warnInvalidTimestamp;
    case 'invalid_range':
      return ui.warnInvalidRange;
    case 'missing_text':
      return ui.warnMissingText;
    case 'timestamp_clamped':
      return ui.warnTimestampClamped;
    case 'overlap':
      return ui.warnOverlap;
    case 'fast_reading':
      return ui.warnFastReading;
  }
}

function resolveFormatLabel(format: OutputFormat, ui: Record<string, string>): string {
  switch (format) {
    case 'vtt':
      return ui.tabVtt;
    case 'plain':
      return ui.tabPlain;
    case 'timestamped':
      return ui.tabTimestamped;
    case 'csv':
      return ui.tabCsv;
    case 'json':
      return ui.tabJson;
  }
}

function resolveAlignLabel(align: VttAlign, ui: Record<string, string>): string {
  switch (align) {
    case 'none':
      return ui.vttAlignNone;
    case 'start':
      return ui.vttAlignStart;
    case 'center':
      return ui.vttAlignCenter;
    case 'end':
      return ui.vttAlignEnd;
  }
}

function resolveBracketSample(style: TsBracketStyle, ui: Record<string, string>): string {
  switch (style) {
    case 'square':
      return ui.bracketSquare;
    case 'paren':
      return ui.bracketParen;
    case 'bare':
      return ui.bracketBare;
    case 'dash':
      return ui.bracketDash;
  }
}

function parseShiftInput(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') return 0;
  return Number(trimmed);
}

function deriveBaseName(fileName: string | null, format: OutputFormat): string {
  const suffix = format === 'timestamped' ? '-timestamped' : format === 'plain' ? '-transcript' : '';
  if (!fileName) return `subtitles${suffix}`;
  const stripped = fileName.replace(/\.(?:srt|vtt|txt)$/i, '').trim();
  const safe = stripped.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '');
  return (safe || 'subtitles') + suffix;
}

export default function App({ lang, ui, common }: AppProps) {
  const textDir = getLocale(lang).dir;
  const [rawInput, setRawInput] = useState(SAMPLE_SRT);
  const [activeFormat, setActiveFormat] = useState<OutputFormat>('vtt');
  const [options, setOptions] = useState<ConvertOptions>(DEFAULT_OPTIONS);
  const [shiftInput, setShiftInput] = useState(String(DEFAULT_OPTIONS.shiftMs));
  const [sourceFileName, setSourceFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const hasInput = rawInput.trim().length > 0;

  const result = useMemo(() => {
    if (!hasInput) return null;
    const shiftMs = parseShiftInput(shiftInput);
    return convertSrt(rawInput, {
      ...options,
      shiftMs,
    });
  }, [hasInput, rawInput, options, shiftInput]);

  function updateOption<K extends keyof ConvertOptions>(key: K, value: ConvertOptions[K]) {
    setOptions((prev) => ({ ...prev, [key]: value }));
  }

  function nudgeShift(deltaMs: number) {
    const current = parseShiftInput(shiftInput);
    const base = Number.isFinite(current) ? current : 0;
    const next = Math.max(MIN_SHIFT_MS, Math.min(MAX_SHIFT_MS, base + deltaMs));
    setShiftInput(String(next));
  }

  async function ingestFile(file: File | undefined | null) {
    if (!file) return;
    if (file.size > MAX_INPUT_BYTES) {
      setFileError(ui.errorInputTooLarge);
      return;
    }
    try {
      const content = await file.text();
      setFileError(null);
      setSourceFileName(file.name);
      setRawInput(content);
    } catch {
      setFileError(ui.errorFileRead);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    void ingestFile(file);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!isDragging) setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    void ingestFile(file);
  }

  function handleLoadSample() {
    setFileError(null);
    setSourceFileName(null);
    setRawInput(SAMPLE_SRT);
    setOptions(DEFAULT_OPTIONS);
    setShiftInput('0');
  }

  function handleClear() {
    setFileError(null);
    setSourceFileName(null);
    setRawInput('');
  }

  const activeError = fileError
    ? fileError
    : result && !result.ok
      ? resolveErrorText(result.error, ui)
      : null;

  const okResult = !activeError && result && result.ok ? result : null;
  const formatMeta = getFormatMeta(activeFormat);
  const activeOutput = okResult ? okResult.outputs[activeFormat] : '';
  const downloadName = `${deriveBaseName(sourceFileName, activeFormat)}.${formatMeta.ext}`;
  const previewCues = okResult ? okResult.cues.slice(0, MAX_PREVIEW_CUES) : [];
  const warnings = result ? result.warnings : [];

  const truncatedNotice = okResult
    ? ui.previewTruncated
        .replace('{shown}', formatNumber(lang, previewCues.length))
        .replace('{total}', formatNumber(lang, okResult.cues.length))
    : '';

  const fastLabel = ui.metricFast.replace('{threshold}', formatNumber(lang, FAST_CPS_THRESHOLD));

  const tabularStyle = {
    direction: 'ltr' as const,
    fontVariantNumeric: 'tabular-nums' as const,
  };

  return (
    <div className="split" dir={textDir}>
      <div className="stack">
        <section className="panel stack">
          <div className="row">
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconFileText size={19} aria-hidden="true" />
              {ui.inputHeading}
            </h2>
            {sourceFileName && (
              <span className="meta" style={{ direction: 'ltr', overflowWrap: 'anywhere' }}>
                {sourceFileName}
              </span>
            )}
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={handleLoadSample}>
              <IconSparkles size={16} aria-hidden="true" />
              {ui.loadSample}
            </button>
            <button type="button" className="btn" onClick={handleClear} disabled={!hasInput}>
              <IconTrash size={16} aria-hidden="true" />
              {ui.clear}
            </button>
          </div>

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            style={{
              border: '1px dashed currentColor',
              borderRadius: '0.5rem',
              padding: '0.75rem',
              opacity: isDragging ? 0.7 : 1,
            }}
          >
            <label className="stack" style={{ gap: '0.4rem' }}>
              <span
                className="meta"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <IconUpload size={15} aria-hidden="true" />
                {isDragging ? ui.dropActive : ui.dropPrompt}
              </span>
              <input
                type="file"
                accept=".srt,.vtt,.txt"
                aria-label={ui.loadFileAria}
                onChange={handleFileChange}
              />
            </label>
          </div>

          <textarea
            aria-label={ui.inputHeading}
            dir="ltr"
            spellCheck={false}
            rows={12}
            placeholder={ui.inputPlaceholder}
            value={rawInput}
            style={{ fontVariantNumeric: 'tabular-nums' }}
            onChange={(e) => {
              setFileError(null);
              setRawInput(e.target.value);
            }}
          />
        </section>

        <section className="panel stack">
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconAdjustments size={19} aria-hidden="true" />
            {ui.transformHeading}
          </h2>

          <label className="row">
            <span>{ui.optStripTags}</span>
            <input
              type="checkbox"
              checked={options.stripTags}
              onChange={(e) => updateOption('stripTags', e.target.checked)}
            />
          </label>

          <label className="row">
            <span>{ui.optRenumber}</span>
            <input
              type="checkbox"
              checked={options.renumber}
              onChange={(e) => updateOption('renumber', e.target.checked)}
            />
          </label>

          <label className="row">
            <span>{ui.optMergeDuplicates}</span>
            <input
              type="checkbox"
              checked={options.mergeAdjacentDuplicates}
              onChange={(e) => updateOption('mergeAdjacentDuplicates', e.target.checked)}
            />
          </label>

          <label className="row">
            <span>{ui.optDropEmpty}</span>
            <input
              type="checkbox"
              checked={options.dropEmpty}
              onChange={(e) => updateOption('dropEmpty', e.target.checked)}
            />
          </label>

          <label className="row">
            <span>{ui.optCollapseMultiline}</span>
            <input
              type="checkbox"
              checked={options.collapseMultiline}
              onChange={(e) => updateOption('collapseMultiline', e.target.checked)}
            />
          </label>

          <div className="stack">
            <label>
              {`${ui.shiftLabel} (${ui.unitMs})`}
              <input
                type="number"
                dir="ltr"
                min={MIN_SHIFT_MS}
                max={MAX_SHIFT_MS}
                step={100}
                value={shiftInput}
                style={tabularStyle}
                onChange={(e) => setShiftInput(e.target.value)}
              />
            </label>
            <div className="actions">
              <button type="button" className="btn" onClick={() => nudgeShift(-500)}>
                {`-${formatNumber(lang, 500)} ${ui.unitMs}`}
              </button>
              <button type="button" className="btn" onClick={() => nudgeShift(500)}>
                {`+${formatNumber(lang, 500)} ${ui.unitMs}`}
              </button>
              <button type="button" className="btn" onClick={() => setShiftInput('0')}>
                <IconRefresh size={15} aria-hidden="true" />
                {ui.shiftReset}
              </button>
            </div>
          </div>
        </section>

        <section className="panel stack">
          <h3>{ui.formatSettingsHeading}</h3>

          {activeFormat === 'vtt' && (
            <div className="stack">
              <label className="row">
                <span>{ui.vttCueIds}</span>
                <input
                  type="checkbox"
                  checked={options.vttIncludeCueIds}
                  onChange={(e) => updateOption('vttIncludeCueIds', e.target.checked)}
                />
              </label>

              <label>
                {ui.vttAlignLabel}
                <select
                  value={options.vttAlign}
                  onChange={(e) => updateOption('vttAlign', e.target.value as VttAlign)}
                >
                  {VTT_ALIGNS.map((align) => (
                    <option key={align} value={align}>
                      {resolveAlignLabel(align, ui)}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {ui.vttLinePosLabel}
                <input
                  type="text"
                  dir="ltr"
                  placeholder={ui.vttLinePosPlaceholder}
                  value={options.vttLinePos}
                  style={tabularStyle}
                  onChange={(e) => updateOption('vttLinePos', e.target.value)}
                />
              </label>

              <label>
                {ui.vttNoteLabel}
                <textarea
                  rows={2}
                  placeholder={ui.vttNotePlaceholder}
                  value={options.vttNoteHeader}
                  onChange={(e) => updateOption('vttNoteHeader', e.target.value)}
                />
              </label>
            </div>
          )}

          {activeFormat === 'plain' && (
            <div className="stack">
              <div className="actions">
                {(['paragraphs', 'lines'] as PlainMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={options.plainMode === mode ? 'btn primary' : 'btn'}
                    aria-pressed={options.plainMode === mode}
                    onClick={() => updateOption('plainMode', mode)}
                  >
                    {mode === 'paragraphs' ? ui.plainParagraphs : ui.plainLines}
                  </button>
                ))}
              </div>
              {options.plainMode === 'paragraphs' && (
                <label className="row">
                  <span>{ui.plainSpeakerBreaks}</span>
                  <input
                    type="checkbox"
                    checked={options.plainSpeakerBreaks}
                    onChange={(e) => updateOption('plainSpeakerBreaks', e.target.checked)}
                  />
                </label>
              )}
            </div>
          )}

          {activeFormat === 'timestamped' && (
            <div className="stack">
              <span className="meta">{ui.bracketStyleLabel}</span>
              <div className="actions">
                {BRACKET_STYLES.map((style) => (
                  <button
                    key={style}
                    type="button"
                    className={options.tsBracketStyle === style ? 'btn primary' : 'btn'}
                    aria-pressed={options.tsBracketStyle === style}
                    style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                    onClick={() => updateOption('tsBracketStyle', style)}
                  >
                    {resolveBracketSample(style, ui)}
                  </button>
                ))}
              </div>
              <label className="row">
                <span>{ui.tsShowMillis}</span>
                <input
                  type="checkbox"
                  checked={options.tsShowMillis}
                  onChange={(e) => updateOption('tsShowMillis', e.target.checked)}
                />
              </label>
            </div>
          )}

          {activeFormat === 'csv' && (
            <p className="meta" style={{ display: 'flex', gap: '0.4rem', alignItems: 'flex-start' }}>
              <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
              <span>{ui.csvInfoNote}</span>
            </p>
          )}

          {activeFormat === 'json' && (
            <p className="meta" style={{ display: 'flex', gap: '0.4rem', alignItems: 'flex-start' }}>
              <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
              <span>{ui.jsonInfoNote}</span>
            </p>
          )}
        </section>
      </div>

      <section className="panel stack">
        <div className="row">
          <h2>{ui.outputHeading}</h2>
          {okResult && (
            <span className="meta" style={tabularStyle}>
              {downloadName}
            </span>
          )}
        </div>

        <div className="actions" role="tablist" aria-label={ui.formatTabsAria}>
          {OUTPUT_FORMATS.map((fmt) => (
            <button
              key={fmt}
              type="button"
              role="tab"
              aria-selected={activeFormat === fmt}
              className={activeFormat === fmt ? 'btn primary' : 'btn'}
              onClick={() => setActiveFormat(fmt)}
            >
              {resolveFormatLabel(fmt, ui)}
            </button>
          ))}
        </div>

        <div aria-live="polite" className="stack">
          {activeError && (
            <p
              role="alert"
              style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}
            >
              <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>{activeError}</span>
            </p>
          )}

          {!activeError && !hasInput && <p className="meta">{ui.emptyPrompt}</p>}

          {okResult && (
            <>
              <div className="pair">
                <div className="stat">
                  <span>{ui.metricCues}</span>
                  <strong style={tabularStyle}>{formatNumber(lang, okResult.metrics.totalCues)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.metricDuration}</span>
                  <strong style={tabularStyle}>
                    {formatTimestamp(okResult.metrics.totalDurationMs, '.')}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.metricWords}</span>
                  <strong style={tabularStyle}>{formatNumber(lang, okResult.metrics.words)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.metricChars}</span>
                  <strong style={tabularStyle}>{formatNumber(lang, okResult.metrics.chars)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.metricAvgCps}</span>
                  <strong style={tabularStyle}>
                    {formatNumber(lang, okResult.metrics.avgCps, {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                  </strong>
                </div>
                <div className="stat">
                  <span>{fastLabel}</span>
                  <strong style={tabularStyle}>
                    {formatNumber(lang, okResult.metrics.fastCueCount)}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.metricOverlaps}</span>
                  <strong style={tabularStyle}>
                    {formatNumber(lang, okResult.metrics.overlapCount)}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.metricMalformed}</span>
                  <strong style={tabularStyle}>
                    {formatNumber(lang, okResult.metrics.malformedCount)}
                  </strong>
                </div>
              </div>

              {(okResult.metrics.tagsStrippedCount > 0 ||
                okResult.metrics.mergedCount > 0 ||
                okResult.metrics.emptyDroppedCount > 0 ||
                okResult.metrics.clampedCount > 0 ||
                okResult.hadBom) && (
                <p className="meta" style={{ overflowWrap: 'anywhere' }}>
                  {`${ui.summaryTags}: ${formatNumber(lang, okResult.metrics.tagsStrippedCount)} · ${ui.summaryMerged}: ${formatNumber(lang, okResult.metrics.mergedCount)} · ${ui.summaryDropped}: ${formatNumber(lang, okResult.metrics.emptyDroppedCount)} · ${ui.summaryClamped}: ${formatNumber(lang, okResult.metrics.clampedCount)}${okResult.hadBom ? ` · ${ui.summaryBomRemoved}` : ''}`}
                </p>
              )}
            </>
          )}
        </div>

        <div className="actions">
          <Copy common={common} text={activeOutput} />
          <Download
            common={common}
            text={activeOutput}
            name={downloadName}
            type={formatMeta.mime}
          />
        </div>

        {okResult && (
          <pre
            className="output"
            dir="ltr"
            style={{
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {activeOutput}
          </pre>
        )}

        <div className="stack">
          <h3>{`${ui.warningsHeading} (${formatNumber(lang, warnings.length)})`}</h3>
          {warnings.length === 0 ? (
            <p
              className="meta"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <IconCircleCheck size={16} aria-hidden="true" />
              {ui.warningsNone}
            </p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colLine}</th>
                    <th>{ui.colIssue}</th>
                    <th>{ui.colDetail}</th>
                  </tr>
                </thead>
                <tbody>
                  {warnings.map((w, idx) => (
                    <tr key={`${w.line}-${w.kind}-${idx}`}>
                      <td style={tabularStyle}>{formatNumber(lang, w.line)}</td>
                      <td>{resolveWarningLabel(w.kind, ui)}</td>
                      <td style={{ direction: 'ltr', overflowWrap: 'anywhere' }}>
                        {w.detail ?? '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {okResult && (
          <div className="stack">
            <h3>{`${ui.cueTableHeading} (${formatNumber(lang, previewCues.length)})`}</h3>
            {okResult.cues.length > MAX_PREVIEW_CUES && (
              <p className="meta">{truncatedNotice}</p>
            )}
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{ui.colStart}</th>
                    <th>{ui.colEnd}</th>
                    <th>{ui.colDuration}</th>
                    <th>{ui.colCps}</th>
                    <th>{ui.colText}</th>
                  </tr>
                </thead>
                <tbody>
                  {previewCues.map((cue, idx) => (
                    <tr key={`${cue.sourceLine}-${cue.index}-${idx}`}>
                      <td style={tabularStyle}>{formatNumber(lang, cue.index)}</td>
                      <td style={tabularStyle}>{formatTimestamp(cue.startMs, '.')}</td>
                      <td style={tabularStyle}>{formatTimestamp(cue.endMs, '.')}</td>
                      <td style={tabularStyle}>
                        {`${formatNumber(lang, cue.durationMs / 1000, {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 2,
                        })} ${ui.unitSec}`}
                      </td>
                      <td style={tabularStyle}>
                        {formatNumber(lang, cue.cps, {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })}
                        {cue.isFast ? ` !` : ''}
                      </td>
                      <td dir="auto" style={{ whiteSpace: 'pre-wrap' }}>
                        {cue.text}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
