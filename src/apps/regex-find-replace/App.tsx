import { useMemo, useRef, useState } from 'react';
import { IconArrowDown, IconArrowUp, IconPlus, IconTrash } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_MAX_MATCHES,
  DEFAULT_RULE,
  DEFAULT_SAMPLE,
  ESCAPE_TOKENS,
  MAX_OUTPUT_LENGTH,
  MAX_PATTERN_LENGTH,
  MAX_RULES,
  MAX_SOURCE_LENGTH,
  PRESETS,
  createRule,
  runReplaceRules,
  type MatchMode,
  type PresetDefinition,
  type RegexFlags,
  type ReplaceRule,
} from './replacer';

type OutputTab = 'result' | 'highlight' | 'matches';

const MAX_TABLE_ROWS = 200;

const FLAG_KEYS: readonly (keyof RegexFlags)[] = ['g', 'i', 'm', 's', 'u'];

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(vars, key) ? String(vars[key]) : match,
  );
}

function getPresetLabel(ui: Record<string, string>, id: PresetDefinition['id']): string {
  switch (id) {
    case 'stripHtml':
      return ui.presetStripHtml;
    case 'collapseSpaces':
      return ui.presetCollapseSpaces;
    case 'swapNames':
      return ui.presetSwapNames;
    case 'normalizeLineEndings':
      return ui.presetNormalizeLineEndings;
    case 'removeBlankLines':
      return ui.presetRemoveBlankLines;
    case 'wrapUrls':
      return ui.presetWrapUrls;
    default:
      return id;
  }
}

function getFlagLabel(ui: Record<string, string>, flag: keyof RegexFlags): string {
  switch (flag) {
    case 'g':
      return ui.flagG;
    case 'i':
      return ui.flagI;
    case 'm':
      return ui.flagM;
    case 's':
      return ui.flagS;
    case 'u':
      return ui.flagU;
    default:
      return flag;
  }
}

function getEscapeHint(ui: Record<string, string>, token: string): string {
  switch (token) {
    case '\\n':
      return ui.escapeNewlineHint;
    case '\\t':
      return ui.escapeTabHint;
    case '\\r':
      return ui.escapeCrHint;
    case '\\\\':
      return ui.escapeBackslashHint;
    case '$&':
      return ui.escapeFullMatchHint;
    case '$1':
      return ui.escapeGroup1Hint;
    case '$2':
      return ui.escapeGroup2Hint;
    case '$<name>':
      return ui.escapeNamedGroupHint;
    default:
      return token;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState(DEFAULT_SAMPLE);
  const [rules, setRules] = useState<ReplaceRule[]>([
    { ...DEFAULT_RULE, flags: { ...DEFAULT_RULE.flags } },
  ]);
  const [activeTab, setActiveTab] = useState<OutputTab>('result');
  const nextIdRef = useRef(2);

  const result = useMemo(() => runReplaceRules(source, rules, DEFAULT_MAX_MATCHES), [source, rules]);

  const updateRule = (id: string, updater: (rule: ReplaceRule) => ReplaceRule) => {
    setRules((prev) => prev.map((rule) => (rule.id === id ? updater(rule) : rule)));
  };

  const addRule = () => {
    setRules((prev) => {
      if (prev.length >= MAX_RULES) return prev;
      const id = `rule-${nextIdRef.current}`;
      nextIdRef.current += 1;
      return [...prev, createRule(id)];
    });
  };

  const removeRule = (id: string) => {
    setRules((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((rule) => rule.id !== id);
    });
  };

  const moveRule = (index: number, delta: -1 | 1) => {
    setRules((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const applyPreset = (preset: PresetDefinition) => {
    setRules((prev) => {
      const firstId = prev[0]?.id ?? 'rule-1';
      return [
        {
          id: firstId,
          enabled: true,
          find: preset.find,
          replace: preset.replace,
          mode: preset.mode,
          wholeWord: preset.wholeWord,
          flags: { ...preset.flags },
          interpretEscapes: preset.interpretEscapes,
        },
      ];
    });
  };

  const toggleFlag = (id: string, flag: keyof RegexFlags) => {
    updateRule(id, (rule) => ({
      ...rule,
      flags: { ...rule.flags, [flag]: !rule.flags[flag] },
    }));
  };

  const setMode = (id: string, mode: MatchMode) => {
    updateRule(id, (rule) => ({ ...rule, mode }));
  };

  const insertToken = (id: string, token: string) => {
    updateRule(id, (rule) => ({ ...rule, replace: rule.replace + token }));
  };

  const errorMessage = (() => {
    if (result.ok) return null;
    switch (result.error) {
      case 'sourceTooLong':
        return fillTemplate(ui.errorSourceTooLong, {
          limit: formatNumber(lang, MAX_SOURCE_LENGTH),
        });
      case 'tooManyRules':
        return fillTemplate(ui.errorTooManyRules, { limit: formatNumber(lang, MAX_RULES) });
      case 'patternTooLong':
        return fillTemplate(ui.errorPatternTooLong, {
          rule: result.ruleIndex ?? 1,
          limit: formatNumber(lang, MAX_PATTERN_LENGTH),
        });
      case 'outputTooLong':
        return fillTemplate(ui.errorOutputTooLong, {
          rule: result.ruleIndex ?? 1,
          limit: formatNumber(lang, MAX_OUTPUT_LENGTH),
        });
      case 'invalidRegex':
        return fillTemplate(ui.errorInvalidRegex, {
          rule: result.ruleIndex ?? 1,
          detail: result.detail ?? '',
        });
      default:
        return ui.errorInvalidRegex;
    }
  })();

  const formattedDelta = result.ok
    ? `${result.stats.lengthDelta > 0 ? '+' : ''}${formatNumber(lang, result.stats.lengthDelta)}`
    : '0';

  const visibleMatches = result.ok ? result.matches.slice(0, MAX_TABLE_ROWS) : [];
  const hasMultipleActiveRules = result.ok && result.stats.activeRules > 1;
  const outputText = result.ok ? result.output : '';

  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <h2>{ui.sourceHeading}</h2>
          <button
            type="button"
            className="btn"
            onClick={() => setSource(source ? '' : DEFAULT_SAMPLE)}
          >
            {source ? ui.clear : ui.loadSample}
          </button>
        </div>

        <textarea
          aria-label={ui.sourceHeading}
          spellCheck={false}
          rows={7}
          placeholder={ui.sourcePlaceholder}
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />

        <div className="stack">
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions" role="group" aria-label={ui.presetsLabel}>
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                onClick={() => applyPreset(preset)}
              >
                {getPresetLabel(ui, preset.id)}
              </button>
            ))}
          </div>
        </div>

        <div className="row">
          <h2>{ui.rulesHeading}</h2>
          <button
            type="button"
            className="btn"
            onClick={addRule}
            disabled={rules.length >= MAX_RULES}
          >
            <IconPlus size={16} aria-hidden />
            {ui.addRule}
          </button>
        </div>

        {rules.length >= MAX_RULES && (
          <p className="meta">{fillTemplate(ui.ruleLimitHint, { limit: MAX_RULES })}</p>
        )}

        <div className="stack">
          {rules.map((rule, index) => {
            const ruleMatchCount = result.ok ? (result.perRuleMatches[index] ?? 0) : 0;
            const visibleTokens =
              rule.mode === 'regex' ? ESCAPE_TOKENS : ESCAPE_TOKENS.slice(0, 4);
            return (
              <div key={rule.id} className="panel stack">
                <div className="row">
                  <label className="check">
                    <input
                      type="checkbox"
                      aria-label={`${ui.enableRule} ${ui.ruleLabel} #${index + 1}`}
                      checked={rule.enabled}
                      onChange={(e) =>
                        updateRule(rule.id, (r) => ({ ...r, enabled: e.target.checked }))
                      }
                    />
                    <strong>
                      {ui.ruleLabel} #{index + 1}
                    </strong>
                    {rule.enabled && rule.find.length > 0 && result.ok && (
                      <span className="meta">
                        {' '}
                        ({fillTemplate(ui.ruleMatchesBadge, {
                          count: formatNumber(lang, ruleMatchCount),
                        })})
                      </span>
                    )}
                  </label>

                  <div className="actions">
                    <button
                      type="button"
                      className="btn"
                      aria-label={`${ui.moveUp} ${ui.ruleLabel} #${index + 1}`}
                      disabled={index === 0}
                      onClick={() => moveRule(index, -1)}
                    >
                      <IconArrowUp size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-label={`${ui.moveDown} ${ui.ruleLabel} #${index + 1}`}
                      disabled={index === rules.length - 1}
                      onClick={() => moveRule(index, 1)}
                    >
                      <IconArrowDown size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-label={`${ui.removeRule} #${index + 1}`}
                      disabled={rules.length <= 1}
                      onClick={() => removeRule(rule.id)}
                    >
                      <IconTrash size={16} aria-hidden />
                    </button>
                  </div>
                </div>

                <label>
                  {ui.findLabel}
                  <input
                    type="text"
                    dir="ltr"
                    spellCheck={false}
                    placeholder={ui.findPlaceholder}
                    value={rule.find}
                    onChange={(e) => updateRule(rule.id, (r) => ({ ...r, find: e.target.value }))}
                  />
                </label>

                <label>
                  {ui.replaceLabel}
                  <input
                    type="text"
                    dir="ltr"
                    spellCheck={false}
                    placeholder={ui.replacePlaceholder}
                    value={rule.replace}
                    onChange={(e) =>
                      updateRule(rule.id, (r) => ({ ...r, replace: e.target.value }))
                    }
                  />
                </label>

                <div className="stack">
                  <span className="meta">{ui.escapesLabel}</span>
                  <div className="actions" role="group" aria-label={ui.escapesLabel}>
                    {visibleTokens.map((token) => (
                      <button
                        key={token}
                        type="button"
                        className="btn"
                        dir="ltr"
                        title={getEscapeHint(ui, token)}
                        aria-label={`${ui.escapesLabel} ${token} (${getEscapeHint(ui, token)})`}
                        onClick={() => insertToken(rule.id, token)}
                      >
                        {token}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="stack">
                  <span className="meta">{ui.modeLabel}</span>
                  <div className="actions" role="group" aria-label={ui.modeLabel}>
                    <button
                      type="button"
                      className={rule.mode === 'plain' ? 'btn primary' : 'btn'}
                      aria-pressed={rule.mode === 'plain'}
                      onClick={() => setMode(rule.id, 'plain')}
                    >
                      {ui.modePlain}
                    </button>
                    <button
                      type="button"
                      className={rule.mode === 'regex' ? 'btn primary' : 'btn'}
                      aria-pressed={rule.mode === 'regex'}
                      onClick={() => setMode(rule.id, 'regex')}
                    >
                      {ui.modeRegex}
                    </button>
                  </div>
                </div>

                {rule.mode === 'plain' ? (
                  <div className="actions">
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={rule.wholeWord}
                        onChange={(e) =>
                          updateRule(rule.id, (r) => ({ ...r, wholeWord: e.target.checked }))
                        }
                      />
                      {ui.wholeWordLabel}
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={rule.flags.i}
                        onChange={() => toggleFlag(rule.id, 'i')}
                      />
                      {ui.flagI}
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={rule.flags.g}
                        onChange={() => toggleFlag(rule.id, 'g')}
                      />
                      {ui.flagG}
                    </label>
                  </div>
                ) : (
                  <div className="stack">
                    <span className="meta">{ui.flagsLabel}</span>
                    <div className="actions" role="group" aria-label={ui.flagsLabel}>
                      {FLAG_KEYS.map((flag) => (
                        <button
                          key={flag}
                          type="button"
                          className={rule.flags[flag] ? 'btn primary' : 'btn'}
                          aria-pressed={rule.flags[flag]}
                          title={getFlagLabel(ui, flag)}
                          onClick={() => toggleFlag(rule.id, flag)}
                        >
                          {getFlagLabel(ui, flag)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <label className="check">
                  <input
                    type="checkbox"
                    checked={rule.interpretEscapes}
                    onChange={(e) =>
                      updateRule(rule.id, (r) => ({ ...r, interpretEscapes: e.target.checked }))
                    }
                  />
                  {ui.interpretEscapesLabel}
                </label>
              </div>
            );
          })}
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.outputHeading}</h2>

        <div aria-live="polite" className="stack">
          {errorMessage && <p role="alert">{errorMessage}</p>}

          {result.ok && result.warnings.includes('matchLimitReached') && (
            <p role="alert">
              {fillTemplate(ui.warningMatchLimit, {
                limit: formatNumber(lang, DEFAULT_MAX_MATCHES),
              })}
            </p>
          )}

          {result.ok && result.warnings.includes('zeroLengthAdjusted') && (
            <p className="meta" role="status">
              {fillTemplate(ui.warningZeroLength, {
                count: formatNumber(lang, result.zeroLengthCount),
              })}
            </p>
          )}

          <div className="pair">
            <div className="stat">
              <span>{ui.statMatches}</span>
              <strong>{result.ok ? formatNumber(lang, result.stats.matchesFound) : '—'}</strong>
            </div>
            <div className="stat">
              <span>{ui.statReplacements}</span>
              <strong>{result.ok ? formatNumber(lang, result.stats.replacementsMade) : '—'}</strong>
            </div>
          </div>

          <div className="pair">
            <div className="stat">
              <span>{ui.statLinesChanged}</span>
              <strong>{result.ok ? formatNumber(lang, result.stats.linesChanged) : '—'}</strong>
            </div>
            <div className="stat">
              <span>{ui.statLengthDelta}</span>
              <strong dir="ltr">{result.ok ? formattedDelta : '—'}</strong>
            </div>
          </div>
        </div>

        <div className="actions" role="tablist" aria-label={ui.outputHeading}>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'result'}
            className={activeTab === 'result' ? 'btn primary' : 'btn'}
            onClick={() => setActiveTab('result')}
          >
            {ui.tabResult}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'highlight'}
            className={activeTab === 'highlight' ? 'btn primary' : 'btn'}
            onClick={() => setActiveTab('highlight')}
          >
            {ui.tabHighlight}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'matches'}
            className={activeTab === 'matches' ? 'btn primary' : 'btn'}
            onClick={() => setActiveTab('matches')}
          >
            {ui.tabMatches}
          </button>
        </div>

        {!result.ok ? (
          <p className="meta">{ui.emptyOutputHint}</p>
        ) : activeTab === 'result' ? (
          <pre className="output" dir="ltr">
            {result.output}
          </pre>
        ) : activeTab === 'highlight' ? (
          <div className="stack">
            {hasMultipleActiveRules && result.highlightRuleIndex !== null && (
              <p className="meta">
                {fillTemplate(ui.highlightNoteFirstRule, { rule: result.highlightRuleIndex })}
              </p>
            )}
            <pre className="output" dir="ltr">
              {result.segments.length === 0
                ? ''
                : result.segments.map((seg, idx) =>
                    seg.matched ? (
                      <mark
                        key={idx}
                        title={seg.zeroLength ? ui.zeroLengthHint : seg.replacement}
                        style={{
                          background: 'rgba(250, 204, 21, 0.35)',
                          color: 'inherit',
                          borderRadius: '2px',
                          padding: '0 1px',
                        }}
                      >
                        {seg.zeroLength ? ui.zeroLengthMarker : seg.text}
                      </mark>
                    ) : (
                      <span key={idx}>{seg.text}</span>
                    ),
                  )}
            </pre>
          </div>
        ) : result.matches.length === 0 ? (
          <p className="meta">{ui.noMatches}</p>
        ) : (
          <div className="stack">
            {result.matches.length > MAX_TABLE_ROWS && (
              <p className="meta">
                {fillTemplate(ui.matchTableTruncated, {
                  shown: formatNumber(lang, MAX_TABLE_ROWS),
                  total: formatNumber(lang, result.matches.length),
                })}
              </p>
            )}
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colIndex}</th>
                    {hasMultipleActiveRules && <th>{ui.colRule}</th>}
                    <th>{ui.colLocation}</th>
                    <th>{ui.colMatch}</th>
                    <th>{ui.colReplacement}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleMatches.map((m) => (
                    <tr key={`${m.ruleIndex}-${m.index}-${m.start}`}>
                      <td>{formatNumber(lang, m.index)}</td>
                      {hasMultipleActiveRules && <td>#{m.ruleIndex}</td>}
                      <td dir="ltr">
                        {m.line}:{m.column}
                      </td>
                      <td>
                        <code dir="ltr">{m.match ? m.match : ui.emptyToken}</code>
                      </td>
                      <td>
                        <code dir="ltr">{m.replacement ? m.replacement : ui.emptyToken}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="actions">
          <Copy common={common} text={outputText} />
          <Download common={common} text={outputText} name="replaced-text.txt" />
        </div>
      </div>
    </div>
  );
}
