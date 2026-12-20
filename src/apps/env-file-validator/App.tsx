import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DOWNLOAD_COMPOSE_FILENAME,
  DOWNLOAD_EXAMPLE_FILENAME,
  DOWNLOAD_JSON_FILENAME,
  DOWNLOAD_SHELL_FILENAME,
  MAX_COMPARE_LENGTH,
  MAX_INPUT_LENGTH,
  SAMPLE_ENV,
  SAMPLE_ENV_EXAMPLE,
  compareEnvWithExample,
  generateDockerComposeOutput,
  generateJsonOutput,
  generateMaskedEnv,
  generateShellExportOutput,
  parseEnv,
  type EnvIssue,
  type MaskMode,
  type OutputTab,
  type ParseErrorCode,
} from './env';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : '',
  );
}

export default function App({ ui, common }: AppProps) {
  const [envInput, setEnvInput] = useState(SAMPLE_ENV);
  const [compareInput, setCompareInput] = useState(SAMPLE_ENV_EXAMPLE);
  const [activeTab, setActiveTab] = useState<OutputTab>('example');
  const [maskMode, setMaskMode] = useState<MaskMode>('placeholder');
  const [preserveSafeKeys, setPreserveSafeKeys] = useState(true);
  const [preserveComments, setPreserveComments] = useState(true);
  const [preserveExport, setPreserveExport] = useState(true);
  const [sortKeys, setSortKeys] = useState(true);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const parsed = useMemo(() => parseEnv(envInput), [envInput]);

  const maskedExample = useMemo(() => {
    if (!parsed.ok) return '';
    return generateMaskedEnv(parsed.nodes, {
      mode: maskMode,
      preserveSafeKeys,
      preserveComments,
      preserveExport,
    });
  }, [parsed, maskMode, preserveSafeKeys, preserveComments, preserveExport]);

  const jsonOutput = useMemo(() => {
    if (!parsed.ok) return '';
    return generateJsonOutput(parsed.uniqueEntries, sortKeys);
  }, [parsed, sortKeys]);

  const composeOutput = useMemo(() => {
    if (!parsed.ok) return '';
    return generateDockerComposeOutput(parsed.uniqueEntries, sortKeys);
  }, [parsed, sortKeys]);

  const shellOutput = useMemo(() => {
    if (!parsed.ok) return '';
    return generateShellExportOutput(parsed.uniqueEntries, sortKeys);
  }, [parsed, sortKeys]);

  const compareResult = useMemo(() => {
    if (activeTab !== 'compare') return null;
    return compareEnvWithExample(envInput, compareInput);
  }, [activeTab, envInput, compareInput]);

  const compareCopyText = useMemo(() => {
    if (!compareResult || !compareResult.ok) return '';
    const sections = [
      `${ui.compareMissing}: ${compareResult.missing.length > 0 ? compareResult.missing.join(', ') : ui.compareNone}`,
      `${ui.compareEmpty}: ${compareResult.empty.length > 0 ? compareResult.empty.join(', ') : ui.compareNone}`,
      `${ui.compareExtra}: ${compareResult.extra.length > 0 ? compareResult.extra.join(', ') : ui.compareNone}`,
      `${ui.compareMatched}: ${compareResult.matched.length > 0 ? compareResult.matched.join(', ') : ui.compareNone}`,
    ];
    return sections.join('\n');
  }, [compareResult, ui]);

  const parseErrorMessage = (code: ParseErrorCode): string => {
    switch (code) {
      case 'inputTooLong':
        return ui.errorInputTooLong;
      case 'tooManyLines':
        return ui.errorTooManyLines;
    }
  };

  const issueMessage = (issue: EnvIssue): string => {
    switch (issue.code) {
      case 'missingEquals':
        return ui.issueMissingEquals;
      case 'emptyKey':
        return ui.issueEmptyKey;
      case 'unclosedQuote':
        return issue.endLine && issue.endLine > issue.line
          ? formatTemplate(ui.issueUnclosedQuoteRange, {
              start: issue.line,
              end: issue.endLine,
            })
          : ui.issueUnclosedQuote;
      case 'invalidKey':
        return ui.issueInvalidKey;
      case 'duplicateKey':
        return formatTemplate(ui.issueDuplicateKey, {
          lines: (issue.lines ?? [issue.line]).join(', '),
        });
      case 'emptyValue':
        return ui.issueEmptyValue;
      case 'unquotedWhitespace':
        return ui.issueUnquotedWhitespace;
      case 'unquotedSpecialChars':
        return ui.issueUnquotedSpecialChars;
      case 'possibleSecret':
        return ui.issuePossibleSecret;
      case 'trailingGarbage':
        return ui.issueTrailingGarbage;
    }
  };

  const handleLoadSample = () => {
    setUploadError(null);
    setEnvInput(SAMPLE_ENV);
  };

  const handleClear = () => {
    setUploadError(null);
    setEnvInput('');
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
      setEnvInput(content);
    } catch {
      setUploadError(ui.errorFileRead);
    }
  };

  const tabs: { id: OutputTab; label: string }[] = [
    { id: 'example', label: ui.tabExample },
    { id: 'json', label: ui.tabJson },
    { id: 'compose', label: ui.tabCompose },
    { id: 'shell', label: ui.tabShell },
    { id: 'compare', label: ui.tabCompare },
  ];

  const stats = parsed.ok
    ? parsed.stats
    : {
        keysParsed: 0,
        uniqueKeys: 0,
        errorCount: 0,
        warningCount: 0,
        sensitiveCount: 0,
        lineCount: 0,
      };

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
                accept=".env,.txt,text/plain"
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
              rows={13}
              maxLength={MAX_INPUT_LENGTH}
              spellCheck={false}
              placeholder={ui.inputPlaceholder}
              value={envInput}
              onChange={(e) => {
                setUploadError(null);
                setEnvInput(e.target.value);
              }}
            />
          </label>

          {uploadError && (
            <p role="alert" className="meta">
              {uploadError}
            </p>
          )}

          {!parsed.ok && (
            <p role="alert" className="meta">
              {parseErrorMessage(parsed.error)}
            </p>
          )}
        </div>

        <div className="panel stack">
          <h2>{ui.issuesHeading}</h2>

          {!envInput.trim() ? (
            <p className="meta">{ui.emptyPrompt}</p>
          ) : parsed.ok && parsed.issues.length === 0 ? (
            <p className="meta">{ui.noIssues}</p>
          ) : parsed.ok ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colLine}</th>
                    <th>{ui.colSeverity}</th>
                    <th>{ui.colKey}</th>
                    <th>{ui.colMessage}</th>
                  </tr>
                </thead>
                <tbody>
                  {parsed.issues.map((issue, index) => (
                    <tr key={`${issue.line}-${issue.code}-${issue.key ?? index}`}>
                      <td dir="ltr">{issue.line}</td>
                      <td>
                        {issue.severity === 'error' ? (
                          <strong>{ui.severityError}</strong>
                        ) : (
                          <span>{ui.severityWarning}</span>
                        )}
                      </td>
                      <td>
                        {issue.key ? (
                          <code dir="ltr">{issue.key}</code>
                        ) : (
                          <span className="meta">—</span>
                        )}
                      </td>
                      <td>{issueMessage(issue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </div>

      <div className="panel stack">
        <div className="pair">
          <div className="stat">
            <strong>{stats.keysParsed}</strong>
            <span>{ui.statKeysParsed}</span>
          </div>
          <div className="stat">
            <strong>{stats.errorCount}</strong>
            <span>{ui.statErrors}</span>
          </div>
          <div className="stat">
            <strong>{stats.warningCount}</strong>
            <span>{ui.statWarnings}</span>
          </div>
          <div className="stat">
            <strong>{stats.sensitiveCount}</strong>
            <span>{ui.statSensitive}</span>
          </div>
        </div>

        <div className="actions" role="tablist" aria-label={ui.outputTabsLabel}>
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

        {activeTab === 'example' && (
          <div className="stack">
            <label>
              {ui.maskModeLabel}
              <select
                value={maskMode}
                onChange={(e) => setMaskMode(e.target.value as MaskMode)}
              >
                <option value="placeholder">{ui.maskModePlaceholder}</option>
                <option value="empty">{ui.maskModeEmpty}</option>
                <option value="asterisks">{ui.maskModeAsterisks}</option>
              </select>
            </label>

            <div className="stack">
              <label style={checkboxLabelStyle}>
                <input
                  type="checkbox"
                  checked={preserveSafeKeys}
                  onChange={(e) => setPreserveSafeKeys(e.target.checked)}
                  style={{ width: 'auto' }}
                />
                <span>{ui.preserveSafeKeysLabel}</span>
              </label>
              <label style={checkboxLabelStyle}>
                <input
                  type="checkbox"
                  checked={preserveComments}
                  onChange={(e) => setPreserveComments(e.target.checked)}
                  style={{ width: 'auto' }}
                />
                <span>{ui.preserveCommentsLabel}</span>
              </label>
              <label style={checkboxLabelStyle}>
                <input
                  type="checkbox"
                  checked={preserveExport}
                  onChange={(e) => setPreserveExport(e.target.checked)}
                  style={{ width: 'auto' }}
                />
                <span>{ui.preserveExportLabel}</span>
              </label>
            </div>

            <div className="actions">
              <Copy common={common} text={maskedExample} />
              <Download
                common={common}
                text={maskedExample}
                name={DOWNLOAD_EXAMPLE_FILENAME}
                type="text/plain"
              />
            </div>

            {maskedExample ? (
              <pre
                className="output"
                dir="ltr"
                style={{ maxHeight: '28rem', overflow: 'auto', margin: 0 }}
              >
                {maskedExample}
              </pre>
            ) : (
              <p className="meta">{ui.emptyOutput}</p>
            )}
          </div>
        )}

        {activeTab === 'json' && (
          <div className="stack">
            <label style={checkboxLabelStyle}>
              <input
                type="checkbox"
                checked={sortKeys}
                onChange={(e) => setSortKeys(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <span>{ui.sortKeysLabel}</span>
            </label>

            <div className="actions">
              <Copy common={common} text={jsonOutput} />
              <Download
                common={common}
                text={jsonOutput}
                name={DOWNLOAD_JSON_FILENAME}
                type="application/json"
              />
            </div>

            {jsonOutput ? (
              <pre
                className="output"
                dir="ltr"
                style={{ maxHeight: '28rem', overflow: 'auto', margin: 0 }}
              >
                {jsonOutput}
              </pre>
            ) : (
              <p className="meta">{ui.emptyOutput}</p>
            )}
          </div>
        )}

        {activeTab === 'compose' && (
          <div className="stack">
            <label style={checkboxLabelStyle}>
              <input
                type="checkbox"
                checked={sortKeys}
                onChange={(e) => setSortKeys(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <span>{ui.sortKeysLabel}</span>
            </label>

            <div className="actions">
              <Copy common={common} text={composeOutput} />
              <Download
                common={common}
                text={composeOutput}
                name={DOWNLOAD_COMPOSE_FILENAME}
                type="text/yaml"
              />
            </div>

            {composeOutput ? (
              <pre
                className="output"
                dir="ltr"
                style={{ maxHeight: '28rem', overflow: 'auto', margin: 0 }}
              >
                {composeOutput}
              </pre>
            ) : (
              <p className="meta">{ui.emptyOutput}</p>
            )}
          </div>
        )}

        {activeTab === 'shell' && (
          <div className="stack">
            <label style={checkboxLabelStyle}>
              <input
                type="checkbox"
                checked={sortKeys}
                onChange={(e) => setSortKeys(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <span>{ui.sortKeysLabel}</span>
            </label>

            <div className="actions">
              <Copy common={common} text={shellOutput} />
              <Download
                common={common}
                text={shellOutput}
                name={DOWNLOAD_SHELL_FILENAME}
                type="text/x-shellscript"
              />
            </div>

            {shellOutput ? (
              <pre
                className="output"
                dir="ltr"
                style={{ maxHeight: '28rem', overflow: 'auto', margin: 0 }}
              >
                {shellOutput}
              </pre>
            ) : (
              <p className="meta">{ui.emptyOutput}</p>
            )}
          </div>
        )}

        {activeTab === 'compare' && (
          <div className="stack">
            <div className="row">
              <h3>{ui.compareHeading}</h3>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setCompareInput(SAMPLE_ENV_EXAMPLE)}
                >
                  {ui.compareLoadSample}
                </button>
                <button type="button" className="btn" onClick={() => setCompareInput('')}>
                  {ui.clearInput}
                </button>
              </div>
            </div>

            <label>
              {ui.compareLabel}
              <textarea
                dir="ltr"
                rows={7}
                maxLength={MAX_COMPARE_LENGTH}
                spellCheck={false}
                placeholder={ui.comparePlaceholder}
                value={compareInput}
                onChange={(e) => setCompareInput(e.target.value)}
              />
            </label>

            {compareResult && !compareResult.ok && (
              <p role="alert" className="meta">
                {parseErrorMessage(compareResult.error)}
              </p>
            )}

            {compareResult && compareResult.ok && (
              <div className="stack">
                <div className="actions">
                  <Copy common={common} text={compareCopyText} />
                </div>

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.compareColCategory}</th>
                        <th>{ui.compareColCount}</th>
                        <th>{ui.compareColKeys}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>
                          <strong>{ui.compareMissing}</strong>
                        </td>
                        <td dir="ltr">{compareResult.missing.length}</td>
                        <td>
                          {compareResult.missing.length > 0 ? (
                            <code dir="ltr">{compareResult.missing.join(', ')}</code>
                          ) : (
                            <span className="meta">{ui.compareNone}</span>
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>{ui.compareEmpty}</strong>
                        </td>
                        <td dir="ltr">{compareResult.empty.length}</td>
                        <td>
                          {compareResult.empty.length > 0 ? (
                            <code dir="ltr">{compareResult.empty.join(', ')}</code>
                          ) : (
                            <span className="meta">{ui.compareNone}</span>
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>{ui.compareExtra}</strong>
                        </td>
                        <td dir="ltr">{compareResult.extra.length}</td>
                        <td>
                          {compareResult.extra.length > 0 ? (
                            <code dir="ltr">{compareResult.extra.join(', ')}</code>
                          ) : (
                            <span className="meta">{ui.compareNone}</span>
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td>{ui.compareMatched}</td>
                        <td dir="ltr">{compareResult.matched.length}</td>
                        <td>
                          {compareResult.matched.length > 0 ? (
                            <code dir="ltr">{compareResult.matched.join(', ')}</code>
                          ) : (
                            <span className="meta">{ui.compareNone}</span>
                          )}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
