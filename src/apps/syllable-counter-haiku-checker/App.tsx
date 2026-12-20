import { useMemo, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  analyzePoem,
  FORM_IDS,
  FORM_SPECS,
  MAX_OVERRIDE_SYLLABLES,
  MIN_OVERRIDE_SYLLABLES,
  POEM_PRESETS,
  type FormId,
  type LanguageMode,
  type LineStatus,
  type PoemAnalysis,
  type ReadabilityBand,
} from './syllables';

const FORM_LABEL_KEYS: Readonly<Record<FormId, string>> = {
  haiku: 'formHaiku',
  tanka: 'formTanka',
  senryu: 'formSenryu',
  limerick: 'formLimerick',
  cinquain: 'formCinquain',
  lucbat: 'formLucbat',
};

const PRESET_LABEL_KEYS: Readonly<Record<FormId, string>> = {
  haiku: 'presetHaiku',
  tanka: 'presetTanka',
  senryu: 'presetSenryu',
  limerick: 'presetLimerick',
  cinquain: 'presetCinquain',
  lucbat: 'presetLucbat',
};

const BAND_LABEL_KEYS: Readonly<Record<ReadabilityBand, string>> = {
  veryEasy: 'bandVeryEasy',
  easy: 'bandEasy',
  fairlyEasy: 'bandFairlyEasy',
  standard: 'bandStandard',
  fairlyDifficult: 'bandFairlyDifficult',
  difficult: 'bandDifficult',
  veryConfusing: 'bandVeryConfusing',
};

const STATUS_BADGE_KEYS: Readonly<Record<LineStatus, string>> = {
  exact: 'badgeExact',
  close: 'badgeClose',
  mismatch: 'badgeMismatch',
  extra: 'badgeExtra',
  missing: 'badgeMissing',
};

const COLOR_EXACT = '#16a34a';
const COLOR_CLOSE = '#d97706';
const COLOR_MISMATCH = '#dc2626';
const COLOR_MUTED = 'rgba(128, 128, 128, 0.35)';

function statusColor(status: LineStatus): string {
  if (status === 'exact') return COLOR_EXACT;
  if (status === 'close') return COLOR_CLOSE;
  if (status === 'missing') return COLOR_MUTED;
  return COLOR_MISMATCH;
}

function formatPattern(formId: FormId, ui: Record<string, string>): string {
  const spec = FORM_SPECS[formId];
  const base = spec.pattern.join('-');
  return spec.repeating ? `${base} ${ui.repeatingSuffix}` : base;
}

function chipBorderStyle(
  source: 'exception' | 'heuristic' | 'vietnamese' | 'override',
  selected: boolean,
): string {
  if (selected) return '2px solid var(--accent, #2563eb)';
  if (source === 'override') return '1.5px solid #9333ea';
  if (source === 'exception') return '1px solid #0284c7';
  if (source === 'vietnamese') return '1px solid #0f766e';
  return '1px solid var(--border, rgba(128, 128, 128, 0.35))';
}

function chipBackground(
  source: 'exception' | 'heuristic' | 'vietnamese' | 'override',
  selected: boolean,
): string {
  if (selected) return 'rgba(37, 99, 235, 0.14)';
  if (source === 'override') return 'rgba(147, 51, 234, 0.12)';
  if (source === 'exception') return 'rgba(2, 132, 199, 0.08)';
  if (source === 'vietnamese') return 'rgba(15, 118, 110, 0.08)';
  return 'transparent';
}

export default function App({ lang, ui, common }: AppProps) {
  const defaultPreset = POEM_PRESETS[0]!;
  const [text, setText] = useState<string>(defaultPreset.text);
  const [formId, setFormId] = useState<FormId>(defaultPreset.form);
  const [languageMode, setLanguageMode] = useState<LanguageMode>('auto');
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [selectedWordKey, setSelectedWordKey] = useState<string | null>(null);

  const { analysis, error } = useMemo<{ analysis?: PoemAnalysis; error: boolean }>(() => {
    try {
      return {
        analysis: analyzePoem(text, { formId, language: languageMode, overrides }),
        error: false,
      };
    } catch {
      return { error: true };
    }
  }, [text, formId, languageMode, overrides]);

  const overrideCount = Object.keys(overrides).length;

  const selectedWordInfo = useMemo(() => {
    if (!analysis || !selectedWordKey) return null;
    for (const line of analysis.lines) {
      for (const word of line.words) {
        if (word.normalized === selectedWordKey) {
          return word;
        }
      }
    }
    return null;
  }, [analysis, selectedWordKey]);

  const handleLoadPreset = (presetId: FormId) => {
    const preset = POEM_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setText(preset.text);
    setFormId(preset.form);
    setLanguageMode(preset.language === 'vi' ? 'vi' : 'auto');
    setOverrides({});
    setSelectedWordKey(null);
  };

  const handleAdjustOverride = (wordKey: string, nextValue: number) => {
    const clamped = Math.max(MIN_OVERRIDE_SYLLABLES, Math.min(MAX_OVERRIDE_SYLLABLES, nextValue));
    setOverrides((prev) => ({ ...prev, [wordKey]: clamped }));
  };

  const handleResetWordOverride = (wordKey: string) => {
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[wordKey];
      return next;
    });
  };

  const reportText = useMemo<string>(() => {
    if (!analysis || analysis.nonEmptyLineCount === 0) return '';
    const formLabel = ui[FORM_LABEL_KEYS[analysis.form.id]] ?? analysis.form.id;
    const verdict = analysis.isValid
      ? analysis.form.tolerance > 0
        ? ui.statusValidTolerance
        : ui.statusValid
      : ui.statusInvalid;

    const linesSummary = analysis.lines.map((line) => {
      const label = `${ui.lineShort}${formatNumber(lang, line.index + 1)}`;
      if (line.status === 'missing') {
        return `${label}: 0 / ${formatNumber(lang, line.target ?? 0)} (${ui.badgeMissing})`;
      }
      const targetStr = line.target !== null ? ` / ${formatNumber(lang, line.target)}` : '';
      const diffStr =
        line.diff !== null && line.diff !== 0
          ? ` (${line.diff > 0 ? '+' : ''}${formatNumber(lang, line.diff)})`
          : '';
      return `${label}: ${formatNumber(lang, line.syllables)}${targetStr}${diffStr} — ${line.text}`;
    });

    const parts = [
      `${formLabel} — ${verdict}`,
      `${ui.totalSyllables}: ${formatNumber(lang, analysis.totalSyllables)} | ${ui.totalWords}: ${formatNumber(lang, analysis.totalWords)}`,
      ...linesSummary,
    ];

    if (analysis.readability) {
      const r = analysis.readability;
      const bandLabel = ui[BAND_LABEL_KEYS[r.band]] ?? r.band;
      parts.push(
        `${ui.fleschEase}: ${formatNumber(lang, r.fleschReadingEase, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} (${bandLabel})`,
        `${ui.fleschGrade}: ${formatNumber(lang, r.fleschKincaidGrade, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`,
      );
    }

    return parts.join('\n');
  }, [analysis, lang, ui]);

  const verdictMessage = (() => {
    if (!analysis || analysis.nonEmptyLineCount === 0) return ui.statusEmpty;
    if (analysis.isValid) {
      return analysis.form.tolerance > 0 ? ui.statusValidTolerance : ui.statusValid;
    }
    return ui.statusInvalid;
  })();

  const verdictColor = (() => {
    if (!analysis || analysis.nonEmptyLineCount === 0) return undefined;
    return analysis.isValid ? COLOR_EXACT : COLOR_MISMATCH;
  })();

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="pair">
          <label className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.formLabel}</span>
            <select
              aria-label={ui.formLabel}
              value={formId}
              onChange={(e) => setFormId(e.target.value as FormId)}
            >
              {FORM_IDS.map((id) => (
                <option key={id} value={id}>
                  {ui[FORM_LABEL_KEYS[id]]}
                </option>
              ))}
            </select>
          </label>

          <label className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">
              {ui.languageLabel}
              {analysis && languageMode === 'auto'
                ? ` · ${ui.detectedPrefix} ${analysis.detectedLanguage === 'vi' ? ui.detectedVi : ui.detectedEn}`
                : ''}
            </span>
            <select
              aria-label={ui.languageLabel}
              value={languageMode}
              onChange={(e) => setLanguageMode(e.target.value as LanguageMode)}
            >
              <option value="auto">{ui.langAuto}</option>
              <option value="en">{ui.langEn}</option>
              <option value="vi">{ui.langVi}</option>
            </select>
          </label>
        </div>

        <div className="stack" style={{ gap: '0.4rem' }}>
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions">
            {POEM_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={formId === preset.form && text === preset.text ? 'btn primary' : 'btn'}
                onClick={() => handleLoadPreset(preset.id)}
              >
                {ui[PRESET_LABEL_KEYS[preset.id]]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="row">
            <h2>{ui.poemInputLabel}</h2>
            <span className="meta">
              {analysis ? `${formatNumber(lang, analysis.totalSyllables)} ${ui.syllablesUnit}` : ''}
            </span>
          </div>
          <textarea
            aria-label={ui.poemInputLabel}
            rows={9}
            placeholder={ui.placeholder}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={!text}
              onClick={() => {
                setText('');
                setSelectedWordKey(null);
              }}
            >
              {ui.clear}
            </button>
            <Copy common={common} text={reportText}>
              {ui.copyReport}
            </Copy>
          </div>
          {error && <p role="alert">{ui.errorLimit}</p>}
        </div>

        <div className="panel stack" aria-live="polite">
          <div className="row">
            <h2>{ui.meterHeading}</h2>
            <span
              className="meta"
              style={{
                fontWeight: 600,
                color: verdictColor,
              }}
            >
              {verdictMessage}
            </span>
          </div>

          {error ? (
            <p role="alert">{ui.errorLimit}</p>
          ) : analysis ? (
            <>
              <div className="pair">
                <div className="stat">
                  <span>{ui.totalSyllables}</span>
                  <strong>{formatNumber(lang, analysis.totalSyllables)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.totalWords}</span>
                  <strong>{formatNumber(lang, analysis.totalWords)}</strong>
                </div>
              </div>
              <div className="pair">
                <div className="stat">
                  <span>{ui.lineCount}</span>
                  <strong>{formatNumber(lang, analysis.nonEmptyLineCount)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.targetPattern}</span>
                  <strong dir="ltr">{formatPattern(analysis.form.id, ui)}</strong>
                </div>
              </div>

              {analysis.oddLineCountError && (
                <p role="alert" className="meta" style={{ color: COLOR_MISMATCH }}>
                  {ui.oddLucbatNote}
                </p>
              )}

              <div className="stack" style={{ gap: '0.65rem' }}>
                {analysis.lines.map((line) => {
                  const color = statusColor(line.status);
                  const ratio =
                    line.target && line.target > 0
                      ? Math.min(1, line.syllables / line.target)
                      : line.syllables > 0
                        ? 1
                        : 0;
                  const diffLabel =
                    line.diff === null || line.diff === 0
                      ? ''
                      : ` (${line.diff > 0 ? '+' : ''}${formatNumber(lang, line.diff)})`;
                  const countText =
                    line.target !== null
                      ? `${formatNumber(lang, line.syllables)} / ${formatNumber(lang, line.target)}${diffLabel}`
                      : `${formatNumber(lang, line.syllables)} (${ui.extraLine})`;
                  const badgeText = ui[STATUS_BADGE_KEYS[line.status]] ?? line.status;

                  return (
                    <div key={line.index} className="stack" style={{ gap: '0.25rem' }}>
                      <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            minWidth: 0,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            flex: '1 1 8rem',
                          }}
                        >
                          <strong>
                            {ui.lineShort}
                            {formatNumber(lang, line.index + 1)}:
                          </strong>{' '}
                          <span className={line.status === 'missing' ? 'meta' : undefined}>
                            {line.status === 'missing' ? ui.missingLine : line.text}
                          </span>
                        </span>
                        <span
                          className="meta"
                          style={{
                            whiteSpace: 'nowrap',
                            color: line.status === 'missing' ? undefined : color,
                            fontWeight: 600,
                          }}
                        >
                          {countText} · {badgeText}
                        </span>
                      </div>
                      <div
                        role="progressbar"
                        aria-label={`${ui.lineShort}${formatNumber(lang, line.index + 1)}`}
                        aria-valuemin={0}
                        aria-valuemax={line.target ?? Math.max(1, line.syllables)}
                        aria-valuenow={line.syllables}
                        style={{
                          width: '100%',
                          height: '0.5rem',
                          borderRadius: '999px',
                          backgroundColor: 'var(--border, rgba(128, 128, 128, 0.22))',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.round(ratio * 100)}%`,
                            height: '100%',
                            backgroundColor: color,
                            transition: 'width 140ms ease',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : null}
        </div>
      </div>

      {analysis && !error && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.breakdownHeading}</h2>
            {overrideCount > 0 && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setOverrides({});
                  setSelectedWordKey(null);
                }}
              >
                {ui.clearOverrides} ({formatNumber(lang, overrideCount)})
              </button>
            )}
          </div>
          <p className="meta">{ui.breakdownHint}</p>

          <div
            className="meta"
            style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span
                aria-hidden
                style={{
                  width: '0.65rem',
                  height: '0.65rem',
                  borderRadius: '3px',
                  border: '1.5px solid #0284c7',
                  backgroundColor: 'rgba(2, 132, 199, 0.12)',
                }}
              />
              {ui.legendException}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span
                aria-hidden
                style={{
                  width: '0.65rem',
                  height: '0.65rem',
                  borderRadius: '3px',
                  border: '1px solid var(--border, rgba(128, 128, 128, 0.5))',
                }}
              />
              {ui.legendHeuristic}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span
                aria-hidden
                style={{
                  width: '0.65rem',
                  height: '0.65rem',
                  borderRadius: '3px',
                  border: '1.5px solid #0f766e',
                  backgroundColor: 'rgba(15, 118, 110, 0.12)',
                }}
              />
              {ui.legendVietnamese}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span
                aria-hidden
                style={{
                  width: '0.65rem',
                  height: '0.65rem',
                  borderRadius: '3px',
                  border: '1.5px solid #9333ea',
                  backgroundColor: 'rgba(147, 51, 234, 0.14)',
                }}
              />
              {ui.legendOverride}
            </span>
          </div>

          {selectedWordInfo && (
            <div
              className="row"
              style={{
                flexWrap: 'wrap',
                gap: '0.5rem',
                padding: '0.65rem 0.75rem',
                borderRadius: '0.5rem',
                border: '1px solid var(--accent, #2563eb)',
                backgroundColor: 'rgba(37, 99, 235, 0.06)',
              }}
            >
              <span>
                {ui.overrideEditing}{' '}
                <code className="output" dir="ltr">
                  {selectedWordInfo.normalized}
                </code>
              </span>
              <div className="actions" style={{ gap: '0.4rem' }}>
                <button
                  type="button"
                  className="btn"
                  aria-label={ui.overrideDecrease}
                  disabled={selectedWordInfo.syllables <= MIN_OVERRIDE_SYLLABLES}
                  onClick={() =>
                    handleAdjustOverride(selectedWordInfo.normalized, selectedWordInfo.syllables - 1)
                  }
                >
                  −
                </button>
                <strong style={{ minWidth: '2.5rem', textAlign: 'center' }}>
                  {formatNumber(lang, selectedWordInfo.syllables)} {ui.syllablesUnit}
                </strong>
                <button
                  type="button"
                  className="btn"
                  aria-label={ui.overrideIncrease}
                  disabled={selectedWordInfo.syllables >= MAX_OVERRIDE_SYLLABLES}
                  onClick={() =>
                    handleAdjustOverride(selectedWordInfo.normalized, selectedWordInfo.syllables + 1)
                  }
                >
                  +
                </button>
                {selectedWordInfo.overridden && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleResetWordOverride(selectedWordInfo.normalized)}
                  >
                    {ui.overrideResetWord}
                  </button>
                )}
                <button
                  type="button"
                  className="btn"
                  onClick={() => setSelectedWordKey(null)}
                >
                  {ui.overrideClose}
                </button>
              </div>
            </div>
          )}

          {analysis.totalWords === 0 ? (
            <p className="meta">{ui.noWords}</p>
          ) : (
            <div className="stack" style={{ gap: '0.6rem' }}>
              {analysis.lines
                .filter((line) => line.words.length > 0)
                .map((line) => (
                  <div
                    key={line.index}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: '0.4rem',
                    }}
                  >
                    <span className="meta" style={{ minWidth: '2rem', fontWeight: 600 }}>
                      {ui.lineShort}
                      {formatNumber(lang, line.index + 1)}
                    </span>
                    {line.words.map((word, wordIdx) => {
                      const isSelected = selectedWordKey === word.normalized;
                      const toneBadge =
                        word.tone !== undefined
                          ? word.isBang
                            ? ui.toneBangShort
                            : ui.toneTracShort
                          : '';
                      return (
                        <button
                          key={`${line.index}-${wordIdx}-${word.normalized}`}
                          type="button"
                          onClick={() =>
                            setSelectedWordKey(isSelected ? null : word.normalized)
                          }
                          aria-pressed={isSelected}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.25rem 0.55rem',
                            borderRadius: '999px',
                            border: chipBorderStyle(word.source, isSelected),
                            backgroundColor: chipBackground(word.source, isSelected),
                            color: 'inherit',
                            fontSize: '0.9rem',
                            cursor: 'pointer',
                          }}
                        >
                          <span>{word.token}</span>
                          <strong style={{ fontSize: '0.8rem', opacity: 0.85 }}>
                            {formatNumber(lang, word.syllables)}
                            {toneBadge ? `·${toneBadge}` : ''}
                          </strong>
                        </button>
                      );
                    })}
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {analysis && !error && analysis.readability && (
        <div className="panel stack">
          <h2>{ui.readabilityHeading}</h2>
          <div className="pair">
            <div className="stat">
              <span>{ui.fleschEase}</span>
              <strong>
                {formatNumber(lang, analysis.readability.fleschReadingEase, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}
              </strong>
              <span className="meta">
                {ui[BAND_LABEL_KEYS[analysis.readability.band]]}
              </span>
            </div>
            <div className="stat">
              <span>{ui.fleschGrade}</span>
              <strong>
                {formatNumber(lang, analysis.readability.fleschKincaidGrade, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}
              </strong>
            </div>
          </div>

          <div className="table-scroll">
            <table>
              <tbody>
                <tr>
                  <td>{ui.sentences}</td>
                  <td>{formatNumber(lang, analysis.readability.sentences)}</td>
                </tr>
                <tr>
                  <td>{ui.avgSyllablesPerWord}</td>
                  <td>
                    {formatNumber(lang, analysis.readability.avgSyllablesPerWord, {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                  </td>
                </tr>
                <tr>
                  <td>{ui.avgWordsPerSentence}</td>
                  <td>
                    {formatNumber(lang, analysis.readability.avgWordsPerSentence, {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                  </td>
                </tr>
                <tr>
                  <td>{ui.polysyllabicWords}</td>
                  <td>{formatNumber(lang, analysis.readability.polysyllabicWords)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {analysis.detectedLanguage === 'vi' && (
            <p className="meta">{ui.viReadabilityNote}</p>
          )}
        </div>
      )}
    </div>
  );
}
