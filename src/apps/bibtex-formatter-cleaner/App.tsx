import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconCode,
  IconFileText,
  IconInfoCircle,
  IconHash,
  IconListDetails,
  IconRestore,
  IconTrash,
  IconUpload,
  IconWand,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_FORMAT_OPTIONS,
  MAX_INPUT_CHARS,
  SAMPLE_BIBTEX,
  processBibtex,
  type CitationStyle,
  type DelimiterStyle,
  type FieldCase,
  type FormatOptions,
  type IndentStyle,
  type KeyCase,
  type KeyTemplate,
  type LintIssue,
  type ParseIssue,
  type SortBy,
} from './bibtex';

type OutputTab = 'formatted' | 'keys' | 'lint' | 'citations';

const KEY_TEMPLATES: KeyTemplate[] = [
  'authYear',
  'authYearTitle',
  'auth_year_venue',
  'firstAuthShortYear',
  'authHyphenYearTitle',
];

const KEY_CASES: KeyCase[] = ['lower', 'pascal'];
const INDENT_STYLES: IndentStyle[] = ['2', '4', 'tab'];
const FIELD_CASES: FieldCase[] = ['lower', 'preserve'];
const SORT_OPTIONS: SortBy[] = ['none', 'key', 'yearDesc', 'yearAsc', 'author', 'type'];
const DELIMITER_STYLES: DelimiterStyle[] = ['braces', 'quotes'];
const CITATION_STYLES: CitationStyle[] = ['apa7', 'ieee', 'mla9'];

const BAR_COLORS = [
  '#2563eb',
  '#0891b2',
  '#7c3aed',
  '#16a34a',
  '#d97706',
  '#dc2626',
  '#4f46e5',
];

function fillTemplate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) =>
    key in values ? String(values[key]) : '',
  );
}

function describeParseIssue(issue: ParseIssue, ui: Record<string, string>): string {
  switch (issue.code) {
    case 'inputTooLarge':
      return fillTemplate(ui.parseErrTooLarge, {
        max: MAX_INPUT_CHARS,
      });
    case 'tooManyEntries':
      return fillTemplate(ui.parseErrTooMany, {
        max: issue.detail ?? '',
      });
    case 'missingEntryType':
      return fillTemplate(ui.parseErrMissingType, {
        line: issue.line,
        col: issue.col,
      });
    case 'missingKey':
      return fillTemplate(ui.parseErrMissingKey, {
        line: issue.line,
        col: issue.col,
        detail: issue.detail ?? '',
      });
    case 'expectedEquals':
      return fillTemplate(ui.parseErrExpectedEquals, {
        line: issue.line,
        col: issue.col,
        detail: issue.detail ?? '',
      });
    case 'unclosedBrace':
      return fillTemplate(ui.parseErrUnclosedBrace, {
        line: issue.line,
        col: issue.col,
      });
    case 'unclosedQuote':
      return fillTemplate(ui.parseErrUnclosedQuote, {
        line: issue.line,
        col: issue.col,
      });
  }
}

function describeLintIssue(issue: LintIssue, ui: Record<string, string>): string {
  switch (issue.code) {
    case 'missingField':
      return fillTemplate(ui.lintMissingField, {
        field: issue.field ?? '',
      });
    case 'invalidYear':
      return fillTemplate(ui.lintInvalidYear, {
        value: issue.detail ?? '',
      });
    case 'malformedDoi':
      return fillTemplate(ui.lintMalformedDoi, {
        value: issue.detail ?? '',
      });
    case 'normalizedDoi':
      return fillTemplate(ui.lintNormalizedDoi, {
        value: issue.detail ?? '',
      });
    case 'normalizedPages':
      return fillTemplate(ui.lintNormalizedPages, {
        value: issue.detail ?? '',
      });
    case 'duplicateKey':
      return fillTemplate(ui.lintDuplicateKey, {
        other: issue.otherKey ?? '',
      });
    case 'duplicateDoi':
      return fillTemplate(ui.lintDuplicateDoi, {
        other: issue.otherKey ?? '',
        value: issue.detail ?? '',
      });
    case 'fuzzyDuplicateTitle':
      return fillTemplate(ui.lintFuzzyTitle, {
        other: issue.otherKey ?? '',
        value: issue.detail ?? '',
      });
    case 'strippedFields':
      return ui.lintStrippedFields;
    case 'protectedTitle':
      return ui.lintProtectedTitle;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [input, setInput] = useState<string>(SAMPLE_BIBTEX);
  const [options, setOptions] = useState<FormatOptions>(DEFAULT_FORMAT_OPTIONS);
  const [activeTab, setActiveTab] = useState<OutputTab>('formatted');
  const [citationStyle, setCitationStyle] = useState<CitationStyle>('apa7');
  const [uploadError, setUploadError] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const updateOption = <K extends keyof FormatOptions>(key: K, value: FormatOptions[K]) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const result = useMemo(
    () => processBibtex(input, options, citationStyle),
    [input, options, citationStyle],
  );

  const totalEntries = result.parsed.entries.length;
  const warningAndErrorCount = result.issues.filter(
    (iss) => iss.severity === 'error' || iss.severity === 'warning',
  ).length;
  const cleanFraction = totalEntries > 0 ? result.cleanCount / totalEntries : 0;

  const citationsPlainText = useMemo(
    () => result.citations.map((c) => c.text).join('\n\n'),
    [result.citations],
  );

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_INPUT_CHARS * 4) {
      setUploadError(ui.uploadErrTooLarge);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (content.length > MAX_INPUT_CHARS) {
        setUploadError(fillTemplate(ui.parseErrTooLarge, { max: MAX_INPUT_CHARS }));
        return;
      }
      setUploadError('');
      setInput(content);
    };
    reader.onerror = () => {
      setUploadError(ui.uploadErrRead);
    };
    reader.readAsText(file, 'utf-8');
  };

  const keyTemplateLabel = (tpl: KeyTemplate) => {
    switch (tpl) {
      case 'authYear':
        return ui.tplAuthYear;
      case 'authYearTitle':
        return ui.tplAuthYearTitle;
      case 'auth_year_venue':
        return ui.tplAuthYearVenue;
      case 'firstAuthShortYear':
        return ui.tplFirstAuthShortYear;
      case 'authHyphenYearTitle':
        return ui.tplAuthHyphenYearTitle;
    }
  };

  const sortLabel = (s: SortBy) => {
    switch (s) {
      case 'none':
        return ui.sortNone;
      case 'key':
        return ui.sortKey;
      case 'yearDesc':
        return ui.sortYearDesc;
      case 'yearAsc':
        return ui.sortYearAsc;
      case 'author':
        return ui.sortAuthor;
      case 'type':
        return ui.sortType;
    }
  };

  const indentLabel = (ind: IndentStyle) => {
    switch (ind) {
      case '2':
        return ui.indent2;
      case '4':
        return ui.indent4;
      case 'tab':
        return ui.indentTab;
    }
  };

  const citationStyleLabel = (st: CitationStyle) => {
    switch (st) {
      case 'apa7':
        return ui.citeApa7;
      case 'ieee':
        return ui.citeIeee;
      case 'mla9':
        return ui.citeMla9;
    }
  };

  const severityLabel = (sev: LintIssue['severity']) => {
    switch (sev) {
      case 'error':
        return ui.sevError;
      case 'warning':
        return ui.sevWarning;
      case 'info':
        return ui.sevInfo;
    }
  };

  const svgRows = result.typeCounts;
  const maxTypeCount = Math.max(1, ...svgRows.map((r) => r.count));
  const rowHeight = 28;
  const topSectionHeight = 56;
  const svgHeight = Math.max(120, topSectionHeight + svgRows.length * rowHeight + 24);
  const barTrackX = 160;
  const barTrackWidth = 390;

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <div className="row">
            <h2>{ui.inputHeading}</h2>
            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={16} aria-hidden />
                {ui.uploadBtn}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".bib,.txt,text/plain"
                hidden
                onChange={handleFileUpload}
              />
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setUploadError('');
                  setInput(SAMPLE_BIBTEX);
                }}
              >
                <IconWand size={16} aria-hidden />
                {ui.loadSample}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setUploadError('');
                  setInput('');
                }}
              >
                <IconTrash size={16} aria-hidden />
                {ui.clear}
              </button>
            </div>
          </div>

          <label>
            {ui.inputLabel}
            <textarea
              dir="ltr"
              spellCheck={false}
              rows={13}
              maxLength={MAX_INPUT_CHARS}
              placeholder={ui.inputPlaceholder}
              value={input}
              onChange={(e) => {
                setUploadError('');
                setInput(e.target.value);
              }}
              style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.84rem' }}
            />
          </label>

          <p className="meta">
            {fillTemplate(ui.inputMeta, {
              chars: formatNumber(lang, input.length),
              maxChars: formatNumber(lang, MAX_INPUT_CHARS),
              entries: formatNumber(lang, totalEntries),
            })}
          </p>

          {uploadError && (
            <p role="alert" className="meta">
              {uploadError}
            </p>
          )}

          {result.parsed.issues.length > 0 && (
            <div role="alert" className="panel stack">
              <strong>{ui.parseErrorsHeading}</strong>
              <ul className="stack" style={{ margin: 0, paddingInlineStart: '1.2rem' }}>
                {result.parsed.issues.map((issue, i) => (
                  <li key={`${issue.code}-${issue.line}-${i}`} className="meta">
                    {describeParseIssue(issue, ui)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="panel stack">
            <div className="row">
              <h3>{ui.optionsHeading}</h3>
              <button
                type="button"
                className="btn"
                onClick={() => setOptions(DEFAULT_FORMAT_OPTIONS)}
              >
                <IconRestore size={15} aria-hidden />
                {ui.resetOptions}
              </button>
            </div>

            <div className="pair">
              <label>
                {ui.keyTemplateLabel}
                <select
                  value={options.keyTemplate}
                  disabled={!options.regenerateKeys}
                  onChange={(e) => updateOption('keyTemplate', e.target.value as KeyTemplate)}
                >
                  {KEY_TEMPLATES.map((tpl) => (
                    <option key={tpl} value={tpl}>
                      {keyTemplateLabel(tpl)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.keyCaseLabel}
                <select
                  value={options.keyCase}
                  disabled={!options.regenerateKeys}
                  onChange={(e) => updateOption('keyCase', e.target.value as KeyCase)}
                >
                  {KEY_CASES.map((kc) => (
                    <option key={kc} value={kc}>
                      {kc === 'lower' ? ui.caseLower : ui.casePascal}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.indentLabel}
                <select
                  value={options.indent}
                  onChange={(e) => updateOption('indent', e.target.value as IndentStyle)}
                >
                  {INDENT_STYLES.map((ind) => (
                    <option key={ind} value={ind}>
                      {indentLabel(ind)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.delimiterLabel}
                <select
                  value={options.delimiter}
                  onChange={(e) => updateOption('delimiter', e.target.value as DelimiterStyle)}
                >
                  {DELIMITER_STYLES.map((d) => (
                    <option key={d} value={d}>
                      {d === 'braces' ? ui.delimBraces : ui.delimQuotes}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.fieldCaseLabel}
                <select
                  value={options.fieldCase}
                  onChange={(e) => updateOption('fieldCase', e.target.value as FieldCase)}
                >
                  {FIELD_CASES.map((fc) => (
                    <option key={fc} value={fc}>
                      {fc === 'lower' ? ui.fieldCaseLower : ui.fieldCasePreserve}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.sortLabel}
                <select
                  value={options.sortBy}
                  onChange={(e) => updateOption('sortBy', e.target.value as SortBy)}
                >
                  {SORT_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {sortLabel(s)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={options.regenerateKeys}
                  onChange={(e) => updateOption('regenerateKeys', e.target.checked)}
                />
                <span>{ui.optRegenerateKeys}</span>
              </label>
              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={options.alignEquals}
                  onChange={(e) => updateOption('alignEquals', e.target.checked)}
                />
                <span>{ui.optAlignEquals}</span>
              </label>
            </div>

            <div className="pair">
              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={options.canonicalOrder}
                  onChange={(e) => updateOption('canonicalOrder', e.target.checked)}
                />
                <span>{ui.optCanonicalOrder}</span>
              </label>
              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={options.trailingComma}
                  onChange={(e) => updateOption('trailingComma', e.target.checked)}
                />
                <span>{ui.optTrailingComma}</span>
              </label>
            </div>

            <div className="pair">
              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={options.stripUnused}
                  onChange={(e) => updateOption('stripUnused', e.target.checked)}
                />
                <span>{ui.optStripUnused}</span>
              </label>
              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={options.normalizeDoi}
                  onChange={(e) => updateOption('normalizeDoi', e.target.checked)}
                />
                <span>{ui.optNormalizeDoi}</span>
              </label>
            </div>

            <div className="pair">
              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={options.normalizePages}
                  onChange={(e) => updateOption('normalizePages', e.target.checked)}
                />
                <span>{ui.optNormalizePages}</span>
              </label>
              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={options.protectTitleCase}
                  onChange={(e) => updateOption('protectTitleCase', e.target.checked)}
                />
                <span>{ui.optProtectTitle}</span>
              </label>
            </div>

            <div className="pair">
              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={options.protectProperNouns}
                  disabled={!options.protectTitleCase}
                  onChange={(e) => updateOption('protectProperNouns', e.target.checked)}
                />
                <span>{ui.optProtectProperNouns}</span>
              </label>
              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={options.deduplicate}
                  onChange={(e) => updateOption('deduplicate', e.target.checked)}
                />
                <span>{ui.optDeduplicate}</span>
              </label>
            </div>

            <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={options.preserveStrings}
                onChange={(e) => updateOption('preserveStrings', e.target.checked)}
              />
              <span>{ui.optPreserveStrings}</span>
            </label>
          </div>
        </div>

        <div className="panel stack">
          <div className="row">
            <h2>{ui.outputHeading}</h2>
            <div className="actions">
              <Copy common={common} text={result.formatted} />
              <Download
                common={common}
                text={result.formatted}
                name="cleaned.bib"
                type="text/plain"
              />
            </div>
          </div>

          <div className="pair">
            <div className="stat">
              <span className="meta">{ui.statEntries}</span>
              <strong>{formatNumber(lang, totalEntries)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statRenamed}</span>
              <strong>{formatNumber(lang, result.renamedCount)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statIssues}</span>
              <strong>{formatNumber(lang, warningAndErrorCount)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statCleanRate}</span>
              <strong>{formatPercent(lang, cleanFraction)}</strong>
            </div>
          </div>

          <p className="meta">
            {fillTemplate(ui.summaryLine, {
              stripped: formatNumber(lang, result.strippedFieldsCount),
              dois: formatNumber(lang, result.doiNormalizedCount),
              pages: formatNumber(lang, result.pagesNormalizedCount),
              protected: formatNumber(lang, result.titlesProtectedCount),
              duplicates: formatNumber(lang, result.duplicatesCount),
            })}
          </p>

          <div className="actions" role="tablist" aria-label={ui.tabsAriaLabel}>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'formatted'}
              className={activeTab === 'formatted' ? 'btn primary' : 'btn'}
              onClick={() => setActiveTab('formatted')}
            >
              <IconCode size={16} aria-hidden />
              {ui.tabFormatted}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'keys'}
              className={activeTab === 'keys' ? 'btn primary' : 'btn'}
              onClick={() => setActiveTab('keys')}
            >
              <IconHash size={16} aria-hidden />
              {ui.tabKeys}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'lint'}
              className={activeTab === 'lint' ? 'btn primary' : 'btn'}
              onClick={() => setActiveTab('lint')}
            >
              <IconListDetails size={16} aria-hidden />
              {ui.tabLint}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'citations'}
              className={activeTab === 'citations' ? 'btn primary' : 'btn'}
              onClick={() => setActiveTab('citations')}
            >
              <IconFileText size={16} aria-hidden />
              {ui.tabCitations}
            </button>
          </div>

          {totalEntries === 0 ? (
            <p className="meta">{ui.emptyState}</p>
          ) : activeTab === 'formatted' ? (
            <div className="stack">
              <pre
                dir="ltr"
                style={{
                  maxHeight: '34rem',
                  overflow: 'auto',
                  fontSize: '0.82rem',
                  lineHeight: 1.5,
                }}
              >
                {result.formatted}
              </pre>
            </div>
          ) : activeTab === 'keys' ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colType}</th>
                    <th>{ui.colOldKey}</th>
                    <th>{ui.colNewKey}</th>
                    <th>{ui.colStatus}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.keyDiffs.map((diff, i) => (
                    <tr key={`${diff.oldKey}-${diff.newKey}-${i}`}>
                      <td>
                        <code dir="ltr">@{diff.entryType}</code>
                      </td>
                      <td>
                        <code dir="ltr">{diff.oldKey}</code>
                      </td>
                      <td>
                        <code className={diff.changed ? 'output' : undefined} dir="ltr">
                          {diff.newKey}
                        </code>
                      </td>
                      <td>{diff.changed ? ui.statusRenamed : ui.statusUnchanged}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : activeTab === 'lint' ? (
            result.issues.length === 0 ? (
              <p className="meta">
                <IconCircleCheck size={16} aria-hidden /> {ui.lintEmpty}
              </p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colSeverity}</th>
                      <th>{ui.colEntry}</th>
                      <th>{ui.colMessage}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.issues.map((issue) => (
                      <tr key={issue.id}>
                        <td>
                          {issue.severity === 'error' ? (
                            <IconAlertTriangle size={15} aria-hidden />
                          ) : issue.severity === 'warning' ? (
                            <IconAlertTriangle size={15} aria-hidden />
                          ) : (
                            <IconInfoCircle size={15} aria-hidden />
                          )}{' '}
                          {severityLabel(issue.severity)}
                        </td>
                        <td>
                          <code dir="ltr">{issue.entryKey}</code>
                        </td>
                        <td>{describeLintIssue(issue, ui)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            <div className="stack">
              <div className="row">
                <div className="actions">
                  {CITATION_STYLES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={citationStyle === st ? 'btn primary' : 'btn'}
                      aria-pressed={citationStyle === st}
                      onClick={() => setCitationStyle(st)}
                    >
                      {citationStyleLabel(st)}
                    </button>
                  ))}
                </div>
                <Copy common={common} text={citationsPlainText} />
              </div>
              <pre
                dir="ltr"
                style={{
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  maxHeight: '30rem',
                  overflow: 'auto',
                  fontSize: '0.86rem',
                  lineHeight: 1.55,
                }}
              >
                {citationsPlainText}
              </pre>
            </div>
          )}
        </div>
      </div>

      {totalEntries > 0 && (
        <div className="panel stack">
          <h3>{ui.chartHeading}</h3>
          <svg
            role="img"
            aria-label={ui.chartAriaLabel}
            viewBox={`0 0 640 ${svgHeight}`}
            width="100%"
            style={{ maxWidth: '640px', height: 'auto', display: 'block' }}
          >
            <text x="0" y="16" fontSize="13" fontWeight="600" fill="currentColor">
              {ui.chartHealthLabel}
            </text>
            <rect
              x={barTrackX}
              y="4"
              width={barTrackWidth}
              height="18"
              rx="4"
              fill="currentColor"
              fillOpacity="0.12"
            />
            {result.cleanCount > 0 && (
              <rect
                x={barTrackX}
                y="4"
                width={(result.cleanCount / totalEntries) * barTrackWidth}
                height="18"
                rx="4"
                fill="#16a34a"
              />
            )}
            {result.warningEntryCount > 0 && (
              <rect
                x={barTrackX + (result.cleanCount / totalEntries) * barTrackWidth}
                y="4"
                width={(result.warningEntryCount / totalEntries) * barTrackWidth}
                height="18"
                rx="4"
                fill="#d97706"
              />
            )}
            <text x={barTrackX + barTrackWidth + 10} y="17" fontSize="12" fill="currentColor">
              {result.cleanCount}/{totalEntries}
            </text>

            <text x="0" y="46" fontSize="13" fontWeight="600" fill="currentColor">
              {ui.chartTypesLabel}
            </text>

            {svgRows.map((row, idx) => {
              const y = topSectionHeight + idx * rowHeight;
              const width = Math.max(8, (row.count / maxTypeCount) * barTrackWidth);
              const color = BAR_COLORS[idx % BAR_COLORS.length];
              return (
                <g key={row.type}>
                  <text x="0" y={y + 15} fontSize="12" fill="currentColor">
                    @{row.type}
                  </text>
                  <rect
                    x={barTrackX}
                    y={y + 2}
                    width={barTrackWidth}
                    height="18"
                    rx="4"
                    fill="currentColor"
                    fillOpacity="0.08"
                  />
                  <rect x={barTrackX} y={y + 2} width={width} height="18" rx="4" fill={color} />
                  <text
                    x={barTrackX + barTrackWidth + 10}
                    y={y + 15}
                    fontSize="12"
                    fill="currentColor"
                  >
                    {row.count}
                  </text>
                </g>
              );
            })}
          </svg>
          <p className="meta">
            {fillTemplate(ui.chartLegend, {
              clean: formatNumber(lang, result.cleanCount),
              warned: formatNumber(lang, result.warningEntryCount),
              types: result.typeCounts.map((r) => `@${r.type}: ${r.count}`).join(', '),
            })}
          </p>
        </div>
      )}
    </div>
  );
}
