import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCode,
  IconInfoCircle,
  IconRefresh,
  IconTerminal2,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  CURL_PRESETS,
  DEFAULT_CODE_GEN_OPTIONS,
  LANGUAGE_FILE_EXTENSIONS,
  LANGUAGE_MIME_TYPES,
  MAX_INPUT_LENGTH,
  OUTPUT_LANGUAGES,
  generateCode,
  parseCurlCommand,
  type BodyKind,
  type CodeGenOptions,
  type CurlWarning,
  type OutputLanguage,
  type ParseErrorCode,
  type ParsedCurlRequest,
  type PresetId,
} from './curl';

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

function getPresetLabel(id: PresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'json-post':
      return ui.presetJsonPost;
    case 'get-query':
      return ui.presetGetQuery;
    case 'multipart':
      return ui.presetMultipart;
    case 'basic-webhook':
      return ui.presetBasicWebhook;
    case 'graphql':
      return ui.presetGraphql;
  }
}

function getLanguageLabel(
  language: OutputLanguage,
  ui: Record<string, string>,
): string {
  switch (language) {
    case 'js-fetch':
      return ui.langJsFetch;
    case 'ts-fetch':
      return ui.langTsFetch;
    case 'axios':
      return ui.langAxios;
    case 'python-requests':
      return ui.langPythonRequests;
    case 'go-http':
      return ui.langGoHttp;
    case 'rust-reqwest':
      return ui.langRustReqwest;
    case 'php-curl':
      return ui.langPhpCurl;
    case 'http-raw':
      return ui.langHttpRaw;
  }
}

function getBodyKindLabel(
  kind: BodyKind,
  ui: Record<string, string>,
): string {
  switch (kind) {
    case 'none':
      return ui.bodyKindNone;
    case 'json':
      return ui.bodyKindJson;
    case 'form-urlencoded':
      return ui.bodyKindForm;
    case 'multipart':
      return ui.bodyKindMultipart;
    case 'raw':
      return ui.bodyKindRaw;
  }
}

function getErrorMessage(
  code: ParseErrorCode,
  detail: string | undefined,
  ui: Record<string, string>,
  lang: AppProps['lang'],
): string {
  switch (code) {
    case 'empty-input':
      return ui.errorEmptyInput;
    case 'input-too-long':
      return fillTemplate(ui.errorInputTooLong, {
        max: formatNumber(lang, MAX_INPUT_LENGTH),
      });
    case 'unterminated-quote':
      return fillTemplate(ui.errorUnterminatedQuote, {
        detail: detail ?? '',
      });
    case 'missing-url':
      return ui.errorMissingUrl;
    case 'not-curl-command':
      return fillTemplate(ui.errorNotCurlCommand, {
        detail: detail ?? '',
      });
  }
}

function getWarningMessage(
  warning: CurlWarning,
  ui: Record<string, string>,
): string {
  switch (warning.code) {
    case 'unknown-flag':
      return fillTemplate(ui.warnUnknownFlag, { detail: warning.detail });
    case 'secret-header':
      return fillTemplate(ui.warnSecretHeader, { detail: warning.detail });
    case 'insecure-tls':
      return fillTemplate(ui.warnInsecureTls, { detail: warning.detail });
    case 'missing-flag-value':
      return fillTemplate(ui.warnMissingFlagValue, { detail: warning.detail });
    case 'ignored-url-arg':
      return fillTemplate(ui.warnIgnoredUrlArg, { detail: warning.detail });
    case 'multiple-bodies':
      return fillTemplate(ui.warnMultipleBodies, { detail: warning.detail });
    case 'invalid-url':
      return fillTemplate(ui.warnInvalidUrl, { detail: warning.detail });
    case 'raw-body-with-get':
      return fillTemplate(ui.warnRawBodyWithGet, { detail: warning.detail });
    case 'head-method':
      return fillTemplate(ui.warnHeadMethod, { detail: warning.detail });
  }
}

function getActiveFlags(
  req: ParsedCurlRequest,
  ui: Record<string, string>,
): string[] {
  const flags: string[] = [];
  if (req.followRedirects) flags.push(ui.flagFollowRedirects);
  if (req.insecure) flags.push(ui.flagInsecure);
  if (req.compressed) flags.push(ui.flagCompressed);
  if (req.getFlag) flags.push(ui.flagGet);
  if (req.headOnly) flags.push(ui.flagHead);
  if (req.silent) flags.push(ui.flagSilent);
  if (req.verbose) flags.push(ui.flagVerbose);
  if (req.includeHeaders) flags.push(ui.flagInclude);
  return flags;
}

function getMethodBadgeStyle(method: string): {
  background: string;
  color: string;
  border: string;
} {
  switch (method.toUpperCase()) {
    case 'GET':
    case 'HEAD':
      return {
        background: 'rgba(21, 128, 61, 0.14)',
        color: '#166534',
        border: '1px solid rgba(21, 128, 61, 0.35)',
      };
    case 'POST':
      return {
        background: 'rgba(37, 99, 235, 0.14)',
        color: '#1e40af',
        border: '1px solid rgba(37, 99, 235, 0.35)',
      };
    case 'PUT':
    case 'PATCH':
      return {
        background: 'rgba(180, 83, 9, 0.14)',
        color: '#92400e',
        border: '1px solid rgba(180, 83, 9, 0.35)',
      };
    case 'DELETE':
      return {
        background: 'rgba(185, 28, 28, 0.14)',
        color: '#991b1b',
        border: '1px solid rgba(185, 28, 28, 0.35)',
      };
    default:
      return {
        background: 'rgba(71, 85, 105, 0.14)',
        color: 'inherit',
        border: '1px solid rgba(71, 85, 105, 0.35)',
      };
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [rawInput, setRawInput] = useState<string>(CURL_PRESETS[0].command);
  const [activePreset, setActivePreset] = useState<PresetId | null>(
    CURL_PRESETS[0].id,
  );
  const [language, setLanguage] = useState<OutputLanguage>('js-fetch');
  const [options, setOptions] = useState<CodeGenOptions>(
    DEFAULT_CODE_GEN_OPTIONS,
  );

  const parseResult = useMemo(
    () => parseCurlCommand(rawInput, { warnSecrets: options.warnSecrets }),
    [rawInput, options.warnSecrets],
  );

  const generatedCode = useMemo(() => {
    if (!parseResult.ok) return '';
    return generateCode(parseResult.request, language, options);
  }, [parseResult, language, options]);

  const codeLineCount = useMemo(
    () => (generatedCode ? generatedCode.split('\n').length : 0),
    [generatedCode],
  );

  const bodyPreview = useMemo(() => {
    if (!parseResult.ok) return '';
    const req = parseResult.request;
    if (req.bodyKind === 'json' && req.hasValidJson) {
      return JSON.stringify(req.jsonBody, null, options.prettyJson ? 2 : 0);
    }
    if (req.rawBody !== null) return req.rawBody;
    return '';
  }, [parseResult, options.prettyJson]);

  const downloadName = fillTemplate(ui.downloadFilename, {
    ext: LANGUAGE_FILE_EXTENSIONS[language],
  });

  const handleLoadPreset = (presetId: PresetId) => {
    const found = CURL_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setRawInput(found.command);
    setActivePreset(presetId);
  };

  const toggleOption = (key: keyof CodeGenOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activeFlags = parseResult.ok
    ? getActiveFlags(parseResult.request, ui)
    : [];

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
        <IconInfoCircle
          size={20}
          aria-hidden
          style={{ flexShrink: 0, marginTop: '0.1rem' }}
        />
        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyBanner}
        </p>
      </div>

      <div className="split">
        <div className="stack" style={{ minWidth: 0 }}>
          <div
            className="row"
            style={{
              gap: '0.5rem',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
            }}
          >
            <h2
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                margin: 0,
              }}
            >
              <IconTerminal2 size={20} aria-hidden />
              {ui.inputHeading}
            </h2>
            <span className="meta" dir="ltr">
              {fillTemplate(ui.charCountLabel, {
                count: formatNumber(lang, rawInput.length),
                max: formatNumber(lang, MAX_INPUT_LENGTH),
              })}
            </span>
          </div>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta" id="curl-presets-label">
              {ui.presetsLabel}
            </span>
            <div
              role="group"
              aria-labelledby="curl-presets-label"
              className="actions"
              style={{ flexWrap: 'wrap', gap: '0.4rem' }}
            >
              {CURL_PRESETS.map((preset) => {
                const isSelected = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={isSelected ? 'btn primary' : 'btn'}
                    aria-pressed={isSelected}
                    onClick={() => handleLoadPreset(preset.id)}
                  >
                    {getPresetLabel(preset.id, ui)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
            <label htmlFor="curl-command-input">{ui.inputLabel}</label>
            <textarea
              id="curl-command-input"
              dir="ltr"
              rows={9}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder={ui.inputPlaceholder}
              value={rawInput}
              onChange={(e) => {
                setRawInput(e.target.value);
                setActivePreset(null);
              }}
              style={{ fontFamily: 'var(--font-mono, ui-monospace, monospace)' }}
            />
            <span className="meta">{ui.inputHint.replace('{max}', formatNumber(lang, MAX_INPUT_LENGTH))}</span>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn"
              onClick={() => handleLoadPreset(CURL_PRESETS[0].id)}
            >
              <IconRefresh size={18} aria-hidden />
              {ui.resetPreset}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!rawInput}
              onClick={() => {
                setRawInput('');
                setActivePreset(null);
              }}
            >
              <IconTrash size={18} aria-hidden />
              {ui.clearInput}
            </button>
          </div>

          <div className="panel stack" style={{ gap: '0.6rem' }}>
            <h3
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                margin: 0,
              }}
            >
              <IconAdjustments size={18} aria-hidden />
              {ui.optionsHeading}
            </h3>

            <div
              className="pair"
              style={{
                gap: '0.55rem 1rem',
              }}
            >
              <label
                className="row"
                style={{ gap: '0.45rem', alignItems: 'center', cursor: 'pointer' }}
              >
                <input
                  type="checkbox"
                  checked={options.asyncAwait}
                  onChange={() => toggleOption('asyncAwait')}
                />
                <span>{ui.optAsyncAwait}</span>
              </label>

              <label
                className="row"
                style={{ gap: '0.45rem', alignItems: 'center', cursor: 'pointer' }}
              >
                <input
                  type="checkbox"
                  checked={options.prettyJson}
                  onChange={() => toggleOption('prettyJson')}
                />
                <span>{ui.optPrettyJson}</span>
              </label>

              <label
                className="row"
                style={{ gap: '0.45rem', alignItems: 'center', cursor: 'pointer' }}
              >
                <input
                  type="checkbox"
                  checked={options.extractQueryParams}
                  onChange={() => toggleOption('extractQueryParams')}
                />
                <span>{ui.optExtractQuery}</span>
              </label>

              <label
                className="row"
                style={{ gap: '0.45rem', alignItems: 'center', cursor: 'pointer' }}
              >
                <input
                  type="checkbox"
                  checked={options.inlineAuthHelper}
                  onChange={() => toggleOption('inlineAuthHelper')}
                />
                <span>{ui.optInlineAuth}</span>
              </label>

              <label
                className="row"
                style={{ gap: '0.45rem', alignItems: 'center', cursor: 'pointer' }}
              >
                <input
                  type="checkbox"
                  checked={options.typeScriptTyping}
                  onChange={() => toggleOption('typeScriptTyping')}
                />
                <span>{ui.optTsTyping}</span>
              </label>

              <label
                className="row"
                style={{ gap: '0.45rem', alignItems: 'center', cursor: 'pointer' }}
              >
                <input
                  type="checkbox"
                  checked={options.warnSecrets}
                  onChange={() => toggleOption('warnSecrets')}
                />
                <span>{ui.optWarnSecrets}</span>
              </label>
            </div>
          </div>
        </div>

        <div className="panel stack" style={{ minWidth: 0 }}>
          <div
            className="row"
            style={{
              flexWrap: 'wrap',
              gap: '0.5rem',
              justifyContent: 'space-between',
            }}
          >
            <h2
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                margin: 0,
              }}
            >
              <IconCode size={20} aria-hidden />
              {ui.outputHeading}
            </h2>
            {parseResult.ok && (
              <span className="meta">
                {fillTemplate(ui.linesCountLabel, {
                  count: formatNumber(lang, codeLineCount),
                })}
              </span>
            )}
          </div>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta" id="curl-language-label">
              {ui.languageLabel}
            </span>
            <div
              role="tablist"
              aria-labelledby="curl-language-label"
              className="actions"
              style={{ flexWrap: 'wrap', gap: '0.4rem' }}
            >
              {OUTPUT_LANGUAGES.map((item) => {
                const active = language === item;
                return (
                  <button
                    key={item}
                    type="button"
                    role="tab"
                    id={`curl-lang-tab-${item}`}
                    aria-selected={active}
                    aria-controls="curl-output-panel"
                    className={active ? 'btn primary' : 'btn'}
                    onClick={() => setLanguage(item)}
                  >
                    {getLanguageLabel(item, ui)}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            id="curl-output-panel"
            role="tabpanel"
            aria-labelledby={`curl-lang-tab-${language}`}
            aria-live="polite"
            className="stack"
            style={{ minWidth: 0 }}
          >
            {!parseResult.ok ? (
              <div
                role="alert"
                className="panel row"
                style={{
                  gap: '0.5rem',
                  alignItems: 'flex-start',
                  borderInlineStart: '4px solid #b91c1c',
                }}
              >
                <IconAlertTriangle
                  size={18}
                  aria-hidden
                  style={{ flexShrink: 0, marginTop: '0.1rem' }}
                />
                <span>
                  {getErrorMessage(
                    parseResult.error,
                    parseResult.detail,
                    ui,
                    lang,
                  )}
                </span>
              </div>
            ) : (
              <>
                <pre
                  className="output"
                  dir="ltr"
                  style={{
                    margin: 0,
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                    wordBreak: 'break-word',
                    maxHeight: '30rem',
                    overflowY: 'auto',
                  }}
                >
                  <code dir="ltr">{generatedCode}</code>
                </pre>

                <div
                  className="actions"
                  style={{ flexWrap: 'wrap', gap: '0.5rem' }}
                >
                  <Copy text={generatedCode} common={common} />
                  <Download
                    common={common}
                    text={generatedCode}
                    name={downloadName}
                    type={LANGUAGE_MIME_TYPES[language]}
                  />
                </div>

                {parseResult.request.warnings.length > 0 && (
                  <div
                    role="alert"
                    className="panel stack"
                    style={{
                      gap: '0.4rem',
                      borderInlineStart: '4px solid #b45309',
                    }}
                  >
                    <strong
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                      }}
                    >
                      <IconAlertTriangle size={18} aria-hidden />
                      {fillTemplate(ui.warningsHeading, {
                        count: formatNumber(
                          lang,
                          parseResult.request.warnings.length,
                        ),
                      })}
                    </strong>
                    <ul
                      style={{
                        margin: 0,
                        paddingInlineStart: '1.25rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.25rem',
                      }}
                    >
                      {parseResult.request.warnings.map((w, idx) => (
                        <li key={`${w.code}-${idx}`} className="meta">
                          {getWarningMessage(w, ui)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {parseResult.ok && (
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div
            className="row"
            style={{
              flexWrap: 'wrap',
              gap: '0.6rem',
              alignItems: 'center',
            }}
          >
            <h2 style={{ margin: 0 }}>{ui.summaryHeading}</h2>
            <span
              dir="ltr"
              style={{
                ...getMethodBadgeStyle(parseResult.request.method),
                padding: '0.18rem 0.6rem',
                borderRadius: '999px',
                fontWeight: 700,
                fontSize: '0.82rem',
                letterSpacing: '0.03em',
              }}
            >
              {parseResult.request.method}
            </span>
          </div>

          <div className="pair" style={{ gap: '0.75rem' }}>
            <div className="stat" style={{ minWidth: 0 }}>
              <span className="meta">{ui.hostLabel}</span>
              <strong
                dir="ltr"
                style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}
              >
                {parseResult.request.host || parseResult.request.url}
              </strong>
            </div>
            <div className="stat" style={{ minWidth: 0 }}>
              <span className="meta">{ui.pathLabel}</span>
              <strong
                dir="ltr"
                style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}
              >
                {parseResult.request.path}
              </strong>
            </div>
            <div className="stat" style={{ minWidth: 0 }}>
              <span className="meta">{ui.bodyTypeLabel}</span>
              <strong>
                {getBodyKindLabel(parseResult.request.bodyKind, ui)}
              </strong>
            </div>
            <div className="stat" style={{ minWidth: 0 }}>
              <span className="meta">{ui.authLabel}</span>
              <strong>
                {parseResult.request.auth?.type === 'bearer'
                  ? ui.authBearer
                  : parseResult.request.auth?.type === 'basic'
                    ? fillTemplate(ui.authBasic, {
                        user: parseResult.request.auth.username,
                      })
                    : ui.authNone}
              </strong>
            </div>
          </div>

          {activeFlags.length > 0 && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.flagsLabel}</span>
              <div
                className="actions"
                style={{ flexWrap: 'wrap', gap: '0.4rem' }}
              >
                {activeFlags.map((label) => (
                  <span
                    key={label}
                    className="meta"
                    style={{
                      padding: '0.15rem 0.5rem',
                      borderRadius: '0.4rem',
                      border: '1px solid var(--border, rgba(128, 128, 128, 0.35))',
                    }}
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="split" style={{ gap: '1rem' }}>
            <div className="stack" style={{ minWidth: 0 }}>
              <h3 style={{ margin: 0 }}>
                {fillTemplate(ui.queryParamsHeading, {
                  count: formatNumber(
                    lang,
                    parseResult.request.queryParams.length,
                  ),
                })}
              </h3>
              {parseResult.request.queryParams.length === 0 ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.emptyTable}
                </p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.tableKey}</th>
                        <th>{ui.tableValue}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parseResult.request.queryParams.map((p, idx) => (
                        <tr key={`${p.key}-${idx}`}>
                          <td dir="ltr">{p.key}</td>
                          <td dir="ltr" style={{ wordBreak: 'break-word' }}>
                            {p.value}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="stack" style={{ minWidth: 0 }}>
              <h3 style={{ margin: 0 }}>
                {fillTemplate(ui.headersHeading, {
                  count: formatNumber(lang, parseResult.request.headers.length),
                })}
              </h3>
              {parseResult.request.headers.length === 0 ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.emptyTable}
                </p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.tableKey}</th>
                        <th>{ui.tableValue}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parseResult.request.headers.map((h, idx) => (
                        <tr key={`${h.key}-${idx}`}>
                          <td dir="ltr">{h.key}</td>
                          <td dir="ltr" style={{ wordBreak: 'break-word' }}>
                            {h.value}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {parseResult.request.cookies.length > 0 && (
            <div className="stack" style={{ minWidth: 0 }}>
              <h3 style={{ margin: 0 }}>
                {fillTemplate(ui.cookiesHeading, {
                  count: formatNumber(lang, parseResult.request.cookies.length),
                })}
              </h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.tableKey}</th>
                      <th>{ui.tableValue}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parseResult.request.cookies.map((c, idx) => (
                      <tr key={`${c.key}-${idx}`}>
                        <td dir="ltr">{c.key}</td>
                        <td dir="ltr" style={{ wordBreak: 'break-word' }}>
                          {c.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {parseResult.request.bodyKind === 'multipart' && (
            <div className="stack" style={{ minWidth: 0 }}>
              <h3 style={{ margin: 0 }}>
                {fillTemplate(ui.multipartFieldsHeading, {
                  count: formatNumber(
                    lang,
                    parseResult.request.multipartFields.length,
                  ),
                })}
              </h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.tableKey}</th>
                      <th>{ui.tableType}</th>
                      <th>{ui.tableValue}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parseResult.request.multipartFields.map((f, idx) => (
                      <tr key={`${f.name}-${idx}`}>
                        <td dir="ltr">{f.name}</td>
                        <td>{f.isFile ? ui.fieldTypeFile : ui.fieldTypeText}</td>
                        <td dir="ltr" style={{ wordBreak: 'break-word' }}>
                          {f.value}
                          {f.contentType ? ` (${f.contentType})` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {bodyPreview && (
            <div className="stack" style={{ minWidth: 0 }}>
              <h3 style={{ margin: 0 }}>{ui.bodyPreviewHeading}</h3>
              <pre
                className="output"
                dir="ltr"
                style={{
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                  wordBreak: 'break-word',
                  maxHeight: '16rem',
                  overflowY: 'auto',
                }}
              >
                <code dir="ltr">{bodyPreview}</code>
              </pre>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
