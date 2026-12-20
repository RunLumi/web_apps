import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_OPTIONS,
  extractEmails,
  formatEmails,
  MAX_FILE_BYTES,
  SAMPLE_TEXT,
  type EmailType,
  type OutputFormat,
  type SortOrder,
} from './extractor';

const OUTPUT_FORMATS: readonly OutputFormat[] = ['lines', 'comma', 'semicolon', 'json', 'csv'];
const ALLOWED_EXTENSIONS: readonly string[] = [
  '.txt',
  '.csv',
  '.log',
  '.html',
  '.htm',
  '.eml',
  '.json',
];

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState<string>(SAMPLE_TEXT);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('lines');
  const [sortOrder, setSortOrder] = useState<SortOrder>(DEFAULT_OPTIONS.sortOrder);
  const [dedupe, setDedupe] = useState<boolean>(DEFAULT_OPTIONS.dedupe);
  const [caseSensitiveLocal, setCaseSensitiveLocal] = useState<boolean>(
    DEFAULT_OPTIONS.caseSensitiveLocal,
  );
  const [lowercase, setLowercase] = useState<boolean>(DEFAULT_OPTIONS.lowercase);
  const [decodeObfuscated, setDecodeObfuscated] = useState<boolean>(
    DEFAULT_OPTIONS.decodeObfuscated,
  );
  const [excludeRole, setExcludeRole] = useState<boolean>(DEFAULT_OPTIONS.excludeRole);
  const [excludeDisposable, setExcludeDisposable] = useState<boolean>(
    DEFAULT_OPTIONS.excludeDisposable,
  );
  const [includeDomains, setIncludeDomains] = useState<string>(DEFAULT_OPTIONS.includeDomains);
  const [excludeDomains, setExcludeDomains] = useState<string>(DEFAULT_OPTIONS.excludeDomains);
  const [fileError, setFileError] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const outcome = useMemo(
    () =>
      extractEmails(source, {
        dedupe,
        caseSensitiveLocal,
        lowercase,
        decodeObfuscated,
        excludeRole,
        excludeDisposable,
        includeDomains,
        excludeDomains,
        sortOrder,
      }),
    [
      source,
      dedupe,
      caseSensitiveLocal,
      lowercase,
      decodeObfuscated,
      excludeRole,
      excludeDisposable,
      includeDomains,
      excludeDomains,
      sortOrder,
    ],
  );

  const typeLabel = (type: EmailType): string => {
    if (type === 'role') return ui.typeRole;
    if (type === 'disposable') return ui.typeDisposable;
    return ui.typeStandard;
  };

  const formattedOutput = useMemo(() => {
    if (!outcome.ok) return '';
    return formatEmails(outcome.emails, outputFormat, typeLabel);
  }, [outcome, outputFormat, ui.typeRole, ui.typeDisposable, ui.typeStandard]);

  const formatLabel = (fmt: OutputFormat): string => {
    if (fmt === 'lines') return ui.formatLines;
    if (fmt === 'comma') return ui.formatComma;
    if (fmt === 'semicolon') return ui.formatSemicolon;
    if (fmt === 'json') return ui.formatJson;
    return ui.formatCsv;
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isAllowed = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!isAllowed) {
      setFileError(ui.fileErrorType);
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setFileError(ui.fileErrorSize);
      return;
    }

    try {
      const content = await file.text();
      setFileError('');
      setSource(content);
    } catch {
      setFileError(ui.fileErrorRead);
    }
  };

  const downloadName =
    outputFormat === 'csv'
      ? 'extracted-emails.csv'
      : outputFormat === 'json'
        ? 'extracted-emails.json'
        : 'extracted-emails.txt';

  const downloadType =
    outputFormat === 'csv'
      ? 'text/csv'
      : outputFormat === 'json'
        ? 'application/json'
        : 'text/plain';

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.inputHeading}</h2>
          <div className="actions">
            <input
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_EXTENSIONS.join(',')}
              aria-label={ui.uploadFile}
              hidden
              onChange={handleFileChange}
            />
            <button
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
            >
              {ui.uploadFile}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setFileError('');
                setSource(source ? '' : SAMPLE_TEXT);
              }}
            >
              {source ? ui.clear : ui.loadSample}
            </button>
          </div>
        </div>

        {fileError && <p role="alert">{fileError}</p>}

        <textarea
          aria-label={ui.inputHeading}
          spellCheck={false}
          rows={10}
          placeholder={ui.placeholder}
          value={source}
          onChange={(e) => {
            setFileError('');
            setSource(e.target.value);
          }}
        />

        <h3>{ui.optionsHeading}</h3>

        <label>
          {ui.sortLabel}
          <select
            value={sortOrder}
            onChange={(e) => {
              const value = e.target.value;
              if (value === 'original' || value === 'alpha' || value === 'domain') {
                setSortOrder(value);
              }
            }}
          >
            <option value="original">{ui.sortOriginal}</option>
            <option value="alpha">{ui.sortAlpha}</option>
            <option value="domain">{ui.sortDomain}</option>
          </select>
        </label>

        <div className="pair">
          <label>
            {ui.includeDomainsLabel}
            <input
              type="text"
              dir="ltr"
              placeholder={ui.includeDomainsPlaceholder}
              value={includeDomains}
              onChange={(e) => setIncludeDomains(e.target.value)}
            />
          </label>

          <label>
            {ui.excludeDomainsLabel}
            <input
              type="text"
              dir="ltr"
              placeholder={ui.excludeDomainsPlaceholder}
              value={excludeDomains}
              onChange={(e) => setExcludeDomains(e.target.value)}
            />
          </label>
        </div>

        <label className="check">
          <input
            type="checkbox"
            checked={dedupe}
            onChange={(e) => setDedupe(e.target.checked)}
          />
          {ui.dedupe}
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={lowercase}
            onChange={(e) => {
              const next = e.target.checked;
              setLowercase(next);
              if (next) setCaseSensitiveLocal(false);
            }}
          />
          {ui.lowercase}
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={caseSensitiveLocal}
            onChange={(e) => {
              const next = e.target.checked;
              setCaseSensitiveLocal(next);
              if (next) setLowercase(false);
            }}
          />
          {ui.caseSensitiveLocal}
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={decodeObfuscated}
            onChange={(e) => setDecodeObfuscated(e.target.checked)}
          />
          {ui.decodeObfuscated}
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={excludeRole}
            onChange={(e) => setExcludeRole(e.target.checked)}
          />
          {ui.excludeRole}
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={excludeDisposable}
            onChange={(e) => setExcludeDisposable(e.target.checked)}
          />
          {ui.excludeDisposable}
        </label>

        <p className="meta">{ui.privacyNote}</p>
      </div>

      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>

        <div className="actions" role="group" aria-label={ui.outputFormatLabel}>
          {OUTPUT_FORMATS.map((fmt) => (
            <button
              key={fmt}
              type="button"
              className={outputFormat === fmt ? 'btn primary' : 'btn'}
              aria-pressed={outputFormat === fmt}
              onClick={() => setOutputFormat(fmt)}
            >
              {formatLabel(fmt)}
            </button>
          ))}
        </div>

        <div aria-live="polite">
          {!outcome.ok ? (
            <p role="alert">{ui.errorLimit}</p>
          ) : !source.trim() ? (
            <p>{ui.emptyPrompt}</p>
          ) : outcome.stats.totalFound > 0 ? (
            <div className="stack">
              <div className="row">
                <div className="stat">
                  <strong>{formatNumber(lang, outcome.stats.uniqueEmails)}</strong>{' '}
                  <span>{ui.statUnique}</span>
                </div>
                <div className="stat">
                  <strong>{formatNumber(lang, outcome.stats.totalFound)}</strong>{' '}
                  <span>{ui.statTotal}</span>
                </div>
                <div className="stat">
                  <strong>{formatNumber(lang, outcome.stats.duplicatesRemoved)}</strong>{' '}
                  <span>{ui.statDuplicates}</span>
                </div>
                <div className="stat">
                  <strong>{formatNumber(lang, outcome.stats.uniqueDomains)}</strong>{' '}
                  <span>{ui.statDomains}</span>
                </div>
              </div>
              {outcome.stats.excludedCount > 0 && (
                <p className="meta">
                  {formatNumber(lang, outcome.stats.excludedCount)} {ui.statExcluded}
                </p>
              )}
            </div>
          ) : (
            <p>{ui.noEmailsFound}</p>
          )}
        </div>

        <pre className="output" dir="ltr">
          {formattedOutput}
        </pre>

        <div className="actions">
          <Copy common={common} text={formattedOutput} />
          <Download
            common={common}
            text={formattedOutput}
            name={downloadName}
            type={downloadType}
          />
        </div>

        {outcome.ok && outcome.domains.length > 0 && (
          <div className="stack">
            <h3>{ui.domainTableHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colDomain}</th>
                    <th>{ui.colUniqueEmails}</th>
                    <th>{ui.colOccurrences}</th>
                  </tr>
                </thead>
                <tbody>
                  {outcome.domains.map((entry) => (
                    <tr key={entry.domain}>
                      <td dir="ltr">{entry.domain}</td>
                      <td>{formatNumber(lang, entry.uniqueCount)}</td>
                      <td>{formatNumber(lang, entry.totalOccurrences)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
