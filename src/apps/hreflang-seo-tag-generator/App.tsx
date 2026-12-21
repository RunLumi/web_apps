import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCircleCheck,
  IconCode,
  IconInfoCircle,
  IconLink,
  IconPlus,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconWorld,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  auditHreflangCluster,
  buildBulkEntries,
  createEntryId,
  DEFAULT_ENTRIES,
  DEFAULT_ORIGIN,
  DEFAULT_QUERY_PARAM,
  DEFAULT_SLUG,
  generateHtmlTags,
  generateHttpLinkHeader,
  generateXmlSitemap,
  getOutputMeta,
  LOCALE_PRESETS,
  MAX_ENTRIES,
  normalizeUrlForCompare,
  type HreflangEntry,
  type HttpHeaderMode,
  type OutputFormat,
  type UrlPattern,
  type ValidationIssue,
} from './hreflang';

const INITIAL_PRESET_CODES: string[] = ['en', 'es-419', 'de', 'ja'];

function interpolate(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : '',
  );
}

function getIssueText(
  ui: Record<string, string>,
  issue: ValidationIssue,
): string {
  const vars: Record<string, string> = {
    code: issue.entryCode ?? '',
    suggestion: issue.suggestion ?? '',
    detail: issue.detail ?? '',
  };
  switch (issue.code) {
    case 'empty-cluster':
      return ui.issueEmptyCluster;
    case 'empty-code':
      return ui.issueEmptyCode;
    case 'underscore':
      return interpolate(ui.issueUnderscore, vars);
    case 'mistake-en-uk':
      return interpolate(ui.issueMistakeEnUk, vars);
    case 'mistake-jp':
      return ui.issueMistakeJp;
    case 'mistake-kr':
      return ui.issueMistakeKr;
    case 'mistake-cn':
      return ui.issueMistakeCn;
    case 'mistake-tw':
      return ui.issueMistakeTw;
    case 'mistake-cz':
      return ui.issueMistakeCz;
    case 'mistake-dk':
      return ui.issueMistakeDk;
    case 'mistake-se':
      return ui.issueMistakeSe;
    case 'mistake-gr':
      return ui.issueMistakeGr;
    case 'mistake-in':
      return ui.issueMistakeIn;
    case 'legacy-iw':
      return ui.issueLegacyIw;
    case 'invalid-syntax':
      return interpolate(ui.issueInvalidSyntax, vars);
    case 'region-only':
      return interpolate(ui.issueRegionOnly, vars);
    case 'unknown-language':
      return interpolate(ui.issueUnknownLanguage, vars);
    case 'unknown-script':
      return interpolate(ui.issueUnknownScript, vars);
    case 'unknown-region':
      return interpolate(ui.issueUnknownRegion, vars);
    case 'casing':
      return interpolate(ui.issueCasing, vars);
    case 'note-zh-cn':
      return interpolate(ui.issueNoteZhCn, vars);
    case 'note-zh-tw':
      return interpolate(ui.issueNoteZhTw, vars);
    case 'note-zh-sg':
      return interpolate(ui.issueNoteZhSg, vars);
    case 'note-zh-hk':
      return interpolate(ui.issueNoteZhHk, vars);
    case 'empty-url':
      return ui.issueEmptyUrl;
    case 'relative-url':
      return ui.issueRelativeUrl;
    case 'invalid-url':
      return ui.issueInvalidUrl;
    case 'url-too-long':
      return interpolate(ui.issueUrlTooLong, vars);
    case 'insecure-http':
      return ui.issueInsecureHttp;
    case 'url-fragment':
      return ui.issueUrlFragment;
    case 'duplicate-code':
      return interpolate(ui.issueDuplicateCode, vars);
    case 'duplicate-url':
      return interpolate(ui.issueDuplicateUrl, vars);
    case 'missing-x-default':
      return ui.issueMissingXDefault;
    case 'missing-canonical':
      return ui.issueMissingCanonical;
    case 'canonical-mismatch':
      return interpolate(ui.issueCanonicalMismatch, vars);
    case 'non-reciprocal':
      return interpolate(ui.issueNonReciprocal, vars);
    case 'x-default-shared':
      return interpolate(ui.issueXDefaultShared, vars);
    default:
      return ui.issueInvalidSyntax;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const uid = useId();

  const [entries, setEntries] = useState<HreflangEntry[]>(() =>
    DEFAULT_ENTRIES.map((entry) => ({ ...entry })),
  );
  const [origin, setOrigin] = useState<string>(DEFAULT_ORIGIN);
  const [slug, setSlug] = useState<string>(DEFAULT_SLUG);
  const [pattern, setPattern] = useState<UrlPattern>('subfolder');
  const [queryParam, setQueryParam] = useState<string>(DEFAULT_QUERY_PARAM);
  const [lowercasePath, setLowercasePath] = useState<boolean>(true);
  const [includeXDefault, setIncludeXDefault] = useState<boolean>(true);
  const [selectedPresets, setSelectedPresets] = useState<string[]>(INITIAL_PRESET_CODES);
  const [bulkError, setBulkError] = useState<string>('');

  const [activeEntryId, setActiveEntryId] = useState<string>(DEFAULT_ENTRIES[0].id);
  const [includeCanonical, setIncludeCanonical] = useState<boolean>(true);
  const [canonicalOverride, setCanonicalOverride] = useState<string>('');

  const [outputFormat, setOutputFormat] = useState<OutputFormat>('html');
  const [httpMode, setHttpMode] = useState<HttpHeaderMode>('header');

  const audit = useMemo(
    () =>
      auditHreflangCluster(entries, {
        activeEntryId,
        includeCanonical,
        canonicalOverride,
      }),
    [entries, activeEntryId, includeCanonical, canonicalOverride],
  );

  const activeValidEntry = useMemo(
    () =>
      audit.validEntries.find((entry) => entry.id === activeEntryId) ??
      audit.validEntries[0] ??
      null,
    [audit.validEntries, activeEntryId],
  );

  const outputText = useMemo(() => {
    if (audit.validEntries.length === 0) return '';
    if (outputFormat === 'xml') {
      return generateXmlSitemap(audit.validEntries);
    }
    if (outputFormat === 'http') {
      return generateHttpLinkHeader(audit.validEntries, httpMode);
    }
    return generateHtmlTags(audit.validEntries, {
      activeEntryId: activeValidEntry?.id,
      includeCanonical,
      canonicalOverride,
    });
  }, [audit.validEntries, outputFormat, httpMode, activeValidEntry, includeCanonical, canonicalOverride]);

  const outputMeta = getOutputMeta(outputFormat);
  const uniqueXmlLocCount = useMemo(() => {
    const seen = new Set<string>();
    for (const entry of audit.validEntries) {
      seen.add(normalizeUrlForCompare(entry.url) ?? entry.url);
    }
    return seen.size;
  }, [audit.validEntries]);

  const lineCount = outputText ? outputText.split('\n').length : 0;

  const entrySeverities = useMemo(() => {
    const map = new Map<string, 'error' | 'warning' | 'info'>();
    for (const issue of audit.issues) {
      if (!issue.entryId) continue;
      const prev = map.get(issue.entryId);
      if (issue.severity === 'error' || prev === undefined) {
        map.set(issue.entryId, issue.severity);
      } else if (issue.severity === 'warning' && prev === 'info') {
        map.set(issue.entryId, 'warning');
      }
    }
    return map;
  }, [audit.issues]);

  const handleQuickAddToEntries = (code: string) => {
    const lower = code.toLowerCase();
    const exists = entries.some((entry) => entry.code.trim().toLowerCase() === lower);
    if (exists) {
      setEntries((prev) => prev.filter((entry) => entry.code.trim().toLowerCase() !== lower));
      setSelectedPresets((prev) => prev.filter((item) => item.toLowerCase() !== lower));
      return;
    }
    if (entries.length >= MAX_ENTRIES) {
      setBulkError(ui.limitReached);
      return;
    }
    const built = buildBulkEntries({
      origin,
      slug,
      pattern,
      queryParam,
      codes: code === 'x-default' ? ['en'] : [code],
      includeXDefault: code === 'x-default',
      lowercasePath,
    });
    let nextUrl = `${DEFAULT_ORIGIN}${DEFAULT_SLUG}`;
    if (built.ok) {
      const target =
        code === 'x-default'
          ? built.entries.find((entry) => entry.code === 'x-default')
          : built.entries[0];
      if (target) nextUrl = target.url;
    }
    const nextId = createEntryId('row');
    setEntries((prev) => [
      ...prev,
      { id: nextId, code, url: nextUrl, hasReturnTags: true },
    ]);
    if (code !== 'x-default') {
      setSelectedPresets((prev) =>
        prev.some((item) => item.toLowerCase() === lower) ? prev : [...prev, code],
      );
    }
    setBulkError('');
  };

  const handleApplyBulk = () => {
    const result = buildBulkEntries({
      origin,
      slug,
      pattern,
      queryParam,
      codes: selectedPresets,
      includeXDefault,
      lowercasePath,
    });
    if (!result.ok) {
      if (result.error === 'invalid-origin') setBulkError(ui.bulkErrorOrigin);
      else if (result.error === 'empty-codes') setBulkError(ui.bulkErrorCodes);
      else if (result.error === 'too-many-entries') setBulkError(ui.bulkErrorLimit);
      else setBulkError(ui.bulkErrorQuery);
      return;
    }
    setBulkError('');
    setEntries(result.entries);
    setActiveEntryId(result.entries[0].id);
    setCanonicalOverride('');
  };

  const handleResetDefaults = () => {
    const defaults = DEFAULT_ENTRIES.map((entry) => ({ ...entry }));
    setEntries(defaults);
    setOrigin(DEFAULT_ORIGIN);
    setSlug(DEFAULT_SLUG);
    setPattern('subfolder');
    setQueryParam(DEFAULT_QUERY_PARAM);
    setLowercasePath(true);
    setIncludeXDefault(true);
    setSelectedPresets([...INITIAL_PRESET_CODES]);
    setActiveEntryId(defaults[0].id);
    setIncludeCanonical(true);
    setCanonicalOverride('');
    setBulkError('');
  };

  const handleAddRow = () => {
    if (entries.length >= MAX_ENTRIES) {
      setBulkError(ui.limitReached);
      return;
    }
    const id = createEntryId('custom');
    setEntries((prev) => [...prev, { id, code: '', url: '', hasReturnTags: true }]);
    setBulkError('');
  };

  const handleUpdateEntry = (
    id: string,
    patch: Partial<Pick<HreflangEntry, 'code' | 'url' | 'hasReturnTags'>>,
  ) => {
    setEntries((prev) =>
      prev.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
    );
  };

  const handleRemoveEntry = (id: string) => {
    setEntries((prev) => prev.filter((entry) => entry.id !== id));
    if (activeEntryId === id) {
      const fallback = entries.find((entry) => entry.id !== id);
      if (fallback) setActiveEntryId(fallback.id);
    }
  };

  const handleApplyIssueFix = (issue: ValidationIssue) => {
    if (issue.code === 'missing-x-default') {
      handleQuickAddToEntries('x-default');
      return;
    }
    if (issue.code === 'missing-canonical') {
      setIncludeCanonical(true);
      return;
    }
    if (issue.code === 'canonical-mismatch') {
      setCanonicalOverride('');
      return;
    }
    if (issue.code === 'non-reciprocal' && issue.entryId) {
      handleUpdateEntry(issue.entryId, { hasReturnTags: true });
      return;
    }
    if (!issue.entryId || !issue.suggestion) return;
    if (issue.code === 'insecure-http' || issue.code === 'url-fragment') {
      handleUpdateEntry(issue.entryId, { url: issue.suggestion });
      return;
    }
    handleUpdateEntry(issue.entryId, { code: issue.suggestion });
  };

  const scoreColor =
    audit.score >= 90 ? '#16a34a' : audit.score >= 60 ? '#d97706' : '#dc2626';

  const matrixSize = audit.matrixEntries.length;
  const labelColWidth = 88;
  const headerRowHeight = 42;
  const cellSize = matrixSize <= 6 ? 48 : matrixSize <= 8 ? 40 : 34;
  const svgWidth = labelColWidth + matrixSize * cellSize + 8;
  const svgHeight = headerRowHeight + matrixSize * cellSize + 8;

  return (
    <div className="stack" dir={dir}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="panel stat" style={{ gap: '0.2rem' }}>
          <span className="meta">{ui.statScore}</span>
          <strong
            style={{
              color: scoreColor,
              fontSize: '1.5rem',
              fontVariantNumeric: 'tabular-nums',
              direction: 'ltr',
            }}
          >
            {formatNumber(lang, audit.score)}/100
          </strong>
        </div>
        <div className="panel stat" style={{ gap: '0.2rem' }}>
          <span className="meta">{ui.statEntries}</span>
          <strong
            style={{
              fontSize: '1.5rem',
              fontVariantNumeric: 'tabular-nums',
              direction: 'ltr',
            }}
          >
            {formatNumber(lang, audit.validEntries.length)}
          </strong>
        </div>
        <div className="panel stat" style={{ gap: '0.2rem' }}>
          <span className="meta">{ui.statReciprocal}</span>
          <strong
            style={{
              fontSize: '1.5rem',
              fontVariantNumeric: 'tabular-nums',
              direction: 'ltr',
            }}
          >
            {formatPercent(lang, audit.reciprocalRate)}
          </strong>
        </div>
        <div className="panel stat" style={{ gap: '0.2rem' }}>
          <span className="meta">{ui.statIssues}</span>
          <strong
            style={{
              fontSize: '1.5rem',
              fontVariantNumeric: 'tabular-nums',
              direction: 'ltr',
              color:
                audit.errorCount > 0
                  ? '#dc2626'
                  : audit.warningCount > 0
                    ? '#d97706'
                    : undefined,
            }}
          >
            {formatNumber(lang, audit.errorCount)} / {formatNumber(lang, audit.warningCount)}
          </strong>
        </div>
      </div>

      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong className="row" style={{ gap: '0.45rem' }}>
            <IconSparkles size={18} aria-hidden />
            {ui.bulkHeading}
          </strong>
          <span className="meta">{ui.bulkDescription}</span>
        </div>

        <div className="pair">
          <label htmlFor={`${uid}-origin`}>
            {ui.originLabel}
            <input
              id={`${uid}-origin`}
              type="url"
              value={origin}
              placeholder={ui.originPlaceholder}
              onChange={(e) => {
                setOrigin(e.target.value);
                setBulkError('');
              }}
              style={{ direction: 'ltr' }}
            />
          </label>
          <label htmlFor={`${uid}-slug`}>
            {ui.slugLabel}
            <input
              id={`${uid}-slug`}
              type="text"
              value={slug}
              placeholder={ui.slugPlaceholder}
              onChange={(e) => {
                setSlug(e.target.value);
                setBulkError('');
              }}
              style={{ direction: 'ltr' }}
            />
          </label>
        </div>

        <div className="pair">
          <label htmlFor={`${uid}-pattern`}>
            {ui.patternLabel}
            <select
              id={`${uid}-pattern`}
              value={pattern}
              onChange={(e) => setPattern(e.target.value as UrlPattern)}
            >
              <option value="subfolder">{ui.patternSubfolder}</option>
              <option value="subdomain">{ui.patternSubdomain}</option>
              <option value="query">{ui.patternQuery}</option>
            </select>
          </label>

          {pattern === 'query' && (
            <label htmlFor={`${uid}-qparam`}>
              {ui.queryParamLabel}
              <input
                id={`${uid}-qparam`}
                type="text"
                value={queryParam}
                onChange={(e) => {
                  setQueryParam(e.target.value);
                  setBulkError('');
                }}
                style={{ direction: 'ltr' }}
              />
            </label>
          )}
        </div>

        <div className="row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
          <label className="row" style={{ gap: '0.4rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={includeXDefault}
              onChange={(e) => setIncludeXDefault(e.target.checked)}
            />
            <span>{ui.includeXDefaultLabel}</span>
          </label>
          {pattern !== 'query' && (
            <label className="row" style={{ gap: '0.4rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={lowercasePath}
                onChange={(e) => setLowercasePath(e.target.checked)}
              />
              <span>{ui.lowercasePathLabel}</span>
            </label>
          )}
        </div>

        <div className="stack" style={{ gap: '0.4rem' }}>
          <span className="meta">
            {ui.presetsLabel} — {ui.quickAddLabel}
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
            {LOCALE_PRESETS.map((preset) => {
              const active = entries.some(
                (entry) => entry.code.trim().toLowerCase() === preset.code.toLowerCase(),
              );
              return (
                <button
                  key={preset.code}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => handleQuickAddToEntries(preset.code)}
                  style={{
                    padding: '0.28rem 0.6rem',
                    fontSize: '0.82rem',
                    direction: 'ltr',
                  }}
                >
                  {active && <IconCheck size={14} aria-hidden />}
                  {preset.code}
                </button>
              );
            })}
          </div>
        </div>

        {bulkError && (
          <div
            role="alert"
            className="row"
            style={{
              gap: '0.4rem',
              color: '#dc2626',
              fontSize: '0.9rem',
            }}
          >
            <IconAlertTriangle size={16} aria-hidden />
            <span>{bulkError}</span>
          </div>
        )}

        <div className="actions">
          <button type="button" className="btn primary" onClick={handleApplyBulk}>
            <IconWorld size={18} aria-hidden />
            {ui.applyBulkBtn}
          </button>
          <button type="button" className="btn" onClick={handleResetDefaults}>
            <IconRefresh size={18} aria-hidden />
            {ui.resetBtn}
          </button>
        </div>
      </section>

      <section className="panel stack">
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong className="row" style={{ gap: '0.45rem' }}>
            <IconLink size={18} aria-hidden />
            {ui.entriesHeading}
            <span
              className="meta"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              ({formatNumber(lang, entries.length)} {ui.entriesCountLabel})
            </span>
          </strong>
          <div className="actions">
            <button
              type="button"
              className="btn"
              onClick={handleAddRow}
              disabled={entries.length >= MAX_ENTRIES}
            >
              <IconPlus size={16} aria-hidden />
              {ui.addRowBtn}
            </button>
            {!audit.hasXDefault && (
              <button
                type="button"
                className="btn"
                onClick={() => handleQuickAddToEntries('x-default')}
                disabled={entries.length >= MAX_ENTRIES}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addXDefaultBtn}
              </button>
            )}
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colCode}</th>
                <th>{ui.colUrl}</th>
                <th>{ui.colReturn}</th>
                <th>{ui.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const severity = entrySeverities.get(entry.id);
                const borderColor =
                  severity === 'error'
                    ? '#dc2626'
                    : severity === 'warning'
                      ? '#d97706'
                      : undefined;
                return (
                  <tr key={entry.id}>
                    <td style={{ minWidth: '130px' }}>
                      <input
                        type="text"
                        value={entry.code}
                        placeholder={ui.codePlaceholder}
                        aria-label={ui.colCode}
                        onChange={(e) =>
                          handleUpdateEntry(entry.id, { code: e.target.value })
                        }
                        style={{
                          width: '100%',
                          direction: 'ltr',
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                          borderColor,
                        }}
                      />
                    </td>
                    <td style={{ minWidth: '240px', width: '100%' }}>
                      <input
                        type="url"
                        value={entry.url}
                        placeholder={ui.urlPlaceholder}
                        aria-label={ui.colUrl}
                        onChange={(e) =>
                          handleUpdateEntry(entry.id, { url: e.target.value })
                        }
                        style={{
                          width: '100%',
                          direction: 'ltr',
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                          borderColor,
                        }}
                      />
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn"
                        aria-pressed={entry.hasReturnTags}
                        title={ui.returnToggleTitle}
                        onClick={() =>
                          handleUpdateEntry(entry.id, {
                            hasReturnTags: !entry.hasReturnTags,
                          })
                        }
                        style={{
                          padding: '0.28rem 0.55rem',
                          fontSize: '0.82rem',
                          color: entry.hasReturnTags ? '#16a34a' : '#dc2626',
                        }}
                      >
                        {entry.hasReturnTags ? ui.returnYes : ui.returnNo}
                      </button>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn"
                        aria-label={ui.removeRowAria}
                        onClick={() => handleRemoveEntry(entry.id)}
                        style={{ padding: '0.28rem 0.5rem' }}
                      >
                        <IconTrash size={16} aria-hidden />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel stack">
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong className="row" style={{ gap: '0.45rem' }}>
            <IconAdjustments size={18} aria-hidden />
            {ui.canonicalHeading}
          </strong>
          <span
            className="meta"
            style={{
              color:
                audit.canonicalStatus === 'mismatch'
                  ? '#dc2626'
                  : audit.canonicalStatus === 'missing'
                    ? '#d97706'
                    : '#16a34a',
              fontWeight: 600,
            }}
          >
            {audit.canonicalStatus === 'missing'
              ? ui.noCanonicalBadge
              : canonicalOverride.trim()
                ? ui.customCanonicalBadge
                : ui.selfCanonicalBadge}
          </span>
        </div>

        <div className="pair">
          <label htmlFor={`${uid}-active-page`}>
            {ui.activePageLabel}
            <select
              id={`${uid}-active-page`}
              value={activeValidEntry?.id ?? ''}
              onChange={(e) => setActiveEntryId(e.target.value)}
              disabled={audit.validEntries.length === 0}
              style={{ direction: 'ltr' }}
            >
              {audit.validEntries.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.code} — {entry.url}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor={`${uid}-canonical-override`}>
            {ui.canonicalOverrideLabel}
            <input
              id={`${uid}-canonical-override`}
              type="url"
              value={canonicalOverride}
              placeholder={ui.canonicalOverridePlaceholder}
              onChange={(e) => setCanonicalOverride(e.target.value)}
              disabled={!includeCanonical}
              style={{ direction: 'ltr' }}
            />
          </label>
        </div>

        <label className="row" style={{ gap: '0.4rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={includeCanonical}
            onChange={(e) => setIncludeCanonical(e.target.checked)}
          />
          <span>{ui.includeCanonicalLabel}</span>
        </label>
      </section>

      <div className="split">
        <section className="panel stack">
          <strong className="row" style={{ gap: '0.45rem' }}>
            {audit.errorCount > 0 ? (
              <IconAlertTriangle size={18} color="#dc2626" aria-hidden />
            ) : (
              <IconCircleCheck size={18} color="#16a34a" aria-hidden />
            )}
            {ui.auditHeading}
          </strong>

          {audit.issues.length === 0 ? (
            <div
              className="row"
              style={{
                gap: '0.5rem',
                color: '#16a34a',
                fontSize: '0.94rem',
              }}
            >
              <IconCircleCheck size={18} aria-hidden />
              <span>{ui.auditAllClear}</span>
            </div>
          ) : (
            <ul
              className="stack"
              style={{ listStyle: 'none', padding: 0, margin: 0, gap: '0.55rem' }}
            >
              {audit.issues.map((issue) => {
                const isError = issue.severity === 'error';
                const isWarn = issue.severity === 'warning';
                const color = isError ? '#dc2626' : isWarn ? '#d97706' : '#2563eb';
                const badgeText = isError
                  ? ui.severityError
                  : isWarn
                    ? ui.severityWarning
                    : ui.severityInfo;
                const canFix =
                  Boolean(issue.suggestion) ||
                  issue.code === 'missing-x-default' ||
                  issue.code === 'missing-canonical' ||
                  issue.code === 'non-reciprocal';
                return (
                  <li
                    key={issue.id}
                    role={isError ? 'alert' : undefined}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      padding: '0.5rem 0.65rem',
                      borderRadius: '0.5rem',
                      border: `1px solid ${color}33`,
                      background: `${color}0f`,
                    }}
                  >
                    <div
                      className="row"
                      style={{ gap: '0.45rem', alignItems: 'flex-start', flex: '1 1 200px' }}
                    >
                      {isError || isWarn ? (
                        <IconAlertTriangle size={16} color={color} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                      ) : (
                        <IconInfoCircle size={16} color={color} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                      )}
                      <div style={{ fontSize: '0.88rem' }}>
                        <strong style={{ color, marginInlineEnd: '0.35rem' }}>
                          {badgeText}:
                        </strong>
                        <span>{getIssueText(ui, issue)}</span>
                      </div>
                    </div>
                    {canFix && (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => handleApplyIssueFix(issue)}
                        style={{ padding: '0.2rem 0.55rem', fontSize: '0.8rem' }}
                      >
                        {ui.applyFixBtn}
                        {issue.suggestion && issue.code !== 'insecure-http' && issue.code !== 'url-fragment' && issue.code !== 'canonical-mismatch'
                          ? ` → ${issue.suggestion}`
                          : ''}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="panel stack">
          <div className="stack" style={{ gap: '0.2rem' }}>
            <strong className="row" style={{ gap: '0.45rem' }}>
              <IconWorld size={18} aria-hidden />
              {ui.matrixHeading}
            </strong>
            <span className="meta">{ui.matrixSubtitle}</span>
          </div>

          {matrixSize > 0 ? (
            <div className="table-scroll" style={{ direction: 'ltr' }}>
              <svg
                role="img"
                aria-label={ui.matrixAria}
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                width={svgWidth}
                height={svgHeight}
                style={{
                  display: 'block',
                  maxWidth: '100%',
                  height: 'auto',
                  direction: 'ltr',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {audit.matrixEntries.map((col, colIdx) => {
                  const x = labelColWidth + colIdx * cellSize + cellSize / 2;
                  return (
                    <text
                      key={`col-${col.id}`}
                      x={x}
                      y={headerRowHeight - 10}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fill="currentColor"
                      style={{ direction: 'ltr' }}
                    >
                      {col.code.length > 7 ? `${col.code.slice(0, 6)}…` : col.code}
                    </text>
                  );
                })}

                {audit.matrixEntries.map((row, rowIdx) => {
                  const yCenter = headerRowHeight + rowIdx * cellSize + cellSize / 2;
                  return (
                    <g key={`row-${row.id}`}>
                      <text
                        x={labelColWidth - 8}
                        y={yCenter + 4}
                        textAnchor="end"
                        fontSize="11"
                        fontWeight="600"
                        fill="currentColor"
                        style={{ direction: 'ltr' }}
                      >
                        {row.code.length > 10 ? `${row.code.slice(0, 9)}…` : row.code}
                      </text>
                      {audit.matrix[rowIdx].map((cell, colIdx) => {
                        const x = labelColWidth + colIdx * cellSize + 2;
                        const y = headerRowHeight + rowIdx * cellSize + 2;
                        const size = cellSize - 4;
                        let bg = '#dcfce7';
                        let fg = '#15803d';
                        let symbol = '↔';
                        if (cell.status === 'self') {
                          bg = '#dbeafe';
                          fg = '#1d4ed8';
                          symbol = '•';
                        } else if (cell.status === 'one-way') {
                          bg = '#fef3c7';
                          fg = '#b45309';
                          symbol = '→';
                        } else if (cell.status === 'missing') {
                          bg = '#fee2e2';
                          fg = '#b91c1c';
                          symbol = '×';
                        }
                        return (
                          <g key={`cell-${cell.fromId}-${cell.toId}`}>
                            <rect
                              x={x}
                              y={y}
                              width={size}
                              height={size}
                              rx={6}
                              fill={bg}
                              stroke={fg}
                              strokeOpacity={0.25}
                            />
                            <text
                              x={x + size / 2}
                              y={y + size / 2 + 5}
                              textAnchor="middle"
                              fontSize="15"
                              fontWeight="700"
                              fill={fg}
                              style={{ direction: 'ltr' }}
                            >
                              {symbol}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
              </svg>
            </div>
          ) : (
            <span className="meta">{ui.outputEmpty}</span>
          )}

          {audit.validEntries.length > 12 && (
            <span className="meta">{ui.matrixTruncatedNote}</span>
          )}

          <div
            className="row"
            style={{ flexWrap: 'wrap', gap: '0.85rem', fontSize: '0.82rem' }}
          >
            <span className="row" style={{ gap: '0.3rem', color: '#1d4ed8' }}>
              <strong>•</strong> {ui.matrixLegendSelf}
            </span>
            <span className="row" style={{ gap: '0.3rem', color: '#15803d' }}>
              <strong>↔</strong> {ui.matrixLegendReciprocal}
            </span>
            <span className="row" style={{ gap: '0.3rem', color: '#b45309' }}>
              <strong>→</strong> {ui.matrixLegendOneWay}
            </span>
            <span className="row" style={{ gap: '0.3rem', color: '#b91c1c' }}>
              <strong>×</strong> {ui.matrixLegendMissing}
            </span>
          </div>
        </section>
      </div>

      <section className="panel stack">
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
        >
          <strong className="row" style={{ gap: '0.45rem' }}>
            <IconCode size={18} aria-hidden />
            {ui.outputHeading}
          </strong>

          <div className="actions" role="tablist" aria-label={ui.outputHeading}>
            <button
              type="button"
              role="tab"
              aria-selected={outputFormat === 'html'}
              className={outputFormat === 'html' ? 'btn primary' : 'btn'}
              onClick={() => setOutputFormat('html')}
            >
              {ui.tabHtml}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={outputFormat === 'xml'}
              className={outputFormat === 'xml' ? 'btn primary' : 'btn'}
              onClick={() => setOutputFormat('xml')}
            >
              {ui.tabXml}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={outputFormat === 'http'}
              className={outputFormat === 'http' ? 'btn primary' : 'btn'}
              onClick={() => setOutputFormat('http')}
            >
              {ui.tabHttp}
            </button>
          </div>
        </div>

        {outputFormat === 'http' && (
          <div className="row" style={{ gap: '0.6rem', flexWrap: 'wrap' }}>
            <label htmlFor={`${uid}-http-mode`} className="row" style={{ gap: '0.45rem' }}>
              <span className="meta">{ui.httpModeLabel}</span>
              <select
                id={`${uid}-http-mode`}
                value={httpMode}
                onChange={(e) => setHttpMode(e.target.value as HttpHeaderMode)}
              >
                <option value="header">{ui.httpModeHeader}</option>
                <option value="nginx">{ui.httpModeNginx}</option>
              </select>
            </label>
          </div>
        )}

        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}
        >
          <span className="meta">
            {outputFormat === 'html' && activeValidEntry
              ? interpolate(ui.outputSummaryHtml, { code: activeValidEntry.code })
              : outputFormat === 'xml'
                ? interpolate(ui.outputSummaryXml, {
                    urls: formatNumber(lang, uniqueXmlLocCount),
                    links: formatNumber(lang, uniqueXmlLocCount * audit.validEntries.length),
                  })
                : ui.outputSummaryHttp}
          </span>
          <span
            className="meta"
            style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}
          >
            {formatNumber(lang, lineCount)} {ui.lineCountLabel} ·{' '}
            {formatNumber(lang, outputText.length)} {ui.charCountLabel}
          </span>
        </div>

        {outputText ? (
          <div className="table-scroll">
            <pre
              className="output"
              style={{
                direction: 'ltr',
                textAlign: 'left',
                margin: 0,
                whiteSpace: outputFormat === 'http' ? 'pre-wrap' : 'pre',
                wordBreak: outputFormat === 'http' ? 'break-all' : 'normal',
                fontSize: '0.84rem',
                lineHeight: 1.55,
                maxHeight: '360px',
                overflow: 'auto',
              }}
            >
              <code dir="ltr">{outputText}</code>
            </pre>
          </div>
        ) : (
          <div className="meta">{ui.outputEmpty}</div>
        )}

        <div className="actions">
          <Copy text={outputText} common={common} />
          <Download
            common={common}
            text={outputText}
            name={outputMeta.filename}
            type={outputMeta.mimeType}
          />
        </div>
      </section>
    </div>
  );
}
