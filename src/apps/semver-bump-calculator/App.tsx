import { useMemo, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_COMMITS,
  DEFAULT_VERSION,
  PRESETS,
  calculateSemVerBump,
  invalidField,
  type BumpType,
  type PrereleaseChannel,
  type PresetId,
} from './semver';

function bumpLabel(bump: BumpType, ui: Record<string, string>): string {
  switch (bump) {
    case 'major':
      return ui.bumpMajor;
    case 'minor':
      return ui.bumpMinor;
    case 'patch':
      return ui.bumpPatch;
    default:
      return ui.bumpNone;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [version, setVersion] = useState(DEFAULT_VERSION);
  const [commits, setCommits] = useState(DEFAULT_COMMITS);
  const [initialDevMode, setInitialDevMode] = useState(true);
  const [prerelease, setPrerelease] = useState<PrereleaseChannel>('');
  const [includeVPrefix, setIncludeVPrefix] = useState(false);
  const [perfAsPatch, setPerfAsPatch] = useState(true);

  const result = useMemo(
    () =>
      calculateSemVerBump(version, commits, {
        initialDevMode,
        prerelease,
        includeVPrefix,
        perfAsPatch,
      }),
    [version, commits, initialDevMode, prerelease, includeVPrefix, perfAsPatch],
  );

  const applyPreset = (id: PresetId) => {
    const preset = PRESETS[id];
    setVersion(preset.version);
    setCommits(preset.commits);
    setInitialDevMode(preset.initialDevMode);
    setPrerelease(preset.prerelease);
    setIncludeVPrefix(preset.includeVPrefix);
  };

  const errorMessage = !result.ok
    ? result.error === 'empty-version'
      ? ui.errorEmptyVersion
      : result.error === 'version-too-long'
        ? ui.errorVersionTooLong
        : result.error === 'commits-too-long'
          ? ui.errorCommitsTooLong
          : result.error === 'too-many-lines'
            ? ui.errorTooManyLines
            : ui.errorInvalidVersion
    : '';

  const badField = result.ok ? null : invalidField(result.error);

  const showClear = version.length > 0 || commits.length > 0;

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.inputHeading}</h2>
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (showClear) {
                setVersion('');
                setCommits('');
              } else {
                applyPreset('minor');
              }
            }}
          >
            {showClear ? ui.clear : ui.loadExample}
          </button>
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={() => applyPreset('patch')}>
            {ui.presetPatch}
          </button>
          <button type="button" className="btn" onClick={() => applyPreset('minor')}>
            {ui.presetMinor}
          </button>
          <button type="button" className="btn" onClick={() => applyPreset('major')}>
            {ui.presetMajor}
          </button>
          <button type="button" className="btn" onClick={() => applyPreset('pre1')}>
            {ui.presetPre1}
          </button>
        </div>

        <div className="pair">
          <label>
            {ui.currentVersionLabel}
            <input
              type="text"
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={badField === 'version'}
              placeholder={ui.currentVersionPlaceholder}
              value={version}
              onChange={(e) => setVersion(e.target.value)}
            />
          </label>

          <label>
            {ui.prereleaseLabel}
            <select
              value={prerelease}
              onChange={(e) => setPrerelease(e.target.value as PrereleaseChannel)}
            >
              <option value="">{ui.prereleaseNone}</option>
              <option value="alpha">{ui.prereleaseAlpha}</option>
              <option value="beta">{ui.prereleaseBeta}</option>
              <option value="rc">{ui.prereleaseRc}</option>
            </select>
          </label>
        </div>

        <label>
          {ui.commitsLabel}
          <textarea
            aria-label={ui.commitsLabel}
            dir="ltr"
            rows={8}
            spellCheck={false}
            aria-invalid={badField === 'commits'}
            placeholder={ui.commitsPlaceholder}
            value={commits}
            onChange={(e) => setCommits(e.target.value)}
          />
        </label>

        <div className="stack">
          <label className="row">
            <span>{ui.initialDevToggle}</span>
            <input
              type="checkbox"
              checked={initialDevMode}
              onChange={(e) => setInitialDevMode(e.target.checked)}
            />
          </label>
          <label className="row">
            <span>{ui.includeVPrefixToggle}</span>
            <input
              type="checkbox"
              checked={includeVPrefix}
              onChange={(e) => setIncludeVPrefix(e.target.checked)}
            />
          </label>
          <label className="row">
            <span>{ui.perfAsPatchToggle}</span>
            <input
              type="checkbox"
              checked={perfAsPatch}
              onChange={(e) => setPerfAsPatch(e.target.checked)}
            />
          </label>
        </div>
      </div>

      <div className="panel stack" aria-live="polite">
        <h2>{ui.outputHeading}</h2>

        {!result.ok ? (
          <p role="alert">{errorMessage}</p>
        ) : (
          <>
            <div className="pair">
              <div className="stat">
                <span>{ui.nextVersionLabel}</span>
                <strong dir="ltr">{result.nextFormatted}</strong>
              </div>
              <div className="stat">
                <span>{ui.bumpTypeLabel}</span>
                <strong>{bumpLabel(result.effectiveBump, ui)}</strong>
              </div>
            </div>

            <p className="meta" dir="ltr">
              {result.currentFormatted} → {result.nextFormatted} · {ui.recognizedUnit}:{' '}
              {formatNumber(lang, result.recognizedCount)} · {ui.breakingUnit}:{' '}
              {formatNumber(lang, result.breakingCount)}
              {result.unrecognizedCount > 0
                ? ` · ${ui.unrecognizedUnit}: ${formatNumber(lang, result.unrecognizedCount)}`
                : ''}
            </p>

            {result.initialDevApplied && (
              <p className="meta" role="status">
                {ui.initialDevNotice}
              </p>
            )}

            {result.unrecognizedCount > 0 && (
              <p className="meta" role="alert">
                {ui.unrecognizedWarning}
              </p>
            )}

            {result.commits.length === 0 ? (
              <p className="meta">{ui.emptyCommitsNotice}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colType}</th>
                      <th>{ui.colScope}</th>
                      <th>{ui.colBump}</th>
                      <th>{ui.colBreaking}</th>
                      <th>{ui.colSummary}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.commits.map((commit, idx) => (
                      <tr key={`${commit.lineNumber}-${idx}`}>
                        <td dir="ltr">
                          {commit.recognized ? commit.type : ui.statusUnrecognized}
                        </td>
                        <td dir="ltr">{commit.scope || ui.emptyCell}</td>
                        <td>{bumpLabel(commit.bump, ui)}</td>
                        <td>{commit.breaking ? ui.yes : ui.no}</td>
                        <td dir="ltr">{commit.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {result.changelog ? (
              <div className="stack">
                <div className="row">
                  <h3>{ui.changelogHeading}</h3>
                  <Copy common={common} text={result.changelog}>
                    {ui.copyChangelog}
                  </Copy>
                </div>
                <pre className="output" dir="ltr">
                  {result.changelog}
                </pre>
              </div>
            ) : (
              <p className="meta">{ui.noBumpNotice}</p>
            )}

            {result.gitTagCommand && (
              <div className="stack">
                <div className="row">
                  <h3>{ui.gitTagHeading}</h3>
                  <Copy common={common} text={result.gitTagCommand}>
                    {ui.copyGitTag}
                  </Copy>
                </div>
                <code className="output" dir="ltr">
                  {result.gitTagCommand}
                </code>
              </div>
            )}
          </>
        )}

        <p className="meta">{ui.privacyNote}</p>
      </div>
    </div>
  );
}
