import { useMemo, useState } from 'react';
import { IconArrowsExchange } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildCsvReport,
  compareLists,
  DEFAULT_LIST_A,
  DEFAULT_LIST_B,
  formatOutput,
  ListComparatorError,
  nextTabIndex,
  type CompareResult,
  type ConcreteDelimiter,
  type DelimiterMode,
  type OutputFormat,
  type ResultCategory,
  type SortMode,
} from './compare';

function isDelimiterMode(value: string): value is DelimiterMode {
  return (
    value === 'newline' ||
    value === 'comma' ||
    value === 'semicolon' ||
    value === 'tab' ||
    value === 'auto'
  );
}

function isSortMode(value: string): value is SortMode {
  return value === 'none' || value === 'asc' || value === 'desc' || value === 'numeric';
}

function isOutputFormat(value: string): value is OutputFormat {
  return value === 'newline' || value === 'comma' || value === 'semicolon';
}

function getCategoryItems(result: CompareResult, category: ResultCategory): string[] {
  switch (category) {
    case 'onlyA':
      return result.onlyA;
    case 'onlyB':
      return result.onlyB;
    case 'both':
      return result.both;
    case 'union':
      return result.union;
    case 'symmetricDiff':
      return result.symmetricDiff;
  }
}

function delimiterLabelKey(delimiter: ConcreteDelimiter): string {
  switch (delimiter) {
    case 'newline':
      return 'delimiterNewline';
    case 'comma':
      return 'delimiterComma';
    case 'semicolon':
      return 'delimiterSemicolon';
    case 'tab':
      return 'delimiterTab';
  }
}

const TAB_FILE_SLUG: Record<ResultCategory, string> = {
  onlyA: 'only-a',
  onlyB: 'only-b',
  both: 'intersection',
  union: 'union',
  symmetricDiff: 'symmetric-diff',
};

export default function App({ lang, ui, common }: AppProps) {
  const [listA, setListA] = useState(DEFAULT_LIST_A);
  const [listB, setListB] = useState(DEFAULT_LIST_B);
  const [delimiter, setDelimiter] = useState<DelimiterMode>('newline');
  const [trimItems, setTrimItems] = useState(true);
  const [ignoreEmpty, setIgnoreEmpty] = useState(true);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [sortOutput, setSortOutput] = useState<SortMode>('none');
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('newline');
  const [activeTab, setActiveTab] = useState<ResultCategory>('both');

  const localeCode = getLocale(lang).code;

  const { result, errorKey, errorList } = useMemo<{
    result?: CompareResult;
    errorList?: 'A' | 'B';
    errorKey?: 'errorCharsLimit' | 'errorItemsLimit';
  }>(() => {
    try {
      return {
        result: compareLists(listA, listB, {
          delimiter,
          trimItems,
          ignoreEmpty,
          caseSensitive,
          sortOutput,
          locale: localeCode,
        }),
      };
    } catch (err) {
      if (err instanceof ListComparatorError) {
        return {
          errorKey: err.code === 'CHARS_LIMIT' ? 'errorCharsLimit' : 'errorItemsLimit',
          errorList: err.list,
        };
      }
      return { errorKey: 'errorCharsLimit' };
    }
  }, [listA, listB, delimiter, trimItems, ignoreEmpty, caseSensitive, sortOutput, localeCode]);

  const activeItems = result ? getCategoryItems(result, activeTab) : [];
  const formattedOutput = formatOutput(activeItems, outputFormat);

  const csvReport = useMemo(() => {
    if (!result || result.union.length === 0) return '';
    return buildCsvReport(result, {
      categoryHeader: ui.csvCategoryHeader,
      itemHeader: ui.csvItemHeader,
      onlyA: ui.csvOnlyA,
      onlyB: ui.csvOnlyB,
      both: ui.csvBoth,
      union: ui.csvUnion,
      symmetricDiff: ui.csvSymmetricDiff,
    });
  }, [
    result,
    ui.csvCategoryHeader,
    ui.csvItemHeader,
    ui.csvOnlyA,
    ui.csvOnlyB,
    ui.csvBoth,
    ui.csvUnion,
    ui.csvSymmetricDiff,
  ]);

  const jaccardPercent = useMemo(() => {
    const value = result ? result.jaccardSimilarity : 0;
    return new Intl.NumberFormat(localeCode, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(value);
  }, [result, localeCode]);

  const tabs: ReadonlyArray<{ id: ResultCategory; label: string; count: number }> = [
    { id: 'onlyA', label: ui.tabOnlyA, count: result?.onlyA.length ?? 0 },
    { id: 'onlyB', label: ui.tabOnlyB, count: result?.onlyB.length ?? 0 },
    { id: 'both', label: ui.tabBoth, count: result?.both.length ?? 0 },
    { id: 'union', label: ui.tabUnion, count: result?.union.length ?? 0 },
    {
      id: 'symmetricDiff',
      label: ui.tabSymmetricDiff,
      count: result?.symmetricDiff.length ?? 0,
    },
  ];

  const handleSwap = () => {
    setListA(listB);
    setListB(listA);
  };

  const handleLoadExample = () => {
    setListA(DEFAULT_LIST_A);
    setListB(DEFAULT_LIST_B);
    setDelimiter('newline');
  };

  const bothEmpty = listA.length === 0 && listB.length === 0;

  return (
    <div className="stack">
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <h2>{ui.inputHeading}</h2>
        <div className="actions">
          <button type="button" className="btn" onClick={handleSwap}>
            <IconArrowsExchange size={18} aria-hidden />
            {ui.swapLists}
          </button>
          <button type="button" className="btn" onClick={handleLoadExample}>
            {ui.loadExample}
          </button>
        </div>
      </div>

      <div className="pair">
        <div className="stack">
          <div className="row">
            <label htmlFor="list-a-input">{ui.listALabel}</label>
            <button type="button" className="btn" onClick={() => setListA('')}>
              {ui.clearA}
            </button>
          </div>
          <textarea
            id="list-a-input"
            aria-label={ui.listALabel}
            aria-invalid={errorList === 'A' || undefined}
            aria-describedby={errorList === 'A' ? 'list-compare-error' : undefined}
            dir="ltr"
            spellCheck={false}
            rows={8}
            placeholder={ui.listAPlaceholder}
            value={listA}
            onChange={(e) => setListA(e.target.value)}
          />
          {result && (
            <p className="meta">
              {formatNumber(lang, result.uniqueCountA)} {ui.uniqueCountLabel}
              {result.duplicatesA > 0
                ? ` · ${formatNumber(lang, result.duplicatesA)} ${ui.duplicatesRemovedLabel}`
                : ''}
              {delimiter === 'auto'
                ? ` · ${ui.detectedDelimiterLabel}: ${ui[delimiterLabelKey(result.resolvedDelimiterA)]}`
                : ''}
            </p>
          )}
        </div>

        <div className="stack">
          <div className="row">
            <label htmlFor="list-b-input">{ui.listBLabel}</label>
            <button type="button" className="btn" onClick={() => setListB('')}>
              {ui.clearB}
            </button>
          </div>
          <textarea
            id="list-b-input"
            aria-label={ui.listBLabel}
            aria-invalid={errorList === 'B' || undefined}
            aria-describedby={errorList === 'B' ? 'list-compare-error' : undefined}
            dir="ltr"
            spellCheck={false}
            rows={8}
            placeholder={ui.listBPlaceholder}
            value={listB}
            onChange={(e) => setListB(e.target.value)}
          />
          {result && (
            <p className="meta">
              {formatNumber(lang, result.uniqueCountB)} {ui.uniqueCountLabel}
              {result.duplicatesB > 0
                ? ` · ${formatNumber(lang, result.duplicatesB)} ${ui.duplicatesRemovedLabel}`
                : ''}
              {delimiter === 'auto'
                ? ` · ${ui.detectedDelimiterLabel}: ${ui[delimiterLabelKey(result.resolvedDelimiterB)]}`
                : ''}
            </p>
          )}
        </div>
      </div>

      <div className="panel stack">
        <div className="pair">
          <label>
            {ui.delimiterLabel}
            <select
              value={delimiter}
              onChange={(e) => {
                if (isDelimiterMode(e.target.value)) setDelimiter(e.target.value);
              }}
            >
              <option value="newline">{ui.delimiterNewline}</option>
              <option value="comma">{ui.delimiterComma}</option>
              <option value="semicolon">{ui.delimiterSemicolon}</option>
              <option value="tab">{ui.delimiterTab}</option>
              <option value="auto">{ui.delimiterAuto}</option>
            </select>
          </label>

          <label>
            {ui.sortLabel}
            <select
              value={sortOutput}
              onChange={(e) => {
                if (isSortMode(e.target.value)) setSortOutput(e.target.value);
              }}
            >
              <option value="none">{ui.sortNone}</option>
              <option value="asc">{ui.sortAsc}</option>
              <option value="desc">{ui.sortDesc}</option>
              <option value="numeric">{ui.sortNumeric}</option>
            </select>
          </label>
        </div>

        <div className="actions">
          <label className="check">
            <input
              type="checkbox"
              checked={trimItems}
              onChange={(e) => setTrimItems(e.target.checked)}
            />
            {ui.trimItems}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={ignoreEmpty}
              onChange={(e) => setIgnoreEmpty(e.target.checked)}
            />
            {ui.ignoreEmpty}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={caseSensitive}
              onChange={(e) => setCaseSensitive(e.target.checked)}
            />
            {ui.caseSensitive}
          </label>
        </div>
      </div>

      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2>{ui.outputHeading}</h2>
          <label>
            {ui.outputFormatLabel}
            <select
              value={outputFormat}
              onChange={(e) => {
                if (isOutputFormat(e.target.value)) setOutputFormat(e.target.value);
              }}
            >
              <option value="newline">{ui.formatNewline}</option>
              <option value="comma">{ui.formatComma}</option>
              <option value="semicolon">{ui.formatSemicolon}</option>
            </select>
          </label>
        </div>

        <div aria-live="polite">
          {errorKey ? (
            <p role="alert" id="list-compare-error">
              {ui[errorKey]}
            </p>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
                gap: '0.75rem',
              }}
            >
              <div className="stat">
                <span>{ui.statOnlyA}</span>
                <strong>{formatNumber(lang, result?.onlyA.length ?? 0)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statOnlyB}</span>
                <strong>{formatNumber(lang, result?.onlyB.length ?? 0)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statBoth}</span>
                <strong>{formatNumber(lang, result?.both.length ?? 0)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statUnion}</span>
                <strong>{formatNumber(lang, result?.union.length ?? 0)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statJaccard}</span>
                <strong>{jaccardPercent}</strong>
              </div>
            </div>
          )}
        </div>

        {result && !errorKey && (result.duplicatesA > 0 || result.duplicatesB > 0) && (
          <p className="meta">
            {ui.duplicatesSummaryA}: {formatNumber(lang, result.duplicatesA)} · {ui.duplicatesSummaryB}:{' '}
            {formatNumber(lang, result.duplicatesB)}
          </p>
        )}

        <div className="actions" role="tablist" aria-label={ui.outputHeading}>
          {tabs.map((tab, index) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`list-tab-${tab.id}`}
                aria-selected={isSelected}
                aria-controls="list-compare-panel"
                tabIndex={isSelected ? 0 : -1}
                onKeyDown={(e) => {
                  const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
                  const next = nextTabIndex(index, e.key, tabs.length, rtl);
                  if (next === null) return;
                  e.preventDefault();
                  setActiveTab(tabs[next].id);
                  document.getElementById(`list-tab-${tabs[next].id}`)?.focus();
                }}
                className={isSelected ? 'btn primary' : 'btn'}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label} ({formatNumber(lang, tab.count)})
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id="list-compare-panel"
          aria-labelledby={`list-tab-${activeTab}`}
          tabIndex={0}
        >
          {errorKey ? null : bothEmpty ? (
            <p className="meta">{ui.emptyPrompt}</p>
          ) : activeItems.length === 0 ? (
            <p className="meta">{ui.emptyResult}</p>
          ) : (
            <pre className="output" dir="ltr">
              {formattedOutput}
            </pre>
          )}
        </div>

        <div className="actions">
          <Copy common={common} text={formattedOutput} />
          <Download
            common={common}
            text={formattedOutput}
            name={`list-${TAB_FILE_SLUG[activeTab]}.txt`}
          />
          <Download
            common={common}
            // The byte order mark makes spreadsheet apps read accented and CJK items as UTF-8.
            text={csvReport ? '\ufeff' + csvReport : ''}
            name="list-comparison-report.csv"
            type="text/csv"
          />
        </div>
      </div>
    </div>
  );
}
