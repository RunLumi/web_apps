import { useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  analyzeFrequencies,
  csvDownloadText,
  DEFAULT_SAMPLE_TEXT,
  formatCsv,
  formatJson,
  MAX_INPUT_CHARS,
  MAX_MIN_COUNT,
  MAX_MIN_WORD_LENGTH,
  NGRAM_SIZES,
  TOP_N_OPTIONS,
  type AnalyzeErrorCode,
  type DensityFormula,
  type NgramSize,
  type SortDirection,
  type SortField,
  type StopWordLanguage,
} from './analyzer';

const NGRAM_LABEL_KEYS: Record<NgramSize, string> = {
  1: 'ngram1',
  2: 'ngram2',
  3: 'ngram3',
  4: 'ngram4',
};

const ERROR_KEYS: Record<AnalyzeErrorCode, string> = {
  INPUT_TOO_LONG: 'errorInputTooLong',
  INVALID_NGRAM_SIZE: 'errorInvalidNgram',
  INVALID_MIN_LENGTH: 'errorInvalidMinLength',
  INVALID_MIN_COUNT: 'errorInvalidMinCount',
};

type SortPreset = 'count_desc' | 'count_asc' | 'term_asc' | 'term_desc';

function parseSortPreset(preset: SortPreset): { sortBy: SortField; sortDir: SortDirection } {
  switch (preset) {
    case 'count_asc':
      return { sortBy: 'count', sortDir: 'asc' };
    case 'term_asc':
      return { sortBy: 'term', sortDir: 'asc' };
    case 'term_desc':
      return { sortBy: 'term', sortDir: 'desc' };
    default:
      return { sortBy: 'count', sortDir: 'desc' };
  }
}

function toSortPreset(sortBy: SortField, sortDir: SortDirection): SortPreset {
  if (sortBy === 'term') {
    return sortDir === 'desc' ? 'term_desc' : 'term_asc';
  }
  return sortDir === 'asc' ? 'count_asc' : 'count_desc';
}

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState<string>(DEFAULT_SAMPLE_TEXT);
  const [ngramSize, setNgramSize] = useState<NgramSize>(1);
  const [ignoreStopWords, setIgnoreStopWords] = useState<boolean>(true);
  const [stopWordLang, setStopWordLang] = useState<StopWordLanguage>('auto');
  const [customStopWords, setCustomStopWords] = useState<string>('');
  const [caseSensitive, setCaseSensitive] = useState<boolean>(false);
  const [minLengthInput, setMinLengthInput] = useState<string>('1');
  const [minCountInput, setMinCountInput] = useState<string>('1');
  const [search, setSearch] = useState<string>('');
  const [topN, setTopN] = useState<number>(25);
  const [sortBy, setSortBy] = useState<SortField>('count');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [densityFormula, setDensityFormula] = useState<DensityFormula>('seo');

  const minWordLength = minLengthInput.trim() === '' ? NaN : Number(minLengthInput);
  const minCount = minCountInput.trim() === '' ? NaN : Number(minCountInput);

  const response = useMemo(
    () =>
      analyzeFrequencies(source, {
        ngramSize,
        ignoreStopWords,
        stopWordLang,
        customStopWords,
        caseSensitive,
        minWordLength,
        minCount,
        search,
        sortBy,
        sortDir,
        topN,
      }),
    [
      source,
      ngramSize,
      ignoreStopWords,
      stopWordLang,
      customStopWords,
      caseSensitive,
      minWordLength,
      minCount,
      search,
      sortBy,
      sortDir,
      topN,
    ],
  );

  const result = response.ok ? response.data : null;
  const errorMessage = !response.ok ? ui[ERROR_KEYS[response.error]] ?? response.error : null;

  const csvOutput = useMemo(
    () => (result && result.items.length > 0 ? formatCsv(result, csvLayoutFor(lang)) : ''),
    [result, lang],
  );
  const jsonOutput = useMemo(
    () => (result && result.items.length > 0 ? formatJson(result) : ''),
    [result],
  );

  const handleSortHeader = (field: SortField) => {
    if (sortBy === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
      return;
    }
    setSortBy(field);
    setSortDir(field === 'count' ? 'desc' : 'asc');
  };

  const detectedLangLabel = (code: 'en' | 'vi' | 'none'): string => {
    if (code === 'en') return ui.stopLangEn;
    if (code === 'vi') return ui.stopLangVi;
    return ui.stopLangNone;
  };

  const formatDensity = (ratio: number): string =>
    formatNumber(lang, ratio, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const activePreset = toSortPreset(sortBy, sortDir);

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <div className="row">
            <h2>{ui.inputHeading}</h2>
            <span className="meta">
              {result
                ? `${formatNumber(lang, result.totalWords)} ${ui.wordsUnit}`
                : `${formatNumber(lang, source.length)} / ${formatNumber(lang, MAX_INPUT_CHARS)}`}
            </span>
          </div>
          <textarea
            aria-label={ui.inputHeading}
            rows={10}
            placeholder={ui.placeholder}
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
          <div className="actions">
            <button
              type="button"
              className="btn"
              onClick={() => setSource(DEFAULT_SAMPLE_TEXT)}
            >
              {ui.loadSample}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!source}
              onClick={() => setSource('')}
            >
              {ui.clear}
            </button>
          </div>
          {errorMessage && <p role="alert">{errorMessage}</p>}
        </div>

        <div className="panel stack">
          <h2>{ui.filtersHeading}</h2>
          <div className="pair">
            <label>
              {ui.stopWordLangLabel}
              <select
                value={stopWordLang}
                disabled={!ignoreStopWords}
                onChange={(e) => setStopWordLang(e.target.value as StopWordLanguage)}
              >
                <option value="auto">{ui.stopLangAuto}</option>
                <option value="en">{ui.stopLangEn}</option>
                <option value="vi">{ui.stopLangVi}</option>
                <option value="none">{ui.stopLangNone}</option>
              </select>
            </label>
            <label>
              {ui.densityModeLabel}
              <select
                value={densityFormula}
                onChange={(e) => setDensityFormula(e.target.value as DensityFormula)}
              >
                <option value="seo">{ui.densitySeo}</option>
                <option value="share">{ui.densityShare}</option>
              </select>
            </label>
          </div>

          <div className="row">
            <label className="check">
              <input
                type="checkbox"
                checked={ignoreStopWords}
                onChange={(e) => setIgnoreStopWords(e.target.checked)}
              />
              {ui.ignoreStopWords}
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

          {ignoreStopWords && stopWordLang === 'auto' && result && result.totalWords > 0 && (
            <p className="meta">
              {ui.autoDetectedPrefix} {detectedLangLabel(result.activeStopWordLang)}
            </p>
          )}

          <label>
            {ui.customStopWordsLabel}
            <input
              type="text"
              placeholder={ui.customStopWordsPlaceholder}
              value={customStopWords}
              onChange={(e) => setCustomStopWords(e.target.value)}
            />
          </label>

          <div className="pair">
            <label>
              {ui.minLengthLabel}
              <input
                type="number"
                min={1}
                max={MAX_MIN_WORD_LENGTH}
                step={1}
                value={minLengthInput}
                onChange={(e) => setMinLengthInput(e.target.value)}
              />
            </label>
            <label>
              {ui.minCountLabel}
              <input
                type="number"
                min={1}
                max={MAX_MIN_COUNT}
                step={1}
                value={minCountInput}
                onChange={(e) => setMinCountInput(e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.searchLabel}
              <input
                type="search"
                placeholder={ui.searchPlaceholder}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label>
              {ui.topNLabel}
              <select
                value={String(topN)}
                onChange={(e) => setTopN(Number(e.target.value))}
              >
                {TOP_N_OPTIONS.map((limit) => (
                  <option key={limit} value={String(limit)}>
                    {limit === 0 ? ui.topNAll : formatNumber(lang, limit)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      <div className="stack" aria-live="polite">
        <div className="row">
          <h2>{ui.ngramHeading}</h2>
          <span className="meta">
            {densityFormula === 'seo' ? ui.densityNoteSeo : ui.densityNoteShare}
          </span>
        </div>
        <div className="actions" role="tablist" aria-label={ui.ngramHeading}>
          {NGRAM_SIZES.map((size) => (
            <button
              key={size}
              type="button"
              role="tab"
              aria-selected={ngramSize === size}
              className={ngramSize === size ? 'btn primary' : 'btn'}
              onClick={() => setNgramSize(size)}
            >
              {ui[NGRAM_LABEL_KEYS[size]]}
            </button>
          ))}
        </div>
      </div>

      {result && (
        <div className="panel stack" aria-live="polite">
          <h2>{ui.statsHeading}</h2>
          <div className="pair">
            <div className="stat">
              <span>{ui.statTotalWords}</span>
              <strong>{formatNumber(lang, result.totalWords)}</strong>
            </div>
            <div className="stat">
              <span>{ui.statUniqueWords}</span>
              <strong>{formatNumber(lang, result.uniqueWords)}</strong>
            </div>
          </div>
          <div className="pair">
            <div className="stat">
              <span>{ui.statLexicalDiversity}</span>
              <strong>{formatDensity(result.lexicalDiversity)}</strong>
            </div>
            <div className="stat">
              <span>{ui.statTopKeyword}</span>
              <strong>
                {result.topEntry ? (
                  <>
                    <code className="output" dir="ltr">
                      {result.topEntry.term}
                    </code>{' '}
                    (
                    {formatDensity(
                      densityFormula === 'seo'
                        ? result.topEntry.seoDensity
                        : result.topEntry.share,
                    )}
                    )
                  </>
                ) : (
                  '—'
                )}
              </strong>
            </div>
          </div>
        </div>
      )}

      {result && (
        <div className="panel stack">
          <div className="row">
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h2>{ui.resultsHeading}</h2>
              <span className="meta">
                {ui.matchedLabel} {formatNumber(lang, result.matchedTerms)} · {ui.windowsLabel}{' '}
                {formatNumber(lang, result.totalNgrams)}
              </span>
            </div>
            <label>
              {ui.sortLabel}
              <select
                value={activePreset}
                onChange={(e) => {
                  const next = parseSortPreset(e.target.value as SortPreset);
                  setSortBy(next.sortBy);
                  setSortDir(next.sortDir);
                }}
              >
                <option value="count_desc">{ui.sortCountDesc}</option>
                <option value="count_asc">{ui.sortCountAsc}</option>
                <option value="term_asc">{ui.sortTermAsc}</option>
                <option value="term_desc">{ui.sortTermDesc}</option>
              </select>
            </label>
          </div>

          <div className="actions">
            <Copy common={common} text={csvOutput}>
              {ui.copyCsv}
            </Copy>
            <Download
              common={common}
              text={csvOutput ? csvDownloadText(csvOutput) : ''}
              name={`word-frequency-${ngramSize}gram.csv`}
              type="text/csv"
            />
            <Copy common={common} text={jsonOutput}>
              {ui.copyJson}
            </Copy>
            <Download
              common={common}
              text={jsonOutput}
              name={`word-frequency-${ngramSize}gram.json`}
              type="application/json"
            />
          </div>

          {result.totalWords === 0 ? (
            <p className="meta">{ui.emptyText}</p>
          ) : result.items.length === 0 ? (
            <p className="meta">{ui.noMatches}</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colRank}</th>
                    <th>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => handleSortHeader('term')}
                      >
                        {ui.colTerm}
                        {sortBy === 'term' ? (sortDir === 'asc' ? ' ▲' : ' ▼') : ''}
                      </button>
                    </th>
                    <th>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => handleSortHeader('count')}
                      >
                        {ui.colCount}
                        {sortBy === 'count' ? (sortDir === 'desc' ? ' ▼' : ' ▲') : ''}
                      </button>
                    </th>
                    <th>{ui.colDensitySeo}</th>
                    <th>{ui.colDensityShare}</th>
                    <th>{ui.colDistribution}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.items.map((entry) => {
                    const barPct =
                      result.maxCount > 0
                        ? Math.max(2, Math.round((entry.count / result.maxCount) * 100))
                        : 0;
                    const activeDensity =
                      densityFormula === 'seo' ? entry.seoDensity : entry.share;
                    return (
                      <tr key={entry.term}>
                        <td>{formatNumber(lang, entry.rank)}</td>
                        <td>
                          <code className="output" dir="ltr">
                            {entry.term}
                          </code>
                        </td>
                        <td>{formatNumber(lang, entry.count)}</td>
                        <td>
                          {densityFormula === 'seo' ? (
                            <strong>{formatDensity(entry.seoDensity)}</strong>
                          ) : (
                            formatDensity(entry.seoDensity)
                          )}
                        </td>
                        <td>
                          {densityFormula === 'share' ? (
                            <strong>{formatDensity(entry.share)}</strong>
                          ) : (
                            formatDensity(entry.share)
                          )}
                        </td>
                        <td style={{ minWidth: '8rem' }}>
                          <div
                            role="progressbar"
                            aria-label={`${entry.term} ${formatDensity(activeDensity)}`}
                            aria-valuemin={0}
                            aria-valuemax={result.maxCount}
                            aria-valuenow={entry.count}
                            style={{
                              width: '100%',
                              height: '0.55rem',
                              borderRadius: '999px',
                              backgroundColor: 'var(--border, rgba(128, 128, 128, 0.25))',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${barPct}%`,
                                height: '100%',
                                backgroundColor: 'var(--accent, #2563eb)',
                              }}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
