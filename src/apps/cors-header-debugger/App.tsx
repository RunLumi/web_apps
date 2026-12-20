import { useMemo, useState } from 'react';
import { IconArrowRight, IconDownload } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  CONTENT_TYPES,
  DEBUG_PRESETS,
  DEBUG_PRESET_ORDER,
  DEFAULT_CONFIG_INPUT,
  DEFAULT_DEBUG_INPUT,
  HTTP_METHODS,
  SERVER_TARGETS,
  analyzeCors,
  generateCorsConfig,
  type ContentTypeOption,
  type CorsConfigError,
  type CorsConfigInput,
  type CorsConfigWarning,
  type CorsDebugInput,
  type CorsErrorCode,
  type CorsIssue,
  type DebugPresetId,
  type HttpMethod,
  type PreflightReason,
  type ServerTarget,
} from './cors';

type ActiveTab = 'debugger' | 'generator';

const PRESET_LABEL_KEYS: Readonly<Record<DebugPresetId, string>> = {
  'missing-acao': 'presetMissingAcao',
  'wildcard-credentials': 'presetWildcardCreds',
  'missing-auth-header': 'presetMissingAuth',
  'missing-vary-origin': 'presetMissingVary',
  'options-204-allowed': 'presetOptions204',
  'working-credentials': 'presetWorkingCreds',
};

const TARGET_LABEL_KEYS: Readonly<Record<ServerTarget, string>> = {
  nginx: 'targetNginx',
  'cloudflare-workers': 'targetWorkers',
  express: 'targetExpress',
  caddy: 'targetCaddy',
  apache: 'targetApache',
  fastapi: 'targetFastapi',
};

function interpolate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(value));
  }
  return out;
}

function downloadTextFile(filename: string, text: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function formatDebugError(code: CorsErrorCode, ui: Record<string, string>): string {
  const map: Record<CorsErrorCode, string> = {
    'origin-empty': ui.errOriginEmpty,
    'origin-invalid': ui.errOriginInvalid,
    'origin-scheme': ui.errOriginScheme,
    'origin-has-path': ui.errOriginHasPath,
    'target-empty': ui.errTargetEmpty,
    'target-invalid': ui.errTargetInvalid,
    'target-scheme': ui.errTargetScheme,
    'headers-too-long': ui.errHeadersTooLong,
    'input-injection': ui.errInputInjection,
  };
  return map[code] ?? ui.errOriginInvalid;
}

function formatConfigError(error: CorsConfigError, ui: Record<string, string>): string {
  const map: Record<CorsConfigError['code'], string> = {
    'origins-empty': ui.errOriginsEmpty,
    'origins-limit': ui.errOriginsLimit,
    'origin-invalid': ui.errOriginInvalid,
    'origin-scheme': ui.errOriginScheme,
    'origin-has-path': ui.errOriginHasPath,
    'origin-injection': ui.errOriginInjection,
    'methods-empty': ui.errMethodsEmpty,
    'headers-limit': ui.errHeadersLimit,
    'header-invalid': ui.errHeaderInvalid,
    'header-injection': ui.errHeaderInjection,
    'max-age-invalid': ui.errMaxAgeInvalid,
  };
  return interpolate(map[error.code] ?? ui.errOriginInvalid, {
    detail: error.detail ?? '',
  });
}

function formatIssueMessage(issue: CorsIssue, ui: Record<string, string>): string {
  const map: Record<CorsIssue['code'], string> = {
    'preflight-status': ui.issuePreflightStatus,
    'missing-acao': ui.issueMissingAcao,
    'multiple-acao': ui.issueMultipleAcao,
    'acao-trailing-slash': ui.issueAcaoTrailingSlash,
    'wildcard-with-credentials': ui.issueWildcardCreds,
    'acao-mismatch': ui.issueAcaoMismatch,
    'missing-acac': ui.issueMissingAcac,
    'acac-case': ui.issueAcacCase,
    'missing-acam': ui.issueMissingAcam,
    'wildcard-methods-credentials': ui.issueWildcardMethodsCreds,
    'method-not-allowed': ui.issueMethodNotAllowed,
    'method-case-mismatch': ui.issueMethodCase,
    'missing-acah': ui.issueMissingAcah,
    'wildcard-headers-credentials': ui.issueWildcardHeadersCreds,
    'auth-not-covered-by-wildcard': ui.issueAuthNotWildcard,
    'header-not-allowed': ui.issueHeaderNotAllowed,
    'missing-acapn': ui.issueMissingAcapn,
    'missing-vary-origin': ui.issueMissingVary,
    'invalid-max-age': ui.issueInvalidMaxAge,
    'wildcard-expose-credentials': ui.issueWildcardExposeCreds,
    'malformed-header-line': ui.issueMalformedLine,
  };
  return interpolate(map[issue.code] ?? '', {
    detail: issue.detail ?? '',
    expected: issue.expected ?? '',
  });
}

function formatReason(reason: PreflightReason, ui: Record<string, string>): string {
  switch (reason.code) {
    case 'method':
      return interpolate(ui.reasonMethod, { detail: reason.detail ?? '' });
    case 'content-type':
      return interpolate(ui.reasonContentType, { detail: reason.detail ?? '' });
    case 'header':
      return interpolate(ui.reasonHeader, { detail: reason.detail ?? '' });
    case 'private-network':
      return ui.reasonPrivateNetwork;
    default:
      return '';
  }
}

function formatConfigWarning(warning: CorsConfigWarning, ui: Record<string, string>): string {
  const map: Record<CorsConfigWarning['code'], string> = {
    'wildcard-with-credentials': ui.configWarnWildcardCreds,
    'wildcard-auth-header': ui.configWarnWildcardAuth,
    'wildcard-expose-credentials': ui.configWarnWildcardExpose,
    'max-age-capped': ui.configWarnMaxAgeCapped,
    'missing-vary-origin': ui.configWarnMissingVary,
  };
  return map[warning.code] ?? '';
}

function cloneDebugInput(src: CorsDebugInput): CorsDebugInput {
  return { ...src };
}

function cloneConfigInput(src: CorsConfigInput): CorsConfigInput {
  return {
    ...src,
    allowedMethods: [...src.allowedMethods],
  };
}

export default function App({ ui, common }: AppProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('debugger');
  const [debugInput, setDebugInput] = useState<CorsDebugInput>(() =>
    cloneDebugInput(DEFAULT_DEBUG_INPUT),
  );
  const [activePreset, setActivePreset] = useState<DebugPresetId | null>('wildcard-credentials');
  const [configInput, setConfigInput] = useState<CorsConfigInput>(() =>
    cloneConfigInput(DEFAULT_CONFIG_INPUT),
  );
  const [serverTarget, setServerTarget] = useState<ServerTarget>('nginx');

  const analysisResult = useMemo(() => analyzeCors(debugInput), [debugInput]);
  const configResult = useMemo(
    () => generateCorsConfig(configInput, serverTarget),
    [configInput, serverTarget],
  );

  const updateDebug = <K extends keyof CorsDebugInput>(key: K, value: CorsDebugInput[K]) => {
    setActivePreset(null);
    setDebugInput((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (id: DebugPresetId) => {
    setActivePreset(id);
    setDebugInput(cloneDebugInput(DEBUG_PRESETS[id]));
  };

  const resetDebug = () => {
    setActivePreset('wildcard-credentials');
    setDebugInput(cloneDebugInput(DEFAULT_DEBUG_INPUT));
  };

  const updateConfig = <K extends keyof CorsConfigInput>(key: K, value: CorsConfigInput[K]) => {
    setConfigInput((prev) => ({ ...prev, [key]: value }));
  };

  const toggleConfigMethod = (method: HttpMethod) => {
    setConfigInput((prev) => {
      const exists = prev.allowedMethods.includes(method);
      const next = exists
        ? prev.allowedMethods.filter((m) => m !== method)
        : [...prev.allowedMethods, method];
      return { ...prev, allowedMethods: next };
    });
  };

  const resetConfig = () => {
    setConfigInput(cloneConfigInput(DEFAULT_CONFIG_INPUT));
  };

  const syncToGenerator = () => {
    if (!analysisResult.ok) return;
    setConfigInput(cloneConfigInput(analysisResult.result.suggestedConfig));
    setActiveTab('generator');
  };

  const verdictLabel = !analysisResult.ok
    ? '—'
    : analysisResult.result.verdict === 'pass'
      ? ui.verdictPass
      : ui.verdictBlocked;

  const requestTypeLabel = !analysisResult.ok
    ? '—'
    : analysisResult.result.requestType === 'same-origin'
      ? ui.typeSameOrigin
      : analysisResult.result.requestType === 'simple'
        ? ui.typeSimple
        : ui.typePreflight;

  const issuesSummaryLabel = !analysisResult.ok
    ? '—'
    : analysisResult.result.errorCount === 0 && analysisResult.result.warningCount === 0
      ? ui.issuesZero
      : interpolate(ui.issuesCount, {
          errors: analysisResult.result.errorCount,
          warnings: analysisResult.result.warningCount,
        });

  const targetDisplayLabel = ui[TARGET_LABEL_KEYS[serverTarget]];

  return (
    <div className="stack">
      <div className="row" role="tablist" aria-label={ui.tabDebugger}>
        <div className="actions">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'debugger'}
            className={activeTab === 'debugger' ? 'btn primary' : 'btn'}
            onClick={() => setActiveTab('debugger')}
          >
            {ui.tabDebugger}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'generator'}
            className={activeTab === 'generator' ? 'btn primary' : 'btn'}
            onClick={() => setActiveTab('generator')}
          >
            {ui.tabGenerator}
          </button>
        </div>
      </div>

      <div className="pair" aria-live="polite">
        <div className="stat">
          <span className="meta">{ui.statVerdict}</span>
          <strong>{verdictLabel}</strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statRequestType}</span>
          <strong>{requestTypeLabel}</strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statIssues}</span>
          <strong>{issuesSummaryLabel}</strong>
        </div>
        <div className="stat">
          <span className="meta">{ui.statTarget}</span>
          <strong>{targetDisplayLabel}</strong>
        </div>
      </div>

      {activeTab === 'debugger' ? (
        <div className="split">
          <div className="stack">
            <div className="row">
              <h2>{ui.requestHeading}</h2>
              <button type="button" className="btn" onClick={resetDebug}>
                {ui.resetDefaults}
              </button>
            </div>

            <div className="stack">
              <span className="meta">{ui.presetsLabel}</span>
              <div className="actions" role="group" aria-label={ui.presetsLabel}>
                {DEBUG_PRESET_ORDER.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={activePreset === id ? 'btn primary' : 'btn'}
                    aria-pressed={activePreset === id}
                    onClick={() => applyPreset(id)}
                  >
                    {ui[PRESET_LABEL_KEYS[id]]}
                  </button>
                ))}
              </div>
            </div>

            <div className="pair">
              <label>
                {ui.pageOriginLabel}
                <input
                  type="text"
                  dir="ltr"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={ui.pageOriginPlaceholder}
                  value={debugInput.pageOrigin}
                  aria-invalid={!analysisResult.ok && analysisResult.error.field === 'pageOrigin'}
                  onChange={(e) => updateDebug('pageOrigin', e.target.value)}
                />
              </label>
              <label>
                {ui.targetUrlLabel}
                <input
                  type="text"
                  dir="ltr"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={ui.targetUrlPlaceholder}
                  value={debugInput.targetUrl}
                  aria-invalid={!analysisResult.ok && analysisResult.error.field === 'targetUrl'}
                  onChange={(e) => updateDebug('targetUrl', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.methodLabel}
                <select
                  dir="ltr"
                  value={debugInput.method}
                  onChange={(e) => updateDebug('method', e.target.value as HttpMethod)}
                >
                  {HTTP_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.contentTypeLabel}
                <select
                  dir="ltr"
                  value={debugInput.contentType}
                  onChange={(e) => updateDebug('contentType', e.target.value as ContentTypeOption)}
                >
                  {CONTENT_TYPES.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct === 'none' ? ui.contentTypeNone : ct}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label>
              {ui.requestHeadersLabel}
              <input
                type="text"
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                placeholder={ui.requestHeadersPlaceholder}
                value={debugInput.requestHeaders}
                onChange={(e) => updateDebug('requestHeaders', e.target.value)}
              />
            </label>

            <div className="stack">
              <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  style={{ width: 'auto', flexShrink: 0 }}
                  checked={debugInput.credentials}
                  onChange={(e) => updateDebug('credentials', e.target.checked)}
                />
                <span>{ui.optCredentials}</span>
              </label>
              <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  style={{ width: 'auto', flexShrink: 0 }}
                  checked={debugInput.privateNetwork}
                  onChange={(e) => updateDebug('privateNetwork', e.target.checked)}
                />
                <span>{ui.optPrivateNetwork}</span>
              </label>
            </div>

            <label>
              {analysisResult.ok && analysisResult.result.requestType === 'simple'
                ? ui.simpleHeadersLabel
                : ui.preflightHeadersLabel}
              <textarea
                rows={7}
                dir="ltr"
                spellCheck={false}
                placeholder={ui.headersPlaceholder}
                value={debugInput.preflightResponseHeaders}
                aria-invalid={!analysisResult.ok && analysisResult.error.field === 'headers'}
                onChange={(e) => updateDebug('preflightResponseHeaders', e.target.value)}
              />
            </label>

            {(!analysisResult.ok || analysisResult.result.requestType === 'preflight') && (
              <label>
                {ui.actualHeadersLabel}
                <textarea
                  rows={5}
                  dir="ltr"
                  spellCheck={false}
                  placeholder={ui.headersPlaceholder}
                  value={debugInput.actualResponseHeaders}
                  aria-invalid={!analysisResult.ok && analysisResult.error.field === 'headers'}
                  onChange={(e) => updateDebug('actualResponseHeaders', e.target.value)}
                />
              </label>
            )}
          </div>

          <div className="panel stack" aria-live="polite">
            <div className="row">
              <h2>{ui.responseHeading}</h2>
              {analysisResult.ok && analysisResult.result.requestType !== 'same-origin' && (
                <button type="button" className="btn" onClick={syncToGenerator}>
                  {ui.sendToGenerator}
                  <IconArrowRight size={16} aria-hidden />
                </button>
              )}
            </div>

            {!analysisResult.ok ? (
              <p role="alert">{formatDebugError(analysisResult.error.code, ui)}</p>
            ) : (
              <>
                {analysisResult.result.requestType === 'same-origin' ? (
                  <p>{ui.sameOriginNote}</p>
                ) : analysisResult.result.requestType === 'simple' ? (
                  <p className="meta">{ui.simpleNote}</p>
                ) : (
                  <div className="stack">
                    <strong>{ui.preflightReasonsHeading}</strong>
                    <ul>
                      {analysisResult.result.preflightReasons.map((reason, idx) => (
                        <li key={`${reason.code}-${reason.detail ?? idx}`}>
                          {formatReason(reason, ui)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {analysisResult.result.requestType === 'preflight' &&
                  !analysisResult.result.actualProvided && (
                    <p className="meta">{ui.actualNotProvidedNote}</p>
                  )}

                {analysisResult.result.issues.length === 0 ? (
                  <p>{ui.noIssuesPass}</p>
                ) : (
                  <div className="stack">
                    <strong>{ui.issuesTableHeading}</strong>
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>{ui.colSeverity}</th>
                            <th>{ui.colStage}</th>
                            <th>{ui.colReason}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {analysisResult.result.issues.map((issue, idx) => (
                            <tr key={`${issue.code}-${issue.stage}-${idx}`}>
                              <td>
                                <strong>
                                  {issue.severity === 'error' ? ui.sevError : ui.sevWarning}
                                </strong>
                              </td>
                              <td>
                                {issue.stage === 'preflight'
                                  ? ui.stagePreflight
                                  : issue.stage === 'actual'
                                    ? ui.stageActual
                                    : ui.stageBoth}
                              </td>
                              <td>
                                <div className="stack">
                                  <span>{formatIssueMessage(issue, ui)}</span>
                                  {issue.fix && (
                                    <code className="output" dir="ltr">
                                      {issue.fix}
                                    </code>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {analysisResult.result.recommendedHeaders.length > 0 && (
                  <div className="stack">
                    <div className="row">
                      <strong>{ui.recommendedFixHeading}</strong>
                      <Copy
                        common={common}
                        text={analysisResult.result.recommendedHeaders.join('\n')}
                      >
                        {ui.copyHeaders}
                      </Copy>
                    </div>
                    <pre
                      className="output"
                      dir="ltr"
                      style={{ overflowX: 'auto', whiteSpace: 'pre', maxWidth: '100%' }}
                    >
                      {analysisResult.result.recommendedHeaders.join('\n')}
                    </pre>
                  </div>
                )}

                <div className="stack">
                  <strong>{ui.curlHeading}</strong>
                  <span className="meta">{ui.curlPreflightLabel}</span>
                  <pre
                    className="output"
                    dir="ltr"
                    style={{ overflowX: 'auto', whiteSpace: 'pre', maxWidth: '100%' }}
                  >
                    {analysisResult.result.curlPreflight}
                  </pre>
                  <div className="actions">
                    <Copy common={common} text={analysisResult.result.curlPreflight}>
                      {ui.copyCurl}
                    </Copy>
                  </div>

                  <span className="meta">{ui.curlActualLabel}</span>
                  <pre
                    className="output"
                    dir="ltr"
                    style={{ overflowX: 'auto', whiteSpace: 'pre', maxWidth: '100%' }}
                  >
                    {analysisResult.result.curlActual}
                  </pre>
                  <div className="actions">
                    <Copy common={common} text={analysisResult.result.curlActual}>
                      {ui.copyCurl}
                    </Copy>
                  </div>
                </div>
              </>
            )}

            <p className="meta">{ui.privacyNote}</p>
          </div>
        </div>
      ) : (
        <div className="split">
          <div className="stack">
            <div className="row">
              <h2>{ui.configHeading}</h2>
              <button type="button" className="btn" onClick={resetConfig}>
                {ui.resetDefaults}
              </button>
            </div>

            <label>
              {ui.allowedOriginsLabel}
              <textarea
                rows={4}
                dir="ltr"
                spellCheck={false}
                placeholder={ui.allowedOriginsPlaceholder}
                value={configInput.allowedOrigins}
                aria-invalid={!configResult.ok && configResult.error.field === 'allowedOrigins'}
                onChange={(e) => updateConfig('allowedOrigins', e.target.value)}
              />
            </label>

            <fieldset className="stack">
              <legend>{ui.allowedMethodsLabel}</legend>
              <div className="actions">
                {HTTP_METHODS.map((method) => {
                  const selected = configInput.allowedMethods.includes(method);
                  return (
                    <button
                      key={method}
                      type="button"
                      className={selected ? 'btn primary' : 'btn'}
                      aria-pressed={selected}
                      onClick={() => toggleConfigMethod(method)}
                    >
                      {method}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <label>
              {ui.allowedHeadersLabel}
              <input
                type="text"
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                placeholder={ui.allowedHeadersPlaceholder}
                value={configInput.allowedHeaders}
                aria-invalid={!configResult.ok && configResult.error.field === 'allowedHeaders'}
                onChange={(e) => updateConfig('allowedHeaders', e.target.value)}
              />
            </label>

            <div className="pair">
              <label>
                {ui.exposedHeadersLabel}
                <input
                  type="text"
                  dir="ltr"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={ui.exposedHeadersPlaceholder}
                  value={configInput.exposedHeaders}
                  aria-invalid={!configResult.ok && configResult.error.field === 'exposedHeaders'}
                  onChange={(e) => updateConfig('exposedHeaders', e.target.value)}
                />
              </label>
              <label>
                {ui.maxAgeLabel}
                <input
                  type="text"
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="off"
                  value={configInput.maxAge}
                  aria-invalid={!configResult.ok && configResult.error.field === 'maxAge'}
                  onChange={(e) => updateConfig('maxAge', e.target.value)}
                />
              </label>
            </div>

            <div className="stack">
              <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  style={{ width: 'auto', flexShrink: 0 }}
                  checked={configInput.allowCredentials}
                  onChange={(e) => updateConfig('allowCredentials', e.target.checked)}
                />
                <span>{ui.optAllowCredentials}</span>
              </label>
              <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  style={{ width: 'auto', flexShrink: 0 }}
                  checked={configInput.varyOrigin}
                  onChange={(e) => updateConfig('varyOrigin', e.target.checked)}
                />
                <span>{ui.optVaryOrigin}</span>
              </label>
              <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  style={{ width: 'auto', flexShrink: 0 }}
                  checked={configInput.allowPrivateNetwork}
                  onChange={(e) => updateConfig('allowPrivateNetwork', e.target.checked)}
                />
                <span>{ui.optAllowPrivateNetwork}</span>
              </label>
            </div>
          </div>

          <div className="panel stack" aria-live="polite">
            <div className="row">
              <h2>{ui.configOutputHeading}</h2>
            </div>

            <div className="actions" role="tablist" aria-label={ui.serverTargetLabel}>
              {SERVER_TARGETS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={serverTarget === t.id}
                  className={serverTarget === t.id ? 'btn primary' : 'btn'}
                  onClick={() => setServerTarget(t.id)}
                >
                  {ui[TARGET_LABEL_KEYS[t.id]]}
                </button>
              ))}
            </div>

            {!configResult.ok ? (
              <p role="alert">{formatConfigError(configResult.error, ui)}</p>
            ) : (
              <>
                {configResult.warnings.length > 0 && (
                  <div className="stack" role="alert">
                    <strong>{ui.configWarningsHeading}</strong>
                    <ul>
                      {configResult.warnings.map((w) => (
                        <li key={w.code}>{formatConfigWarning(w, ui)}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="meta">
                  {interpolate(ui.configStats, {
                    file: configResult.filename,
                    lines: configResult.lineCount,
                    count: configResult.origins.length,
                  })}
                </p>

                <pre
                  className="output"
                  dir="ltr"
                  style={{ overflowX: 'auto', whiteSpace: 'pre', maxWidth: '100%' }}
                >
                  {configResult.config}
                </pre>

                <div className="actions">
                  <Copy common={common} text={configResult.config} />
                  {serverTarget === 'caddy' || serverTarget === 'apache' ? (
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => downloadTextFile(configResult.filename, configResult.config)}
                    >
                      <IconDownload size={18} aria-hidden />
                      {interpolate(ui.downloadConfig, { file: configResult.filename })}
                    </button>
                  ) : (
                    <Download
                      common={common}
                      text={configResult.config}
                      name={configResult.filename}
                    />
                  )}
                </div>
              </>
            )}

            <p className="meta">{ui.privacyNote}</p>
          </div>
        </div>
      )}
    </div>
  );
}
