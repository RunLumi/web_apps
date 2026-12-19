import { useMemo, useState, type ReactNode } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  ALLOWED_FLAGS,
  COMMON_PRESETS,
  runRegex,
  sanitizeFlags,
  type RegexFlag,
  type RegexMatch,
  type RegexPreset,
} from './regex';

const DEFAULT_PATTERN = '(\\d{4})-(\\d{2})-(\\d{2})';
const DEFAULT_FLAGS = 'g';
const DEFAULT_TEXT = 'Launch: 2026-12-19, Review: 2027-01-15';

const CHEATSHEET_TOKENS: readonly { token: string; key: string }[] = [
  { token: '.', key: 'cheat_dot' },
  { token: '\\d / \\w / \\s', key: 'cheat_classes' },
  { token: '^ / $ / \\b', key: 'cheat_anchors' },
  { token: '* / + / ?', key: 'cheat_quantifiers' },
  { token: '{n,m}', key: 'cheat_braces' },
  { token: '[abc] / [^abc]', key: 'cheat_sets' },
  { token: '(abc) / (?:abc)', key: 'cheat_groups' },
  { token: '(?<name>abc)', key: 'cheat_named' },
  { token: 'a|b', key: 'cheat_alternation' },
  { token: '(?=...) / (?!...)', key: 'cheat_lookahead' },
];

function buildHighlightedNodes(
  text: string,
  matches: RegexMatch[],
  emptyMarker: string,
): ReactNode[] {
  const nodes: ReactNode[] = [];
  let cursor = 0;

  matches.forEach((entry, idx) => {
    const start = Math.max(entry.index, cursor);
    if (start > cursor) {
      nodes.push(text.slice(cursor, start));
    }
    if (entry.end > start) {
      nodes.push(<mark key={idx}>{text.slice(start, entry.end)}</mark>);
      cursor = entry.end;
    } else {
      nodes.push(<mark key={idx}>{emptyMarker}</mark>);
      cursor = start;
    }
  });

  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }
  return nodes;
}

function formatGroupSummary(match: RegexMatch, noGroupsLabel: string): string {
  const parts: string[] = [];
  match.groups.forEach((value, index) => {
    parts.push(`$${index + 1}=${JSON.stringify(value)}`);
  });
  for (const [name, value] of Object.entries(match.namedGroups)) {
    parts.push(`${name}=${JSON.stringify(value)}`);
  }
  return parts.length > 0 ? parts.join(', ') : noGroupsLabel;
}

export default function App({ lang, ui, common }: AppProps) {
  const [pattern, setPattern] = useState(DEFAULT_PATTERN);
  const [flags, setFlags] = useState(DEFAULT_FLAGS);
  const [text, setText] = useState(DEFAULT_TEXT);
  const [replacement, setReplacement] = useState('');

  const hasReplacement = replacement.length > 0;

  const result = useMemo(() => {
    if (!pattern) return null;
    return runRegex(pattern, flags, text, hasReplacement ? replacement : undefined);
  }, [pattern, flags, text, replacement, hasReplacement]);

  const toggleFlag = (flag: RegexFlag) => {
    const next = flags.includes(flag) ? flags.replaceAll(flag, '') : flags + flag;
    setFlags(sanitizeFlags(next));
  };

  const applyPreset = (preset: RegexPreset) => {
    setPattern(preset.pattern);
    setFlags(preset.flags);
    setText(preset.sampleText);
  };

  const handleReset = () => {
    setPattern(DEFAULT_PATTERN);
    setFlags(DEFAULT_FLAGS);
    setText(DEFAULT_TEXT);
    setReplacement('');
  };

  const highlightedNodes = useMemo(() => {
    if (!result || result.error || !text) return null;
    return buildHighlightedNodes(text, result.matches, ui.zeroLengthMarker);
  }, [result, text, ui.zeroLengthMarker]);

  const matchesJoined = useMemo(() => {
    if (!result || result.error || result.matches.length === 0) return '';
    return result.matches.map((entry) => entry.match).join('\n');
  }, [result]);

  const copyValue =
    hasReplacement && result && !result.error ? (result.replaced ?? '') : matchesJoined;

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.patternHeading}</h2>
          <button type="button" className="btn" onClick={handleReset}>
            {common.reset}
          </button>
        </div>

        <label>
          {ui.patternLabel}
          <input
            type="text"
            dir="ltr"
            spellCheck={false}
            autoComplete="off"
            placeholder={ui.patternPlaceholder}
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
          />
        </label>

        <div className="stack">
          <span className="meta">{ui.flagsLabel}</span>
          <div className="actions">
            {ALLOWED_FLAGS.map((flag) => (
              <label key={flag} className="check">
                <input
                  type="checkbox"
                  checked={flags.includes(flag)}
                  onChange={() => toggleFlag(flag)}
                />
                <strong dir="ltr">{flag}</strong> {ui[`flag_${flag}`]}
              </label>
            ))}
          </div>
        </div>

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {COMMON_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                onClick={() => applyPreset(preset)}
              >
                {ui[`preset_${preset.id}`]}
              </button>
            ))}
          </div>
        </div>

        <label>
          {ui.textLabel}
          <textarea
            rows={7}
            spellCheck={false}
            placeholder={ui.textPlaceholder}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>

        <label>
          {ui.replacementLabel}
          <input
            type="text"
            dir="ltr"
            spellCheck={false}
            autoComplete="off"
            placeholder={ui.replacementPlaceholder}
            value={replacement}
            onChange={(e) => setReplacement(e.target.value)}
          />
        </label>
      </div>

      <div className="panel stack">
        <h2>{ui.resultsHeading}</h2>

        <div aria-live="polite">
          {!pattern ? (
            <p className="meta">{ui.emptyPatternPrompt}</p>
          ) : result?.error === 'limit' ? (
            <p role="alert">{ui.errorLimit}</p>
          ) : result?.error ? (
            <p role="alert">
              {ui.errorInvalid}: <span dir="ltr">{result.error}</span>
            </p>
          ) : result ? (
            <p className="meta">
              {formatNumber(lang, result.matches.length)}{' '}
              {result.matches.length === 1 ? ui.matchSingular : ui.matchPlural}
              {result.truncated ? ` · ${ui.truncatedNotice}` : ''}
            </p>
          ) : null}
        </div>

        {pattern && result && !result.error && (
          <>
            <div className="stack">
              <h3>{ui.highlightedHeading}</h3>
              {text ? (
                <pre
                  className="output"
                  dir="ltr"
                  style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
                >
                  {highlightedNodes}
                </pre>
              ) : (
                <p className="meta">{ui.emptyTextPrompt}</p>
              )}
            </div>

            <div className="stack">
              <h3>{ui.matchesHeading}</h3>
              {result.matches.length === 0 ? (
                <p className="meta">{ui.noMatches}</p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colIndex}</th>
                        <th>{ui.colMatch}</th>
                        <th>{ui.colRange}</th>
                        <th>{ui.colGroups}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.matches.map((entry, idx) => (
                        <tr key={`${entry.index}-${entry.end}-${idx}`}>
                          <td>{formatNumber(lang, idx + 1)}</td>
                          <td dir="ltr">{entry.match || ui.emptyMatchLabel}</td>
                          <td dir="ltr">
                            {formatNumber(lang, entry.index)}–{formatNumber(lang, entry.end)}
                          </td>
                          <td dir="ltr">{formatGroupSummary(entry, ui.noGroups)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {hasReplacement && (
              <div className="stack">
                <h3>{ui.replacedHeading}</h3>
                <pre
                  className="output"
                  dir="ltr"
                  style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
                >
                  {result.replaced ?? ''}
                </pre>
              </div>
            )}

            <div className="actions">
              <Copy common={common} text={copyValue}>
                {hasReplacement ? ui.copyReplaced : ui.copyMatches}
              </Copy>
            </div>
          </>
        )}

        <details>
          <summary>{ui.cheatsheetHeading}</summary>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colToken}</th>
                  <th>{ui.colMeaning}</th>
                </tr>
              </thead>
              <tbody>
                {CHEATSHEET_TOKENS.map((item) => (
                  <tr key={item.key}>
                    <td dir="ltr">
                      <code dir="ltr">{item.token}</code>
                    </td>
                    <td>{ui[item.key]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </div>
  );
}
