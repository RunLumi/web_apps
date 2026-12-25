import { useId, useMemo, useRef, useState } from 'react';
import { IconDownload, IconPlus, IconTrash } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_CONFIG,
  MAX_EXTRA_ROUTES,
  PRESETS,
  PROXY_TIMEOUTS,
  UPLOAD_SIZES,
  extraRouteErrorInput,
  generateProxyConfig,
  inputErrorProps,
  type ExtraRoute,
  type PresetId,
  type ProxyConfigInput,
  type ProxyFormat,
  type ProxyTimeout,
  type UploadSize,
  type ValidationError,
  type WwwRedirectMode,
} from './proxy';

const PRESET_LIST: readonly { id: PresetId; labelKey: string }[] = [
  { id: 'node-api', labelKey: 'presetNodeApi' },
  { id: 'websocket-app', labelKey: 'presetWebsocket' },
  { id: 'static-api', labelKey: 'presetStaticApi' },
  { id: 'https-prod', labelKey: 'presetHttpsProd' },
];

function cloneConfig(cfg: ProxyConfigInput): ProxyConfigInput {
  return {
    ...cfg,
    extraRoutes: cfg.extraRoutes.map((route) => ({ ...route })),
  };
}

function formatErrorMessage(error: ValidationError, ui: Record<string, string>): string {
  const index = String((error.routeIndex ?? 0) + 1);
  const map: Record<ValidationError['code'], string> = {
    'domain-empty': ui.errDomainEmpty,
    'domain-invalid': ui.errDomainInvalid,
    'domain-injection': ui.errDomainInjection,
    'domain-www-invalid': ui.errDomainWwwInvalid,
    'upstream-empty': ui.errUpstreamEmpty,
    'upstream-invalid': ui.errUpstreamInvalid,
    'upstream-injection': ui.errUpstreamInjection,
    'upstream-port': ui.errUpstreamPort,
    'path-invalid': ui.errPathInvalid,
    'path-injection': ui.errPathInjection,
    'path-duplicate': ui.errPathDuplicate,
    'extra-limit': ui.errExtraLimit,
    'extra-upstream-empty': ui.errExtraUpstreamEmpty,
    'extra-upstream-invalid': ui.errExtraUpstreamInvalid,
    'extra-upstream-injection': ui.errExtraUpstreamInjection,
    'extra-upstream-port': ui.errExtraUpstreamPort,
    'extra-path-invalid': ui.errExtraPathInvalid,
    'extra-path-injection': ui.errExtraPathInjection,
  };
  return (map[error.code] ?? ui.errDomainInvalid).replace('{index}', index);
}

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

export default function App({ ui, common }: AppProps) {
  const [config, setConfig] = useState<ProxyConfigInput>(() => cloneConfig(DEFAULT_CONFIG));
  const [format, setFormat] = useState<ProxyFormat>('nginx');
  const [activePreset, setActivePreset] = useState<PresetId | null>(null);
  const nextRouteId = useRef(1);
  const errorId = useId();

  const result = useMemo(() => generateProxyConfig(config, format), [config, format]);

  const update = <K extends keyof ProxyConfigInput>(key: K, value: ProxyConfigInput[K]) => {
    setActivePreset(null);
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (id: PresetId) => {
    setActivePreset(id);
    setConfig(cloneConfig(PRESETS[id]));
  };

  const resetAll = () => {
    setActivePreset(null);
    setConfig(cloneConfig(DEFAULT_CONFIG));
  };

  const addExtraRoute = () => {
    if (config.extraRoutes.length >= MAX_EXTRA_ROUTES) return;
    const id = `route-${nextRouteId.current++}`;
    const route: ExtraRoute = {
      id,
      path: '',
      upstream: '',
    };
    setActivePreset(null);
    setConfig((prev) => ({ ...prev, extraRoutes: [...prev.extraRoutes, route] }));
  };

  const updateExtraRoute = (id: string, field: 'path' | 'upstream', value: string) => {
    setActivePreset(null);
    setConfig((prev) => ({
      ...prev,
      extraRoutes: prev.extraRoutes.map((r) => (r.id === id ? { ...r, [field]: value } : r)),
    }));
  };

  const removeExtraRoute = (id: string) => {
    setActivePreset(null);
    setConfig((prev) => ({
      ...prev,
      extraRoutes: prev.extraRoutes.filter((r) => r.id !== id),
    }));
  };

  const errorMessage = !result.ok ? formatErrorMessage(result.error, ui) : '';

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.inputHeading}</h2>
          <button type="button" className="btn" onClick={resetAll}>
            {ui.resetDefaults}
          </button>
        </div>

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {PRESET_LIST.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePreset === preset.id ? 'btn primary' : 'btn'}
                aria-pressed={activePreset === preset.id}
                onClick={() => applyPreset(preset.id)}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
        </div>

        <label>
          {ui.domainLabel}
          <input
            type="text"
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            placeholder={ui.domainPlaceholder}
            value={config.domain}
            {...inputErrorProps(!result.ok && result.error.field === 'domain', errorId)}
            onChange={(e) => update('domain', e.target.value)}
          />
        </label>

        <div className="pair">
          <label>
            {ui.upstreamLabel}
            <input
              type="text"
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              placeholder={ui.upstreamPlaceholder}
              value={config.upstream}
              {...inputErrorProps(!result.ok && result.error.field === 'upstream', errorId)}
              onChange={(e) => update('upstream', e.target.value)}
            />
          </label>
          <label>
            {ui.pathPrefixLabel}
            <input
              type="text"
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              placeholder={ui.pathPrefixPlaceholder}
              value={config.pathPrefix}
              {...inputErrorProps(!result.ok && result.error.field === 'pathPrefix', errorId)}
              onChange={(e) => update('pathPrefix', e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {ui.wwwRedirectLabel}
            <select
              value={config.wwwRedirect}
              onChange={(e) => update('wwwRedirect', e.target.value as WwwRedirectMode)}
            >
              <option value="off">{ui.wwwOff}</option>
              <option value="www-to-apex">{ui.wwwToApex}</option>
              <option value="apex-to-www">{ui.apexToWww}</option>
            </select>
          </label>
          <label>
            {ui.uploadSizeLabel}
            <select
              value={config.uploadSize}
              onChange={(e) => update('uploadSize', e.target.value as UploadSize)}
            >
              {UPLOAD_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label>
          {ui.timeoutLabel}
          <select
            value={String(config.timeout)}
            onChange={(e) => update('timeout', Number(e.target.value) as ProxyTimeout)}
          >
            {PROXY_TIMEOUTS.map((seconds) => (
              <option key={seconds} value={String(seconds)}>
                {seconds}s
              </option>
            ))}
          </select>
        </label>

        <fieldset className="stack">
          <legend>{ui.featuresHeading}</legend>
          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
            <input
              type="checkbox"
              style={{ width: 'auto', flexShrink: 0 }}
              checked={config.https}
              onChange={(e) => update('https', e.target.checked)}
            />
            <span>{ui.optHttps}</span>
          </label>
          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
            <input
              type="checkbox"
              style={{ width: 'auto', flexShrink: 0 }}
              checked={config.hsts}
              disabled={!config.https}
              onChange={(e) => update('hsts', e.target.checked)}
            />
            <span>{ui.optHsts}</span>
          </label>
          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
            <input
              type="checkbox"
              style={{ width: 'auto', flexShrink: 0 }}
              checked={config.websocket}
              onChange={(e) => update('websocket', e.target.checked)}
            />
            <span>{ui.optWebsocket}</span>
          </label>
          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
            <input
              type="checkbox"
              style={{ width: 'auto', flexShrink: 0 }}
              checked={config.compression}
              onChange={(e) => update('compression', e.target.checked)}
            />
            <span>{ui.optCompression}</span>
          </label>
          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
            <input
              type="checkbox"
              style={{ width: 'auto', flexShrink: 0 }}
              checked={config.securityHeaders}
              onChange={(e) => update('securityHeaders', e.target.checked)}
            />
            <span>{ui.optSecurityHeaders}</span>
          </label>
          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
            <input
              type="checkbox"
              style={{ width: 'auto', flexShrink: 0 }}
              checked={config.rateLimit}
              onChange={(e) => update('rateLimit', e.target.checked)}
            />
            <span>{ui.optRateLimit}</span>
          </label>
          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
            <input
              type="checkbox"
              style={{ width: 'auto', flexShrink: 0 }}
              checked={config.spaFallback}
              onChange={(e) => update('spaFallback', e.target.checked)}
            />
            <span>{ui.optSpaFallback}</span>
          </label>
        </fieldset>

        <div className="stack">
          <div className="row">
            <strong>{ui.extraRoutesHeading}</strong>
            <button
              type="button"
              className="btn"
              disabled={config.extraRoutes.length >= MAX_EXTRA_ROUTES}
              onClick={addExtraRoute}
            >
              <IconPlus size={16} aria-hidden />
              {ui.addRoute}
            </button>
          </div>
          {config.extraRoutes.length === 0 ? (
            <p className="meta">{ui.extraRoutesEmpty}</p>
          ) : (
            <div className="stack">
              {config.extraRoutes.map((route, idx) => {
                const invalidInput =
                  !result.ok &&
                  result.error.field === 'extraRoutes' &&
                  result.error.routeIndex === idx
                    ? extraRouteErrorInput(result.error.code)
                    : null;
                return (
                  <div className="panel stack" key={route.id}>
                    <div className="pair">
                      <label>
                        {ui.routePathLabel}
                        <input
                          type="text"
                          dir="ltr"
                          autoComplete="off"
                          spellCheck={false}
                          placeholder={ui.routePathPlaceholder}
                          value={route.path}
                          {...inputErrorProps(invalidInput === 'path', errorId)}
                          onChange={(e) => updateExtraRoute(route.id, 'path', e.target.value)}
                        />
                      </label>
                      <label>
                        {ui.routeUpstreamLabel}
                        <input
                          type="text"
                          dir="ltr"
                          autoComplete="off"
                          spellCheck={false}
                          placeholder={ui.routeUpstreamPlaceholder}
                          value={route.upstream}
                          {...inputErrorProps(invalidInput === 'upstream', errorId)}
                          onChange={(e) => updateExtraRoute(route.id, 'upstream', e.target.value)}
                        />
                      </label>
                    </div>
                    <div className="actions">
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.removeRoute} #${idx + 1}`}
                        onClick={() => removeExtraRoute(route.id)}
                      >
                        <IconTrash size={16} aria-hidden />
                        {ui.removeRoute}
                      </button>
                    </div>
                  </div>
                );
              })}
              {config.extraRoutes.length >= MAX_EXTRA_ROUTES && (
                <p className="meta">{ui.extraRoutesLimitNote}</p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="panel stack" aria-live="polite">
        <div className="row">
          <h2>{ui.outputHeading}</h2>
          <div className="actions" role="tablist" aria-label={ui.formatLabel}>
            <button
              type="button"
              role="tab"
              aria-selected={format === 'nginx'}
              className={format === 'nginx' ? 'btn primary' : 'btn'}
              onClick={() => setFormat('nginx')}
            >
              {ui.formatNginx}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={format === 'caddy'}
              className={format === 'caddy' ? 'btn primary' : 'btn'}
              onClick={() => setFormat('caddy')}
            >
              {ui.formatCaddy}
            </button>
          </div>
        </div>

        {!result.ok ? (
          <p id={errorId} role="alert">
            {errorMessage}
          </p>
        ) : (
          <>
            <p className="meta">
              {interpolate(ui.statsSummary, {
                file: result.filename,
                lines: result.lineCount,
                domain: result.canonicalDomain,
                upstream: result.normalizedUpstream,
              })}
            </p>
            {result.redirectDomain && (
              <p className="meta">
                {interpolate(ui.redirectSummary, {
                  from: result.redirectDomain,
                  to: result.canonicalDomain,
                })}
              </p>
            )}
            <pre
              className="output"
              dir="ltr"
              style={{ overflowX: 'auto', whiteSpace: 'pre', maxWidth: '100%' }}
            >
              {result.config}
            </pre>
            <p className="meta">
              {format === 'nginx' ? ui.validateHintNginx : ui.validateHintCaddy}
            </p>
          </>
        )}

        <div className="actions">
          <Copy common={common} text={result.ok ? result.config : ''} />
          {format === 'nginx' ? (
            <Download
              common={common}
              text={result.ok ? result.config : ''}
              name={result.ok ? result.filename : 'proxy.conf'}
            />
          ) : (
            <button
              type="button"
              className="btn primary"
              disabled={!result.ok}
              onClick={() => {
                if (result.ok) downloadTextFile(result.filename, result.config);
              }}
            >
              <IconDownload size={18} aria-hidden />
              {ui.downloadCaddyfile}
            </button>
          )}
        </div>

        <p className="meta">{ui.privacyNote}</p>
      </div>
    </div>
  );
}
