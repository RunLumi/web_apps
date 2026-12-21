import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconAdjustments,
  IconArrowsLeftRight,
  IconCode,
  IconDownload,
  IconEye,
  IconRestore,
  IconSparkles,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_OPTIONS,
  LineProcessError,
  MAX_INPUT_BYTES,
  PRESETS,
  processBulkLines,
  type ExportExt,
  type JoinPreset,
  type LineEnding,
  type LineErrorCode,
  type LineProcessResult,
  type PresetId,
  type ProcessOptions,
  type QuoteMode,
  type RegexMode,
  type SortMode,
} from './lines';

const SAMPLE_INPUT = [
  'alice@example.com',
  "O'Reilly Media",
  '  bob@example.com  ',
  '',
  'carol@example.com',
  'bob@example.com',
  '# staging contact',
].join('\n');

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'sql-in': 'presetSqlIn',
  'js-array': 'presetJsArray',
  'md-checklist': 'presetMdChecklist',
  'numbered-list': 'presetNumberedList',
  'md-bullet': 'presetMdBullet',
  'csv-quote': 'presetCsvQuote',
  'env-export': 'presetEnvExport',
  'html-li': 'presetHtmlLi',
};

const ENDING_LABEL_KEYS: Record<LineEnding, string> = {
  crlf: 'endingCrlf',
  lf: 'endingLf',
  cr: 'endingCr',
  mixed: 'endingMixed',
  none: 'endingNone',
};

const ERROR_LABEL_KEYS: Record<LineErrorCode, string> = {
  'too-large': 'errorTooLarge',
  'too-many-lines': 'errorTooManyLines',
  'invalid-regex': 'errorInvalidRegex',
  'regex-too-long': 'errorRegexTooLong',
};

const TOKEN_ITEMS: ReadonlyArray<{ token: string; descKey: string }> = [
  { token: '{n}', descKey: 'tokenNDesc' },
  { token: '{n:03}', descKey: 'tokenNPadDesc' },
  { token: '{i}', descKey: 'tokenIDesc' },
  { token: '{slug}', descKey: 'tokenSlugDesc' },
  { token: '{len}', descKey: 'tokenLenDesc' },
  { token: '{upper}', descKey: 'tokenUpperDesc' },
  { token: '{lower}', descKey: 'tokenLowerDesc' },
  { token: '{line}', descKey: 'tokenLineDesc' },
];

const EXPORT_EXTS: readonly ExportExt[] = ['txt', 'sql', 'csv'];
const MIME_BY_EXT: Record<ExportExt, string> = {
  txt: 'text/plain',
  sql: 'application/sql',
  csv: 'text/csv',
};

function triggerTextDownload(text: string, filename: string, mimeType: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: mimeType + ';charset=utf-8' }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function DeltaChart({
  lang,
  ui,
  result,
}: {
  lang: AppProps['lang'];
  ui: Record<string, string>;
  result: LineProcessResult;
}) {
  const maxLines = Math.max(1, result.inputLines, result.outputLines);
  const maxBytes = Math.max(1, result.inputBytes, result.outputBytes);
  const barTrackX = 110;
  const barTrackWidth = 220;

  const inLinesW = (result.inputLines / maxLines) * barTrackWidth;
  const outLinesW = (result.outputLines / maxLines) * barTrackWidth;
  const inBytesW = (result.inputBytes / maxBytes) * barTrackWidth;
  const outBytesW = (result.outputBytes / maxBytes) * barTrackWidth;

  return (
    <div className="stack" style={{ gap: '0.35rem' }}>
      <p className="meta" style={{ margin: 0 }}>
        {ui.chartHeading}
      </p>
      <svg
        role="img"
        aria-label={ui.chartAria}
        viewBox="0 0 420 132"
        width="100%"
        style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
      >
        {/* Lines group */}
        <text
          x={0}
          y={16}
          fill="currentColor"
          fontSize="11"
          fontWeight="600"
          opacity={0.75}
        >
          {ui.chartLinesGroup}
        </text>

        <text x={0} y={36} fill="currentColor" fontSize="11" opacity={0.85}>
          {ui.chartInput}
        </text>
        <rect
          x={barTrackX}
          y={25}
          width={barTrackWidth}
          height={12}
          rx={4}
          fill="currentColor"
          opacity={0.1}
        />
        <rect
          x={barTrackX}
          y={25}
          width={Math.max(result.inputLines > 0 ? 4 : 0, inLinesW)}
          height={12}
          rx={4}
          fill="currentColor"
          opacity={0.42}
        />
        <text
          x={barTrackX + barTrackWidth + 8}
          y={35}
          fill="currentColor"
          fontSize="11"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {formatNumber(lang, result.inputLines)}
        </text>

        <text x={0} y={56} fill="currentColor" fontSize="11" opacity={0.85}>
          {ui.chartOutput}
        </text>
        <rect
          x={barTrackX}
          y={45}
          width={barTrackWidth}
          height={12}
          rx={4}
          fill="currentColor"
          opacity={0.1}
        />
        <rect
          x={barTrackX}
          y={45}
          width={Math.max(result.outputLines > 0 ? 4 : 0, outLinesW)}
          height={12}
          rx={4}
          fill="#2563eb"
        />
        <text
          x={barTrackX + barTrackWidth + 8}
          y={55}
          fill="currentColor"
          fontSize="11"
          fontWeight="600"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {formatNumber(lang, result.outputLines)}
        </text>

        {/* Bytes group */}
        <text
          x={0}
          y={82}
          fill="currentColor"
          fontSize="11"
          fontWeight="600"
          opacity={0.75}
        >
          {ui.chartBytesGroup}
        </text>

        <text x={0} y={102} fill="currentColor" fontSize="11" opacity={0.85}>
          {ui.chartInput}
        </text>
        <rect
          x={barTrackX}
          y={91}
          width={barTrackWidth}
          height={12}
          rx={4}
          fill="currentColor"
          opacity={0.1}
        />
        <rect
          x={barTrackX}
          y={91}
          width={Math.max(result.inputBytes > 0 ? 4 : 0, inBytesW)}
          height={12}
          rx={4}
          fill="currentColor"
          opacity={0.42}
        />
        <text
          x={barTrackX + barTrackWidth + 8}
          y={101}
          fill="currentColor"
          fontSize="11"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {formatNumber(lang, result.inputBytes)} {ui.bytesUnit}
        </text>

        <text x={0} y={122} fill="currentColor" fontSize="11" opacity={0.85}>
          {ui.chartOutput}
        </text>
        <rect
          x={barTrackX}
          y={111}
          width={barTrackWidth}
          height={12}
          rx={4}
          fill="currentColor"
          opacity={0.1}
        />
        <rect
          x={barTrackX}
          y={111}
          width={Math.max(result.outputBytes > 0 ? 4 : 0, outBytesW)}
          height={12}
          rx={4}
          fill="#0f766e"
        />
        <text
          x={barTrackX + barTrackWidth + 8}
          y={121}
          fill="currentColor"
          fontSize="11"
          fontWeight="600"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {formatNumber(lang, result.outputBytes)} {ui.bytesUnit}
        </text>
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const locale = getLocale(lang);
  const [source, setSource] = useState(SAMPLE_INPUT);
  const [options, setOptions] = useState<ProcessOptions>(() => ({
    ...DEFAULT_OPTIONS,
    locale: locale.code,
  }));
  const [activePreset, setActivePreset] = useState<PresetId | null>('sql-in');
  const [primaryExt, setPrimaryExt] = useState<ExportExt>('sql');
  const [tokenTarget, setTokenTarget] = useState<'prefix' | 'suffix'>('prefix');
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const updateOption = <K extends keyof ProcessOptions>(key: K, value: ProcessOptions[K]) => {
    setActivePreset(null);
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (presetId: PresetId) => {
    const preset = PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setActivePreset(presetId);
    setPrimaryExt(preset.exportExt);
    setOptions((prev) => ({
      ...prev,
      ...preset.options,
      locale: locale.code,
    }));
  };

  const handleResetOptions = () => {
    setActivePreset('sql-in');
    setPrimaryExt('sql');
    setOptions({ ...DEFAULT_OPTIONS, locale: locale.code });
    setFileError(null);
  };

  const handleInsertToken = (token: string) => {
    setActivePreset(null);
    setOptions((prev) => ({
      ...prev,
      [tokenTarget]: prev[tokenTarget] + token,
    }));
  };

  const handleFileUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setFileError(null);

    if (file.size > MAX_INPUT_BYTES) {
      setFileError(ui.errorFileTooLarge);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSource(reader.result);
      } else {
        setFileError(ui.errorFileRead);
      }
    };
    reader.onerror = () => {
      setFileError(ui.errorFileRead);
    };
    reader.readAsText(file, 'utf-8');
  };

  const { result, errorCode } = useMemo<{
    result?: LineProcessResult;
    errorCode?: LineErrorCode;
  }>(() => {
    try {
      return {
        result: processBulkLines(source, { ...options, locale: locale.code }),
      };
    } catch (err) {
      if (err instanceof LineProcessError) {
        return { errorCode: err.code };
      }
      return { errorCode: 'too-large' };
    }
  }, [source, options, locale.code]);

  const removedTotal = result
    ? result.removedBlank +
      result.removedComments +
      result.removedRegex +
      result.removedDuplicates
    : 0;

  const removedBreakdownParts: string[] = result
    ? (
        [
          result.removedBlank > 0
            ? `${formatNumber(lang, result.removedBlank)} ${ui.removedBlank}`
            : '',
          result.removedComments > 0
            ? `${formatNumber(lang, result.removedComments)} ${ui.removedComments}`
            : '',
          result.removedRegex > 0
            ? `${formatNumber(lang, result.removedRegex)} ${ui.removedRegex}`
            : '',
          result.removedDuplicates > 0
            ? `${formatNumber(lang, result.removedDuplicates)} ${ui.removedDuplicates}`
            : '',
        ] as string[]
      ).filter((part) => part.length > 0)
    : [];

  const byteSign = result && result.byteDelta > 0 ? '+' : '';
  const secondaryExts: ExportExt[] = EXPORT_EXTS.filter((ext) => ext !== primaryExt);

  return (
    <div className="stack" dir={locale.dir}>
      {/* Preset bar */}
      <div className="panel stack" style={{ gap: '0.6rem' }}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconSparkles size={18} aria-hidden />
            {ui.presetsHeading}
          </strong>
          <button type="button" className="btn" onClick={handleResetOptions}>
            <IconRestore size={16} aria-hidden />
            {ui.resetOptions}
          </button>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
          {PRESETS.map((preset) => {
            const isSelected = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className={isSelected ? 'btn primary' : 'btn'}
                aria-pressed={isSelected}
                onClick={() => applyPreset(preset.id)}
              >
                {ui[PRESET_LABEL_KEYS[preset.id]]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main split workspace */}
      <div className="split">
        {/* Left column: Input & Controls */}
        <div className="stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.inputHeading}</h2>
            <div className="actions" style={{ gap: '0.45rem', flexWrap: 'wrap' }}>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.csv,text/plain,text/csv"
                hidden
                onChange={handleFileUpload}
              />
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={16} aria-hidden />
                {ui.uploadLabel}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setFileError(null);
                  setSource(source ? '' : SAMPLE_INPUT);
                }}
              >
                <IconTrash size={16} aria-hidden />
                {source ? ui.clearInput : ui.loadSample}
              </button>
            </div>
          </div>

          {fileError && (
            <p role="alert" style={{ margin: 0 }}>
              {fileError}
            </p>
          )}

          <textarea
            aria-label={ui.inputHeading}
            dir="ltr"
            spellCheck={false}
            rows={8}
            placeholder={ui.inputPlaceholder}
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />

          {/* Prefix & Suffix */}
          <div className="pair">
            <label>
              {ui.prefixLabel}
              <input
                type="text"
                dir="ltr"
                spellCheck={false}
                placeholder={ui.prefixPlaceholder}
                value={options.prefix}
                onFocus={() => setTokenTarget('prefix')}
                onChange={(e) => updateOption('prefix', e.target.value)}
              />
            </label>
            <label>
              {ui.suffixLabel}
              <input
                type="text"
                dir="ltr"
                spellCheck={false}
                placeholder={ui.suffixPlaceholder}
                value={options.suffix}
                onFocus={() => setTokenTarget('suffix')}
                onChange={(e) => updateOption('suffix', e.target.value)}
              />
            </label>
          </div>

          {/* Token quick-insert */}
          <div className="panel stack" style={{ gap: '0.5rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <IconCode size={15} aria-hidden />
                {ui.tokensLabel}
              </span>
              <div className="actions" style={{ gap: '0.3rem' }}>
                <button
                  type="button"
                  className={tokenTarget === 'prefix' ? 'btn primary' : 'btn'}
                  aria-pressed={tokenTarget === 'prefix'}
                  onClick={() => setTokenTarget('prefix')}
                >
                  {ui.targetPrefix}
                </button>
                <button
                  type="button"
                  className={tokenTarget === 'suffix' ? 'btn primary' : 'btn'}
                  aria-pressed={tokenTarget === 'suffix'}
                  onClick={() => setTokenTarget('suffix')}
                >
                  {ui.targetSuffix}
                </button>
              </div>
            </div>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
              {TOKEN_ITEMS.map((item) => (
                <button
                  key={item.token}
                  type="button"
                  className="btn"
                  title={ui[item.descKey]}
                  aria-label={`${item.token} — ${ui[item.descKey]}`}
                  dir="ltr"
                  onClick={() => handleInsertToken(item.token)}
                >
                  {item.token}
                </button>
              ))}
            </div>
          </div>

          {/* Quote mode + Start index */}
          <div className="pair">
            <label>
              {ui.quoteModeLabel}
              <select
                value={options.quoteMode}
                onChange={(e) => updateOption('quoteMode', e.target.value as QuoteMode)}
              >
                <option value="none">{ui.quoteNone}</option>
                <option value="single">{ui.quoteSingle}</option>
                <option value="double">{ui.quoteDouble}</option>
                <option value="backtick">{ui.quoteBacktick}</option>
                <option value="sql">{ui.quoteSql}</option>
              </select>
            </label>
            <label>
              {ui.startIndexLabel}
              <input
                type="number"
                dir="ltr"
                value={options.startIndex}
                onChange={(e) => {
                  const parsed = Number.parseInt(e.target.value, 10);
                  updateOption('startIndex', Number.isFinite(parsed) ? parsed : 1);
                }}
              />
            </label>
          </div>

          {/* Outer wrapper */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <span className="meta">{ui.outerWrapperHeading}</span>
            <div className="pair">
              <label>
                {ui.outerPrefixLabel}
                <textarea
                  dir="ltr"
                  rows={2}
                  spellCheck={false}
                  placeholder={ui.outerPrefixPlaceholder}
                  value={options.outerPrefix}
                  onChange={(e) => updateOption('outerPrefix', e.target.value)}
                />
              </label>
              <label>
                {ui.outerSuffixLabel}
                <textarea
                  dir="ltr"
                  rows={2}
                  spellCheck={false}
                  placeholder={ui.outerSuffixPlaceholder}
                  value={options.outerSuffix}
                  onChange={(e) => updateOption('outerSuffix', e.target.value)}
                />
              </label>
            </div>
          </div>

          <label className="check">
            <input
              type="checkbox"
              checked={options.suppressLastComma}
              onChange={(e) => updateOption('suppressLastComma', e.target.checked)}
            />
            {ui.suppressLastComma}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={options.preserveLineEnding}
              onChange={(e) => updateOption('preserveLineEnding', e.target.checked)}
            />
            {ui.preserveLineEnding}
          </label>

          {/* Cleanup & Filter panel */}
          <div className="panel stack" style={{ gap: '0.55rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={17} aria-hidden />
              {ui.cleanupHeading}
            </strong>

            <div className="pair">
              <label className="check">
                <input
                  type="checkbox"
                  checked={options.trimLines}
                  onChange={(e) => updateOption('trimLines', e.target.checked)}
                />
                {ui.trimLines}
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={options.skipBlank}
                  onChange={(e) => updateOption('skipBlank', e.target.checked)}
                />
                {ui.skipBlank}
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={options.dedupe}
                  onChange={(e) => updateOption('dedupe', e.target.checked)}
                />
                {ui.dedupe}
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  disabled={!options.dedupe}
                  checked={options.caseSensitiveDedupe}
                  onChange={(e) => updateOption('caseSensitiveDedupe', e.target.checked)}
                />
                {ui.caseSensitiveDedupe}
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={options.skipHashComments}
                  onChange={(e) => updateOption('skipHashComments', e.target.checked)}
                />
                {ui.skipHashComments}
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={options.skipSlashComments}
                  onChange={(e) => updateOption('skipSlashComments', e.target.checked)}
                />
                {ui.skipSlashComments}
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.regexFilterLabel}
                <input
                  type="text"
                  dir="ltr"
                  spellCheck={false}
                  placeholder={ui.regexPlaceholder}
                  value={options.regexFilter}
                  onChange={(e) => updateOption('regexFilter', e.target.value)}
                />
              </label>
              <label>
                {ui.regexModeLabel}
                <select
                  value={options.regexMode}
                  onChange={(e) => updateOption('regexMode', e.target.value as RegexMode)}
                >
                  <option value="keep">{ui.regexKeep}</option>
                  <option value="exclude">{ui.regexExclude}</option>
                </select>
              </label>
            </div>

            <label className="check">
              <input
                type="checkbox"
                checked={options.regexCaseInsensitive}
                onChange={(e) => updateOption('regexCaseInsensitive', e.target.checked)}
              />
              {ui.regexCaseInsensitive}
            </label>

            <div className="pair">
              <label>
                {ui.sortLabel}
                <select
                  value={options.sort}
                  onChange={(e) => updateOption('sort', e.target.value as SortMode)}
                >
                  <option value="keep">{ui.sortKeep}</option>
                  <option value="asc">{ui.sortAsc}</option>
                  <option value="desc">{ui.sortDesc}</option>
                  <option value="length-asc">{ui.sortLengthAsc}</option>
                  <option value="length-desc">{ui.sortLengthDesc}</option>
                </select>
              </label>
              <label>
                {ui.joinLabel}
                <select
                  value={options.joinPreset}
                  onChange={(e) => updateOption('joinPreset', e.target.value as JoinPreset)}
                >
                  <option value="newline">{ui.joinNewline}</option>
                  <option value="comma">{ui.joinComma}</option>
                  <option value="semicolon">{ui.joinSemicolon}</option>
                  <option value="pipe">{ui.joinPipe}</option>
                  <option value="custom">{ui.joinCustom}</option>
                </select>
              </label>
            </div>

            {options.joinPreset === 'custom' && (
              <label>
                {ui.customJoinerLabel}
                <input
                  type="text"
                  dir="ltr"
                  spellCheck={false}
                  placeholder={ui.customJoinerPlaceholder}
                  value={options.customJoiner}
                  onChange={(e) => updateOption('customJoiner', e.target.value)}
                />
              </label>
            )}
          </div>
        </div>

        {/* Right column: Output, Stats, Delta SVG, Actions & Preview */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.outputHeading}</h2>
            {result && (
              <span className="meta">
                {ui.lineEndingLabel}:{' '}
                <strong dir="ltr">{ui[ENDING_LABEL_KEYS[result.lineEnding]]}</strong>
              </span>
            )}
          </div>

          <div aria-live="polite">
            {errorCode ? (
              <p role="alert" style={{ margin: 0 }}>
                {ui[ERROR_LABEL_KEYS[errorCode]]}
              </p>
            ) : result && result.inputLines > 0 ? (
              <div className="pair" style={{ gap: '0.6rem' }}>
                <div className="stat">
                  <span>{ui.statLinesLabel}</span>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <span>{formatNumber(lang, result.inputLines)}</span>
                    <IconArrowsLeftRight size={14} aria-hidden />
                    <span>{formatNumber(lang, result.outputLines)}</span>
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.statBytesLabel}</span>
                  <strong dir="ltr">
                    {byteSign}
                    {formatNumber(lang, result.byteDelta)} {ui.bytesUnit}
                    {result.inputBytes > 0
                      ? ` (${byteSign}${formatPercent(lang, result.byteDeltaRatio)})`
                      : ''}
                  </strong>
                </div>
              </div>
            ) : (
              <p className="meta" style={{ margin: 0 }}>
                {ui.emptyPrompt}
              </p>
            )}
          </div>

          {result && removedTotal > 0 && (
            <p className="meta" style={{ margin: 0 }}>
              {ui.statRemovedLabel}: <strong>{formatNumber(lang, removedTotal)}</strong> (
              {removedBreakdownParts.join(' · ')})
            </p>
          )}

          {result && result.inputLines > 0 && (
            <DeltaChart lang={lang} ui={ui} result={result} />
          )}

          <pre
            className="output"
            dir="ltr"
            style={{
              maxHeight: '22rem',
              overflow: 'auto',
              margin: 0,
              whiteSpace: 'pre',
            }}
          >
            {result?.output ?? ''}
          </pre>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <Copy common={common} text={result?.output ?? ''} />
            <Download
              common={common}
              text={result?.output ?? ''}
              name={`formatted-lines.${primaryExt}`}
              type={MIME_BY_EXT[primaryExt]}
            />
            {secondaryExts.map((ext) => (
              <button
                key={ext}
                type="button"
                className="btn"
                disabled={!result?.output}
                onClick={() => {
                  if (!result?.output) return;
                  triggerTextDownload(
                    result.output,
                    `formatted-lines.${ext}`,
                    MIME_BY_EXT[ext],
                  );
                }}
              >
                <IconDownload size={16} aria-hidden />
                {ui.downloadAs} .{ext}
              </button>
            ))}
          </div>

          {result && result.previewRows.length > 0 && (
            <div className="stack" style={{ gap: '0.45rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', margin: 0 }}>
                  <IconEye size={17} aria-hidden />
                  {ui.previewHeading}
                </h3>
                {result.totalPreviewAvailable > result.previewRows.length && (
                  <span className="meta">
                    {ui.previewTruncated} {formatNumber(lang, result.previewRows.length)}{' '}
                    {ui.previewOf} {formatNumber(lang, result.totalPreviewAvailable)}{' '}
                    {ui.previewRowsUnit}
                  </span>
                )}
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.previewColIndex}</th>
                      <th>{ui.previewColBefore}</th>
                      <th>{ui.previewColAfter}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.previewRows.map((row) => (
                      <tr key={row.index}>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatNumber(lang, row.index)}
                        </td>
                        <td dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                          <code dir="ltr">{row.before}</code>
                        </td>
                        <td dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                          <code dir="ltr">{row.after}</code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
