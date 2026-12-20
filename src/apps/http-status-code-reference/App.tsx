import { useMemo, useState } from 'react';
import { Copy } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  CLASS_FILTERS,
  COMPARISON_GROUPS,
  DEFAULT_FILTER_OPTIONS,
  DEFAULT_SELECTED_CODE,
  HTTP_STATUS_CODES,
  SNIPPET_TARGETS,
  computeCatalogStats,
  exportAsCsv,
  exportAsJson,
  filterStatusCodes,
  findComparisonGroup,
  findStatusCode,
  generateSnippet,
  validateSearchQuery,
  type ClassFilter,
  type ComparisonGroupId,
  type HttpStatusCode,
  type SnippetTarget,
  type SpecFamily,
} from './codes';

const CLASS_LABEL_KEYS: Readonly<Record<ClassFilter, string>> = {
  all: 'classAll',
  '1xx': 'class1xx',
  '2xx': 'class2xx',
  '3xx': 'class3xx',
  '4xx': 'class4xx',
  '5xx': 'class5xx',
};

const SNIPPET_LABEL_KEYS: Readonly<Record<SnippetTarget, string>> = {
  http: 'snippetHttp',
  express: 'snippetExpress',
  fastapi: 'snippetFastapi',
  go: 'snippetGo',
  nginx: 'snippetNginx',
};

const SPEC_FAMILY_KEYS: Readonly<Record<SpecFamily, string>> = {
  core: 'specCore',
  webdav: 'specWebdav',
  extension: 'specExtension',
  nonstandard: 'specNonstandard',
};

const COMPARISON_NOTE_KEYS: Readonly<Record<ComparisonGroupId, string>> = {
  '401-vs-403': 'compareNote401403',
  '301-302-307-308': 'compareNote301302',
  '400-vs-422': 'compareNote400422',
  '502-503-504': 'compareNote502503',
  '200-201-204': 'compareNote200201',
};

function interpolate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(value));
  }
  return out;
}

function getFlags(entry: HttpStatusCode, ui: Record<string, string>): string[] {
  const flags: string[] = [];
  if (entry.common) flags.push(ui.badgeCommon);
  if (entry.cacheableByDefault) flags.push(ui.badgeCacheable);
  if (entry.retryable) flags.push(ui.badgeRetryable);
  if (entry.specFamily === 'nonstandard') flags.push(ui.badgeNonstandard);
  return flags;
}

export default function App({ lang, ui, common }: AppProps) {
  const [query, setQuery] = useState<string>(DEFAULT_FILTER_OPTIONS.query);
  const [classFilter, setClassFilter] = useState<ClassFilter>(DEFAULT_FILTER_OPTIONS.classFilter);
  const [cacheableOnly, setCacheableOnly] = useState<boolean>(DEFAULT_FILTER_OPTIONS.cacheableOnly);
  const [retryableOnly, setRetryableOnly] = useState<boolean>(DEFAULT_FILTER_OPTIONS.retryableOnly);
  const [commonOnly, setCommonOnly] = useState<boolean>(DEFAULT_FILTER_OPTIONS.commonOnly);
  const [selectedCode, setSelectedCode] = useState<number>(DEFAULT_SELECTED_CODE);
  const [snippetTarget, setSnippetTarget] = useState<SnippetTarget>('http');
  const [comparisonId, setComparisonId] = useState<ComparisonGroupId>('401-vs-403');

  const queryValidation = useMemo(() => validateSearchQuery(query), [query]);

  const filteredCodes = useMemo(() => {
    const safeQuery = queryValidation.ok ? queryValidation.value : '';
    return filterStatusCodes({
      query: safeQuery,
      classFilter,
      cacheableOnly,
      retryableOnly,
      commonOnly,
    });
  }, [queryValidation, classFilter, cacheableOnly, retryableOnly, commonOnly]);

  const stats = useMemo(
    () => computeCatalogStats(filteredCodes, HTTP_STATUS_CODES.length),
    [filteredCodes],
  );

  const percentFormatter = useMemo(
    () =>
      new Intl.NumberFormat(lang, {
        style: 'percent',
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    [lang],
  );

  const selectedEntry: HttpStatusCode | undefined = useMemo(() => {
    return findStatusCode(selectedCode) ?? filteredCodes[0] ?? HTTP_STATUS_CODES[0];
  }, [selectedCode, filteredCodes]);

  const activeSnippet = useMemo(() => {
    if (!selectedEntry) return '';
    return generateSnippet(selectedEntry, snippetTarget);
  }, [selectedEntry, snippetTarget]);

  const activeComparison = useMemo(
    () => findComparisonGroup(comparisonId) ?? COMPARISON_GROUPS[0],
    [comparisonId],
  );

  const jsonExport = useMemo(() => exportAsJson(filteredCodes), [filteredCodes]);
  const csvExport = useMemo(() => exportAsCsv(filteredCodes), [filteredCodes]);

  const selectCode = (code: number) => {
    setSelectedCode(code);
    const found = findStatusCode(code);
    if (found?.comparisonId) {
      setComparisonId(found.comparisonId);
    }
  };

  const resetAllFilters = () => {
    setQuery(DEFAULT_FILTER_OPTIONS.query);
    setClassFilter(DEFAULT_FILTER_OPTIONS.classFilter);
    setCacheableOnly(DEFAULT_FILTER_OPTIONS.cacheableOnly);
    setRetryableOnly(DEFAULT_FILTER_OPTIONS.retryableOnly);
    setCommonOnly(DEFAULT_FILTER_OPTIONS.commonOnly);
  };

  const hasActiveFilters =
    query.length > 0 || classFilter !== 'all' || cacheableOnly || retryableOnly || commonOnly;

  return (
    <div className="stack">
      <div className="pair" aria-live="polite">
        <div className="stat">
          <span className="meta">{ui.statShowing}</span>
          <strong dir="ltr">
            {stats.showing} / {stats.total}
          </strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statSelected}</span>
          <strong dir="ltr">
            {selectedEntry ? `${selectedEntry.code} ${selectedEntry.phrase}` : '—'}
          </strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statCacheable}</span>
          <strong>
            {selectedEntry ? (selectedEntry.cacheableByDefault ? ui.yes : ui.no) : '—'}
          </strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statRetryable}</span>
          <strong>{selectedEntry ? (selectedEntry.retryable ? ui.yes : ui.no) : '—'}</strong>
        </div>
      </div>

      <div className="panel stack">
        <div className="row" style={{ alignItems: 'flex-end', flexWrap: 'wrap', gap: '0.75rem' }}>
          <label style={{ flex: '1 1 260px' }}>
            {ui.searchLabel}
            <input
              type="search"
              autoComplete="off"
              spellCheck={false}
              placeholder={ui.searchPlaceholder}
              value={query}
              aria-invalid={!queryValidation.ok}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="btn"
            disabled={!hasActiveFilters}
            onClick={resetAllFilters}
          >
            {ui.resetFilters}
          </button>
        </div>

        {!queryValidation.ok && <p role="alert">{ui.errQueryTooLong}</p>}

        <div className="pair">
          <div className="stack">
            <span className="meta">{ui.classFilterLabel}</span>
            <div className="actions" role="group" aria-label={ui.classFilterLabel}>
              {CLASS_FILTERS.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  className={classFilter === cls ? 'btn primary' : 'btn'}
                  aria-pressed={classFilter === cls}
                  onClick={() => setClassFilter(cls)}
                >
                  {ui[CLASS_LABEL_KEYS[cls]]}
                </button>
              ))}
            </div>
          </div>

          <div className="stack">
            <span className="meta">{ui.quickFiltersLabel}</span>
            <div className="actions" role="group" aria-label={ui.quickFiltersLabel}>
              <button
                type="button"
                className={cacheableOnly ? 'btn primary' : 'btn'}
                aria-pressed={cacheableOnly}
                onClick={() => setCacheableOnly((prev) => !prev)}
              >
                {ui.filterCacheable}
              </button>
              <button
                type="button"
                className={retryableOnly ? 'btn primary' : 'btn'}
                aria-pressed={retryableOnly}
                onClick={() => setRetryableOnly((prev) => !prev)}
              >
                {ui.filterRetryable}
              </button>
              <button
                type="button"
                className={commonOnly ? 'btn primary' : 'btn'}
                aria-pressed={commonOnly}
                onClick={() => setCommonOnly((prev) => !prev)}
              >
                {ui.filterCommon}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.catalogHeading}</h2>
            <span className="meta">
              {interpolate(ui.tableSummary, {
                showing: stats.showing,
                total: stats.total,
                percent: percentFormatter.format(stats.ratio),
              })}
            </span>
          </div>

          {filteredCodes.length === 0 ? (
            <div className="panel stack">
              <p>{ui.emptyState}</p>
              <div className="actions">
                <button type="button" className="btn primary" onClick={resetAllFilters}>
                  {ui.resetFilters}
                </button>
              </div>
            </div>
          ) : (
            <div className="table-scroll" style={{ maxHeight: '36rem', overflowY: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>{ui.colCode}</th>
                    <th>{ui.colPhrase}</th>
                    <th>{ui.colClass}</th>
                    <th>{ui.colFlags}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCodes.map((item) => {
                    const isSelected = selectedEntry?.code === item.code;
                    const flags = getFlags(item, ui);
                    return (
                      <tr
                        key={item.code}
                        onClick={() => selectCode(item.code)}
                        aria-current={isSelected ? 'true' : undefined}
                        style={{
                          cursor: 'pointer',
                          fontWeight: isSelected ? 600 : undefined,
                        }}
                      >
                        <td>
                          <button
                            type="button"
                            className={isSelected ? 'btn primary' : 'btn'}
                            dir="ltr"
                            aria-pressed={isSelected}
                            onClick={(e) => {
                              e.stopPropagation();
                              selectCode(item.code);
                            }}
                          >
                            {item.code}
                          </button>
                        </td>
                        <td dir="ltr">{item.phrase}</td>
                        <td dir="ltr">{item.statusClass}</td>
                        <td>{flags.length > 0 ? flags.join(' · ') : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="stack">
            <span className="meta">{ui.exportHeading}</span>
            <div className="actions">
              <Copy common={common} text={jsonExport}>
                {ui.copyJson}
              </Copy>
              <Copy common={common} text={csvExport}>
                {ui.copyCsv}
              </Copy>
            </div>
          </div>
        </div>

        <div className="panel stack" aria-live="polite">
          <h2>{ui.inspectorHeading}</h2>

          {selectedEntry && (
            <>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong dir="ltr" style={{ fontSize: '1.25rem' }}>
                  <code className="output" dir="ltr">
                    {selectedEntry.code}
                  </code>{' '}
                  {selectedEntry.phrase}
                </strong>
                <span className="meta">
                  {ui.rfcLabel}: <span dir="ltr">{selectedEntry.rfc}</span>
                </span>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.specFamilyLabel}</span>
                  <strong>{ui[SPEC_FAMILY_KEYS[selectedEntry.specFamily]]}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.bodyAllowedLabel}</span>
                  <strong>{selectedEntry.allowsBody ? ui.yes : ui.no}</strong>
                </div>
              </div>

              <p dir="ltr">{selectedEntry.summary}</p>
              <p className="meta" dir="ltr">
                {selectedEntry.description}
              </p>

              <div className="stack">
                <strong>{ui.triggersHeading}</strong>
                <ul dir="ltr">
                  {selectedEntry.triggers.map((trigger) => (
                    <li key={trigger}>{trigger}</li>
                  ))}
                </ul>
              </div>

              <div className="stack">
                <strong>{ui.fixesHeading}</strong>
                <ul dir="ltr">
                  {selectedEntry.fixes.map((fix) => (
                    <li key={fix}>{fix}</li>
                  ))}
                </ul>
              </div>

              <div className="stack">
                <strong>{ui.headersHeading}</strong>
                {selectedEntry.keyHeaders.length === 0 ? (
                  <p className="meta">{ui.noHeaders}</p>
                ) : (
                  <div className="actions" dir="ltr">
                    {selectedEntry.keyHeaders.map((header) => (
                      <code key={header} className="output" dir="ltr">
                        {header}
                      </code>
                    ))}
                  </div>
                )}
              </div>

              <div className="stack">
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <strong>{ui.snippetsHeading}</strong>
                  <Copy common={common} text={activeSnippet}>
                    {ui.copySnippet}
                  </Copy>
                </div>
                <div className="actions" role="tablist" aria-label={ui.snippetsHeading}>
                  {SNIPPET_TARGETS.map((target) => (
                    <button
                      key={target}
                      type="button"
                      role="tab"
                      aria-selected={snippetTarget === target}
                      className={snippetTarget === target ? 'btn primary' : 'btn'}
                      onClick={() => setSnippetTarget(target)}
                    >
                      {ui[SNIPPET_LABEL_KEYS[target]]}
                    </button>
                  ))}
                </div>
                <pre
                  className="output"
                  dir="ltr"
                  style={{ overflowX: 'auto', whiteSpace: 'pre', maxWidth: '100%' }}
                >
                  {activeSnippet}
                </pre>
              </div>
            </>
          )}

          <p className="meta">{ui.privacyNote}</p>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.compareHeading}</h2>
        <p className="meta">{ui.compareHint}</p>

        <div className="actions" role="tablist" aria-label={ui.compareHeading}>
          {COMPARISON_GROUPS.map((group) => (
            <button
              key={group.id}
              type="button"
              role="tab"
              dir="ltr"
              aria-selected={activeComparison.id === group.id}
              className={activeComparison.id === group.id ? 'btn primary' : 'btn'}
              onClick={() => setComparisonId(group.id)}
            >
              {group.label}
            </button>
          ))}
        </div>

        <p>{ui[COMPARISON_NOTE_KEYS[activeComparison.id]]}</p>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.compareColCode}</th>
                <th>{ui.compareColCacheable}</th>
                <th>{ui.compareColRetryable}</th>
                <th>{ui.compareColMethod}</th>
                <th>{ui.compareColUse}</th>
              </tr>
            </thead>
            <tbody>
              {activeComparison.codes.map((code) => {
                const entry = findStatusCode(code);
                if (!entry) return null;
                return (
                  <tr key={code}>
                    <td>
                      <button
                        type="button"
                        className={selectedEntry?.code === code ? 'btn primary' : 'btn'}
                        dir="ltr"
                        onClick={() => selectCode(code)}
                      >
                        {code} {entry.phrase}
                      </button>
                    </td>
                    <td>{entry.cacheableByDefault ? ui.yes : ui.no}</td>
                    <td>{entry.retryable ? ui.yes : ui.no}</td>
                    <td dir="ltr">{activeComparison.methodPreserved[code] ?? '—'}</td>
                    <td dir="ltr">{activeComparison.whenToUse[code] ?? entry.summary}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
