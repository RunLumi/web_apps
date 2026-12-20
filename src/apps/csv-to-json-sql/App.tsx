import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { IconUpload } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  MAX_BATCH_SIZE,
  MAX_INPUT_BYTES,
  SAMPLE_CSV,
  convertCsv,
  parseCsv,
  type ConvertErrorCode,
  type DelimiterOption,
  type JsonIndent,
  type OutputFormat,
  type SqlDialect,
} from './converter';

function formatDelimiterLabel(delim: string, ui: Record<string, string>): string {
  switch (delim) {
    case ',':
      return ui.delimiterLabelComma;
    case ';':
      return ui.delimiterLabelSemicolon;
    case '\t':
      return ui.delimiterLabelTab;
    case '|':
      return ui.delimiterLabelPipe;
    case ' ':
      return ui.delimiterLabelSpace;
    default:
      return delim;
  }
}

function interpolate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(value));
  }
  return out;
}

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState(SAMPLE_CSV);
  const [delimiter, setDelimiter] = useState<DelimiterOption>('auto');
  const [customDelimiter, setCustomDelimiter] = useState(':');
  const [hasHeader, setHasHeader] = useState(true);
  const [trimCells, setTrimCells] = useState(true);
  const [skipEmptyLines, setSkipEmptyLines] = useState(true);
  const [inferTypes, setInferTypes] = useState(true);
  const [preserveLeadingZeros, setPreserveLeadingZeros] = useState(true);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('json-objects');
  const [jsonIndent, setJsonIndent] = useState<JsonIndent>(2);
  const [keyColumn, setKeyColumn] = useState('');
  const [sqlDialect, setSqlDialect] = useState<SqlDialect>('postgresql');
  const [tableName, setTableName] = useState('users');
  const [batchSizeRaw, setBatchSizeRaw] = useState('1');
  const [includeCreateTable, setIncludeCreateTable] = useState(true);
  const [fileError, setFileError] = useState<'size' | 'read' | ''>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const detectedHeaders = useMemo(() => {
    if (!source.trim()) return [] as string[];
    const parsed = parseCsv(source, {
      delimiter,
      customDelimiter,
      hasHeader,
      trimCells,
      skipEmptyLines,
    });
    if (!parsed.ok || parsed.rows.length === 0) return [] as string[];
    let colCount = 0;
    for (const row of parsed.rows) {
      if (row.length > colCount) colCount = row.length;
    }
    const used = new Set<string>();
    const out: string[] = [];
    for (let c = 0; c < colCount; c++) {
      const candidate = hasHeader ? (parsed.rows[0][c] ?? '').trim() : '';
      const base = candidate.length > 0 ? candidate : `col_${c + 1}`;
      let name = base;
      let suffix = 2;
      while (used.has(name)) {
        name = `${base}_${suffix}`;
        suffix++;
      }
      used.add(name);
      out.push(name);
    }
    return out;
  }, [source, delimiter, customDelimiter, hasHeader, trimCells, skipEmptyLines]);

  const effectiveKeyColumn = detectedHeaders.includes(keyColumn)
    ? keyColumn
    : (detectedHeaders[0] ?? '');

  const result = useMemo(() => {
    if (!source.trim()) return null;
    const parsedBatch = Number(batchSizeRaw);
    const batchSize =
      outputFormat === 'sql'
        ? batchSizeRaw.trim() === ''
          ? NaN
          : parsedBatch
        : 1;

    return convertCsv(source, {
      delimiter,
      customDelimiter,
      hasHeader,
      trimCells,
      skipEmptyLines,
      inferTypes,
      preserveLeadingZeros,
      outputFormat,
      jsonIndent,
      keyColumn: effectiveKeyColumn,
      sqlDialect,
      tableName,
      batchSize,
      includeCreateTable,
    });
  }, [
    source,
    delimiter,
    customDelimiter,
    hasHeader,
    trimCells,
    skipEmptyLines,
    inferTypes,
    preserveLeadingZeros,
    outputFormat,
    jsonIndent,
    effectiveKeyColumn,
    sqlDialect,
    tableName,
    batchSizeRaw,
    includeCreateTable,
  ]);

  const errorMessages: Record<ConvertErrorCode, string> = {
    empty: ui.errorEmpty,
    'limit-bytes': ui.errorLimitBytes,
    'limit-rows': ui.errorLimitRows,
    'limit-columns': ui.errorLimitColumns,
    'limit-cells': ui.errorLimitCells,
    'unclosed-quote': ui.errorUnclosedQuote,
    'invalid-delimiter': ui.errorInvalidDelimiter,
    'no-columns': ui.errorNoColumns,
    'missing-key-column': ui.errorMissingKeyColumn,
    'invalid-batch-size': ui.errorInvalidBatchSize,
    'invalid-table-name': ui.errorInvalidTableName,
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileError('');

    if (file.size > MAX_INPUT_BYTES) {
      setFileError('size');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSource(reader.result);
      } else {
        setFileError('read');
      }
    };
    reader.onerror = () => setFileError('read');
    reader.readAsText(file, 'utf-8');
  };

  const downloadName =
    outputFormat === 'sql'
      ? `${(tableName.trim().replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'export')}.sql`
      : 'data.json';

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <div className="row">
            <h2>{ui.inputHeading}</h2>
            <div className="actions">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
                hidden
                onChange={handleFileChange}
              />
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={18} aria-hidden />
                {ui.uploadCsv}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setFileError('');
                  setSource(SAMPLE_CSV);
                }}
              >
                {ui.loadSample}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!source}
                onClick={() => {
                  setFileError('');
                  setSource('');
                }}
              >
                {ui.clear}
              </button>
            </div>
          </div>

          {fileError && (
            <p role="alert">
              {fileError === 'size' ? ui.errorFileSize : ui.errorFileRead}
            </p>
          )}

          <textarea
            aria-label={ui.inputLabel}
            dir="ltr"
            spellCheck={false}
            rows={10}
            placeholder={ui.inputPlaceholder}
            value={source}
            onChange={(e) => {
              setFileError('');
              setSource(e.target.value);
            }}
          />

          <div className="panel stack">
            <h3>{ui.parsingOptions}</h3>
            <div className="pair">
              <label>
                {ui.delimiter}
                <select
                  value={delimiter}
                  onChange={(e) => setDelimiter(e.target.value as DelimiterOption)}
                >
                  <option value="auto">{ui.delimiterAuto}</option>
                  <option value=",">{ui.delimiterComma}</option>
                  <option value=";">{ui.delimiterSemicolon}</option>
                  <option value={'\t'}>{ui.delimiterTab}</option>
                  <option value="|">{ui.delimiterPipe}</option>
                  <option value="custom">{ui.delimiterCustom}</option>
                </select>
              </label>

              {delimiter === 'custom' && (
                <label>
                  {ui.customDelimiterLabel}
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={1}
                    placeholder={ui.customDelimiterPlaceholder}
                    value={customDelimiter}
                    onChange={(e) => setCustomDelimiter(e.target.value)}
                  />
                </label>
              )}
            </div>

            <div className="pair">
              <label className="check">
                <input
                  type="checkbox"
                  checked={hasHeader}
                  onChange={(e) => setHasHeader(e.target.checked)}
                />
                {ui.hasHeader}
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={trimCells}
                  onChange={(e) => setTrimCells(e.target.checked)}
                />
                {ui.trimCells}
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={skipEmptyLines}
                  onChange={(e) => setSkipEmptyLines(e.target.checked)}
                />
                {ui.skipEmptyLines}
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={inferTypes}
                  onChange={(e) => setInferTypes(e.target.checked)}
                />
                {ui.inferTypes}
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={preserveLeadingZeros}
                  disabled={!inferTypes}
                  onChange={(e) => setPreserveLeadingZeros(e.target.checked)}
                />
                {ui.preserveLeadingZeros}
              </label>
            </div>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.outputHeading}</h2>

          <div className="pair">
            <label>
              {ui.outputFormat}
              <select
                value={outputFormat}
                onChange={(e) => setOutputFormat(e.target.value as OutputFormat)}
              >
                <option value="json-objects">{ui.formatJsonObjects}</option>
                <option value="json-arrays">{ui.formatJsonArrays}</option>
                <option value="json-keyed">{ui.formatJsonKeyed}</option>
                <option value="sql">{ui.formatSql}</option>
              </select>
            </label>

            {outputFormat !== 'sql' ? (
              <label>
                {ui.jsonIndent}
                <select
                  value={String(jsonIndent)}
                  onChange={(e) => setJsonIndent(Number(e.target.value) as JsonIndent)}
                >
                  <option value="2">{ui.indent2}</option>
                  <option value="4">{ui.indent4}</option>
                  <option value="0">{ui.indentMinified}</option>
                </select>
              </label>
            ) : (
              <label>
                {ui.sqlDialect}
                <select
                  value={sqlDialect}
                  onChange={(e) => setSqlDialect(e.target.value as SqlDialect)}
                >
                  <option value="postgresql">{ui.dialectPostgresql}</option>
                  <option value="mysql">{ui.dialectMysql}</option>
                  <option value="sqlite">{ui.dialectSqlite}</option>
                  <option value="sqlserver">{ui.dialectSqlserver}</option>
                </select>
              </label>
            )}
          </div>

          {outputFormat === 'json-keyed' && detectedHeaders.length > 0 && (
            <label>
              {ui.keyColumn}
              <select
                value={effectiveKeyColumn}
                onChange={(e) => setKeyColumn(e.target.value)}
              >
                {detectedHeaders.map((header) => (
                  <option key={header} value={header}>
                    {header}
                  </option>
                ))}
              </select>
            </label>
          )}

          {outputFormat === 'sql' && (
            <>
              <div className="pair">
                <label>
                  {ui.tableName}
                  <input
                    type="text"
                    dir="ltr"
                    placeholder={ui.tableNamePlaceholder}
                    value={tableName}
                    onChange={(e) => setTableName(e.target.value)}
                  />
                </label>
                <label>
                  {ui.batchSize}
                  <input
                    type="number"
                    dir="ltr"
                    min={1}
                    max={MAX_BATCH_SIZE}
                    step={1}
                    value={batchSizeRaw}
                    onChange={(e) => setBatchSizeRaw(e.target.value)}
                  />
                </label>
              </div>
              <label className="check">
                <input
                  type="checkbox"
                  checked={includeCreateTable}
                  onChange={(e) => setIncludeCreateTable(e.target.checked)}
                />
                {ui.includeCreateTable}
              </label>
            </>
          )}

          <div aria-live="polite" className="stack">
            {!result ? (
              <p className="meta">{ui.emptyPrompt}</p>
            ) : !result.ok ? (
              <p role="alert">{errorMessages[result.error]}</p>
            ) : (
              <>
                {result.warnings.duplicateKeys > 0 && (
                  <p className="meta">
                    {interpolate(ui.warningDuplicateKeys, {
                      count: formatNumber(lang, result.warnings.duplicateKeys),
                    })}
                  </p>
                )}
                {outputFormat === 'sql' && result.warnings.sanitizedColumns && (
                  <p className="meta">{ui.warningSanitizedColumns}</p>
                )}
                {result.warnings.raggedRows > 0 && (
                  <p className="meta">
                    {interpolate(ui.warningRaggedRows, {
                      count: formatNumber(lang, result.warnings.raggedRows),
                    })}
                  </p>
                )}
                <pre dir="ltr" className="output">
                  {result.output}
                </pre>
              </>
            )}
          </div>

          <div className="actions">
            <Copy common={common} text={result?.ok ? result.output : ''} />
            <Download
              common={common}
              text={result?.ok ? result.output : ''}
              name={downloadName}
              type={result?.ok ? result.mimeType : 'text/plain'}
            />
          </div>
        </div>
      </div>

      {result?.ok && (
        <div className="stack">
          <div className="panel stack">
            <h3>{ui.statsHeading}</h3>
            <div className="pair">
              <div className="stat">
                <span>{ui.statRows}</span>
                <strong>{formatNumber(lang, result.stats.rows)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statColumns}</span>
                <strong>{formatNumber(lang, result.stats.columns)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statOutputLines}</span>
                <strong>{formatNumber(lang, result.stats.outputLines)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statOutputBytes}</span>
                <strong>
                  {formatNumber(lang, result.stats.outputBytes)} {ui.bytesUnit}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statDelimiter}</span>
                <strong>{formatDelimiterLabel(result.stats.detectedDelimiter, ui)}</strong>
              </div>
            </div>
          </div>

          <div className="panel stack">
            <div className="row">
              <h3>{ui.previewHeading}</h3>
              {result.stats.rows > 0 && (
                <p className="meta">
                  {interpolate(ui.previewHint, {
                    shown: formatNumber(lang, result.previewRows.length),
                    total: formatNumber(lang, result.stats.rows),
                  })}
                </p>
              )}
            </div>

            {result.previewRows.length === 0 ? (
              <p className="meta">{ui.noDataRows}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.rowNumber}</th>
                      {result.headers.map((header) => (
                        <th key={header}>{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.previewRows.map((row, rowIdx) => (
                      <tr key={rowIdx}>
                        <td>{formatNumber(lang, rowIdx + 1)}</td>
                        {row.map((cell, colIdx) => {
                          const typed = result.typedRows[rowIdx]?.[colIdx];
                          return (
                            <td key={colIdx}>
                              {inferTypes && typed === null ? (
                                <span className="meta">{ui.nullValue}</span>
                              ) : (
                                cell
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
