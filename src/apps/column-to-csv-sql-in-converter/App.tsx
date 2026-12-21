import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconInfoCircle,
  IconListDetails,
  IconRefresh,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_OPTIONS,
  MAX_CHUNK_SIZE,
  MAX_ITEMS_PER_LINE,
  ORACLE_IN_LIMIT,
  SAMPLE_PRESETS,
  SAMPLE_REVERSE_INPUT,
  convertList,
  type CaseTransform,
  type ConvertErrorCode,
  type ConvertOptions,
  type DelimiterPreset,
  type Direction,
  type OutputFormat,
  type ReverseDelimiterPreset,
  type SamplePresetId,
  type SortMode,
  type SqlDialect,
  type SqlOperator,
  type WarningDetail,
} from './convert';

function getErrorMessage(code: ConvertErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'limit-chars':
      return ui.errorLimitChars;
    case 'limit-items':
      return ui.errorLimitItems;
    case 'invalid-chunk':
      return ui.errorInvalidChunk;
    case 'invalid-wrap':
      return ui.errorInvalidWrap;
  }
}

function getWarningMessage(
  warning: WarningDetail,
  options: ConvertOptions,
  lang: AppProps['lang'],
  ui: Record<string, string>,
): string {
  const count = formatNumber(lang, warning.count);
  switch (warning.code) {
    case 'non-numeric':
      return (options.skipInvalidNumbers ? ui.warnNonNumeric : ui.warnNonNumericKept).replace(
        '{count}',
        count,
      );
    case 'stray-quote':
      return ui.warnStrayQuote.replace('{count}', count);
    case 'sql-injection-pattern':
      return ui.warnSqlInjection.replace('{count}', count);
    case 'oracle-chunked':
      return ui.warnOracleChunked
        .replace('{count}', count)
        .replace('{limit}', formatNumber(lang, options.chunkSize));
    case 'oracle-limit-exceeded':
      return ui.warnOracleLimitExceeded
        .replace('{count}', count)
        .replace('{limit}', formatNumber(lang, ORACLE_IN_LIMIT));
    case 'reverse-no-tokens':
      return ui.warnReverseNoTokens;
  }
}

function isInformationalWarning(code: WarningDetail['code']): boolean {
  return code === 'oracle-chunked' || code === 'stray-quote';
}

export default function App({ lang, ui, common }: AppProps) {
  const [options, setOptions] = useState<ConvertOptions>({ ...DEFAULT_OPTIONS });
  const [columnInput, setColumnInput] = useState<string>(SAMPLE_PRESETS.orders.text);
  const [reverseInput, setReverseInput] = useState<string>(SAMPLE_REVERSE_INPUT);
  const [chunkText, setChunkText] = useState<string>(String(DEFAULT_OPTIONS.chunkSize));
  const [wrapLinesText, setWrapLinesText] = useState<string>(String(DEFAULT_OPTIONS.itemsPerLine));

  const updateOption = <K extends keyof ConvertOptions>(key: K, value: ConvertOptions[K]) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const activeInput = options.direction === 'to-list' ? columnInput : reverseInput;

  const effectiveOptions = useMemo<ConvertOptions>(() => {
    const parsedChunk = chunkText.trim() === '' ? 0 : Number(chunkText);
    const parsedWrap = wrapLinesText.trim() === '' ? 0 : Number(wrapLinesText);
    return {
      ...options,
      chunkSize: Number.isNaN(parsedChunk) ? -1 : parsedChunk,
      itemsPerLine: Number.isNaN(parsedWrap) ? -1 : parsedWrap,
    };
  }, [options, chunkText, wrapLinesText]);

  const result = useMemo(
    () => convertList(activeInput, effectiveOptions),
    [activeInput, effectiveOptions],
  );

  const isSqlFormat =
    options.format === 'sql-in-string' ||
    options.format === 'sql-in-number' ||
    options.format === 'sql-values';
  const isSqlInFormat =
    options.format === 'sql-in-string' || options.format === 'sql-in-number';

  const handleDirectionChange = (next: Direction) => {
    updateOption('direction', next);
  };

  const handlePreset = (id: SamplePresetId) => {
    const preset = SAMPLE_PRESETS[id];
    setColumnInput(preset.text);
    setOptions((prev) => ({
      ...prev,
      direction: 'to-list',
      format: preset.suggestedFormat,
      caseTransform: id === 'emails' ? 'lower' : 'keep',
    }));
  };

  const handleSwap = () => {
    if (!result.ok || !result.output) return;
    if (options.direction === 'to-list') {
      setReverseInput(result.output);
      updateOption('direction', 'to-column');
    } else {
      setColumnInput(result.output);
      updateOption('direction', 'to-list');
    }
  };

  const handleReset = () => {
    setOptions((prev) => ({ ...DEFAULT_OPTIONS, direction: prev.direction }));
    setChunkText(String(DEFAULT_OPTIONS.chunkSize));
    setWrapLinesText(String(DEFAULT_OPTIONS.itemsPerLine));
  };

  const applyChunkPreset = (value: number) => {
    setChunkText(String(value));
    updateOption('chunkSize', value);
  };

  const downloadFileName =
    result.ok && result.extension === 'sql'
      ? 'sql-in-list.sql'
      : result.ok && result.extension === 'json'
        ? 'list-output.json'
        : result.ok && result.extension === 'html'
          ? 'list-items.html'
          : options.direction === 'to-column'
            ? 'clean-column.txt'
            : 'delimited-list.txt';

  return (
    <div className="split">
      <div className="stack">
        <div className="actions" role="tablist" aria-label={ui.directionGroupLabel}>
          <button
            type="button"
            role="tab"
            className={options.direction === 'to-list' ? 'btn primary' : 'btn'}
            aria-selected={options.direction === 'to-list'}
            onClick={() => handleDirectionChange('to-list')}
          >
            <IconTable size={18} aria-hidden />
            {ui.modeToList}
          </button>
          <button
            type="button"
            role="tab"
            className={options.direction === 'to-column' ? 'btn primary' : 'btn'}
            aria-selected={options.direction === 'to-column'}
            onClick={() => handleDirectionChange('to-column')}
          >
            <IconListDetails size={18} aria-hidden />
            {ui.modeToColumn}
          </button>
        </div>

        <div className="stack">
          <div className="row">
            <label htmlFor="col-csv-input">
              {options.direction === 'to-list' ? ui.inputColumnLabel : ui.inputListLabel}
            </label>
            <div className="actions">
              {options.direction === 'to-column' && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => setReverseInput(SAMPLE_REVERSE_INPUT)}
                >
                  {ui.loadReverseSample}
                </button>
              )}
              <button
                type="button"
                className="btn"
                disabled={!activeInput}
                onClick={() =>
                  options.direction === 'to-list' ? setColumnInput('') : setReverseInput('')
                }
              >
                <IconTrash size={16} aria-hidden />
                {ui.clear}
              </button>
            </div>
          </div>
          <textarea
            id="col-csv-input"
            dir="ltr"
            rows={8}
            spellCheck={false}
            placeholder={
              options.direction === 'to-list'
                ? ui.inputColumnPlaceholder
                : ui.inputListPlaceholder
            }
            value={activeInput}
            onChange={(e) =>
              options.direction === 'to-list'
                ? setColumnInput(e.target.value)
                : setReverseInput(e.target.value)
            }
          />
        </div>

        {options.direction === 'to-list' && (
          <div className="stack">
            <span className="meta">{ui.presetsLabel}</span>
            <div className="actions">
              <button type="button" className="btn" onClick={() => handlePreset('orders')}>
                {ui.presetOrders}
              </button>
              <button type="button" className="btn" onClick={() => handlePreset('emails')}>
                {ui.presetEmails}
              </button>
              <button type="button" className="btn" onClick={() => handlePreset('uuids')}>
                {ui.presetUuids}
              </button>
              <button type="button" className="btn" onClick={() => handlePreset('skus')}>
                {ui.presetSkus}
              </button>
            </div>
          </div>
        )}

        {options.direction === 'to-list' ? (
          <div className="panel stack">
            <label>
              {ui.formatLabel}
              <select
                value={options.format}
                onChange={(e) => updateOption('format', e.target.value as OutputFormat)}
              >
                <option value="sql-in-string">{ui.formatSqlInString}</option>
                <option value="sql-in-number">{ui.formatSqlInNumber}</option>
                <option value="sql-values">{ui.formatSqlValues}</option>
                <option value="delimited">{ui.formatDelimited}</option>
                <option value="json-array">{ui.formatJsonArray}</option>
                <option value="code-array">{ui.formatCodeArray}</option>
                <option value="regex">{ui.formatRegex}</option>
                <option value="graphql">{ui.formatGraphql}</option>
                <option value="html-li">{ui.formatHtmlLi}</option>
              </select>
            </label>

            {isSqlFormat && (
              <div className="pair">
                {options.format !== 'sql-in-number' && (
                  <label>
                    {ui.sqlDialectLabel}
                    <select
                      value={options.sqlDialect}
                      onChange={(e) => updateOption('sqlDialect', e.target.value as SqlDialect)}
                    >
                      <option value="ansi">{ui.dialectAnsi}</option>
                      <option value="mysql-backslash">{ui.dialectMysql}</option>
                    </select>
                  </label>
                )}

                {isSqlInFormat && (
                  <label>
                    {ui.sqlOperatorLabel}
                    <select
                      value={options.sqlOperator}
                      onChange={(e) => updateOption('sqlOperator', e.target.value as SqlOperator)}
                    >
                      <option value="IN">{ui.operatorIn}</option>
                      <option value="NOT IN">{ui.operatorNotIn}</option>
                    </select>
                  </label>
                )}
              </div>
            )}

            {isSqlInFormat && (
              <div className="stack">
                <div className="pair">
                  <label>
                    {ui.columnNameLabel}
                    <input
                      type="text"
                      dir="ltr"
                      placeholder={ui.columnNamePlaceholder}
                      value={options.columnName}
                      onChange={(e) => updateOption('columnName', e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.chunkSizeLabel}
                    <input
                      type="number"
                      min={0}
                      max={MAX_CHUNK_SIZE}
                      step={1}
                      dir="ltr"
                      value={chunkText}
                      onChange={(e) => setChunkText(e.target.value)}
                    />
                  </label>
                </div>
                <div className="actions">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => applyChunkPreset(1000)}
                  >
                    {ui.chunkPresetOracle}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => applyChunkPreset(2100)}
                  >
                    {ui.chunkPresetSqlServer}
                  </button>
                  <button type="button" className="btn" onClick={() => applyChunkPreset(0)}>
                    {ui.chunkPresetNone}
                  </button>
                </div>
                <p className="meta">{ui.chunkSizeHint}</p>
              </div>
            )}

            {options.format === 'delimited' && (
              <div className="pair">
                <label>
                  {ui.delimiterLabel}
                  <select
                    value={options.delimiterPreset}
                    onChange={(e) =>
                      updateOption('delimiterPreset', e.target.value as DelimiterPreset)
                    }
                  >
                    <option value="comma">{ui.delimComma}</option>
                    <option value="comma-space">{ui.delimCommaSpace}</option>
                    <option value="semicolon">{ui.delimSemicolon}</option>
                    <option value="pipe">{ui.delimPipe}</option>
                    <option value="tab">{ui.delimTab}</option>
                    <option value="space">{ui.delimSpace}</option>
                    <option value="custom">{ui.delimCustom}</option>
                  </select>
                </label>
                {options.delimiterPreset === 'custom' && (
                  <label>
                    {ui.customDelimiterLabel}
                    <input
                      type="text"
                      dir="ltr"
                      placeholder={ui.customDelimiterPlaceholder}
                      value={options.customDelimiter}
                      onChange={(e) => updateOption('customDelimiter', e.target.value)}
                    />
                  </label>
                )}
              </div>
            )}

            {options.format === 'delimited' && (
              <label>
                {ui.wrapLabel}
                <input
                  type="text"
                  dir="ltr"
                  placeholder={ui.wrapPlaceholder}
                  value={options.wrap}
                  onChange={(e) => updateOption('wrap', e.target.value)}
                />
              </label>
            )}
          </div>
        ) : (
          <div className="panel stack">
            <div className="pair">
              <label>
                {ui.reverseDelimiterLabel}
                <select
                  value={options.reverseDelimiter}
                  onChange={(e) =>
                    updateOption('reverseDelimiter', e.target.value as ReverseDelimiterPreset)
                  }
                >
                  <option value="auto">{ui.delimAuto}</option>
                  <option value="comma">{ui.delimComma}</option>
                  <option value="semicolon">{ui.delimSemicolon}</option>
                  <option value="pipe">{ui.delimPipe}</option>
                  <option value="tab">{ui.delimTab}</option>
                  <option value="space">{ui.delimSpace}</option>
                  <option value="custom">{ui.delimCustom}</option>
                </select>
              </label>
              {options.reverseDelimiter === 'custom' && (
                <label>
                  {ui.customDelimiterLabel}
                  <input
                    type="text"
                    dir="ltr"
                    placeholder={ui.customDelimiterPlaceholder}
                    value={options.reverseCustomDelimiter}
                    onChange={(e) => updateOption('reverseCustomDelimiter', e.target.value)}
                  />
                </label>
              )}
            </div>
            <label className="check">
              <input
                type="checkbox"
                checked={options.reverseUnwrapSql}
                onChange={(e) => updateOption('reverseUnwrapSql', e.target.checked)}
              />
              {ui.reverseUnwrapSqlLabel}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={options.reverseUnescapeSql}
                onChange={(e) => updateOption('reverseUnescapeSql', e.target.checked)}
              />
              {ui.reverseUnescapeSqlLabel}
            </label>
          </div>
        )}

        <div className="panel stack">
          <div className="row">
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={18} aria-hidden />
              {ui.pipelineHeading}
            </h2>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetOptions}
            </button>
          </div>

          <div className="pair">
            <label className="check">
              <input
                type="checkbox"
                checked={options.trim}
                onChange={(e) => updateOption('trim', e.target.checked)}
              />
              {ui.trimLabel}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={options.skipBlanks}
                onChange={(e) => updateOption('skipBlanks', e.target.checked)}
              />
              {ui.skipBlanksLabel}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={options.dedupe}
                onChange={(e) => updateOption('dedupe', e.target.checked)}
              />
              {ui.dedupeLabel}
            </label>
            {options.direction === 'to-list' && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={options.stripQuotes}
                  onChange={(e) => updateOption('stripQuotes', e.target.checked)}
                />
                {ui.stripQuotesLabel}
              </label>
            )}
          </div>

          {options.direction === 'to-list' && options.format === 'sql-in-number' && (
            <label className="check">
              <input
                type="checkbox"
                checked={options.skipInvalidNumbers}
                onChange={(e) => updateOption('skipInvalidNumbers', e.target.checked)}
              />
              {ui.skipInvalidNumbersLabel}
            </label>
          )}

          <div className="pair">
            <label>
              {ui.sortLabel}
              <select
                value={options.sort}
                onChange={(e) => updateOption('sort', e.target.value as SortMode)}
              >
                <option value="original">{ui.sortOriginal}</option>
                <option value="asc">{ui.sortAsc}</option>
                <option value="desc">{ui.sortDesc}</option>
                <option value="numeric-asc">{ui.sortNumericAsc}</option>
                <option value="numeric-desc">{ui.sortNumericDesc}</option>
                <option value="length-asc">{ui.sortLengthAsc}</option>
                <option value="length-desc">{ui.sortLengthDesc}</option>
              </select>
            </label>

            <label>
              {ui.caseLabel}
              <select
                value={options.caseTransform}
                onChange={(e) => updateOption('caseTransform', e.target.value as CaseTransform)}
              >
                <option value="keep">{ui.caseKeep}</option>
                <option value="upper">{ui.caseUpper}</option>
                <option value="lower">{ui.caseLower}</option>
              </select>
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.prefixLabel}
              <input
                type="text"
                dir="ltr"
                placeholder={ui.prefixPlaceholder}
                value={options.prefix}
                onChange={(e) => updateOption('prefix', e.target.value)}
              />
            </label>
            <label>
              {ui.suffixLabel}
              <input
                type="text"
                dir="ltr"
                placeholder={ui.suffixPlaceholder}
                value={options.suffix}
                onChange={(e) => updateOption('suffix', e.target.value)}
              />
            </label>
          </div>

          {options.direction === 'to-list' &&
            options.format !== 'regex' &&
            options.format !== 'html-li' && (
              <div className="stack">
                <label>
                  {ui.itemsPerLineLabel}
                  <input
                    type="number"
                    min={0}
                    max={MAX_ITEMS_PER_LINE}
                    step={1}
                    dir="ltr"
                    value={wrapLinesText}
                    onChange={(e) => setWrapLinesText(e.target.value)}
                  />
                </label>
                <p className="meta">{ui.itemsPerLineHint}</p>
              </div>
            )}
        </div>

        <p className="meta">{ui.privacyNote}</p>
      </div>

      <div className="panel stack" aria-live="polite">
        <div className="pair">
          <div className="stat">
            <span>{ui.statInputLines}</span>
            <strong>{result.ok ? formatNumber(lang, result.stats.inputLines) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statValidItems}</span>
            <strong>{result.ok ? formatNumber(lang, result.stats.validItems) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statBlanksSkipped}</span>
            <strong>{result.ok ? formatNumber(lang, result.stats.blanksSkipped) : '—'}</strong>
          </div>
          <div className="stat">
            <span>{ui.statDuplicatesRemoved}</span>
            <strong>
              {result.ok ? formatNumber(lang, result.stats.duplicatesRemoved) : '—'}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statChunksGenerated}</span>
            <strong>
              {result.ok ? formatNumber(lang, result.stats.chunksGenerated) : '—'}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statOutputChars}</span>
            <strong>{result.ok ? formatNumber(lang, result.stats.outputChars) : '—'}</strong>
          </div>
        </div>

        <div className="stack">
          <h2>{options.direction === 'to-list' ? ui.outputHeadingList : ui.outputHeadingColumn}</h2>

          {!result.ok ? (
            <p role="alert">{getErrorMessage(result.error, ui)}</p>
          ) : !result.output ? (
            <p className="meta">
              {options.direction === 'to-list' ? ui.emptyPromptList : ui.emptyPromptColumn}
            </p>
          ) : (
            <pre
              dir="ltr"
              className="output"
              style={{ overflowX: 'auto', maxHeight: '26rem', whiteSpace: 'pre-wrap' }}
            >
              {result.output}
            </pre>
          )}

          <div className="actions">
            <Copy common={common} text={result.ok ? result.output : ''} />
            <Download
              common={common}
              text={result.ok ? result.output : ''}
              name={downloadFileName}
              type={result.ok ? result.mimeType : 'text/plain'}
            />
            <button
              type="button"
              className="btn"
              disabled={!result.ok || !result.output}
              onClick={handleSwap}
            >
              <IconArrowsExchange size={18} aria-hidden />
              {ui.swapLabel}
            </button>
          </div>
        </div>

        {result.ok && result.warnings.length > 0 && (
          <div className="stack">
            <h3>{ui.warningsHeading}</h3>
            {result.warnings.map((warning) => {
              const info = isInformationalWarning(warning.code);
              const Icon = info ? IconInfoCircle : IconAlertTriangle;
              const showSamples =
                warning.samples.length > 0 &&
                warning.code !== 'oracle-chunked' &&
                warning.code !== 'oracle-limit-exceeded';
              return (
                <div
                  key={warning.code}
                  role={info ? 'status' : 'alert'}
                  className="panel stack"
                  style={{ padding: '0.75rem 0.9rem' }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                    <Icon size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                    <span>{getWarningMessage(warning, options, lang, ui)}</span>
                  </div>
                  {showSamples && (
                    <div className="meta" dir="ltr">
                      {ui.warningSamplesLabel}{' '}
                      <code>{warning.samples.join('  |  ')}</code>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
