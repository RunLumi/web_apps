import { useId, useMemo, useState } from 'react';
import { IconDownload } from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_SAMPLE,
  PLATFORMS,
  STATUS_CODES,
  generateRedirects,
  type GenerateError,
  type IssueKind,
  type Platform,
  type StatusCode,
} from './redirects';

function getPlatformLabel(ui: Record<string, string>, platform: Platform): string {
  switch (platform) {
    case 'cloudflare':
      return ui.platformCloudflare;
    case 'netlify':
      return ui.platformNetlify;
    case 'htaccess':
      return ui.platformHtaccess;
    case 'nginx':
      return ui.platformNginx;
  }
}

function getStatusLabel(ui: Record<string, string>, status: StatusCode): string {
  switch (status) {
    case 301:
      return ui.status301;
    case 302:
      return ui.status302;
    case 307:
      return ui.status307;
    case 308:
      return ui.status308;
    case 410:
      return ui.status410;
  }
}

function getErrorMessage(ui: Record<string, string>, error: GenerateError): string {
  switch (error) {
    case 'input-limit':
      return ui.errorInputLimit;
    case 'too-many-rules':
      return ui.errorTooManyRules;
    case 'invalid-status':
      return ui.errorInvalidStatus;
    case 'newline-injection':
      return ui.errorNewlineInjection;
  }
}

function getIssueLabel(ui: Record<string, string>, kind: IssueKind): string {
  switch (kind) {
    case 'loop':
      return ui.issueLoop;
    case 'chain':
      return ui.issueChain;
    case 'duplicate':
      return ui.issueDuplicate;
    case 'unsafe-protocol':
      return ui.issueUnsafeProtocol;
    case 'invalid-line':
      return ui.issueInvalidLine;
    case 'invalid-source':
      return ui.issueInvalidSource;
    case 'invalid-destination':
      return ui.issueInvalidDestination;
    case 'invalid-status':
      return ui.issueInvalidStatus;
    case 'newline-injection':
      return ui.issueNewlineInjection;
  }
}

function downloadTextFile(text: string, name: string, mimeType: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: `${mimeType};charset=utf-8` }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState(DEFAULT_SAMPLE);
  const [platform, setPlatform] = useState<Platform>('cloudflare');
  const [defaultStatus, setDefaultStatus] = useState<StatusCode>(301);
  const [netlifyForce, setNetlifyForce] = useState(false);
  const [forceHttps, setForceHttps] = useState(false);
  const [preserveQuery, setPreserveQuery] = useState(true);
  const [wildcardTrailingSlash, setWildcardTrailingSlash] = useState(false);

  const hintId = useId();
  const problemId = useId();

  const response = useMemo(
    () =>
      generateRedirects(source, {
        platform,
        defaultStatus,
        netlifyForce,
        forceHttps,
        preserveQuery,
        wildcardTrailingSlash,
      }),
    [source, platform, defaultStatus, netlifyForce, forceHttps, preserveQuery, wildcardTrailingSlash],
  );

  const data = response.ok ? response.data : null;
  const outputText = data?.output ?? '';
  const hasInput = source.trim().length > 0;
  const hasErrors = !response.ok || response.data.errorCount > 0;

  return (
    <div className="split">
      <div className="stack">
        <div className="stack">
          <span className="meta">{ui.platformLabel}</span>
          <div className="actions" role="tablist" aria-label={ui.platformLabel}>
            {PLATFORMS.map((item) => {
              const active = platform === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={active ? 'btn primary' : 'btn'}
                  onClick={() => setPlatform(item)}
                >
                  {getPlatformLabel(ui, item)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="row">
          <h2>{ui.inputHeading}</h2>
          <button
            type="button"
            className="btn"
            onClick={() => setSource(source ? '' : DEFAULT_SAMPLE)}
          >
            {source ? ui.clear : ui.loadExample}
          </button>
        </div>

        <textarea
          aria-label={ui.inputHeading}
          aria-invalid={hasErrors}
          aria-describedby={hasErrors ? `${hintId} ${problemId}` : hintId}
          spellCheck={false}
          rows={9}
          dir="ltr"
          placeholder={ui.inputPlaceholder}
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />
        <p id={hintId} className="meta">
          {ui.inputHint}
        </p>

        <div className="pair">
          <label>
            {ui.statusLabel}
            <select
              value={defaultStatus}
              onChange={(e) => setDefaultStatus(Number(e.target.value) as StatusCode)}
            >
              {STATUS_CODES.map((code) => (
                <option key={code} value={code}>
                  {getStatusLabel(ui, code)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="stack">
          <label className="check">
            <input
              type="checkbox"
              checked={wildcardTrailingSlash}
              onChange={(e) => setWildcardTrailingSlash(e.target.checked)}
            />
            {ui.optionTrailingSlash}
          </label>

          {(platform === 'htaccess' || platform === 'nginx') && (
            <label className="check">
              <input
                type="checkbox"
                checked={preserveQuery}
                onChange={(e) => setPreserveQuery(e.target.checked)}
              />
              {platform === 'htaccess' ? ui.optionPreserveQueryApache : ui.optionPreserveQueryNginx}
            </label>
          )}

          {platform === 'htaccess' && (
            <label className="check">
              <input
                type="checkbox"
                checked={forceHttps}
                onChange={(e) => setForceHttps(e.target.checked)}
              />
              {ui.optionForceHttps}
            </label>
          )}

          {platform === 'netlify' && (
            <label className="check">
              <input
                type="checkbox"
                checked={netlifyForce}
                onChange={(e) => setNetlifyForce(e.target.checked)}
              />
              {ui.optionNetlifyForce}
            </label>
          )}
        </div>
      </div>

      <div className="panel stack">
        <div className="row">
          <h2>{ui.outputHeading}</h2>
          {data && (
            <code className="output" dir="ltr">
              {data.fileName}
            </code>
          )}
        </div>

        {!response.ok ? (
          <p id={problemId} role="alert">
            {getErrorMessage(ui, response.error)}
          </p>
        ) : data && (hasInput || outputText) ? (
          <>
            <div className="pair">
              <div className="stat">
                <span className="meta">{ui.statRules}</span>
                <strong>{formatNumber(lang, data.ruleCount)}</strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statIssues}</span>
                <strong>{formatNumber(lang, data.errorCount + data.warningCount)}</strong>
              </div>
            </div>

            {data.issues.length > 0 ? (
              <div id={problemId} className="stack" role="alert">
                <h3>{ui.issuesHeading}</h3>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colLine}</th>
                        <th>{ui.colType}</th>
                        <th>{ui.colDetails}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.issues.map((issue, idx) => {
                        const detail =
                          issue.path && issue.path.length > 0
                            ? issue.path.join(' → ')
                            : issue.source && issue.destination
                              ? `${issue.source} → ${issue.destination}`
                              : issue.source || issue.destination || issue.detail || '';
                        return (
                          <tr key={`${issue.kind}-${issue.line}-${idx}`}>
                            <td>{formatNumber(lang, issue.line)}</td>
                            <td>{getIssueLabel(ui, issue.kind)}</td>
                            <td dir="ltr">{detail}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <p className="meta" aria-live="polite">
                {ui.noIssues}
              </p>
            )}

            <pre className="output" dir="ltr">
              {outputText}
            </pre>

            {platform === 'cloudflare' &&
              data.activeRules.some((rule) => rule.status === 410) && (
                <p className="meta">{ui.cloudflare410Note}</p>
              )}

            <div className="actions">
              <Copy common={common} text={outputText} />
              <button
                type="button"
                className="btn primary"
                disabled={!outputText}
                onClick={() => downloadTextFile(outputText, data.fileName, data.mimeType)}
              >
                <IconDownload size={18} aria-hidden />
                {common.download} {data.fileName}
              </button>
            </div>
          </>
        ) : (
          <p>{ui.emptyPrompt}</p>
        )}
      </div>
    </div>
  );
}
