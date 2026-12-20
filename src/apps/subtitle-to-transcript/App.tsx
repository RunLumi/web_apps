import { useMemo, useState, type ChangeEvent } from 'react';
import { IconUpload } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_OPTIONS,
  MAX_INPUT_BYTES,
  MAX_PAUSE_SEC,
  MIN_PAUSE_SEC,
  SAMPLE_SRT,
  buildTranscript,
  type OutputMode,
  type ParseWarning,
  type SubtitleFormat,
  type TranscriptErrorCode,
  type TranscriptOptions,
} from './transcript';

function resolveErrorMessage(code: TranscriptErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty_input':
      return ui.errorEmptyInput;
    case 'input_too_large':
      return ui.errorInputTooLarge;
    case 'no_valid_cues':
      return ui.errorNoValidCues;
    case 'invalid_pause_threshold':
      return ui.errorInvalidPause;
  }
}

function resolveWarningMessage(warning: ParseWarning, ui: Record<string, string>): string {
  switch (warning.code) {
    case 'missing_timing':
      return ui.warningMissingTiming;
    case 'malformed_timestamp':
      return ui.warningMalformedTimestamp;
    case 'invalid_range':
      return ui.warningInvalidRange;
    case 'empty_cue':
      return ui.warningEmptyCue;
  }
}

function formatLabel(format: SubtitleFormat, ui: Record<string, string>): string {
  switch (format) {
    case 'srt':
      return ui.formatSrt;
    case 'vtt':
      return ui.formatVtt;
    case 'sbv':
      return ui.formatSbv;
    case 'ass':
      return ui.formatAss;
  }
}

function parsePauseInput(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') return Number.NaN;
  return Number(trimmed);
}

export default function App({ lang, ui, common }: AppProps) {
  const [rawText, setRawText] = useState(SAMPLE_SRT);
  const [options, setOptions] = useState<TranscriptOptions>(DEFAULT_OPTIONS);
  const [pauseInput, setPauseInput] = useState(String(DEFAULT_OPTIONS.pauseThresholdSec));
  const [fileError, setFileError] = useState<string | null>(null);

  const hasInput = rawText.trim().length > 0;

  const result = useMemo(() => {
    if (!hasInput) return null;
    const pauseThresholdSec = parsePauseInput(pauseInput);
    return buildTranscript(rawText, {
      ...options,
      pauseThresholdSec,
    });
  }, [hasInput, rawText, options, pauseInput]);

  function updateOption<K extends keyof TranscriptOptions>(key: K, value: TranscriptOptions[K]) {
    setOptions((prev) => ({ ...prev, [key]: value }));
  }

  function setOutputMode(mode: OutputMode) {
    updateOption('outputMode', mode);
  }

  async function handleFileLoad(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > MAX_INPUT_BYTES) {
      setFileError(ui.errorInputTooLarge);
      return;
    }

    try {
      const content = await file.text();
      setFileError(null);
      setRawText(content);
    } catch {
      setFileError(ui.errorFileRead);
    }
  }

  function handleLoadSample() {
    setFileError(null);
    setRawText(SAMPLE_SRT);
    setOptions(DEFAULT_OPTIONS);
    setPauseInput(String(DEFAULT_OPTIONS.pauseThresholdSec));
  }

  function handleClear() {
    setFileError(null);
    setRawText('');
  }

  const activeError = fileError
    ? fileError
    : result && !result.ok
      ? resolveErrorMessage(result.error, ui)
      : null;

  const okResult = !activeError && result && result.ok ? result : null;
  const outputText = okResult ? okResult.output : '';
  const isMarkdown = options.outputMode === 'markdown';

  const readingTimeDisplay = useMemo(() => {
    if (!okResult || okResult.summary.wordCount === 0) {
      return `0 ${ui.unitMin}`;
    }
    if (okResult.summary.readingTimeSeconds < 60) {
      return ui.readingTimeLessThanMin.replace(
        '{seconds}',
        formatNumber(lang, okResult.summary.readingTimeSeconds),
      );
    }
    return `~${formatNumber(lang, okResult.summary.readingTimeMinutes)} ${ui.unitMin}`;
  }, [okResult, lang, ui]);

  return (
    <div className="split">
      <div className="stack">
        <section className="panel stack">
          <div className="row">
            <h2>{ui.inputHeading}</h2>
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={handleLoadSample}>
              {ui.loadSample}
            </button>
            <button type="button" className="btn" onClick={handleClear} disabled={!hasInput}>
              {ui.clear}
            </button>
          </div>

          <label className="stack">
            <span className="meta">
              <IconUpload size={15} aria-hidden /> {ui.loadFile}
            </span>
            <input
              type="file"
              accept=".srt,.vtt,.sbv,.ass,.ssa,.txt"
              aria-label={ui.loadFile}
              onChange={handleFileLoad}
            />
          </label>

          <textarea
            aria-label={ui.inputHeading}
            dir="ltr"
            spellCheck={false}
            rows={11}
            placeholder={ui.inputPlaceholder}
            value={rawText}
            onChange={(e) => {
              setFileError(null);
              setRawText(e.target.value);
            }}
          />
        </section>

        <section className="panel stack">
          <h2>{ui.optionsHeading}</h2>

          <div className="stack">
            <h3>{ui.outputModeHeading}</h3>
            <div className="actions">
              <button
                type="button"
                className={options.outputMode === 'paragraphs' ? 'btn primary' : 'btn'}
                aria-pressed={options.outputMode === 'paragraphs'}
                onClick={() => setOutputMode('paragraphs')}
              >
                {ui.modeParagraphs}
              </button>
              <button
                type="button"
                className={options.outputMode === 'lines' ? 'btn primary' : 'btn'}
                aria-pressed={options.outputMode === 'lines'}
                onClick={() => setOutputMode('lines')}
              >
                {ui.modeLines}
              </button>
              <button
                type="button"
                className={options.outputMode === 'markdown' ? 'btn primary' : 'btn'}
                aria-pressed={options.outputMode === 'markdown'}
                onClick={() => setOutputMode('markdown')}
              >
                {ui.modeMarkdown}
              </button>
            </div>
          </div>

          <div className="stack">
            <h3>{ui.cleaningHeading}</h3>

            <label className="row">
              <span>{ui.optStripTags}</span>
              <input
                type="checkbox"
                checked={options.stripTags}
                onChange={(e) => updateOption('stripTags', e.target.checked)}
              />
            </label>

            <label className="row">
              <span>{ui.optRemoveSoundCues}</span>
              <input
                type="checkbox"
                checked={options.removeSoundCues}
                onChange={(e) => updateOption('removeSoundCues', e.target.checked)}
              />
            </label>

            <label className="row">
              <span>{ui.optDeduplicateRolling}</span>
              <input
                type="checkbox"
                checked={options.deduplicateRolling}
                onChange={(e) => updateOption('deduplicateRolling', e.target.checked)}
              />
            </label>

            <label className="row">
              <span>{ui.optKeepSpeakers}</span>
              <input
                type="checkbox"
                checked={options.keepSpeakers}
                onChange={(e) => updateOption('keepSpeakers', e.target.checked)}
              />
            </label>

            <label className="row">
              <span>{ui.optIncludeTimestamps}</span>
              <input
                type="checkbox"
                checked={options.includeTimestamps}
                onChange={(e) => updateOption('includeTimestamps', e.target.checked)}
              />
            </label>

            <label className="row">
              <span>{ui.optMergeParagraphs}</span>
              <input
                type="checkbox"
                disabled={options.outputMode === 'lines'}
                checked={options.mergeParagraphs && options.outputMode !== 'lines'}
                onChange={(e) => updateOption('mergeParagraphs', e.target.checked)}
              />
            </label>

            <label className="row">
              <span>{ui.optBreakOnSentence}</span>
              <input
                type="checkbox"
                disabled={!options.mergeParagraphs || options.outputMode === 'lines'}
                checked={options.breakOnSentenceEnd}
                onChange={(e) => updateOption('breakOnSentenceEnd', e.target.checked)}
              />
            </label>

            <label>
              {`${ui.pauseThresholdLabel} (${ui.unitSec})`}
              <input
                type="number"
                dir="ltr"
                min={MIN_PAUSE_SEC}
                max={MAX_PAUSE_SEC}
                step={0.5}
                disabled={!options.mergeParagraphs || options.outputMode === 'lines'}
                value={pauseInput}
                onChange={(e) => setPauseInput(e.target.value)}
              />
            </label>
          </div>
        </section>
      </div>

      <div className="panel stack">
        <div className="row">
          <h2>{ui.outputHeading}</h2>
          {okResult && (
            <span className="meta">
              {`${ui.statParagraphs}: ${formatNumber(lang, okResult.summary.paragraphCount)}`}
            </span>
          )}
        </div>

        <div aria-live="polite" className="stack">
          {activeError && <p role="alert">{activeError}</p>}

          {!activeError && !hasInput && <p className="meta">{ui.emptyPrompt}</p>}

          {okResult && (
            <>
              <div className="pair">
                <div className="stat">
                  <span>{ui.statFormat}</span>
                  <strong>{formatLabel(okResult.format, ui)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statCuesParsed}</span>
                  <strong>{formatNumber(lang, okResult.summary.cuesParsed)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statWords}</span>
                  <strong>{formatNumber(lang, okResult.summary.wordCount)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statReadingTime}</span>
                  <strong>{readingTimeDisplay}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statCuesRemoved}</span>
                  <strong>{formatNumber(lang, okResult.summary.cuesRemoved)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statDuplicatesRemoved}</span>
                  <strong>{formatNumber(lang, okResult.summary.duplicateLinesRemoved)}</strong>
                </div>
              </div>

              {okResult.warnings.length > 0 && (
                <div role="alert" className="stack">
                  <h3>{ui.warningHeading}</h3>
                  <ul>
                    {okResult.warnings.slice(0, 10).map((warning, idx) => (
                      <li key={idx}>
                        {`${ui.warningBlock} ${formatNumber(lang, warning.block)}: ${resolveWarningMessage(warning, ui)}`}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>

        <div className="actions">
          <Copy common={common} text={outputText} />
          <Download
            common={common}
            text={outputText}
            name={isMarkdown ? 'transcript.md' : 'transcript.txt'}
            type={isMarkdown ? 'text/markdown' : 'text/plain'}
          />
        </div>

        {okResult && (
          <div className="stack">
            {outputText ? (
              <pre
                className="output"
                dir="auto"
                style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
              >
                {outputText}
              </pre>
            ) : (
              <p className="meta">{ui.emptyOutput}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
