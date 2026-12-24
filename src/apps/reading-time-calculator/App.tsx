import { useId, useMemo, useState } from 'react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_READING_WPM,
  DEFAULT_SAMPLE_TEXT,
  DEFAULT_SPEAKING_WPM,
  DEFAULT_TARGET_MINUTES,
  DEFAULT_WORDS_INPUT,
  MAX_WPM,
  MIN_WPM,
  READING_PRESETS,
  SPEAKING_PRESETS,
  TimingError,
  calculateTiming,
  formatDuration,
  parseTargetMinutes,
  type DurationLabels,
  type ReadingPresetId,
  type SpeakingPresetId,
  type TimingErrorCode,
  type TimingEstimate,
  type TimingKind,
  type TimingMode,
} from './timing';

const QUICK_WORD_COUNTS = [500, 1500, 3000, 5000] as const;

function interpolate(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');
}

function readingPresetButtonLabel(id: ReadingPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'slow':
      return ui.readingPresetSlow ?? '';
    case 'average':
      return ui.readingPresetAverage ?? '';
    case 'fast':
      return ui.readingPresetFast ?? '';
    case 'skimming':
      return ui.readingPresetSkimming ?? '';
  }
}

function speakingPresetButtonLabel(id: SpeakingPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'deliberate':
      return ui.speakingPresetDeliberate ?? '';
    case 'presentation':
      return ui.speakingPresetPresentation ?? '';
    case 'conversational':
      return ui.speakingPresetConversational ?? '';
    case 'fast':
      return ui.speakingPresetFast ?? '';
  }
}

function paceRowLabel(
  kind: TimingKind,
  presetId: ReadingPresetId | SpeakingPresetId,
  ui: Record<string, string>,
): string {
  if (kind === 'reading') {
    switch (presetId) {
      case 'slow':
        return ui.paceReadingSlow ?? '';
      case 'average':
        return ui.paceReadingAverage ?? '';
      case 'fast':
        return ui.paceReadingFast ?? '';
      case 'skimming':
        return ui.paceReadingSkimming ?? '';
    }
  }
  switch (presetId) {
    case 'deliberate':
      return ui.paceSpeakingDeliberate ?? '';
    case 'presentation':
      return ui.paceSpeakingPresentation ?? '';
    case 'conversational':
      return ui.paceSpeakingConversational ?? '';
    case 'fast':
      return ui.paceSpeakingFast ?? '';
  }
  return '';
}

function errorMessage(code: TimingErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'TEXT_TOO_LONG':
      return ui.errorTextTooLong ?? '';
    case 'INVALID_WORDS':
      return ui.errorInvalidWords ?? '';
    case 'INVALID_WPM':
      return ui.errorInvalidWpm ?? '';
    case 'INVALID_TARGET_MINUTES':
      return ui.errorInvalidTarget ?? '';
  }
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export default function App({ lang, ui, common }: AppProps) {
  const targetErrorId = useId();
  const [mode, setMode] = useState<TimingMode>('text');
  const [text, setText] = useState(DEFAULT_SAMPLE_TEXT);
  const [wordsRaw, setWordsRaw] = useState(String(DEFAULT_WORDS_INPUT));
  const [readingWpm, setReadingWpm] = useState(DEFAULT_READING_WPM);
  const [speakingWpm, setSpeakingWpm] = useState(DEFAULT_SPEAKING_WPM);
  const [targetMinutesRaw, setTargetMinutesRaw] = useState(String(DEFAULT_TARGET_MINUTES));
  const [targetBasis, setTargetBasis] = useState<TimingKind>('speaking');

  const durationLabels: DurationLabels = useMemo(
    () => ({
      hourCompact: ui.durHourCompact ?? 'h',
      minCompact: ui.durMinCompact ?? 'm',
      secCompact: ui.durSecCompact ?? 's',
      min: ui.durMin ?? 'min',
      sec: ui.durSec ?? 'sec',
    }),
    [ui],
  );

  const target = useMemo(() => parseTargetMinutes(targetMinutesRaw), [targetMinutesRaw]);

  const { result, errorCode } = useMemo<{
    result?: TimingEstimate;
    errorCode?: TimingErrorCode;
  }>(() => {
    try {
      const parsedWords = mode === 'words' ? (parseOptionalNumber(wordsRaw) ?? 0) : 0;

      if (mode === 'words' && Number.isNaN(parsedWords)) {
        return { errorCode: 'INVALID_WORDS' };
      }

      const estimate = calculateTiming({
        mode,
        text,
        wordCount: parsedWords,
        readingWpm,
        speakingWpm,
        targetMinutes: target.minutes,
        targetBasis,
      });

      return { result: estimate };
    } catch (err) {
      if (err instanceof TimingError) {
        return { errorCode: err.code };
      }
      return { errorCode: 'INVALID_WORDS' };
    }
  }, [mode, text, wordsRaw, readingWpm, speakingWpm, target, targetBasis]);

  const targetStatusText = useMemo(() => {
    const budget = result?.targetBudget;
    if (!budget) return '';
    if (budget.status === 'exact') {
      return ui.targetExact ?? '';
    }
    if (budget.status === 'under') {
      return interpolate(ui.targetAddWords ?? '', {
        n: formatNumber(lang, budget.deltaWords),
      });
    }
    return interpolate(ui.targetTrimWords ?? '', {
      n: formatNumber(lang, Math.abs(budget.deltaWords)),
    });
  }, [lang, result, ui]);

  const summaryText = useMemo(() => {
    if (!result || result.stats.words === 0) return '';
    const lines = [
      ui.summaryTitle ?? '',
      interpolate(ui.summaryWordsLine ?? '', {
        words: formatNumber(lang, result.stats.words),
      }),
      interpolate(ui.summaryReadingLine ?? '', {
        wpm: formatNumber(lang, result.readingWpm),
        duration: formatDuration(result.readingSeconds, durationLabels),
        clock: result.readingClock,
      }),
      interpolate(ui.summarySpeakingLine ?? '', {
        wpm: formatNumber(lang, result.speakingWpm),
        duration: formatDuration(result.speakingSeconds, durationLabels),
        clock: result.speakingClock,
      }),
    ];
    if (result.targetBudget) {
      const basisLabel =
        result.targetBudget.basis === 'reading'
          ? (ui.targetBasisReading ?? '')
          : (ui.targetBasisSpeaking ?? '');
      lines.push(
        interpolate(ui.summaryTargetLine ?? '', {
          minutes: formatNumber(lang, result.targetBudget.targetMinutes),
          basis: basisLabel,
          status: targetStatusText,
        }),
      );
    }
    return lines.join('\n');
  }, [durationLabels, lang, result, targetStatusText, ui]);

  const paceRows = useMemo(() => {
    if (!result) return [];
    return [...result.readingPaceRows, ...result.speakingPaceRows];
  }, [result]);

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <div className="row">
            <h2>{ui.inputHeading}</h2>
            <div className="actions" role="group" aria-label={ui.modeLabel}>
              <button
                type="button"
                className={mode === 'text' ? 'btn primary' : 'btn'}
                aria-pressed={mode === 'text'}
                onClick={() => setMode('text')}
              >
                {ui.modeText}
              </button>
              <button
                type="button"
                className={mode === 'words' ? 'btn primary' : 'btn'}
                aria-pressed={mode === 'words'}
                onClick={() => setMode('words')}
              >
                {ui.modeWords}
              </button>
            </div>
          </div>

          {mode === 'text' ? (
            <div className="stack">
              <textarea
                aria-label={ui.inputHeading}
                rows={10}
                placeholder={ui.textPlaceholder}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <div className="row">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setText(text ? '' : DEFAULT_SAMPLE_TEXT)}
                >
                  {text ? ui.clear : ui.loadSample}
                </button>
                {result && (
                  <p className="meta">
                    {formatNumber(lang, result.stats.words)} {ui.statsWords} ·{' '}
                    {formatNumber(lang, result.stats.characters)} {ui.statsCharacters} ·{' '}
                    {formatNumber(lang, result.stats.paragraphs)} {ui.statsParagraphs}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="stack">
              <label>
                {ui.wordsInputLabel}
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={10000000}
                  step={50}
                  placeholder={ui.wordsInputPlaceholder}
                  value={wordsRaw}
                  onChange={(e) => setWordsRaw(e.target.value)}
                />
              </label>
              <p className="meta">{ui.wordsInputHint}</p>
              <div className="actions" role="group" aria-label={ui.quickCountsLabel}>
                {QUICK_WORD_COUNTS.map((count) => {
                  const active = Number(wordsRaw) === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      className={active ? 'btn primary' : 'btn'}
                      aria-pressed={active}
                      onClick={() => setWordsRaw(String(count))}
                    >
                      {formatNumber(lang, count)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="panel stack">
            <h2>{ui.controlsHeading}</h2>
            <Range
              label={`${ui.readingSpeedLabel} (${ui.wpmUnit})`}
              value={readingWpm}
              min={MIN_WPM}
              max={MAX_WPM}
              step={2}
              onChange={setReadingWpm}
            />
            <div className="actions">
              {READING_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={readingWpm === preset.wpm ? 'btn primary' : 'btn'}
                  aria-pressed={readingWpm === preset.wpm}
                  onClick={() => setReadingWpm(preset.wpm)}
                >
                  {readingPresetButtonLabel(preset.id, ui)}
                </button>
              ))}
            </div>

            <Range
              label={`${ui.speakingSpeedLabel} (${ui.wpmUnit})`}
              value={speakingWpm}
              min={MIN_WPM}
              max={MAX_WPM}
              step={5}
              onChange={setSpeakingWpm}
            />
            <div className="actions">
              {SPEAKING_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={speakingWpm === preset.wpm ? 'btn primary' : 'btn'}
                  aria-pressed={speakingWpm === preset.wpm}
                  onClick={() => setSpeakingWpm(preset.wpm)}
                >
                  {speakingPresetButtonLabel(preset.id, ui)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="panel stack">
            <h2>{ui.resultsHeading}</h2>
            <div aria-live="polite" className="stack">
              {errorCode ? (
                <p role="alert">{errorMessage(errorCode, ui)}</p>
              ) : result ? (
                <>
                  <div className="pair">
                    <div className="stat">
                      <span>{ui.readingTimeLabel}</span>
                      <strong dir="ltr">
                        {formatDuration(result.readingSeconds, durationLabels)}
                      </strong>
                      <span className="meta" dir="ltr">
                        {result.readingClock} ·{' '}
                        {interpolate(ui.atWpm ?? '', {
                          wpm: formatNumber(lang, result.readingWpm),
                        })}
                      </span>
                    </div>
                    <div className="stat">
                      <span>{ui.speakingTimeLabel}</span>
                      <strong dir="ltr">
                        {formatDuration(result.speakingSeconds, durationLabels)}
                      </strong>
                      <span className="meta" dir="ltr">
                        {result.speakingClock} ·{' '}
                        {interpolate(ui.atWpm ?? '', {
                          wpm: formatNumber(lang, result.speakingWpm),
                        })}
                      </span>
                    </div>
                  </div>

                  {result.stats.words === 0 && <p className="meta">{ui.emptyHint}</p>}

                  {mode === 'text' && (
                    <div className="pair">
                      <p className="meta">
                        {ui.statsWords}: <strong>{formatNumber(lang, result.stats.words)}</strong>
                      </p>
                      <p className="meta">
                        {ui.statsSentences}:{' '}
                        <strong>{formatNumber(lang, result.stats.sentences)}</strong>
                      </p>
                      <p className="meta">
                        {ui.statsCharsNoSpaces}:{' '}
                        <strong>{formatNumber(lang, result.stats.charactersNoSpaces)}</strong>
                      </p>
                      <p className="meta">
                        {ui.statsParagraphs}:{' '}
                        <strong>{formatNumber(lang, result.stats.paragraphs)}</strong>
                      </p>
                    </div>
                  )}

                  <div className="actions">
                    <Copy common={common} text={summaryText}>
                      {ui.copySummaryLabel}
                    </Copy>
                  </div>
                </>
              ) : null}
            </div>
          </div>

          <div className="panel stack">
            <div className="row">
              <h2>{ui.targetHeading}</h2>
              {targetMinutesRaw && (
                <button type="button" className="btn" onClick={() => setTargetMinutesRaw('')}>
                  {ui.targetClear}
                </button>
              )}
            </div>
            <div className="pair">
              <label>
                {ui.targetMinutesLabel}
                <input
                  type="number"
                  inputMode="decimal"
                  min={0.5}
                  max={1440}
                  step={0.5}
                  placeholder={ui.targetMinutesPlaceholder}
                  value={targetMinutesRaw}
                  aria-invalid={target.invalid}
                  aria-describedby={target.invalid ? targetErrorId : undefined}
                  onChange={(e) => setTargetMinutesRaw(e.target.value)}
                />
              </label>
              <label>
                {ui.targetBasisLabel}
                <select
                  value={targetBasis}
                  onChange={(e) => setTargetBasis(e.target.value as TimingKind)}
                >
                  <option value="speaking">{ui.targetBasisSpeaking}</option>
                  <option value="reading">{ui.targetBasisReading}</option>
                </select>
              </label>
            </div>
            {target.invalid && (
              <p id={targetErrorId} role="alert">
                {ui.errorInvalidTarget}
              </p>
            )}
            {/* Stays mounted so screen readers announce the budget when it first appears. */}
            <div className="stack" aria-live="polite">
              {result?.targetBudget && (
                <>
                  <p>
                    <strong>{ui.targetBudgetLabel}:</strong>{' '}
                    {interpolate(ui.targetSummary ?? '', {
                      current: formatNumber(lang, result.targetBudget.currentWords),
                      target: formatNumber(lang, result.targetBudget.targetWords),
                      pct: formatNumber(lang, result.targetBudget.percentOfTarget),
                    })}
                  </p>
                  <p className="meta">{targetStatusText}</p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {result && (
        <div className="panel stack">
          <h2>{ui.comparisonHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colCategory}</th>
                  <th>{ui.colPace}</th>
                  <th>{ui.colWpm}</th>
                  <th>{ui.colDuration}</th>
                  <th>{ui.colClock}</th>
                </tr>
              </thead>
              <tbody>
                {paceRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.kind === 'reading' ? ui.kindReading : ui.kindSpeaking}</td>
                    <td>{paceRowLabel(row.kind, row.presetId, ui)}</td>
                    <td dir="ltr">{formatNumber(lang, row.wpm)}</td>
                    <td dir="ltr">{formatDuration(row.seconds, durationLabels)}</td>
                    <td dir="ltr">{row.clock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
