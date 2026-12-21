import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconClipboard,
  IconCode,
  IconInfoCircle,
  IconLock,
  IconPlus,
  IconRefresh,
  IconShieldCheck,
  IconShieldExclamation,
  IconShieldLock,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  CSP_DIRECTIVE_SPECS,
  CSP_PRESETS,
  EXPORT_FORMATS,
  MAX_HEADER_LENGTH,
  MAX_SOURCES_PER_DIRECTIVE,
  MAX_TOKEN_LENGTH,
  addDirectiveSource,
  clearDirective,
  createEmptyPolicy,
  evaluateCsp,
  getPresetPolicy,
  parseCspHeader,
  removeDirectiveSource,
  removeExtraDirective,
  serializeCsp,
  toggleDirectiveSource,
  toggleFlagDirective,
  type CspDirectiveName,
  type CspFlagDirectiveName,
  type CspGrade,
  type CspParseDiagnostics,
  type CspPolicy,
  type CspPresetId,
  type ExportFormat,
  type FindingSeverity,
  type ParseErrorCode,
  type TokenValidationError,
} from './csp';

type GroupFilter = 'all' | 'fetch' | 'doc-nav' | 'report-tls';
type FindingFilter = 'all' | 'issues' | 'passed';

function fillTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key)
      ? String(values[key])
      : '',
  );
}

function getPresetLabel(id: CspPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'strict-spa':
      return ui.presetStrictSpa;
    case 'astro-static':
      return ui.presetAstroStatic;
    case 'ga-fonts':
      return ui.presetGaFonts;
    case 'stripe':
      return ui.presetStripe;
    case 'youtube':
      return ui.presetYoutube;
  }
}

function getFormatLabel(
  format: ExportFormat,
  ui: Record<string, string>,
): string {
  switch (format) {
    case 'http':
      return ui.formatHttp;
    case 'cloudflare':
      return ui.formatCloudflare;
    case 'nginx':
      return ui.formatNginx;
    case 'apache':
      return ui.formatApache;
    case 'nextjs':
      return ui.formatNextjs;
    case 'meta':
      return ui.formatMeta;
  }
}

function getSeverityLabel(
  severity: FindingSeverity,
  ui: Record<string, string>,
): string {
  switch (severity) {
    case 'critical':
      return ui.severityCritical;
    case 'high':
      return ui.severityHigh;
    case 'medium':
      return ui.severityMedium;
    case 'low':
      return ui.severityLow;
    case 'info':
      return ui.severityInfo;
    case 'pass':
      return ui.severityPass;
  }
}

function getGradeColor(grade: CspGrade): string {
  switch (grade) {
    case 'A+':
    case 'A':
      return '#15803d';
    case 'B':
    case 'C':
      return '#b45309';
    case 'D':
    case 'F':
      return '#b91c1c';
  }
}

function getSeverityColor(severity: FindingSeverity): string {
  switch (severity) {
    case 'critical':
      return '#991b1b';
    case 'high':
      return '#b91c1c';
    case 'medium':
      return '#b45309';
    case 'low':
      return '#1d4ed8';
    case 'info':
      return '#475569';
    case 'pass':
      return '#15803d';
  }
}

function getParseErrorMessage(
  code: ParseErrorCode,
  ui: Record<string, string>,
  lang: AppProps['lang'],
): string {
  switch (code) {
    case 'empty-input':
      return ui.pasteErrorEmpty;
    case 'too-long':
      return fillTemplate(ui.pasteErrorTooLong, {
        max: formatNumber(lang, MAX_HEADER_LENGTH),
      });
    case 'no-directives':
      return ui.pasteErrorNoDirectives;
  }
}

function getTokenErrorMessage(
  code: TokenValidationError,
  ui: Record<string, string>,
  lang: AppProps['lang'],
): string {
  switch (code) {
    case 'empty-token':
      return ui.tokenErrorEmpty;
    case 'too-long':
      return fillTemplate(ui.tokenErrorTooLong, {
        max: formatNumber(lang, MAX_TOKEN_LENGTH),
      });
    case 'invalid-chars':
      return ui.tokenErrorInvalidChars;
    case 'has-whitespace':
      return ui.tokenErrorWhitespace;
    case 'too-many-sources':
      return fillTemplate(ui.tokenErrorTooMany, {
        max: formatNumber(lang, MAX_SOURCES_PER_DIRECTIVE),
      });
    case 'duplicate-token':
      return ui.tokenErrorDuplicate;
  }
}

function countActiveDirectives(policy: CspPolicy): number {
  let count = 0;
  for (const spec of CSP_DIRECTIVE_SPECS) {
    if (spec.valueless) {
      if (policy.flags[spec.name as CspFlagDirectiveName]) count += 1;
    } else {
      const vals = policy.directives[spec.name as CspDirectiveName];
      if (vals && vals.length > 0) count += 1;
    }
  }
  count += policy.extraDirectives.length;
  return count;
}

export default function App({ lang, ui, common }: AppProps) {
  const [policy, setPolicy] = useState<CspPolicy>(() =>
    getPresetPolicy('strict-spa'),
  );
  const [activePreset, setActivePreset] = useState<CspPresetId | null>(
    'strict-spa',
  );
  const [diagnostics, setDiagnostics] = useState<
    CspParseDiagnostics | undefined
  >(undefined);
  const [pasteInput, setPasteInput] = useState<string>('');
  const [pasteError, setPasteError] = useState<string>('');
  const [pasteStatus, setPasteStatus] = useState<string>('');
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all');
  const [findingFilter, setFindingFilter] = useState<FindingFilter>('all');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('http');
  const [draftInputs, setDraftInputs] = useState<
    Partial<Record<CspDirectiveName, string>>
  >({});
  const [tokenErrors, setTokenErrors] = useState<
    Partial<Record<CspDirectiveName, string>>
  >({});
  const [tokenWarnings, setTokenWarnings] = useState<
    Partial<Record<CspDirectiveName, string>>
  >({});

  const evaluation = useMemo(
    () => evaluateCsp(policy, diagnostics),
    [policy, diagnostics],
  );
  const serialized = useMemo(
    () => serializeCsp(policy, exportFormat),
    [policy, exportFormat],
  );

  const visibleSpecs = useMemo(() => {
    if (groupFilter === 'all') return CSP_DIRECTIVE_SPECS;
    if (groupFilter === 'fetch') {
      return CSP_DIRECTIVE_SPECS.filter((s) => s.group === 'fetch');
    }
    if (groupFilter === 'doc-nav') {
      return CSP_DIRECTIVE_SPECS.filter(
        (s) => s.group === 'document' || s.group === 'navigation',
      );
    }
    return CSP_DIRECTIVE_SPECS.filter(
      (s) => s.group === 'reporting' || s.group === 'tls',
    );
  }, [groupFilter]);

  const activeCount = useMemo(() => countActiveDirectives(policy), [policy]);

  const issueCount =
    evaluation.counts.critical +
    evaluation.counts.high +
    evaluation.counts.medium +
    evaluation.counts.low;

  const visibleFindings = useMemo(() => {
    if (findingFilter === 'issues') {
      return evaluation.findings.filter(
        (f) => f.severity !== 'pass' && f.severity !== 'info',
      );
    }
    if (findingFilter === 'passed') {
      return evaluation.findings.filter((f) => f.severity === 'pass');
    }
    return evaluation.findings;
  }, [evaluation.findings, findingFilter]);

  const handleLoadPreset = (id: CspPresetId) => {
    setPolicy(getPresetPolicy(id));
    setActivePreset(id);
    setDiagnostics(undefined);
    setPasteError('');
    setPasteStatus('');
    setTokenErrors({});
    setTokenWarnings({});
  };

  const handleClearPolicy = () => {
    setPolicy(createEmptyPolicy());
    setActivePreset(null);
    setDiagnostics(undefined);
    setPasteError('');
    setPasteStatus('');
    setTokenErrors({});
    setTokenWarnings({});
  };

  const handleParsePaste = () => {
    setPasteError('');
    setPasteStatus('');
    const parsed = parseCspHeader(pasteInput);
    if (!parsed.ok) {
      setPasteError(getParseErrorMessage(parsed.error, ui, lang));
      return;
    }
    setPolicy(parsed.policy);
    setDiagnostics(parsed.diagnostics);
    setActivePreset(null);
    setTokenErrors({});
    setTokenWarnings({});
    const total = countActiveDirectives(parsed.policy);
    if (parsed.extractedFromMeta) {
      setPasteStatus(
        fillTemplate(ui.pasteSuccessMeta, {
          count: formatNumber(lang, total),
        }),
      );
    } else if (parsed.detectedReportOnly) {
      setPasteStatus(
        fillTemplate(ui.pasteSuccessReportOnly, {
          count: formatNumber(lang, total),
        }),
      );
    } else {
      setPasteStatus(
        fillTemplate(ui.pasteSuccess, {
          count: formatNumber(lang, total),
        }),
      );
    }
  };

  const handleAddSource = (directive: CspDirectiveName) => {
    const raw = draftInputs[directive] ?? '';
    const { policy: nextPolicy, result } = addDirectiveSource(
      policy,
      directive,
      raw,
    );
    if (!result.ok) {
      setTokenErrors((prev) => ({
        ...prev,
        [directive]: getTokenErrorMessage(result.error, ui, lang),
      }));
      setTokenWarnings((prev) => ({ ...prev, [directive]: '' }));
      return;
    }
    setPolicy(nextPolicy);
    setActivePreset(null);
    setDiagnostics(undefined);
    setDraftInputs((prev) => ({ ...prev, [directive]: '' }));
    setTokenErrors((prev) => ({ ...prev, [directive]: '' }));
    setTokenWarnings((prev) => ({
      ...prev,
      [directive]:
        result.warning === 'unquoted-keyword'
          ? fillTemplate(ui.tokenWarningUnquoted, { token: result.token })
          : '',
    }));
  };

  const handleToggleQuickSource = (
    directive: CspDirectiveName,
    token: string,
  ) => {
    setPolicy((prev) => toggleDirectiveSource(prev, directive, token));
    setActivePreset(null);
    setDiagnostics(undefined);
    setTokenErrors((prev) => ({ ...prev, [directive]: '' }));
  };

  const handleRemoveSource = (directive: CspDirectiveName, token: string) => {
    setPolicy((prev) => removeDirectiveSource(prev, directive, token));
    setActivePreset(null);
    setDiagnostics(undefined);
  };

  const handleClearDirective = (directive: CspDirectiveName) => {
    setPolicy((prev) => clearDirective(prev, directive));
    setActivePreset(null);
    setDiagnostics(undefined);
    setTokenErrors((prev) => ({ ...prev, [directive]: '' }));
    setTokenWarnings((prev) => ({ ...prev, [directive]: '' }));
  };

  const handleToggleFlag = (flag: CspFlagDirectiveName) => {
    setPolicy((prev) => toggleFlagDirective(prev, flag));
    setActivePreset(null);
    setDiagnostics(undefined);
  };

  const gradeColor = getGradeColor(evaluation.grade);
  const GradeIcon =
    evaluation.grade === 'A+' || evaluation.grade === 'A'
      ? IconShieldCheck
      : IconShieldExclamation;

  return (
    <div className="stack">
      <div
        className="panel row"
        role="note"
        style={{
          gap: '0.65rem',
          alignItems: 'flex-start',
          borderInlineStart: '4px solid var(--green, #15803d)',
        }}
      >
        <IconShieldLock
          size={20}
          aria-hidden
          style={{ flexShrink: 0, marginTop: '0.1rem' }}
        />
        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyBanner}
        </p>
      </div>

      {/* Presets + Paste & Audit Existing Header */}
      <section className="panel stack" style={{ minWidth: 0 }}>
        <div
          className="row"
          style={{
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <h2 style={{ margin: 0 }}>{ui.presetsHeading}</h2>
          <button
            type="button"
            className="btn"
            onClick={handleClearPolicy}
            disabled={activeCount === 0}
          >
            <IconRefresh size={16} aria-hidden />
            {ui.clearPolicy}
          </button>
        </div>

        <div className="stack" style={{ gap: '0.4rem' }}>
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            {CSP_PRESETS.map((preset) => {
              const active = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => handleLoadPreset(preset.id)}
                >
                  {getPresetLabel(preset.id, ui)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="stack" style={{ gap: '0.4rem', minWidth: 0 }}>
          <label htmlFor="csp-paste-input">{ui.pasteLabel}</label>
          <textarea
            id="csp-paste-input"
            dir="ltr"
            rows={2}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder={ui.pastePlaceholder}
            value={pasteInput}
            onChange={(e) => setPasteInput(e.target.value)}
            style={{ width: '100%', boxSizing: 'border-box' }}
          />
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn primary"
              onClick={handleParsePaste}
            >
              <IconClipboard size={17} aria-hidden />
              {ui.parseButton}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!pasteInput && !pasteError && !pasteStatus}
              onClick={() => {
                setPasteInput('');
                setPasteError('');
                setPasteStatus('');
              }}
            >
              <IconTrash size={17} aria-hidden />
              {ui.clearPaste}
            </button>
          </div>
          {pasteError && (
            <p role="alert" className="meta" style={{ margin: 0, color: '#b91c1c' }}>
              {pasteError}
            </p>
          )}
          {pasteStatus && !pasteError && (
            <p className="meta" style={{ margin: 0, color: '#15803d' }}>
              {pasteStatus}
            </p>
          )}
        </div>

        <div
          className="row"
          style={{
            gap: '0.6rem',
            alignItems: 'flex-start',
            paddingTop: '0.25rem',
            borderTop: '1px solid var(--line, #e2e8f0)',
          }}
        >
          <input
            id="csp-report-only"
            type="checkbox"
            checked={policy.reportOnly}
            onChange={(e) => {
              const checked = e.target.checked;
              setPolicy((prev) => ({ ...prev, reportOnly: checked }));
              setActivePreset(null);
            }}
            style={{ marginTop: '0.2rem' }}
          />
          <div className="stack" style={{ gap: '0.15rem', minWidth: 0 }}>
            <label
              htmlFor="csp-report-only"
              style={{ fontWeight: 600, cursor: 'pointer' }}
            >
              {ui.reportOnlyLabel}
            </label>
            <span className="meta">{ui.reportOnlyHint}</span>
          </div>
        </div>
      </section>

      <div className="split" style={{ alignItems: 'flex-start' }}>
        {/* Left: Directive Workbench */}
        <section className="stack" style={{ minWidth: 0 }}>
          <div
            className="row"
            style={{
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <h2
              className="row"
              style={{ margin: 0, gap: '0.4rem', alignItems: 'center' }}
            >
              <IconAdjustments size={20} aria-hidden />
              {ui.workbenchHeading}
            </h2>
            <span className="meta">
              {fillTemplate(ui.activeDirectivesCount, {
                count: formatNumber(lang, activeCount),
              })}
            </span>
          </div>

          <div
            role="group"
            aria-label={ui.groupFilterLabel}
            className="actions"
            style={{ flexWrap: 'wrap', gap: '0.35rem' }}
          >
            {(
              [
                [
                  'all',
                  fillTemplate(ui.groupAll, {
                    count: formatNumber(lang, CSP_DIRECTIVE_SPECS.length),
                  }),
                ],
                ['fetch', ui.groupFetch],
                ['doc-nav', ui.groupDocumentNav],
                ['report-tls', ui.groupReportingTls],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={groupFilter === key ? 'btn primary' : 'btn'}
                aria-pressed={groupFilter === key}
                onClick={() => setGroupFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="stack" style={{ gap: '0.75rem', minWidth: 0 }}>
            {visibleSpecs.map((spec) => {
              if (spec.valueless) {
                const flagName = spec.name as CspFlagDirectiveName;
                const enabled = policy.flags[flagName];
                return (
                  <div
                    key={spec.name}
                    className="panel row"
                    style={{
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.6rem',
                      alignItems: 'center',
                    }}
                  >
                    <div className="stack" style={{ gap: '0.15rem', minWidth: 0 }}>
                      <code
                        dir="ltr"
                        style={{ fontWeight: 600, wordBreak: 'break-word' }}
                      >
                        {spec.name}
                      </code>
                      <span className="meta">
                        {enabled ? ui.flagEnabled : ui.flagDisabled}
                      </span>
                    </div>
                    <button
                      type="button"
                      className={enabled ? 'btn primary' : 'btn'}
                      aria-pressed={enabled}
                      onClick={() => handleToggleFlag(flagName)}
                    >
                      {enabled ? (
                        <IconCheck size={16} aria-hidden />
                      ) : (
                        <IconPlus size={16} aria-hidden />
                      )}
                      {enabled ? ui.flagEnabled : ui.flagDisabled}
                    </button>
                  </div>
                );
              }

              const directive = spec.name as CspDirectiveName;
              const sources = policy.directives[directive] ?? [];
              const draft = draftInputs[directive] ?? '';
              const errorMsg = tokenErrors[directive] ?? '';
              const warnMsg = tokenWarnings[directive] ?? '';

              return (
                <div
                  key={directive}
                  className="panel stack"
                  style={{ gap: '0.55rem', minWidth: 0 }}
                >
                  <div
                    className="row"
                    style={{
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.4rem',
                      alignItems: 'center',
                    }}
                  >
                    <div
                      className="row"
                      style={{ flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}
                    >
                      <code
                        dir="ltr"
                        style={{ fontWeight: 700, fontSize: '0.95rem' }}
                      >
                        {directive}
                      </code>
                      {spec.ignoredInMeta && (
                        <span
                          className="meta"
                          style={{
                            border: '1px solid var(--line, #cbd5e1)',
                            borderRadius: '999px',
                            padding: '0.05rem 0.45rem',
                            fontSize: '0.75rem',
                          }}
                        >
                          {ui.metaIgnoredBadge}
                        </span>
                      )}
                      {directive !== 'default-src' && (
                        <span className="meta" style={{ fontSize: '0.75rem' }}>
                          {spec.fallbackToDefault
                            ? ui.fallbackHint
                            : ui.noFallbackHint}
                        </span>
                      )}
                    </div>
                    {sources.length > 0 && (
                      <button
                        type="button"
                        className="plain"
                        onClick={() => handleClearDirective(directive)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.2rem',
                          fontSize: '0.8rem',
                        }}
                      >
                        <IconTrash size={14} aria-hidden />
                        {ui.clearDirective}
                      </button>
                    )}
                  </div>

                  {/* Quick source chips */}
                  <div
                    className="actions"
                    aria-label={ui.quickSourcesLabel}
                    style={{ flexWrap: 'wrap', gap: '0.3rem' }}
                  >
                    {spec.quickSources.map((src) => {
                      const active = sources.includes(src);
                      return (
                        <button
                          key={src}
                          type="button"
                          className={active ? 'btn primary' : 'btn'}
                          aria-pressed={active}
                          onClick={() =>
                            handleToggleQuickSource(directive, src)
                          }
                          style={{
                            padding: '0.25rem 0.55rem',
                            fontSize: '0.8rem',
                            minHeight: 'auto',
                          }}
                        >
                          <span dir="ltr">{src}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active sources */}
                  <div className="stack" style={{ gap: '0.25rem', minWidth: 0 }}>
                    {sources.length === 0 ? (
                      <span className="meta" style={{ fontSize: '0.82rem' }}>
                        {spec.fallbackToDefault
                          ? ui.noSourcesConfigured
                          : ui.noSourcesNoFallback}
                      </span>
                    ) : (
                      <div
                        className="actions"
                        aria-label={ui.activeSourcesLabel}
                        style={{ flexWrap: 'wrap', gap: '0.3rem' }}
                      >
                        {sources.map((src) => (
                          <span
                            key={src}
                            className="row"
                            style={{
                              gap: '0.25rem',
                              alignItems: 'center',
                              padding: '0.15rem 0.45rem',
                              border: '1px solid var(--line, #cbd5e1)',
                              borderRadius: '0.375rem',
                              maxWidth: '100%',
                            }}
                          >
                            <code
                              dir="ltr"
                              style={{
                                fontSize: '0.8rem',
                                wordBreak: 'break-all',
                                overflowWrap: 'anywhere',
                              }}
                            >
                              {src}
                            </code>
                            <button
                              type="button"
                              className="plain"
                              aria-label={fillTemplate(ui.removeSourceAria, {
                                token: src,
                                directive,
                              })}
                              onClick={() => handleRemoveSource(directive, src)}
                              style={{
                                padding: 0,
                                display: 'inline-flex',
                                alignItems: 'center',
                              }}
                            >
                              <IconX size={14} aria-hidden />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Custom source input */}
                  <form
                    className="row"
                    style={{ gap: '0.4rem', flexWrap: 'wrap', alignItems: 'stretch' }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddSource(directive);
                    }}
                  >
                    <input
                      type="text"
                      dir="ltr"
                      autoComplete="off"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      aria-label={fillTemplate(ui.addSourceLabel, { directive })}
                      placeholder={ui.addSourcePlaceholder}
                      value={draft}
                      onChange={(e) => {
                        const value = e.target.value;
                        setDraftInputs((prev) => ({
                          ...prev,
                          [directive]: value,
                        }));
                        if (tokenErrors[directive]) {
                          setTokenErrors((prev) => ({
                            ...prev,
                            [directive]: '',
                          }));
                        }
                      }}
                      style={{ flex: '1 1 180px', minWidth: 0 }}
                    />
                    <button type="submit" className="btn">
                      <IconPlus size={16} aria-hidden />
                      {ui.addSourceButton}
                    </button>
                  </form>

                  {errorMsg && (
                    <p
                      role="alert"
                      className="meta"
                      style={{ margin: 0, color: '#b91c1c' }}
                    >
                      {errorMsg}
                    </p>
                  )}
                  {warnMsg && !errorMsg && (
                    <p
                      className="meta"
                      style={{ margin: 0, color: '#b45309' }}
                    >
                      {warnMsg}
                    </p>
                  )}
                </div>
              );
            })}

            {policy.extraDirectives.length > 0 && (
              <div className="panel stack" style={{ gap: '0.5rem', minWidth: 0 }}>
                <h3 style={{ margin: 0 }}>{ui.extraDirectivesHeading}</h3>
                <p className="meta" style={{ margin: 0 }}>
                  {ui.extraDirectivesHint}
                </p>
                {policy.extraDirectives.map((extra) => (
                  <div
                    key={extra.name}
                    className="row"
                    style={{
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                    }}
                  >
                    <code
                      dir="ltr"
                      style={{
                        wordBreak: 'break-all',
                        overflowWrap: 'anywhere',
                        fontSize: '0.85rem',
                      }}
                    >
                      {extra.values.length > 0
                        ? `${extra.name} ${extra.values.join(' ')}`
                        : extra.name}
                    </code>
                    <button
                      type="button"
                      className="plain"
                      aria-label={fillTemplate(ui.removeExtraAria, {
                        directive: extra.name,
                      })}
                      onClick={() => {
                        setPolicy((prev) =>
                          removeExtraDirective(prev, extra.name),
                        );
                        setActivePreset(null);
                      }}
                    >
                      <IconTrash size={15} aria-hidden />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Security Evaluator + Export Config */}
        <section className="stack" style={{ minWidth: 0 }}>
          {/* Security Grader Panel */}
          <div className="panel stack" style={{ minWidth: 0 }} aria-live="polite">
            <h2
              className="row"
              style={{ margin: 0, gap: '0.4rem', alignItems: 'center' }}
            >
              <IconLock size={20} aria-hidden />
              {ui.evaluatorHeading}
            </h2>

            <div className="pair">
              <div className="stat">
                <span className="meta">{ui.gradeLabel}</span>
                <strong
                  className="row"
                  style={{
                    color: gradeColor,
                    fontSize: '2rem',
                    gap: '0.35rem',
                    alignItems: 'center',
                  }}
                >
                  <GradeIcon size={26} aria-hidden />
                  <span dir="ltr">{evaluation.grade}</span>
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.scoreLabel}</span>
                <strong dir="ltr">
                  {fillTemplate(ui.scoreOutOf, {
                    score: formatNumber(lang, evaluation.score),
                  })}
                </strong>
                {evaluation.rawDeductions > 0 && (
                  <span className="meta" dir="ltr">
                    {fillTemplate(ui.deductionsValue, {
                      points: formatNumber(lang, evaluation.rawDeductions),
                    })}
                  </span>
                )}
              </div>
            </div>

            <div
              role="progressbar"
              aria-valuenow={evaluation.score}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={fillTemplate(ui.scoreProgressAria, {
                score: formatNumber(lang, evaluation.score),
              })}
              style={{
                height: '0.55rem',
                borderRadius: '999px',
                background: 'var(--line, #e2e8f0)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${evaluation.score}%`,
                  height: '100%',
                  background: gradeColor,
                  transition: 'width 180ms ease',
                }}
              />
            </div>

            <div
              className="row"
              style={{ flexWrap: 'wrap', gap: '0.5rem 0.9rem' }}
            >
              <span className="meta">
                {ui.countCritical}:{' '}
                <strong style={{ color: '#991b1b' }}>
                  {formatNumber(lang, evaluation.counts.critical)}
                </strong>
              </span>
              <span className="meta">
                {ui.countHigh}:{' '}
                <strong style={{ color: '#b91c1c' }}>
                  {formatNumber(lang, evaluation.counts.high)}
                </strong>
              </span>
              <span className="meta">
                {ui.countMedium}:{' '}
                <strong style={{ color: '#b45309' }}>
                  {formatNumber(lang, evaluation.counts.medium)}
                </strong>
              </span>
              <span className="meta">
                {ui.countLow}:{' '}
                <strong style={{ color: '#1d4ed8' }}>
                  {formatNumber(lang, evaluation.counts.low)}
                </strong>
              </span>
              <span className="meta">
                {ui.countPass}:{' '}
                <strong style={{ color: '#15803d' }}>
                  {formatNumber(lang, evaluation.counts.pass)}
                </strong>
              </span>
            </div>

            <div
              role="group"
              aria-label={ui.filterFindingsLabel}
              className="actions"
              style={{ flexWrap: 'wrap', gap: '0.35rem' }}
            >
              <button
                type="button"
                className={findingFilter === 'all' ? 'btn primary' : 'btn'}
                aria-pressed={findingFilter === 'all'}
                onClick={() => setFindingFilter('all')}
              >
                {fillTemplate(ui.filterAll, {
                  count: formatNumber(lang, evaluation.findings.length),
                })}
              </button>
              <button
                type="button"
                className={findingFilter === 'issues' ? 'btn primary' : 'btn'}
                aria-pressed={findingFilter === 'issues'}
                onClick={() => setFindingFilter('issues')}
              >
                {fillTemplate(ui.filterIssues, {
                  count: formatNumber(lang, issueCount),
                })}
              </button>
              <button
                type="button"
                className={findingFilter === 'passed' ? 'btn primary' : 'btn'}
                aria-pressed={findingFilter === 'passed'}
                onClick={() => setFindingFilter('passed')}
              >
                {fillTemplate(ui.filterPassed, {
                  count: formatNumber(lang, evaluation.counts.pass),
                })}
              </button>
            </div>

            <div className="stack" style={{ gap: '0.45rem', minWidth: 0 }}>
              {visibleFindings.length === 0 ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.noFindingsMatch}
                </p>
              ) : (
                visibleFindings.map((finding) => {
                  const color = getSeverityColor(finding.severity);
                  const message = finding.params
                    ? fillTemplate(ui[finding.detailKey], finding.params)
                    : ui[finding.detailKey];
                  const Icon =
                    finding.severity === 'pass'
                      ? IconCheck
                      : finding.severity === 'info'
                        ? IconInfoCircle
                        : IconAlertTriangle;
                  return (
                    <div
                      key={finding.id}
                      style={{
                        border: '1px solid var(--line, #e2e8f0)',
                        borderInlineStart: `4px solid ${color}`,
                        borderRadius: '0.4rem',
                        padding: '0.55rem 0.7rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.2rem',
                        minWidth: 0,
                      }}
                    >
                      <div
                        className="row"
                        style={{
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '0.35rem',
                          alignItems: 'center',
                        }}
                      >
                        <div
                          className="row"
                          style={{
                            gap: '0.35rem',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                          }}
                        >
                          <Icon size={15} aria-hidden style={{ color, flexShrink: 0 }} />
                          <strong style={{ color, fontSize: '0.82rem' }}>
                            {getSeverityLabel(finding.severity, ui)}
                          </strong>
                          <code
                            dir="ltr"
                            style={{
                              fontSize: '0.8rem',
                              wordBreak: 'break-word',
                            }}
                          >
                            {finding.directive}
                          </code>
                        </div>
                        {finding.penalty > 0 && (
                          <span
                            dir="ltr"
                            style={{
                              color,
                              fontWeight: 700,
                              fontSize: '0.8rem',
                            }}
                          >
                            {fillTemplate(ui.penaltyFormat, {
                              penalty: formatNumber(lang, finding.penalty),
                            })}
                          </span>
                        )}
                      </div>
                      <p
                        className="meta"
                        style={{ margin: 0, fontSize: '0.84rem' }}
                      >
                        {message}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Export Server Config Panel */}
          <div className="panel stack" style={{ minWidth: 0 }}>
            <h2
              className="row"
              style={{ margin: 0, gap: '0.4rem', alignItems: 'center' }}
            >
              <IconCode size={20} aria-hidden />
              {ui.exportHeading}
            </h2>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta" id="csp-export-format-label">
                {ui.exportFormatLabel}
              </span>
              <div
                role="tablist"
                aria-labelledby="csp-export-format-label"
                className="actions"
                style={{ flexWrap: 'wrap', gap: '0.35rem' }}
              >
                {EXPORT_FORMATS.map((fmt) => {
                  const active = exportFormat === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      role="tab"
                      id={`csp-tab-${fmt}`}
                      aria-selected={active}
                      aria-controls="csp-export-panel"
                      className={active ? 'btn primary' : 'btn'}
                      onClick={() => setExportFormat(fmt)}
                    >
                      {getFormatLabel(fmt, ui)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              id="csp-export-panel"
              role="tabpanel"
              aria-labelledby={`csp-tab-${exportFormat}`}
              className="stack"
              style={{ gap: '0.6rem', minWidth: 0 }}
            >
              {exportFormat === 'meta' &&
                serialized.omittedInMeta.length > 0 && (
                  <p
                    role="alert"
                    className="meta"
                    style={{
                      margin: 0,
                      color: '#b45309',
                      borderInlineStart: '3px solid #b45309',
                      paddingInlineStart: '0.6rem',
                    }}
                  >
                    {fillTemplate(ui.metaOmittedWarning, {
                      directives: serialized.omittedInMeta.join(', '),
                    })}
                  </p>
                )}

              {exportFormat === 'meta' &&
                serialized.reportOnlyUnsupportedInMeta && (
                  <p
                    role="alert"
                    className="meta"
                    style={{
                      margin: 0,
                      color: '#b45309',
                      borderInlineStart: '3px solid #b45309',
                      paddingInlineStart: '0.6rem',
                    }}
                  >
                    {ui.metaReportOnlyWarning}
                  </p>
                )}

              {!serialized.snippet ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.emptyPolicyOutput}
                </p>
              ) : (
                <>
                  <pre
                    className="output"
                    dir="ltr"
                    style={{
                      margin: 0,
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {serialized.snippet}
                  </pre>

                  <div className="actions" style={{ flexWrap: 'wrap' }}>
                    <Copy text={serialized.snippet} common={common} />
                    <Download
                      common={common}
                      text={serialized.snippet}
                      name={serialized.filename}
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
