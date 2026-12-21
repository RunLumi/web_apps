import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
  IconArrowsExchange,
  IconCheck,
  IconCode,
  IconInfoCircle,
  IconPlus,
  IconRefresh,
  IconTable,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  MAX_COLS,
  MAX_ROWS,
  addColumn,
  addRow,
  clearEmptyRows,
  createEmptyTable,
  cycleAlignment,
  exportTable,
  getExportExtension,
  getExportMimeType,
  getTableStats,
  importTable,
  moveColumn,
  moveRow,
  parseMarkdownTable,
  removeColumn,
  removeRow,
  setAlignment,
  setCell,
  sortByColumn,
  transposeTable,
  type Alignment,
  type BoxStyle,
  type DetectedFormat,
  type ExportFormat,
  type ImportFormat,
  type ParseErrorCode,
  type SortDirection,
  type TableData,
} from './mdTable';

type OutputTab = 'code' | 'preview';
type FormatGroup = 'pretty' | 'compact' | 'box' | 'html' | 'csv' | 'json';

function parsePreset(markdown: string): TableData {
  const result = parseMarkdownTable(markdown);
  if (result.ok) return result.table;
  return createEmptyTable(3, 3, true);
}

function alignmentMarkerText(alignment: Alignment): string {
  if (alignment === 'center') return ':-:';
  if (alignment === 'right') return '--:';
  return ':--';
}

function errorMessageForCode(code: ParseErrorCode, ui: AppProps['ui']): string {
  switch (code) {
    case 'empty':
      return ui.errorEmpty;
    case 'tooLarge':
      return ui.errorTooLarge;
    case 'tooManyRows':
      return ui.errorTooManyRows;
    case 'tooManyCols':
      return ui.errorTooManyCols;
    case 'invalidJson':
      return ui.errorInvalidJson;
    case 'invalidTable':
      return ui.errorInvalidTable;
  }
}

function detectedFormatLabel(detected: DetectedFormat, ui: AppProps['ui']): string {
  switch (detected) {
    case 'markdown':
      return ui.importMarkdown;
    case 'tsv':
      return ui.importTsv;
    case 'csv':
      return ui.importCsv;
    case 'json':
      return ui.importJson;
  }
}

function renderMultilineText(value: string, convertNewlines: boolean) {
  if (!convertNewlines) return value.replace(/\r\n?/g, '\n').replace(/\n/g, ' ');
  const parts = value.replace(/\r\n?/g, '\n').split('\n');
  if (parts.length === 1) return parts[0];
  return parts.map((part, idx) => (
    <span key={idx}>
      {idx > 0 && <br />}
      {part}
    </span>
  ));
}

function formatStatLine(
  lang: AppProps['lang'],
  rows: number,
  cols: number,
  cells: number,
  chars: number,
  maxWidth: number,
  ui: AppProps['ui'],
): string {
  return [
    `${formatNumber(lang, rows)} ${ui.statRows}`,
    `${formatNumber(lang, cols)} ${ui.statCols}`,
    `${formatNumber(lang, cells)} ${ui.statCells}`,
    `${formatNumber(lang, chars)} ${ui.statChars}`,
    `${ui.statMaxWidth}: ${formatNumber(lang, maxWidth)}`,
  ].join(' · ');
}

export default function App({ lang, ui, common }: AppProps) {
  const [table, setTable] = useState<TableData>(() => parsePreset(ui.presetFeaturesData));
  const [formatGroup, setFormatGroup] = useState<FormatGroup>('pretty');
  const [csvDelimiter, setCsvDelimiter] = useState<',' | '\t'>(',');
  const [boxStyle, setBoxStyle] = useState<BoxStyle>('unicode');
  const [escapePipes, setEscapePipes] = useState(true);
  const [convertNewlines, setConvertNewlines] = useState(true);
  const [trimCells, setTrimCells] = useState(true);
  const [indentJson, setIndentJson] = useState(true);
  const [prettyHtml, setPrettyHtml] = useState(true);
  const [outputTab, setOutputTab] = useState<OutputTab>('code');

  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importFormat, setImportFormat] = useState<ImportFormat>('auto');
  const [importError, setImportError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [lastSort, setLastSort] = useState<{ col: number; dir: SortDirection } | null>(null);

  const exportFormat: ExportFormat = formatGroup === 'csv' && csvDelimiter === '\t' ? 'tsv' : formatGroup;

  const outputText = useMemo(
    () =>
      exportTable(table, exportFormat, {
        escapePipes,
        convertNewlines,
        trimCells,
        boxStyle,
        indentJson,
        prettyHtml,
        csvDelimiter,
      }),
    [table, exportFormat, escapePipes, convertNewlines, trimCells, boxStyle, indentJson, prettyHtml, csvDelimiter],
  );

  const stats = useMemo(() => getTableStats(table, outputText), [table, outputText]);

  const colCount = table.alignments.length;
  const rowCount = table.rows.length;
  const fileName = `${ui.filenameBase}.${getExportExtension(exportFormat)}`;
  const mimeType = getExportMimeType(exportFormat);

  const alignmentLabel = (alignment: Alignment): string => {
    if (alignment === 'center') return ui.alignCenter;
    if (alignment === 'right') return ui.alignRight;
    return ui.alignLeft;
  };

  const applyPreset = (markdown: string) => {
    setTable(parsePreset(markdown));
    setLastSort(null);
    setImportError('');
    setStatusMessage('');
  };

  const handleImport = () => {
    const result = importTable(importText, importFormat);
    if (!result.ok) {
      setImportError(errorMessageForCode(result.error, ui));
      setStatusMessage('');
      return;
    }
    setTable(result.table);
    setLastSort(null);
    setImportError('');
    setStatusMessage(`${ui.importSuccessPrefix} ${detectedFormatLabel(result.detected, ui)}`);
    setShowImport(false);
  };

  const handleClearEmptyRows = () => {
    const before = table.rows.length;
    const next = clearEmptyRows(table);
    const removed = before - next.rows.length;
    setTable(next);
    setStatusMessage(
      removed > 0 ? `${ui.emptyRowsRemoved} ${formatNumber(lang, removed)}` : ui.noEmptyRows,
    );
  };

  const handleSort = (colIdx: number) => {
    const nextDir: SortDirection =
      lastSort && lastSort.col === colIdx && lastSort.dir === 'asc' ? 'desc' : 'asc';
    setTable((prev) => sortByColumn(prev, colIdx, nextDir, 'auto'));
    setLastSort({ col: colIdx, dir: nextDir });
  };

  const presets = [
    { id: 'features', label: ui.presetFeatures, data: ui.presetFeaturesData },
    { id: 'api', label: ui.presetApi, data: ui.presetApiData },
    { id: 'budget', label: ui.presetBudget, data: ui.presetBudgetData },
    { id: 'cjk', label: ui.presetCjk, data: ui.presetCjkData },
  ];

  const formatTabs: { id: FormatGroup; label: string }[] = [
    { id: 'pretty', label: ui.fmtPretty },
    { id: 'compact', label: ui.fmtCompact },
    { id: 'box', label: ui.fmtBox },
    { id: 'html', label: ui.fmtHtml },
    { id: 'csv', label: ui.fmtCsv },
    { id: 'json', label: ui.fmtJson },
  ];

  const headerPreviewRow = table.hasHeader ? table.rows[0] : null;
  const bodyPreviewRows = table.hasHeader ? table.rows.slice(1) : table.rows;

  const miniBtnStyle = {
    padding: '0.2rem 0.4rem',
    minWidth: '1.75rem',
    minHeight: '1.75rem',
    fontSize: '0.78rem',
    lineHeight: 1,
  } as const;

  return (
    <div className="stack">
      {/* Presets & Import toggle */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <span className="meta" style={{ alignSelf: 'center', marginInlineEnd: '0.25rem' }}>
              {ui.presetsHeading}:
            </span>
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                onClick={() => applyPreset(preset.data)}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={showImport ? 'btn primary' : 'btn'}
            aria-expanded={showImport}
            onClick={() => {
              setShowImport((prev) => !prev);
              setImportError('');
            }}
          >
            {showImport ? <IconX size={16} aria-hidden /> : <IconUpload size={16} aria-hidden />}
            {showImport ? ui.importClose : ui.importToggle}
          </button>
        </div>

        {showImport && (
          <div className="stack" style={{ paddingTop: '0.5rem', borderTop: '1px solid var(--border, #e5e7eb)' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.importHeading}</h2>
              <label className="row" style={{ gap: '0.5rem', alignItems: 'center' }}>
                <span className="meta">{ui.importFormatLabel}</span>
                <select
                  aria-label={ui.importFormatLabel}
                  value={importFormat}
                  onChange={(e) => setImportFormat(e.target.value as ImportFormat)}
                >
                  <option value="auto">{ui.importAuto}</option>
                  <option value="markdown">{ui.importMarkdown}</option>
                  <option value="tsv">{ui.importTsv}</option>
                  <option value="csv">{ui.importCsv}</option>
                  <option value="json">{ui.importJson}</option>
                </select>
              </label>
            </div>
            <textarea
              aria-label={ui.importLabel}
              rows={6}
              spellCheck={false}
              dir="ltr"
              placeholder={ui.importPlaceholder}
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                if (importError) setImportError('');
              }}
              style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
            />
            {importError && (
              <p role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                <IconAlertTriangle size={16} aria-hidden />
                {importError}
              </p>
            )}
            <div className="actions">
              <button type="button" className="btn primary" onClick={handleImport}>
                <IconCheck size={16} aria-hidden />
                {ui.importApply}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setImportText('');
                  setImportError('');
                }}
              >
                <IconTrash size={16} aria-hidden />
                {ui.importClear}
              </button>
            </div>
          </div>
        )}

        {statusMessage && (
          <p className="meta" aria-live="polite" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', margin: 0 }}>
            <IconInfoCircle size={15} aria-hidden />
            {statusMessage}
          </p>
        )}
      </div>

      {/* Spreadsheet Grid Editor */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
            <IconTable size={20} aria-hidden />
            {ui.editorHeading}
          </h2>
          <label className="check" style={{ margin: 0 }}>
            <input
              type="checkbox"
              checked={table.hasHeader}
              onChange={(e) => setTable((prev) => ({ ...prev, hasHeader: e.target.checked }))}
            />
            {ui.toggleHeader}
          </label>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
          <button
            type="button"
            className="btn"
            disabled={rowCount >= MAX_ROWS}
            onClick={() => setTable((prev) => addRow(prev))}
          >
            <IconPlus size={16} aria-hidden />
            {ui.addRow}
          </button>
          <button
            type="button"
            className="btn"
            disabled={colCount >= MAX_COLS}
            onClick={() => setTable((prev) => addColumn(prev))}
          >
            <IconPlus size={16} aria-hidden />
            {ui.addCol}
          </button>
          <button
            type="button"
            className="btn"
            disabled={colCount > MAX_ROWS || rowCount > MAX_COLS}
            onClick={() => {
              setTable((prev) => transposeTable(prev));
              setLastSort(null);
            }}
          >
            <IconArrowsExchange size={16} aria-hidden />
            {ui.transpose}
          </button>
          <button type="button" className="btn" onClick={handleClearEmptyRows}>
            <IconRefresh size={16} aria-hidden />
            {ui.clearEmptyRows}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setTable(createEmptyTable(3, 3, table.hasHeader));
              setLastSort(null);
              setStatusMessage('');
            }}
          >
            <IconTrash size={16} aria-hidden />
            {ui.resetGrid}
          </button>
        </div>

        <div className="table-scroll" style={{ maxWidth: '100%' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ minWidth: '5.5rem', verticalAlign: 'bottom', padding: '0.4rem' }}>
                  <span className="meta">
                    {formatNumber(lang, rowCount)}×{formatNumber(lang, colCount)}
                  </span>
                </th>
                {table.alignments.map((align, colIdx) => {
                  const isSorted = lastSort?.col === colIdx;
                  return (
                    <th
                      key={colIdx}
                      style={{
                        minWidth: '9.5rem',
                        verticalAlign: 'top',
                        padding: '0.35rem',
                      }}
                    >
                      <div className="stack" style={{ gap: '0.3rem' }}>
                        <div className="row" style={{ gap: '0.25rem', justifyContent: 'space-between' }}>
                          <span className="meta">
                            {ui.colPrefix} {formatNumber(lang, colIdx + 1)}
                          </span>
                          <button
                            type="button"
                            className="btn"
                            style={miniBtnStyle}
                            aria-label={`${ui.alignPrefix} ${ui.colPrefix} ${colIdx + 1}: ${alignmentLabel(align)}`}
                            title={`${ui.alignPrefix}: ${alignmentLabel(align)}`}
                            onClick={() =>
                              setTable((prev) => setAlignment(prev, colIdx, cycleAlignment(align)))
                            }
                          >
                            <code dir="ltr">{alignmentMarkerText(align)}</code>
                          </button>
                        </div>
                        <div className="actions" style={{ gap: '0.2rem', flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            className="btn"
                            style={miniBtnStyle}
                            aria-label={`${ui.colPrefix} ${colIdx + 1}: ${
                              isSorted && lastSort.dir === 'asc' ? ui.sortDesc : ui.sortAsc
                            }`}
                            title={isSorted && lastSort.dir === 'asc' ? ui.sortDesc : ui.sortAsc}
                            onClick={() => handleSort(colIdx)}
                          >
                            {isSorted && lastSort.dir === 'desc' ? (
                              <IconArrowDown size={13} aria-hidden />
                            ) : (
                              <IconArrowUp size={13} aria-hidden />
                            )}
                          </button>
                          <button
                            type="button"
                            className="btn"
                            style={miniBtnStyle}
                            disabled={colIdx === 0}
                            aria-label={`${ui.moveColLeft} ${colIdx + 1}`}
                            title={ui.moveColLeft}
                            onClick={() => setTable((prev) => moveColumn(prev, colIdx, colIdx - 1))}
                          >
                            <IconArrowLeft size={13} aria-hidden />
                          </button>
                          <button
                            type="button"
                            className="btn"
                            style={miniBtnStyle}
                            disabled={colIdx === colCount - 1}
                            aria-label={`${ui.moveColRight} ${colIdx + 1}`}
                            title={ui.moveColRight}
                            onClick={() => setTable((prev) => moveColumn(prev, colIdx, colIdx + 1))}
                          >
                            <IconArrowRight size={13} aria-hidden />
                          </button>
                          <button
                            type="button"
                            className="btn"
                            style={miniBtnStyle}
                            disabled={colCount >= MAX_COLS}
                            aria-label={`${ui.addColRight} ${colIdx + 1}`}
                            title={ui.addColRight}
                            onClick={() => setTable((prev) => addColumn(prev, colIdx + 1))}
                          >
                            <IconPlus size={13} aria-hidden />
                          </button>
                          <button
                            type="button"
                            className="btn"
                            style={miniBtnStyle}
                            disabled={colCount <= 1}
                            aria-label={`${ui.removeCol} ${colIdx + 1}`}
                            title={ui.removeCol}
                            onClick={() => setTable((prev) => removeColumn(prev, colIdx))}
                          >
                            <IconTrash size={13} aria-hidden />
                          </button>
                        </div>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, rowIdx) => {
                const isHeaderRow = table.hasHeader && rowIdx === 0;
                const rowDisplayLabel = isHeaderRow
                  ? ui.headerRowLabel
                  : formatNumber(lang, table.hasHeader ? rowIdx : rowIdx + 1);
                return (
                  <tr key={rowIdx}>
                    <td style={{ padding: '0.35rem', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                      <div className="stack" style={{ gap: '0.2rem', alignItems: 'flex-start' }}>
                        <strong className="meta" style={{ fontSize: '0.8rem' }}>
                          {isHeaderRow ? rowDisplayLabel : `${ui.rowPrefix} ${rowDisplayLabel}`}
                        </strong>
                        <div className="actions" style={{ gap: '0.15rem', flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            className="btn"
                            style={miniBtnStyle}
                            disabled={rowIdx === 0}
                            aria-label={`${ui.moveRowUp} ${rowIdx + 1}`}
                            title={ui.moveRowUp}
                            onClick={() => setTable((prev) => moveRow(prev, rowIdx, rowIdx - 1))}
                          >
                            <IconArrowUp size={12} aria-hidden />
                          </button>
                          <button
                            type="button"
                            className="btn"
                            style={miniBtnStyle}
                            disabled={rowIdx === rowCount - 1}
                            aria-label={`${ui.moveRowDown} ${rowIdx + 1}`}
                            title={ui.moveRowDown}
                            onClick={() => setTable((prev) => moveRow(prev, rowIdx, rowIdx + 1))}
                          >
                            <IconArrowDown size={12} aria-hidden />
                          </button>
                          <button
                            type="button"
                            className="btn"
                            style={miniBtnStyle}
                            disabled={rowCount >= MAX_ROWS}
                            aria-label={`${ui.addRowBelow} ${rowIdx + 1}`}
                            title={ui.addRowBelow}
                            onClick={() => setTable((prev) => addRow(prev, rowIdx + 1))}
                          >
                            <IconPlus size={12} aria-hidden />
                          </button>
                          <button
                            type="button"
                            className="btn"
                            style={miniBtnStyle}
                            disabled={rowCount <= 1}
                            aria-label={`${ui.removeRow} ${rowIdx + 1}`}
                            title={ui.removeRow}
                            onClick={() => setTable((prev) => removeRow(prev, rowIdx))}
                          >
                            <IconTrash size={12} aria-hidden />
                          </button>
                        </div>
                      </div>
                    </td>
                    {row.map((cell, colIdx) => (
                      <td key={colIdx} style={{ padding: '0.3rem', verticalAlign: 'top' }}>
                        <textarea
                          aria-label={`${ui.cellLabel} ${rowIdx + 1},${colIdx + 1}`}
                          rows={1}
                          value={cell}
                          onChange={(e) =>
                            setTable((prev) => setCell(prev, rowIdx, colIdx, e.target.value))
                          }
                          style={{
                            width: '100%',
                            minWidth: '7.5rem',
                            minHeight: '2.25rem',
                            resize: 'vertical',
                            textAlign: table.alignments[colIdx],
                            fontWeight: isHeaderRow ? 600 : 400,
                            padding: '0.35rem 0.5rem',
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Formatting Options */}
      <div className="panel stack">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontSize: '1.05rem' }}>
          <IconAdjustments size={18} aria-hidden />
          {ui.optionsHeading}
        </h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem 1.25rem' }}>
          <label className="check" style={{ margin: 0 }}>
            <input
              type="checkbox"
              checked={escapePipes}
              onChange={(e) => setEscapePipes(e.target.checked)}
            />
            {ui.escapePipes}
          </label>
          <label className="check" style={{ margin: 0 }}>
            <input
              type="checkbox"
              checked={convertNewlines}
              onChange={(e) => setConvertNewlines(e.target.checked)}
            />
            {ui.convertNewlines}
          </label>
          <label className="check" style={{ margin: 0 }}>
            <input
              type="checkbox"
              checked={trimCells}
              onChange={(e) => setTrimCells(e.target.checked)}
            />
            {ui.trimCells}
          </label>
          {formatGroup === 'box' && (
            <div className="actions" style={{ gap: '0.35rem' }}>
              <button
                type="button"
                className={boxStyle === 'unicode' ? 'btn primary' : 'btn'}
                aria-pressed={boxStyle === 'unicode'}
                onClick={() => setBoxStyle('unicode')}
              >
                {ui.boxUnicode}
              </button>
              <button
                type="button"
                className={boxStyle === 'ascii' ? 'btn primary' : 'btn'}
                aria-pressed={boxStyle === 'ascii'}
                onClick={() => setBoxStyle('ascii')}
              >
                {ui.boxAscii}
              </button>
            </div>
          )}
          {formatGroup === 'csv' && (
            <div className="actions" style={{ gap: '0.35rem' }}>
              <button
                type="button"
                className={csvDelimiter === ',' ? 'btn primary' : 'btn'}
                aria-pressed={csvDelimiter === ','}
                onClick={() => setCsvDelimiter(',')}
              >
                {ui.csvComma}
              </button>
              <button
                type="button"
                className={csvDelimiter === '\t' ? 'btn primary' : 'btn'}
                aria-pressed={csvDelimiter === '\t'}
                onClick={() => setCsvDelimiter('\t')}
              >
                {ui.csvTab}
              </button>
            </div>
          )}
          {formatGroup === 'html' && (
            <label className="check" style={{ margin: 0 }}>
              <input
                type="checkbox"
                checked={prettyHtml}
                onChange={(e) => setPrettyHtml(e.target.checked)}
              />
              {ui.prettyHtml}
            </label>
          )}
          {formatGroup === 'json' && (
            <label className="check" style={{ margin: 0 }}>
              <input
                type="checkbox"
                checked={indentJson}
                onChange={(e) => setIndentJson(e.target.checked)}
              />
              {ui.indentJson}
            </label>
          )}
        </div>
      </div>

      {/* Output & Live Preview */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
            <IconCode size={20} aria-hidden />
            {ui.outputHeading}
          </h2>
          <div className="actions" style={{ gap: '0.35rem' }}>
            <button
              type="button"
              className={outputTab === 'code' ? 'btn primary' : 'btn'}
              aria-pressed={outputTab === 'code'}
              onClick={() => setOutputTab('code')}
            >
              {ui.codeTab}
            </button>
            <button
              type="button"
              className={outputTab === 'preview' ? 'btn primary' : 'btn'}
              aria-pressed={outputTab === 'preview'}
              onClick={() => setOutputTab('preview')}
            >
              {ui.previewTab}
            </button>
          </div>
        </div>

        <div
          className="actions"
          role="group"
          aria-label={ui.exportFormatLabel}
          style={{ flexWrap: 'wrap', gap: '0.4rem' }}
        >
          {formatTabs.map((item) => (
            <button
              key={item.id}
              type="button"
              className={formatGroup === item.id ? 'btn primary' : 'btn'}
              aria-pressed={formatGroup === item.id}
              onClick={() => setFormatGroup(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <p className="meta" aria-live="polite" style={{ margin: 0 }}>
          {formatStatLine(lang, stats.rows, stats.cols, stats.cells, stats.chars, stats.maxColWidth, ui)}
        </p>

        {!table.hasHeader && (formatGroup === 'pretty' || formatGroup === 'compact') && (
          <p className="meta" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <IconInfoCircle size={15} aria-hidden />
            {ui.noHeaderNotice}
          </p>
        )}

        {outputTab === 'code' ? (
          <div style={{ maxWidth: '100%', overflowX: 'auto' }}>
            <pre
              dir="ltr"
              aria-label={ui.outputLabel}
              style={{
                margin: 0,
                whiteSpace: 'pre',
                overflowX: 'auto',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
              }}
            >
              {outputText}
            </pre>
          </div>
        ) : (
          <div className="table-scroll" aria-label={ui.previewCaption}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              {headerPreviewRow && (
                <thead>
                  <tr>
                    {headerPreviewRow.map((cell, cIdx) => (
                      <th key={cIdx} style={{ textAlign: table.alignments[cIdx] }}>
                        {renderMultilineText(trimCells ? cell.trim() : cell, convertNewlines)}
                      </th>
                    ))}
                  </tr>
                </thead>
              )}
              {bodyPreviewRows.length > 0 && (
                <tbody>
                  {bodyPreviewRows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} style={{ textAlign: table.alignments[cIdx] }}>
                          {renderMultilineText(trimCells ? cell.trim() : cell, convertNewlines)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              )}
            </table>
          </div>
        )}

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <Copy common={common} text={outputText} />
          <Download common={common} text={outputText} name={fileName} type={mimeType} />
        </div>
      </div>
    </div>
  );
}
