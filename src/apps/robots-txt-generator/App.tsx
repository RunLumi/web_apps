import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_BUILDER_CONFIG,
  DEFAULT_ROBOTS_TXT,
  DEFAULT_TEST_PATHS,
  DOWNLOAD_FILENAME,
  GOOGLE_SIZE_LIMIT_BYTES,
  KNOWN_BOTS,
  MATRIX_BOTS,
  MAX_INPUT_BYTES,
  MAX_PATH_LENGTH,
  configFromParsed,
  evaluateMatrix,
  generateRobotsTxt,
  getPresetConfig,
  matchPath,
  parseRobotsTxt,
  type BuilderConfig,
  type LintIssue,
  type MatchReason,
  type ParseErrorCode,
  type PathMatchError,
  type PresetId,
  type RuleType,
} from './robots';

type EditorTab = 'builder' | 'validator';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : '',
  );
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>('builder');
  const [builderConfig, setBuilderConfig] = useState<BuilderConfig>(DEFAULT_BUILDER_CONFIG);
  const [rawText, setRawText] = useState<string>(DEFAULT_ROBOTS_TXT);
  const [rawDirty, setRawDirty] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [testPath, setTestPath] = useState<string>('/api/v1/health');
  const [selectedBot, setSelectedBot] = useState<string>('Bingbot');
  const [customBot, setCustomBot] = useState<string>('');
  const [matrixInput, setMatrixInput] = useState<string>(DEFAULT_TEST_PATHS.join('\n'));

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const numberFormatter = useMemo(() => new Intl.NumberFormat(lang), [lang]);
  const decimalFormatter = useMemo(
    () => new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    [lang],
  );

  const parsed = useMemo(() => parseRobotsTxt(rawText), [rawText]);

  const effectiveBot = selectedBot === '__custom__' ? customBot.trim() || '*' : selectedBot;

  const matchResult = useMemo(() => {
    if (!parsed.ok) return null;
    return matchPath(parsed.groups, testPath, effectiveBot);
  }, [parsed, testPath, effectiveBot]);

  const matrixRows = useMemo(() => {
    if (!parsed.ok) return [];
    const lines = matrixInput.split(/\r?\n/);
    return evaluateMatrix(parsed.groups, lines, MATRIX_BOTS);
  }, [parsed, matrixInput]);

  const stats = parsed.ok
    ? parsed.stats
    : {
        groupCount: 0,
        ruleCount: 0,
        sitemapCount: 0,
        issueCount: 0,
        errorCount: 0,
        warningCount: 0,
        infoCount: 0,
        byteSize: 0,
        lineCount: 0,
      };

  const bytePercent = decimalFormatter.format(
    Math.min(999.9, (stats.byteSize / GOOGLE_SIZE_LIMIT_BYTES) * 100),
  );

  const applyBuilderUpdate = (nextConfig: BuilderConfig) => {
    setBuilderConfig(nextConfig);
    setRawText(generateRobotsTxt(nextConfig));
    setRawDirty(false);
    setUploadError(null);
  };

  const handlePreset = (preset: PresetId) => {
    const nextConfig = getPresetConfig(preset);
    applyBuilderUpdate(nextConfig);
  };

  const handleSyncFromRaw = () => {
    if (!parsed.ok) return;
    setBuilderConfig(configFromParsed(parsed.groups, parsed.sitemaps));
    setRawDirty(false);
  };

  const handleAddGroup = () => {
    applyBuilderUpdate({
      ...builderConfig,
      groups: [
        ...builderConfig.groups,
        {
          id: makeId('g'),
          userAgents: ['*'],
          rules: [{ id: makeId('r'), type: 'allow', path: '/' }],
          crawlDelay: '',
        },
      ],
    });
  };

  const handleRemoveGroup = (groupId: string) => {
    applyBuilderUpdate({
      ...builderConfig,
      groups: builderConfig.groups.filter((g) => g.id !== groupId),
    });
  };

  const handleUpdateGroupAgents = (groupId: string, rawAgents: string) => {
    const userAgents = rawAgents.split(',').map((a) => a.trim());
    applyBuilderUpdate({
      ...builderConfig,
      groups: builderConfig.groups.map((g) =>
        g.id === groupId ? { ...g, userAgents } : g,
      ),
    });
  };

  const handleQuickAddAgent = (groupId: string, bot: string) => {
    const target = builderConfig.groups.find((g) => g.id === groupId);
    if (!target) return;
    const cleaned = target.userAgents.map((a) => a.trim()).filter(Boolean);
    if (cleaned.some((a) => a.toLowerCase() === bot.toLowerCase())) return;
    applyBuilderUpdate({
      ...builderConfig,
      groups: builderConfig.groups.map((g) =>
        g.id === groupId ? { ...g, userAgents: [...cleaned, bot] } : g,
      ),
    });
  };

  const handleUpdateCrawlDelay = (groupId: string, delay: string) => {
    applyBuilderUpdate({
      ...builderConfig,
      groups: builderConfig.groups.map((g) =>
        g.id === groupId ? { ...g, crawlDelay: delay } : g,
      ),
    });
  };

  const handleAddRule = (groupId: string, type: RuleType) => {
    applyBuilderUpdate({
      ...builderConfig,
      groups: builderConfig.groups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              rules: [...g.rules, { id: makeId('r'), type, path: type === 'allow' ? '/' : '/admin/' }],
            }
          : g,
      ),
    });
  };

  const handleUpdateRule = (
    groupId: string,
    ruleId: string,
    patch: { type?: RuleType; path?: string },
  ) => {
    applyBuilderUpdate({
      ...builderConfig,
      groups: builderConfig.groups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              rules: g.rules.map((r) => (r.id === ruleId ? { ...r, ...patch } : r)),
            }
          : g,
      ),
    });
  };

  const handleRemoveRule = (groupId: string, ruleId: string) => {
    applyBuilderUpdate({
      ...builderConfig,
      groups: builderConfig.groups.map((g) =>
        g.id === groupId
          ? { ...g, rules: g.rules.filter((r) => r.id !== ruleId) }
          : g,
      ),
    });
  };

  const handleAddSitemap = () => {
    applyBuilderUpdate({
      ...builderConfig,
      sitemaps: [...builderConfig.sitemaps, 'https://example.com/sitemap.xml'],
    });
  };

  const handleUpdateSitemap = (index: number, value: string) => {
    applyBuilderUpdate({
      ...builderConfig,
      sitemaps: builderConfig.sitemaps.map((s, i) => (i === index ? value : s)),
    });
  };

  const handleRemoveSitemap = (index: number) => {
    applyBuilderUpdate({
      ...builderConfig,
      sitemaps: builderConfig.sitemaps.filter((_, i) => i !== index),
    });
  };

  const handleLoadDefault = () => {
    setUploadError(null);
    setBuilderConfig(DEFAULT_BUILDER_CONFIG);
    setRawText(DEFAULT_ROBOTS_TXT);
    setRawDirty(false);
  };

  const handleClearRaw = () => {
    setUploadError(null);
    setRawText('');
    setRawDirty(true);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > MAX_INPUT_BYTES) {
      setUploadError(ui.errorFileTooLarge);
      return;
    }

    try {
      const content = await file.text();
      setUploadError(null);
      setRawText(content);
      setRawDirty(true);
    } catch {
      setUploadError(ui.errorFileRead);
    }
  };

  const parseErrorMessage = (code: ParseErrorCode): string => {
    switch (code) {
      case 'inputTooLarge':
        return ui.errorInputTooLarge;
      case 'tooManyLines':
        return ui.errorTooManyLines;
    }
  };

  const pathErrorMessage = (code: PathMatchError): string => {
    switch (code) {
      case 'invalidPath':
        return ui.errorInvalidPath;
      case 'pathTooLong':
        return ui.errorPathTooLong;
    }
  };

  const reasonLabel = (reason: MatchReason): string => {
    switch (reason) {
      case 'matchedRule':
        return ui.reasonMatchedRule;
      case 'tieBreakAllow':
        return ui.reasonTieBreakAllow;
      case 'emptyDisallow':
        return ui.reasonEmptyDisallow;
      case 'noMatchingRule':
        return ui.reasonNoMatchingRule;
      case 'noMatchingGroup':
        return ui.reasonNoMatchingGroup;
    }
  };

  const issueMessage = (issue: LintIssue): string => {
    const detail = issue.detail ?? '';
    switch (issue.code) {
      case 'missingColon':
        return ui.issueMissingColon;
      case 'unknownDirective':
        return formatTemplate(ui.issueUnknownDirective, { detail });
      case 'orphanRule':
        return formatTemplate(ui.issueOrphanRule, { detail });
      case 'emptyUserAgent':
        return ui.issueEmptyUserAgent;
      case 'invalidUserAgent':
        return formatTemplate(ui.issueInvalidUserAgent, { detail });
      case 'missingLeadingSlash':
        return formatTemplate(ui.issueMissingLeadingSlash, { detail });
      case 'emptySitemap':
        return ui.issueEmptySitemap;
      case 'relativeSitemap':
        return formatTemplate(ui.issueRelativeSitemap, { detail });
      case 'invalidCrawlDelay':
        return formatTemplate(ui.issueInvalidCrawlDelay, { detail });
      case 'crawlDelayIgnored':
        return formatTemplate(ui.issueCrawlDelayIgnored, { detail });
      case 'conflictingRule':
        return formatTemplate(ui.issueConflictingRule, { detail });
      case 'duplicateRule':
        return formatTemplate(ui.issueDuplicateRule, { detail });
      case 'trailingDollarQuirk':
        return formatTemplate(ui.issueTrailingDollarQuirk, { detail });
      case 'fileTooLarge':
        return formatTemplate(ui.issueFileTooLarge, {
          detail: numberFormatter.format(Number(detail) || 0),
        });
      case 'deprecatedHost':
        return formatTemplate(ui.issueDeprecatedHost, { detail });
      case 'nonStandardDirective':
        return formatTemplate(ui.issueNonStandardDirective, { detail });
    }
  };

  const severityLabel = (severity: LintIssue['severity']): string => {
    switch (severity) {
      case 'error':
        return ui.severityError;
      case 'warning':
        return ui.severityWarning;
      case 'info':
        return ui.severityInfo;
    }
  };

  const presets: { id: PresetId; label: string }[] = [
    { id: 'standard', label: ui.presetStandard },
    { id: 'blockAi', label: ui.presetBlockAi },
    { id: 'staging', label: ui.presetStaging },
    { id: 'wordpressSaas', label: ui.presetWordpressSaas },
    { id: 'ecommerce', label: ui.presetEcommerce },
  ];

  return (
    <div className="stack">
      <div className="row">
        <div className="actions" role="tablist" aria-label={ui.modeTabsLabel}>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'builder'}
            className={activeTab === 'builder' ? 'btn primary' : 'btn'}
            onClick={() => setActiveTab('builder')}
          >
            {ui.tabBuilder}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'validator'}
            className={activeTab === 'validator' ? 'btn primary' : 'btn'}
            onClick={() => setActiveTab('validator')}
          >
            {ui.tabValidator}
          </button>
        </div>
        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyNotice}
        </p>
      </div>

      <div className="split">
        <div className="stack">
          {activeTab === 'builder' && (
            <>
              <div className="panel stack">
                <h2>{ui.presetsHeading}</h2>
                <div className="actions">
                  {presets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className="btn"
                      onClick={() => handlePreset(preset.id)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="panel stack">
                <div className="row">
                  <h2>{ui.builderHeading}</h2>
                  <button type="button" className="btn primary" onClick={handleAddGroup}>
                    {ui.addGroup}
                  </button>
                </div>

                {rawDirty && parsed.ok && (
                  <div className="row" style={{ gap: '0.75rem', flexWrap: 'wrap' }}>
                    <span className="meta">{ui.syncFromRawHint}</span>
                    <button type="button" className="btn" onClick={handleSyncFromRaw}>
                      {ui.syncFromRaw}
                    </button>
                  </div>
                )}

                {builderConfig.groups.length === 0 ? (
                  <p className="meta">{ui.noGroups}</p>
                ) : (
                  <div className="stack">
                    {builderConfig.groups.map((group, groupIndex) => (
                      <div
                        key={group.id}
                        className="panel stack"
                        style={{ padding: '0.9rem' }}
                      >
                        <div className="row">
                          <strong>
                            {formatTemplate(ui.groupLabel, { index: groupIndex + 1 })}
                          </strong>
                          <button
                            type="button"
                            className="btn"
                            onClick={() => handleRemoveGroup(group.id)}
                          >
                            {ui.removeGroup}
                          </button>
                        </div>

                        <label>
                          {ui.userAgentsLabel}
                          <input
                            type="text"
                            dir="ltr"
                            value={group.userAgents.join(', ')}
                            placeholder={ui.userAgentsPlaceholder}
                            onChange={(e) => handleUpdateGroupAgents(group.id, e.target.value)}
                          />
                        </label>

                        <div className="stack" style={{ gap: '0.35rem' }}>
                          <span className="meta">{ui.quickAddBotLabel}</span>
                          <div className="actions">
                            {KNOWN_BOTS.map((bot) => (
                              <button
                                key={bot}
                                type="button"
                                className="btn"
                                onClick={() => handleQuickAddAgent(group.id, bot)}
                              >
                                <span dir="ltr">{bot}</span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="stack" style={{ gap: '0.5rem' }}>
                          <strong>{ui.rulesHeading}</strong>
                          {group.rules.map((rule) => (
                            <div
                              key={rule.id}
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: '0.5rem',
                                alignItems: 'center',
                              }}
                            >
                              <select
                                aria-label={ui.ruleTypeLabel}
                                value={rule.type}
                                style={{ width: 'auto', flex: '0 0 auto' }}
                                onChange={(e) =>
                                  handleUpdateRule(group.id, rule.id, {
                                    type: e.target.value as RuleType,
                                  })
                                }
                              >
                                <option value="allow">{ui.ruleTypeAllow}</option>
                                <option value="disallow">{ui.ruleTypeDisallow}</option>
                              </select>
                              <input
                                type="text"
                                dir="ltr"
                                aria-label={ui.rulePathLabel}
                                placeholder={ui.rulePathPlaceholder}
                                value={rule.path}
                                style={{ flex: '1 1 8rem', minWidth: 0 }}
                                onChange={(e) =>
                                  handleUpdateRule(group.id, rule.id, {
                                    path: e.target.value,
                                  })
                                }
                              />
                              <button
                                type="button"
                                className="btn"
                                onClick={() => handleRemoveRule(group.id, rule.id)}
                              >
                                {ui.removeRule}
                              </button>
                            </div>
                          ))}
                          <div className="actions">
                            <button
                              type="button"
                              className="btn"
                              onClick={() => handleAddRule(group.id, 'allow')}
                            >
                              {ui.addAllowRule}
                            </button>
                            <button
                              type="button"
                              className="btn"
                              onClick={() => handleAddRule(group.id, 'disallow')}
                            >
                              {ui.addDisallowRule}
                            </button>
                          </div>
                        </div>

                        <label>
                          {ui.crawlDelayLabel}
                          <input
                            type="text"
                            dir="ltr"
                            inputMode="decimal"
                            placeholder={ui.crawlDelayPlaceholder}
                            value={group.crawlDelay}
                            onChange={(e) => handleUpdateCrawlDelay(group.id, e.target.value)}
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="panel stack">
                <div className="row">
                  <h2>{ui.sitemapsHeading}</h2>
                  <button type="button" className="btn" onClick={handleAddSitemap}>
                    {ui.addSitemap}
                  </button>
                </div>
                {builderConfig.sitemaps.map((sitemap, idx) => (
                  <div
                    key={`sm-${idx}`}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                      alignItems: 'center',
                    }}
                  >
                    <input
                      type="url"
                      dir="ltr"
                      aria-label={ui.sitemapUrlLabel}
                      placeholder={ui.sitemapPlaceholder}
                      value={sitemap}
                      style={{ flex: '1 1 10rem', minWidth: 0 }}
                      onChange={(e) => handleUpdateSitemap(idx, e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn"
                      onClick={() => handleRemoveSitemap(idx)}
                    >
                      {ui.removeSitemap}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {activeTab === 'validator' && (
            <>
              <div className="panel stack">
                <div className="row">
                  <h2>{ui.validatorHeading}</h2>
                  <div className="actions">
                    <button type="button" className="btn" onClick={handleLoadDefault}>
                      {ui.loadDefault}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {ui.uploadFile}
                    </button>
                    <button type="button" className="btn" onClick={handleClearRaw}>
                      {ui.clearInput}
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".txt,text/plain"
                      hidden
                      aria-label={ui.uploadFile}
                      onChange={handleFileChange}
                    />
                  </div>
                </div>

                <label>
                  {ui.rawInputLabel}
                  <textarea
                    dir="ltr"
                    rows={14}
                    spellCheck={false}
                    placeholder={ui.rawInputPlaceholder}
                    value={rawText}
                    onChange={(e) => {
                      setUploadError(null);
                      setRawText(e.target.value);
                      setRawDirty(true);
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
                <h2>{ui.diagnosticsHeading}</h2>
                {!rawText.trim() ? (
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
                          <th>{ui.colMessage}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsed.issues.map((issue, idx) => (
                          <tr key={`${issue.line}-${issue.code}-${idx}`}>
                            <td dir="ltr">{issue.line}</td>
                            <td>
                              {issue.severity === 'error' ? (
                                <strong>{severityLabel(issue.severity)}</strong>
                              ) : (
                                <span>{severityLabel(issue.severity)}</span>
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
            </>
          )}
        </div>

        <div className="stack">
          <div className="panel stack">
            <div className="pair">
              <div className="stat">
                <strong>{numberFormatter.format(stats.groupCount)}</strong>
                <span>{ui.statGroups}</span>
              </div>
              <div className="stat">
                <strong>{numberFormatter.format(stats.ruleCount)}</strong>
                <span>{ui.statRules}</span>
              </div>
            </div>
            <div className="pair">
              <div className="stat">
                <strong>{numberFormatter.format(stats.issueCount)}</strong>
                <span>{ui.statIssues}</span>
              </div>
              <div className="stat">
                <strong>{numberFormatter.format(stats.byteSize)}</strong>
                <span>
                  {ui.statBytes} ({formatTemplate(ui.statBytesSub, { percent: bytePercent })})
                </span>
              </div>
            </div>

            <div className="row">
              <h2>{ui.outputHeading}</h2>
              <div className="actions">
                <Copy common={common} text={rawText} />
                <Download
                  common={common}
                  text={rawText}
                  name={DOWNLOAD_FILENAME}
                  type="text/plain"
                />
              </div>
            </div>

            {rawText ? (
              <pre
                className="output"
                dir="ltr"
                style={{ maxHeight: '18rem', overflow: 'auto', margin: 0 }}
              >
                {rawText}
              </pre>
            ) : (
              <p className="meta">{ui.emptyOutput}</p>
            )}
          </div>

          <div className="panel stack">
            <h2>{ui.testerHeading}</h2>

            <label>
              {ui.testPathLabel}
              <input
                type="text"
                dir="ltr"
                maxLength={MAX_PATH_LENGTH}
                placeholder={ui.testPathPlaceholder}
                value={testPath}
                onChange={(e) => setTestPath(e.target.value)}
              />
            </label>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.quickPathsLabel}</span>
              <div className="actions">
                {DEFAULT_TEST_PATHS.map((samplePath) => (
                  <button
                    key={samplePath}
                    type="button"
                    className="btn"
                    onClick={() => setTestPath(samplePath)}
                  >
                    <span dir="ltr">{samplePath}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pair">
              <label>
                {ui.testBotLabel}
                <select
                  value={selectedBot}
                  onChange={(e) => setSelectedBot(e.target.value)}
                >
                  {KNOWN_BOTS.map((bot) => (
                    <option key={bot} value={bot}>
                      {bot}
                    </option>
                  ))}
                  <option value="__custom__">{ui.botCustomOption}</option>
                </select>
              </label>

              {selectedBot === '__custom__' && (
                <label>
                  {ui.customBotLabel}
                  <input
                    type="text"
                    dir="ltr"
                    placeholder={ui.customBotPlaceholder}
                    value={customBot}
                    onChange={(e) => setCustomBot(e.target.value)}
                  />
                </label>
              )}
            </div>

            {matchResult && !matchResult.ok && (
              <p role="alert" className="meta">
                {pathErrorMessage(matchResult.error)}
              </p>
            )}

            {matchResult && matchResult.ok && (
              <div className="stack">
                <div className="stat">
                  <strong>
                    {matchResult.verdict === 'allowed'
                      ? ui.verdictAllowed
                      : ui.verdictDisallowed}
                  </strong>
                  <span dir="ltr">
                    {effectiveBot} → {matchResult.normalizedPath}
                  </span>
                </div>

                <div className="table-scroll">
                  <table>
                    <tbody>
                      <tr>
                        <th>{ui.labelNormalizedPath}</th>
                        <td>
                          <code dir="ltr">{matchResult.normalizedPath}</code>
                        </td>
                      </tr>
                      <tr>
                        <th>{ui.labelMatchedGroup}</th>
                        <td>
                          {matchResult.matchedGroupAgents.length > 0 ? (
                            <code dir="ltr">
                              {matchResult.matchedGroupAgents.join(', ')}
                            </code>
                          ) : (
                            <span className="meta">{ui.noneMatched}</span>
                          )}
                        </td>
                      </tr>
                      <tr>
                        <th>{ui.labelWinningRule}</th>
                        <td>
                          {matchResult.winningRule ? (
                            <span>
                              <code dir="ltr">
                                {matchResult.winningRule.type === 'allow'
                                  ? ui.ruleTypeAllow
                                  : ui.ruleTypeDisallow}
                                : {matchResult.winningRule.pattern}
                              </code>{' '}
                              <span className="meta">
                                ({formatTemplate(ui.ruleLineFormat, {
                                  line: matchResult.winningRule.line,
                                })})
                              </span>
                            </span>
                          ) : (
                            <span className="meta">{ui.noRuleCandidates}</span>
                          )}
                        </td>
                      </tr>
                      <tr>
                        <th>{ui.labelMatchLength}</th>
                        <td>
                          {formatTemplate(ui.bytesUnit, {
                            count: numberFormatter.format(matchResult.matchLength),
                          })}
                        </td>
                      </tr>
                      <tr>
                        <th>{ui.labelReason}</th>
                        <td>
                          {reasonLabel(matchResult.reason)}
                          {matchResult.candidates.length > 0 && (
                            <div className="meta">
                              {formatTemplate(ui.candidatesSummary, {
                                count: matchResult.candidates.length,
                              })}
                            </div>
                          )}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="panel stack">
        <div className="row">
          <h2>{ui.matrixHeading}</h2>
          <span className="meta">{ui.matrixLimitNote}</span>
        </div>

        <label>
          {ui.matrixPathsLabel}
          <textarea
            dir="ltr"
            rows={4}
            spellCheck={false}
            placeholder={ui.matrixPathsPlaceholder}
            value={matrixInput}
            onChange={(e) => setMatrixInput(e.target.value)}
          />
        </label>

        {matrixRows.length === 0 ? (
          <p className="meta">{ui.matrixEmpty}</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.matrixColPath}</th>
                  {MATRIX_BOTS.map((bot) => (
                    <th key={bot} dir="ltr">
                      {bot}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrixRows.map((row, idx) => (
                  <tr key={`${row.normalizedPath}-${idx}`}>
                    <td>
                      <code dir="ltr">{row.input}</code>
                    </td>
                    {row.cells.map((cell) => (
                      <td key={cell.bot}>
                        <div>
                          {cell.verdict === 'allowed' ? (
                            <strong>{ui.verdictAllowed}</strong>
                          ) : (
                            <span>{ui.verdictDisallowed}</span>
                          )}
                        </div>
                        {cell.line !== null && (
                          <div className="meta">
                            {formatTemplate(ui.ruleLineFormat, { line: cell.line })}
                            {cell.tieBrokenByAllow ? ` · ${ui.matrixTieBadge}` : ''}
                          </div>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
