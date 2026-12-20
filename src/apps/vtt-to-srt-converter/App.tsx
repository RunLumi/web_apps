import { useMemo, useState, type ChangeEvent } from 'react';
import { IconUpload } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_OPTIONS,
  MAX_INPUT_BYTES,
  MAX_PREVIEW_CUES,
  MAX_SHIFT_MS,
  MIN_SHIFT_MS,
  SAMPLE_SRT,
  SAMPLE_VTT,
  convertSubtitles,
  formatTimestamp,
  type ConvertErrorCode,
  type ConvertOptions,
  type DiagnosticEntry,
  type DirectionMode,
  type SubtitleFormat,
  type VoiceTagMode,
} from './convert';

type OutputTab = 'output' | 'preview' | 'diagnostics';

function resolveErrorMessage(code: ConvertErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty_input':
      return ui.errorEmptyInput;
    case 'input_too_large':
      return ui.errorInputTooLarge;
    case 'invalid_shift':
      return ui.errorInvalidShift;
    case 'no_valid_cues':
      return ui.errorNoValidCues;
  }
}

function resolveDiagnosticLabel(entry: DiagnosticEntry, ui: Record<string, string>): string {
  switch (entry.kind) {
    case 'style_block_stripped':
      return ui.diagStyleBlock;
    case 'note_block_stripped':
      return ui.diagNoteBlock;
    case 'region_block_stripped':
      return ui.diagRegionBlock;
    case 'cue_settings_stripped':
      return ui.diagCueSettings;
    case 'inline_tags_stripped':
      return ui.diagInlineTags;
    case 'karaoke_tags_stripped':
      return ui.diagKaraokeTags;
    case 'voice_tags_converted':
      return ui.diagVoiceConverted;
    case 'voice_tags_stripped':
      return ui.diagVoiceStripped;
    case 'short_timestamps_normalized':
      return ui.diagShortTimestamps;
    case 'empty_cue_dropped':
      return ui.diagEmptyCue;
    case 'duplicate_cue_merged':
      return ui.diagDuplicateMerged;
    case 'timestamp_clamped_zero':
      return ui.diagClampedZero;
    case 'malformed_block_skipped':
      return ui.diagMalformedBlock;
    case 'invalid_range_skipped':
      return ui.diagInvalidRange;
  }
}

function formatName(format: SubtitleFormat, ui: Record<string, string>): string {
  return format === 'vtt' ? ui.formatVtt : ui.formatSrt;
}

function parseShiftInput(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') return 0;
  return Number(trimmed);
}

function deriveBaseName(fileName: string | null): string {
  if (!fileName) return 'converted';
  const stripped = fileName.replace(/\.(?:vtt|srt|txt)$/i, '').trim();
  const safe = stripped.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '');
  return safe || 'converted';
}

export default function App({ lang, ui, common }: AppProps) {
  const [rawText, setRawText] = useState(SAMPLE_VTT);
  const [options, setOptions] = useState<ConvertOptions>(DEFAULT_OPTIONS);
  const [shiftInput, setShiftInput] = useState(String(DEFAULT_OPTIONS.shiftMs));
  const [activeTab, setActiveTab] = useState<OutputTab>('output');
  const [sourceFileName, setSourceFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const hasInput = rawText.trim().length > 0;

  const result = useMemo(() => {
    if (!hasInput) return null;
    const shiftMs = parseShiftInput(shiftInput);
    return convertSubtitles(rawText, {
      ...options,
      shiftMs,
    });
  }, [hasInput, rawText, options, shiftInput]);

  function updateOption<K extends keyof ConvertOptions>(key: K, value: ConvertOptions[K]) {
    setOptions((prev) => ({ ...prev, [key]: value }));
  }

  function setDirection(direction: DirectionMode) {
    updateOption('direction', direction);
  }

  function setVoiceTagMode(voiceTagMode: VoiceTagMode) {
    updateOption('voiceTagMode', voiceTagMode);
  }

  function nudgeShift(deltaMs: number) {
    const current = parseShiftInput(shiftInput);
    const base = Number.isFinite(current) ? current : 0;
    const next = Math.max(MIN_SHIFT_MS, Math.min(MAX_SHIFT_MS, base + deltaMs));
    setShiftInput(String(next));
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
      setSourceFileName(file.name);
      setRawText(content);
    } catch {
      setFileError(ui.errorFileRead);
    }
  }

  function handleLoadSampleVtt() {
    setFileError(null);
    setSourceFileName(null);
    setRawText(SAMPLE_VTT);
    setOptions(DEFAULT_OPTIONS);
    setShiftInput('0');
  }

  function handleLoadSampleSrt() {
    setFileError(null);
    setSourceFileName(null);
    setRawText(SAMPLE_SRT);
    setOptions(DEFAULT_OPTIONS);
    setShiftInput('0');
  }

  function handleClear() {
    setFileError(null);
    setSourceFileName(null);
    setRawText('');
  }

  const activeError = fileError
    ? fileError
    : result && !result.ok
      ? resolveErrorMessage(result.error, ui)
      : null;

  const okResult = !activeError && result && result.ok ? result : null;
  const outputForExport = okResult ? okResult.output : '';
  const outputForDisplay = okResult ? okResult.outputNoBom : '';
  const targetExt = okResult ? okResult.fileExtension : 'srt';
  const downloadName = `${deriveBaseName(sourceFileName)}.${targetExt}`;

  const directionLabel = okResult
    ? `${formatName(okResult.stats.sourceFormat, ui)} \u2192 ${formatName(okResult.stats.targetFormat, ui)}`
    : '';

  const previewTruncatedText = okResult
    ? ui.previewTruncated
        .replace('{shown}', formatNumber(lang, okResult.previewCues.length))
        .replace('{total}', formatNumber(lang, okResult.cues.length))
    : '';

  return (
    <div className="split">
      <div className="stack">
        <section className="panel stack">
          <div className="row">
            <h2>{ui.inputHeading}</h2>
            {sourceFileName && (
              <span className="meta" dir="ltr">
                {sourceFileName}
              </span>
            )}
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={handleLoadSampleVtt}>
              {ui.loadSampleVtt}
            </button>
            <button type="button" className="btn" onClick={handleLoadSampleSrt}>
              {ui.loadSampleSrt}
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
              accept=".vtt,.srt,.txt"
              aria-label={ui.loadFile}
              onChange={handleFileLoad}
            />
          </label>

          <textarea
            aria-label={ui.inputHeading}
            dir="ltr"
            spellCheck={false}
            rows={12}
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
            <h3>{ui.directionHeading}</h3>
            <div className="actions">
              <button
                type="button"
                className={options.direction === 'auto' ? 'btn primary' : 'btn'}
                aria-pressed={options.direction === 'auto'}
                onClick={() => setDirection('auto')}
              >
                {ui.dirAuto}
              </button>
              <button
                type="button"
                className={options.direction === 'vtt-to-srt' ? 'btn primary' : 'btn'}
                aria-pressed={options.direction === 'vtt-to-srt'}
                onClick={() => setDirection('vtt-to-srt')}
              >
                {ui.dirVttToSrt}
              </button>
              <button
                type="button"
                className={options.direction === 'srt-to-vtt' ? 'btn primary' : 'btn'}
                aria-pressed={options.direction === 'srt-to-vtt'}
                onClick={() => setDirection('srt-to-vtt')}
              >
                {ui.dirSrtToVtt}
              </button>
            </div>
          </div>

          <div className="stack">
            <h3>{ui.voiceTagHeading}</h3>
            <div className="actions">
              <button
                type="button"
                className={options.voiceTagMode === 'prefix' ? 'btn primary' : 'btn'}
                aria-pressed={options.voiceTagMode === 'prefix'}
                onClick={() => setVoiceTagMode('prefix')}
              >
                {ui.voicePrefix}
              </button>
              <button
                type="button"
                className={options.voiceTagMode === 'keep' ? 'btn primary' : 'btn'}
                aria-pressed={options.voiceTagMode === 'keep'}
                onClick={() => setVoiceTagMode('keep')}
              >
                {ui.voiceKeep}
              </button>
              <button
                type="button"
                className={options.voiceTagMode === 'strip' ? 'btn primary' : 'btn'}
                aria-pressed={options.voiceTagMode === 'strip'}
                onClick={() => setVoiceTagMode('strip')}
              >
                {ui.voiceStrip}
              </button>
            </div>
          </div>

          <div className="stack">
            <h3>{ui.cleaningHeading}</h3>

            <label className="row">
              <span>{ui.optStripCueSettings}</span>
              <input
                type="checkbox"
                checked={options.stripCueSettings}
                onChange={(e) => updateOption('stripCueSettings', e.target.checked)}
              />
            </label>

            <label className="row">
              <span>{ui.optStripInlineTags}</span>
              <input
                type="checkbox"
                checked={options.stripInlineTags}
                onChange={(e) => updateOption('stripInlineTags', e.target.checked)}
              />
            </label>

            <label className="row">
              <span>{ui.optMergeDuplicates}</span>
              <input
                type="checkbox"
                checked={options.mergeDuplicates}
                onChange={(e) => updateOption('mergeDuplicates', e.target.checked)}
              />
            </label>

            <label className="row">
              <span>{ui.optReIndex}</span>
              <input
                type="checkbox"
                checked={options.reIndex}
                onChange={(e) => updateOption('reIndex', e.target.checked)}
              />
            </label>

            <label className="row">
              <span>{ui.optIncludeBom}</span>
              <input
                type="checkbox"
                checked={options.includeBom}
                onChange={(e) => updateOption('includeBom', e.target.checked)}
              />
            </label>
          </div>

          <div className="stack">
            <label>
              {`${ui.shiftLabel} (${ui.unitMs})`}
              <input
                type="number"
                dir="ltr"
                min={MIN_SHIFT_MS}
                max={MAX_SHIFT_MS}
                step={100}
                value={shiftInput}
                onChange={(e) => setShiftInput(e.target.value)}
              />
            </label>
            <div className="actions">
              <button type="button" className="btn" onClick={() => nudgeShift(-500)}>
                {`-${formatNumber(lang, 500)} ${ui.unitMs}`}
              </button>
              <button type="button" className="btn" onClick={() => nudgeShift(500)}>
                {`+${formatNumber(lang, 500)} ${ui.unitMs}`}
              </button>
              <button type="button" className="btn" onClick={() => setShiftInput('0')}>
                {ui.shiftReset}
              </button>
            </div>
          </div>
        </section>
      </div>

      <section className="panel stack">
        <div className="row">
          <h2>{ui.outputHeading}</h2>
          {okResult && (
            <span className="meta" dir="ltr">
              {downloadName}
            </span>
          )}
        </div>

        <div aria-live="polite" className="stack">
          {activeError && <p role="alert">{activeError}</p>}
          {!activeError && !hasInput && <p className="meta">{ui.emptyPrompt}</p>}

          {okResult && (
            <div className="pair">
              <div className="stat">
                <span>{ui.statDirection}</span>
                <strong dir="ltr">{directionLabel}</strong>
              </div>
              <div className="stat">
                <span>{ui.statCuesConverted}</span>
                <strong>{formatNumber(lang, okResult.stats.cuesOut)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statCleaned}</span>
                <strong>{formatNumber(lang, okResult.stats.totalCleaned)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statDuration}</span>
                <strong dir="ltr">
                  {formatTimestamp(
                    okResult.stats.totalDurationMs,
                    okResult.stats.targetFormat === 'srt' ? ',' : '.',
                  )}
                </strong>
              </div>
            </div>
          )}
        </div>

        <div className="actions">
          <Copy common={common} text={outputForExport} />
          <Download
            common={common}
            text={outputForExport}
            name={downloadName}
            type={okResult?.mimeType ?? 'text/plain'}
          />
        </div>

        {okResult && options.includeBom && <p className="meta">{ui.bomActiveNote}</p>}

        {okResult && (
          <div className="stack">
            <div className="actions" role="tablist" aria-label={ui.outputHeading}>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'output'}
                className={activeTab === 'output' ? 'btn primary' : 'btn'}
                onClick={() => setActiveTab('output')}
              >
                {ui.tabOutput}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'preview'}
                className={activeTab === 'preview' ? 'btn primary' : 'btn'}
                onClick={() => setActiveTab('preview')}
              >
                {`${ui.tabPreview} (${formatNumber(lang, okResult.previewCues.length)})`}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'diagnostics'}
                className={activeTab === 'diagnostics' ? 'btn primary' : 'btn'}
                onClick={() => setActiveTab('diagnostics')}
              >
                {`${ui.tabDiagnostics} (${formatNumber(lang, okResult.diagnostics.length)})`}
              </button>
            </div>

            {activeTab === 'output' && (
              <pre
                className="output"
                dir="ltr"
                style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
              >
                {outputForDisplay}
              </pre>
            )}

            {activeTab === 'preview' && (
              <div className="stack">
                {okResult.cues.length > MAX_PREVIEW_CUES && (
                  <p className="meta">{previewTruncatedText}</p>
                )}
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>{ui.colStart}</th>
                        <th>{ui.colEnd}</th>
                        <th>{ui.colDuration}</th>
                        <th>{ui.colText}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {okResult.previewCues.map((cue) => (
                        <tr key={cue.index}>
                          <td dir="ltr">{formatNumber(lang, cue.index)}</td>
                          <td dir="ltr">{cue.startFormatted}</td>
                          <td dir="ltr">{cue.endFormatted}</td>
                          <td dir="ltr">
                            {`${formatNumber(lang, cue.durationMs / 1000, {
                              minimumFractionDigits: 1,
                              maximumFractionDigits: 2,
                            })} ${ui.unitSec}`}
                          </td>
                          <td dir="auto" style={{ whiteSpace: 'pre-wrap' }}>
                            {cue.text}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'diagnostics' && (
              <div className="stack">
                <div className="pair">
                  <div className="stat">
                    <span>{ui.diagStatBlocks}</span>
                    <strong>{formatNumber(lang, okResult.stats.headerBlocksStripped)}</strong>
                  </div>
                  <div className="stat">
                    <span>{ui.diagStatSettings}</span>
                    <strong>{formatNumber(lang, okResult.stats.cueSettingsStripped)}</strong>
                  </div>
                  <div className="stat">
                    <span>{ui.diagStatTags}</span>
                    <strong>
                      {formatNumber(
                        lang,
                        okResult.stats.inlineTagsStripped + okResult.stats.karaokeTagsStripped,
                      )}
                    </strong>
                  </div>
                  <div className="stat">
                    <span>{ui.diagStatShortTs}</span>
                    <strong>{formatNumber(lang, okResult.stats.shortTimestampsNormalized)}</strong>
                  </div>
                </div>

                <p className="meta">
                  {`${ui.diagSummaryStyle}: ${formatNumber(lang, okResult.stats.styleBlocksStripped)} · ${ui.diagSummaryNote}: ${formatNumber(lang, okResult.stats.noteBlocksStripped)} · ${ui.diagSummaryRegion}: ${formatNumber(lang, okResult.stats.regionBlocksStripped)} · ${ui.diagSummaryVoice}: ${formatNumber(lang, okResult.stats.voiceTagsHandled)} · ${ui.diagSummaryMerged}: ${formatNumber(lang, okResult.stats.duplicateCuesMerged)} · ${ui.diagSummaryEmpty}: ${formatNumber(lang, okResult.stats.emptyCuesDropped)}`}
                </p>

                {okResult.diagnostics.length === 0 ? (
                  <p className="meta">{ui.diagNone}</p>
                ) : (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colLine}</th>
                          <th>{ui.colIssue}</th>
                          <th>{ui.colDetail}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {okResult.diagnostics.map((entry, idx) => (
                          <tr key={`${entry.line}-${entry.kind}-${idx}`}>
                            <td dir="ltr">{formatNumber(lang, entry.line)}</td>
                            <td>{resolveDiagnosticLabel(entry, ui)}</td>
                            <td dir="ltr">{entry.detail ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
