import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DOWNLOAD_INDEX_FILENAME,
  DOWNLOAD_SITEMAP_FILENAME,
  DOWNLOAD_URLS_FILENAME,
  MAX_INPUT_LENGTH,
  SAMPLE_URLS,
  SITEMAP_MAX_URLS,
  VALID_CHANGEFREQS,
  generateSitemap,
  getDefaultOptions,
  type ChangeFreq,
  type LastModMode,
  type ParseErrorCode,
  type TrailingSlashMode,
  type UrlDiagnostic,
  type XmlFormatMode,
} from './sitemap';

type OptionTab = 'normalize' | 'metadata' | 'hreflang' | 'splitting';

const MAX_DIAGNOSTICS_SHOWN = 200;
const CHUNK_PRESETS: number[] = [2, 5, 1000, SITEMAP_MAX_URLS];

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : '',
  );
}

function formatBytes(lang: string, bytes: number): string {
  const nf0 = new Intl.NumberFormat(lang, { maximumFractionDigits: 0 });
  const nf1 = new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const nf2 = new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (bytes < 1024) return `${nf0.format(bytes)} B`;
  if (bytes < 1024 * 1024) return `${nf1.format(bytes / 1024)} KB`;
  return `${nf2.format(bytes / (1024 * 1024))} MiB`;
}

export default function App({ lang, ui, common }: AppProps) {
  const todayDate = useMemo(() => getTodayIso(), []);
  const defaults = useMemo(() => getDefaultOptions(todayDate), [todayDate]);

  const [input, setInput] = useState(SAMPLE_URLS);
  const [activeTab, setActiveTab] = useState<OptionTab>('normalize');
  const [selectedFile, setSelectedFile] = useState<string>(DOWNLOAD_INDEX_FILENAME);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [enforceHttps, setEnforceHttps] = useState(defaults.enforceHttps);
  const [trailingSlash, setTrailingSlash] = useState<TrailingSlashMode>(defaults.trailingSlash);
  const [stripQuery, setStripQuery] = useState(defaults.stripQuery);
  const [stripHash, setStripHash] = useState(defaults.stripHash);
  const [deduplicate, setDeduplicate] = useState(defaults.deduplicate);
  const [sortAlphabetically, setSortAlphabetically] = useState(defaults.sortAlphabetically);

  const [defaultLastModMode, setDefaultLastModMode] = useState<LastModMode>(
    defaults.defaultLastModMode,
  );
  const [defaultLastModCustom, setDefaultLastModCustom] = useState(defaults.defaultLastModCustom);
  const [defaultChangeFreq, setDefaultChangeFreq] = useState<ChangeFreq | ''>(
    defaults.defaultChangeFreq,
  );
  const [defaultPriority, setDefaultPriority] = useState(defaults.defaultPriority);
  const [format, setFormat] = useState<XmlFormatMode>(defaults.format);
  const [includeDeclaration, setIncludeDeclaration] = useState(defaults.includeDeclaration);

  const [hreflangEnabled, setHreflangEnabled] = useState(defaults.hreflangEnabled);
  const [hreflangLocales, setHreflangLocales] = useState(defaults.hreflangLocales);
  const [hreflangDefault, setHreflangDefault] = useState(defaults.hreflangDefault);
  const [hreflangStripExistingPrefix, setHreflangStripExistingPrefix] = useState(
    defaults.hreflangStripExistingPrefix,
  );
  const [hreflangOmitDefaultPrefix, setHreflangOmitDefaultPrefix] = useState(
    defaults.hreflangOmitDefaultPrefix,
  );

  const [chunkSizeInput, setChunkSizeInput] = useState(String(defaults.chunkSize));
  const [indexBaseUrl, setIndexBaseUrl] = useState(defaults.indexBaseUrl);
  const [indexFilenamePrefix, setIndexFilenamePrefix] = useState(defaults.indexFilenamePrefix);

  const parsedChunkSize = useMemo(() => {
    const trimmed = chunkSizeInput.trim();
    if (!trimmed) return NaN;
    return Number(trimmed);
  }, [chunkSizeInput]);

  const result = useMemo(
    () =>
      generateSitemap(input, {
        enforceHttps,
        trailingSlash,
        stripQuery,
        stripHash,
        deduplicate,
        sortAlphabetically,
        defaultLastModMode,
        defaultLastModCustom,
        todayDate,
        defaultChangeFreq,
        defaultPriority,
        hreflangEnabled,
        hreflangLocales,
        hreflangDefault,
        hreflangStripExistingPrefix,
        hreflangOmitDefaultPrefix,
        chunkSize: parsedChunkSize,
        indexBaseUrl,
        indexFilenamePrefix,
        format,
        includeDeclaration,
      }),
    [
      input,
      enforceHttps,
      trailingSlash,
      stripQuery,
      stripHash,
      deduplicate,
      sortAlphabetically,
      defaultLastModMode,
      defaultLastModCustom,
      todayDate,
      defaultChangeFreq,
      defaultPriority,
      hreflangEnabled,
      hreflangLocales,
      hreflangDefault,
      hreflangStripExistingPrefix,
      hreflangOmitDefaultPrefix,
      parsedChunkSize,
      indexBaseUrl,
      indexFilenamePrefix,
      format,
      includeDeclaration,
    ],
  );

  const previewItems = useMemo(() => {
    if (!result.ok) return [];
    const items: { id: string; label: string; content: string }[] = [];
    if (result.indexXml) {
      items.push({
        id: DOWNLOAD_INDEX_FILENAME,
        label: DOWNLOAD_INDEX_FILENAME,
        content: result.indexXml,
      });
    }
    for (const file of result.files) {
      items.push({
        id: file.filename,
        label: file.filename,
        content: file.xml,
      });
    }
    return items;
  }, [result]);

  const activePreview = useMemo(() => {
    if (previewItems.length === 0) return null;
    return previewItems.find((item) => item.id === selectedFile) ?? previewItems[0];
  }, [previewItems, selectedFile]);

  const parseErrorMessage = (code: ParseErrorCode): string => {
    switch (code) {
      case 'inputTooLong':
        return ui.errorInputTooLong;
      case 'tooManyLines':
        return ui.errorTooManyLines;
      case 'invalidCustomLastMod':
        return ui.errorInvalidCustomLastMod;
      case 'invalidPriority':
        return ui.errorInvalidPriority;
      case 'invalidChunkSize':
        return ui.errorInvalidChunkSize;
      case 'invalidHreflangLocales':
        return ui.errorInvalidHreflangLocales;
      case 'invalidIndexBaseUrl':
        return ui.errorInvalidIndexBaseUrl;
    }
  };

  const diagnosticMessage = (diag: UrlDiagnostic): string => {
    switch (diag.code) {
      case 'invalidUrl':
        return ui.diagInvalidUrl;
      case 'nonHttpProtocol':
        return formatTemplate(ui.diagNonHttpProtocol, { protocol: diag.detail ?? '' });
      case 'duplicateUrl':
        return formatTemplate(ui.diagDuplicateUrl, { line: diag.duplicateOfLine ?? 0 });
      case 'upgradedHttps':
        return ui.diagUpgradedHttps;
      case 'strippedHash':
        return ui.diagStrippedHash;
      case 'strippedQuery':
        return ui.diagStrippedQuery;
      case 'normalizedSlash':
        return ui.diagNormalizedSlash;
      case 'invalidLastMod':
        return formatTemplate(ui.diagInvalidLastMod, { value: diag.detail ?? '' });
      case 'invalidChangeFreq':
        return formatTemplate(ui.diagInvalidChangeFreq, { value: diag.detail ?? '' });
      case 'invalidPriority':
        return formatTemplate(ui.diagInvalidPriority, { value: diag.detail ?? '' });
      case 'urlTooLong':
        return formatTemplate(ui.diagUrlTooLong, { length: diag.detail ?? '' });
    }
  };

  const severityLabel = (severity: UrlDiagnostic['severity']): string => {
    switch (severity) {
      case 'error':
        return ui.severityError;
      case 'warning':
        return ui.severityWarning;
      case 'info':
        return ui.severityInfo;
    }
  };

  const handleLoadSample = () => {
    setUploadError(null);
    setInput(SAMPLE_URLS);
  };

  const handleClear = () => {
    setUploadError(null);
    setInput('');
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > MAX_INPUT_LENGTH * 4) {
      setUploadError(ui.errorFileTooLarge);
      return;
    }

    try {
      const content = await file.text();
      if (content.length > MAX_INPUT_LENGTH) {
        setUploadError(ui.errorInputTooLong);
        return;
      }
      setUploadError(null);
      setInput(content);
    } catch {
      setUploadError(ui.errorFileRead);
    }
  };

  const numFormat = useMemo(() => new Intl.NumberFormat(lang), [lang]);

  const stats = result.ok
    ? result.stats
    : {
        inputLines: 0,
        validUrls: 0,
        duplicatesRemoved: 0,
        invalidCount: 0,
        normalizedCount: 0,
        totalByteSize: 0,
        maxFileByteSize: 0,
        fileCount: 0,
        hasHreflang: false,
        exceedsLimit: false,
      };

  const visibleDiagnostics = result.ok
    ? result.diagnostics.slice(0, MAX_DIAGNOSTICS_SHOWN)
    : [];
  const totalDiagnostics = result.ok ? result.diagnostics.length : 0;

  const tabs: { id: OptionTab; label: string }[] = [
    { id: 'normalize', label: ui.tabNormalize },
    { id: 'metadata', label: ui.tabMetadata },
    { id: 'hreflang', label: ui.tabHreflang },
    { id: 'splitting', label: ui.tabSplitting },
  ];

  const checkboxLabelStyle = {
    display: 'inline-flex',
    flexDirection: 'row' as const,
    alignItems: 'center',
    gap: '0.5rem',
    cursor: 'pointer',
  };

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="row">
            <h2>{ui.inputHeading}</h2>
            <div className="actions">
              <button type="button" className="btn" onClick={handleLoadSample}>
                {ui.loadSample}
              </button>
              <button type="button" className="btn" onClick={handleUploadClick}>
                {ui.uploadFile}
              </button>
              <button type="button" className="btn" onClick={handleClear}>
                {ui.clearInput}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.csv,text/plain,text/csv"
                hidden
                aria-label={ui.uploadFile}
                onChange={handleFileChange}
              />
            </div>
          </div>

          <p className="meta">{ui.privacyNotice}</p>

          <label>
            {ui.inputLabel}
            <textarea
              dir="ltr"
              rows={11}
              maxLength={MAX_INPUT_LENGTH}
              spellCheck={false}
              placeholder={ui.inputPlaceholder}
              value={input}
              onChange={(e) => {
                setUploadError(null);
                setInput(e.target.value);
              }}
            />
          </label>

          {uploadError && (
            <p role="alert" className="meta">
              {uploadError}
            </p>
          )}

          {!result.ok && (
            <p role="alert" className="meta">
              {parseErrorMessage(result.error)}
            </p>
          )}
        </div>

        <div className="panel stack">
          <h2>{ui.diagnosticsHeading}</h2>

          {!input.trim() ? (
            <p className="meta">{ui.emptyPrompt}</p>
          ) : result.ok && totalDiagnostics === 0 ? (
            <p className="meta">{ui.noDiagnostics}</p>
          ) : result.ok ? (
            <>
              {totalDiagnostics > MAX_DIAGNOSTICS_SHOWN && (
                <p className="meta">
                  {formatTemplate(ui.diagnosticsTruncated, {
                    shown: numFormat.format(MAX_DIAGNOSTICS_SHOWN),
                    total: numFormat.format(totalDiagnostics),
                  })}
                </p>
              )}
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colLine}</th>
                      <th>{ui.colSeverity}</th>
                      <th>{ui.colDetails}</th>
                      <th>{ui.colUrl}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleDiagnostics.map((diag, idx) => (
                      <tr key={`${diag.line}-${diag.code}-${idx}`}>
                        <td dir="ltr">{diag.line}</td>
                        <td>
                          {diag.severity === 'error' ? (
                            <strong>{severityLabel(diag.severity)}</strong>
                          ) : (
                            <span>{severityLabel(diag.severity)}</span>
                          )}
                        </td>
                        <td>{diagnosticMessage(diag)}</td>
                        <td>
                          <code dir="ltr">{diag.raw}</code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </div>
      </div>

      <div className="panel stack">
        <div className="pair">
          <div className="stat">
            <strong>{numFormat.format(stats.validUrls)}</strong>
            <span>{ui.statValidUrls}</span>
          </div>
          <div className="stat">
            <strong>{numFormat.format(stats.duplicatesRemoved + stats.invalidCount)}</strong>
            <span>{ui.statRemoved}</span>
          </div>
          <div className="stat">
            <strong>{formatBytes(lang, stats.totalByteSize)}</strong>
            <span>{ui.statOutputSize}</span>
          </div>
          <div className="stat">
            <strong>{numFormat.format(stats.fileCount)}</strong>
            <span>{ui.statSitemapFiles}</span>
          </div>
        </div>

        <p className="meta">
          {formatTemplate(ui.statsBreakdown, {
            duplicates: numFormat.format(stats.duplicatesRemoved),
            invalid: numFormat.format(stats.invalidCount),
            normalized: numFormat.format(stats.normalizedCount),
          })}
        </p>

        {stats.exceedsLimit && (
          <p role="alert" className="meta">
            {ui.limitExceededWarning}
          </p>
        )}

        <div className="actions" role="tablist" aria-label={ui.optionsTabsLabel}>
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={active ? 'btn primary' : 'btn'}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'normalize' && (
          <div className="stack">
            <label>
              {ui.trailingSlashLabel}
              <select
                value={trailingSlash}
                onChange={(e) => setTrailingSlash(e.target.value as TrailingSlashMode)}
              >
                <option value="strip">{ui.trailingSlashStrip}</option>
                <option value="add">{ui.trailingSlashAdd}</option>
                <option value="keep">{ui.trailingSlashKeep}</option>
              </select>
            </label>

            <label style={checkboxLabelStyle}>
              <input
                type="checkbox"
                checked={enforceHttps}
                onChange={(e) => setEnforceHttps(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <span>{ui.enforceHttpsLabel}</span>
            </label>

            <label style={checkboxLabelStyle}>
              <input
                type="checkbox"
                checked={stripHash}
                onChange={(e) => setStripHash(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <span>{ui.stripHashLabel}</span>
            </label>

            <label style={checkboxLabelStyle}>
              <input
                type="checkbox"
                checked={stripQuery}
                onChange={(e) => setStripQuery(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <span>{ui.stripQueryLabel}</span>
            </label>

            <label style={checkboxLabelStyle}>
              <input
                type="checkbox"
                checked={deduplicate}
                onChange={(e) => setDeduplicate(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <span>{ui.deduplicateLabel}</span>
            </label>

            <label style={checkboxLabelStyle}>
              <input
                type="checkbox"
                checked={sortAlphabetically}
                onChange={(e) => setSortAlphabetically(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <span>{ui.sortAlphabeticallyLabel}</span>
            </label>
          </div>
        )}

        {activeTab === 'metadata' && (
          <div className="stack">
            <div className="pair">
              <label>
                {ui.lastModModeLabel}
                <select
                  value={defaultLastModMode}
                  onChange={(e) => setDefaultLastModMode(e.target.value as LastModMode)}
                >
                  <option value="none">{ui.lastModNone}</option>
                  <option value="today">
                    {formatTemplate(ui.lastModToday, { date: todayDate })}
                  </option>
                  <option value="custom">{ui.lastModCustom}</option>
                </select>
              </label>

              {defaultLastModMode === 'custom' && (
                <label>
                  {ui.lastModCustomLabel}
                  <input
                    type="date"
                    dir="ltr"
                    value={defaultLastModCustom}
                    onChange={(e) => setDefaultLastModCustom(e.target.value)}
                  />
                </label>
              )}
            </div>

            <div className="pair">
              <label>
                {ui.changeFreqLabel}
                <select
                  value={defaultChangeFreq}
                  onChange={(e) => setDefaultChangeFreq(e.target.value as ChangeFreq | '')}
                >
                  <option value="">{ui.changeFreqNone}</option>
                  {VALID_CHANGEFREQS.map((freq) => (
                    <option key={freq} value={freq}>
                      {freq}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {ui.priorityLabel}
                <input
                  type="text"
                  dir="ltr"
                  inputMode="decimal"
                  placeholder={ui.priorityPlaceholder}
                  value={defaultPriority}
                  onChange={(e) => setDefaultPriority(e.target.value)}
                />
              </label>
            </div>

            <p className="meta">{ui.googleMetaNote}</p>

            <label>
              {ui.xmlFormatLabel}
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as XmlFormatMode)}
              >
                <option value="pretty">{ui.xmlFormatPretty}</option>
                <option value="minified">{ui.xmlFormatMinified}</option>
              </select>
            </label>

            <label style={checkboxLabelStyle}>
              <input
                type="checkbox"
                checked={includeDeclaration}
                onChange={(e) => setIncludeDeclaration(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <span>{ui.includeDeclarationLabel}</span>
            </label>
          </div>
        )}

        {activeTab === 'hreflang' && (
          <div className="stack">
            <label style={checkboxLabelStyle}>
              <input
                type="checkbox"
                checked={hreflangEnabled}
                onChange={(e) => setHreflangEnabled(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <span>{ui.hreflangEnabledLabel}</span>
            </label>

            <div className="pair">
              <label>
                {ui.hreflangLocalesLabel}
                <input
                  type="text"
                  dir="ltr"
                  placeholder={ui.hreflangLocalesPlaceholder}
                  value={hreflangLocales}
                  onChange={(e) => setHreflangLocales(e.target.value)}
                />
              </label>

              <label>
                {ui.hreflangDefaultLabel}
                <input
                  type="text"
                  dir="ltr"
                  placeholder={ui.hreflangDefaultPlaceholder}
                  value={hreflangDefault}
                  onChange={(e) => setHreflangDefault(e.target.value)}
                />
              </label>
            </div>

            <label style={checkboxLabelStyle}>
              <input
                type="checkbox"
                checked={hreflangStripExistingPrefix}
                onChange={(e) => setHreflangStripExistingPrefix(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <span>{ui.hreflangStripPrefixLabel}</span>
            </label>

            <label style={checkboxLabelStyle}>
              <input
                type="checkbox"
                checked={hreflangOmitDefaultPrefix}
                onChange={(e) => setHreflangOmitDefaultPrefix(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <span>{ui.hreflangOmitDefaultLabel}</span>
            </label>

            <p className="meta">{ui.hreflangNote}</p>
          </div>
        )}

        {activeTab === 'splitting' && (
          <div className="stack">
            <label>
              {ui.chunkSizeLabel}
              <input
                type="number"
                dir="ltr"
                min={1}
                max={SITEMAP_MAX_URLS}
                step={1}
                value={chunkSizeInput}
                onChange={(e) => setChunkSizeInput(e.target.value)}
              />
            </label>

            <div className="actions" aria-label={ui.chunkPresetsLabel}>
              {CHUNK_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={parsedChunkSize === preset ? 'btn primary' : 'btn'}
                  onClick={() => setChunkSizeInput(String(preset))}
                >
                  {numFormat.format(preset)}
                </button>
              ))}
            </div>

            <div className="pair">
              <label>
                {ui.indexBaseUrlLabel}
                <input
                  type="url"
                  dir="ltr"
                  placeholder={ui.indexBaseUrlPlaceholder}
                  value={indexBaseUrl}
                  onChange={(e) => setIndexBaseUrl(e.target.value)}
                />
              </label>

              <label>
                {ui.indexPrefixLabel}
                <input
                  type="text"
                  dir="ltr"
                  placeholder={ui.indexPrefixPlaceholder}
                  value={indexFilenamePrefix}
                  onChange={(e) => setIndexFilenamePrefix(e.target.value)}
                />
              </label>
            </div>

            <p className="meta">{ui.indexSplitHint}</p>
          </div>
        )}

        <div className="stack">
          <div className="row">
            <h2>{ui.outputHeading}</h2>
          </div>

          {previewItems.length > 1 && (
            <label>
              {ui.previewFileLabel}
              <select
                dir="ltr"
                value={activePreview?.id ?? ''}
                onChange={(e) => setSelectedFile(e.target.value)}
              >
                {previewItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="actions">
            <Copy common={common} text={activePreview?.content ?? ''} />
            <Download
              common={common}
              text={activePreview?.content ?? ''}
              name={activePreview?.id ?? DOWNLOAD_SITEMAP_FILENAME}
              type="application/xml"
            />
            <Download
              common={common}
              text={result.ok ? result.cleanUrlsText : ''}
              name={DOWNLOAD_URLS_FILENAME}
              type="text/plain"
            />
          </div>

          {activePreview ? (
            <pre
              className="output"
              dir="ltr"
              style={{ maxHeight: '26rem', overflow: 'auto', margin: 0 }}
            >
              {activePreview.content}
            </pre>
          ) : (
            <p className="meta">{ui.emptyOutput}</p>
          )}
        </div>
      </div>
    </div>
  );
}
